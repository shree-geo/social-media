"""Follow-up suggestions: drafted for stalled leads, unpaid orders and late deliveries; staff approve."""

import uuid
from datetime import UTC, datetime, timedelta
from decimal import Decimal

import httpx
import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine

from app.core.database import platform_sessionmaker
from app.services import followups
from tests.fakes import FakeAdapter
from tests.integration.conftest import Jobs
from tests.integration.helpers import ClientFactory
from tests.integration.test_leads import _chat, _staff
from tests.integration.test_sales import _chair, _shop, key

pytestmark = pytest.mark.integration

_real_quiet_hours = followups.in_quiet_hours


@pytest.fixture(autouse=True)
def daytime(monkeypatch: pytest.MonkeyPatch) -> None:
    """These tests must not depend on the hour they run at."""
    monkeypatch.setattr(followups, "in_quiet_hours", lambda *_a, **_k: False)


async def _run() -> tuple[int, int]:
    async with platform_sessionmaker()() as session, session.begin():
        return await followups.run(session)


async def _lead(owner: httpx.AsyncClient, conversation_id: str) -> dict[str, object]:
    chair = await _chair(owner)
    created = await owner.post(
        "/api/v1/leads",
        json={
            "conversation_id": conversation_id,
            "items": [{"variant_id": chair["variants"][0]["id"], "quantity": "2"}],
        },
    )
    assert created.status_code == 201, created.text
    return {"lead": created.json(), "variant": chair["variants"][0]}


async def _silence(platform_db: AsyncEngine, tenant_id: uuid.UUID, days: int = 3) -> None:
    """Make the chat and lead look quiet for ``days`` days."""
    past = datetime.now(UTC) - timedelta(days=days)
    async with platform_db.begin() as conn:
        await conn.execute(
            text("UPDATE conversations SET last_inbound_at = :t WHERE tenant_id = :id"), {"t": past, "id": tenant_id}
        )
        await conn.execute(
            text("UPDATE leads SET last_activity_at = :t WHERE tenant_id = :id"), {"t": past, "id": tenant_id}
        )


def test_the_message_follows_the_customers_language() -> None:
    assert followups.language_of("20 ota chair ko price?") == "en"
    assert followups.language_of("कति पर्छ यो?") == "ne"
    assert followups.language_of(None) == "en"
    en = followups.draft(
        "payment_overdue", "en", name="Ram", business="Shop", number="ORD-1", currency="NPR", amount=Decimal("1500.00")
    )
    ne = followups.draft(
        "payment_overdue", "ne", name="Ram", business="Shop", number="ORD-1", currency="NPR", amount=Decimal("1500.00")
    )
    assert "NPR 1,500" in en and "ORD-1" in en and "Ram" in en
    assert "ORD-1" in ne and "बाँकी" in ne


def test_quiet_hours_are_nine_pm_to_eight_am_in_nepal() -> None:
    def at(hour: int, minute: int = 0) -> datetime:  # Nepal is UTC+5:45
        return datetime(2026, 12, 23, hour, minute, tzinfo=UTC) - timedelta(hours=5, minutes=45)

    assert _real_quiet_hours("Asia/Kathmandu", at(21)) is True
    assert _real_quiet_hours("Asia/Kathmandu", at(23, 30)) is True
    assert _real_quiet_hours("Asia/Kathmandu", at(7, 59)) is True
    assert _real_quiet_hours("Asia/Kathmandu", at(8)) is False
    assert _real_quiet_hours("Asia/Kathmandu", at(14)) is False
    assert _real_quiet_hours("Asia/Kathmandu", at(20, 59)) is False


