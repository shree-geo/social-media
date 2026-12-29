"""Delete one customer's personal data in one shop (docs/DELETE_PERSONAL_DATA.md).

Chats, files, leads, notes and contact details go. What the shop must keep for its books stays: orders and
payments with their amounts, issued bills as they were printed, and the activity log, which nobody can edit.
A customer with an order stays as an empty "Deleted customer", because the order points to it.
"""

import unicodedata
import uuid
from dataclasses import dataclass, field
from typing import Any

from sqlalchemy import Text, cast, delete, func, or_, select, update
from sqlalchemy.engine import CursorResult
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.sql.dml import Delete, Update

from app.models import (
    ChannelAccount,
    Conversation,
    Customer,
    CustomerAddress,
    CustomerDuplicateCandidate,
    CustomerIdentity,
    CustomerMerge,
    CustomerNote,
    CustomerTagLink,
    Delivery,
    DeliveryStatusHistory,
    FollowupSuggestion,
    IdempotencyKey,
    Invoice,
    Lead,
    Message,
    MessageAttachment,
    Notification,
    Order,
    OrderStatusHistory,
    Payment,
    ProductImage,
    StoredObject,
    Tenant,
    WebhookEvent,
)
from app.services import audit, phones, storage

ERASED_NAME = "Deleted customer"
FINISHED_ORDERS = ("DELIVERED", "CANCELLED", "REJECTED", "RETURNED")


class CannotErase(Exception):
    """The message says why, for the person who runs the command."""


@dataclass(frozen=True)
class Match:
    customer_id: uuid.UUID
    shop: str
    name: str
    phone: str | None
    email: str | None


@dataclass
class Erased:
    shop: str
    name: str
    counts: dict[str, int] = field(default_factory=dict)
    kept: dict[str, int] = field(default_factory=dict)
    object_keys: list[str] = field(default_factory=list)


def _as_phone(words: str) -> str | None:
    """People also write a number in Nepali digits, or with a 0 in front."""
    plain = "".join(str(unicodedata.digit(c)) if c.isdigit() else c for c in words)
    return phones.normalize(plain.lstrip("0")) or phones.normalize(plain)


async def find(session: AsyncSession, words: str) -> list[Match]:
    """Customers of every shop with this exact phone or email, or with this text in a name."""
    words = words.strip()
    if len(words) < 3:
        raise CannotErase("Write at least 3 letters or digits.")
    phone = _as_phone(words) or words
    in_name = "%" + words.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
    known = select(CustomerIdentity.customer_id).where(
        or_(
            CustomerIdentity.phone_e164 == phone,
            CustomerIdentity.provider_user_id == words,
            CustomerIdentity.profile_name.ilike(in_name),
        )
    )
    address = select(CustomerAddress.customer_id).where(CustomerAddress.contact_phone.in_((phone, words)))
    matched = (
        select(Customer.id, Customer.merged_into_customer_id)
        .where(
            Customer.deleted_at.is_(None),
            or_(
                Customer.phone_e164 == phone,
                Customer.email == words,
                Customer.display_name.ilike(in_name),
                Customer.id.in_(known),
                Customer.id.in_(address),
            ),
        )
        .cte("matched", recursive=True)
    )
    # An old card that was merged is found too, and shown as the main card it belongs to.
    matched = matched.union(
        select(Customer.id, Customer.merged_into_customer_id).join(
            matched, Customer.id == matched.c.merged_into_customer_id
        )
    )
    rows = await session.execute(
        select(Customer.id, Tenant.business_name, Customer.display_name, Customer.phone_e164, Customer.email)
        .join(Tenant, Tenant.id == Customer.tenant_id)
        .where(Customer.id.in_(select(matched.c.id)), Customer.status == "active", Customer.deleted_at.is_(None))
        .order_by(Tenant.business_name, Customer.display_name)
        .limit(50)
    )
    return [Match(*row) for row in rows.all()]


