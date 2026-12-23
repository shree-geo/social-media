"""The email outbox: queue inside the caller's transaction, send from a worker, retry, give up visibly.

Why a queue: an email must never be lost because the mail server blinked, and a password reset must not
fail because email is slow. Secrets in the body (set-password links) are sealed with the app's encryption
key while queued and wiped as soon as the message is sent.
"""

import json
import uuid
from datetime import UTC, datetime, timedelta
from email.message import EmailMessage
from email.utils import formataddr, make_msgid
from functools import lru_cache
from typing import Any

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.sql import text

from app.core.config import get_settings
from app.core.crypto import seal, unseal
from app.core.database import runtime_sessionmaker
from app.core.ids import new_id
from app.core.logging import get_logger
from app.models import EmailOutbox, PlatformSetting
from app.services.mail import templates
from app.services.mail.layout import LOGO_CID, LOGO_PATH, Rendered
from app.services.mail.transport import NotConfigured, get_transport
from app.workers.queue import enqueue

log = get_logger(__name__)

MAX_ATTEMPTS = 6
_BACKOFF = (60, 300, 900, 3600, 21600)  # seconds before attempt 2, 3, 4, 5, 6
_LEASE = timedelta(minutes=10)  # a worker that dies mid-send is picked up again after this


def _aad(email_id: uuid.UUID) -> bytes:
    return f"email_outbox|{email_id}".encode()


async def queue(
    session: AsyncSession,
    *,
    kind: str,
    to_email: str,
    to_name: str | None = None,
    params: dict[str, Any],
    tenant_id: uuid.UUID | None = None,
    dedupe_key: str | None = None,
) -> uuid.UUID | None:
    """Add one email to the outbox in the caller's transaction. ``None`` means it was already queued (dedupe_key)."""
    if kind not in templates.REGISTRY:
        raise ValueError(f"unknown email kind {kind!r}")
    email_id = new_id()
    values = {
        "id": email_id,
        "kind": kind,
        "to_email": to_email.strip(),
        "to_name": to_name,
        "payload_enc": seal(json.dumps(params, default=str).encode(), _aad(email_id)),
        "tenant_id": tenant_id,
        "dedupe_key": dedupe_key,
    }
    statement = pg_insert(EmailOutbox).values(**values)
    if dedupe_key:
        statement = statement.on_conflict_do_nothing(
            index_elements=["dedupe_key"], index_where=text("dedupe_key IS NOT NULL")
        )
    inserted = (await session.execute(statement.returning(EmailOutbox.id))).scalar_one_or_none()
    return inserted


async def dispatch(*email_ids: uuid.UUID | None) -> None:
    """After the transaction commits: ask a worker to send. The sweeper covers a missed call within a minute."""
    for email_id in email_ids:
        if email_id is not None:
            await enqueue("emails.send", email_id=str(email_id))


async def _context(session: AsyncSession) -> templates.Context:
    row = await session.get(PlatformSetting, 1)
    return templates.Context(
        app_name=get_settings().app_name,
        support_phone=row.support_phone if row else None,
        support_email=row.support_email if row else None,
    )


@lru_cache(maxsize=1)
def _logo_bytes() -> bytes:
    return LOGO_PATH.read_bytes()


def _message(rendered: Rendered, *, kind: str, to_email: str, to_name: str | None) -> EmailMessage:
    settings = get_settings()
    message = EmailMessage()
    message["From"] = settings.email_sender
    message["To"] = formataddr((to_name or "", to_email))
    message["Subject"] = rendered.subject
    message["Message-ID"] = make_msgid(domain=settings.email_from.rpartition("@")[2] or None)
    message["Auto-Submitted"] = "auto-generated"
    message["X-Email-Kind"] = kind
    message.set_content(rendered.text)
    message.add_alternative(rendered.html, subtype="html")
    html_part = message.get_body(preferencelist=("html",))
    if html_part is not None:  # the logo travels inside the email, so it shows without any web address
        html_part.add_related(_logo_bytes(), maintype="image", subtype="png", cid=f"<{LOGO_CID}>", filename="logo.png")
    return message


def _retry_delay(attempts: int) -> timedelta:
    return timedelta(seconds=_BACKOFF[min(attempts - 1, len(_BACKOFF) - 1)])


async def deliver(email_id: uuid.UUID) -> str:
    """Send one queued email. Safe to call twice: only one caller wins the row."""
    now = datetime.now(UTC)
    async with runtime_sessionmaker()() as session, session.begin():
        row = (
            await session.execute(
                select(EmailOutbox).where(EmailOutbox.id == email_id).with_for_update(skip_locked=True)
            )
        ).scalar_one_or_none()
        if row is None:
            return "missing"
        leased_out = row.status == "sending" and row.next_attempt_at is not None and row.next_attempt_at <= now
        if row.status not in ("queued", "failed") and not leased_out:
            return row.status
        if row.payload_enc is None:
            row.status, row.last_error = "dead", "The message body is gone."
            return "dead"
        row.status = "sending"
        row.next_attempt_at = now + _LEASE
        kind, to_email, to_name = row.kind, row.to_email, row.to_name
        params = json.loads(unseal(row.payload_enc, _aad(email_id)))
        context = await _context(session)

    error: str | None = None
    try:
        message = _message(templates.render(kind, params, context), kind=kind, to_email=to_email, to_name=to_name)
        await get_transport().send(message)
    except NotConfigured as exc:
        error = str(exc)
    except Exception as exc:
        log.warning("email_send_failed", kind=kind, exc_info=True)
        error = f"{type(exc).__name__}: {exc}"[:500]

    async with runtime_sessionmaker()() as session, session.begin():
        row = (
            await session.execute(select(EmailOutbox).where(EmailOutbox.id == email_id).with_for_update())
        ).scalar_one()
        if error is None:
            row.status, row.sent_at, row.payload_enc, row.last_error = "sent", datetime.now(UTC), None, None
            row.next_attempt_at = None
            return "sent"
        row.attempts += 1
        row.last_error = error
        if row.attempts >= MAX_ATTEMPTS:
            row.status, row.next_attempt_at = "dead", None
        else:
            row.status = "failed"
            row.next_attempt_at = datetime.now(UTC) + _retry_delay(row.attempts)
        return row.status


async def due(limit: int = 100) -> list[uuid.UUID]:
    """Sweeper: emails nobody picked up, ones waiting to retry, and ones a dead worker left half sent."""
    now = datetime.now(UTC)
    async with runtime_sessionmaker()() as session, session.begin():
        rows = await session.execute(
            select(EmailOutbox.id)
            .where(
                ((EmailOutbox.status == "queued") & (EmailOutbox.created_at < now - timedelta(minutes=1)))
                | ((EmailOutbox.status.in_(("failed", "sending"))) & (EmailOutbox.next_attempt_at <= now))
            )
            .order_by(EmailOutbox.created_at)
            .limit(limit)
        )
        return list(rows.scalars().all())


async def send_again(session: AsyncSession, email_id: uuid.UUID) -> bool:
    """Admin action: give a failed or dead email a fresh set of attempts. False if it can't be retried."""
    row = (
        await session.execute(select(EmailOutbox).where(EmailOutbox.id == email_id).with_for_update())
    ).scalar_one_or_none()
    if row is None or row.status not in ("failed", "dead") or row.payload_enc is None:
        return False
    row.status, row.attempts, row.next_attempt_at = "queued", 0, None
    return True