async def test_silent_lead_is_drafted_once_and_staff_send_it(
    make_client: ClientFactory, platform_db: AsyncEngine, fake_adapter: FakeAdapter, jobs: Jobs
) -> None:
    owner, tenant_id = await _shop(make_client, platform_db)
    convo = await _chat(make_client, platform_db, tenant_id, jobs)
    made = await _lead(owner, convo["id"])

    assert await _run() == (0, 0)  # the chat is fresh: nothing to follow up yet
    await _silence(platform_db, tenant_id)
    assert await _run() == (1, 0)
    assert await _run() == (0, 0)  # one waiting suggestion per lead

    waiting = (await owner.get("/api/v1/followups")).json()["items"]
    assert len(waiting) == 1
    item = waiting[0]
    assert item["kind"] == "lead_silent" and item["language"] == "en"
    assert item["subject_number"] == made["lead"]["lead_number"]
    assert "Ram Sharma" in item["body"] and "Office chair" in item["body"]
    assert (await owner.get("/api/v1/followups/count")).json() == {"pending": 1}

    # The window is still open (the customer wrote moments ago in real time), so staff can send an edited text.
    async with platform_db.begin() as conn:
        await conn.execute(
            text("UPDATE conversations SET last_inbound_at = now() - interval '2 hours' WHERE tenant_id = :t"),
            {"t": tenant_id},
        )
    sent = await owner.post(f"/api/v1/followups/{item['id']}/send", json={"text": "Hi Ram, still want the chairs?"})
    assert sent.status_code == 202, sent.text
    assert sent.json()["status"] == "sent"
    assert (await owner.get("/api/v1/followups/count")).json() == {"pending": 0}
    messages = (await owner.get(f"/api/v1/conversations/{convo['id']}/messages")).json()["items"]
    assert any(m["body"] == "Hi Ram, still want the chairs?" and m["direction"] == "outbound" for m in messages)

    # Handled once: sending again fails; and the same lead is not asked about again for days.
    again = await owner.post(f"/api/v1/followups/{item['id']}/send", json={})
    assert again.status_code in (404, 409)
    await _silence(platform_db, tenant_id)
    assert await _run() == (0, 0)


async def test_customer_reply_or_closed_lead_removes_the_suggestion(
    make_client: ClientFactory, platform_db: AsyncEngine, fake_adapter: FakeAdapter, jobs: Jobs
) -> None:
    owner, tenant_id = await _shop(make_client, platform_db)
    convo = await _chat(make_client, platform_db, tenant_id, jobs)
    made = await _lead(owner, convo["id"])
    await _silence(platform_db, tenant_id)
    assert await _run() == (1, 0)

    async with platform_db.begin() as conn:  # the customer writes back
        await conn.execute(
            text("UPDATE conversations SET last_inbound_at = now() WHERE tenant_id = :t"), {"t": tenant_id}
        )
    assert await _run() == (0, 1)
    assert (await owner.get("/api/v1/followups/count")).json() == {"pending": 0}

    # A lead that is lost is never suggested.
    await _silence(platform_db, tenant_id)
    lost = await owner.post(f"/api/v1/leads/{made['lead']['id']}/stage", json={"stage": "LOST", "lost_reason": "price"})
    assert lost.status_code == 200, lost.text
    assert await _run() == (0, 0)


