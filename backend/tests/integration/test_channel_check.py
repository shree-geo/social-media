"""On-demand "Check now" for a connected channel (the daily check, run when the owner asks)."""

from datetime import timedelta

import pytest
from sqlalchemy.ext.asyncio import AsyncEngine

from app.core.ids import new_id
from app.services import channels
from tests.integration.helpers import ClientFactory
from tests.integration.test_messenger import FakeGraph, _owner, _page, _uid, _wizard, fake_graph  # noqa: F401

pytestmark = pytest.mark.integration


async def _connected_page(owner: object, graph_double: FakeGraph) -> tuple[str, str]:
    page = f"page-{_uid()}"
    graph_double.pages = [_page(page, "Sharma Furniture")]
    _, result = await _wizard(owner, [page])  # type: ignore[arg-type]
    assert result is not None
    assert result.status_code == 200, result.text
    return page, result.json()[0]["channel_account_id"]


async def test_check_now_finds_a_problem_and_then_the_fix(
    make_client: ClientFactory,
    platform_db: AsyncEngine,
    fake_graph: FakeGraph,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(channels, "RECHECK_COOLDOWN", timedelta(0))
    owner, _ = await _owner(make_client, platform_db)
    page, account_id = await _connected_page(owner, fake_graph)

    healthy = await owner.post(f"/api/v1/channels/{account_id}/check")
    assert healthy.status_code == 200, healthy.text
    assert healthy.json()["health_status"] == "healthy"

    fake_graph.subscribed.discard(page)  # Meta stops sending us this Page's messages
    broken = (await owner.post(f"/api/v1/channels/{account_id}/check")).json()
    assert broken["health_status"] == "action_needed"
    assert "aren't reaching us" in broken["health_reason"]
    listed = (await owner.get("/api/v1/channels")).json()["items"][0]
    assert listed["health_status"] == "action_needed"  # saved, not just returned

    fake_graph.subscribed.add(page)  # the owner fixed it in Meta
    fixed = (await owner.post(f"/api/v1/channels/{account_id}/check")).json()
    assert fixed["health_status"] == "healthy"
    assert fixed["health_reason"] is None


async def test_check_now_is_rate_limited_per_channel(
    make_client: ClientFactory,
    platform_db: AsyncEngine,
    fake_graph: FakeGraph,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    owner, _ = await _owner(make_client, platform_db)
    _, account_id = await _connected_page(owner, fake_graph)
    monkeypatch.setattr(channels, "RECHECK_COOLDOWN", timedelta(0))  # a fresh connection counts as just checked
    assert (await owner.post(f"/api/v1/channels/{account_id}/check")).status_code == 200
    monkeypatch.setattr(channels, "RECHECK_COOLDOWN", timedelta(seconds=20))
    calls = len(fake_graph.calls)

    again = await owner.post(f"/api/v1/channels/{account_id}/check")
    assert again.status_code == 429
    assert again.json()["code"] == "check_too_soon"
    assert len(fake_graph.calls) == calls  # Meta wasn't called again


async def test_check_now_is_limited_to_your_own_business_and_permission(
    make_client: ClientFactory,
    platform_db: AsyncEngine,
    fake_graph: FakeGraph,  # noqa: F811
) -> None:
    owner_a, _ = await _owner(make_client, platform_db)
    owner_b, _ = await _owner(make_client, platform_db)
    _, account_id = await _connected_page(owner_a, fake_graph)

    assert (await owner_b.post(f"/api/v1/channels/{account_id}/check")).status_code == 404
    assert (await owner_a.post(f"/api/v1/channels/{new_id()}/check")).status_code == 404

    email = f"sales-{_uid()}@example.com"
    added = await owner_a.post("/api/v1/users", json={"full_name": "Sales", "email": email, "role": "SALES"})
    assert added.status_code == 201, added.text
    sales = await make_client()
    temp = added.json()["temporary_password"]
    await sales.post("/api/v1/auth/login", json={"email": email, "password": temp})
    await sales.post(
        "/api/v1/auth/change-password", json={"current_password": temp, "new_password": "my own strong passphrase"}
    )
    assert (await sales.post(f"/api/v1/channels/{account_id}/check")).status_code == 403


async def test_check_now_on_a_disconnected_channel_is_refused(
    make_client: ClientFactory,
    platform_db: AsyncEngine,
    fake_graph: FakeGraph,  # noqa: F811
) -> None:
    owner, _ = await _owner(make_client, platform_db)
    _, account_id = await _connected_page(owner, fake_graph)
    gone = await owner.post(f"/api/v1/channels/{account_id}/disconnect")
    assert gone.status_code == 200, gone.text

    refused = await owner.post(f"/api/v1/channels/{account_id}/check")
    assert refused.status_code == 422
    assert refused.json()["code"] == "channel_setup_failed"
