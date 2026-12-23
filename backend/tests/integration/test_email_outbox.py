"""The email outbox: queued first, sent by a worker, retried, and visible when it gives up."""

import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine

from app.core.database import runtime_sessionmaker
from app.services.mail import outbox, transport
from tests.integration.conftest import Mailbox
from tests.integration.helpers import ClientFactory

pytestmark = pytest.mark.integration


async def _queue(address: str, **extra: object) -> object:
    async with runtime_sessionmaker()() as session, session.begin():
        return await outbox.queue(
            session,
            kind="password_reset",
            to_email=address,
            to_name="Sita Rai",
            params={"name": "Sita", "link": "https://app.test/reset?token=SECRET123", **extra},
        )


async def _row(platform_db: AsyncEngine, email_id: object) -> tuple[str, int, bytes | None]:
    async with platform_db.connect() as conn:
        row = (
            await conn.execute(
                text("SELECT status, attempts, payload_enc FROM email_outbox WHERE id = :id"), {"id": email_id}
            )
        ).one()
    return row[0], row[1], row[2]


async def test_email_is_sealed_while_queued_and_wiped_once_sent(
    platform_db: AsyncEngine, mailbox: Mailbox, make_client: ClientFactory
) -> None:
    email_id = await _queue("sita@example.com")
    status, _, payload = await _row(platform_db, email_id)
    assert status == "queued" and payload is not None
    assert b"SECRET123" not in payload  # the link is encrypted at rest

    assert await outbox.deliver(email_id) == "sent"  # type: ignore[arg-type]
    status, _, payload = await _row(platform_db, email_id)
    assert (status, payload) == ("sent", None)  # nothing sensitive is kept

    [message] = mailbox.to("sita@example.com", "password_reset")
    body = message.get_body(preferencelist=("plain",))
    assert body is not None and "token=SECRET123" in body.get_content()
    assert "Reset your password" in body.get_content() and "पासवर्ड रिसेट गर्नुहोस्" in body.get_content()
    assert message.get_body(preferencelist=("html",)) is not None
    assert await outbox.deliver(email_id) == "sent"  # type: ignore[arg-type]
    assert len(mailbox.to("sita@example.com")) == 1  # a second call doesn't send it twice


async def test_failures_back_off_then_give_up_and_can_be_sent_again(platform_db: AsyncEngine, mailbox: Mailbox) -> None:
    email_id = await _queue("retry@example.com")
    for attempt in range(1, outbox.MAX_ATTEMPTS):
        mailbox.fail_next.append(ConnectionError("mail server down"))
        assert await outbox.deliver(email_id) == "failed"  # type: ignore[arg-type]
        assert (await _row(platform_db, email_id))[:2] == ("failed", attempt)
        async with platform_db.begin() as conn:  # wait out the back-off
            await conn.execute(text("UPDATE email_outbox SET next_attempt_at = now() WHERE id = :id"), {"id": email_id})
        assert email_id in await outbox.due()
    mailbox.fail_next.append(ConnectionError("mail server down"))
    assert await outbox.deliver(email_id) == "dead"  # type: ignore[arg-type]
    assert email_id not in await outbox.due()
    assert mailbox.to("retry@example.com") == []

    async with runtime_sessionmaker()() as session, session.begin():
        assert await outbox.send_again(session, email_id) is True  # type: ignore[arg-type]
    assert await outbox.deliver(email_id) == "sent"  # type: ignore[arg-type]
    assert len(mailbox.to("retry@example.com")) == 1


async def test_nothing_is_sent_when_email_is_not_set_up(platform_db: AsyncEngine) -> None:
    email_id = await _queue("nosmtp@example.com")
    transport.set_transport(transport.SmtpTransport())  # the real one; the test server has no SMTP host
    import os

    from app.core.config import get_settings

    os.environ["SMTP_HOST"] = ""
    get_settings.cache_clear()
    try:
        assert await outbox.deliver(email_id) == "failed"  # type: ignore[arg-type]
    finally:
        os.environ["SMTP_HOST"] = "smtp.test.invalid"
        get_settings.cache_clear()
    async with platform_db.connect() as conn:
        error = (
            await conn.execute(text("SELECT last_error FROM email_outbox WHERE id = :id"), {"id": email_id})
        ).scalar_one()
    assert "not set up" in error


async def test_the_same_email_is_not_queued_twice(platform_db: AsyncEngine) -> None:
    async with runtime_sessionmaker()() as session, session.begin():
        first = await outbox.queue(
            session, kind="mfa_enabled", to_email="once@example.com", params={"name": "A"}, dedupe_key="once-test-1"
        )
        second = await outbox.queue(
            session, kind="mfa_enabled", to_email="once@example.com", params={"name": "A"}, dedupe_key="once-test-1"
        )
    assert first is not None and second is None
