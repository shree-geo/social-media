"""End-to-end API flow from ONBOARDING_AND_CHANNEL_SETUP.md §3 and §13 (acceptance 1-2, 12).

Platform admin creates a package and a tenant → Owner logs in with the temporary
password → must change it → can then use the app and add staff.
"""

from datetime import UTC, date, datetime, timedelta

import httpx
import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine

from app.core.ids import new_id
from app.core.security import hash_token
from tests.integration.helpers import (
    ClientFactory,
    _accept_invite,
    _admin_client,
    _create_tenant,
    _owner_session,
    _super_admin_plan,
    _token_of,
)

pytestmark = pytest.mark.integration


async def test_admin_creates_tenant_with_subscription_and_owner_login(
    make_client: ClientFactory, platform_db: AsyncEngine
) -> None:
    admin = await _admin_client(make_client, platform_db)
    plan_id = await _super_admin_plan(platform_db)
    created = await _create_tenant(admin, plan_id)

    sub = created["subscription"]
    assert isinstance(sub, dict)
    assert sub["status"] == "ACTIVE"
    assert sub["expiry_date"] == (date.today().replace(year=date.today().year + 1) - timedelta(days=1)).isoformat()
    assert str(created["receipt_number"]).startswith(f"SUB-{date.today().year}-")

    login = created["owner_login"]
    assert isinstance(login, dict)
    assert login["setup_link"].startswith("http") and "token=" in login["setup_link"]
    assert login["setup_link"] in login["share_message"]
    assert "पासवर्ड यहाँ राख्नुहोस्" in login["share_message"]
    assert login["email_sent"] is True
    assert "temporary_password" not in login

    # Only the link's hash is stored, and nobody knows the account's placeholder password.
    token = _token_of(login["setup_link"])
    async with platform_db.connect() as conn:
        stored = (
            await conn.execute(
                text("SELECT token_hash FROM auth_tokens WHERE token_hash = :h"), {"h": hash_token(token)}
            )
        ).scalar_one()
    assert stored != token and len(stored) == 64


async def test_new_owner_sets_their_own_password_through_the_link_and_it_works_once(
    make_client: ClientFactory, platform_db: AsyncEngine
) -> None:
    admin = await _admin_client(make_client, platform_db)
    created = await _create_tenant(admin, await _super_admin_plan(platform_db))
    login = created["owner_login"]
    assert isinstance(login, dict)
    token = _token_of(login["setup_link"])

    anon = await make_client()
    info = (await anon.post("/api/v1/auth/link-info", json={"token": token})).json()
    assert info["valid"] is True and info["email"] == created["owner_email"]

    weak = await anon.post("/api/v1/auth/set-password", json={"token": token, "new_password": "short"})
    assert weak.status_code == 422 and weak.json()["code"] == "password_rejected"  # a weak try doesn't burn the link

    owner = await make_client()
    response = await _accept_invite(owner, login, str(created["owner_email"]), "my own strong passphrase")
    assert response.json()["must_change_password"] is False

    me = (await owner.get("/api/v1/auth/me")).json()
    assert me["roles"] == ["OWNER"]
    assert "user.manage" in me["permissions"]
    assert me["subscription"]["status"] == "ACTIVE"
    assert (await owner.get("/api/v1/users")).status_code == 200

    again = await anon.post(
        "/api/v1/auth/set-password", json={"token": token, "new_password": "another good passphrase"}
    )
    assert again.status_code == 400 and again.json()["code"] == "link_invalid"
    assert (await anon.post("/api/v1/auth/link-info", json={"token": token})).json() == {
        "valid": False,
        "purpose": None,
        "email": None,
        "full_name": None,
    }


async def test_an_expired_or_made_up_link_is_refused(make_client: ClientFactory, platform_db: AsyncEngine) -> None:
    admin = await _admin_client(make_client, platform_db)
    created = await _create_tenant(admin, await _super_admin_plan(platform_db))
    token = _token_of(created["owner_login"]["setup_link"])  # type: ignore[index]
    async with platform_db.begin() as conn:
        await conn.execute(
            text("UPDATE auth_tokens SET expires_at = now() - interval '1 minute' WHERE token_hash = :h"),
            {"h": hash_token(token)},
        )
    anon = await make_client()
    for bad in (token, "x" * 43):
        refused = await anon.post(
            "/api/v1/auth/set-password", json={"token": bad, "new_password": "my own strong passphrase"}
        )
        assert refused.status_code == 400 and refused.json()["code"] == "link_invalid"


