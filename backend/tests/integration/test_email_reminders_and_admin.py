"""Renewal reminders, and the admin view of the email outbox."""

from datetime import date, timedelta

import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine

from app.core.database import platform_sessionmaker
from app.services import reminders
from tests.integration.conftest import Mailbox
from tests.integration.helpers import ClientFactory, _admin_client, _create_tenant, _super_admin_plan

pytestmark = pytest.mark.integration


def test_which_reminder_is_due() -> None:
    assert reminders.due_kind("ACTIVE", 40) is None
    assert reminders.due_kind("ACTIVE", 15) == "d15"
    assert reminders.due_kind("ACTIVE", 12) == "d15"  # added late: the nearest one still ahead of us
    assert reminders.due_kind("ACTIVE", 7) == "d7"
    assert reminders.due_kind("ACTIVE", 4) == "d7"
    assert reminders.due_kind("TRIAL", 3) == "d3"
    assert reminders.due_kind("TRIAL", 1) == "d1"
    assert reminders.due_kind("ACTIVE", 0) == "d1"
    assert reminders.due_kind("GRACE", -2) == "grace"
    assert reminders.due_kind("EXPIRED", -30) == "expired"
    assert reminders.due_kind("SUSPENDED", 5) is None


async def _tenant_ending_in(
    make_client: ClientFactory, platform_db: AsyncEngine, days: int
) -> tuple[dict[str, object], object]:
    admin = await _admin_client(make_client, platform_db)
    created = await _create_tenant(admin, await _super_admin_plan(platform_db))
    async with platform_db.begin() as conn:
        await conn.execute(
            text("UPDATE subscriptions SET start_date = :s, expiry_date = :e, status = 'ACTIVE' WHERE tenant_id = :t"),
            {
                "s": date.today() - timedelta(days=300),
                "e": date.today() + timedelta(days=days),
                "t": created["tenant_id"],
            },
        )
    return created, admin


async def _run() -> list[object]:
    async with platform_sessionmaker()() as session, session.begin():
        return list(await reminders.send_due(session))


async def test_owner_gets_each_reminder_once_and_a_late_one_instead_of_old_ones(
    make_client: ClientFactory, platform_db: AsyncEngine, mailbox: Mailbox
) -> None:
    created, _ = await _tenant_ending_in(make_client, platform_db, 6)
    owner = str(created["owner_email"])
    await mailbox.flush()
    before = len(mailbox.to(owner, "renewal_reminder"))

    await _run()
    await mailbox.flush()
    sent = mailbox.to(owner, "renewal_reminder")
    assert len(sent) == before + 1  # 6 days left → the 7-day reminder, not 15
    body = sent[-1].get_body(preferencelist=("plain",))
    assert body is not None and "ends in 7 days" in body.get_content()

    await _run()  # the same day again, or a second worker
    await mailbox.flush()
    assert len(mailbox.to(owner, "renewal_reminder")) == before + 1

    async with platform_db.begin() as conn:  # two days later: 4 days left is still the 7-day reminder window
        await conn.execute(
            text("UPDATE subscriptions SET expiry_date = :e WHERE tenant_id = :t"),
            {"e": date.today() + timedelta(days=2), "t": created["tenant_id"]},
        )
    await _run()
    await mailbox.flush()
    assert len(mailbox.to(owner, "renewal_reminder")) == before + 2  # now the 3-day reminder


async def test_grace_and_expired_notices_go_out_once_to_the_owner(
    make_client: ClientFactory, platform_db: AsyncEngine, mailbox: Mailbox
) -> None:
    created, _ = await _tenant_ending_in(make_client, platform_db, -2)  # ended 2 days ago, 7 days of grace
    owner = str(created["owner_email"])
    async with platform_db.begin() as conn:
        await conn.execute(
            text("UPDATE subscriptions SET status = 'GRACE' WHERE tenant_id = :t"), {"t": created["tenant_id"]}
        )
    await _run()
    await _run()
    await mailbox.flush()
    graces = [m for m in mailbox.to(owner, "renewal_reminder")]
    assert len(graces) == 1
    assert "renew" in graces[0].get_body(preferencelist=("plain",)).get_content().lower()  # type: ignore[union-attr]

    async with platform_db.begin() as conn:
        await conn.execute(
            text("UPDATE subscriptions SET status = 'EXPIRED' WHERE tenant_id = :t"), {"t": created["tenant_id"]}
        )
    await _run()
    await mailbox.flush()
    assert len(mailbox.to(owner, "renewal_reminder")) == 2


async def test_a_cancelled_or_suspended_business_gets_no_reminders(
    make_client: ClientFactory, platform_db: AsyncEngine, mailbox: Mailbox
) -> None:
    created, _ = await _tenant_ending_in(make_client, platform_db, 1)
    async with platform_db.begin() as conn:
        await conn.execute(
            text("UPDATE subscriptions SET status = 'SUSPENDED' WHERE tenant_id = :t"), {"t": created["tenant_id"]}
        )
    await _run()
    await mailbox.flush()
    assert mailbox.to(str(created["owner_email"]), "renewal_reminder") == []


async def test_admin_sees_problem_emails_and_can_send_them_again(
    make_client: ClientFactory, platform_db: AsyncEngine, mailbox: Mailbox
) -> None:
    admin = await _admin_client(make_client, platform_db)
    created = await _create_tenant(admin, await _super_admin_plan(platform_db))
    owner = str(created["owner_email"])
    for _ in range(6):  # the invite email can't be delivered
        mailbox.fail_next.append(ConnectionError("smtp down"))
    async with platform_db.begin() as conn:
        await conn.execute(
            text("UPDATE email_outbox SET status = 'queued', next_attempt_at = NULL WHERE to_email = :e"), {"e": owner}
        )
    for _ in range(6):
        await mailbox.flush()
        async with platform_db.begin() as conn:
            await conn.execute(
                text("UPDATE email_outbox SET next_attempt_at = now() WHERE to_email = :e AND status = 'failed'"),
                {"e": owner},
            )

    problems = (await admin.get("/api/v1/platform/emails")).json()
    mine = [e for e in problems["items"] if e["to_email"] == owner]
    assert len(mine) == 1 and mine[0]["status"] == "dead" and "smtp down" in mine[0]["last_error"]
    assert mine[0]["business_name"] == "Sharma Furniture" and problems["configured"] is True
    assert problems["problem_total"] >= 1

    retry = await admin.post(f"/api/v1/platform/emails/{mine[0]['id']}/retry")
    assert retry.status_code == 202
    await mailbox.flush()
    assert len(mailbox.to(owner, "setup_invite")) == 1
    again = await admin.post(f"/api/v1/platform/emails/{mine[0]['id']}/retry")
    assert again.status_code == 409  # already sent

    sent = (await admin.get("/api/v1/platform/emails?status=sent")).json()
    assert any(e["to_email"] == owner for e in sent["items"])
    assert (await admin.get("/api/v1/platform/emails?status=bogus")).status_code == 422
