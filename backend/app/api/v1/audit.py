"""Activity log for the business owner: /api/v1/audit-logs (who did what, newest first)."""

import uuid
from datetime import datetime
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import func, select

from app.api.deps import TenantContext, require
from app.models import AuditLog, User

router = APIRouter(prefix="/audit-logs", tags=["audit"])

Reader = Annotated[TenantContext, Depends(require("audit.read"))]


class AuditItem(BaseModel):
    id: str
    created_at: datetime
    action: str
    actor_type: str
    actor_id: str | None
    actor_name: str
    resource_type: str | None
    resource_id: str | None
    before: dict[str, Any] | None
    after: dict[str, Any] | None


class AuditPage(BaseModel):
    items: list[AuditItem]
    total: int
    page: int
    page_size: int


def _actor_name(row: AuditLog, names: dict[uuid.UUID, str]) -> str:
    if row.actor_type == "platform_user":
        return "MyLeadToday team"  # our staff's identities are not shown to the business
    if row.actor_type == "system":
        return "System"
    return names.get(row.actor_id, "Former staff member") if row.actor_id else "Unknown"


@router.get("")
async def list_audit_logs(
    ctx: Reader,
    action: Annotated[str | None, Query(max_length=60, pattern=r"^[A-Z_]+$")] = None,
    actor_id: uuid.UUID | None = None,
    page: Annotated[int, Query(ge=1, le=100_000)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 25,
) -> AuditPage:
    """Newest first. The log only ever grows, so page numbers stay stable enough for browsing."""
    where = [AuditLog.tenant_id == ctx.tenant_id]
    if action:
        where.append(AuditLog.action == action)
    if actor_id:
        where += [AuditLog.actor_type == "user", AuditLog.actor_id == actor_id]
    total = (await ctx.session.execute(select(func.count()).select_from(AuditLog).where(*where))).scalar_one()
    rows = (
        (
            await ctx.session.execute(
                select(AuditLog)
                .where(*where)
                .order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
                .limit(page_size)
                .offset((page - 1) * page_size)
            )
        )
        .scalars()
        .all()
    )
    actor_ids = {r.actor_id for r in rows if r.actor_type == "user" and r.actor_id}
    names: dict[uuid.UUID, str] = {}
    if actor_ids:
        names = dict((await ctx.session.execute(select(User.id, User.full_name).where(User.id.in_(actor_ids)))).all())
    return AuditPage(
        items=[
            AuditItem(
                id=str(r.id),
                created_at=r.created_at,
                action=r.action,
                actor_type=r.actor_type,
                actor_id=str(r.actor_id) if r.actor_id else None,
                actor_name=_actor_name(r, names),
                resource_type=r.resource_type,
                resource_id=str(r.resource_id) if r.resource_id else None,
                before=r.before,
                after=r.after,
            )
            for r in rows
        ],
        total=total,
        page=page,
        page_size=page_size,
    )
