"""Dead incoming deliveries: the admin console lists them and can send one through again."""

import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine

from app.core.ids import new_id
from tests.integration.helpers import ClientFactory, _admin_client

pytestmark = pytest.mark.integration

URL = "/api/v1/platform/webhook-events"


async def _event(platform_db: AsyncEngine, status: str) -> str:
    event_id = new_id()
    async with platform_db.begin() as conn:
        await conn.execute(
            text(
                "INSERT INTO webhook_events (id, provider, payload_hash, event_type, payload, processing_status, "
                "retry_count, error_message) VALUES (:id, 'whatsapp', :h, 'messages', '{}'::jsonb, :s, 8, 'boom')"
            ),
            {"id": event_id, "h": f"h-{event_id}", "s": status},
        )
    return str(event_id)


async def test_list_and_retry_a_dead_delivery(
    make_client: ClientFactory, platform_db: AsyncEngine, monkeypatch: pytest.MonkeyPatch
) -> None:
    queued: list[tuple[str, dict[str, str]]] = []

    async def fake_enqueue(name: str, **kwargs: str) -> None:
        queued.append((name, kwargs))

    monkeypatch.setattr("app.api.v1.platform.webhook_events.enqueue", fake_enqueue)
    admin = await _admin_client(make_client, platform_db)
    dead, failed = await _event(platform_db, "dead"), await _event(platform_db, "failed")

    page = (await admin.get(URL)).json()
    ids = {i["id"] for i in page["items"]}
    assert dead in ids and failed not in ids  # dead by default
    assert page["total"] >= 1 and page["dead_total"] == page["total"]
    assert failed in {i["id"] for i in (await admin.get(URL, params={"status": "failed"})).json()["items"]}

    sent = await admin.post(f"{URL}/{dead}/retry")
    assert sent.status_code == 202, sent.text
    assert queued == [("webhooks.process_event", {"event_id": dead})]
    async with platform_db.begin() as conn:
        row = (
            await conn.execute(
                text("SELECT processing_status, retry_count FROM webhook_events WHERE id = :id"), {"id": dead}
            )
        ).one()
        logged = (
            await conn.execute(
                text("SELECT count(*) FROM audit_logs WHERE action = 'WEBHOOK_EVENT_RETRIED' AND resource_id = :id"),
                {"id": dead},
            )
        ).scalar_one()
    assert tuple(row) == ("received", 0) and logged == 1
    assert dead not in {i["id"] for i in (await admin.get(URL)).json()["items"]}

    again = await admin.post(f"{URL}/{dead}/retry")  # no longer dead: refused, not queued twice
    assert again.status_code == 409 and len(queued) == 1
    assert (await admin.post(f"{URL}/{failed}/retry")).status_code == 409
    assert (await admin.post(f"{URL}/{new_id()}/retry")).status_code == 404


async def test_only_admins_can_see_deliveries(make_client: ClientFactory) -> None:
    assert (await (await make_client()).get(URL)).status_code == 401
