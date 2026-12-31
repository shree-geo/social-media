"""Background safety nets: webhook retries, giving up, and the daily subscription status job."""

import uuid
from datetime import UTC, date, datetime, timedelta

import pytest
from dateutil.relativedelta import relativedelta
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine

from app.core.database import platform_sessionmaker
from app.core.ids import new_id
from app.services import ingestion, onboarding
from tests.fakes import FakeAdapter, body
from tests.integration.conftest import Jobs
from tests.integration.helpers import ClientFactory, _admin_client, _create_tenant, _super_admin_plan
from tests.integration.test_inbox import _deliver

pytestmark = pytest.mark.integration


async def _broken_delivery(make_client: ClientFactory, platform_db: AsyncEngine, jobs: Jobs) -> uuid.UUID:
    """A delivery the adapter can't read (no timestamp), so processing fails every time."""
    marker = f"broken-{new_id().hex}"
    assert (await _deliver(await make_client(), body({"kind": "message", "marker": marker}))).status_code in (200, 202)
    async with platform_db.connect() as conn:
        found = await conn.execute(
            text("SELECT id FROM webhook_events WHERE payload::text LIKE :m"), {"m": f"%{marker}%"}
        )
    event_id: uuid.UUID = found.scalar_one()
    jobs.queued.clear()  # we drive it ourselves, step by step
    return event_id


async def _state(platform_db: AsyncEngine, event_id: uuid.UUID) -> tuple[str, int]:
    async with platform_db.connect() as conn:
        row = (
            await conn.execute(
                text("SELECT processing_status, retry_count FROM webhook_events WHERE id = :id"), {"id": event_id}
            )
        ).one()
    return row[0], row[1]


async def test_failed_delivery_waits_then_is_retried_then_given_up(
    make_client: ClientFactory, platform_db: AsyncEngine, fake_adapter: FakeAdapter, jobs: Jobs
) -> None:
    event_id = await _broken_delivery(make_client, platform_db, jobs)

    assert await ingestion.process(event_id) == "failed"
    assert await _state(platform_db, event_id) == ("failed", 1)
    assert event_id not in await ingestion.due_for_retry()  # backing off, not due yet

    async with platform_db.begin() as conn:
        await conn.execute(
            text("UPDATE webhook_events SET next_retry_at = now() - interval '1 second' WHERE id = :id"),
            {"id": event_id},
        )
    assert event_id in await ingestion.due_for_retry()

    for _ in range(ingestion.MAX_ATTEMPTS - 2):  # attempts 2 .. MAX-1 still fail softly
        assert await ingestion.process(event_id) == "failed"
    assert await ingestion.process(event_id) == "dead"  # the last allowed attempt gives up
    assert await _state(platform_db, event_id) == ("dead", ingestion.MAX_ATTEMPTS)

    assert event_id not in await ingestion.due_for_retry()
    assert await ingestion.process(event_id) == "dead"  # a dead delivery is never worked on again
    async with platform_db.connect() as conn:
        outcomes = (
            (
                await conn.execute(
                    text("SELECT outcome FROM webhook_event_attempts WHERE webhook_event_id = :id ORDER BY attempt_no"),
                    {"id": event_id},
                )
            )
            .scalars()
            .all()
        )
    assert outcomes == ["retry"] * (ingestion.MAX_ATTEMPTS - 1) + ["dead"]


async def test_sweeper_picks_up_forgotten_deliveries(
    make_client: ClientFactory, platform_db: AsyncEngine, fake_adapter: FakeAdapter, jobs: Jobs
) -> None:
    """A delivery nobody picked up (broker down), or one a dead worker left half done, is found again."""
    forgotten = await _broken_delivery(make_client, platform_db, jobs)
    half_done = await _broken_delivery(make_client, platform_db, jobs)
    fresh = await _broken_delivery(make_client, platform_db, jobs)
    async with platform_db.begin() as conn:
        await conn.execute(
            text("UPDATE webhook_events SET received_at = now() - interval '5 minutes' WHERE id = :id"),
            {"id": forgotten},
        )
        await conn.execute(
            text(
                "UPDATE webhook_events SET processing_status = 'processing', received_at = now() - interval '20 minutes' WHERE id = :id"
            ),
            {"id": half_done},
        )
    due = set(await ingestion.due_for_retry())
    assert {forgotten, half_done} <= due
    assert fresh not in due  # just arrived: its own job is still on the way


async def test_daily_job_moves_businesses_into_grace_then_expired(
    make_client: ClientFactory, platform_db: AsyncEngine
) -> None:
    admin = await _admin_client(make_client, platform_db)
    plan_id = await _super_admin_plan(platform_db)  # yearly

    def started(days_to_expiry: int) -> date:
        return date.today() - relativedelta(years=1) + timedelta(days=days_to_expiry + 1)

    running = await _create_tenant(admin, plan_id)
    late = await _create_tenant(admin, plan_id, start=started(-3))
    gone = await _create_tenant(admin, plan_id, start=started(-30))

    async def status_of(created: dict[str, object]) -> str:
        async with platform_db.connect() as conn:
            return str(
                (
                    await conn.execute(
                        text("SELECT status FROM subscriptions WHERE tenant_id = :t"), {"t": created["tenant_id"]}
                    )
                ).scalar_one()
            )

    async def run() -> int:
        async with platform_sessionmaker()() as session, session.begin():
            return await onboarding.recompute_statuses(session, datetime.now(UTC))

    async with platform_db.begin() as conn:  # as if the time passed while nobody was looking
        await conn.execute(
            text("UPDATE subscriptions SET status = 'ACTIVE' WHERE tenant_id = ANY(CAST(:t AS uuid[]))"),
            {"t": [str(c["tenant_id"]) for c in (running, late, gone)]},
        )
    assert [await status_of(late), await status_of(gone)] == ["ACTIVE", "ACTIVE"]
    await run()
    assert [await status_of(running), await status_of(late), await status_of(gone)] == ["ACTIVE", "GRACE", "EXPIRED"]
    async with platform_db.connect() as conn:
        logged = (
            await conn.execute(
                text(
                    "SELECT count(*) FROM audit_logs WHERE action = 'SUBSCRIPTION_STATUS_CHANGED' "
                    "AND tenant_id = ANY(:t)"
                ),
                {"t": [late["tenant_id"], gone["tenant_id"]]},
            )
        ).scalar_one()
    assert logged == 2

    await run()  # running it again changes nothing for these businesses
    assert [await status_of(running), await status_of(late), await status_of(gone)] == ["ACTIVE", "GRACE", "EXPIRED"]
