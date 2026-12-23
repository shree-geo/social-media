"""Follow-up suggestions: find stalled leads, unpaid orders and late deliveries, draft a message.

Nothing here sends anything. A person reads the draft and presses Send (see ``api/v1/followups``).

Limits that keep it from over-messaging a customer:
* one waiting suggestion per lead or order and kind;
* at most one follow-up sent to the same chat in 24 hours, and three per lead or order;
* after one is sent or dismissed, the next waits the rule's number of days again;
* a suggestion expires when the customer replies or the reason is gone (lead closed,
  order paid or cancelled, delivery finished);
* nothing is sent between 21:00 and 08:00 (``in_quiet_hours``).
"""

import uuid
from collections import defaultdict
from dataclasses import dataclass
from datetime import UTC, datetime, time, timedelta
from decimal import Decimal
from typing import Any
from zoneinfo import ZoneInfo

from sqlalchemy import ColumnElement, and_, func, literal, literal_column, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import (
    Conversation,
    Customer,
    Delivery,
    FollowupSuggestion,
    Invoice,
    Lead,
    LeadItem,
    Message,
    Order,
    Tenant,
    TenantSettings,
)
from app.models.fulfilment import DELIVERY_CLOSED
from app.models.leads import OPEN_STAGES

MAX_SENT_PER_SUBJECT = 3
MIN_HOURS_BETWEEN_SENDS = 24
QUIET_FROM = time(21, 0)
QUIET_UNTIL = time(8, 0)
BATCH = 500

_DAY: ColumnElement[Any] = literal_column("interval '1 day'")


# --- the message ----------------------------------------------------------------------------

_TEXT = {
    ("lead_silent", "en"): "Hi {name}, just checking in about {what}. Would you like to go ahead? "
    "Happy to answer any questions. - {business}",
    ("lead_silent", "ne"): "नमस्ते {name} जी, {what} को बारेमा सोध्न खोजेको थिएँ। के तपाईं अगाडि बढ्न चाहनुहुन्छ? "
    "कुनै प्रश्न भए सोध्नुहोला। - {business}",
    ("payment_overdue", "en"): "Hi {name}, a gentle reminder: {currency} {amount} is still due for order {number}. "
    "Please let us know once it is paid. Thank you! - {business}",
    ("payment_overdue", "ne"): "नमस्ते {name} जी, अर्डर {number} को {currency} {amount} बाँकी छ। "
    "भुक्तानी गरेपछि जानकारी दिनुहोला। धन्यवाद! - {business}",
    ("delivery_late", "en"): "Hi {name}, your order {number} is taking longer than planned. "
    "We are checking on it and will update you shortly. Sorry for the wait. - {business}",
    ("delivery_late", "ne"): "नमस्ते {name} जी, तपाईंको अर्डर {number} को डेलिभरीमा ढिलाइ भएको छ। "
    "हामी हेरिरहेका छौं र छिट्टै जानकारी दिनेछौं। असुविधाको लागि क्षमा चाहन्छौं। - {business}",
}
_WHAT_FALLBACK = {"en": "your enquiry", "ne": "तपाईंको सोधपुछ"}


def language_of(text: str | None) -> str:
    """Nepali if the customer's last message has Devanagari letters, otherwise English."""
    return "ne" if text and any("\u0900" <= ch <= "\u097f" for ch in text) else "en"


def _money(value: Decimal) -> str:
    return f"{value:,.0f}" if value == value.to_integral_value() else f"{value:,.2f}"


def draft(
    kind: str,
    language: str,
    *,
    name: str,
    business: str,
    number: str = "",
    what: str | None = None,
    currency: str = "",
    amount: Decimal = Decimal(0),
) -> str:
    return _TEXT[(kind, language)].format(
        name=name,
        business=business,
        number=number,
        what=what or _WHAT_FALLBACK[language],
        currency=currency,
        amount=_money(amount),
    )


# --- quiet hours ---------------------------------------------------------------------------


