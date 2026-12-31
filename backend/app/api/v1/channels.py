"""Connected channels and the connect wizard: /api/v1/channels (ONBOARDING_AND_CHANNEL_SETUP.md §6, §8, §12)."""

import uuid
from collections.abc import Awaitable
from datetime import UTC, datetime
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import func, select

from app.api.deps import TenantContext, require
from app.core.config import get_settings
from app.core.exceptions import NotFound, problem_response
from app.integrations import catalog
from app.models import ChannelAccount, Message
from app.schemas.auth import StrictModel
from app.services import channels

router = APIRouter(prefix="/channels", tags=["channels"])


async def _keep_progress[T](request: Request, work: Awaitable[T]) -> T | JSONResponse:
    """Run a wizard step; on a setup error, answer with it *without raising*.

    Raising would roll back the request transaction, losing the progress the step recorded
    (e.g. the business token from WhatsApp's single-use code) and the error for support.
    """
    try:
        return await work
    except channels.ChannelSetupError as exc:
        return problem_response(request, exc)


Viewer = Annotated[TenantContext, Depends(require("channel.manage"))]
Manager = Annotated[TenantContext, Depends(require("channel.manage", write=True))]


class ChannelOut(BaseModel):
    id: uuid.UUID
    provider: str
    name: str | None
    display_phone: str | None
    picture: str | None
    status: str
    health_status: str
    health_reason: str | None
    last_webhook_at: datetime | None
    messages_today: int
    name_status: str | None = None  # WhatsApp display name review
    coexistence: bool = False


class ProviderOut(BaseModel):
    key: str
    label: str
    available: bool  # its connect flow is configured on this server
    limit: int | None  # package limit; None = unlimited
    used: int
    reply_window_hours: int
    provides_phone: bool


class ChannelsOut(BaseModel):
    items: list[ChannelOut]
    messenger_available: bool  # our Meta app is configured on this server
    messenger_limit: int | None
    messenger_used: int
    whatsapp_available: bool
    whatsapp_limit: int | None
    whatsapp_used: int
    providers: list[ProviderOut]  # every supported channel, from the catalog


def _login_config_id(provider: str) -> str | None:
    settings = get_settings()
    return {
        "messenger": settings.meta_login_config_id_messenger,
        "whatsapp": settings.meta_login_config_id_whatsapp,
        "instagram": settings.meta_login_config_id_instagram,
    }.get(provider)


class StartSetup(StrictModel):
    provider: str = Field(max_length=40)
    mode: str = Field(default="page", max_length=40)

    @model_validator(mode="after")
    def _mode_fits_provider(self) -> "StartSetup":
        info = catalog.CHANNELS.get(self.provider)
        if info is None:
            raise ValueError(f"provider must be one of {list(catalog.CHAT_CHANNELS)}")
        if self.mode not in info.setup_modes:
            raise ValueError(f"mode must be one of {sorted(info.setup_modes)} for {self.provider}")
        return self


class WhatsAppComplete(StrictModel):
    state: str = Field(min_length=10, max_length=200)
    code: str | None = Field(default=None, max_length=4096)  # single-use; omitted on a retry
    waba_id: str = Field(pattern=r"^\d{5,30}$")
    phone_number_id: str = Field(pattern=r"^\d{5,30}$")


class WhatsAppConnectedOut(BaseModel):
    channel_account_id: uuid.UUID
    display_phone: str | None
    display_name: str | None
    name_status: str | None
    coexistence: bool


class CancelSetup(StrictModel):
    step: str | None = Field(default=None, max_length=100)  # where Meta's window was closed
    error: str | None = Field(default=None, max_length=500)


class SetupStarted(BaseModel):
    id: uuid.UUID
    state: str
    expires_at: datetime
    app_id: str
    login_config_id: str
    graph_api_version: str


class Authorize(StrictModel):
    state: str = Field(min_length=10, max_length=200)
    access_token: str = Field(min_length=10, max_length=4096)  # short-lived user token from the login dialog


