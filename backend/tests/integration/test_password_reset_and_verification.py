"""Forgot password, set-your-password emails and confirming an email address."""

import httpx
import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine

from tests.integration.conftest import Mailbox
from tests.integration.helpers import ClientFactory, _accept_invite, _token_of
from tests.integration.test_staff_management import PASSPHRASE, _add_staff, _owner

pytestmark = pytest.mark.integration

GENERIC = "If that email has an account"


async def _forgot(client: httpx.AsyncClient, email: str, mailbox: Mailbox, *, realm: str = "auth") -> httpx.Response:
    response = await client.post(f"/api/v1/{realm}/forgot-password", json={"email": email})
    await mailbox.flush()
    return response


async def test_forgot_password_answers_the_same_for_everyone_and_only_emails_real_accounts(
    make_client: ClientFactory, platform_db: AsyncEngine, mailbox: Mailbox
) -> None:
    _, created, _ = await _owner(make_client, platform_db)
    anon = await make_client()
    real = await _forgot(anon, str(created["owner_email"]), mailbox)
    fake = await _forgot(anon, "nobody-here@example.com", mailbox)
    assert real.status_code == fake.status_code == 202
    assert real.json() == fake.json() and GENERIC in real.json()["detail"]
    assert len(mailbox.to(str(created["owner_email"]), "password_reset")) == 1
    assert mailbox.to("nobody-here@example.com") == []


async def test_reset_link_sets_a_new_password_once_and_ends_every_session(
    make_client: ClientFactory, platform_db: AsyncEngine, mailbox: Mailbox
) -> None:
    owner, created, _ = await _owner(make_client, platform_db)
    email = str(created["owner_email"])
    anon = await make_client()
    await _forgot(anon, email, mailbox)
    link = mailbox.link(email, "password_reset")
    assert "/reset-password?token=" in link

    weak = await anon.post("/api/v1/auth/reset-password", json={"token": _token_of(link), "new_password": "short"})
    assert weak.status_code == 422
    done = await anon.post(
        "/api/v1/auth/reset-password", json={"token": _token_of(link), "new_password": "a brand new passphrase"}
    )
    assert done.status_code == 204, done.text
    assert (await owner.get("/api/v1/auth/me")).status_code == 401  # the old session is gone

    again = await anon.post(
        "/api/v1/auth/reset-password", json={"token": _token_of(link), "new_password": "yet another passphrase"}
    )
    assert again.status_code == 400 and again.json()["code"] == "link_invalid"

    fresh = await make_client()
    assert (await fresh.post("/api/v1/auth/login", json={"email": email, "password": PASSPHRASE})).status_code == 401
    assert (
        await fresh.post("/api/v1/auth/login", json={"email": email, "password": "a brand new passphrase"})
    ).status_code == 200
    await mailbox.flush()
    assert len(mailbox.to(email, "password_changed")) == 1  # a notice that it happened


async def test_reset_link_also_clears_a_lockout_and_expires_after_an_hour(
    make_client: ClientFactory, platform_db: AsyncEngine, mailbox: Mailbox
) -> None:
    _, created, _ = await _owner(make_client, platform_db)
    email = str(created["owner_email"])
    client = await make_client()
    for _ in range(5):
        await client.post("/api/v1/auth/login", json={"email": email, "password": "wrong"})
    assert (await client.post("/api/v1/auth/login", json={"email": email, "password": PASSPHRASE})).status_code == 423

    await _forgot(client, email, mailbox)
    link = mailbox.link(email, "password_reset")
    async with platform_db.begin() as conn:
        await conn.execute(
            text(
                "UPDATE auth_tokens SET expires_at = now() - interval '1 second' WHERE purpose = 'password_reset' AND subject_id = (SELECT id FROM users WHERE email = :e)"
            ),
            {"e": email},
        )
    late = await client.post(
        "/api/v1/auth/reset-password", json={"token": _token_of(link), "new_password": "another passphrase"}
    )
    assert late.status_code == 400

    await _forgot(client, email, mailbox)
    fresh_link = mailbox.link(email, "password_reset")
    ok = await client.post(
        "/api/v1/auth/reset-password", json={"token": _token_of(fresh_link), "new_password": "another passphrase"}
    )
    assert ok.status_code == 204
    assert (
        await client.post("/api/v1/auth/login", json={"email": email, "password": "another passphrase"})
    ).status_code == 200


