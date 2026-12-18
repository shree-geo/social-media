"""Instagram Direct (Messenger Platform for Instagram) — ARCHITECTURE.md §9.

An Instagram professional account linked to a Facebook Page, reached with that Page's token
(the same Facebook login as Messenger). Payload shapes follow Meta's Instagram messaging
webhook reference: ``object: "instagram"``, ``entry[].id`` = the Instagram account id (IGID),
``entry[].messaging[]`` with ``message`` / ``read`` / ``reaction`` / ``postback``; the customer
is an Instagram-scoped id (IGSID). Text replies are limited to 1,000 bytes (catalog.py).
"""

from collections.abc import Mapping
from datetime import UTC, datetime
from typing import Any, ClassVar

from app.core.config import get_settings
from app.integrations.base import (
    ChannelAccountRef,
    CustomerProfile,
    InboundMessage,
    MediaRef,
    MessageType,
    NormalizedEvent,
    OutboundText,
    PermanentSendError,
    ReadReceipt,
    SendResult,
    SocialChannelAdapter,
    TransientSendError,
    Unsupported,
)
from app.integrations.meta import graph
from app.integrations.meta import webhooks as meta_webhooks

# Instagram attachment types → our message types. Shared posts, reels and story mentions
# arrive as a link only; we keep the link and show them as "unsupported" until media lands.
_ATTACHMENT_TYPES: dict[str, MessageType] = {
    "image": "image",
    "video": "video",
    "audio": "audio",
    "file": "document",
}

# Send API errors meaning "don't retry". Instagram uses Messenger's error codes.
_PERMANENT_SEND = {
    (10, 2534022): "window_closed",  # outside the allowed window
    (10, 2018278): "window_closed",
    (551, None): "recipient_unavailable",
    (200, None): "permission_denied",
}


def _ts(ms: int | float | None) -> datetime:
    return datetime.fromtimestamp((ms or 0) / 1000, UTC) if ms else datetime.now(UTC)


class InstagramAdapter(SocialChannelAdapter):
    provider: ClassVar[str] = "instagram"

    # --- webhooks -------------------------------------------------------------------

    def verify_subscription_challenge(self, params: Mapping[str, str]) -> str | None:
        return meta_webhooks.verify_subscription_challenge(params)

    def validate_webhook(self, headers: Mapping[str, str], raw_body: bytes) -> None:
        meta_webhooks.validate_signature(headers, raw_body)

    def parse_webhook(self, payload: Mapping[str, Any]) -> list[NormalizedEvent]:
        if payload.get("object") != "instagram":
            return [Unsupported(None, f"object {payload.get('object')!r}")]
        our_app_id = str(get_settings().meta_app_id)
        events: list[NormalizedEvent] = []
        for entry in payload.get("entry") or []:
            account_id = str(entry.get("id", ""))
            for item in entry.get("messaging") or []:
                events.extend(self._parse_item(account_id, item, our_app_id))
            if entry.get("changes"):  # comments, mentions...: not messages
                events.append(Unsupported(account_id, "changes"))
        return events

    def _parse_item(self, account_id: str, item: Mapping[str, Any], our_app_id: str) -> list[NormalizedEvent]:
        sender = str((item.get("sender") or {}).get("id", ""))
        recipient = str((item.get("recipient") or {}).get("id", ""))

        if "message" in item:
            message = item["message"]
            if message.get("is_deleted"):
                return [Unsupported(account_id, "message deleted by the customer")]
            if message.get("is_self"):
                return [Unsupported(account_id, "test message to own account")]
            echo = bool(message.get("is_echo")) or sender == account_id
            if echo and our_app_id and str(message.get("app_id", "")) == our_app_id:
                return []  # our own reply coming back: already stored by the send path
            customer = recipient if echo else sender
            attachments = message.get("attachments") or []
            media = tuple(
                MediaRef(provider_media_id=str((a.get("payload") or {}).get("url") or ""), mime_type=a.get("type"))
                for a in attachments
                if (a.get("payload") or {}).get("url")
            )
            text = message.get("text")
            message_type: MessageType = "text"
            if message.get("is_unsupported"):
                message_type = "unsupported"
            elif text is None and attachments:
                message_type = _ATTACHMENT_TYPES.get(str(attachments[0].get("type", "")), "unsupported")
            extra: dict[str, Any] = {}
            if message.get("quick_reply"):
                extra["quick_reply"] = message["quick_reply"]
            story = (message.get("reply_to") or {}).get("story")
            if story:
                extra["story_reply"] = {"id": story.get("id"), "url": story.get("url")}
            if attachments and text is None:
                extra["attachment_type"] = attachments[0].get("type")
            if message.get("referral"):
                extra["referral"] = message["referral"]
            return [
                InboundMessage(
                    channel_external_id=account_id,
                    provider_user_id=customer,
                    provider_message_id=str(message.get("mid", "")),
                    timestamp=_ts(item.get("timestamp")),
                    message_type=message_type,
                    text=text,
                    media=media,
                    reply_to_provider_message_id=(message.get("reply_to") or {}).get("mid"),
                    is_echo=echo,
                    extra=extra,
                )
            ]

        if "postback" in item:
            postback = item["postback"]
            return [
                InboundMessage(
                    channel_external_id=account_id,
                    provider_user_id=sender,
                    provider_message_id=str(postback.get("mid") or f"postback.{sender}.{item.get('timestamp')}"),
                    timestamp=_ts(item.get("timestamp")),
                    message_type="interactive",
                    text=postback.get("title"),
                    extra={"postback_payload": postback.get("payload")},
                )
            ]

        if "read" in item:
            # Instagram names the last message read, not a watermark: everything up to now is read.
            return [ReadReceipt(account_id, sender, _ts(item.get("timestamp")))]

        if "reaction" in item:
            return [Unsupported(account_id, "reaction")]

        return [Unsupported(account_id, "unhandled messaging event")]

    # --- sending ----------------------------------------------------------------------

    async def send_text(self, account: ChannelAccountRef, to: str, message: OutboundText) -> SendResult:
        """POST /me/messages with the linked Page's token (``/me`` is the Page)."""
        body: dict[str, Any] = {"recipient": {"id": to}, "message": {"text": message.text}}
        if message.human_agent:  # a person answering up to 7 days after the customer's last message
            body |= {"messaging_type": "MESSAGE_TAG", "tag": "HUMAN_AGENT"}
        try:
            data = await graph.post("/me/messages", token=account.access_token, json=body)
        except graph.GraphError as exc:
            if exc.transient:
                raise TransientSendError(str(exc), code=exc.short_code) from None
            code = _PERMANENT_SEND.get((exc.code or 0, exc.subcode)) or _PERMANENT_SEND.get((exc.code or 0, None))
            if exc.token_invalid:
                code = "token_invalid"
            raise PermanentSendError(exc.message, code=code or exc.short_code) from None
        mid = data.get("message_id")
        if not mid:
            raise TransientSendError("Meta did not return a message id")
        return SendResult(provider_message_id=str(mid))

    async def get_customer_profile(self, account: ChannelAccountRef, provider_user_id: str) -> CustomerProfile | None:
        """Name, else @username. Meta allows this once the customer has messaged the business."""
        try:
            data = await graph.get(f"/{provider_user_id}", token=account.access_token, fields="name,username")
        except graph.GraphError:
            return None
        name = data.get("name") or (f"@{data['username']}" if data.get("username") else None)
        return CustomerProfile(name=name)
