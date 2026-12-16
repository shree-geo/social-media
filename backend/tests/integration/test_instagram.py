"""Instagram DMs end to end: connect wizard (via the linked Page), webhooks, replies, shared Page.

Uses the fake Graph API from the Messenger tests, which checks every call is signed.
"""

from collections.abc import Iterator
from datetime import UTC, datetime
from typing import Any

import httpx
import pytest
from sqlalchemy.ext.asyncio import AsyncEngine

from app.integrations import registry
from app.integrations.instagram.adapter import InstagramAdapter
from tests.integration.conftest import Jobs
from tests.integration.helpers import ClientFactory
from tests.integration.test_messenger import (
    USER_TOKEN,
    FakeGraph,
    _owner,
    _page,
    _signed_webhook,
    _uid,
    _wizard,
)
from tests.integration.test_messenger import fake_graph as fake_graph

pytestmark = pytest.mark.integration

IG_SCOPES = [
    "pages_show_list",
    "pages_messaging",
    "pages_manage_metadata",
    "pages_read_engagement",
    "instagram_basic",
    "instagram_manage_messages",
]


@pytest.fixture
def instagram(monkeypatch: pytest.MonkeyPatch, fake_graph: FakeGraph) -> Iterator[FakeGraph]:
    from app.core.config import get_settings

    monkeypatch.setenv("META_LOGIN_CONFIG_ID_INSTAGRAM", "login-config-ig")
    get_settings.cache_clear()
    fake_graph.debug = {**fake_graph.debug, "scopes": IG_SCOPES}
    registry.register(InstagramAdapter())
    yield fake_graph
    registry.unregister("instagram")


def _linked(page_id: str, name: str, ig_id: str, username: str) -> dict[str, Any]:
    return {**_page(page_id, name), "instagram_business_account": {"id": ig_id, "username": username}}


async def _connect(owner: httpx.AsyncClient, ig_ids: list[str]) -> tuple[dict[str, Any], httpx.Response]:
    started = await owner.post("/api/v1/channels/setup-sessions", json={"provider": "instagram", "mode": "account"})
    assert started.status_code == 201, started.text
    setup = started.json()
    assert setup["login_config_id"] == "login-config-ig"
    authorized = await owner.post(
        f"/api/v1/channels/setup-sessions/{setup['id']}/authorize",
        json={"state": setup["state"], "access_token": USER_TOKEN},
    )
    assert authorized.status_code == 200, authorized.text
    done = await owner.post(f"/api/v1/channels/setup-sessions/{setup['id']}/complete", json={"page_ids": ig_ids})
    return authorized.json(), done


def _dm(ig_id: str, sender: str, recipient: str, message: dict[str, Any], ts: int) -> dict[str, Any]:
    return {
        "object": "instagram",
        "entry": [
            {
                "id": ig_id,
                "time": ts,
                "messaging": [
                    {"sender": {"id": sender}, "recipient": {"id": recipient}, "timestamp": ts, "message": message}
                ],
            }
        ],
    }


async def test_connect_lists_linked_accounts_and_subscribes_the_page(
    make_client: ClientFactory, platform_db: AsyncEngine, instagram: FakeGraph
) -> None:
    owner, _ = await _owner(make_client, platform_db)
    page, bare, ig = f"page-{_uid()}", f"page-{_uid()}", f"1784{_uid()}"
    instagram.pages = [_linked(page, "Sharma Furniture", ig, "sharma.furniture"), _page(bare, "Old Page")]

    options, done = await _connect(owner, [ig])
    by_name = {o["name"]: o for o in options["pages"]}
    assert by_name["@sharma.furniture"]["status"] == "connectable"
    assert by_name["@sharma.furniture"]["page_id"] == page
    assert by_name["Old Page"]["status"] == "no_instagram"  # explained, not connectable

    assert done.status_code == 200, done.text
    assert [r["ok"] for r in done.json()] == [True]
    assert page in instagram.subscribed  # Instagram DMs come through the linked Page's subscription

    channels = (await owner.get("/api/v1/channels")).json()
    assert [(c["provider"], c["name"]) for c in channels["items"]] == [("instagram", "@sharma.furniture")]
    providers = {p["key"]: p for p in channels["providers"]}
    assert providers["instagram"]["used"] == 1 and providers["instagram"]["available"] is True

    # Missing Instagram permissions are refused before anything is listed.
    instagram.debug = {**instagram.debug, "scopes": ["pages_show_list", "pages_manage_metadata"]}
    started = (
        await owner.post("/api/v1/channels/setup-sessions", json={"provider": "instagram", "mode": "account"})
    ).json()
    refused = await owner.post(
        f"/api/v1/channels/setup-sessions/{started['id']}/authorize",
        json={"state": started["state"], "access_token": USER_TOKEN},
    )
    assert refused.status_code == 422 and refused.json()["code"] == "permissions_missing"
    assert "Instagram" in refused.json()["detail"]


