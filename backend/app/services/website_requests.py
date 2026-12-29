"""Requests from the public website's forms (DATABASE.md §6).

Anyone can reach this code and it uses the platform connection, so it stays small: it adds one row, or
answers with one status. It never gives back what a person wrote.
"""

import re
import secrets
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.ids import new_id
from app.models import ContactRequest, DeletionRequest
from app.schemas.website import ContactRequestIn, DeletionRequestIn
from app.services import rate_limit
from app.services.idempotency import IdempotencyKeyReused

SENDS_PER_ADDRESS = 5
SENDS_PER_PERSON = 3
CHECKS_PER_ADDRESS = 20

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


async def add_contact(session: AsyncSession, body: ContactRequestIn, *, key: str, address: str) -> None:
    wrote = body.model_dump(exclude={"website"})
    await _add_once(session, ContactRequest, key, wrote, {}, body.phone, address)


async def add_deletion(session: AsyncSession, body: DeletionRequestIn, *, key: str, address: str) -> str:
    wrote = body.model_dump(exclude={"website"})
    extra = {"code": new_code(), "source": "form"}
    return (await _add_once(session, DeletionRequest, key, wrote, extra, body.contact, address)).code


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
