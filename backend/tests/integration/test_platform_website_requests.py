"""Our team handles the website's requests: who may, what the lists show, the alert email and the clean-up."""

import uuid
from collections.abc import AsyncIterator
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
import pytest
import pytest_asyncio
from sqlalchemy import insert, select, text
from sqlalchemy.ext.asyncio import AsyncEngine

from app.core.database import platform_sessionmaker
from app.core.ids import new_id
from app.models import ContactRequest, DeletionRequest
from app.services import website_requests
from tests.integration.conftest import Mailbox
from tests.integration.helpers import ClientFactory, _admin_client
from tests.integration.test_public_forms import CONTACT, DELETION, STATUS, _contact, _deletion, _send, _visitor
from tests.integration.test_website_requests import _contact as _contact_row
from tests.integration.test_website_requests import _deletion as _deletion_row

pytestmark = pytest.mark.integration

BASE = "/api/v1/platform"


async def _add(platform_db: AsyncEngine, model: type[ContactRequest | DeletionRequest], row: dict[str, Any]) -> str:
    async with platform_db.begin() as conn:
        await conn.execute(insert(model).values(row))
    return str(row["id"])


async def _audit(platform_db: AsyncEngine, request_id: str) -> list[Any]:
    async with platform_db.connect() as conn:
        found = await conn.execute(
            text('SELECT action, "before", "after" FROM audit_logs WHERE resource_id = :id ORDER BY created_at, id'),
            {"id": uuid.UUID(request_id)},
        )
        return list(found.all())


@pytest_asyncio.fixture
async def support(make_client: ClientFactory, platform_db: AsyncEngine) -> AsyncIterator[httpx.AsyncClient]:
    """A colleague with the smallest platform role."""
    client = await _admin_client(make_client, platform_db)
    me = (await client.get(f"{BASE}/auth/me")).json()
    async with platform_db.begin() as conn:
        await conn.execute(
            text("UPDATE platform_users SET role = 'PLATFORM_SUPPORT' WHERE id = :id"), {"id": uuid.UUID(me["user_id"])}
        )
    yield client


async def test_contact_request_from_new_to_handled_and_back(
    support: httpx.AsyncClient, platform_db: AsyncEngine
) -> None:
    waiting = (await support.get(f"{BASE}/website-requests/waiting")).json()["contact"]
    row = _contact_row(name="Private Name", message="Private message", shop_name="Sita Shoes")
    request_id = await _add(platform_db, ContactRequest, row)
    assert (await support.get(f"{BASE}/website-requests/waiting")).json()["contact"] == waiting + 1

    listed = (await support.get(f"{BASE}/contact-requests")).json()
    item = next(i for i in listed["items"] if i["id"] == request_id)
    assert set(item) == {"id", "name", "shop_name", "status", "created_at"}  # no phone or message in a list
    assert await _audit(platform_db, request_id) == []

    opened = (await support.get(f"{BASE}/contact-requests/{request_id}")).json()
    assert (opened["phone"], opened["message"], opened["handled_by_name"]) == (row["phone"], "Private message", None)

    change = {"status": "handled", "staff_note": "Private note: wants a demo"}
    handled = await support.patch(f"{BASE}/contact-requests/{request_id}", json=change)
    assert handled.status_code == 200, handled.text
    assert handled.json()["handled_at"] and handled.json()["handled_by_name"]
    assert handled.json()["staff_note"] == change["staff_note"]
    listed = (await support.get(f"{BASE}/contact-requests")).json()
    assert request_id not in [i["id"] for i in listed["items"]]

    reopened = (await support.patch(f"{BASE}/contact-requests/{request_id}", json={"status": "new"})).json()
    assert (reopened["handled_at"], reopened["handled_by_name"], reopened["staff_note"]) == (None, None, None)

    logged = await _audit(platform_db, request_id)
    assert [tuple(entry) for entry in logged] == [
        ("CONTACT_REQUEST_OPENED", None, None),
        ("CONTACT_REQUEST_UPDATED", {"status": "new"}, {"status": "handled"}),
        ("CONTACT_REQUEST_UPDATED", {"status": "handled"}, {"status": "new"}),
    ]


async def test_deletion_request_until_it_is_closed(
    support: httpx.AsyncClient, make_client: ClientFactory, platform_db: AsyncEngine
) -> None:
    row = _deletion_row(shop_name="Rajan Shoes", code=website_requests.new_code())
    request_id, path = await _add(platform_db, DeletionRequest, row), f"{BASE}/deletion-requests"
    listed = (await support.get(path)).json()["items"]
    item = next(i for i in listed if i["id"] == request_id)
    assert set(item) == {"id", "code", "source", "who", "shop_name", "status", "created_at"}
    assert (await support.get(f"{path}/{request_id}")).json()["contact"] == row["contact"]

    working = await support.patch(f"{path}/{request_id}", json={"status": "working"})
    assert (working.json()["status"], working.json()["closed_at"]) == ("working", None)
    no_reason = await support.patch(f"{path}/{request_id}", json={"status": "refused"})
    assert (no_reason.status_code, no_reason.json()["code"]) == (422, "reason_needed")
    refused = await support.patch(
        f"{path}/{request_id}", json={"status": "refused", "staff_note": "The shop must keep the bills"}
    )
    assert refused.json()["closed_at"]

    seen = await (await _visitor(make_client)).post(STATUS, json={"code": row["code"]})
    assert seen.json() == {"status": "refused"}  # and never the note
    assert request_id not in [i["id"] for i in (await support.get(path)).json()["items"]]
    assert request_id in [i["id"] for i in (await support.get(path, params={"status": "closed"})).json()["items"]]
    assert "bills" not in str(await _audit(platform_db, request_id))