async def test_dm_profile_reply_limit_and_echo_race(
    make_client: ClientFactory, platform_db: AsyncEngine, instagram: FakeGraph, jobs: Jobs
) -> None:
    owner, _ = await _owner(make_client, platform_db)
    page, ig, igsid = f"page-{_uid()}", f"1784{_uid()}", f"igsid-{_uid()}"
    instagram.pages = [_linked(page, "Sharma Furniture", ig, "sharma.furniture")]
    instagram.profiles[igsid] = "Maya Gurung"
    await _connect(owner, [ig])
    hook = await make_client()
    now_ms = int(datetime.now(UTC).timestamp() * 1000)

    raw, headers = _signed_webhook(_dm(ig, igsid, ig, {"mid": "ig_in_1", "text": "Sofa ko rate?"}, now_ms))
    assert (await hook.post("/api/v1/webhooks/instagram", content=raw, headers=headers)).status_code == 200
    assert await jobs.run_all() == ["processed", "profile"]

    convo = (await owner.get("/api/v1/conversations")).json()["items"][0]
    assert convo["provider"] == "instagram" and convo["customer"]["display_name"] == "Maya Gurung"
    assert convo["window_open"] is True

    too_long = await owner.post(
        f"/api/v1/conversations/{convo['id']}/messages",
        json={"text": "क" * 400},  # 400 Devanagari letters = 1,200 bytes
        headers={"Idempotency-Key": f"k-{_uid()}"},
    )
    assert too_long.status_code == 422 and too_long.json()["code"] == "text_too_long"

    await owner.post(
        f"/api/v1/conversations/{convo['id']}/messages",
        json={"text": "Rs 25,000."},
        headers={"Idempotency-Key": f"k-{_uid()}"},
    )
    # Instagram echoes our reply (no app id) before our send result is saved: the echo is
    # stored first, then the send finishes with the same message id. One message must remain.
    queued_send = jobs.queued.pop(0)
    raw, headers = _signed_webhook(
        _dm(ig, ig, igsid, {"mid": "m_out_1", "text": "Rs 25,000.", "is_echo": True}, now_ms + 1000)
    )
    await hook.post("/api/v1/webhooks/instagram", content=raw, headers=headers)
    assert await jobs.run_all() == ["processed"]
    jobs.queued.append(queued_send)
    assert await jobs.run_all() == ["sent"]

    sent = instagram.sent[0]
    assert sent["page"] == "me" and sent["token"] == f"page-token-{page}"  # the linked Page's token
    assert sent["recipient"] == {"id": igsid} and sent["message"] == {"text": "Rs 25,000."}
    messages = (await owner.get(f"/api/v1/conversations/{convo['id']}/messages")).json()["items"]
    assert [(m["body"], m["sender_type"], m["status"]) for m in messages] == [
        ("Rs 25,000.", "user", "sent"),
        ("Sofa ko rate?", "customer", "received"),
    ]


async def test_shared_page_stays_subscribed_until_both_channels_are_gone(
    make_client: ClientFactory, platform_db: AsyncEngine, instagram: FakeGraph
) -> None:
    owner, _ = await _owner(make_client, platform_db)
    page, ig = f"page-{_uid()}", f"1784{_uid()}"
    instagram.pages = [_linked(page, "Sharma Furniture", ig, "sharma.furniture")]
    await _connect(owner, [ig])
    await _wizard(owner, [page])  # the same Page on Messenger
    items = {c["provider"]: c for c in (await owner.get("/api/v1/channels")).json()["items"]}

    await owner.post(f"/api/v1/channels/{items['instagram']['id']}/disconnect")
    assert page in instagram.subscribed  # Messenger still needs it

    await owner.post(f"/api/v1/channels/{items['messenger']['id']}/disconnect")
    assert page not in instagram.subscribed
