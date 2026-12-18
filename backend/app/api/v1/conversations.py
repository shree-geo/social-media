"""Unified inbox: /api/v1/conversations (spec §14, ARCHITECTURE.md §12).

A conversation is one customer on one channel account. The inbox can also show one row
per customer (``group=customer``), and a thread can show the customer's messages from
every channel (``/timeline``); replies still go out on one chosen conversation.
"""

import uuid
from collections.abc import Mapping
from datetime import datetime
from typing import Annotated, Literal

from fastapi import APIRouter, BackgroundTasks, Depends, Header, Query
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy import and_, func, or_, select, update
from sqlalchemy.sql.elements import ColumnElement

from app.api import pagination
from app.api.deps import TenantContext, require
from app.core.exceptions import AppError, Conflict, NotFound
from app.core.logging import get_logger
from app.integrations import catalog
from app.integrations.meta import graph
from app.models import (
    ChannelAccount,
    Conversation,
    Customer,
    Lead,
    Message,
    MessageAttachment,
    MessageTemplate,
    TenantMembership,
)
from app.models.conversations import CONVERSATION_LABELS
from app.models.leads import OPEN_STAGES
from app.schemas.auth import StrictModel
from app.services import audit, idempotency, leads, messaging, realtime, templates
from app.workers.queue import enqueue

log = get_logger(__name__)

router = APIRouter(prefix="/conversations", tags=["inbox"])

Reader = Annotated[TenantContext, Depends(require("conversation.read"))]
Writer = Annotated[TenantContext, Depends(require("conversation.write", write=True))]


class CustomerSummary(BaseModel):
    id: uuid.UUID
    display_name: str
    phone_e164: str | None = None


class ChannelThread(BaseModel):
    """One of the customer's conversations: where a reply can go, and whether it can go now."""

    id: uuid.UUID
    provider: str
    channel_name: str | None
    channel_connected: bool
    window_open: bool
    window_closes_at: datetime | None
    # open: any reply · human_agent: a person may still type (7 days) · template: WhatsApp templates only · closed
    reply_mode: messaging.ReplyMode
    reply_until: datetime | None  # until when a typed reply is allowed
    unread_count: int
    last_message_at: datetime | None
    last_inbound_at: datetime | None


class OpenLead(BaseModel):
    id: uuid.UUID
    lead_number: str
    stage: str
    assigned_to_user_id: uuid.UUID | None
    next_followup_at: datetime | None


class ConversationOut(BaseModel):
    id: uuid.UUID
    provider: str
    channel_account_id: uuid.UUID
    channel_name: str | None
    customer: CustomerSummary
    status: str
    last_message_preview: str | None
    last_message_at: datetime | None
    unread_count: int
    assigned_to_user_id: uuid.UUID | None
    window_open: bool
    window_closes_at: datetime | None  # end of the 24h reply window (None: customer never wrote)
    reply_mode: messaging.ReplyMode
    reply_until: datetime | None
    classification: str | None  # staff label: lead | support | spam
    open_lead: OpenLead | None  # this chat's open lead, else the customer's (one lead across channels)
    channels: list[ChannelThread]  # all of this customer's conversations, this one included, newest first


class ConversationPage(BaseModel):
    items: list[ConversationOut]
    next_cursor: str | None


class AttachmentOut(BaseModel):
    id: uuid.UUID
    mime_type: str | None
    filename: str | None
    caption: str | None
    download_status: str


class MessageOut(BaseModel):
    id: uuid.UUID
    direction: str
    sender_type: str
    sender_user_id: uuid.UUID | None
    message_type: str
    body: str | None
    status: str
    error_code: str | None
    error_message: str | None
    timestamp: datetime
    attachments: list[AttachmentOut]
    conversation_id: uuid.UUID | None = None  # set on /timeline, where messages come from several chats
    provider: str | None = None
    template_name: str | None = None  # message_type "template": which one was sent
    buttons: list[str] = []  # template buttons the customer sees under the message


def _template_fields(message: Message) -> dict[str, object]:
    if message.message_type != "template":
        return {}
    content = message.content or {}
    return {"template_name": (content.get("template") or {}).get("name"), "buttons": list(content.get("buttons") or [])}


class MessagePage(BaseModel):
    items: list[MessageOut]  # newest first
    next_cursor: str | None


