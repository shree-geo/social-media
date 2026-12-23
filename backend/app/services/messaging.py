"""Outbound messages (ARCHITECTURE.md §12).

API: check permission + subscription + reply window (per channel, catalog.py) → store ``queued`` → enqueue after commit.
Worker: ``sending`` → adapter → ``sent`` (+ provider id) | retry transient | ``failed`` permanent.

What a chat allows depends on time since the customer's last message (``reply_mode``):

* ``open``         inside the channel's reply window (24 hours): any reply.
* ``human_agent``  Messenger/Instagram, up to 7 days, written by a person (HUMAN_AGENT tag;
                   only once Meta grants the permission, ``META_HUMAN_AGENT_ENABLED``).
* ``template``     WhatsApp: only an approved message template.
* ``closed``       nothing until the customer writes again.

Templates may be sent in any mode on a channel that has them.
"""

import uuid
from datetime import UTC, datetime, timedelta
from typing import Literal

from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.database import platform_sessionmaker, runtime_sessionmaker, set_tenant_context
from app.core.exceptions import AppError, NotFound
from app.core.logging import get_logger
from app.integrations import catalog, registry
from app.integrations.base import (
    ChannelAccountRef,
    OutboundTemplate,
    OutboundText,
    PermanentSendError,
    TransientSendError,
)
from app.models import ChannelAccount, Conversation, CustomerIdentity, Message, MessageTemplate
from app.services import audit, channels, realtime, templates
from app.workers.queue import enqueue

log = get_logger(__name__)

MAX_SEND_ATTEMPTS = 5
MAX_TEXT_LENGTH = 4096


ReplyMode = Literal["open", "human_agent", "template", "closed"]


class WindowClosed(AppError):
    status, code, title = 409, "window_closed", "The reply window for this chat has closed"


class NotRetryable(AppError):
    status, code, title = 409, "not_retryable", "This message is no longer waiting to be retried"


class ConfirmNeeded(AppError):
    status, code, title = (
        409,
        "confirm_needed",
        ("This message may already have reached the customer. Check with them first, then confirm to send it again."),
    )


class TextTooLong(AppError):
    status, code, title = 422, "text_too_long", "This message is too long for this channel"


class ChannelUnavailable(AppError):
    status, code, title = 409, "channel_unavailable", "This channel is not connected"


def window_closes_at(provider: str, last_inbound_at: datetime | None) -> datetime | None:
    """End of the channel's reply window; None when the customer never wrote."""
    return last_inbound_at + catalog.reply_window(provider) if last_inbound_at else None


def window_open(provider: str, last_inbound_at: datetime | None, now: datetime | None = None) -> bool:
    closes = window_closes_at(provider, last_inbound_at)
    return closes is not None and (now or datetime.now(UTC)) < closes


def human_agent_allowed(provider: str) -> bool:
    info = catalog.CHANNELS.get(provider)
    return bool(info and info.human_agent_window and get_settings().meta_human_agent_enabled)


def reply_mode(
    provider: str, last_inbound_at: datetime | None, now: datetime | None = None
) -> tuple[ReplyMode, datetime | None]:
    """What this chat allows now, and until when a typed reply is allowed (None: not now)."""
    now = now or datetime.now(UTC)
    if window_open(provider, last_inbound_at, now):
        return "open", window_closes_at(provider, last_inbound_at)
    info = catalog.CHANNELS.get(provider)
    if last_inbound_at and info and info.human_agent_window and human_agent_allowed(provider):
        until = last_inbound_at + info.human_agent_window
        if now < until:
            return "human_agent", until
    if info and info.templates:
        return "template", None
    return "closed", None


