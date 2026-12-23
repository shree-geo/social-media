"""Follow-up suggestions: /api/v1/followups — drafted messages a person approves, edits or dismisses."""

import uuid
from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, BackgroundTasks, Depends
from pydantic import BaseModel, Field
from sqlalchemy import ColumnElement, func, or_, select

from app.api.deps import TenantContext, require
from app.core.exceptions import AppError, NotFound
from app.models import Conversation, Customer, FollowupSuggestion, Lead, LeadActivity
from app.schemas.auth import StrictModel
from app.services import audit, followups, messaging
from app.workers.queue import enqueue

router = APIRouter(prefix="/followups", tags=["followups"])

Reader = Annotated[TenantContext, Depends(require("lead.read"))]
Writer = Annotated[TenantContext, Depends(require("lead.write", write=True))]


class QuietHours(AppError):
    status, code, title = 409, "quiet_hours", "Messages are not sent between 9pm and 8am"


class AlreadyHandled(AppError):
    status, code, title = 409, "already_handled", "This follow-up was already sent, dismissed or expired"


class SuggestionOut(BaseModel):
    id: uuid.UUID
    kind: str
    subject_id: uuid.UUID
    subject_number: str
    conversation_id: uuid.UUID
    customer_id: uuid.UUID
    customer_name: str
    assigned_to_user_id: uuid.UUID | None
    body: str
    language: str
    status: str
    snoozed_until: datetime | None
    created_at: datetime
    # "open": free text can be sent now; "template": the 24-hour window closed (open the chat).
    reply_mode: str


class SuggestionsOut(BaseModel):
    items: list[SuggestionOut]


class CountOut(BaseModel):
    pending: int


class SendBody(StrictModel):
    text: str | None = Field(default=None, min_length=1, max_length=messaging.MAX_TEXT_LENGTH)


class SnoozeBody(StrictModel):
    days: Literal[1, 3, 7]


def _sees_all(ctx: TenantContext) -> bool:
    return bool(ctx.roles & {"OWNER", "ADMIN"})


def _visible(ctx: TenantContext) -> list[ColumnElement[bool]]:
    """Owner and Admin see every suggestion; everyone else sees the ones for their own leads and orders."""
    base: list[ColumnElement[bool]] = [FollowupSuggestion.status == "pending"]
    if not _sees_all(ctx):
        base.append(FollowupSuggestion.assigned_to_user_id == ctx.user_id)
    return base


def _awake() -> ColumnElement[bool]:
    now = func.now()
    return or_(FollowupSuggestion.snoozed_until.is_(None), FollowupSuggestion.snoozed_until <= now)


@router.get("")
async def list_suggestions(ctx: Reader) -> SuggestionsOut:
    rows = await ctx.session.execute(
        select(FollowupSuggestion, Customer.display_name, Conversation.provider, Conversation.last_inbound_at)
        .join(Customer, Customer.id == FollowupSuggestion.customer_id)
        .join(Conversation, Conversation.id == FollowupSuggestion.conversation_id)
        .where(*_visible(ctx), _awake())
        .order_by(FollowupSuggestion.created_at)
        .limit(200)
    )
    items = []
    for s, name, provider, last_inbound in rows:
        mode, _until = messaging.reply_mode(provider, last_inbound)
        items.append(
            SuggestionOut(
                id=s.id, kind=s.kind, subject_id=s.subject_id, subject_number=s.subject_number,
                conversation_id=s.conversation_id, customer_id=s.customer_id, customer_name=name,
                assigned_to_user_id=s.assigned_to_user_id, body=s.body, language=s.language, status=s.status,
                snoozed_until=s.snoozed_until, created_at=s.created_at,
                reply_mode="template" if mode in ("template", "closed") else "open",
            )
        )  # fmt: skip
    return SuggestionsOut(items=items)


@router.get("/count")
async def count_pending(ctx: Reader) -> CountOut:
    total = (
        await ctx.session.execute(select(func.count()).select_from(FollowupSuggestion).where(*_visible(ctx), _awake()))
    ).scalar_one()
    return CountOut(pending=total)