class SendText(StrictModel):
    text: str = Field(min_length=1, max_length=messaging.MAX_TEXT_LENGTH)


class AssignRequest(StrictModel):
    user_id: uuid.UUID | None


class InvalidAssignee(AppError):
    status, code, title = 422, "invalid_assignee", "That person is not an active member of this business"


def _mode(conversation: Conversation) -> dict[str, object]:
    mode, until = messaging.reply_mode(conversation.provider, conversation.last_inbound_at)
    return {"reply_mode": mode, "reply_until": until}


def _out(
    conversation: Conversation,
    customer: Customer,
    account: ChannelAccount,
    open_lead: Lead | None = None,
    threads: list[ChannelThread] | None = None,
) -> ConversationOut:
    return ConversationOut(
        id=conversation.id,
        provider=conversation.provider,
        channel_account_id=conversation.channel_account_id,
        channel_name=account.display_name or account.display_phone,
        customer=CustomerSummary(id=customer.id, display_name=customer.display_name, phone_e164=customer.phone_e164),
        status=conversation.status,
        last_message_preview=conversation.last_message_preview,
        last_message_at=conversation.last_message_at,
        unread_count=conversation.unread_count,
        assigned_to_user_id=conversation.assigned_to_user_id,
        window_open=messaging.window_open(conversation.provider, conversation.last_inbound_at),
        window_closes_at=messaging.window_closes_at(conversation.provider, conversation.last_inbound_at),
        **_mode(conversation),
        classification=conversation.classification,
        open_lead=OpenLead(
            id=open_lead.id,
            lead_number=open_lead.lead_number,
            stage=open_lead.stage,
            assigned_to_user_id=open_lead.assigned_to_user_id,
            next_followup_at=open_lead.next_followup_at,
        )
        if open_lead
        else None,
        channels=threads or [],
    )


async def _open_leads(ctx: TenantContext, conversations: list[Conversation]) -> dict[uuid.UUID, Lead]:
    """Open lead per conversation: the chat's own, else the customer's newest open lead."""
    if not conversations:
        return {}
    customer_ids = {c.customer_id for c in conversations}
    rows = (
        (
            await ctx.session.execute(
                select(Lead)
                .where(Lead.customer_id.in_(customer_ids), Lead.stage.in_(OPEN_STAGES))
                .order_by(Lead.created_at.desc())
            )
        )
        .scalars()
        .all()
    )
    by_conversation = {lead.conversation_id: lead for lead in rows if lead.conversation_id}
    by_customer: dict[uuid.UUID, Lead] = {}
    for lead in rows:
        by_customer.setdefault(lead.customer_id, lead)
    result: dict[uuid.UUID, Lead] = {}
    for c in conversations:
        found = by_conversation.get(c.id) or by_customer.get(c.customer_id)
        if found is not None:
            result[c.id] = found
    return result


async def _threads(ctx: TenantContext, customer_ids: set[uuid.UUID]) -> dict[uuid.UUID, list[ChannelThread]]:
    """Every conversation of these customers, newest first, with its reply window."""
    if not customer_ids:
        return {}
    rows = await ctx.session.execute(
        select(Conversation, ChannelAccount)
        .join(ChannelAccount, ChannelAccount.id == Conversation.channel_account_id)
        .where(Conversation.tenant_id == ctx.tenant_id, Conversation.customer_id.in_(customer_ids))
        .order_by(Conversation.last_message_at.desc().nulls_last(), Conversation.id.desc())
    )
    result: dict[uuid.UUID, list[ChannelThread]] = {}
    for conversation, account in rows.all():
        result.setdefault(conversation.customer_id, []).append(
            ChannelThread(
                id=conversation.id,
                provider=conversation.provider,
                channel_name=account.display_name or account.display_phone,
                channel_connected=account.status == "connected",
                window_open=messaging.window_open(conversation.provider, conversation.last_inbound_at),
                window_closes_at=messaging.window_closes_at(conversation.provider, conversation.last_inbound_at),
                **_mode(conversation),
                unread_count=conversation.unread_count,
                last_message_at=conversation.last_message_at,
                last_inbound_at=conversation.last_inbound_at,
            )
        )
    return result