def in_quiet_hours(timezone: str, now: datetime | None = None) -> bool:
    local = (now or datetime.now(UTC)).astimezone(ZoneInfo(timezone)).time()
    return local >= QUIET_FROM or local < QUIET_UNTIL


# --- finding what needs a follow-up ---------------------------------------------------------


@dataclass(frozen=True)
class _Candidate:
    tenant_id: uuid.UUID
    kind: str
    subject_id: uuid.UUID
    number: str
    conversation_id: uuid.UUID
    customer_id: uuid.UUID
    owner_id: uuid.UUID | None
    days: int
    currency: str
    amount: Decimal
    business: str
    timezone: str
    what: str | None = None


async def _silent_leads(session: AsyncSession, now: datetime) -> list[_Candidate]:
    rule = TenantSettings.followup_lead_days
    cutoff = literal(now) - rule * _DAY
    first_item = (
        select(LeadItem.description)
        .where(LeadItem.lead_id == Lead.id, LeadItem.tenant_id == Lead.tenant_id)
        .order_by(LeadItem.position)
        .limit(1)
        .scalar_subquery()
    )
    rows = await session.execute(
        select(Lead, Conversation.id, Tenant.business_name, Tenant.timezone, rule, first_item)
        .join(Conversation, and_(Conversation.tenant_id == Lead.tenant_id, Conversation.id == Lead.conversation_id))
        .join(TenantSettings, TenantSettings.tenant_id == Lead.tenant_id)
        .join(Tenant, Tenant.id == Lead.tenant_id)
        .where(
            Lead.stage.in_(OPEN_STAGES),
            rule.is_not(None),
            func.coalesce(Conversation.last_inbound_at, Lead.created_at) < cutoff,
            Lead.last_activity_at < cutoff,
        )
        .order_by(Lead.last_activity_at)
        .limit(BATCH)
    )
    return [
        _Candidate(
            lead.tenant_id, "lead_silent", lead.id, lead.lead_number, conversation_id, lead.customer_id,
            lead.assigned_to_user_id, days or 0, lead.currency, lead.expected_value, business, timezone, what,
        )
        for lead, conversation_id, business, timezone, days, what in rows
    ]  # fmt: skip


async def _unpaid_orders(session: AsyncSession, now: datetime) -> list[_Candidate]:
    rule = TenantSettings.followup_payment_days
    invoice_due = (
        select(func.max(Invoice.due_date))
        .where(Invoice.order_id == Order.id, Invoice.tenant_id == Order.tenant_id, Invoice.status != "CANCELLED")
        .scalar_subquery()
    )
    due_on = func.coalesce(
        invoice_due,
        func.date(Order.created_at) + TenantSettings.default_payment_due_days,
    )
    rows = await session.execute(
        select(Order, Tenant.business_name, Tenant.timezone, rule)
        .join(TenantSettings, TenantSettings.tenant_id == Order.tenant_id)
        .join(Tenant, Tenant.id == Order.tenant_id)
        .where(
            Order.status.notin_(("CANCELLED", "REJECTED")),
            Order.payment_status.in_(("UNPAID", "PARTIAL")),
            Order.amount_due > 0,
            Order.source_conversation_id.is_not(None),
            rule.is_not(None),
            due_on + rule <= func.date(literal(now)),
        )
        .order_by(Order.created_at)
        .limit(BATCH)
    )
    return [
        _Candidate(
            o.tenant_id, "payment_overdue", o.id, o.order_number, o.source_conversation_id, o.customer_id,  # type: ignore[arg-type]
            o.created_by, days or 0, o.currency, o.amount_due, business, timezone,
        )
        for o, business, timezone, days in rows
    ]  # fmt: skip


