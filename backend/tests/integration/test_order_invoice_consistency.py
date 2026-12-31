"""An issued invoice must never disagree with its order.

An issued invoice is immutable (corrections are cancel and reissue), so while a live invoice exists the order's
items and shipping fee are locked with a clean 409. Cancelling the invoice unlocks the order again.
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


async def _invoiced_new_order(
    make_client: ClientFactory, platform_db: AsyncEngine, monkeypatch: pytest.MonkeyPatch
) -> tuple[httpx.AsyncClient, dict[str, Any], dict[str, Any], dict[str, Any]]:
    from app.workers import queue

    async def ignore(name: str, kwargs: dict[str, object], countdown: float | None) -> None:
        return None

    monkeypatch.setattr(queue, "dispatcher", ignore)  # no PDF worker in these tests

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
    assert issued.status_code == 201, issued.text
    return owner, variant, order, dict(issued.json())


@pytest.mark.parametrize("edit_name", sorted(EDITS))
async def test_invoiced_order_cannot_change_items_or_shipping(
    edit_name: str, make_client: ClientFactory, platform_db: AsyncEngine, monkeypatch: pytest.MonkeyPatch
) -> None:
    owner, variant, order, invoice = await _invoiced_new_order(make_client, platform_db, monkeypatch)

    payload = json.loads(json.dumps(EDITS[edit_name]).replace("__VARIANT__", variant["id"]))
    edit = await owner.patch(f"/api/v1/orders/{order['id']}", json=payload)
    assert edit.status_code == 409 and edit.json()["code"] == "order_invoiced"

    refreshed = (await owner.get(f"/api/v1/orders/{order['id']}")).json()
    assert refreshed["totals"]["grand_total"] == order["totals"]["grand_total"] == invoice["totals"]["grand_total"]


async def test_cancelling_the_invoice_unlocks_the_order(
    make_client: ClientFactory, platform_db: AsyncEngine, monkeypatch: pytest.MonkeyPatch
) -> None:
    owner, _, order, invoice = await _invoiced_new_order(make_client, platform_db, monkeypatch)

    cancelled = await owner.post(f"/api/v1/invoices/{invoice['id']}/cancel", json={"reason": "wrong shipping"})
    assert cancelled.status_code == 200, cancelled.text

    edit = await owner.patch(f"/api/v1/orders/{order['id']}", json={"shipping_fee": "900"})
    assert edit.status_code == 200, edit.text
    assert edit.json()["totals"]["grand_total"] != order["totals"]["grand_total"]


async def test_other_order_fields_can_change_while_invoiced(
    make_client: ClientFactory, platform_db: AsyncEngine, monkeypatch: pytest.MonkeyPatch
) -> None:
    owner, _, order, _ = await _invoiced_new_order(make_client, platform_db, monkeypatch)

    edit = await owner.patch(f"/api/v1/orders/{order['id']}", json={"notes": "Call before delivery"})
    assert edit.status_code == 200, edit.text
