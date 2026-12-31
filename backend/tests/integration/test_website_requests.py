"""The two tables behind the public website's forms: who may use them and what the database itself refuses."""

import os
import subprocess
import sys
import uuid
from datetime import UTC, datetime
from typing import Any

import pytest
from sqlalchemy import insert, select, text, update
from sqlalchemy.exc import IntegrityError, ProgrammingError
from sqlalchemy.ext.asyncio import AsyncEngine

from app.core.ids import new_id
from app.models import ContactRequest, DeletionRequest
from tests.integration.conftest import BACKEND_DIR, DatabaseUrls

pytestmark = pytest.mark.integration

NOW = datetime(2026, 12, 29, tzinfo=UTC)


def _contact(**changes: Any) -> dict[str, Any]:
    row = {
        "id": new_id(),
        "name": "Sita",
        "phone": "+9779812345678",
        "message": "How much is it?",
        "locale": "ne",
        "request_key": uuid.uuid4().hex,
    }
    return row | changes


def _deletion(**changes: Any) -> dict[str, Any]:
    row = {
        "id": new_id(),
        "code": f"MLT-{uuid.uuid4().hex.upper()}",
        "source": "form",
        "identifier": "sita.shoes",
        "contact": "+9779812345678",
        "locale": "en",
        "request_key": uuid.uuid4().hex,
    }
    return row | changes


CLEARED = {"identifier": None, "contact": None, "details_cleared_at": NOW}


async def test_new_requests_start_open(platform_db: AsyncEngine) -> None:
    contact, deletion = _contact(), _deletion()
    async with platform_db.begin() as conn:
        await conn.execute(insert(ContactRequest).values(contact))
        await conn.execute(insert(DeletionRequest).values(deletion))
        saved = (await conn.execute(select(ContactRequest.__table__).filter_by(id=contact["id"]))).one()
        asked = (await conn.execute(select(DeletionRequest.__table__).filter_by(id=deletion["id"]))).one()
    assert (saved.status, saved.channels, saved.handled_at) == ("new", [], None)
    assert (asked.status, asked.closed_at, asked.details_cleared_at) == ("received", None, None)


@pytest.mark.parametrize(
    ("changes", "rule"),
    [
        ({"status": "lost"}, "status"),
        ({"locale": "hi"}, "locale"),
        ({"channels": {"WhatsApp": True}}, "channels"),
        ({"status": "handled"}, "handled_at"),
        ({"handled_at": NOW}, "handled_at"),
        ({"message": "x" * 2001}, "lengths"),
    ],
)
async def test_contact_request_rules(platform_db: AsyncEngine, changes: dict[str, Any], rule: str) -> None:
    with pytest.raises(IntegrityError, match=f"contact_requests_{rule}_check"):
        async with platform_db.begin() as conn:
            await conn.execute(insert(ContactRequest).values(_contact(**changes)))


@pytest.mark.parametrize(
    ("changes", "rule"),
    [
        ({"status": "lost"}, "status"),
        ({"source": "email"}, "source"),
        ({"who": "friend"}, "who"),
        ({"code": "mlt-7k4f"}, "code"),
        ({"status": "done"}, "closed_at"),
        ({"closed_at": NOW}, "closed_at"),
        ({"contact": None}, "form_details"),
        ({"request_key": None}, "form_details"),
        ({"contact": "x" * 255}, "lengths"),
        # Details may be emptied only on a closed request, and then all of them.
        (CLEARED, "details_cleared_at"),
        ({**CLEARED, "status": "done", "closed_at": NOW, "staff_note": "Called Sita"}, "details_cleared_at"),
    ],
)
async def test_deletion_request_rules(platform_db: AsyncEngine, changes: dict[str, Any], rule: str) -> None:
    with pytest.raises(IntegrityError, match=f"deletion_requests_{rule}_check"):
        async with platform_db.begin() as conn:
            await conn.execute(insert(DeletionRequest).values(_deletion(**changes)))


async def test_a_closed_request_can_be_emptied(platform_db: AsyncEngine) -> None:
    row = _deletion(status="refused", closed_at=NOW)
    async with platform_db.begin() as conn:
        await conn.execute(insert(DeletionRequest).values(row))
        await conn.execute(update(DeletionRequest).filter_by(id=row["id"]).values(CLEARED))
        kept = (await conn.execute(select(DeletionRequest.__table__).filter_by(id=row["id"]))).one()
    assert (kept.code, kept.status, kept.identifier, kept.contact) == (row["code"], "refused", None, None)


async def test_the_same_key_or_code_is_saved_once(platform_db: AsyncEngine) -> None:
    contact, deletion = _contact(), _deletion()
    async with platform_db.begin() as conn:
        await conn.execute(insert(ContactRequest).values(contact))
        await conn.execute(insert(DeletionRequest).values(deletion))
    with pytest.raises(IntegrityError, match="contact_requests_request_key_key"):
        async with platform_db.begin() as conn:
            await conn.execute(insert(ContactRequest).values(_contact(request_key=contact["request_key"])))
    with pytest.raises(IntegrityError, match="deletion_requests_request_key_key"):
        async with platform_db.begin() as conn:
            await conn.execute(insert(DeletionRequest).values(_deletion(request_key=deletion["request_key"])))
    with pytest.raises(IntegrityError, match="deletion_requests_code_key"):
        async with platform_db.begin() as conn:
            await conn.execute(insert(DeletionRequest).values(_deletion(code=deletion["code"])))


@pytest.mark.parametrize("table", ["contact_requests", "deletion_requests"])
@pytest.mark.parametrize(
    "statement",
    ["SELECT 1 FROM {t}", "INSERT INTO {t} DEFAULT VALUES", "UPDATE {t} SET staff_note = 'x'", "DELETE FROM {t}"],
)
async def test_business_sessions_have_no_access(runtime_db: AsyncEngine, table: str, statement: str) -> None:
    async with runtime_db.connect() as conn:
        with pytest.raises(ProgrammingError, match="permission denied"):
            await conn.execute(text(statement.format(t=table)))


async def test_migration_keeps_codes_already_given_to_meta_users(
    platform_db: AsyncEngine, database_urls: DatabaseUrls
) -> None:
    def alembic(*command: str) -> None:
        subprocess.run(  # noqa: S603 (our own command)
            [sys.executable, "-m", "alembic", *command],
            cwd=BACKEND_DIR,
            env={**os.environ, "DATABASE_MIGRATION_URL": database_urls.owner.render_as_string(hide_password=False)},
            check=True,
        )

    code = uuid.uuid4().hex[:16]
    alembic("downgrade", "0016")
    try:
        async with platform_db.begin() as conn:
            await conn.execute(
                text(
                    "INSERT INTO audit_logs (id, actor_type, action, after, created_at) VALUES "
                    "(:id, 'system', 'META_DATA_DELETION', jsonb_build_object('confirmation_code', CAST(:code AS text)), :at)"
                ),
                {"id": new_id(), "code": code, "at": NOW},
            )
    finally:
        alembic("upgrade", "head")
    async with platform_db.connect() as conn:
        row = (await conn.execute(select(DeletionRequest.__table__).filter_by(code=code.upper()))).one()
    assert (row.source, row.status, row.created_at, row.closed_at) == ("meta", "done", NOW, NOW)
    assert (row.identifier, row.contact, row.request_key) == (None, None, None)
