"""Messages we couldn't send: /api/v1/undelivered-messages (see them, and send them again)."""

import uuid
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, Query
from pydantic import BaseModel
from sqlalchemy import func, select

from app.api.deps import TenantContext, require
from app.models import ChannelAccount, Conversation, Customer, Message
from app.schemas.auth import StrictModel
from app.services import messaging, realtime
from app.workers.queue import enqueue

router = APIRouter(prefix="/undelivered-messages", tags=["inbox"])

Reader = Annotated[TenantContext, Depends(require("conversation.read"))]
Writer = Annotated[TenantContext, Depends(require("conversation.write", write=True))]

_REASONS = {
    "delivery_unknown": "We couldn't confirm this was delivered. It may have reached the customer.",
    "window_closed": "The reply window had closed, so the channel refused it.",
    "channel_unavailable": "The channel was not connected.",
}


class UndeliveredItem(BaseModel):
    id: str
    conversation_id: str
    customer_name: str
    provider: str
    channel_name: str | None
    message_type: str
    body: str | None
    created_at: datetime
    error_code: str | None
    reason: str
    may_have_been_delivered: bool
    blocked_reason: str | None  # why it can't be retried right now, if so


class UndeliveredPage(BaseModel):
    items: list[UndeliveredItem]
    total: int
    page: int
    page_size: int


class RetryBody(StrictModel):
    confirmed: bool = False  # the person has checked with the customer (needed for "may have been delivered")


@router.get("")
async def list_undelivered(
    ctx: Reader,
    page: Annotated[int, Query(ge=1, le=100_000)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 25,
) -> UndeliveredPage:
    where = (
        Message.tenant_id == ctx.tenant_id,
        Message.direction == "outbound",
        Message.sender_type == "user",
        Message.status == "failed",
    )
    total = (await ctx.session.execute(select(func.count()).select_from(Message).where(*where))).scalar_one()
    rows = (
        await ctx.session.execute(
            select(Message, Conversation, Customer.display_name, ChannelAccount)
            .join(Conversation, Conversation.id == Message.conversation_id)
            .join(Customer, Customer.id == Conversation.customer_id)
            .join(ChannelAccount, ChannelAccount.id == Message.channel_account_id)
            .where(*where)
            .order_by(Message.created_at.desc(), Message.id.desc())
            .limit(page_size)
            .offset((page - 1) * page_size)
        )
    ).all()
    items = [
        UndeliveredItem(
            id=str(m.id),
            conversation_id=str(m.conversation_id),
            customer_name=customer_name,
            provider=conversation.provider,
            channel_name=account.display_name or account.display_phone,
            message_type=m.message_type,
            body=(m.body or "")[:300] or None,
            created_at=m.created_at,
            error_code=m.error_code,
            reason=_REASONS.get(m.error_code or "") or m.error_message or "The message could not be sent.",
            may_have_been_delivered=m.error_code == "delivery_unknown",
            blocked_reason=messaging.retry_blocker(m, conversation, account),
        )
        for m, conversation, customer_name, account in rows
    ]
    return UndeliveredPage(items=items, total=total, page=page, page_size=page_size)


@router.post("/{message_id}/retry", status_code=202)
async def retry_message(
    message_id: uuid.UUID, body: RetryBody, ctx: Writer, background: BackgroundTasks
) -> dict[str, str]:
    message = await messaging.retry_failed(
        ctx.session, tenant_id=ctx.tenant_id, message_id=message_id, user_id=ctx.user_id, confirmed=body.confirmed
    )
    # Background tasks run after the response, i.e. after the transaction committed.
    background.add_task(enqueue, "messages.send", tenant_id=str(ctx.tenant_id), message_id=str(message.id))
    background.add_task(
        realtime.publish,
        ctx.tenant_id,
        "message.status",
        conversation_id=message.conversation_id,
        message_id=message.id,
        status="queued",
    )
    return {"status": "queued"}
