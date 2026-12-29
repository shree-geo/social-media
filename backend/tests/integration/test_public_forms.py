"""The public website's forms: saved once, limited, private, and closed to programs."""

import asyncio
import re
import secrets
import uuid
from typing import Any

import httpx
import pytest
from sqlalchemy import insert, select, text
from sqlalchemy.ext.asyncio import AsyncEngine

from app.core.ids import new_id
from app.models import ContactRequest, DeletionRequest
from tests.integration.helpers import ClientFactory

pytestmark = pytest.mark.integration

CONTACT = "/api/v1/public/contact-requests"
DELETION = "/api/v1/public/deletion-requests"
STATUS = "/api/v1/public/deletion-requests/status"


def _phone() -> str:
    return f"+97798{secrets.randbelow(10**8):08d}"  # a new person each time, so tests do not share a limit


def _contact(**changes: Any) -> dict[str, Any]:
    return {"name": " Sita ", "phone": _phone(), "message": "दाम कति हो?", "locale": "ne"} | changes


def _deletion(**changes: Any) -> dict[str, Any]:
    return {"identifier": "sita.shoes", "contact": _phone(), "locale": "en"} | changes


async def _visitor(make_client: ClientFactory) -> httpx.AsyncClient:
    """A browser that never logged in, from its own address."""
    client = await make_client()
    client.headers["X-Real-IP"] = f"2001:db8:{secrets.randbelow(2**16):x}:{secrets.randbelow(2**16):x}::1"
    return client


async def _send(client: httpx.AsyncClient, path: str, body: dict[str, Any], key: str | None = None) -> httpx.Response:
    return await client.post(path, json=body, headers={"Idempotency-Key": key or uuid.uuid4().hex})


async def test_contact_request_is_saved_once(make_client: ClientFactory, platform_db: AsyncEngine) -> None:
    visitor, key = await _visitor(make_client), uuid.uuid4().hex
    body = _contact(shop_name="  ", email="sita@example.com", channels=["WhatsApp", "Instagram"])
    for _ in range(7):  # more than the limit: pressing again is not a new request
        response = await _send(visitor, CONTACT, body, key)
        assert response.status_code == 204, response.text
    async with platform_db.connect() as conn:
        row = (await conn.execute(select(ContactRequest.__table__).filter_by(request_key=key))).one()
    assert (row.name, row.phone, row.shop_name, row.email) == ("Sita", body["phone"], None, "sita@example.com")
    assert (row.message, row.channels, row.locale, row.status) == (
        "दाम कति हो?",
        ["WhatsApp", "Instagram"],
        "ne",
        "new",
    )
    # The same key with other words is a mistake, not a second press.
    assert (await _send(visitor, CONTACT, body | {"message": "Other"}, key)).status_code == 422


async def test_two_presses_at_the_same_moment_give_one_code(make_client: ClientFactory) -> None:
    visitor, key, body = await _visitor(make_client), uuid.uuid4().hex, _deletion()
    answers = await asyncio.gather(*(_send(visitor, DELETION, body, key) for _ in range(3)))
    assert [a.status_code for a in answers] == [201] * 3
    assert len({a.json()["code"] for a in answers}) == 1


async def test_deletion_request_gives_a_code_that_answers_only_the_status(
    make_client: ClientFactory, platform_db: AsyncEngine
) -> None:
    visitor, key = await _visitor(make_client), uuid.uuid4().hex
    body = _deletion(who="customer", shop_name="Rajan Shoes", contact=f"Sita{secrets.token_hex(4)}@example.com")
    first, again = await _send(visitor, DELETION, body, key), await _send(visitor, DELETION, body, key)
    assert first.status_code == again.status_code == 201, first.text
    code = first.json()["code"]
    assert again.json() == {"code": code}
    assert re.fullmatch(r"MLT(-[2-9A-HJKMNP-Z]{4}){3}", code)
    async with platform_db.connect() as conn:
        row = (await conn.execute(select(DeletionRequest.__table__).filter_by(code=code))).one()
    assert (row.source, row.who, row.identifier, row.shop_name) == ("form", "customer", "sita.shoes", "Rajan Shoes")

    for typed in (
        code,
        code.lower(),
        code.replace("-", " "),
        f" {code.replace('-', '')} ",
        code.replace("-", "\u2013"),
    ):
        found = await visitor.post(STATUS, json={"code": typed})
        assert (found.status_code, found.json()) == (200, {"status": "received"}), typed
    assert (await visitor.post(STATUS, json={"code": "MLT-2222-2222-2222"})).json() == {"status": "unknown"}


async def test_code_from_meta_still_answers(make_client: ClientFactory, platform_db: AsyncEngine) -> None:
    code = uuid.uuid4().hex[:16]
    async with platform_db.begin() as conn:
        await conn.execute(
            insert(DeletionRequest).values(
                id=new_id(), code=code.upper(), source="meta", status="done", closed_at=text("now()")
            )
        )
    visitor = await _visitor(make_client)
    assert (await visitor.post(STATUS, json={"code": code})).json() == {"status": "done"}


