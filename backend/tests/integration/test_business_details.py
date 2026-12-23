"""Business details an owner edits themselves: name, PAN/VAT, address, invoice footer."""

import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine

from tests.integration.helpers import ClientFactory
from tests.integration.test_staff_management import _add_staff, _owner

pytestmark = pytest.mark.integration

URL = "/api/v1/settings/business"


async def test_owner_fills_in_details_and_the_checklist_step_completes(
    make_client: ClientFactory, platform_db: AsyncEngine
) -> None:
    owner, created, _ = await _owner(make_client, platform_db)
    start = (await owner.get(URL)).json()
    assert start["complete"] is False  # no PAN/VAT or address yet

    saved = await owner.patch(
        URL,
        json={
            "legal_name": "Sundar Pasal Pvt. Ltd.",
            "tax_number": " 123456789 ",
            "vat_registered": True,
            "street": "New Road",
            "city": "Kathmandu",
            "phone": "9801234567",
            "invoice_footer": "Thank you for shopping with us",
        },
    )
    assert saved.status_code == 200, saved.text
    data = saved.json()
    assert data["tax_number"] == "123456789"  # spaces trimmed
    assert (data["street"], data["city"], data["vat_registered"], data["complete"]) == (
        "New Road",
        "Kathmandu",
        True,
        True,
    )
    assert data["invoice_footer"] == "Thank you for shopping with us"
    assert (await owner.get(URL)).json() == data  # and it stuck

    async with platform_db.connect() as conn:  # the business row itself changed, and it's audited
        row = (
            await conn.execute(
                text("SELECT tax_number, address FROM tenants WHERE id = :t"), {"t": created["tenant_id"]}
            )
        ).one()
        logged = (
            (
                await conn.execute(
                    text("SELECT after FROM audit_logs WHERE action = 'BUSINESS_DETAILS_CHANGED' AND tenant_id = :t"),
                    {"t": created["tenant_id"]},
                )
            )
            .scalars()
            .all()
        )
    assert row[0] == "123456789" and row[1] == {"street": "New Road", "city": "Kathmandu"}
    assert len(logged) == 1 and logged[0]["tax_number"] == "123456789"

    again = await owner.patch(URL, json={"city": "Kathmandu"})  # nothing really changed: nothing logged
    assert again.status_code == 200
    async with platform_db.connect() as conn:
        count = (
            await conn.execute(
                text("SELECT count(*) FROM audit_logs WHERE action = 'BUSINESS_DETAILS_CHANGED' AND tenant_id = :t"),
                {"t": created["tenant_id"]},
            )
        ).scalar_one()
    assert count == 1

    cleared = await owner.patch(URL, json={"street": "", "city": ""})
    assert cleared.json()["complete"] is False and cleared.json()["street"] is None


async def test_bad_input_and_permissions(make_client: ClientFactory, platform_db: AsyncEngine) -> None:
    owner, _, _ = await _owner(make_client, platform_db)
    other, _, _ = await _owner(make_client, platform_db)
    name = (await owner.get(URL)).json()["business_name"]

    assert (await owner.patch(URL, json={"business_name": "   "})).status_code == 422
    assert (await owner.patch(URL, json={"email": "not-an-email"})).status_code == 422
    assert (await owner.patch(URL, json={"slug": "hijack"})).status_code == 422  # only the listed fields
    assert (await owner.get(URL)).json()["business_name"] == name

    _, _, admin = await _add_staff(owner, make_client, role="ADMIN")
    assert (await admin.patch(URL, json={"city": "Pokhara"})).status_code == 200
    for role in ("MANAGER", "SALES", "ACCOUNTANT", "VIEWER"):
        _, _, staff = await _add_staff(owner, make_client, role=role)
        assert (await staff.get(URL)).status_code == 403, role
        assert (await staff.patch(URL, json={"city": "Nope"})).status_code == 403, role

    assert (await other.get(URL)).json()["city"] is None  # another business is untouched