async def test_owner_adds_staff_with_a_setup_link_and_plan_limit(
    make_client: ClientFactory, platform_db: AsyncEngine
) -> None:
    admin = await _admin_client(make_client, platform_db)
    created = await _create_tenant(admin, await _super_admin_plan(platform_db, max_users=2))
    owner = await _owner_session(make_client, created)

    staff = await owner.post(
        "/api/v1/users",
        json={"full_name": "Sita", "email": f"sita-{new_id().hex[-12:]}@example.com", "role": "SALES"},
    )
    assert staff.status_code == 201, staff.text
    assert staff.json()["setup_link"]

    over_limit = await owner.post(
        "/api/v1/users",
        json={"full_name": "Hari", "email": f"hari-{new_id().hex[-12:]}@example.com", "role": "SALES"},
    )
    assert over_limit.status_code == 403
    assert over_limit.json()["code"] == "plan_limit_exceeded"

    # SALES staff cannot manage users.
    sales = await make_client()
    await _accept_invite(sales, staff.json(), staff.json()["email"], "sales person passphrase")
    me = (await sales.get("/api/v1/auth/me")).json()
    assert me["roles"] == ["SALES"]
    assert (await sales.get("/api/v1/users")).status_code == 403


async def test_users_list_is_isolated_between_tenants(make_client: ClientFactory, platform_db: AsyncEngine) -> None:
    admin = await _admin_client(make_client, platform_db)
    plan_id = await _super_admin_plan(platform_db)
    owner_a = await _owner_session(make_client, await _create_tenant(admin, plan_id))
    created_b = await _create_tenant(admin, plan_id)

    emails = {u["email"] for u in (await owner_a.get("/api/v1/users")).json()}
    assert created_b["owner_email"] not in emails
    assert len(emails) == 1


async def test_reset_login_invalidates_old_password_and_sessions(
    make_client: ClientFactory, platform_db: AsyncEngine
) -> None:
    admin = await _admin_client(make_client, platform_db)
    created = await _create_tenant(admin, await _super_admin_plan(platform_db))
    owner = await _owner_session(make_client, created)
    assert (await owner.get("/api/v1/users")).status_code == 200

    reset = await admin.post(f"/api/v1/platform/tenants/{created['tenant_id']}/owner/reset-login")
    assert reset.status_code == 200

    # Refresh of the old session fails; the old password fails; the new link lets them choose a new one.
    assert (await owner.post("/api/v1/auth/refresh")).status_code == 401
    fresh = await make_client()
    old = await fresh.post(
        "/api/v1/auth/login", json={"email": created["owner_email"], "password": "my own strong passphrase"}
    )
    assert old.status_code == 401
    new = await _accept_invite(fresh, reset.json(), str(created["owner_email"]), "a second strong passphrase")
    assert new.json()["must_change_password"] is False


async def _a_minute_passes(platform_db: AsyncEngine) -> None:
    async with platform_db.begin() as conn:
        await conn.execute(text("UPDATE refresh_tokens SET revoked_at = revoked_at - interval '61 seconds'"))


def _use_token(client: httpx.AsyncClient, token: str | None) -> None:
    client.cookies.delete("sc_rt", path="/api/v1/auth")
    client.cookies.set("sc_rt", token or "", domain="testserver.local", path="/api/v1/auth")


async def test_a_lost_renewal_answer_does_not_end_the_login(
    make_client: ClientFactory, platform_db: AsyncEngine
) -> None:
    admin = await _admin_client(make_client, platform_db)
    owner = await _owner_session(make_client, await _create_tenant(admin, await _super_admin_plan(platform_db)))
    before = owner.cookies.get("sc_rt", path="/api/v1/auth")
    assert (await owner.post("/api/v1/auth/refresh")).status_code == 200
    lost = owner.cookies.get("sc_rt", path="/api/v1/auth")

    # The answer never reached the browser, so it sends the old token again. That may happen more than once.
    for _ in range(2):
        _use_token(owner, before)
        assert (await owner.post("/api/v1/auth/refresh")).status_code == 200
        assert (await owner.get("/api/v1/auth/me")).status_code == 200
    assert (await owner.post("/api/v1/auth/refresh")).status_code == 200  # and the new login goes on as usual

    # The token nobody received stopped working: whoever uses it now ends the login.
    other = await make_client()
    _use_token(other, lost)
    assert (await other.post("/api/v1/auth/refresh")).status_code == 401
    assert (await owner.post("/api/v1/auth/refresh")).status_code == 401