def _new_outbound(conversation: Conversation, *, tenant_id: uuid.UUID, sender_user_id: uuid.UUID, body: str) -> Message:
    now = datetime.now(UTC)
    message = Message(
        tenant_id=tenant_id,
        conversation_id=conversation.id,
        channel_account_id=conversation.channel_account_id,
        direction="outbound",
        sender_type="user",
        sender_user_id=sender_user_id,
        message_type="text",
        body=body,
        status="queued",
        provider_timestamp=now,
    )
    conversation.last_message_at = now
    conversation.last_message_preview = body[:120]
    conversation.unread_count = 0  # replying means the agent has read the thread
    return message


async def _reply_target(
    session: AsyncSession, tenant_id: uuid.UUID, conversation_id: uuid.UUID
) -> tuple[Conversation, ChannelAccount]:
    conversation = await session.get(Conversation, conversation_id)
    if conversation is None or conversation.tenant_id != tenant_id:
        raise NotFound()
    account = await session.get(ChannelAccount, conversation.channel_account_id)
    if account is None or account.status != "connected":
        raise ChannelUnavailable()
    return conversation, account


async def queue_text(
    session: AsyncSession, *, tenant_id: uuid.UUID, conversation_id: uuid.UUID, sender_user_id: uuid.UUID, body: str
) -> Message:
    conversation, _ = await _reply_target(session, tenant_id, conversation_id)
    mode, _until = reply_mode(conversation.provider, conversation.last_inbound_at)
    if mode == "template":
        raise WindowClosed("More than 24 hours have passed. Send an approved WhatsApp template instead.")
    if mode == "closed":
        raise WindowClosed()
    info = catalog.CHANNELS.get(conversation.provider)
    if info and info.max_text_bytes and len(body.encode()) > info.max_text_bytes:
        raise TextTooLong(
            f"{info.label} accepts up to {info.max_text_bytes} bytes in one message "
            f"(about {info.max_text_bytes} letters in English, fewer in Nepali). Shorten it or send it in parts."
        )
    message = _new_outbound(conversation, tenant_id=tenant_id, sender_user_id=sender_user_id, body=body)
    session.add(message)
    await session.flush()
    return message


async def queue_template(
    session: AsyncSession,
    *,
    tenant_id: uuid.UUID,
    conversation_id: uuid.UUID,
    sender_user_id: uuid.UUID,
    template_id: uuid.UUID,
    values: dict[str, str],
) -> Message:
    """Queue an approved template; allowed whether or not the reply window is open."""
    conversation, account = await _reply_target(session, tenant_id, conversation_id)
    info = catalog.CHANNELS.get(conversation.provider)
    if not (info and info.templates):
        raise templates.TemplatesUnavailable()
    template = await session.get(MessageTemplate, template_id)
    if template is None or template.tenant_id != tenant_id or template.connection_id != account.connection_id:
        raise NotFound("That template doesn't belong to this WhatsApp number.")
    parsed = templates.parse(template)
    if parsed.unsupported_reason:
        raise templates.TemplateNotSendable(parsed.unsupported_reason)
    clean = templates.check_values(parsed, values)
    message = _new_outbound(
        conversation, tenant_id=tenant_id, sender_user_id=sender_user_id, body=templates.render(parsed, clean)
    )
    message.message_type = "template"
    message.content = {
        "template": {
            "id": str(template.id),
            "name": template.name,
            "language": template.language,
            "category": template.category,
            "components": templates.provider_components(template, parsed, clean),
        },
        "buttons": list(parsed.buttons),
    }
    session.add(message)
    await session.flush()
    return message


async def _access_token(session: AsyncSession, account: ChannelAccount) -> str:
    token = await channels.access_token(session, account)
    if token is None:
        raise PermanentSendError("No credential for this channel", code="no_credential")
    return token


credential_aad = channels.credential_aad  # kept for existing imports


