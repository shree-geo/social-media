"""Messages we couldn't send: the list, and sending them again safely."""

import httpx
import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine

from app.core.ids import new_id
from tests.fakes import FakeAdapter, body
from tests.integration.conftest import Jobs
from tests.integration.helpers import ClientFactory
from tests.integration.test_inbox import _deliver, _msg, _tenant
from tests.integration.test_staff_management import _add_staff

pytestmark = pytest.mark.integration

URL = "/api/v1/undelivered-messages"


async def _failed_reply(
    owner: httpx.AsyncClient,
    channel: object,
    make_client: ClientFactory,
    platform_db: AsyncEngine,
    jobs: Jobs,
    *,
    error_code: str,
    text_body: str = "Your order is ready",
) -> tuple[str, str]:
    """A customer writes, the owner replies, and the reply ends up failed with ``error_code``."""
    await _deliver(await make_client(), body(_msg(channel)))  # type: ignore[arg-type]
    await jobs.run_all()
    convo_id = (await owner.get("/api/v1/conversations")).json()["items"][0]["id"]
    reply = await owner.post(
        f"/api/v1/conversations/{convo_id}/messages",
        json={"text": text_body},
        headers={"Idempotency-Key": f"k-{new_id().hex}"},
    )
    assert reply.status_code == 202, reply.text
    jobs.queued.clear()  # the reply was never sent by a worker in this test
    async with platform_db.begin() as conn:
        await conn.execute(
            text("UPDATE messages SET status = 'failed', error_code = :c, error_message = 'x' WHERE id = :m"),
            {"c": error_code, "m": reply.json()["id"]},
        )
    return convo_id, reply.json()["id"]


async def test_unknown_delivery_needs_a_go_ahead_then_is_sent_once(
    make_client: ClientFactory, platform_db: AsyncEngine, fake_adapter: FakeAdapter, jobs: Jobs
) -> None:
    owner, channel = await _tenant(make_client, platform_db)
    _, message_id = await _failed_reply(owner, channel, make_client, platform_db, jobs, error_code="delivery_unknown")

    listed = (await owner.get(URL)).json()
    assert listed["total"] == 1
    item = listed["items"][0]
    assert item["id"] == message_id and item["body"] == "Your order is ready"
    assert item["customer_name"] and item["may_have_been_delivered"] is True and item["blocked_reason"] is None

    # It may already have reached the customer, so a plain retry is refused and nothing is sent.
    refused = await owner.post(f"{URL}/{message_id}/retry", json={})
    assert refused.status_code == 409 and refused.json()["code"] == "confirm_needed"
    assert fake_adapter.sent == [] and jobs.queued == []

    ok = await owner.post(f"{URL}/{message_id}/retry", json={"confirmed": True})
    assert ok.status_code == 202, ok.text
    assert await jobs.run_all() == ["sent"]
    assert len(fake_adapter.sent) == 1
    assert (await owner.get(URL)).json()["total"] == 0

    # A second click (or a second person) can't queue it again.
    again = await owner.post(f"{URL}/{message_id}/retry", json={"confirmed": True})
    assert again.status_code == 409 and again.json()["code"] == "not_retryable"
    assert len(fake_adapter.sent) == 1

    entries = (await owner.get("/api/v1/audit-logs", params={"action": "MESSAGE_RETRIED"})).json()["items"]
    assert len(entries) == 1 and entries[0]["actor_type"] == "user"


async def test_closed_reply_window_blocks_the_retry_with_a_reason(
    make_client: ClientFactory, platform_db: AsyncEngine, fake_adapter: FakeAdapter, jobs: Jobs
) -> None:
    owner, channel = await _tenant(make_client, platform_db)
    convo_id, message_id = await _failed_reply(
        owner, channel, make_client, platform_db, jobs, error_code="window_closed"
    )
    async with platform_db.begin() as conn:  # the customer last wrote two days ago
        await conn.execute(
            text("UPDATE conversations SET last_inbound_at = now() - interval '2 days' WHERE id = :c"), {"c": convo_id}
        )

    item = (await owner.get(URL)).json()["items"][0]
    assert item["may_have_been_delivered"] is False
    assert item["blocked_reason"] and "24 hours" in item["blocked_reason"]
    blocked = await owner.post(f"{URL}/{message_id}/retry", json={})
    assert blocked.status_code == 409 and blocked.json()["code"] == "window_closed"
    assert fake_adapter.sent == [] and jobs.queued == []
    assert (await owner.get(URL)).json()["total"] == 1  # still waiting; nothing was changed


async def test_list_and_retry_follow_roles_and_stay_inside_the_business(
    make_client: ClientFactory, platform_db: AsyncEngine, fake_adapter: FakeAdapter, jobs: Jobs
) -> None:
    owner, channel = await _tenant(make_client, platform_db)
    _, message_id = await _failed_reply(owner, channel, make_client, platform_db, jobs, error_code="send_failed")
    other_owner, _ = await _tenant(make_client, platform_db)
    _, _, viewer = await _add_staff(owner, make_client, role="VIEWER")
    _, _, delivery = await _add_staff(owner, make_client, role="DELIVERY")

    assert (await viewer.get(URL)).json()["total"] == 1  # can look
    assert (await viewer.post(f"{URL}/{message_id}/retry", json={})).status_code == 403  # can't send
    assert (await delivery.get(URL)).status_code == 403  # no inbox access

    assert (await other_owner.get(URL)).json()["total"] == 0
    assert (await other_owner.post(f"{URL}/{message_id}/retry", json={})).status_code == 404
    assert fake_adapter.sent == []