async def test_a_finished_request_cannot_be_changed(support: httpx.AsyncClient, platform_db: AsyncEngine) -> None:
    now = datetime.now(UTC)
    meta = {"id": new_id(), "code": uuid.uuid4().hex.upper(), "source": "meta", "status": "done", "closed_at": now}
    empty = _deletion_row(identifier=None, contact=None, status="done", closed_at=now, details_cleared_at=now)
    for row in (meta, empty):
        request_id = await _add(platform_db, DeletionRequest, row)
        response = await support.patch(f"{BASE}/deletion-requests/{request_id}", json={"status": "working"})
        assert response.status_code == 409


@pytest.mark.parametrize("kind", ["contact-requests", "deletion-requests"])
async def test_only_our_team_gets_in(make_client: ClientFactory, support: httpx.AsyncClient, kind: str) -> None:
    visitor, unknown = await make_client(), f"{BASE}/{kind}/{uuid.uuid4()}"
    for path in (f"{BASE}/{kind}", unknown, f"{BASE}/website-requests/waiting"):
        assert (await visitor.get(path)).status_code == 401
    assert (await visitor.patch(unknown, json={"status": "done"})).status_code == 401
    assert (await support.get(unknown)).status_code == 404
    assert (await support.patch(unknown, json={"status": "lost"})).status_code == 422


async def test_alert_email_says_nothing_about_the_person(
    make_client: ClientFactory, platform_db: AsyncEngine, mailbox: Mailbox
) -> None:
    team = f"team-{uuid.uuid4().hex[:8]}@example.com"

    async def support_email(address: str | None) -> None:
        async with platform_db.begin() as conn:
            await conn.execute(
                text(
                    "INSERT INTO platform_settings (id, support_email) VALUES (1, :a) "
                    "ON CONFLICT (id) DO UPDATE SET support_email = :a"
                ),
                {"a": address},
            )

    await support_email(team)
    visitor, key = await _visitor(make_client), uuid.uuid4().hex
    contact, deletion = (
        _contact(name="Private Name", message="Private message"),
        _deletion(identifier="Private profile"),
    )
    for _ in range(2):  # a second press sends no second email
        assert (await _send(visitor, CONTACT, contact, key)).status_code == 204
    code = (await _send(visitor, DELETION, deletion)).json()["code"]
    await mailbox.flush()

    sent = mailbox.to(team, "website_request")
    assert len(sent) == 2
    for message in sent:
        words = "".join(p.get_content() for p in message.walk() if p.get_content_maintype() == "text")
        assert "/admin/requests?tab=" in words
        for private in ("Private", contact["phone"], deletion["contact"], code):
            assert private not in words

    await support_email(None)  # nobody to tell: the request is saved all the same
    assert (await _send(visitor, CONTACT, _contact())).status_code == 204
    await mailbox.flush()
    assert len(mailbox.to(team)) == 2


async def test_daily_clean_up(platform_db: AsyncEngine) -> None:
    now = datetime.now(UTC)
    old = await _add(platform_db, ContactRequest, _contact_row(created_at=now - timedelta(days=367)))
    recent = await _add(platform_db, ContactRequest, _contact_row(created_at=now - timedelta(days=360)))
    closed = {"status": "refused", "staff_note": "Bills stay", "shop_name": "Rajan Shoes"}
    due = _deletion_row(**closed, closed_at=now - timedelta(days=91))
    later = _deletion_row(**closed, closed_at=now - timedelta(days=89))
    still_open = _deletion_row(created_at=now - timedelta(days=400))
    for row in (due, later, still_open):
        await _add(platform_db, DeletionRequest, row)

    async with platform_sessionmaker()() as session, session.begin():
        deleted, emptied = await website_requests.clean_up(session)
    assert deleted >= 1 and emptied >= 1
    async with platform_sessionmaker()() as session, session.begin():
        assert await website_requests.clean_up(session) == (0, 0)  # nothing left to do

    async with platform_db.connect() as conn:
        kept = (
            (await conn.execute(select(ContactRequest.id).where(ContactRequest.id.in_([old, recent])))).scalars().all()
        )
        rows = {r.id: r for r in (await conn.execute(select(DeletionRequest.__table__))).all()}
    assert [str(k) for k in kept] == [recent]
    done = rows[due["id"]]
    assert (done.identifier, done.contact, done.shop_name, done.staff_note) == (None, None, None, None)
    assert (done.code, done.status) == (due["code"], "refused") and done.details_cleared_at
    assert rows[later["id"]].contact and rows[still_open["id"]].contact