async def test_an_old_token_is_refused_at_once_when_its_replacement_was_used(
    make_client: ClientFactory, platform_db: AsyncEngine
) -> None:
    admin = await _admin_client(make_client, platform_db)
    owner = await _owner_session(make_client, await _create_tenant(admin, await _super_admin_plan(platform_db)))
    stolen = owner.cookies.get("sc_rt", path="/api/v1/auth")
    for _ in range(2):
        assert (await owner.post("/api/v1/auth/refresh")).status_code == 200

    attacker = await make_client()
    _use_token(attacker, stolen)
    assert (await attacker.post("/api/v1/auth/refresh")).status_code == 401
    assert (await owner.post("/api/v1/auth/refresh")).status_code == 401


async def test_a_logged_out_session_cannot_be_renewed(make_client: ClientFactory, platform_db: AsyncEngine) -> None:
    admin = await _admin_client(make_client, platform_db)
    owner = await _owner_session(make_client, await _create_tenant(admin, await _super_admin_plan(platform_db)))
    before = owner.cookies.get("sc_rt", path="/api/v1/auth")
    assert (await owner.post("/api/v1/auth/refresh")).status_code == 200
    last = owner.cookies.get("sc_rt", path="/api/v1/auth")
    assert (await owner.post("/api/v1/auth/logout")).status_code == 204
    for token in (before, last):
        _use_token(owner, token)
        assert (await owner.post("/api/v1/auth/refresh")).status_code == 401


async def test_refresh_rotation_and_reuse_detection(make_client: ClientFactory, platform_db: AsyncEngine) -> None:
    admin = await _admin_client(make_client, platform_db)
    owner = await _owner_session(make_client, await _create_tenant(admin, await _super_admin_plan(platform_db)))

    stolen = owner.cookies.get("sc_rt", path="/api/v1/auth")
    assert (await owner.post("/api/v1/auth/refresh")).status_code == 200  # rotates
    await _a_minute_passes(platform_db)

    attacker = await make_client()
    attacker.cookies.set("sc_rt", stolen, domain="testserver.local", path="/api/v1/auth")
    replay = await attacker.post("/api/v1/auth/refresh")
    assert replay.status_code == 401

    # Reuse revoked the whole session: the legitimate client's new token is dead too.
    assert (await owner.post("/api/v1/auth/refresh")).status_code == 401


async def test_lockout_after_repeated_failures(make_client: ClientFactory, platform_db: AsyncEngine) -> None:
    admin = await _admin_client(make_client, platform_db)
    created = await _create_tenant(admin, await _super_admin_plan(platform_db))
    client = await make_client()
    codes = [
        (await client.post("/api/v1/auth/login", json={"email": created["owner_email"], "password": "wrong"})).json()[
            "code"
        ]
        for _ in range(5)
    ]
    assert codes[:4] == ["invalid_credentials"] * 4
    assert codes[4] == "account_locked"
    still_locked = await client.post(
        "/api/v1/auth/login", json={"email": created["owner_email"], "password": "my own strong passphrase"}
    )
    assert still_locked.json()["code"] == "account_locked"


async def test_expired_subscription_is_read_only_and_renewal_restores(
    make_client: ClientFactory, platform_db: AsyncEngine
) -> None:
    admin = await _admin_client(make_client, platform_db)
    # Started 2 years ago, 1-year cycle, 7-day grace → expired now.
    created = await _create_tenant(
        admin, await _super_admin_plan(platform_db), start=date.today() - timedelta(days=730), payment=False
    )
    owner = await _owner_session(make_client, created)

    me = (await owner.get("/api/v1/auth/me")).json()
    assert me["subscription"]["status"] == "EXPIRED"
    assert me["subscription"]["access"] == "read_only"
    assert (await owner.get("/api/v1/users")).status_code == 200  # reading still works
    blocked = await owner.post(
        "/api/v1/users", json={"full_name": "X", "email": f"x-{new_id().hex[-12:]}@example.com", "role": "VIEWER"}
    )
    assert blocked.json()["code"] == "subscription_read_only"

    sub = created["subscription"]
    assert isinstance(sub, dict)
    renewal = await admin.post(
        f"/api/v1/platform/subscriptions/{sub['id']}/payments",
        json={"amount": "24000", "payment_method": "bank_transfer", "paid_at": datetime.now(UTC).isoformat()},
    )
    assert renewal.status_code == 201, renewal.text
    assert renewal.json()["subscription"]["status"] == "ACTIVE"
    assert renewal.json()["subscription"]["start_date"] == sub["start_date"]
    assert (await owner.get("/api/v1/auth/me")).json()["subscription"]["status"] == "ACTIVE"


