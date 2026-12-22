"""Owner-portal staff management: edit, change role, disable/enable, reset login."""

import httpx
import pytest
from sqlalchemy.ext.asyncio import AsyncEngine

from app.core.ids import new_id
from tests.integration.helpers import ClientFactory, _admin_client, _create_tenant, _owner_session, _super_admin_plan

pytestmark = pytest.mark.integration

PASSPHRASE = "my own strong passphrase"


async def _add_staff(
    owner: httpx.AsyncClient, make_client: ClientFactory, role: str = "SALES"
) -> tuple[str, str, httpx.AsyncClient]:
    """Add a staff login as the owner, then sign in as that person. Returns (user_id, email, client)."""
    email = f"staff-{new_id().hex[-12:]}@example.com"
    created = await owner.post("/api/v1/users", json={"full_name": "Staff Person", "email": email, "role": role})
    assert created.status_code == 201, created.text
    temporary = created.json()["temporary_password"]
    client = await make_client()
    assert (await client.post("/api/v1/auth/login", json={"email": email, "password": temporary})).status_code == 200
    changed = await client.post(
        "/api/v1/auth/change-password", json={"current_password": temporary, "new_password": PASSPHRASE}
    )
    assert changed.status_code == 200, changed.text
    users = (await owner.get("/api/v1/users")).json()
    user_id = next(u["user_id"] for u in users if u["email"] == email)
    return user_id, email, client


async def _owner(
    make_client: ClientFactory, platform_db: AsyncEngine, max_users: int | None = None
) -> tuple[httpx.AsyncClient, dict[str, object], httpx.AsyncClient]:
    admin = await _admin_client(make_client, platform_db)
    plan_id = await _super_admin_plan(platform_db, max_users=max_users)
    created = await _create_tenant(admin, plan_id)
    return await _owner_session(make_client, created), created, admin


async def test_owner_edits_details_and_role(make_client: ClientFactory, platform_db: AsyncEngine) -> None:
    owner, _, _ = await _owner(make_client, platform_db)
    user_id, _, staff = await _add_staff(owner, make_client)

    response = await owner.patch(
        f"/api/v1/users/{user_id}", json={"full_name": "Sita Rai", "phone": "9801111111", "role": "MANAGER"}
    )
    assert response.status_code == 204, response.text

    row = next(u for u in (await owner.get("/api/v1/users")).json() if u["user_id"] == user_id)
    assert (row["full_name"], row["phone"], row["roles"]) == ("Sita Rai", "9801111111", ["MANAGER"])
    # The new role applies on the person's very next request.
    assert (await staff.get("/api/v1/auth/me")).json()["roles"] == ["MANAGER"]


async def test_disabling_ends_access_at_once_and_enabling_restores_it(
    make_client: ClientFactory, platform_db: AsyncEngine
) -> None:
    owner, _, _ = await _owner(make_client, platform_db)
    user_id, email, staff = await _add_staff(owner, make_client)
    assert (await staff.get("/api/v1/auth/me")).status_code == 200

    assert (await owner.patch(f"/api/v1/users/{user_id}", json={"status": "disabled"})).status_code == 204

    assert (await staff.get("/api/v1/auth/me")).status_code == 401
    again = await (await make_client()).post("/api/v1/auth/login", json={"email": email, "password": PASSPHRASE})
    assert again.status_code == 403
    assert again.json()["code"] == "no_active_membership"
    assert "turned off" in again.json()["detail"]
    assert next(u for u in (await owner.get("/api/v1/users")).json() if u["user_id"] == user_id)["status"] == "disabled"

    assert (await owner.patch(f"/api/v1/users/{user_id}", json={"status": "active"})).status_code == 204
    back = await (await make_client()).post("/api/v1/auth/login", json={"email": email, "password": PASSPHRASE})
    assert back.status_code == 200, back.text