async def _late_deliveries(session: AsyncSession, now: datetime) -> list[_Candidate]:
    rule = TenantSettings.followup_delivery_days
    rows = await session.execute(
        select(Order, Tenant.business_name, Tenant.timezone, rule)
        .join(Delivery, and_(Delivery.tenant_id == Order.tenant_id, Delivery.order_id == Order.id))
        .join(TenantSettings, TenantSettings.tenant_id == Order.tenant_id)
        .join(Tenant, Tenant.id == Order.tenant_id)
        .where(
            Delivery.status.notin_(DELIVERY_CLOSED),
            Delivery.scheduled_date.is_not(None),
            Order.source_conversation_id.is_not(None),
            Order.status.notin_(("CANCELLED", "REJECTED")),
            rule.is_not(None),
            Delivery.scheduled_date + rule <= func.date(literal(now)),
        )
        .order_by(Delivery.scheduled_date)
        .limit(BATCH)
    )
    return [
        _Candidate(
            o.tenant_id, "delivery_late", o.id, o.order_number, o.source_conversation_id, o.customer_id,  # type: ignore[arg-type]
            o.created_by, days or 0, o.currency, Decimal(0), business, timezone,
        )
        for o, business, timezone, days in rows
    ]  # fmt: skip


async def _history(
    session: AsyncSession, candidates: list[_Candidate], now: datetime
) -> tuple[
    set[tuple[str, uuid.UUID]], dict[tuple[str, uuid.UUID], int], dict[tuple[str, uuid.UUID], datetime], set[uuid.UUID]
]:
    """Who already has a waiting suggestion, how many were sent, and when the last one went."""
    subjects = {c.subject_id for c in candidates}
    pending = {
        (kind, subject_id)
        for kind, subject_id in await session.execute(
            select(FollowupSuggestion.kind, FollowupSuggestion.subject_id).where(
                FollowupSuggestion.status == "pending", FollowupSuggestion.subject_id.in_(subjects)
            )
        )
    }
    sent_count: dict[tuple[str, uuid.UUID], int] = defaultdict(int)
    last_sent: dict[tuple[str, uuid.UUID], datetime] = {}
    # A dismissed suggestion holds the next one back as long as a sent one does, so "no thanks" is respected.
    for kind, subject_id, status, handled_at in await session.execute(
        select(
            FollowupSuggestion.kind,
            FollowupSuggestion.subject_id,
            FollowupSuggestion.status,
            FollowupSuggestion.handled_at,
        ).where(FollowupSuggestion.status.in_(("sent", "dismissed")), FollowupSuggestion.subject_id.in_(subjects))
    ):
        key = (kind, subject_id)
        if status == "sent":
            sent_count[key] += 1
        if handled_at and handled_at > last_sent.get(key, datetime.min.replace(tzinfo=UTC)):
            last_sent[key] = handled_at
    recent_chat = set(
        (
            await session.execute(
                select(FollowupSuggestion.conversation_id).where(
                    FollowupSuggestion.status == "sent",
                    FollowupSuggestion.handled_at > now - timedelta(hours=MIN_HOURS_BETWEEN_SENDS),
                    FollowupSuggestion.conversation_id.in_({c.conversation_id for c in candidates}),
                )
            )
        ).scalars()
    )
    return pending, sent_count, last_sent, recent_chat


async def _chat_facts(
    session: AsyncSession, candidates: list[_Candidate]
) -> tuple[dict[uuid.UUID, str], dict[uuid.UUID, str | None]]:
    """Customer name and the language of their latest message, per chat."""
    names = dict(
        (
            await session.execute(
                select(Customer.id, Customer.display_name).where(Customer.id.in_({c.customer_id for c in candidates}))
            )
        ).all()
    )
    last_text: dict[uuid.UUID, str | None] = {}
    for conversation_id in {c.conversation_id for c in candidates}:
        last_text[conversation_id] = (
            await session.execute(
                select(Message.body)
                .where(
                    Message.conversation_id == conversation_id,
                    Message.direction == "inbound",
                    Message.body.is_not(None),
                )
                .order_by(Message.provider_timestamp.desc())
                .limit(1)
            )
        ).scalar_one_or_none()
    return names, last_text


