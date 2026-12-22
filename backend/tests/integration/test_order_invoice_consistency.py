"""Phase 0 check: an issued invoice must never disagree with its order.

Today an invoice can be issued on a NEW order, and a NEW order can still be edited afterwards.
Found in Phase 0: editing the items of an invoiced NEW order hits a database foreign-key error (an
unhandled 500, not a clean 409), and editing only the shipping fee is accepted, so the invoice and the
order totals can drift apart. These tests state the rule. They are marked ``xfail(strict=True)`` so the
suite stays green now and flips to a failure (remove the marker) once the rule is enforced, by either
refusing the invoice on a NEW order or locking the order after invoicing.
"""

import json
from typing import Any

import httpx
import pytest
from sqlalchemy.ext.asyncio import AsyncEngine

from tests.integration.helpers import ClientFactory
from tests.integration.test_sales import _chair, _shop, key

pytestmark = pytest.mark.integration


EDITS = {
    "shipping_fee_only": {"shipping_fee": "900"},
    "items": {"items": [{"variant_id": "__VARIANT__", "quantity": "5"}]},
}


@pytest.mark.xfail(strict=True, reason="Phase 1: invoice on a NEW order can drift or crash on later order edits")
@pytest.mark.parametrize("edit_name", sorted(EDITS))
async def test_invoice_total_matches_order_after_edit(
    edit_name: str, make_client: ClientFactory, platform_db: AsyncEngine, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app.workers import queue

    async def ignore(name: str, kwargs: dict[str, object], countdown: float | None) -> None:
        return None

    monkeypatch.setattr(queue, "dispatcher", ignore)  # no PDF worker in this test

    owner, _ = await _shop(make_client, platform_db)
    customer = (await owner.post("/api/v1/customers", json={"display_name": "Sita Rai", "phone": "9801111111"})).json()
    variant = (await _chair(owner))["variants"][0]
    order = (
        await owner.post(
            "/api/v1/orders",
            json={
                "customer_id": customer["id"],
                "source_channel": "phone",
                "items": [{"variant_id": variant["id"], "quantity": "2"}],
            },
            headers=key(),
        )
    ).json()
    assert order["status"] == "NEW"

    issued = await owner.post(f"/api/v1/orders/{order['id']}/invoice")
    if issued.status_code != 201:
        return  # rule enforced by refusing the invoice on a NEW order

    payload = json.loads(json.dumps(EDITS[edit_name]).replace("__VARIANT__", variant["id"]))
    edit = await owner.patch(f"/api/v1/orders/{order['id']}", json=payload)
    if edit.status_code == 409:
        return  # rule enforced by locking the order once invoiced

    invoice = await _get(owner, f"/api/v1/invoices/{issued.json()['id']}")
    refreshed = (await owner.get(f"/api/v1/orders/{order['id']}")).json()
    assert invoice["totals"]["grand_total"] == refreshed["totals"]["grand_total"]


async def _get(client: httpx.AsyncClient, url: str) -> dict[str, Any]:
    response = await client.get(url)
    assert response.status_code == 200, response.text
    return dict(response.json())
