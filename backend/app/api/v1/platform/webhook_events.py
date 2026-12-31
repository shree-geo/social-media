"""Incoming provider deliveries that failed: look at them, and send them through again.

/api/v1/platform/webhook-events. Admin-console only: these rows are not tied to one business
(the business is often unknown when a delivery arrives), so owners never see them.
"""

import uuid
from datetime import datetime
from typing import Annotated, Literal

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import func, select

from app.api.deps import PLATFORM_ADMINS, PlatformContext, require_platform_role
from app.models import Tenant, WebhookEvent
from app.services import audit
from app.workers.queue import enqueue

router = APIRouter(tags=["platform"])

Admin = Annotated[PlatformContext, Depends(require_platform_role(*PLATFORM_ADMINS))]


class WebhookEventOut(BaseModel):
    id: str
    provider: str
    event_type: str | None
    status: str
    retry_count: int
    error_message: str | None
    received_at: datetime
    next_retry_at: datetime | None
    tenant_id: str | None
    business_name: str | None


class WebhookEventPage(BaseModel):
    items: list[WebhookEventOut]
    total: int
    page: int
    page_size: int
    dead_total: int  # for the sidebar/summary, whichever tab is open


@router.get("/webhook-events")
async def list_webhook_events(
    ctx: Admin,
    status: Literal["dead", "failed"] = "dead",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 25,
) -> WebhookEventPage:
    where = WebhookEvent.processing_status == status
    total = (await ctx.session.execute(select(func.count()).select_from(WebhookEvent).where(where))).scalar_one()
    dead_total = (
        await ctx.session.execute(
            select(func.count()).select_from(WebhookEvent).where(WebhookEvent.processing_status == "dead")
        )
    ).scalar_one()
    rows = (
        await ctx.session.execute(
            select(WebhookEvent, Tenant.business_name)
            .outerjoin(Tenant, Tenant.id == WebhookEvent.tenant_id)
            .where(where)
            .order_by(WebhookEvent.received_at.desc())
            .limit(page_size)
            .offset((page - 1) * page_size)
        )
    ).all()
    items = [
        WebhookEventOut(
            id=str(e.id),
            provider=e.provider,
            event_type=e.event_type,
            status=e.processing_status,
            retry_count=e.retry_count,
            error_message=e.error_message,
            received_at=e.received_at,
            next_retry_at=e.next_retry_at,
            tenant_id=str(e.tenant_id) if e.tenant_id else None,
            business_name=name,
        )
        for e, name in rows
    ]
    return WebhookEventPage(items=items, total=total, page=page, page_size=page_size, dead_total=dead_total)


@router.post("/webhook-events/{event_id}/retry", status_code=202)
async def retry_webhook_event(event_id: uuid.UUID, ctx: Admin, background: BackgroundTasks) -> dict[str, str]:
    """Give a given-up delivery a fresh set of attempts. Safe: every processing step is idempotent."""
    row = (
        await ctx.session.execute(select(WebhookEvent).where(WebhookEvent.id == event_id).with_for_update())
    ).scalar_one_or_none()
    if row is None:
        raise HTTPException(404, "That delivery no longer exists.")
    if row.processing_status != "dead":
        raise HTTPException(409, "Only a delivery that gave up can be sent through again.")
    before = {"status": row.processing_status, "retry_count": row.retry_count, "error": row.error_message}
    row.processing_status = "received"
    row.retry_count = 0
    row.next_retry_at = None
    await ctx.session.flush()
    await audit.record(
        ctx.session,
        action="WEBHOOK_EVENT_RETRIED",
        actor_type="platform_user",
        actor_id=ctx.user_id,
        tenant_id=None,  # an internal admin action: not shown in a business's own Activity screen
        resource_type="webhook_event",
        resource_id=row.id,
        before=before,
        after={"status": "received", "provider": row.provider, "event_type": row.event_type},
        request=ctx.request,
    )
    background.add_task(enqueue, "webhooks.process_event", event_id=str(row.id))
    return {"status": "received"}