async def create_suggestions(session: AsyncSession, now: datetime | None = None) -> int:
    """Draft a suggestion for everything that qualifies and has not hit a limit. Platform role."""
    moment = now or datetime.now(UTC)
    found = [*await _silent_leads(session, moment), *await _unpaid_orders(session, moment)]
    found += await _late_deliveries(session, moment)
    if not found:
        return 0
    pending, sent_count, last_sent, recent_chat = await _history(session, found, moment)
    chosen: list[_Candidate] = []
    chats = set(recent_chat)
    for c in found:
        key = (c.kind, c.subject_id)
        if key in pending or c.conversation_id in chats or sent_count.get(key, 0) >= MAX_SENT_PER_SUBJECT:
            continue
        if key in last_sent and last_sent[key] > moment - timedelta(days=c.days):
            continue
        chats.add(c.conversation_id)  # one suggestion per chat per run
        chosen.append(c)
    if not chosen:
        return 0
    names, last_text = await _chat_facts(session, chosen)
    for c in chosen:
        language = language_of(last_text.get(c.conversation_id))
        session.add(
            FollowupSuggestion(
                tenant_id=c.tenant_id,
                kind=c.kind,
                subject_id=c.subject_id,
                subject_number=c.number,
                conversation_id=c.conversation_id,
                customer_id=c.customer_id,
                assigned_to_user_id=c.owner_id,
                language=language,
                body=draft(
                    c.kind,
                    language,
                    name=names.get(c.customer_id, ""),
                    business=c.business,
                    number=c.number,
                    what=c.what,
                    currency=c.currency,
                    amount=c.amount,
                ),
            )
        )
    await session.flush()
    return len(chosen)


async def expire_stale(session: AsyncSession, now: datetime | None = None) -> int:
    """Close waiting suggestions whose reason is gone, or whose customer has written back."""
    moment = now or datetime.now(UTC)
    waiting = list(
        (await session.execute(select(FollowupSuggestion).where(FollowupSuggestion.status == "pending"))).scalars()
    )
    if not waiting:
        return 0
    lead_ids = {s.subject_id for s in waiting if s.kind == "lead_silent"}
    order_ids = {s.subject_id for s in waiting if s.kind != "lead_silent"}
    open_leads = set(
        (await session.execute(select(Lead.id).where(Lead.id.in_(lead_ids), Lead.stage.in_(OPEN_STAGES)))).scalars()
    )
    unpaid = set(
        (
            await session.execute(
                select(Order.id).where(
                    Order.id.in_(order_ids),
                    Order.payment_status.in_(("UNPAID", "PARTIAL")),
                    Order.amount_due > 0,
                    Order.status.notin_(("CANCELLED", "REJECTED")),
                )
            )
        ).scalars()
    )
    undelivered = set(
        (
            await session.execute(
                select(Delivery.order_id).where(
                    Delivery.order_id.in_(order_ids), Delivery.status.notin_(DELIVERY_CLOSED)
                )
            )
        ).scalars()
    )
    replied = dict(
        (
            await session.execute(
                select(Conversation.id, Conversation.last_inbound_at).where(
                    Conversation.id.in_({s.conversation_id for s in waiting})
                )
            )
        ).all()
    )
    expired = 0
    for s in waiting:
        alive = {
            "lead_silent": s.subject_id in open_leads,
            "payment_overdue": s.subject_id in unpaid,
            "delivery_late": s.subject_id in undelivered,
        }[s.kind]
        inbound = replied.get(s.conversation_id)
        if not alive or (inbound is not None and inbound > s.created_at):
            s.status = "expired"
            s.handled_at = moment
            expired += 1
    return expired


async def run(session: AsyncSession, now: datetime | None = None) -> tuple[int, int]:
    """One pass of the beat job: expire first, then draft. Returns (created, expired)."""
    expired = await expire_stale(session, now)
    created = await create_suggestions(session, now)
    return created, expired


__all__ = ["create_suggestions", "draft", "expire_stale", "in_quiet_hours", "language_of", "run"]
