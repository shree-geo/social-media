"""Who can reach what: login required everywhere, two separate realms, roles, and CSRF."""

import re

import pytest
from sqlalchemy.ext.asyncio import AsyncEngine

from tests.integration.helpers import ClientFactory, _admin_client
from tests.integration.test_staff_management import _add_staff, _owner

pytestmark = pytest.mark.integration

ZERO = "00000000-0000-0000-0000-000000000000"

# Routes that are open on purpose: the public website, the login steps, and provider callbacks
# (those prove themselves with a signature instead of a cookie), and the emailed-link steps
# (forgot, set and reset password, confirm email), which prove themselves with the one-time link.
LINK_STEPS = ("forgot-password", "set-password", "reset-password", "link-info", "verify-email")
OPEN_PREFIXES = (
    *(f"/api/v1/{realm}/{step}" for realm in ("auth", "platform/auth") for step in LINK_STEPS),
    "/api/v1/public",
    "/api/v1/auth/login",
    "/api/v1/auth/csrf",
    "/api/v1/auth/logout",
    "/api/v1/platform/auth/login",
    "/api/v1/platform/auth/logout",
    "/api/v1/webhooks",
    "/api/v1/meta",
)


def _routes() -> list[tuple[str, str]]:
    from app.main import create_app

    found: list[tuple[str, str]] = []
    for path, methods in create_app().openapi()["paths"].items():
        if path.startswith("/api/v1"):
            clean = re.sub(r"\{[^}]+\}", ZERO, path)
            found += [(m.upper(), clean) for m in methods if m.upper() in ("GET", "POST", "PUT", "PATCH", "DELETE")]
    return found


async def test_every_route_needs_a_login(make_client: ClientFactory) -> None:
    client = await make_client()
    routes = [(m, p) for m, p in _routes() if not p.startswith(OPEN_PREFIXES)]
    assert len(routes) > 50  # the scan really found the API
    open_by_mistake = []
    for method, path in routes:
        response = await client.request(method, path, json={} if method != "GET" else None)
        if response.status_code not in (401, 403):
            open_by_mistake.append(f"{method} {path} -> {response.status_code}")
    assert open_by_mistake == []


async def test_staff_and_platform_logins_are_separate(make_client: ClientFactory, platform_db: AsyncEngine) -> None:
    owner, _, admin = await _owner(make_client, platform_db)
    # A business owner can't use the admin console, and an admin can't act inside a business.
    assert (await owner.get("/api/v1/platform/tenants")).status_code in (401, 403)
    assert (await owner.get("/api/v1/platform/overview")).status_code in (401, 403)
    assert (await admin.get("/api/v1/customers")).status_code in (401, 403)
    assert (await admin.get("/api/v1/audit-logs")).status_code in (401, 403)


async def test_a_viewer_can_look_but_not_change(make_client: ClientFactory, platform_db: AsyncEngine) -> None:
    owner, _, _ = await _owner(make_client, platform_db)
    _, _, viewer = await _add_staff(owner, make_client, role="VIEWER")
    attempts = [
        ("POST", "/api/v1/customers", {"display_name": "Nope"}),
        ("POST", "/api/v1/products", {"name": "Nope"}),
        ("POST", "/api/v1/users", {"full_name": "X", "email": "x@example.com", "role": "ADMIN"}),
        ("POST", "/api/v1/customers/merge", {"source_customer_id": ZERO, "target_customer_id": ZERO}),
        ("POST", f"/api/v1/undelivered-messages/{ZERO}/retry", {"confirmed": True}),
        ("GET", "/api/v1/audit-logs", None),
    ]
    for method, path, payload in attempts:
        response = await viewer.request(method, path, json=payload)
        assert response.status_code == 403, f"{method} {path} -> {response.status_code}"


async def test_support_staff_cannot_see_money_or_change_platform_data(
    make_client: ClientFactory, platform_db: AsyncEngine
) -> None:
    from sqlalchemy import text

    from app.core.ids import new_id
    from app.core.security import hash_password
    from tests.integration.helpers import ADMIN_PASSWORD

    email = f"support-{new_id().hex[-12:]}@example.com"
    async with platform_db.begin() as conn:
        await conn.execute(
            text(
                "INSERT INTO platform_users (id, email, password_hash, full_name, role, must_change_password) "
                "VALUES (:id, :e, :h, 'Support', 'PLATFORM_SUPPORT', false)"
            ),
            {"id": new_id(), "e": email, "h": hash_password(ADMIN_PASSWORD)},
        )
    support = await make_client()
    assert (
        await support.post("/api/v1/platform/auth/login", json={"email": email, "password": ADMIN_PASSWORD})
    ).status_code == 200
    for path in ("/api/v1/platform/overview", "/api/v1/platform/webhook-events"):
        assert (await support.get(path)).status_code == 403
    assert (await support.post(f"/api/v1/platform/webhook-events/{ZERO}/retry")).status_code == 403
    assert (await support.patch("/api/v1/platform/settings", json={"support_phone": "1"})).status_code == 403


async def test_changes_without_the_csrf_token_are_refused(make_client: ClientFactory, platform_db: AsyncEngine) -> None:
    owner, _, _ = await _owner(make_client, platform_db)
    good = await owner.post("/api/v1/customers", json={"display_name": "Has token"})
    assert good.status_code == 201, good.text

    token = owner.headers.pop("X-CSRF-Token")
    try:
        blocked = await owner.post("/api/v1/customers", json={"display_name": "No token"})
        assert blocked.status_code == 403 and blocked.json()["code"] == "csrf_failed"
        owner.headers["X-CSRF-Token"] = "not-the-token"
        assert (await owner.post("/api/v1/customers", json={"display_name": "Wrong"})).status_code == 403
    finally:
        owner.headers["X-CSRF-Token"] = token
    assert (await owner.get("/api/v1/customers")).status_code == 200  # reading never needs it


async def test_platform_admin_login_is_not_open_to_guessing(
    make_client: ClientFactory, platform_db: AsyncEngine
) -> None:
    await _admin_client(make_client, platform_db)
    client = await make_client()
    wrong = await client.post("/api/v1/platform/auth/login", json={"email": "nobody@example.com", "password": "wrong"})
    assert wrong.status_code == 401
    assert "nobody" not in wrong.text  # doesn't echo whether the account exists