async def _outs(ctx: TenantContext, rows: list[tuple[Conversation, Customer, ChannelAccount]]) -> list[ConversationOut]:
    conversations = [c for c, _, _ in rows]
    open_leads = await _open_leads(ctx, conversations)
    threads = await _threads(ctx, {c.customer_id for c in conversations})
    return [_out(c, cu, a, open_leads.get(c.id), threads.get(c.customer_id)) for c, cu, a in rows]


async def _get(ctx: TenantContext, conversation_id: uuid.UUID) -> Conversation:
    conversation = await ctx.session.get(Conversation, conversation_id)
    if conversation is None:  # RLS: other tenants' rows are invisible → 404
        raise NotFound()
    return conversation


class UnknownProvider(AppError):
    status, code, title = 422, "unknown_provider", "Unknown channel"


@router.get("")
async def list_conversations(
    ctx: Reader,
    view: Literal["all", "unread", "mine", "unassigned"] = "all",
    provider: str | None = None,
    customer_id: uuid.UUID | None = None,
    label: Literal["none", "lead", "support", "spam", "open_lead"] | None = None,
    group: Literal["chat", "customer"] = "chat",  # customer: one row per customer, their latest matching chat
    cursor: str | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 30,
) -> ConversationPage:
    if provider is not None and provider not in catalog.CHANNELS:
        raise UnknownProvider(f"provider must be one of {list(catalog.CHAT_CHANNELS)}")
    conditions: list[ColumnElement[bool]] = [
        Conversation.tenant_id == ctx.tenant_id,
        Conversation.last_message_at.is_not(None),
    ]
    if view == "unread":
        conditions.append(Conversation.unread_count > 0)
    elif view == "mine":
        conditions.append(Conversation.assigned_to_user_id == ctx.user_id)
    elif view == "unassigned":
        conditions.append(Conversation.assigned_to_user_id.is_(None))
    if provider:
        conditions.append(Conversation.provider == provider)
    if customer_id:
        conditions.append(Conversation.customer_id == customer_id)
    if label == "none":
        conditions.append(Conversation.classification.is_(None))
    elif label == "open_lead":
        # The customer's open lead counts for every one of their chats.
        conditions.append(
            select(Lead.id).where(Lead.customer_id == Conversation.customer_id, Lead.stage.in_(OPEN_STAGES)).exists()
        )
    elif label:
        conditions.append(Conversation.classification == label)
    if label != "spam" and not customer_id:
        # Chats marked spam stay out of the way unless asked for.
        conditions.append(or_(Conversation.classification.is_(None), Conversation.classification != "spam"))

    query = (
        select(Conversation, Customer, ChannelAccount)
        .join(Customer, Customer.id == Conversation.customer_id)
        .join(ChannelAccount, ChannelAccount.id == Conversation.channel_account_id)
    )
    if group == "customer":
        ranked = (
            select(
                Conversation.id.label("id"),
                func.row_number()
                .over(
                    partition_by=Conversation.customer_id,
                    order_by=(Conversation.last_message_at.desc(), Conversation.id.desc()),
                )
                .label("rank"),
            )
            .where(*conditions)
            .subquery()
        )
        query = query.where(Conversation.id.in_(select(ranked.c.id).where(ranked.c.rank == 1)))
    else:
        query = query.where(*conditions)
    if cursor:
        stamp, last_id = pagination.decode(cursor)
        query = query.where(
            or_(
                Conversation.last_message_at < stamp,
                and_(Conversation.last_message_at == stamp, Conversation.id < last_id),
            )
        )
    rows = (
        await ctx.session.execute(
            query.order_by(Conversation.last_message_at.desc(), Conversation.id.desc()).limit(limit + 1)
        )
    ).all()
    items = await _outs(ctx, [(c, cu, a) for c, cu, a in rows[:limit]])
    next_cursor = (
        pagination.encode(rows[limit - 1][0].last_message_at, rows[limit - 1][0].id) if len(rows) > limit else None
    )
    return ConversationPage(items=items, next_cursor=next_cursor)


@router.get("/{conversation_id}")
async def get_conversation(conversation_id: uuid.UUID, ctx: Reader) -> ConversationOut:
    conversation = await _get(ctx, conversation_id)
    customer = await ctx.session.get(Customer, conversation.customer_id)
    account = await ctx.session.get(ChannelAccount, conversation.channel_account_id)
    assert customer is not None and account is not None
    return (await _outs(ctx, [(conversation, customer, account)]))[0]