class PageOption(BaseModel):
    """A Facebook Page (Messenger) or an Instagram account linked to one (Instagram)."""

    id: str
    name: str
    picture: str | None
    status: Literal["connectable", "connected_here", "connected_elsewhere", "needs_full_control", "no_instagram"]
    page_id: str | None = None  # Instagram: the linked Page
    page_name: str | None = None


class Authorized(BaseModel):
    pages: list[PageOption]
    limit: int | None
    used: int


class Complete(StrictModel):
    page_ids: list[str] = Field(min_length=1, max_length=20)


class PageResultOut(BaseModel):
    page_id: str
    name: str
    ok: bool
    channel_account_id: uuid.UUID | None
    error_code: str | None
    message: str | None


@router.get("")
async def list_channels(ctx: Viewer) -> ChannelsOut:
    accounts = (
        (
            await ctx.session.execute(
                select(ChannelAccount)
                .where(ChannelAccount.tenant_id == ctx.tenant_id)
                .order_by(ChannelAccount.status, ChannelAccount.provider, ChannelAccount.display_name)
            )
        )
        .scalars()
        .all()
    )
    midnight = datetime.now(UTC).replace(hour=0, minute=0, second=0, microsecond=0)
    counts: dict[Any, int] = dict(
        (
            await ctx.session.execute(
                select(Message.channel_account_id, func.count())
                .where(Message.tenant_id == ctx.tenant_id, Message.created_at >= midnight)
                .group_by(Message.channel_account_id)
            )
        ).all()
    )
    capacities = {
        key: await channels.capacity(ctx.session, ctx.tenant_id, ctx.subscription.plan_id, key)
        for key in catalog.CHAT_CHANNELS
    }
    available = {key: get_settings().meta_configured and bool(_login_config_id(key)) for key in catalog.CHAT_CHANNELS}
    return ChannelsOut(
        items=[
            ChannelOut(
                id=a.id,
                provider=a.provider,
                name=a.display_name,
                display_phone=a.display_phone,
                picture=(a.provider_metadata or {}).get("picture"),
                status=a.status,
                health_status=a.health_status,
                health_reason=a.health_reason,
                last_webhook_at=a.last_webhook_at,
                messages_today=counts.get(a.id, 0),
                name_status=a.name_status,
                coexistence=a.coexistence,
            )
            for a in accounts
        ],
        messenger_available=available["messenger"],
        messenger_limit=capacities["messenger"].maximum,
        messenger_used=capacities["messenger"].used,
        whatsapp_available=available["whatsapp"],
        whatsapp_limit=capacities["whatsapp"].maximum,
        whatsapp_used=capacities["whatsapp"].used,
        providers=[
            ProviderOut(
                key=info.key,
                label=info.label,
                available=available[info.key],
                limit=capacities[info.key].maximum,
                used=capacities[info.key].used,
                reply_window_hours=int(info.reply_window.total_seconds() // 3600),
                provides_phone=info.provides_phone,
            )
            for info in catalog.CHANNELS.values()
        ],
    )


@router.post("/setup-sessions", status_code=201)
async def start_setup(body: StartSetup, ctx: Manager) -> SetupStarted:
    settings = get_settings()
    config_id = _login_config_id(body.provider)
    if not config_id:
        raise channels.ChannelsNotConfigured()
    setup, state = await channels.start_setup(
        ctx.session, tenant_id=ctx.tenant_id, user_id=ctx.user_id, provider=body.provider, mode=body.mode
    )
    return SetupStarted(
        id=setup.id,
        state=state,
        expires_at=setup.expires_at,
        app_id=settings.meta_app_id,
        login_config_id=config_id,
        graph_api_version=settings.meta_graph_api_version,
    )


@router.post("/setup-sessions/{setup_id}/authorize", response_model=Authorized)
async def authorize(setup_id: uuid.UUID, body: Authorize, ctx: Manager, request: Request) -> Authorized | JSONResponse:
    outcome = await _keep_progress(
        request,
        channels.authorize_pages(
            ctx.session,
            tenant_id=ctx.tenant_id,
            setup_id=setup_id,
            state=body.state,
            user_token=body.access_token,
            plan_id=ctx.subscription.plan_id,
        ),
    )
    if isinstance(outcome, JSONResponse):
        return outcome
    _, pages, capacity = outcome
    return Authorized(pages=[PageOption(**p) for p in pages], limit=capacity.maximum, used=capacity.used)


@router.post("/setup-sessions/{setup_id}/complete", response_model=list[PageResultOut])
async def complete(
    setup_id: uuid.UUID, body: Complete, ctx: Manager, request: Request
) -> list[PageResultOut] | JSONResponse:
    results = await _keep_progress(
        request,
        channels.complete_pages(
            ctx.session,
            tenant_id=ctx.tenant_id,
            user_id=ctx.user_id,
            setup_id=setup_id,
            page_ids=body.page_ids,
            plan_id=ctx.subscription.plan_id,
            request=ctx.request,
        ),
    )
    if isinstance(results, JSONResponse):
        return results
    return [
        PageResultOut(
            page_id=r.page_id,
            name=r.name,
            ok=r.ok,
            channel_account_id=r.channel_account_id,
            error_code=r.error_code,
            message=r.message,
        )
        for r in results
    ]


@router.post("/setup-sessions/{setup_id}/whatsapp", response_model=WhatsAppConnectedOut)
async def complete_whatsapp(
    setup_id: uuid.UUID, body: WhatsAppComplete, ctx: Manager, request: Request
) -> WhatsAppConnectedOut | JSONResponse:
    result = await _keep_progress(
        request,
        channels.complete_whatsapp(
            ctx.session,
            tenant_id=ctx.tenant_id,
            user_id=ctx.user_id,
            setup_id=setup_id,
            state=body.state,
            code=body.code,
            waba_id=body.waba_id,
            phone_number_id=body.phone_number_id,
            plan_id=ctx.subscription.plan_id,
            request=ctx.request,
        ),
    )
    if isinstance(result, JSONResponse):
        return result
    return WhatsAppConnectedOut(
        channel_account_id=result.channel_account_id,
        display_phone=result.display_phone,
        display_name=result.display_name,
        name_status=result.name_status,
        coexistence=result.coexistence,
    )


@router.post("/setup-sessions/{setup_id}/cancel", status_code=204)
async def cancel(setup_id: uuid.UUID, ctx: Manager, body: CancelSetup | None = None) -> None:
    if body and (body.step or body.error):
        await channels.record_cancel(
            ctx.session, tenant_id=ctx.tenant_id, setup_id=setup_id, step=body.step, error=body.error
        )
    else:
        await channels.cancel_setup(ctx.session, tenant_id=ctx.tenant_id, setup_id=setup_id)


@router.post("/{account_id}/check")
async def check_channel(account_id: uuid.UUID, ctx: Manager) -> ChannelOut:
    """Re-check one channel now instead of waiting for the daily check."""
    account = (
        await ctx.session.execute(
            select(ChannelAccount).where(ChannelAccount.id == account_id, ChannelAccount.tenant_id == ctx.tenant_id)
        )
    ).scalar_one_or_none()
    if account is None:
        raise NotFound()
    await channels.check_now(ctx.session, account)
    return ChannelOut(
        id=account.id,
        provider=account.provider,
        name=account.display_name,
        display_phone=account.display_phone,
        picture=(account.provider_metadata or {}).get("picture"),
        status=account.status,
        health_status=account.health_status,
        health_reason=account.health_reason,
        last_webhook_at=account.last_webhook_at,
        messages_today=0,
        name_status=account.name_status,
        coexistence=account.coexistence,
    )


@router.post("/{account_id}/disconnect")
async def disconnect(account_id: uuid.UUID, ctx: Manager) -> ChannelOut:
    account = await channels.disconnect(
        ctx.session, tenant_id=ctx.tenant_id, account_id=account_id, actor_id=ctx.user_id, request=ctx.request
    )
    return ChannelOut(
        id=account.id,
        provider=account.provider,
        name=account.display_name,
        display_phone=account.display_phone,
        picture=(account.provider_metadata or {}).get("picture"),
        status=account.status,
        health_status=account.health_status,
        health_reason=account.health_reason,
        last_webhook_at=account.last_webhook_at,
        messages_today=0,
    )