async def erase_customer(session: AsyncSession, customer_id: uuid.UUID, *, code: str) -> Erased:
    """Runs in the caller's transaction. Files are not touched: see ``delete_files``."""
    customer = await session.get(Customer, customer_id, with_for_update=True)
    if customer is None or customer.deleted_at is not None:
        raise CannotErase("There is no customer with this id, or it is already deleted.")
    if customer.merged_into_customer_id is not None:
        raise CannotErase(f"This customer was merged. Use the main one: {customer.merged_into_customer_id}")
    tenant_id = customer.tenant_id
    shop = (await session.execute(select(Tenant.business_name).where(Tenant.id == tenant_id))).scalar_one()
    result = Erased(shop=shop, name=customer.display_name)

    async def ids(query: Any) -> list[uuid.UUID]:
        return list((await session.execute(query)).scalars())

    async def run(what: str, statement: Delete | Update) -> None:
        done = await session.execute(statement.execution_options(synchronize_session=False))
        assert isinstance(done, CursorResult)
        result.counts[what] = result.counts.get(what, 0) + done.rowcount

    # The person may have been added more than once and merged into this customer since.
    people = [customer_id]
    while more := await ids(
        select(Customer.id).where(
            Customer.tenant_id == tenant_id, Customer.merged_into_customer_id.in_(people), Customer.id.not_in(people)
        )
    ):
        people += more

    orders = await ids(select(Order.id).where(Order.tenant_id == tenant_id, Order.customer_id.in_(people)))
    unfinished = await ids(select(Order.order_number).where(Order.id.in_(orders), Order.status.not_in(FINISHED_ORDERS)))
    if unfinished:
        raise CannotErase(f"{shop} must first finish or cancel: {', '.join(str(n) for n in unfinished)}")
    chats = await ids(
        select(Conversation.id).where(Conversation.tenant_id == tenant_id, Conversation.customer_id.in_(people))
    )
    messages = select(Message.id).where(Message.tenant_id == tenant_id, Message.conversation_id.in_(chats))
    leads = await ids(select(Lead.id).where(Lead.tenant_id == tenant_id, Lead.customer_id.in_(people)))
    deliveries = await ids(select(Delivery.id).where(Delivery.tenant_id == tenant_id, Delivery.order_id.in_(orders)))
    files = set(
        await ids(
            select(MessageAttachment.object_id).where(
                MessageAttachment.message_id.in_(messages), MessageAttachment.object_id.is_not(None)
            )
        )
    )

    # Copies of the chat that Meta sent us, as they arrived.
    accounts = await session.execute(
        select(CustomerIdentity.provider_user_id, ChannelAccount.external_account_id)
        .join(ChannelAccount, ChannelAccount.id == CustomerIdentity.channel_account_id)
        .where(CustomerIdentity.tenant_id == tenant_id, CustomerIdentity.customer_id.in_(people))
    )
    raw = cast(WebhookEvent.payload, Text)
    for person, account in accounts.all():
        theirs = (func.strpos(raw, f'"{person}"') > 0, func.strpos(raw, f'"{account}"') > 0)
        # Left alone, a retry would bring the person back; emptied, someone else's message in it could be lost.
        if await ids(
            select(WebhookEvent.id).where(
                *theirs, WebhookEvent.processing_status.in_(("received", "processing", "failed"))
            )
        ):
            raise CannotErase("A message from this person is still being handled. Try again in about an hour.")
        await run(
            "raw copies from Meta",
            update(WebhookEvent).where(*theirs).values(payload=None),
        )

    # Chats. Other rows point to them, so those let go first.
    await run(
        "follow-up suggestions",
        delete(FollowupSuggestion).where(
            FollowupSuggestion.tenant_id == tenant_id,
            or_(FollowupSuggestion.customer_id.in_(people), FollowupSuggestion.conversation_id.in_(chats)),
        ),
    )
    await run("leads", delete(Lead).where(Lead.id.in_(leads)))
    await session.execute(update(Lead).where(Lead.conversation_id.in_(chats)).values(conversation_id=None))
    await session.execute(
        update(Order).where(Order.source_conversation_id.in_(chats)).values(source_conversation_id=None)
    )
    await run("messages", delete(Message).where(Message.tenant_id == tenant_id, Message.conversation_id.in_(chats)))
    await run("chats", delete(Conversation).where(Conversation.id.in_(chats)))
    await run(
        "notifications",
        delete(Notification).where(
            Notification.tenant_id == tenant_id, Notification.resource_id.in_([*people, *chats, *leads, *orders])
        ),
    )

    # Files that only these chats used. A product photo sent to the person stays with the product.
    used = select(MessageAttachment.object_id).where(MessageAttachment.object_id.is_not(None))
    in_products = select(ProductImage.object_id)
    alone = [StoredObject.id.in_(files), StoredObject.id.not_in(used), StoredObject.id.not_in(in_products)]
    result.object_keys = list((await session.execute(select(StoredObject.object_key).where(*alone))).scalars())
    await run("photos and files", delete(StoredObject).where(*alone))

    # Who they are.
    await run(
        "possible duplicates",
        delete(CustomerDuplicateCandidate).where(
            or_(
                CustomerDuplicateCandidate.customer_a_id.in_(people),
                CustomerDuplicateCandidate.customer_b_id.in_(people),
            )
        ),
    )
    await run(
        "merge records",
        delete(CustomerMerge).where(
            or_(CustomerMerge.source_customer_id.in_(people), CustomerMerge.target_customer_id.in_(people))
        ),
    )
    await run("addresses", delete(CustomerAddress).where(CustomerAddress.customer_id.in_(people)))
    await run("notes", delete(CustomerNote).where(CustomerNote.customer_id.in_(people)))
    await run("tags", delete(CustomerTagLink).where(CustomerTagLink.customer_id.in_(people)))
    await run("channel profiles", delete(CustomerIdentity).where(CustomerIdentity.customer_id.in_(people)))
    # Saved answers for "pressed twice" can repeat the name and address.
    saved = cast(IdempotencyKey.response_body, Text)
    await run(
        "saved answers",
        delete(IdempotencyKey).where(
            IdempotencyKey.tenant_id == tenant_id,
            or_(*(func.strpos(saved, str(row)) > 0 for row in [*people, *chats, *orders])),
        ),
    )

    # Sales stay, without the address, contact and free text.
    await run(
        "orders emptied of address and notes",
        update(Order).where(Order.id.in_(orders)).values(delivery_address=None, notes=None, cancel_reason=None),
    )
    await session.execute(update(OrderStatusHistory).where(OrderStatusHistory.order_id.in_(orders)).values(reason=None))
    await run(
        "deliveries emptied of contact and address",
        update(Delivery)
        .where(Delivery.id.in_(deliveries))
        .values(delivery_address=None, contact_name=None, contact_phone=None, delivery_notes=None),
    )
    await session.execute(
        update(DeliveryStatusHistory).where(DeliveryStatusHistory.delivery_id.in_(deliveries)).values(note=None)
    )
    await session.execute(update(Payment).where(Payment.customer_id.in_(people)).values(notes=None))
    bills = select(func.count()).select_from(Invoice).where(Invoice.customer_id.in_(people), Invoice.status != "DRAFT")
    result.kept = {
        "orders (amounts and items only)": len(orders),
        "bills as printed, with name and address": (await session.execute(bills)).scalar_one(),
    }

    with_sales = set(await ids(select(Order.customer_id).where(Order.customer_id.in_(people)).distinct()))
    with_sales |= set(await ids(select(Invoice.customer_id).where(Invoice.customer_id.in_(people)).distinct()))
    with_sales |= set(await ids(select(Payment.customer_id).where(Payment.customer_id.in_(people)).distinct()))
    if with_sales:
        with_sales.add(customer_id)  # a merged one points to it
    session.expunge(customer)
    await run(
        "customer cards emptied",
        update(Customer)
        .where(Customer.id.in_(with_sales))
        .values(
            display_name=ERASED_NAME,
            phone_e164=None,
            email=None,
            email_verified=False,
            external_ref=None,
            last_interaction_at=None,
            deleted_at=func.now(),
        ),
    )
    await run("customer cards deleted", delete(Customer).where(Customer.id.in_(set(people) - with_sales)))

    result.counts = {what: count for what, count in result.counts.items() if count}
    result.kept = {what: count for what, count in result.kept.items() if count}
    await audit.record(
        session,
        action="CUSTOMER_ERASED",
        actor_type="system",
        actor_id=None,
        tenant_id=tenant_id,
        resource_type="customer",
        resource_id=customer_id,
        after={"request": code, "messages": result.counts.get("messages", 0), "orders_kept": len(orders)},
    )
    await session.flush()
    return result


async def delete_files(erased: Erased) -> None:
    """Call it last, just before the commit: if storage fails, nothing is deleted and the command can run again."""
    for key in erased.object_keys:
        await storage.delete(key)