@router.get("/{conversation_id}/messages")
async def list_messages(
    conversation_id: uuid.UUID,
    ctx: Reader,
    cursor: str | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> MessagePage:
    await _get(ctx, conversation_id)
    return await _message_page(ctx, {conversation_id: None}, cursor, limit)


@router.get("/{conversation_id}/timeline")
async def timeline(
    conversation_id: uuid.UUID,
    ctx: Reader,
    cursor: str | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> MessagePage:
    """The customer's messages from all their chats (every channel), newest first."""
    conversation = await _get(ctx, conversation_id)
    providers = dict(
        (
            await ctx.session.execute(
                select(Conversation.id, Conversation.provider).where(
                    Conversation.tenant_id == ctx.tenant_id, Conversation.customer_id == conversation.customer_id
                )
            )
        ).all()
    )
    return await _message_page(ctx, providers, cursor, limit)


async def _message_page(
    ctx: TenantContext, conversations: Mapping[uuid.UUID, str | None], cursor: str | None, limit: int
) -> MessagePage:
    """``conversations`` maps id → provider; a provider marks each message with its chat (timeline)."""
    query = select(Message).where(Message.tenant_id == ctx.tenant_id, Message.conversation_id.in_(list(conversations)))
    if cursor:
        stamp, last_id = pagination.decode(cursor)
        query = query.where(
            or_(Message.provider_timestamp < stamp, and_(Message.provider_timestamp == stamp, Message.id < last_id))
        )
    messages = (
        (
            await ctx.session.execute(
                query.order_by(Message.provider_timestamp.desc(), Message.id.desc()).limit(limit + 1)
            )
        )
        .scalars()
        .all()
    )
    page = messages[:limit]
    attachments: dict[uuid.UUID, list[AttachmentOut]] = {}
    if page:
        for att in (
            await ctx.session.execute(
                select(MessageAttachment).where(MessageAttachment.message_id.in_([m.id for m in page]))
            )
        ).scalars():
            attachments.setdefault(att.message_id, []).append(
                AttachmentOut(
                    id=att.id,
                    mime_type=att.mime_type,
                    filename=att.filename,
                    caption=att.caption,
                    download_status=att.download_status,
                )
            )
    return MessagePage(
        items=[
            MessageOut(
                id=m.id,
                direction=m.direction,
                sender_type=m.sender_type,
                sender_user_id=m.sender_user_id,
                message_type=m.message_type,
                body=m.body,
                status=m.status,
                error_code=m.error_code,
                error_message=m.error_message,
                timestamp=m.provider_timestamp,
                attachments=attachments.get(m.id, []),
                conversation_id=m.conversation_id if conversations[m.conversation_id] else None,
                provider=conversations[m.conversation_id],
                **_template_fields(m),
            )
            for m in page
        ],
        next_cursor=pagination.encode(page[-1].provider_timestamp, page[-1].id) if len(messages) > limit else None,
    )


@router.post("/{conversation_id}/read", status_code=204)
async def mark_read(
    conversation_id: uuid.UUID, ctx: Reader, background: BackgroundTasks, all_channels: bool = False
) -> None:
    """Mark the chat read; with ``all_channels`` also the customer's chats on other channels (timeline view)."""
    conversation = await _get(ctx, conversation_id)
    scope = Conversation.customer_id == conversation.customer_id if all_channels else Conversation.id == conversation.id
    cleared = (
        (
            await ctx.session.execute(
                update(Conversation)
                .where(Conversation.tenant_id == ctx.tenant_id, scope, Conversation.unread_count > 0)
                .values(unread_count=0)
                .returning(Conversation.id)
            )
        )
        .scalars()
        .all()
    )
    for cleared_id in cleared:
        # After commit, so other tabs refetch the committed state.
        background.add_task(realtime.publish, ctx.tenant_id, "conversation.updated", conversation_id=cleared_id)


@router.post("/{conversation_id}/assign")
async def assign(
    conversation_id: uuid.UUID, body: AssignRequest, ctx: Writer, background: BackgroundTasks
) -> ConversationOut:
    conversation = await _get(ctx, conversation_id)
    if body.user_id is not None:
        member = (
            await ctx.session.execute(
                select(TenantMembership.id).where(
                    TenantMembership.tenant_id == ctx.tenant_id,
                    TenantMembership.user_id == body.user_id,
                    TenantMembership.status == "active",
                )
            )
        ).scalar_one_or_none()
        if member is None:
            raise InvalidAssignee()
    before = conversation.assigned_to_user_id
    conversation.assigned_to_user_id = body.user_id
    await audit.record(
        ctx.session,
        action="CONVERSATION_ASSIGNED",
        actor_type="user",
        actor_id=ctx.user_id,
        tenant_id=ctx.tenant_id,
        resource_type="conversation",
        resource_id=conversation.id,
        before={"assigned_to": before},
        after={"assigned_to": body.user_id},
        request=ctx.request,
    )
    background.add_task(realtime.publish, ctx.tenant_id, "conversation.updated", conversation_id=conversation.id)
    return await get_conversation(conversation_id, ctx)


class ClassifyRequest(StrictModel):
    label: Literal[CONVERSATION_LABELS] | None  # type: ignore[valid-type]


@router.post("/{conversation_id}/classify")
async def classify(
    conversation_id: uuid.UUID, body: ClassifyRequest, ctx: Writer, background: BackgroundTasks
) -> ConversationOut:
    """Triage label: a buying lead, a support question, or spam / not relevant.

    Marking a chat as a lead also opens a lead for it (stage New, no products yet) when the customer
    has no open lead on any channel and the user may create leads, so "this is a sale" is one tap;
    products are added on the lead.
    """
    conversation = await _get(ctx, conversation_id)
    before = conversation.classification
    if (
        body.label == "lead"
        and "lead.write" in ctx.permissions
        and await leads.open_lead_for_conversation(ctx.session, conversation.id) is None
        and await leads.open_lead_for_customer(ctx.session, conversation.customer_id) is None
    ):
        try:
            lead = await leads.create_lead(
                ctx.session,
                tenant_id=ctx.tenant_id,
                user_id=ctx.user_id,
                can_assign="lead.assign" in ctx.permissions,
                items=[],
                allow_no_items=True,
                conversation_id=conversation.id,
                request=ctx.request,
            )
        except Conflict as exc:  # someone else opened it a moment ago (checked under the chat's row lock)
            if exc.code != "lead_exists":
                raise
        else:
            await ctx.session.flush()
            background.add_task(
                realtime.publish,
                ctx.tenant_id,
                "lead.created",
                lead_id=lead.id,
                conversation_id=lead.conversation_id,
                assigned_to_user_id=lead.assigned_to_user_id,
            )
    if before != body.label:
        conversation.classification = body.label
        await audit.record(
            ctx.session,
            action="CONVERSATION_CLASSIFIED",
            actor_type="user",
            actor_id=ctx.user_id,
            tenant_id=ctx.tenant_id,
            resource_type="conversation",
            resource_id=conversation.id,
            before={"label": before},
            after={"label": body.label},
            request=ctx.request,
        )
        background.add_task(realtime.publish, ctx.tenant_id, "conversation.updated", conversation_id=conversation.id)
    return await get_conversation(conversation_id, ctx)


def _queued_out(message: Message) -> MessageOut:
    return MessageOut(
        id=message.id,
        direction=message.direction,
        sender_type=message.sender_type,
        sender_user_id=message.sender_user_id,
        message_type=message.message_type,
        body=message.body,
        status=message.status,
        error_code=None,
        error_message=None,
        timestamp=message.provider_timestamp,
        attachments=[],
        **_template_fields(message),
    )


@router.post("/{conversation_id}/messages", status_code=202, response_model=MessageOut)
async def send_message(
    conversation_id: uuid.UUID,
    body: SendText,
    ctx: Writer,
    background: BackgroundTasks,
    idempotency_key: Annotated[str | None, Header(alias="Idempotency-Key")] = None,
) -> MessageOut | JSONResponse:
    async def action() -> MessageOut:
        message = await messaging.queue_text(
            ctx.session,
            tenant_id=ctx.tenant_id,
            conversation_id=conversation_id,
            sender_user_id=ctx.user_id,
            body=body.text,
        )
        # Background tasks run after the response, i.e. after the transaction committed.
        background.add_task(enqueue, "messages.send", tenant_id=str(ctx.tenant_id), message_id=str(message.id))
        return _queued_out(message)

    result = await idempotency.run(
        ctx.session,
        tenant_id=ctx.tenant_id,
        key=idempotency_key,
        scope=f"conversation:{conversation_id}:send",
        actor_id=ctx.user_id,
        request_body=body,
        status=202,
        action=action,
    )
    if isinstance(result, idempotency.Replayed):
        return JSONResponse(result.body, status_code=result.status)
    return result


# --- message templates (WhatsApp, after the 24-hour window) ------------------------------


class TemplateVariableOut(BaseModel):
    key: str  # send it back as a key of SendTemplate.values
    name: str  # "1" or a named parameter, as written in the template
    component: str  # header | body
    example: str | None


class TemplateOut(BaseModel):
    id: uuid.UUID
    name: str
    language: str
    category: str | None
    status: str
    status_reason: str | None
    header: str | None
    body: str
    footer: str | None
    buttons: list[str]
    variables: list[TemplateVariableOut]
    sendable: bool
    unsupported_reason: str | None


class TemplateList(BaseModel):
    items: list[TemplateOut]  # sendable first, then the rest
    synced_at: datetime | None
    sync_error: str | None  # Meta couldn't be reached: the list is the last copy


class SendTemplate(StrictModel):
    template_id: uuid.UUID
    values: dict[str, Annotated[str, Field(max_length=templates.BODY_VALUE_LIMIT)]] = Field(
        default_factory=dict, max_length=50
    )


def _template_out(template: MessageTemplate) -> TemplateOut:
    parsed = templates.parse(template)
    return TemplateOut(
        id=template.id,
        name=template.name,
        language=template.language,
        category=template.category,
        status=template.status,
        status_reason=template.status_reason,
        header=parsed.header,
        body=parsed.body,
        footer=parsed.footer,
        buttons=list(parsed.buttons),
        variables=[
            TemplateVariableOut(key=v.key, name=v.name, component=v.component, example=v.example)
            for v in parsed.variables
        ],
        sendable=parsed.unsupported_reason is None,
        unsupported_reason=parsed.unsupported_reason,
    )


@router.get("/{conversation_id}/templates")
async def list_templates(conversation_id: uuid.UUID, ctx: Reader, refresh: bool = False) -> TemplateList:
    """Templates of the WhatsApp business account this chat is on; re-read from Meta when stale."""
    conversation = await _get(ctx, conversation_id)
    info = catalog.CHANNELS.get(conversation.provider)
    account = await ctx.session.get(ChannelAccount, conversation.channel_account_id)
    if not (info and info.templates) or account is None:
        return TemplateList(items=[], synced_at=None, sync_error=None)
    sync_error: str | None = None
    if account.status == "connected" and (refresh or templates.is_stale(account)):
        try:
            async with ctx.session.begin_nested():
                await templates.sync(ctx.session, account)
        except templates.TemplatesUnavailable as exc:
            sync_error = exc.detail
        except graph.GraphError as exc:
            log.warning("templates.sync_failed", account_id=str(account.id), error=str(exc))
            sync_error = "Couldn't reach WhatsApp to update the templates. Showing the last copy."
    items = [_template_out(t) for t in await templates.for_account(ctx.session, account)]
    items.sort(key=lambda t: not t.sendable)
    return TemplateList(items=items, synced_at=templates.synced_at(account), sync_error=sync_error)


@router.post("/{conversation_id}/template-messages", status_code=202, response_model=MessageOut)
async def send_template(
    conversation_id: uuid.UUID,
    body: SendTemplate,
    ctx: Writer,
    background: BackgroundTasks,
    idempotency_key: Annotated[str | None, Header(alias="Idempotency-Key")] = None,
) -> MessageOut | JSONResponse:
    async def action() -> MessageOut:
        message = await messaging.queue_template(
            ctx.session,
            tenant_id=ctx.tenant_id,
            conversation_id=conversation_id,
            sender_user_id=ctx.user_id,
            template_id=body.template_id,
            values=dict(body.values),
        )
        background.add_task(enqueue, "messages.send", tenant_id=str(ctx.tenant_id), message_id=str(message.id))
        return _queued_out(message)

    result = await idempotency.run(
        ctx.session,
        tenant_id=ctx.tenant_id,
        key=idempotency_key,
        scope=f"conversation:{conversation_id}:send",
        actor_id=ctx.user_id,
        request_body=body,
        status=202,
        action=action,
    )
    if isinstance(result, idempotency.Replayed):
        return JSONResponse(result.body, status_code=result.status)
    return result