async def send(tenant_id: uuid.UUID, message_id: uuid.UUID) -> str:
    """Worker entry point. Returns the resulting status; ``retry`` means try again later."""
    async with runtime_sessionmaker()() as session, session.begin():
        await set_tenant_context(session, tenant_id)
        message = (
            await session.execute(select(Message).where(Message.id == message_id).with_for_update(skip_locked=True))
        ).scalar_one_or_none()
        # Only "queued": a message left in "sending" may already have reached the customer.
        if message is None or message.status != "queued":
            return message.status if message else "missing"
        conversation = await session.get(Conversation, message.conversation_id)
        account = await session.get(ChannelAccount, message.channel_account_id)
        identity = await session.get(CustomerIdentity, conversation.customer_identity_id) if conversation else None
        adapter = registry.get(account.provider) if account else None
        message.status = "sending"
        message.send_attempts += 1
        attempts = message.send_attempts
        template = (message.content or {}).get("template") if message.message_type == "template" else None
        human_agent = False
        try:
            if conversation is None or account is None or identity is None or adapter is None:
                raise PermanentSendError("Channel is not available", code="channel_unavailable")
            if template is None:
                # Checked again here: time passes between queueing and sending.
                mode, _until = reply_mode(conversation.provider, conversation.last_inbound_at)
                if mode not in ("open", "human_agent"):
                    raise PermanentSendError("Reply window closed", code="window_closed")
                human_agent = mode == "human_agent"
            token = await _access_token(session, account)
        except PermanentSendError as exc:
            _fail(message, exc.code, str(exc))
            outcome = "failed"
        else:
            outcome = "pending"
        ref = (
            ChannelAccountRef(str(account.id), account.external_account_id, token)
            if outcome == "pending" and account
            else None
        )
        to = identity.provider_user_id if identity else ""
        text, conversation_id = message.body or "", message.conversation_id

    if ref is not None and adapter is not None:
        # Provider call happens outside the DB transaction (never hold locks during network I/O).
        try:
            if template is not None:
                outbound = OutboundTemplate(
                    name=str(template["name"]),
                    language=str(template["language"]),
                    components=tuple(template.get("components") or ()),
                )
                result = await adapter.send_template(ref, to, outbound)
            else:
                result = await adapter.send_text(ref, to, OutboundText(text, human_agent=human_agent))
        except TransientSendError as exc:
            outcome = await _finish(tenant_id, message_id, retry=attempts < MAX_SEND_ATTEMPTS, error=exc)
        except PermanentSendError as exc:
            outcome = await _finish(tenant_id, message_id, retry=False, error=exc)
        else:
            outcome = await _finish(tenant_id, message_id, provider_message_id=result.provider_message_id)

    if outcome == "retry":
        await enqueue(
            "messages.send", countdown=send_retry_delay(attempts), tenant_id=str(tenant_id), message_id=str(message_id)
        )
    else:
        await realtime.publish(
            tenant_id, "message.status", conversation_id=conversation_id, message_id=message_id, status=outcome
        )
    return outcome


def retry_blocker(message: Message, conversation: Conversation | None, account: ChannelAccount | None) -> str | None:
    """Why a failed message can't be sent again right now (plain words), or None when it can."""
    if account is None or account.status != "connected" or conversation is None:
        return "This channel is not connected. Reconnect it first."
    if message.message_type != "template":
        mode, _until = reply_mode(conversation.provider, conversation.last_inbound_at)
        if mode == "template":
            return "More than 24 hours have passed. Send an approved WhatsApp template from the chat instead."
        if mode == "closed":
            return "The reply window for this chat has closed."
    return None


