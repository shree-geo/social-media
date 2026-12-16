"""Instagram adapter: webhook parsing (payload shapes from Meta's Instagram messaging webhook reference)."""

import hashlib
import hmac
import json
from collections.abc import Iterator

import pytest

from app.core.config import get_settings
from app.integrations import catalog
from app.integrations.base import InboundMessage, ReadReceipt, Unsupported, WebhookRejected
from app.integrations.instagram.adapter import InstagramAdapter

APP_ID, SECRET, IGID, IGSID = "1234567890", "test-app-secret", "17841400000000001", "IGSID_1"


@pytest.fixture(autouse=True)
def meta_settings(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    monkeypatch.setenv("META_APP_ID", APP_ID)
    monkeypatch.setenv("META_APP_SECRET", SECRET)
    monkeypatch.setenv("META_GRAPH_API_VERSION", "v99.0")
    monkeypatch.setenv("META_WEBHOOK_VERIFY_TOKEN", "verify-me-please")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def _payload(*messaging: dict[str, object]) -> dict[str, object]:
    return {"object": "instagram", "entry": [{"id": IGID, "time": 1569262486134, "messaging": list(messaging)}]}


def _inbound(message: dict[str, object]) -> dict[str, object]:
    return {"sender": {"id": IGSID}, "recipient": {"id": IGID}, "timestamp": 1569262485349, "message": message}


adapter = InstagramAdapter()


def test_signature_uses_the_meta_app_secret() -> None:
    body = json.dumps(_payload()).encode()
    good = "sha256=" + hmac.new(SECRET.encode(), body, hashlib.sha256).hexdigest()
    adapter.validate_webhook({"x-hub-signature-256": good}, body)
    with pytest.raises(WebhookRejected):
        adapter.validate_webhook({"x-hub-signature-256": good}, body + b" ")


def test_text_message_from_customer() -> None:
    [event] = adapter.parse_webhook(_payload(_inbound({"mid": "m_1", "text": "Price of the black chair?"})))
    assert isinstance(event, InboundMessage)
    assert event.channel_external_id == IGID
    assert event.provider_user_id == IGSID
    assert event.provider_message_id == "m_1"
    assert event.text == "Price of the black chair?" and event.message_type == "text"
    assert not event.is_echo and event.phone is None


def test_attachments_story_reply_and_unsupported() -> None:
    photo, share, story, unsupported = adapter.parse_webhook(
        _payload(
            _inbound({"mid": "m_2", "attachments": [{"type": "image", "payload": {"url": "https://cdn/x.jpg"}}]}),
            _inbound({"mid": "m_3", "attachments": [{"type": "ig_reel", "payload": {"url": "https://ig/reel"}}]}),
            _inbound({"mid": "m_4", "text": "Is this available?", "reply_to": {"story": {"id": "s1", "url": "u"}}}),
            _inbound({"mid": "m_5", "is_unsupported": True}),
        )
    )
    assert isinstance(photo, InboundMessage) and photo.message_type == "image"
    assert photo.media[0].provider_media_id == "https://cdn/x.jpg"
    assert isinstance(share, InboundMessage) and share.message_type == "unsupported"
    assert share.extra["attachment_type"] == "ig_reel"
    assert isinstance(story, InboundMessage) and story.extra["story_reply"] == {"id": "s1", "url": "u"}
    assert isinstance(unsupported, InboundMessage) and unsupported.message_type == "unsupported"


def test_echoes_from_our_app_are_skipped_but_instagram_app_echoes_are_kept() -> None:
    ours = {
        "sender": {"id": IGID},
        "recipient": {"id": IGSID},
        "timestamp": 1,
        "message": {"mid": "m_6", "is_echo": True, "app_id": APP_ID, "text": "Hi"},
    }
    phone = {
        "sender": {"id": IGID},
        "recipient": {"id": IGSID},
        "timestamp": 1,
        "message": {"mid": "m_7", "is_echo": True, "text": "From the app"},
    }
    [event] = adapter.parse_webhook(_payload(ours, phone))
    assert isinstance(event, InboundMessage) and event.is_echo
    assert event.provider_user_id == IGSID and event.provider_message_id == "m_7"


def test_deleted_self_reaction_read_and_postback() -> None:
    deleted, own, reaction, read, postback = adapter.parse_webhook(
        _payload(
            _inbound({"mid": "m_8", "is_deleted": True}),
            _inbound({"mid": "m_9", "text": "test", "is_self": True}),
            {
                "sender": {"id": IGSID},
                "recipient": {"id": IGID},
                "timestamp": 2,
                "reaction": {"mid": "m_1", "action": "react", "reaction": "love"},
            },
            {"sender": {"id": IGSID}, "recipient": {"id": IGID}, "timestamp": 1569262485349, "read": {"mid": "m_out"}},
            {
                "sender": {"id": IGSID},
                "recipient": {"id": IGID},
                "timestamp": 3,
                "postback": {"mid": "m_10", "title": "Price list", "payload": "PRICES"},
            },
        )
    )
    assert isinstance(deleted, Unsupported) and isinstance(own, Unsupported) and isinstance(reaction, Unsupported)
    assert isinstance(read, ReadReceipt) and read.provider_user_id == IGSID
    assert isinstance(postback, InboundMessage) and postback.text == "Price list"
    assert postback.extra["postback_payload"] == "PRICES"


def test_other_objects_are_unsupported() -> None:
    [event] = adapter.parse_webhook({"object": "page", "entry": []})
    assert isinstance(event, Unsupported)


def test_catalog_entry() -> None:
    info = catalog.get("instagram")
    assert info.max_text_bytes == 1000 and not info.provides_phone and info.setup_modes == ("account",)
