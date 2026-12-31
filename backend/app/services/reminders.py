"""Renewal reminders: tell each business Owner before their package ends, and when it has.

Sent at 15, 7, 3 and 1 days before the end date, once when the grace period starts, once when access
pauses. Each is recorded in ``subscription_reminders`` so a re-run (or two workers) never sends twice.
A package that is added or renewed late gets the reminder that is due now, not the ones already past.
"""

import uuid
from datetime import UTC, date, datetime

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import (
    MembershipRole,
    Role,
    Subscription,
    SubscriptionReminder,
    Tenant,
    TenantMembership,
    User,
)
from app.services.mail import outbox
from app.services.subscriptions import tenant_today

THRESHOLDS = (1, 3, 7, 15)  # days before the end date


def end_date(sub: Subscription) -> date:
    return sub.trial_ends_at if sub.status == "TRIAL" and sub.trial_ends_at else sub.expiry_date


def due_kind(status: str, days_left: int) -> str | None:
    """Which reminder is due today (before checking whether it was already sent)."""
    if status == "GRACE":
        return "grace"
    if status == "EXPIRED":
        return "expired"
    if status in ("TRIAL", "ACTIVE") and 0 <= days_left <= max(THRESHOLDS):
        return f"d{next(t for t in THRESHOLDS if t >= max(days_left, 1))}"
    return None


async def _owners(session: AsyncSession, tenant_id: uuid.UUID) -> list[User]:
    rows = await session.execute(
        select(User)
        .join(TenantMembership, TenantMembership.user_id == User.id)
        .join(MembershipRole, MembershipRole.membership_id == TenantMembership.id)
        .join(Role, Role.id == MembershipRole.role_id)
        .where(
            TenantMembership.tenant_id == tenant_id,
            TenantMembership.status == "active",
            Role.code == "OWNER",
            User.is_active.is_(True),
            User.deleted_at.is_(None),
        )
    )
    return list(rows.scalars().unique().all())


async def send_due(session: AsyncSession, now: datetime | None = None) -> list[uuid.UUID]:
    """Queue every reminder that is due and not yet sent. Returns the queued email ids (dispatch after commit)."""
    queued: list[uuid.UUID] = []
    rows = await session.execute(
        select(Subscription, Tenant)
        .join(Tenant, Tenant.id == Subscription.tenant_id)
        .where(Subscription.status.in_(("TRIAL", "ACTIVE", "GRACE", "EXPIRED")))
    )
    for sub, tenant in rows.all():
        end = end_date(sub)
        days_left = (end - tenant_today(tenant.timezone, now or datetime.now(UTC))).days
        kind = due_kind(sub.status, days_left)
        if kind is None:
            continue
        claimed = (
            await session.execute(
                pg_insert(SubscriptionReminder)
                .values(subscription_id=sub.id, kind=kind, expiry_date=end)
                .on_conflict_do_nothing(constraint="subscription_reminders_subscription_id_kind_expiry_date_key")
                .returning(SubscriptionReminder.id)
            )
        ).scalar_one_or_none()
        if claimed is None:
            continue  # already sent for this end date
        for owner in await _owners(session, tenant.id):
            email_id = await outbox.queue(
                session,
                kind="renewal_reminder",
                to_email=owner.email,
                to_name=owner.full_name,
                tenant_id=tenant.id,
                dedupe_key=f"reminder:{sub.id}:{kind}:{end}:{owner.id}",
                params={
                    "name": owner.full_name,
                    "business": tenant.business_name,
                    "reminder": kind,
                    "date": end.strftime("%d %b %Y"),
                    "trial": sub.trial_ends_at is not None,
                    "grace_days": sub.grace_period_days,
                },
            )
            if email_id:
                queued.append(email_id)
    return queued
