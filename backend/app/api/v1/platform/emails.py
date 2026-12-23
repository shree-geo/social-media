"""Emails we sent (or tried to) for the platform team: see what failed, and send it again.

/api/v1/platform/emails. Admin-console only. The message body is never shown or stored once sent.
"""

import uuid
from datetime import datetime
from typing import Annotated, Literal

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import func, select

from app.api.deps import PLATFORM_ADMINS, PlatformContext, require_platform_role
from app.core.config import get_settings
from app.models import EmailOutbox, Tenant
from app.services import audit
from app.services.mail import outbox

router = APIRouter(tags=["platform"])

Admin = Annotated[PlatformContext, Depends(require_platform_role(*PLATFORM_ADMINS))]
Status = Literal["all", "problems", "queued", "sent", "failed", "dead"]


class EmailOut(BaseModel):
    id: str
    kind: str
    to_email: str
    status: str
    attempts: int
    last_error: str | None
    created_at: datetime
    sent_at: datetime | None
    next_attempt_at: datetime | None
    business_name: str | None


class EmailPage(BaseModel):
    items: list[EmailOut]
    total: int
    page: int
    page_size: int
    problem_total: int  # failed + given up, whichever tab is open
    configured: bool  # false until SMTP_HOST and EMAIL_FROM are set


@router.get("/emails")
async def list_emails(
    ctx: Admin,
    status: Status = "problems",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 25,
) -> EmailPage:
    wanted = {
        "all": None,
        "problems": ("failed", "dead"),
        "queued": ("queued", "sending"),
        "sent": ("sent",),
        "failed": ("failed",),
        "dead": ("dead",),
    }[status]
    where = [EmailOutbox.status.in_(wanted)] if wanted else []
    total = (await ctx.session.execute(select(func.count()).select_from(EmailOutbox).where(*where))).scalar_one()
    problem_total = (
        await ctx.session.execute(
            select(func.count()).select_from(EmailOutbox).where(EmailOutbox.status.in_(("failed", "dead")))
        )
    ).scalar_one()
    rows = (
        await ctx.session.execute(
            select(EmailOutbox, Tenant.business_name)
            .outerjoin(Tenant, Tenant.id == EmailOutbox.tenant_id)
            .where(*where)
            .order_by(EmailOutbox.created_at.desc())
            .limit(page_size)
            .offset((page - 1) * page_size)
        )
    ).all()
    items = [
        EmailOut(
            id=str(e.id),
            kind=e.kind,
            to_email=e.to_email,
            status=e.status,
            attempts=e.attempts,
            last_error=e.last_error,
            created_at=e.created_at,
            sent_at=e.sent_at,
            next_attempt_at=e.next_attempt_at,
            business_name=name,
        )
        for e, name in rows
    ]
    return EmailPage(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        problem_total=problem_total,
        configured=get_settings().email_configured,
    )


@router.post("/emails/{email_id}/retry", status_code=202)
async def retry_email(email_id: uuid.UUID, ctx: Admin, background: BackgroundTasks) -> dict[str, str]:
    """Give a failed or given-up email a fresh set of attempts."""
    if not await outbox.send_again(ctx.session, email_id):
        raise HTTPException(409, "Only an email that failed or gave up can be sent again.")
    await audit.record(
        ctx.session,
        action="EMAIL_RETRIED",
        actor_type="platform_user",
        actor_id=ctx.user_id,
        tenant_id=None,
        resource_type="email",
        resource_id=email_id,
        request=ctx.request,
    )
    background.add_task(outbox.dispatch, email_id)
    return {"status": "queued"}
