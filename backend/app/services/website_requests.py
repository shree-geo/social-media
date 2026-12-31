"""Requests from the public website's forms (DATABASE.md §6).

Anyone can reach this code and it uses the platform connection, so it stays small: it adds one row, or
answers with one status. It never gives back what a person wrote.
"""

import re
import secrets
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any, Literal

from dateutil.relativedelta import relativedelta
from sqlalchemy import delete, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.ids import new_id
from app.models import ContactRequest, DeletionRequest, PlatformSetting
from app.schemas.website import ContactRequestIn, DeletionRequestIn
from app.services import rate_limit
from app.services.idempotency import IdempotencyKeyReused
from app.services.mail import outbox

SENDS_PER_ADDRESS = 5
SENDS_PER_PERSON = 3
CHECKS_PER_ADDRESS = 20

KEEP_CONTACT = relativedelta(months=12)  # counted from the day it arrived
KEEP_DETAILS = timedelta(days=90)  # counted from the day a deletion request was closed

# Without 0, O, 1, I and L, so a code can be read out on the phone.
_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
_OURS = re.compile(r"MLT([A-Z0-9]{4})([A-Z0-9]{4})([A-Z0-9]{4})")


def new_code() -> str:
    """Such as MLT-7K4F-9Q2M-X8TD: random, so nobody can guess another person's code."""
    return "-".join(["MLT", *("".join(secrets.choice(_ALPHABET) for _ in range(4)) for _ in range(3))])


def clean_code(typed: str) -> str:
    """The code as we store it, however it was typed: small letters, spaces, missing or long dashes."""
    plain = re.sub(r"[^A-Z0-9]", "", typed.upper())
    ours = _OURS.fullmatch(plain)
    return "-".join(["MLT", *ours.groups()]) if ours else plain  # Meta's older codes have no dashes


async def _limit(address: str, person: str) -> None:
    await rate_limit.check("website_send", address, limit=SENDS_PER_ADDRESS)
    await rate_limit.check("website_send_person", person.lower(), limit=SENDS_PER_PERSON)


async def _add_once[T: ContactRequest | DeletionRequest](
    session: AsyncSession,
    model: type[T],
    key: str,
    wrote: dict[str, Any],
    extra: dict[str, Any],
    limit_as: str,
    address: str,
) -> T:
    """Save the row, or return the one this key already saved: a second press must not send twice."""

    async def saved() -> T | None:
        return (await session.execute(select(model).where(model.request_key == key))).scalar_one_or_none()

    row = await saved()
    if row is None:
        await _limit(address, limit_as)
        await session.execute(
            insert(model)
            .values(id=new_id(), request_key=key, **wrote, **extra)
            .on_conflict_do_nothing(index_elements=["request_key"])
        )
        row = await saved()
        assert row is not None  # ours, or the one a second press saved just before
    if any(getattr(row, field) != value for field, value in wrote.items()):
        raise IdempotencyKeyReused()
    return row


async def _alert(
    session: AsyncSession, kind: Literal["contact", "deletion"], request_id: uuid.UUID
) -> uuid.UUID | None:
    """Queue one email to our support address: that something came, never who wrote or what."""
    settings = await session.get(PlatformSetting, 1)
    if settings is None or not settings.support_email:
        return None  # it still waits in the admin console
    return await outbox.queue(
        session,
        kind="website_request",
        to_email=settings.support_email,
        params={"request": kind, "link": f"{get_settings().app_base_url}/admin/requests?tab={kind}"},
        dedupe_key=f"website_request:{request_id}",
    )


async def add_contact(session: AsyncSession, body: ContactRequestIn, *, key: str, address: str) -> uuid.UUID | None:
    """Returns the alert email to dispatch after the commit, if one was queued."""
    wrote = body.model_dump(exclude={"website"})
    row = await _add_once(session, ContactRequest, key, wrote, {}, body.phone, address)
    return await _alert(session, "contact", row.id)


async def add_deletion(
    session: AsyncSession, body: DeletionRequestIn, *, key: str, address: str
) -> tuple[str, uuid.UUID | None]:
    """Returns the code, and the alert email to dispatch after the commit."""
    wrote = body.model_dump(exclude={"website"})
    extra = {"code": new_code(), "source": "form"}
    row = await _add_once(session, DeletionRequest, key, wrote, extra, body.contact, address)
    return row.code, await _alert(session, "deletion", row.id)


async def add_meta_deletion(session: AsyncSession) -> DeletionRequest:
    """A request that came through Meta. The caller has already removed the data, so it starts as done."""
    row = DeletionRequest(code=new_code(), source="meta", status="done", closed_at=datetime.now(UTC))
    session.add(row)
    await session.flush()
    return row


async def deletion_status(session: AsyncSession, typed: str, *, address: str) -> str:
    await rate_limit.check("website_code", address, limit=CHECKS_PER_ADDRESS)
    found = await session.execute(select(DeletionRequest.status).where(DeletionRequest.code == clean_code(typed)))
    return found.scalar_one_or_none() or "unknown"


async def clean_up(session: AsyncSession, *, now: datetime | None = None) -> tuple[int, int]:
    """Daily: how many contact requests were deleted, and how many closed deletion requests were emptied."""
    now = now or datetime.now(UTC)
    old = await session.execute(
        delete(ContactRequest).where(ContactRequest.created_at < now - KEEP_CONTACT).returning(ContactRequest.id)
    )
    emptied = await session.execute(
        update(DeletionRequest)
        .where(DeletionRequest.closed_at < now - KEEP_DETAILS, DeletionRequest.details_cleared_at.is_(None))
        .values(identifier=None, contact=None, shop_name=None, staff_note=None, details_cleared_at=now)
        .returning(DeletionRequest.id)
    )
    return len(old.all()), len(emptied.all())