async def test_csrf_required_for_state_changes(make_client: ClientFactory) -> None:
    client = await make_client()
    del client.headers["X-CSRF-Token"]
    response = await client.post("/api/v1/auth/login", json={"email": "a@example.com", "password": "x"})
    assert response.status_code == 403
    assert response.json()["code"] == "csrf_failed"


async def test_tenant_session_cannot_use_platform_api(make_client: ClientFactory, platform_db: AsyncEngine) -> None:
    admin = await _admin_client(make_client, platform_db)
    owner = await _owner_session(make_client, await _create_tenant(admin, await _super_admin_plan(platform_db)))
    assert (await owner.get("/api/v1/platform/tenants")).status_code == 401


async def test_actions_are_audited(make_client: ClientFactory, platform_db: AsyncEngine) -> None:
    admin = await _admin_client(make_client, platform_db)
    created = await _create_tenant(admin, await _super_admin_plan(platform_db))
    await _owner_session(make_client, created)
    async with platform_db.connect() as conn:
        actions = set(
            (
                await conn.execute(
                    text("SELECT action FROM audit_logs WHERE tenant_id = :t"), {"t": created["tenant_id"]}
                )
            )
            .scalars()
            .all()
        )
    assert {
        "TENANT_CREATED",
        "USER_CREATED",
        "MEMBERSHIP_CREATED",
        "SUBSCRIPTION_PAYMENT_RECORDED",
        "LOGIN",
        "PASSWORD_CHANGED",
    } <= actions


async def test_suspend_blocks_tenant_and_reactivate_restores(
    make_client: ClientFactory, platform_db: AsyncEngine
) -> None:
    admin = await _admin_client(make_client, platform_db)
    created = await _create_tenant(admin, await _super_admin_plan(platform_db))
    owner = await _owner_session(make_client, created)
    sub = created["subscription"]
    assert isinstance(sub, dict)

    suspended = await admin.post(
        f"/api/v1/platform/subscriptions/{sub['id']}/status", json={"action": "suspend", "reason": "non-payment"}
    )
    assert suspended.json()["status"] == "SUSPENDED"
    blocked = await owner.get("/api/v1/users")
    assert blocked.status_code == 403 and blocked.json()["code"] == "subscription_blocked"
    # The Owner can still see why (me works) to show the "contact us" page.
    assert (await owner.get("/api/v1/auth/me")).json()["subscription"]["access"] == "blocked"

    again = await admin.post(f"/api/v1/platform/subscriptions/{sub['id']}/status", json={"action": "suspend"})
    assert again.status_code == 409

    reactivated = await admin.post(f"/api/v1/platform/subscriptions/{sub['id']}/status", json={"action": "reactivate"})
    assert reactivated.json()["status"] == "ACTIVE"
    assert (await owner.get("/api/v1/users")).status_code == 200


async def test_daily_job_persists_time_based_transitions(make_client: ClientFactory, platform_db: AsyncEngine) -> None:
    from app.core.database import platform_sessionmaker
    from app.services.onboarding import recompute_statuses

    admin = await _admin_client(make_client, platform_db)
    created = await _create_tenant(
        admin, await _super_admin_plan(platform_db), start=date.today() - timedelta(days=370), payment=False
    )
    sub = created["subscription"]
    assert isinstance(sub, dict)
    # Created already past expiry but inside grace; force the stored status back to ACTIVE.
    async with platform_db.begin() as conn:
        await conn.execute(text("UPDATE subscriptions SET status = 'ACTIVE' WHERE id = :s"), {"s": sub["id"]})

    async with platform_sessionmaker()() as session, session.begin():
        changed = await recompute_statuses(session, now=datetime.now(UTC) + timedelta(days=30))
    assert changed >= 1
    async with platform_db.connect() as conn:
        status = (await conn.execute(text("SELECT status FROM subscriptions WHERE id = :s"), {"s": sub["id"]})).scalar()
        events = (
            await conn.execute(
                text(
                    "SELECT count(*) FROM subscription_history WHERE subscription_id = :s AND event_type = 'status_changed'"
                ),
                {"s": sub["id"]},
            )
        ).scalar()
    assert status == "EXPIRED"
    assert events == 1


