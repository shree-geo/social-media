"""After the 24-hour window: reply modes, WhatsApp templates and Meta's HUMAN_AGENT tag."""

import json
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
import pytest

from app.core.config import get_settings
from app.integrations.base import ChannelAccountRef, OutboundTemplate, OutboundText
from app.integrations.instagram.adapter import InstagramAdapter
from app.integrations.messenger.adapter import MessengerAdapter
from app.integrations.meta import graph
from app.integrations.whatsapp.adapter import WhatsAppAdapter
from app.models import MessageTemplate
from app.services import messaging, templates

NOW = datetime(2026, 12, 18, 12, 0, tzinfo=UTC)


@pytest.fixture(autouse=True)
def meta_settings(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    monkeypatch.setenv("META_APP_ID", "1234567890")
    monkeypatch.setenv("META_APP_SECRET", "secret")
    monkeypatch.setenv("META_GRAPH_API_VERSION", "v99.0")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def _human_agent(monkeypatch: pytest.MonkeyPatch, on: bool) -> None:
    monkeypatch.setenv("META_HUMAN_AGENT_ENABLED", "true" if on else "false")
    get_settings.cache_clear()


# --- reply modes ---------------------------------------------------------------------------


def test_inside_the_window_every_channel_is_open() -> None:
    for provider in ("whatsapp", "messenger", "instagram"):
        mode, until = messaging.reply_mode(provider, NOW - timedelta(hours=2), NOW)
        assert mode == "open" and until == NOW + timedelta(hours=22)


def test_never_wrote_is_closed_except_whatsapp_templates() -> None:
    assert messaging.reply_mode("whatsapp", None, NOW) == ("template", None)
    assert messaging.reply_mode("messenger", None, NOW) == ("closed", None)


def test_after_24_hours_whatsapp_needs_a_template() -> None:
    assert messaging.reply_mode("whatsapp", NOW - timedelta(days=3), NOW) == ("template", None)


def test_human_agent_window_only_once_meta_grants_it(monkeypatch: pytest.MonkeyPatch) -> None:
    last = NOW - timedelta(days=2)
    _human_agent(monkeypatch, False)
    assert messaging.reply_mode("messenger", last, NOW) == ("closed", None)
    _human_agent(monkeypatch, True)
    assert messaging.reply_mode("messenger", last, NOW) == ("human_agent", last + timedelta(days=7))
    assert messaging.reply_mode("instagram", last, NOW)[0] == "human_agent"
    assert messaging.reply_mode("messenger", NOW - timedelta(days=8), NOW) == ("closed", None)
    assert messaging.reply_mode("whatsapp", last, NOW) == ("template", None)  # WhatsApp has no such tag


# --- templates -----------------------------------------------------------------------------


def _template(components: list[dict[str, Any]], **kw: Any) -> MessageTemplate:
    return MessageTemplate(
        name=kw.get("name", "order_update"),
        language="en",
        category=kw.get("category", "UTILITY"),
        status=kw.get("status", "APPROVED"),
        parameter_format=kw.get("parameter_format", "POSITIONAL"),
        components=components,
    )


ORDER_UPDATE: list[dict[str, Any]] = [
    {"type": "HEADER", "format": "TEXT", "text": "Order {{1}}", "example": {"header_text": ["ORD-12"]}},
    {
        "type": "BODY",
        "text": "Namaste {{1}}, your order is {{2}}. Reply to this message with any {{1}} questions.",
        "example": {"body_text": [["Ram", "on the way"]]},
    },
    {"type": "FOOTER", "text": "Sharma Furniture"},
    {"type": "BUTTONS", "buttons": [{"type": "QUICK_REPLY", "text": "Thanks"}]},
]


def test_parse_positional_template() -> None:
    parsed = templates.parse(_template(ORDER_UPDATE))
    assert parsed.unsupported_reason is None
    assert [(v.key, v.example) for v in parsed.variables] == [
        ("header.1", "ORD-12"),
        ("body.1", "Ram"),
        ("body.2", "on the way"),
    ]
    assert parsed.buttons == ("Thanks",)


def test_fill_render_and_provider_components() -> None:
    template = _template(ORDER_UPDATE)
    parsed = templates.parse(template)
    values = templates.check_values(parsed, {"header.1": " ORD-7 ", "body.1": "Hari", "body.2": "ready"})
    assert templates.render(parsed, values) == (
        "Order ORD-7\n\nNamaste Hari, your order is ready. Reply to this message with any Hari questions."
        "\n\nSharma Furniture"
    )
    assert templates.provider_components(template, parsed, values) == [
        {"type": "header", "parameters": [{"type": "text", "text": "ORD-7"}]},
        {"type": "body", "parameters": [{"type": "text", "text": "Hari"}, {"type": "text", "text": "ready"}]},
    ]


def test_named_parameters() -> None:
    template = _template(
        [
            {
                "type": "BODY",
                "text": "Hi {{first_name}}, {{amount}} is due.",
                "example": {"body_text_named_params": [{"param_name": "first_name", "example": "Sita"}]},
            }
        ],
        parameter_format="NAMED",
    )
    parsed = templates.parse(template)
    assert [(v.key, v.example) for v in parsed.variables] == [("body.first_name", "Sita"), ("body.amount", None)]
    values = templates.check_values(parsed, {"body.first_name": "Sita", "body.amount": "Rs 500"})
    assert templates.provider_components(template, parsed, values) == [
        {
            "type": "body",
            "parameters": [
                {"type": "text", "text": "Sita", "parameter_name": "first_name"},
                {"type": "text", "text": "Rs 500", "parameter_name": "amount"},
            ],
        }
    ]


def test_values_are_checked() -> None:
    parsed = templates.parse(_template(ORDER_UPDATE))
    with pytest.raises(templates.TemplateValuesInvalid, match="empty"):
        templates.check_values(parsed, {"header.1": "x", "body.1": "Hari"})
    with pytest.raises(templates.TemplateValuesInvalid, match="line breaks"):
        templates.check_values(parsed, {"header.1": "x", "body.1": "Hari\nThapa", "body.2": "ready"})
    with pytest.raises(templates.TemplateValuesInvalid, match="title"):
        templates.check_values(parsed, {"header.1": "x" * 70, "body.1": "Hari", "body.2": "ready"})


@pytest.mark.parametrize(
    ("components", "kw", "reason"),
    [
        (ORDER_UPDATE, {"status": "PENDING"}, "reviewing"),
        (ORDER_UPDATE, {"status": "PAUSED"}, "paused"),
        ([{"type": "HEADER", "format": "IMAGE"}, {"type": "BODY", "text": "Hi"}], {}, "picture"),
        (
            [
                {"type": "BODY", "text": "Hi"},
                {"type": "BUTTONS", "buttons": [{"type": "URL", "url": "https://x/{{1}}"}]},
            ],
            {},
            "button",
        ),
        ([{"type": "BODY", "text": "Your code is {{1}}"}], {"category": "AUTHENTICATION"}, "Login-code"),
    ],
)
def test_templates_the_inbox_cannot_send(components: list[dict[str, Any]], kw: dict[str, Any], reason: str) -> None:
    unsupported = templates.parse(_template(components, **kw)).unsupported_reason
    assert unsupported is not None and reason in unsupported


# --- what goes to Meta -----------------------------------------------------------------


@pytest.fixture
def sent(monkeypatch: pytest.MonkeyPatch) -> list[dict[str, Any]]:
    bodies: list[dict[str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        bodies.append(json.loads(request.content))
        if request.url.path.endswith("/me/messages") or "recipient" in bodies[-1]:
            return httpx.Response(200, json={"message_id": "m.1"})
        return httpx.Response(200, json={"messages": [{"id": "wamid.1"}]})

    monkeypatch.setattr(graph, "transport_factory", lambda: httpx.MockTransport(handler))
    return bodies


REF = ChannelAccountRef("acc", "106540352242922", "token")


async def test_whatsapp_template_body(sent: list[dict[str, Any]]) -> None:
    components = ({"type": "body", "parameters": [{"type": "text", "text": "Hari"}]},)
    result = await WhatsAppAdapter().send_template(
        REF, "9779812345678", OutboundTemplate("order_update", "en", components)
    )
    assert result.provider_message_id == "wamid.1"
    assert sent[0] == {
        "messaging_product": "whatsapp",
        "recipient_type": "individual",
        "to": "9779812345678",
        "type": "template",
        "template": {"name": "order_update", "language": {"code": "en"}, "components": [dict(components[0])]},
    }


@pytest.mark.parametrize("adapter", [MessengerAdapter(), InstagramAdapter()])
async def test_human_agent_tag(adapter: MessengerAdapter | InstagramAdapter, sent: list[dict[str, Any]]) -> None:
    await adapter.send_text(REF, "psid", OutboundText("Still available"))
    await adapter.send_text(REF, "psid", OutboundText("Still available", human_agent=True))
    assert "tag" not in sent[0]
    assert sent[1]["messaging_type"] == "MESSAGE_TAG" and sent[1]["tag"] == "HUMAN_AGENT"


async def test_messenger_refuses_templates() -> None:
    from app.integrations.base import PermanentSendError

    with pytest.raises(PermanentSendError):
        await MessengerAdapter().send_template(REF, "psid", OutboundTemplate("x", "en"))
