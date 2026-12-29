import uuid

from app.core.database import platform_sessionmaker
from app.core.logging import get_logger
from app.services import (
    channels,
    followups,
    ingestion,
    invoices,
    leads,
    messaging,
    onboarding,
    realtime,
    reminders,
    website_requests,
)
from app.services.mail import outbox
from app.workers.celery_app import celery_app, run_async
from app.workers.queue import enqueue

log = get_logger(__name__)


@celery_app.task(name="system.ping")
def ping() -> str:
    """Smoke-test task used to verify the worker is consuming."""
    log.info("worker_ping")
    return "pong"


async def _recompute_subscription_statuses() -> int:
    async with platform_sessionmaker()() as session, session.begin():
        return await onboarding.recompute_statuses(session)


@celery_app.task(name="subscriptions.recompute_statuses")
def recompute_subscription_statuses() -> int:
    """Daily (beat). Status is also computed on read, so a late run never grants extra access."""
    changed = run_async(_recompute_subscription_statuses())
    log.info("subscription_statuses_recomputed", changed=changed)
    return changed


async def _send_expiry_reminders() -> int:
    async with platform_sessionmaker()() as session, session.begin():
        email_ids = await reminders.send_due(session)
    await outbox.dispatch(*email_ids)
    return len(email_ids)


@celery_app.task(name="subscriptions.send_expiry_reminders")
def send_expiry_reminders() -> int:
    """Daily (beat): email each business Owner before their package ends, and when it has."""
    queued = run_async(_send_expiry_reminders())
    log.info("expiry_reminders_queued", emails=queued)
    return queued


@celery_app.task(name="webhooks.process_event")
def process_webhook_event(event_id: str) -> str:
    return run_async(ingestion.process(uuid.UUID(event_id)))


@celery_app.task(name="emails.send")
def send_email(email_id: str) -> str:
    return run_async(outbox.deliver(uuid.UUID(email_id)))


@celery_app.task(name="messages.send")
def send_message(tenant_id: str, message_id: str) -> str:
    return run_async(messaging.send(uuid.UUID(tenant_id), uuid.UUID(message_id)))


async def _sweep() -> dict[str, int]:
    events = await ingestion.due_for_retry()
    for event_id in events:
        await enqueue("webhooks.process_event", event_id=str(event_id))
    queued, failed = await messaging.sweep_unsent()
    for tenant_id, message_id in queued:
        await enqueue("messages.send", tenant_id=str(tenant_id), message_id=str(message_id))
    emails = await outbox.due()
    for email_id in emails:
        await enqueue("emails.send", email_id=str(email_id))
    return {
        "webhook_events": len(events),
        "messages_requeued": len(queued),
        "messages_failed": failed,
        "emails_requeued": len(emails),
    }


@celery_app.task(name="system.sweep")
def sweep() -> dict[str, int]:
    """Every minute: recover deliveries/messages left behind by crashes or broker outages."""
    counts = run_async(_sweep())
    if any(counts.values()):
        log.info("sweep", **counts)
    return counts


@celery_app.task(name="customers.fetch_profile")
def fetch_customer_profile(tenant_id: str, channel_account_id: str, provider_user_id: str) -> bool:
    return run_async(channels.fetch_profile(uuid.UUID(tenant_id), uuid.UUID(channel_account_id), provider_user_id))


@celery_app.task(name="channels.check_health")
def check_channel_health() -> dict[str, int]:
    """Daily: token still valid and our webhook subscription still in place for each Page."""
    counts = run_async(channels.check_health())
    log.info("channel_health_checked", **counts)
    return counts


async def _render_invoice_pdf(tenant_id: uuid.UUID, invoice_id: uuid.UUID) -> bool:
    from app.core.database import runtime_sessionmaker, set_tenant_context
    from app.models import Invoice

    async with runtime_sessionmaker()() as session, session.begin():
        await set_tenant_context(session, tenant_id)
        invoice = await session.get(Invoice, invoice_id)
        if invoice is None or invoice.pdf_object_id:
            return False
        await invoices.pdf_bytes(session, invoice)
    return True


@celery_app.task(name="invoices.render_pdf")
def render_invoice_pdf(tenant_id: str, invoice_id: str) -> bool:
    return run_async(_render_invoice_pdf(uuid.UUID(tenant_id), uuid.UUID(invoice_id)))


async def _lead_followups_due() -> int:
    async with platform_sessionmaker()() as session, session.begin():
        due = await leads.claim_due_followups(session)
    # Published after commit; a lost event is harmless (the "Follow-ups due" list is the source of truth).
    for item in due:
        await realtime.publish(
            item.tenant_id,
            "lead.followup_due",
            lead_id=item.lead_id,
            lead_number=item.lead_number,
            assigned_to_user_id=item.assigned_to_user_id,
        )
    return len(due)


@celery_app.task(name="leads.followups_due")
def lead_followups_due() -> int:
    """Every few minutes (beat): tell lead owners in the app that a follow-up is due."""
    count = run_async(_lead_followups_due())
    if count:
        log.info("lead_followups_due", count=count)
    return count


async def _followup_suggestions() -> tuple[int, int]:
    async with platform_sessionmaker()() as session, session.begin():
        return await followups.run(session)


@celery_app.task(name="followups.suggest")
def followup_suggestions() -> int:
    """Every 15 minutes (beat): draft follow-ups for stalled leads, unpaid orders and late deliveries."""
    created, expired = run_async(_followup_suggestions())
    if created or expired:
        log.info("followup_suggestions", created=created, expired=expired)
    return created


async def _website_clean_up() -> tuple[int, int]:
    async with platform_sessionmaker()() as session, session.begin():
        return await website_requests.clean_up(session)


@celery_app.task(name="website.clean_up")
def website_clean_up() -> int:
    """Daily (beat): delete old contact messages and empty closed deletion requests (DATABASE.md §16)."""
    deleted, emptied = run_async(_website_clean_up())
    log.info("website_requests_cleaned", contact_deleted=deleted, deletion_emptied=emptied)
    return deleted + emptied
