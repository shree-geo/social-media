"""The chat channels this product supports: the one place to add a channel's facts.

Models, services and APIs derive their provider lists from here, so adding a channel
(Instagram next) means: an entry below, an adapter in ``integrations/<provider>/``,
a setup flow, and one migration widening the provider CHECK constraints.

No imports from the rest of the app: models import this module.
"""

from dataclasses import dataclass
from datetime import timedelta


@dataclass(frozen=True)
class ChannelInfo:
    key: str
    label: str
    # How long after the customer's last message a normal reply is allowed.
    reply_window: timedelta
    # The provider tells us the customer's phone (lets us link them to an existing customer).
    provides_phone: bool
    # Package limit key in plan entitlements (max connected accounts of this kind).
    plan_limit_key: str
    # Connect wizard modes accepted by POST /channels/setup-sessions.
    setup_modes: tuple[str, ...]
    # Longest text the provider accepts in one message, in UTF-8 bytes (None: our own 4096-character cap).
    max_text_bytes: int | None = None
    # After the reply window, a person (not automation) may still answer this long after the
    # customer's last message (Meta's HUMAN_AGENT message tag; needs Meta's Human Agent permission).
    human_agent_window: timedelta | None = None
    # After the reply window, the business may send pre-approved message templates (WhatsApp).
    templates: bool = False


_CHANNELS: tuple[ChannelInfo, ...] = (
    ChannelInfo(
        key="whatsapp",
        label="WhatsApp",
        reply_window=timedelta(hours=24),
        provides_phone=True,
        plan_limit_key="max_whatsapp_numbers",
        setup_modes=("new_number", "coexistence"),
        templates=True,
    ),
    ChannelInfo(
        key="messenger",
        label="Messenger",
        reply_window=timedelta(hours=24),
        provides_phone=False,
        plan_limit_key="max_messenger_pages",
        setup_modes=("page",),
        human_agent_window=timedelta(days=7),
    ),
    # Instagram professional account linked to a Facebook Page: same Meta app, Facebook login
    # and Page token as Messenger; webhooks arrive as object "instagram" keyed by the IG account id.
    ChannelInfo(
        key="instagram",
        label="Instagram",
        reply_window=timedelta(hours=24),
        provides_phone=False,
        plan_limit_key="max_instagram_accounts",
        setup_modes=("account",),
        max_text_bytes=1000,
        human_agent_window=timedelta(days=7),
    ),
)

CHANNELS: dict[str, ChannelInfo] = {c.key: c for c in _CHANNELS}

# Ordered keys, for CHECK constraints and validation.
CHAT_CHANNELS: tuple[str, ...] = tuple(CHANNELS)

DEFAULT_REPLY_WINDOW = timedelta(hours=24)


class UnknownChannel(ValueError):
    pass


def get(provider: str) -> ChannelInfo:
    try:
        return CHANNELS[provider]
    except KeyError:
        raise UnknownChannel(provider) from None


def reply_window(provider: str) -> timedelta:
    info = CHANNELS.get(provider)
    return info.reply_window if info else DEFAULT_REPLY_WINDOW
