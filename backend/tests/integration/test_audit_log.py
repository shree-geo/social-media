"""Activity log: the owner sees their own business's history; nobody else does."""

import pytest
from sqlalchemy.ext.asyncio import AsyncEngine

from tests.integration.helpers import ClientFactory
from tests.integration.test_staff_management import _add_staff, _owner

pytestmark = pytest.mark.integration


async def test_owner_sees_who_did_what_with_filters_and_paging(
    make_client: ClientFactory, platform_db: AsyncEngine
) -> None:
    owner, _, _ = await _owner(make_client, platform_db)
    user_id, _, _ = await _add_staff(owner, make_client)
    assert (await owner.patch(f"/api/v1/users/{user_id}", json={"role": "MANAGER"})).status_code == 204
    assert (await owner.patch(f"/api/v1/users/{user_id}", json={"status": "disabled"})).status_code == 204

    everything = (await owner.get("/api/v1/audit-logs")).json()
    actions = [i["action"] for i in everything["items"]]
    assert actions[:2] == ["MEMBERSHIP_DISABLED", "MEMBERSHIP_UPDATED"]  # newest first
    assert "MEMBERSHIP_CREATED" in actions
    disabled = everything["items"][0]
    assert disabled["actor_type"] == "user"
    assert disabled["actor_name"]  # a person's name, not an id

    only = (await owner.get("/api/v1/audit-logs", params={"action": "MEMBERSHIP_UPDATED"})).json()
    assert [i["action"] for i in only["items"]] == ["MEMBERSHIP_UPDATED"]

    by_person = (await owner.get("/api/v1/audit-logs", params={"actor_id": disabled["actor_id"]})).json()
    assert by_person["items"]
    assert all(i["actor_id"] == disabled["actor_id"] for i in by_person["items"])

    total = everything["total"]
    assert total >= 3 and everything["page"] == 1 and everything["page_size"] == 25
    first = (await owner.get("/api/v1/audit-logs", params={"page_size": 2, "page": 1})).json()
    second = (await owner.get("/api/v1/audit-logs", params={"page_size": 2, "page": 2})).json()
    assert len(first["items"]) == 2 and first["total"] == second["total"] == total
    assert {i["id"] for i in first["items"]}.isdisjoint(i["id"] for i in second["items"])
    beyond = (await owner.get("/api/v1/audit-logs", params={"page": 999})).json()
    assert beyond["items"] == [] and beyond["total"] == total
    filtered = (await owner.get("/api/v1/audit-logs", params={"action": "MEMBERSHIP_UPDATED"})).json()
    assert filtered["total"] == 1


async def test_log_is_private_to_each_business_and_to_admin_roles(
    make_client: ClientFactory, platform_db: AsyncEngine
) -> None:
    owner, _, _ = await _owner(make_client, platform_db)
    other_owner, _, _ = await _owner(make_client, platform_db)
    _, _, sales = await _add_staff(owner, make_client, role="SALES")
    _, _, manager = await _add_staff(owner, make_client, role="MANAGER")

    mine = {i["id"] for i in (await owner.get("/api/v1/audit-logs", params={"page_size": 100})).json()["items"]}
    theirs = {i["id"] for i in (await other_owner.get("/api/v1/audit-logs", params={"page_size": 100})).json()["items"]}
    assert mine and theirs and not (mine & theirs)

    assert (await sales.get("/api/v1/audit-logs")).status_code == 403
    assert (await manager.get("/api/v1/audit-logs")).status_code == 403


async def test_our_staff_are_shown_as_the_team_not_by_name(
    make_client: ClientFactory, platform_db: AsyncEngine
) -> None:
    owner, created, admin = await _owner(make_client, platform_db)
    reset = await admin.post(f"/api/v1/platform/tenants/{created['tenant_id']}/owner/reset-login")
    assert reset.status_code == 200, reset.text
    assert (await owner.get("/api/v1/audit-logs")).status_code == 401  # the reset ended the old session

    temporary = reset.json()["temporary_password"]
    owner = await make_client()
    assert (
        await owner.post("/api/v1/auth/login", json={"email": created["owner_email"], "password": temporary})
    ).status_code == 200
    changed = await owner.post(
        "/api/v1/auth/change-password", json={"current_password": temporary, "new_password": "my own strong passphrase"}
    )
    assert changed.status_code == 200, changed.text

    items = (await owner.get("/api/v1/audit-logs", params={"action": "LOGIN_RESET"})).json()["items"]
    assert items
    assert items[0]["actor_type"] == "platform_user"
    assert items[0]["actor_name"] == "MyLeadToday team"