async def test_enabling_needs_a_free_seat(make_client: ClientFactory, platform_db: AsyncEngine) -> None:
    owner, _, _ = await _owner(make_client, platform_db, max_users=2)  # the owner + one more
    first_id, _, _ = await _add_staff(owner, make_client)
    assert (await owner.patch(f"/api/v1/users/{first_id}", json={"status": "disabled"})).status_code == 204
    await _add_staff(owner, make_client)  # takes the freed seat

    blocked = await owner.patch(f"/api/v1/users/{first_id}", json={"status": "active"})
    assert blocked.status_code == 403
    assert blocked.json()["code"] == "plan_limit_exceeded"


async def test_you_cannot_change_or_disable_yourself(make_client: ClientFactory, platform_db: AsyncEngine) -> None:
    owner, _, _ = await _owner(make_client, platform_db)
    own_id = (await owner.get("/api/v1/auth/me")).json()["user_id"]

    for body in ({"status": "disabled"}, {"role": "VIEWER"}):
        blocked = await owner.patch(f"/api/v1/users/{own_id}", json=body)
        assert blocked.status_code == 409, blocked.text
        assert blocked.json()["code"] == "self_change"
    assert (await owner.post(f"/api/v1/users/{own_id}/reset-login")).status_code == 409


async def test_only_an_owner_can_touch_an_owner(make_client: ClientFactory, platform_db: AsyncEngine) -> None:
    owner, _, _ = await _owner(make_client, platform_db)
    owner_id = next(u["user_id"] for u in (await owner.get("/api/v1/users")).json() if u["roles"] == ["OWNER"])
    _, _, admin_staff = await _add_staff(owner, make_client, role="ADMIN")

    assert (await admin_staff.patch(f"/api/v1/users/{owner_id}", json={"status": "disabled"})).status_code == 403
    assert (await admin_staff.post(f"/api/v1/users/{owner_id}/reset-login")).status_code == 403
    other_id, _, _ = await _add_staff(owner, make_client)
    assert (await admin_staff.patch(f"/api/v1/users/{other_id}", json={"role": "OWNER"})).status_code == 403
    # An Owner can make another Owner.
    assert (await owner.patch(f"/api/v1/users/{other_id}", json={"role": "OWNER"})).status_code == 204


async def test_staff_without_permission_cannot_manage(make_client: ClientFactory, platform_db: AsyncEngine) -> None:
    owner, _, _ = await _owner(make_client, platform_db)
    target_id, _, _ = await _add_staff(owner, make_client)
    _, _, sales = await _add_staff(owner, make_client, role="SALES")

    assert (await sales.patch(f"/api/v1/users/{target_id}", json={"status": "disabled"})).status_code == 403
    assert (await sales.post(f"/api/v1/users/{target_id}/reset-login")).status_code == 403


async def test_reset_login_gives_a_new_temporary_password_and_ends_sessions(
    make_client: ClientFactory, platform_db: AsyncEngine
) -> None:
    owner, _, _ = await _owner(make_client, platform_db)
    user_id, email, staff = await _add_staff(owner, make_client)

    reset = await owner.post(f"/api/v1/users/{user_id}/reset-login")
    assert reset.status_code == 200, reset.text
    temporary = reset.json()["temporary_password"]
    assert temporary and reset.json()["share_message"]

    assert (await staff.get("/api/v1/auth/me")).status_code == 401
    other = await make_client()
    assert (await other.post("/api/v1/auth/login", json={"email": email, "password": PASSPHRASE})).status_code == 401
    login = await other.post("/api/v1/auth/login", json={"email": email, "password": temporary})
    assert login.status_code == 200
    assert login.json()["must_change_password"] is True


async def test_reset_is_refused_for_a_login_shared_with_another_business(
    make_client: ClientFactory, platform_db: AsyncEngine
) -> None:
    owner_a, _, admin = await _owner(make_client, platform_db)
    user_id, email, _ = await _add_staff(owner_a, make_client)
    owner_b = await _owner_session(make_client, await _create_tenant(admin, await _super_admin_plan(platform_db)))
    linked = await owner_b.post("/api/v1/users", json={"full_name": "Staff Person", "email": email, "role": "SALES"})
    assert linked.status_code == 201, linked.text  # the same login now works for business B too

    refused = await owner_a.post(f"/api/v1/users/{user_id}/reset-login")
    assert refused.status_code == 409
    assert refused.json()["code"] == "shared_login"