@pytest.mark.parametrize(
    ("path", "body"),
    [
        (CONTACT, _contact(name="  ")),
        (CONTACT, _contact(phone="12345")),
        (CONTACT, _contact(email="sita@")),
        (CONTACT, _contact(message="x" * 2001)),
        (CONTACT, _contact(message="a\x00b")),
        (CONTACT, _contact(channels=["Viber"])),
        (CONTACT, _contact(locale="hi")),
        (CONTACT, _contact(status="handled")),
        (DELETION, _deletion(contact="sita.shoes")),
        (DELETION, _deletion(identifier="")),
        (DELETION, _deletion(who="friend")),
        (DELETION, _deletion(code="MLT-2222-2222-2222")),
    ],
)
async def test_wrong_input_is_refused(make_client: ClientFactory, path: str, body: dict[str, Any]) -> None:
    response = await _send(await _visitor(make_client), path, body)
    assert response.status_code == 422, response.text


async def test_a_key_is_needed(make_client: ClientFactory) -> None:
    visitor = await _visitor(make_client)
    assert (await visitor.post(CONTACT, json=_contact())).status_code == 400
    assert (await visitor.post(DELETION, json=_deletion())).status_code == 400


@pytest.mark.parametrize(("path", "body"), [(CONTACT, _contact()), (DELETION, _deletion())])
async def test_the_trap_field_saves_nothing(
    make_client: ClientFactory, platform_db: AsyncEngine, path: str, body: dict[str, Any]
) -> None:
    key = uuid.uuid4().hex
    response = await _send(await _visitor(make_client), path, body | {"website": "http://spam.example"}, key)
    assert (response.status_code, response.json()["code"]) == (400, "not_accepted")
    async with platform_db.connect() as conn:
        for model in (ContactRequest, DeletionRequest):
            assert (await conn.execute(select(model.id).filter_by(request_key=key))).first() is None


async def test_one_address_can_send_five_an_hour(make_client: ClientFactory) -> None:
    visitor = await _visitor(make_client)
    sent = [(await _send(visitor, CONTACT, _contact())).status_code for _ in range(4)]
    sent.append((await _send(visitor, DELETION, _deletion())).status_code)  # both forms share the limit
    assert sent == [204, 204, 204, 204, 201]

    # An invented X-Forwarded-For, or another address of the same home, does not help.
    visitor.headers["X-Forwarded-For"] = "203.0.113.9"
    visitor.headers["X-Real-IP"] = visitor.headers["X-Real-IP"].replace("::1", "::2")
    refused = await _send(visitor, CONTACT, _contact())
    assert (refused.status_code, refused.json()["code"]) == (429, "rate_limited")
    assert (await _send(await _visitor(make_client), CONTACT, _contact())).status_code == 204


async def test_one_phone_can_be_used_three_times_an_hour(make_client: ClientFactory) -> None:
    phone = _phone()
    sent = [(await _send(await _visitor(make_client), CONTACT, _contact(phone=phone))).status_code for _ in range(4)]
    assert sent == [204, 204, 204, 429]


async def test_codes_cannot_be_guessed_in_bulk(make_client: ClientFactory) -> None:
    visitor = await _visitor(make_client)
    answers = [(await visitor.post(STATUS, json={"code": f"MLT-{n}"})).status_code for n in range(21)]
    assert answers == [200] * 20 + [429]


async def test_the_form_works_while_redis_is_down(make_client: ClientFactory, monkeypatch: pytest.MonkeyPatch) -> None:
    from app.core.config import get_settings

    visitor = await _visitor(make_client)
    monkeypatch.setattr(get_settings(), "redis_url", "redis://localhost:1/0")
    sent = [(await _send(visitor, CONTACT, _contact())).status_code for _ in range(6)]
    assert sent == [204] * 6


async def test_nothing_a_person_wrote_reaches_the_log(
    make_client: ClientFactory, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    from app.services import website_requests

    visitor = await _visitor(make_client)
    contact = _contact(name="Private Name", message="Private message")
    deletion = _deletion(identifier="private.profile")
    assert (await _send(visitor, CONTACT, contact)).status_code == 204
    code = (await _send(visitor, DELETION, deletion)).json()["code"]
    await visitor.post(STATUS, json={"code": code})
    await _send(visitor, CONTACT, contact | {"email": "private@"})

    # A database error carries the values it was saving. This code is already taken, so saving fails.
    monkeypatch.setattr(website_requests, "new_code", lambda: code)
    failed = await _send(visitor, DELETION, deletion)
    assert (failed.status_code, failed.json()["code"]) == (503, "try_again")

    logged = caplog.text
    assert "website_request_failed" in logged
    for secret in ("Private", "private", contact["phone"], deletion["contact"], code, visitor.headers["X-Real-IP"]):
        assert secret not in logged, secret