async def test_admin_extends_expired_subscription_without_payment(
    make_client: ClientFactory, platform_db: AsyncEngine
) -> None:
    admin = await _admin_client(make_client, platform_db)
    created = await _create_tenant(
        admin, await _super_admin_plan(platform_db), start=date.today() - timedelta(days=730), payment=False
    )
    owner = await _owner_session(make_client, created)
    sub = created["subscription"]
    assert isinstance(sub, dict)
    assert sub["status"] == "EXPIRED"

    new_expiry = (date.today() + timedelta(days=30)).isoformat()
    extended = await admin.patch(
        f"/api/v1/platform/subscriptions/{sub['id']}", json={"expiry_date": new_expiry, "reason": "Goodwill month"}
    )
    assert extended.status_code == 200, extended.text
    assert extended.json()["status"] == "ACTIVE"
    assert extended.json()["expiry_date"] == new_expiry
    assert (await owner.get("/api/v1/auth/me")).json()["subscription"]["status"] == "ACTIVE"

    before_start = await admin.patch(f"/api/v1/platform/subscriptions/{sub['id']}", json={"expiry_date": "2000-01-01"})
    assert before_start.status_code == 409

    detail = (await admin.get(f"/api/v1/platform/tenants/{created['tenant_id']}")).json()
    assert detail["subscription"]["effective_status"] == "ACTIVE"
    assert detail["subscription"]["days_remaining"] == 30
    assert detail["owner"]["email"] == created["owner_email"]
    dates_event = next(h for h in detail["history"] if h["event_type"] == "dates_changed")
    assert dates_event["from_status"] == "EXPIRED" and dates_event["reason"] == "Goodwill month"
    assert dates_event["to_expiry_date"] == new_expiry


async def test_admin_changes_package_and_schedule(make_client: ClientFactory, platform_db: AsyncEngine) -> None:
    admin = await _admin_client(make_client, platform_db)
    created = await _create_tenant(admin, await _super_admin_plan(platform_db))
    sub = created["subscription"]
    assert isinstance(sub, dict)

    other = await _super_admin_plan(platform_db)
    async with platform_db.begin() as conn:
        await conn.execute(
            text("INSERT INTO plan_prices (id, plan_id, billing_cycle, amount) VALUES (:id, :p, 'monthly', 2500)"),
            {"id": new_id(), "p": other},
        )

    missing_price = await admin.patch(
        f"/api/v1/platform/subscriptions/{sub['id']}", json={"plan_id": str(other), "billing_cycle": "quarterly"}
    )
    assert missing_price.status_code != 200

    changed = await admin.patch(
        f"/api/v1/platform/subscriptions/{sub['id']}",
        json={"plan_id": str(other), "billing_cycle": "monthly", "grace_period_days": 14},
    )
    assert changed.status_code == 200, changed.text
    body = changed.json()
    assert body["plan_id"] == str(other)
    assert body["billing_cycle"] == "monthly"
    assert body["price_amount"] == "2500.00"
    assert body["grace_period_days"] == 14
    assert body["expiry_date"] == sub["expiry_date"]  # the paid period is kept

    detail = (await admin.get(f"/api/v1/platform/tenants/{created['tenant_id']}")).json()
    assert any(h["event_type"] == "plan_changed" for h in detail["history"])
    assert len(detail["payments"]) == 1


async def test_admin_edits_business_details(make_client: ClientFactory, platform_db: AsyncEngine) -> None:
    admin = await _admin_client(make_client, platform_db)
    created = await _create_tenant(admin, await _super_admin_plan(platform_db))
    edited = await admin.patch(
        f"/api/v1/platform/tenants/{created['tenant_id']}",
        json={"business_name": "Renamed Traders", "phone": "+977 9800000000", "tax_number": None},
    )
    assert edited.status_code == 200, edited.text
    assert edited.json()["business_name"] == "Renamed Traders"
    assert edited.json()["phone"] == "+977 9800000000"
    assert edited.json()["tax_number"] is None
    assert (await admin.get(f"/api/v1/platform/tenants/{new_id()}")).status_code == 404
