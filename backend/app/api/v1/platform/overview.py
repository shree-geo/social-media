"""Platform overview: how the business is doing, and who needs a call — /api/v1/platform/overview"""

from collections import defaultdict
from datetime import date
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import select

from app.api.deps import PLATFORM_ADMINS, PlatformContext, require_platform_role
from app.models import MembershipRole, Plan, Role, Subscription, Tenant, TenantMembership, User
from app.services.subscriptions import _CYCLE_MONTHS, effective_status, tenant_today

router = APIRouter(tags=["platform"])

Admin = Annotated[PlatformContext, Depends(require_platform_role(*PLATFORM_ADMINS))]

_CENT = Decimal("0.01")


class MoneyTotal(BaseModel):
    currency: str
    amount: Decimal


class AttentionItem(BaseModel):
    tenant_id: str
    business_name: str
    plan_name: str
    status: str
    billing_cycle: str
    amount_per_period: Decimal  # package price minus the business's discount
    currency: str
    expiry_date: date
    days_remaining: int  # negative: days since it ran out
    owner_name: str | None
    owner_phone: str | None
    owner_email: str | None


class Overview(BaseModel):
    businesses: int
    counts: dict[str, int]  # by current status: TRIAL, ACTIVE, GRACE, EXPIRED, SUSPENDED
    mrr: list[MoneyTotal]  # monthly recurring revenue: businesses with an ACTIVE paid subscription
    at_risk: list[MoneyTotal]  # the same measure for businesses in their grace period
    expiring_within_days: int
    expiring: list[AttentionItem]  # trial or active, running out soon
    overdue: list[AttentionItem]  # in grace or expired: the ones to chase


def per_month(amount: Decimal, discount: Decimal, billing_cycle: str) -> Decimal:
    """What one subscription contributes each month: (price - discount) spread over its billing period."""
    net = max(amount - discount, Decimal(0))
    return net / _CYCLE_MONTHS[billing_cycle]


def _totals(by_currency: dict[str, Decimal]) -> list[MoneyTotal]:
    return [MoneyTotal(currency=c, amount=a.quantize(_CENT)) for c, a in sorted(by_currency.items())]


@router.get("/overview")
async def overview(ctx: Admin, expiring_within_days: Annotated[int, Query(ge=1, le=90)] = 14) -> Overview:
    rows = (
        await ctx.session.execute(
            select(Tenant, Subscription, Plan.name)
            .join(Subscription, (Subscription.tenant_id == Tenant.id) & (Subscription.status != "CANCELLED"))
            .join(Plan, Plan.id == Subscription.plan_id)
            .where(Tenant.deleted_at.is_(None))
        )
    ).all()

    owners: dict[object, tuple[str, str | None, str]] = {}
    owner_rows = await ctx.session.execute(
        select(TenantMembership.tenant_id, User.full_name, User.phone, User.email)
        .join(User, User.id == TenantMembership.user_id)
        .join(MembershipRole, MembershipRole.membership_id == TenantMembership.id)
        .join(Role, Role.id == MembershipRole.role_id)
        .where(Role.code == "OWNER")
        .order_by(TenantMembership.created_at.desc())  # the earliest owner wins below
    )
    for tenant_id, name, phone, email in owner_rows:
        owners[tenant_id] = (name, phone, email)

    counts: dict[str, int] = defaultdict(int)
    mrr: dict[str, Decimal] = defaultdict(Decimal)
    at_risk: dict[str, Decimal] = defaultdict(Decimal)
    expiring: list[AttentionItem] = []
    overdue: list[AttentionItem] = []

    for tenant, sub, plan_name in rows:
        today = tenant_today(tenant.timezone)
        status = effective_status(
            sub.status,
            trial_ends_at=sub.trial_ends_at,
            expiry_date=sub.expiry_date,
            grace_period_days=sub.grace_period_days,
            today=today,
        )
        counts[status] += 1
        monthly = per_month(sub.price_amount, sub.discount_amount, sub.billing_cycle)
        if status == "ACTIVE":
            mrr[sub.currency] += monthly
        elif status == "GRACE":
            at_risk[sub.currency] += monthly

        days = (sub.expiry_date - today).days
        owner = owners.get(tenant.id)
        item = AttentionItem(
            tenant_id=str(tenant.id),
            business_name=tenant.business_name,
            plan_name=plan_name,
            status=status,
            billing_cycle=sub.billing_cycle,
            amount_per_period=max(sub.price_amount - sub.discount_amount, Decimal(0)),
            currency=sub.currency,
            expiry_date=sub.expiry_date,
            days_remaining=days,
            owner_name=owner[0] if owner else None,
            owner_phone=owner[1] if owner else None,
            owner_email=owner[2] if owner else None,
        )
        if status in ("ACTIVE", "TRIAL") and 0 <= days <= expiring_within_days:
            expiring.append(item)
        elif status in ("GRACE", "EXPIRED"):
            overdue.append(item)

    expiring.sort(key=lambda i: i.days_remaining)
    overdue.sort(key=lambda i: i.days_remaining)  # longest overdue first
    return Overview(
        businesses=len(rows),
        counts={s: counts.get(s, 0) for s in ("TRIAL", "ACTIVE", "GRACE", "EXPIRED", "SUSPENDED")},
        mrr=_totals(mrr),
        at_risk=_totals(at_risk),
        expiring_within_days=expiring_within_days,
        expiring=expiring,
        overdue=overdue,
    )
