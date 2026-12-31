"""Two-step login endpoints, the same for staff (/auth/mfa/*) and platform staff (/platform/auth/mfa/*)."""

from collections.abc import Callable
from typing import Annotated, Any

from fastapi import APIRouter, BackgroundTasks, Depends, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.api.deps import CookieSet, request_info, set_session_cookies
from app.core.config import get_settings
from app.core.exceptions import Forbidden
from app.models import PlatformUser, User
from app.schemas.auth import SessionResponse, StrictModel
from app.services import auth, mfa
from app.services.auth import LoginFailure
from app.services.mail import outbox


class MfaStatus(BaseModel):
    enabled: bool
    enrolling: bool
    recovery_codes_left: int
    required: bool  # the team can't turn it off (platform staff)


class MfaSetup(BaseModel):
    secret: str
    otpauth_uri: str
    qr_svg: str


class CodeRequest(StrictModel):
    code: str = Field(min_length=6, max_length=10)


class RecoveryCodes(BaseModel):
    recovery_codes: list[str]


class ProveItsYou(StrictModel):
    password: str = Field(min_length=1, max_length=256)
    code: str | None = Field(default=None, min_length=6, max_length=10)
    recovery_code: str | None = Field(default=None, min_length=8, max_length=20)


class LoginMfaRequest(StrictModel):
    challenge: str = Field(min_length=20, max_length=2000)
    code: str | None = Field(default=None, min_length=6, max_length=10)
    recovery_code: str | None = Field(default=None, min_length=8, max_length=20)


def add_routes(
    router: APIRouter,
    *,
    realm: str,
    ctx_dependency: Callable[..., Any],
    session_scope: Callable[[], async_sessionmaker[AsyncSession]],
    cookies: CookieSet,
    can_turn_off: bool,
) -> None:
    model: type[User | PlatformUser] = PlatformUser if realm == "platform_user" else User
    Ctx = Annotated[Any, Depends(ctx_dependency, scope="function")]

    @router.post("/login/mfa")
    async def login_mfa(
        body: LoginMfaRequest, request: Request, response: Response, background: BackgroundTasks
    ) -> SessionResponse:
        async with session_scope()() as session, session.begin():
            result, email_id = await auth.complete_mfa_login(
                session,
                model=model,
                challenge=body.challenge,
                code=body.code,
                recovery_code=body.recovery_code,
                request=request_info(request),
            )
        if isinstance(result, LoginFailure):
            raise result.error
        background.add_task(outbox.dispatch, email_id)
        set_session_cookies(response, cookies, result)
        return SessionResponse(must_change_password=result.must_change_password, tenant_id=result.tenant_id)

    @router.get("/mfa/status")
    async def status(ctx: Ctx) -> MfaStatus:
        user = ctx.user
        return MfaStatus(
            enabled=mfa.is_enabled(user),
            enrolling=user.mfa_secret_enc is not None and not mfa.is_enabled(user),
            recovery_codes_left=await mfa.recovery_left(ctx.session, user) if mfa.is_enabled(user) else 0,
            required=not can_turn_off and get_settings().platform_mfa_required,
        )

    @router.post("/mfa/setup")
    async def setup(ctx: Ctx) -> MfaSetup:
        secret, uri = await mfa.begin_enrolment(ctx.session, ctx.user)
        return MfaSetup(secret=secret, otpauth_uri=uri, qr_svg=mfa.qr_svg(uri))

    @router.post("/mfa/enable")
    async def enable(body: CodeRequest, ctx: Ctx, background: BackgroundTasks) -> RecoveryCodes:
        codes, email_id = await mfa.finish_enrolment(ctx.session, ctx.user, code=body.code, request=ctx.request)
        background.add_task(outbox.dispatch, email_id)
        return RecoveryCodes(recovery_codes=codes)

    @router.post("/mfa/disable", status_code=204)
    async def disable(body: ProveItsYou, ctx: Ctx, background: BackgroundTasks) -> None:
        if not can_turn_off and get_settings().platform_mfa_required:
            raise Forbidden("Two-step login is required for our team and can't be turned off.")
        email_id = await mfa.disable(
            ctx.session,
            ctx.user,
            password=body.password,
            code=body.code,
            recovery_code=body.recovery_code,
            request=ctx.request,
        )
        background.add_task(outbox.dispatch, email_id)

    @router.post("/mfa/recovery-codes")
    async def new_recovery_codes(body: ProveItsYou, ctx: Ctx) -> RecoveryCodes:
        codes = await mfa.regenerate_recovery_codes(
            ctx.session,
            ctx.user,
            password=body.password,
            code=body.code,
            recovery_code=body.recovery_code,
            request=ctx.request,
        )
        return RecoveryCodes(recovery_codes=codes)
