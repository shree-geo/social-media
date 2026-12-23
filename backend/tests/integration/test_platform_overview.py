"""Platform overview: monthly recurring revenue, status counts, and who is expiring or overdue."""

from datetime import date, timedelta
from decimal import Decimal
from typing import Any

import httpx
import pytest
from dateutil.relativedelta import relativedelta
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine

from app.core.ids import new_id
from app.core.security import hash_password
from tests.integration.helpers import (
    ADMIN_PASSWORD,
    ClientFactory,
    _admin_client,
    _create_tenant,
    _super_admin_plan,
)

pytestmark = pytest.mark.integration

URL = "/api/v1/platform/overview"


def _mrr(data: dict[str, Any]) -> Decimal:
    return sum((Decimal(m["amount"]) for m in data["mrr"] if m["currency"] == "NPR"), Decimal(0))


def _at_risk(data: dict[str, Any]) -> Decimal:
    return sum((Decimal(m["amount"]) for m in data["at_risk"] if m["currency"] == "NPR"), Decimal(0))


async def _overview(admin: httpx.AsyncClient, **params: int) -> dict[str, Any]:
    response = await admin.get(URL, params=params)
    assert response.status_code == 200, response.text
    data: dict[str, Any] = response.json()
    return data


def _started(days_to_expiry: int) -> date:
    """A start date for a yearly package that runs out ``days_to_expiry`` days from today."""
    return date.today() - relativedelta(years=1) + timedelta(days=days_to_expiry + 1)


async def test_revenue_counts_and_the_lists_to_chase(make_client: ClientFactory, platform_db: AsyncEngine) -> None:
    admin = await _admin_client(make_client, platform_db)
    plan_id = await _super_admin_plan(platform_db)  # yearly, NPR 24,000
    before = await _overview(admin)

    paying = await _create_tenant(admin, plan_id)  # runs a full year from today
    sub_id = dict(paying)["subscription"]["id"]  # type: ignore[index]
    discounted = await admin.patch(f"/api/v1/platform/subscriptions/{sub_id}", json={"discount_amount": "2400.00"})
    assert discounted.status_code == 200, discounted.text
    soon = await _create_tenant(admin, plan_id, start=_started(4))  # runs out in 4 days
    late = await _create_tenant(admin, plan_id, start=_started(-3))  # ran out 3 days ago: still in grace
    gone = await _create_tenant(admin, plan_id, start=_started(-30))  # well past its grace period

    after = await _overview(admin)

    # Revenue: (24,000 - 2,400) / 12 + 24,000 / 12 for the one running out soon. Grace and expired don't count.
    assert _mrr(after) - _mrr(before) == Decimal("1800.00") + Decimal("2000.00")
    assert _at_risk(after) - _at_risk(before) == Decimal("2000.00")
    counts, was = after["counts"], before["counts"]
    assert counts["ACTIVE"] - was["ACTIVE"] == 2
    assert counts["GRACE"] - was["GRACE"] == 1
    assert counts["EXPIRED"] - was["EXPIRED"] == 1
    assert after["businesses"] - before["businesses"] == 4

    expiring = {i["tenant_id"]: i for i in after["expiring"]}
    assert str(soon["tenant_id"]) in expiring and str(paying["tenant_id"]) not in expiring
    item = expiring[str(soon["tenant_id"])]
    assert item["days_remaining"] == 4 and item["owner_name"] == "Ram Sharma"
    assert item["owner_email"] == soon["owner_email"]  # so the renewal can be chased

    overdue = {i["tenant_id"]: i for i in after["overdue"]}
    assert (
        overdue[str(late["tenant_id"])]["status"] == "GRACE" and overdue[str(late["tenant_id"])]["days_remaining"] == -3
    )
    assert overdue[str(gone["tenant_id"])]["status"] == "EXPIRED"
    order = [i["tenant_id"] for i in after["overdue"]]
    assert order.index(str(gone["tenant_id"])) < order.index(str(late["tenant_id"]))  # longest overdue first

    narrower = await _overview(admin, expiring_within_days=2)
    assert str(soon["tenant_id"]) not in {i["tenant_id"] for i in narrower["expiring"]}  # 4 days is outside 2


async def test_support_staff_and_the_public_cannot_see_revenue(
    make_client: ClientFactory, platform_db: AsyncEngine
) -> None:
    assert (await (await make_client()).get(URL)).status_code == 401
    email = f"support-{new_id().hex[-12:]}@example.com"
    async with platform_db.begin() as conn:
        await conn.execute(
            text(
                "INSERT INTO platform_users (id, email, password_hash, full_name, role, must_change_password) "
                "VALUES (:id, :email, :hash, 'Support', 'PLATFORM_SUPPORT', false)"
            ),
            {"id": new_id(), "email": email, "hash": hash_password(ADMIN_PASSWORD)},
        )
    support = await make_client()
    login = await support.post("/api/v1/platform/auth/login", json={"email": email, "password": ADMIN_PASSWORD})
    assert login.status_code == 200, login.text
    assert (await support.get(URL)).status_code == 403
    assert (await support.get("/api/v1/platform/tenants")).status_code == 200  # support still sees the list