async def _mine(ctx: TenantContext, suggestion_id: uuid.UUID) -> FollowupSuggestion:
    suggestion = await ctx.session.scalar(
        select(FollowupSuggestion).where(FollowupSuggestion.id == suggestion_id, *_visible(ctx)).with_for_update()
    )
    if suggestion is None:
        exists = await ctx.session.scalar(select(FollowupSuggestion.id).where(FollowupSuggestion.id == suggestion_id))
        if exists and _sees_all(ctx):
            raise AlreadyHandled()
        raise NotFound()
    return suggestion


async def _audit(ctx: TenantContext, action: str, s: FollowupSuggestion, **after: object) -> None:
    await audit.record(
        ctx.session,
        action=action,
        actor_type="user",
        actor_id=ctx.user_id,
        tenant_id=ctx.tenant_id,
        resource_type="followup_suggestion",
        resource_id=s.id,
        after={"kind": s.kind, "subject": s.subject_number, **after},
        request=ctx.request,
    )


@router.post("/{suggestion_id}/send", status_code=202)
async def send(suggestion_id: uuid.UUID, body: SendBody, ctx: Writer, background: BackgroundTasks) -> SuggestionOut:
    s = await _mine(ctx, suggestion_id)
    if followups.in_quiet_hours(ctx.tenant.timezone):
        raise QuietHours("Messages are not sent between 9pm and 8am. Try again after 8am.")
    text = (body.text or s.body).strip()
    message = await messaging.queue_text(
        ctx.session,
        tenant_id=ctx.tenant_id,
        conversation_id=s.conversation_id,
        sender_user_id=ctx.user_id,
        body=text,
    )
    now = datetime.now(UTC)
    s.status, s.handled_at, s.handled_by_user_id, s.sent_message_id, s.body = "sent", now, ctx.user_id, message.id, text
    if s.kind == "lead_silent":
        lead = await ctx.session.get(Lead, s.subject_id)
        if lead is not None:
            lead.last_activity_at = now
            ctx.session.add(
                LeadActivity(
                    tenant_id=ctx.tenant_id,
                    lead_id=lead.id,
                    event="note",
                    body="Follow-up message sent",
                    actor_user_id=ctx.user_id,
                )
            )
    await _audit(ctx, "FOLLOWUP_SENT", s, message_id=str(message.id))
    background.add_task(enqueue, "messages.send", tenant_id=str(ctx.tenant_id), message_id=str(message.id))
    return await _out(ctx, s)


@router.post("/{suggestion_id}/dismiss")
async def dismiss(suggestion_id: uuid.UUID, ctx: Writer) -> CountOut:
    s = await _mine(ctx, suggestion_id)
    s.status, s.handled_at, s.handled_by_user_id = "dismissed", datetime.now(UTC), ctx.user_id
    await _audit(ctx, "FOLLOWUP_DISMISSED", s)
    return await count_pending(ctx)


@router.post("/{suggestion_id}/snooze")
async def snooze(suggestion_id: uuid.UUID, body: SnoozeBody, ctx: Writer) -> CountOut:
    s = await _mine(ctx, suggestion_id)
    s.snoozed_until = datetime.now(UTC) + timedelta(days=body.days)
    await _audit(ctx, "FOLLOWUP_SNOOZED", s, days=body.days)
    await ctx.session.flush()
    return await count_pending(ctx)


async def _out(ctx: TenantContext, s: FollowupSuggestion) -> SuggestionOut:
    customer = await ctx.session.get(Customer, s.customer_id)
    conversation = await ctx.session.get(Conversation, s.conversation_id)
    mode = "closed"
    if conversation is not None:
        mode = messaging.reply_mode(conversation.provider, conversation.last_inbound_at)[0]
    return SuggestionOut(
        id=s.id, kind=s.kind, subject_id=s.subject_id, subject_number=s.subject_number,
        conversation_id=s.conversation_id, customer_id=s.customer_id,
        customer_name=customer.display_name if customer else "", assigned_to_user_id=s.assigned_to_user_id,
        body=s.body, language=s.language, status=s.status, snoozed_until=s.snoozed_until, created_at=s.created_at,
        reply_mode="template" if mode in ("template", "closed") else "open",
    )  # fmt: skip