async def retry_failed(
    session: AsyncSession, *, tenant_id: uuid.UUID, message_id: uuid.UUID, user_id: uuid.UUID, confirmed: bool
) -> Message:
    """Put a failed message back in the send queue. The caller enqueues it after the commit.

    A message that failed as ``delivery_unknown`` may already have reached the customer, so sending it
    again needs the person's explicit go-ahead. The row is locked, so a double click can't queue it twice.
    """
    message = (
        await session.execute(
            select(Message).where(Message.id == message_id, Message.tenant_id == tenant_id).with_for_update()
        )
    ).scalar_one_or_none()
    if message is None or message.direction != "outbound":
        raise NotFound()
    if message.status != "failed":
        raise NotRetryable()
    conversation = await session.get(Conversation, message.conversation_id)
    account = await session.get(ChannelAccount, message.channel_account_id)
    if blocker := retry_blocker(message, conversation, account):
        raise WindowClosed(blocker) if account and account.status == "connected" else ChannelUnavailable(blocker)
    if message.error_code == "delivery_unknown" and not confirmed:
        raise ConfirmNeeded()
    before = {"status": "failed", "error_code": message.error_code}
    message.status = "queued"
    message.error_code = message.error_message = None
    message.send_attempts = 0
    await audit.record(
        session,
        action="MESSAGE_RETRIED",
        actor_type="user",
        actor_id=user_id,
        tenant_id=tenant_id,
        resource_type="message",
        resource_id=message.id,
        before=before,
        after={"status": "queued"},
    )
    return message


def _fail(message: Message, code: str | None, text: str) -> None:
    message.status = "failed"
    message.error_code = code
    message.error_message = text[:500]


async def _finish(
    tenant_id: uuid.UUID,
    message_id: uuid.UUID,
    *,
    provider_message_id: str | None = None,
    retry: bool = False,
    error: Exception | None = None,
) -> str:
    async with runtime_sessionmaker()() as session, session.begin():
        await set_tenant_context(session, tenant_id)
        message = (
            await session.execute(select(Message).where(Message.id == message_id).with_for_update())
        ).scalar_one()
        if provider_message_id is not None:
            # The provider may echo our own message back (Instagram, Messenger, WhatsApp coexistence)
            # before we get here; ingestion then stored it as sent from the phone app. It is this
            # message, so drop that copy rather than collide with it on the provider id.
            echo_id = (
                await session.execute(
                    select(Message.id).where(
                        Message.channel_account_id == message.channel_account_id,
                        Message.provider_message_id == provider_message_id,
                        Message.id != message.id,
                        Message.sender_type == "external_app",
                    )
                )
            ).scalar_one_or_none()
            if echo_id is not None:
                await session.execute(
                    update(Message).where(Message.reply_to_message_id == echo_id).values(reply_to_message_id=message.id)
                )
                await session.execute(delete(Message).where(Message.id == echo_id))
            message.provider_message_id = provider_message_id
            if message.status in ("queued", "sending"):  # a status webhook may already have moved it on
                message.status = "sent"
                message.sent_at = datetime.now(UTC)
            return message.status
        if retry:
            message.status = "queued"
            message.error_message = str(error)[:500] if error else None
            return "retry"
        _fail(message, getattr(error, "code", None), str(error) if error else "send failed")
        return "failed"


def send_retry_delay(attempt: int) -> int:
    """Seconds: 5, 20, 80, 320 (exponential, before the 5th and last attempt)."""
    return int(5 * 4 ** (attempt - 1))


async def sweep_unsent(limit: int = 200) -> tuple[list[tuple[uuid.UUID, uuid.UUID]], int]:
    """Sweeper (system job, platform role).

    * ``queued`` for over a minute → re-enqueue (crash between commit and enqueue, broker down).
    * ``sending`` for over 10 minutes → ``failed`` with ``delivery_unknown``. The provider may or
      may not have delivered it, so we never resend automatically; the agent decides.
    """
    now = datetime.now(UTC)
    async with platform_sessionmaker()() as session, session.begin():
        stuck = (
            await session.execute(
                select(Message)
                .where(Message.status == "sending", Message.created_at < now - timedelta(minutes=10))
                .with_for_update(skip_locked=True)
                .limit(limit)
            )
        ).scalars()
        failed = 0
        for message in stuck:
            _fail(message, "delivery_unknown", "Sending did not finish. Check with the customer before resending.")
            failed += 1
        rows = await session.execute(
            select(Message.tenant_id, Message.id)
            .where(Message.status == "queued", Message.created_at < now - timedelta(minutes=1))
            .order_by(Message.created_at)
            .limit(limit)
        )
        return [(r.tenant_id, r.id) for r in rows], failed
