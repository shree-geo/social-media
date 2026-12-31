"""Customer merge guard rails: who may merge, what can't be merged, and undo only once."""

import pytest
from sqlalchemy.ext.asyncio import AsyncEngine

from tests.integration.helpers import ClientFactory
from tests.integration.test_staff_management import _add_staff, _owner

pytestmark = pytest.mark.integration


async def _two_customers(owner: object) -> tuple[dict[str, str], dict[str, str]]:
    import httpx

    assert isinstance(owner, httpx.AsyncClient)
    a = (await owner.post("/api/v1/customers", json={"display_name": "Mira Gurung", "phone": "9805550001"})).json()
    b = (await owner.post("/api/v1/customers", json={"display_name": "Mira G", "phone": "9805550002"})).json()
    return a, b


async def test_merge_rules(make_client: ClientFactory, platform_db: AsyncEngine) -> None:
    owner, _, _ = await _owner(make_client, platform_db)
    a, b = await _two_customers(owner)
    merge = "/api/v1/customers/merge"

    same = await owner.post(merge, json={"source_customer_id": a["id"], "target_customer_id": a["id"]})
    assert same.status_code in (400, 409, 422), same.text

    done = await owner.post(merge, json={"source_customer_id": b["id"], "target_customer_id": a["id"]})
    assert done.status_code == 200, done.text
    # The merged record can't be merged again, in either direction.
    for source, target in ((b["id"], a["id"]), (a["id"], b["id"])):
        again = await owner.post(merge, json={"source_customer_id": source, "target_customer_id": target})
        assert again.status_code in (400, 409, 422), again.text

    merge_id = done.json()["merge_id"]
    assert (await owner.post(f"/api/v1/customers/merges/{merge_id}/undo")).status_code == 204
    assert (await owner.post(f"/api/v1/customers/merges/{merge_id}/undo")).status_code == 409  # only once


async def test_merging_needs_permission_and_stays_inside_one_business(
    make_client: ClientFactory, platform_db: AsyncEngine
) -> None:
    owner, _, _ = await _owner(make_client, platform_db)
    other_owner, _, _ = await _owner(make_client, platform_db)
    a, b = await _two_customers(owner)
    foreign, _ = await _two_customers(other_owner)

    _, _, viewer = await _add_staff(owner, make_client, role="VIEWER")
    _, _, sales = await _add_staff(owner, make_client, role="SALES")
    for staff in (viewer, sales):
        denied = await staff.post(
            "/api/v1/customers/merge", json={"source_customer_id": b["id"], "target_customer_id": a["id"]}
        )
        assert denied.status_code == 403

    crossing = await owner.post(
        "/api/v1/customers/merge", json={"source_customer_id": foreign["id"], "target_customer_id": a["id"]}
    )
    assert crossing.status_code == 404  # another business's customer simply doesn't exist for you