async def test_dismiss_snooze_quiet_hours_and_rules_off(
    make_client: ClientFactory,
    platform_db: AsyncEngine,
    fake_adapter: FakeAdapter,
    jobs: Jobs,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    owner, tenant_id = await _shop(make_client, platform_db)
    convo = await _chat(make_client, platform_db, tenant_id, jobs)
    await _lead(owner, convo["id"])
    await _silence(platform_db, tenant_id)

    # A business can switch a rule off, and set its days.
    settings = (await owner.get("/api/v1/settings")).json()
    assert (settings["followup_lead_days"], settings["followup_payment_days"], settings["followup_delivery_days"]) == (
        2,
        3,
        1,
    )
    off = await owner.patch("/api/v1/settings", json={"followup_lead_days": None})
    assert off.status_code == 200 and off.json()["followup_lead_days"] is None
    assert off.json()["followup_payment_days"] == 3  # untouched
    assert await _run() == (0, 0)
    on = await owner.patch("/api/v1/settings", json={"followup_lead_days": 5})
    assert on.json()["followup_lead_days"] == 5
    assert (await owner.patch("/api/v1/settings", json={"followup_lead_days": 0})).status_code == 422
    assert await _run() == (0, 0)  # quiet for 3 days is not yet 5
    await owner.patch("/api/v1/settings", json={"followup_lead_days": 2})
    assert await _run() == (1, 0)
    item = (await owner.get("/api/v1/followups")).json()["items"][0]

    # No sending at night.
    monkeypatch.setattr(followups, "in_quiet_hours", lambda *_a, **_k: True)
    night = await owner.post(f"/api/v1/followups/{item['id']}/send", json={})
    assert night.status_code == 409 and night.json()["code"] == "quiet_hours"
    monkeypatch.setattr(followups, "in_quiet_hours", lambda *_a, **_k: False)

    # Snooze hides it for now.
    snoozed = await owner.post(f"/api/v1/followups/{item['id']}/snooze", json={"days": 3})
    assert snoozed.status_code == 200 and snoozed.json() == {"pending": 0}
    assert (await owner.get("/api/v1/followups")).json()["items"] == []
    assert (await owner.post(f"/api/v1/followups/{item['id']}/snooze", json={"days": 2})).status_code == 422

    dismissed = await owner.post(f"/api/v1/followups/{item['id']}/dismiss")
    assert dismissed.status_code == 200
    assert (await owner.post(f"/api/v1/followups/{item['id']}/dismiss")).status_code in (404, 409)


async def test_staff_only_see_their_own_and_other_businesses_see_nothing(
    make_client: ClientFactory, platform_db: AsyncEngine, fake_adapter: FakeAdapter, jobs: Jobs
) -> None:
    owner, tenant_id = await _shop(make_client, platform_db)
    convo = await _chat(make_client, platform_db, tenant_id, jobs)
    sales, sales_id = await _staff(make_client, owner, "SALES")
    other_sales, _ = await _staff(make_client, owner, "SALES")
    await owner.post(f"/api/v1/conversations/{convo['id']}/assign", json={"user_id": sales_id})
    await _lead(owner, convo["id"])  # owned by Sita because the chat is hers
    await _silence(platform_db, tenant_id)
    assert await _run() == (1, 0)

    assert (await sales.get("/api/v1/followups/count")).json() == {"pending": 1}
    assert (await other_sales.get("/api/v1/followups/count")).json() == {"pending": 0}
    assert (await owner.get("/api/v1/followups/count")).json() == {"pending": 1}
    item = (await owner.get("/api/v1/followups")).json()["items"][0]
    assert (await other_sales.post(f"/api/v1/followups/{item['id']}/dismiss")).status_code == 404

    stranger, _ = await _shop(make_client, platform_db)
    assert (await stranger.get("/api/v1/followups")).json()["items"] == []
    assert (await stranger.post(f"/api/v1/followups/{item['id']}/dismiss")).status_code == 404


async def test_unpaid_order_and_late_delivery_are_drafted_in_nepali_when_the_customer_writes_nepali(
    make_client: ClientFactory, platform_db: AsyncEngine, fake_adapter: FakeAdapter, jobs: Jobs
) -> None:
    owner, tenant_id = await _shop(make_client, platform_db)
    convo = await _chat(make_client, platform_db, tenant_id, jobs)
    made = await _lead(owner, convo["id"])
    order = await owner.post(
        "/api/v1/orders",
        json={"lead_id": made["lead"]["id"], "items": [{"variant_id": made["variant"]["id"], "quantity": "2"}]},
        headers=key(),
    )
    assert order.status_code == 201, order.text
    order_id = order.json()["id"]
    long_ago = datetime.now(UTC) - timedelta(days=10)
    async with platform_db.begin() as conn:
        await conn.execute(text("UPDATE orders SET created_at = :t WHERE id = :o"), {"t": long_ago, "o": order_id})
        await conn.execute(
            text("UPDATE messages SET body = :b WHERE tenant_id = :t AND direction = 'inbound'"),
            {"b": "कति पर्छ?", "t": tenant_id},
        )

    assert await _run() == (1, 0)
    item = (await owner.get("/api/v1/followups")).json()["items"][0]
    assert item["kind"] == "payment_overdue" and item["language"] == "ne"
    assert order.json()["order_number"] in item["body"] and "बाँकी" in item["body"]

    # Delivery: an open delivery planned five days ago is late (rule: 1 day).
    await owner.post(f"/api/v1/followups/{item['id']}/dismiss")
    confirmed = await owner.post(f"/api/v1/orders/{order_id}/status", json={"status": "CONFIRMED"})
    assert confirmed.status_code == 200, confirmed.text
    delivery = await owner.post(f"/api/v1/orders/{order_id}/deliveries", json={"method": "customer_pickup"})
    assert delivery.status_code in (200, 201), delivery.text
    async with platform_db.begin() as conn:
        await conn.execute(
            text("UPDATE deliveries SET scheduled_date = current_date - 5 WHERE tenant_id = :t"), {"t": tenant_id}
        )
    assert await _run() == (1, 0)
    late = (await owner.get("/api/v1/followups")).json()["items"][0]
    assert late["kind"] == "delivery_late" and "ढिलाइ" in late["body"]
