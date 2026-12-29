"""Requests from the public website, for our whole team: /api/v1/platform/{contact,deletion}-requests.

A list shows only what is needed to pick a request. Phone, email, message and notes come when one is opened,
and opening or changing it goes to the audit log: the request's id and status, never what a person wrote.
"""

import uuid
from datetime import UTC, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import PLATFORM_ALL, PlatformContext, require_platform_role
from app.core.exceptions import AppError, Conflict, NotFound
from app.models import ContactRequest, DeletionRequest, PlatformUser
from app.schemas.auth import StrictModel
from app.services import audit

router = APIRouter(tags=["platform"])

AnyStaff = Annotated[PlatformContext, Depends(require_platform_role(*PLATFORM_ALL))]
Page = Annotated[int, Query(ge=1)]
PageSize = Annotated[int, Query(ge=1, le=100)]
type Note = Annotated[str | None, Field(max_length=2000, pattern=r"^[^\x00]*$")]

type ContactStatus = Literal["new", "handled"]
type DeletionStatus = Literal["received", "working", "done", "refused"]
CLOSED = ("done", "refused")


class ReasonNeeded(AppError):
    status, code, title = 422, "reason_needed", "Write in the note what could not be deleted, and why"


class _Row(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    shop_name: str | None
    created_at: datetime


class ContactRow(_Row):
    name: str
    status: ContactStatus


class ContactOut(ContactRow):
    phone: str
    email: str | None
    channels: list[str]
    message: str
    locale: str
    staff_note: str | None
    handled_at: datetime | None
    handled_by_name: str | None = None


class DeletionRow(_Row):
    code: str
    source: Literal["form", "meta"]
    who: Literal["customer", "owner", "staff"] | None
    status: DeletionStatus


class DeletionOut(DeletionRow):
    identifier: str | None
    contact: str | None
    locale: str | None
    staff_note: str | None
    closed_at: datetime | None
    details_cleared_at: datetime | None
    handled_by_name: str | None = None


class ContactPage(BaseModel):
    items: list[ContactRow]
    total: int
    page: int
    page_size: int


class DeletionPage(BaseModel):
    items: list[DeletionRow]
    total: int
    page: int
    page_size: int


class Waiting(BaseModel):
    """How many still need someone, for the menu and the tabs."""

    contact: int
    deletion: int


class ContactChange(StrictModel):
    status: ContactStatus
    staff_note: Note = None


class DeletionChange(StrictModel):
    status: DeletionStatus
    staff_note: Note = None


async def _load[T: ContactRequest | DeletionRequest](
    session: AsyncSession, model: type[T], request_id: uuid.UUID, *, lock: bool = False
) -> T:
    row = await session.get(model, request_id, with_for_update=lock)
    if row is None:
        raise NotFound()
    return row


async def _staff_name(session: AsyncSession, row: ContactRequest | DeletionRequest) -> str | None:
    person = await session.get(PlatformUser, row.handled_by) if row.handled_by else None
    return person.full_name if person else None


async def _log(ctx: PlatformContext, row: ContactRequest | DeletionRequest, *, before: str | None = None) -> None:
    kind = "contact_request" if isinstance(row, ContactRequest) else "deletion_request"
    await audit.record(
        ctx.session,
        action=f"{kind.upper()}_{'OPENED' if before is None else 'UPDATED'}",
        actor_type="platform_user",
        actor_id=ctx.user_id,
        tenant_id=None,
        resource_type=kind,
        resource_id=row.id,
        before=None if before is None else {"status": before},
        after=None if before is None else {"status": row.status},
        request=ctx.request,
    )


async def _contact_out(session: AsyncSession, row: ContactRequest) -> ContactOut:
    return ContactOut.model_validate(row).model_copy(update={"handled_by_name": await _staff_name(session, row)})


async def _deletion_out(session: AsyncSession, row: DeletionRequest) -> DeletionOut:
    return DeletionOut.model_validate(row).model_copy(update={"handled_by_name": await _staff_name(session, row)})


@router.get("/website-requests/waiting")
async def waiting(ctx: AnyStaff) -> Waiting:
    contact = select(func.count()).select_from(ContactRequest).where(ContactRequest.status == "new")
    deletion = select(func.count()).select_from(DeletionRequest).where(DeletionRequest.status.not_in(CLOSED))
    return Waiting(
        contact=(await ctx.session.execute(contact)).scalar_one(),
        deletion=(await ctx.session.execute(deletion)).scalar_one(),
    )


# --- contact form ------------------------------------------------------------------


@router.get("/contact-requests")
async def list_contact_requests(
    ctx: AnyStaff, status: Literal["new", "handled", "all"] = "new", page: Page = 1, page_size: PageSize = 25
) -> ContactPage:
    where = [] if status == "all" else [ContactRequest.status == status]
    total = (await ctx.session.execute(select(func.count()).select_from(ContactRequest).where(*where))).scalar_one()
    rows = await ctx.session.execute(
        select(ContactRequest)
        .where(*where)
        .order_by(ContactRequest.created_at.desc(), ContactRequest.id.desc())
        .limit(page_size)
        .offset((page - 1) * page_size)
    )
    items = [ContactRow.model_validate(row) for row in rows.scalars()]
    return ContactPage(items=items, total=total, page=page, page_size=page_size)


@router.get("/contact-requests/{request_id}")
async def open_contact_request(request_id: uuid.UUID, ctx: AnyStaff) -> ContactOut:
    row = await _load(ctx.session, ContactRequest, request_id)
    await _log(ctx, row)
    return await _contact_out(ctx.session, row)


@router.patch("/contact-requests/{request_id}")
async def change_contact_request(request_id: uuid.UUID, body: ContactChange, ctx: AnyStaff) -> ContactOut:
    """Set the status and the note together: what is sent is what is kept."""
    row = await _load(ctx.session, ContactRequest, request_id, lock=True)
    before = row.status
    row.staff_note = body.staff_note or None
    if body.status != before:
        row.status = body.status
        handled = body.status == "handled"
        row.handled_at = datetime.now(UTC) if handled else None
        row.handled_by = ctx.user_id if handled else None
    await ctx.session.flush()
    await _log(ctx, row, before=before)
    return await _contact_out(ctx.session, row)


# --- "Delete your data" ------------------------------------------------------------


@router.get("/deletion-requests")
async def list_deletion_requests(
    ctx: AnyStaff, status: Literal["open", "closed", "all"] = "open", page: Page = 1, page_size: PageSize = 25
) -> DeletionPage:
    where = {
        "open": [DeletionRequest.status.not_in(CLOSED)],
        "closed": [DeletionRequest.status.in_(CLOSED)],
        "all": [],
    }[status]
    total = (await ctx.session.execute(select(func.count()).select_from(DeletionRequest).where(*where))).scalar_one()
    rows = await ctx.session.execute(
        select(DeletionRequest)
        .where(*where)
        .order_by(DeletionRequest.created_at.desc(), DeletionRequest.id.desc())
        .limit(page_size)
        .offset((page - 1) * page_size)
    )
    items = [DeletionRow.model_validate(row) for row in rows.scalars()]
    return DeletionPage(items=items, total=total, page=page, page_size=page_size)


@router.get("/deletion-requests/{request_id}")
async def open_deletion_request(request_id: uuid.UUID, ctx: AnyStaff) -> DeletionOut:
    row = await _load(ctx.session, DeletionRequest, request_id)
    await _log(ctx, row)
    return await _deletion_out(ctx.session, row)


@router.patch("/deletion-requests/{request_id}")
async def change_deletion_request(request_id: uuid.UUID, body: DeletionChange, ctx: AnyStaff) -> DeletionOut:
    """Set the status and the note together. The person sees the status with their code, never the note."""
    row = await _load(ctx.session, DeletionRequest, request_id, lock=True)
    if row.source == "meta" or row.details_cleared_at is not None:
        raise Conflict("This request is finished and can no longer be changed.")
    if body.status == "refused" and not body.staff_note:
        raise ReasonNeeded()
    before = row.status
    row.staff_note = body.staff_note or None
    row.handled_by = ctx.user_id
    if body.status != before:
        row.status = body.status
        row.closed_at = datetime.now(UTC) if body.status in CLOSED else None
    await ctx.session.flush()
    await _log(ctx, row, before=before)
    return await _deletion_out(ctx.session, row)
