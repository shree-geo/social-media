"""One customer across channels: grouped inbox, unified timeline, shared lead, name suggestions.

The fake adapter speaks for one provider, so "another channel" here is a second connected
account; everything under test keys on the customer, not the provider.
"""

import uuid

import httpx
import pytest
from sqlalchemy.ext.asyncio import AsyncEngine

from tests.fakes import FakeAdapter, body
from tests.integration.conftest import ConnectedChannel, Jobs, connect_channel
from tests.integration.helpers import ClientFactory, _admin_client, _create_tenant, _owner_session, _super_admin_plan
from tests.integration.test_inbox import _deliver, _msg, _now

pytestmark = pytest.mark.integration


async def _two_channels(
    make_client: ClientFactory, platform_db: AsyncEngine
) -> tuple[httpx.AsyncClient, ConnectedChannel, ConnectedChannel]:
    admin = await _admin_client(make_client, platform_db)
    created = await _create_tenant(admin, await _super_admin_plan(platform_db))
    owner = await _owner_session(make_client, created)
    tenant_id = uuid.UUID(str(created["tenant_id"]))
    return owner, await connect_channel(platform_db, tenant_id), await connect_channel(platform_db, tenant_id)


async def _same_customer_on_both(
    make_client: ClientFactory, platform_db: AsyncEngine, jobs: Jobs
) -> tuple[httpx.AsyncClient, list[dict[str, object]]]:
    owner, first, second = await _two_channels(make_client, platform_db)
    hook = await make_client()
    await _deliver(hook, body(_msg(first, text="Chair price?", ts=_now(-10))))
    await _deliver(hook, body(_msg(second, text="Also a table?", ts=_now(-5))))
    await jobs.run_all()
    chats = (await owner.get("/api/v1/conversations")).json()["items"]
    return owner, chats


async def test_grouped_inbox_shows_one_row_per_customer_with_all_channels(
    make_client: ClientFactory, platform_db: AsyncEngine, fake_adapter: FakeAdapter, jobs: Jobs
) -> None:
    owner, chats = await _same_customer_on_both(make_client, platform_db, jobs)
    assert len(chats) == 2  # per chat: one row per channel
    assert chats[0]["customer"]["id"] == chats[1]["customer"]["id"]  # linked by phone

    grouped = (await owner.get("/api/v1/conversations", params={"group": "customer"})).json()["items"]
    assert len(grouped) == 1
    row = grouped[0]
    assert row["last_message_preview"] == "Also a table?"  # the customer's latest chat
    assert [t["id"] for t in row["channels"]] == [c["id"] for c in chats]  # newest first
    assert all(t["window_open"] and t["unread_count"] == 1 for t in row["channels"])
    assert row["customer"]["phone_e164"] == "+9779812345678"

    assert (await owner.get("/api/v1/conversations", params={"provider": "fax"})).status_code == 422


async def test_timeline_merges_channels_and_read_clears_all(
    make_client: ClientFactory, platform_db: AsyncEngine, fake_adapter: FakeAdapter, jobs: Jobs
) -> None:
    owner, chats = await _same_customer_on_both(make_client, platform_db, jobs)
    older = chats[1]["id"]

    timeline = (await owner.get(f"/api/v1/conversations/{older}/timeline")).json()["items"]
    assert [m["body"] for m in timeline] == ["Also a table?", "Chair price?"]
    assert {m["conversation_id"] for m in timeline} == {c["id"] for c in chats}
    assert all(m["provider"] == "whatsapp" for m in timeline)
    # The per-chat endpoint is unchanged: one channel, no chat marker.
    single = (await owner.get(f"/api/v1/conversations/{older}/messages")).json()["items"]
    assert [m["body"] for m in single] == ["Chair price?"] and single[0]["conversation_id"] is None

    assert (await owner.post(f"/api/v1/conversations/{older}/read")).status_code == 204
    unread = {c["id"]: c["unread_count"] for c in (await owner.get("/api/v1/conversations")).json()["items"]}
    assert unread == {older: 0, chats[0]["id"]: 1}

    assert (await owner.post(f"/api/v1/conversations/{older}/read", params={"all_channels": "true"})).status_code == 204
    assert all(c["unread_count"] == 0 for c in (await owner.get("/api/v1/conversations")).json()["items"])


async def test_one_open_lead_per_customer_across_channels(
    make_client: ClientFactory, platform_db: AsyncEngine, fake_adapter: FakeAdapter, jobs: Jobs
) -> None:
    owner, chats = await _same_customer_on_both(make_client, platform_db, jobs)
    first, second = chats[1]["id"], chats[0]["id"]

    marked = (await owner.post(f"/api/v1/conversations/{first}/classify", json={"label": "lead"})).json()
    lead = marked["open_lead"]
    assert lead is not None

    # The same customer marked as a lead on their other channel joins that lead.
    other = (await owner.post(f"/api/v1/conversations/{second}/classify", json={"label": "lead"})).json()
    assert other["classification"] == "lead"
    assert other["open_lead"]["id"] == lead["id"]
    leads = (await owner.get("/api/v1/leads")).json()["items"]
    assert len(leads) == 1

    again = await owner.post(
        "/api/v1/leads",
        json={"conversation_id": second, "items": [{"description": "Table", "quantity": "1", "unit_price": "5000"}]},
    )
    assert again.status_code == 409 and again.json()["code"] == "lead_exists"
    assert again.json()["lead_id"] == lead["id"]

    with_lead = (await owner.get("/api/v1/conversations", params={"label": "open_lead"})).json()["items"]
    assert {c["id"] for c in with_lead} == {first, second}


async def test_same_full_name_on_another_channel_is_suggested_not_linked(
    make_client: ClientFactory, platform_db: AsyncEngine, fake_adapter: FakeAdapter, jobs: Jobs
) -> None:
    owner, first, second = await _two_channels(make_client, platform_db)
    hook = await make_client()
    await _deliver(hook, body(_msg(first, name="Ram  Sharma")))
    # No phone from this channel (Messenger-like): only the name connects them.
    await _deliver(hook, body(_msg(second, **{"from": "psid-1", "phone": None, "name": "ram sharma"})))
    # A first name alone is too weak to suggest.
    await _deliver(hook, body(_msg(second, **{"from": "psid-2", "phone": None, "name": "Ram"})))
    await jobs.run_all()

    customers = {c["customer"]["display_name"] for c in (await owner.get("/api/v1/conversations")).json()["items"]}
    assert customers == {"Ram  Sharma", "ram sharma", "Ram"}  # three records, nothing merged
    duplicates = (await owner.get("/api/v1/customers/duplicates")).json()
    assert len(duplicates) == 1 and duplicates[0]["reasons"] == ["same_name"]
    names = {duplicates[0]["customer_a"]["display_name"], duplicates[0]["customer_b"]["display_name"]}
    assert names == {"Ram  Sharma", "ram sharma"}
