"""The public website, without logging in: /api/v1/public/*.

No session is read here. The CSRF check of the whole API applies too: the page fetches that token without logging in.
"""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Header, Request, Response
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import platform_sessionmaker
from app.core.exceptions import AppError
from app.core.logging import get_logger
from app.models import PlatformSetting
from app.schemas.platform import SiteContact
from app.schemas.website import ContactRequestIn, DeletionCode, DeletionCodeIn, DeletionRequestIn, DeletionStatusOut
from app.services import website_requests
from app.services.idempotency import validate_key
from app.services.mail import outbox
from app.services.rate_limit import client_address

router = APIRouter(prefix="/public", tags=["public"])
log = get_logger(__name__)

IdempotencyKey = Annotated[str | None, Header(alias="Idempotency-Key")]


class NotSaved(AppError):
    status, code, title = 503, "try_again", "We could not do this now. Please try again."


class LooksAutomatic(AppError):
    status, code, title = 400, "not_accepted", "We could not accept this request"


@asynccontextmanager
async def _session() -> AsyncIterator[AsyncSession]:
    """A platform transaction. A database error shows the values it was saving, so only its name is logged."""
    try:
        async with platform_sessionmaker()() as session, session.begin():
            yield session
    except SQLAlchemyError as exc:
        log.error("website_request_failed", error=type(exc).__name__)
        raise NotSaved() from None


def _refuse_programs(body: ContactRequestIn | DeletionRequestIn) -> None:
    """Refused openly, not dropped in silence: a person caught by mistake must see that nothing was sent."""
    if body.website:
        log.info("website_trap_filled")
        raise LooksAutomatic()


@router.get("/site")
async def site(response: Response) -> SiteContact:
    async with platform_sessionmaker()() as session:
        row = await session.get(PlatformSetting, 1)
    response.headers["Cache-Control"] = "no-cache"  # tiny lookup; edits show at once
    return SiteContact(
        support_phone=row.support_phone if row else None, support_email=row.support_email if row else None
    )


@router.post("/contact-requests", status_code=204)
async def send_contact_request(
    body: ContactRequestIn, request: Request, background: BackgroundTasks, idempotency_key: IdempotencyKey = None
) -> None:
    key = validate_key(idempotency_key)
    _refuse_programs(body)
    async with _session() as session:
        alert = await website_requests.add_contact(session, body, key=key, address=client_address(request))
    background.add_task(outbox.dispatch, alert)


@router.post("/deletion-requests", status_code=201)
async def send_deletion_request(
    body: DeletionRequestIn, request: Request, background: BackgroundTasks, idempotency_key: IdempotencyKey = None
) -> DeletionCode:
    """Gives the code to keep. It is the only way to ask about the request later."""
    key = validate_key(idempotency_key)
    _refuse_programs(body)
    async with _session() as session:
        code, alert = await website_requests.add_deletion(session, body, key=key, address=client_address(request))
    background.add_task(outbox.dispatch, alert)
    return DeletionCode(code=code)


@router.post("/deletion-requests/status")
async def check_deletion_request(body: DeletionCodeIn, request: Request) -> DeletionStatusOut:
    """The code comes in the body, so it stays out of addresses and logs. Answers the status and nothing else."""
    async with _session() as session:
        status = await website_requests.deletion_status(session, body.code, address=client_address(request))
    return DeletionStatusOut.model_validate({"status": status})