async def test_only_three_reset_emails_an_hour_and_a_new_link_cancels_the_old_one(
    make_client: ClientFactory, platform_db: AsyncEngine, mailbox: Mailbox
) -> None:
    _, created, _ = await _owner(make_client, platform_db)
    email = str(created["owner_email"])
    anon = await make_client()
    links: list[str] = []
    for _ in range(5):
        assert (await _forgot(anon, email, mailbox)).status_code == 202
        if len(mailbox.to(email, "password_reset")) > len(links):
            links.append(mailbox.link(email, "password_reset"))
    assert len(mailbox.to(email, "password_reset")) == 3  # the rest were quietly dropped
    old = await anon.post(
        "/api/v1/auth/reset-password", json={"token": _token_of(links[0]), "new_password": "another passphrase"}
    )
    assert old.status_code == 400  # only the newest link works
    assert (
        await anon.post(
            "/api/v1/auth/reset-password", json={"token": _token_of(links[-1]), "new_password": "another passphrase"}
        )
    ).status_code == 204


async def test_invite_email_marks_the_address_verified_but_a_copied_link_does_not(
    make_client: ClientFactory, platform_db: AsyncEngine, mailbox: Mailbox
) -> None:
    owner, _, _ = await _owner(make_client, platform_db)
    await mailbox.flush()
    assert (await owner.get("/api/v1/auth/me")).json()["email_verified"] is True  # they opened the emailed link

    # Staff added without sending an email: the link was handed over by WhatsApp, so the address is unproven.
    email = "rider-no-email@example.com"
    added = await owner.post(
        "/api/v1/users", json={"full_name": "Rider", "email": email, "role": "DELIVERY", "send_email": False}
    )
    assert added.status_code == 201 and added.json()["email_sent"] is False
    await mailbox.flush()
    assert mailbox.to(email) == []
    rider = await make_client()
    await _accept_invite(rider, added.json(), email, PASSPHRASE)
    assert (await rider.get("/api/v1/auth/me")).json()["email_verified"] is False

    await mailbox.flush()
    link = mailbox.link(email, "verify_email")  # sent right after they chose their password
    anon = await make_client()
    assert (await anon.post("/api/v1/auth/verify-email", json={"token": _token_of(link)})).status_code == 204
    assert (await rider.get("/api/v1/auth/me")).json()["email_verified"] is True
    assert (await anon.post("/api/v1/auth/verify-email", json={"token": _token_of(link)})).status_code == 400


async def test_resend_verification_is_limited_and_skipped_once_verified(
    make_client: ClientFactory, platform_db: AsyncEngine, mailbox: Mailbox
) -> None:
    owner, _, _ = await _owner(make_client, platform_db)
    assert (await owner.post("/api/v1/auth/resend-verification")).json() == {"sent": False}  # already verified

    email = "late-verify@example.com"
    added = await owner.post(
        "/api/v1/users", json={"full_name": "Late", "email": email, "role": "SALES", "send_email": False}
    )
    person = await make_client()
    await _accept_invite(person, added.json(), email, PASSPHRASE)  # one verify email was sent on setup
    for _ in range(2):
        assert (await person.post("/api/v1/auth/resend-verification")).status_code == 202
    blocked = await person.post("/api/v1/auth/resend-verification")
    assert blocked.status_code == 409 and blocked.json()["code"] == "too_many_requests"


async def test_resetting_a_login_emails_a_fresh_link_and_the_old_link_stops_working(
    make_client: ClientFactory, platform_db: AsyncEngine, mailbox: Mailbox
) -> None:
    owner, _, _ = await _owner(make_client, platform_db)
    user_id, email, staff = await _add_staff(owner, make_client)
    await mailbox.flush()
    reset = await owner.post(f"/api/v1/users/{user_id}/reset-login")
    assert reset.status_code == 200 and reset.json()["email_sent"] is True
    await mailbox.flush()
    emailed = mailbox.link(email, "setup_invite")
    assert emailed == reset.json()["setup_link"]
    assert (await staff.get("/api/v1/auth/me")).status_code == 401
