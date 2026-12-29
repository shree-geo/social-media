"""Deleting one customer's personal data: what goes, what stays, and that nobody else is touched."""

import uuid
from typing import Any

import httpx
import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine

from app import cli
from app.core.ids import new_id
from app.services import storage
from tests.fakes import FakeAdapter, body, sign
from tests.integration.conftest import ConnectedChannel, Jobs, connect_channel
from tests.integration.helpers import ClientFactory
from tests.integration.test_sales import _chair, _shop, key

pytestmark = pytest.mark.integration

CODE = "MLT-7K4F-9Q2M-X8TD"


async def _writes(
    make_client: ClientFactory, jobs: Jobs, channel: ConnectedChannel, phone: str, name: str, words: str
) -> None:
    raw = body(
        {
            "kind": "message",
            "account": channel.external_id,
            "from": phone,
            "id": f"m-{new_id().hex}",
            "ts": "2026-10-28T08:00:00+00:00",
            "text": words,
            "name": name,
            "phone": phone,
        }
    )
    hook = await make_client()
    await hook.post(
        "/api/v1/webhooks/whatsapp",
        content=raw,
        headers={"Content-Type": "application/json", "X-Test-Signature": sign(raw)},
    )
    await jobs.run_all()


async def _everything(db: AsyncEngine, tenant_id: uuid.UUID, *, skip: set[str]) -> str:
    """Every row of the shop, and every raw copy, as one text: whatever is found in it was left behind."""
    async with db.connect() as conn:
        tables = (
            await conn.execute(
                text(
                    "SELECT table_name FROM information_schema.columns "
                    "WHERE table_schema = 'public' AND column_name = 'tenant_id'"
                )
            )
        ).scalars()
        found = []
        for table in set(tables) - skip - {"webhook_events"}:
            rows = await conn.execute(text(f"SELECT t::text FROM {table} t WHERE tenant_id = :t"), {"t": tenant_id})
            found += [f"{table}: {row}" for row in rows.scalars()]
        found += (await conn.execute(text("SELECT 'webhook: ' || payload::text FROM webhook_events"))).scalars()
    return "\n".join(row for row in found if row)


async def _attach(db: AsyncEngine, tenant_id: uuid.UUID, name: str, key_: str) -> None:
    async with db.begin() as conn:
        object_id = new_id()
        await conn.execute(
            text(
                "INSERT INTO stored_objects (id, tenant_id, storage_provider, bucket, object_key, mime_type, "
                "size_bytes, checksum_sha256, purpose) VALUES (:id, :t, 's3', 'b', :k, 'image/png', 1, 'x', 'media')"
            ),
            {"id": object_id, "t": tenant_id, "k": key_},
        )
        await conn.execute(
            text(
                "INSERT INTO message_attachments (id, tenant_id, message_id, object_id, download_status) "
                "SELECT :id, m.tenant_id, m.id, :o, 'stored' FROM messages m JOIN conversations c "
                "ON c.id = m.conversation_id JOIN customers p ON p.id = c.customer_id "
                "WHERE m.tenant_id = :t AND p.display_name = :n LIMIT 1"
            ),
            {"id": new_id(), "o": object_id, "t": tenant_id, "n": name},
        )


@pytest.fixture
def removed(monkeypatch: pytest.MonkeyPatch) -> list[str]:
    """Files the command removes; storage itself is not needed here."""
    keys: list[str] = []

    async def remember(name: str) -> None:
        keys.append(name)

    async def keep_engines() -> None:
        return None

    monkeypatch.setattr(storage, "delete", remember)
    monkeypatch.setattr(cli, "dispose_engines", keep_engines)  # the test still uses them
    return keys


async def _order(owner: httpx.AsyncClient, customer_id: str) -> dict[str, Any]:
    variant = (await _chair(owner))["variants"][0]
    order = await owner.post(
        "/api/v1/orders",
        json={
            "customer_id": customer_id,
            "source_channel": "walk_in",
            "items": [{"variant_id": variant["id"], "quantity": "1"}],
            "delivery_address": {"line1": "Privatstreet 7", "district": "Sunsari"},
            "notes": "Privatnote on the order",
        },
        headers=key(),
    )
    assert order.status_code == 201, order.text
    return dict(order.json())


async def test_everything_personal_goes_and_nobody_else_is_touched(
    make_client: ClientFactory,
    platform_db: AsyncEngine,
    fake_adapter: FakeAdapter,
    jobs: Jobs,
    removed: list[str],
    capsys: pytest.CaptureFixture[str],
) -> None:
    owner, tenant_id = await _shop(make_client, platform_db)
    channel = await connect_channel(platform_db, tenant_id)
    phone, other = (f"98{uuid.uuid4().int % 10**8:08d}" for _ in range(2))
    await _writes(make_client, jobs, channel, f"977{phone}", "Privatname Rai", "Privatwords here")
    await _writes(make_client, jobs, channel, f"977{other}", "Otherperson Shah", "Otherwords here")
    await _attach(platform_db, tenant_id, "Privatname Rai", f"private-{phone}")
    await _attach(platform_db, tenant_id, "Otherperson Shah", f"other-{other}")

    assert await cli._find_customer(phone) == 0
    line = capsys.readouterr().out.splitlines()[0]
    assert "Privatname Rai" in line
    customer_id = line.split()[0]
    order = await _order(owner, customer_id)
    noted = await owner.post(f"/api/v1/customers/{customer_id}/notes", json={"body": "Privatnote on the card"})
    assert noted.status_code < 300, noted.text

    # The shop still has to deliver: refused, and nothing changed.
    assert await cli._delete_customer(uuid.UUID(customer_id), CODE, True) == 1
    assert order["order_number"] in capsys.readouterr().err
    await owner.post(f"/api/v1/orders/{order['id']}/status", json={"status": "CANCELLED", "reason": "Privatreason"})

    before = await _everything(platform_db, tenant_id, skip=set())
    assert await cli._delete_customer(uuid.UUID(customer_id), CODE, False) == 0  # only a look
    assert "NOTHING was deleted yet" in capsys.readouterr().out
    assert await _everything(platform_db, tenant_id, skip=set()) and removed == []
    assert sorted(before.splitlines()) == sorted((await _everything(platform_db, tenant_id, skip=set())).splitlines())

    assert await cli._delete_customer(uuid.UUID(customer_id), CODE, True) == 0
    assert removed == [f"private-{phone}"]
    left = await _everything(platform_db, tenant_id, skip={"audit_logs"})  # the log cannot be edited, and stays
    assert "Privat" not in left and phone not in left
    for kept in ("Otherperson Shah", "Otherwords here", other, f"other-{other}", order["order_number"]):
        assert kept in left

    shown = (await owner.get(f"/api/v1/orders/{order['id']}")).json()
    assert shown["customer"]["display_name"] == "Deleted customer"
    assert shown["totals"] == order["totals"]
    async with platform_db.connect() as conn:
        logged = (
            await conn.execute(
                text("SELECT after FROM audit_logs WHERE action = 'CUSTOMER_ERASED' AND resource_id = :c"),
                {"c": uuid.UUID(customer_id)},
            )
        ).scalar_one()
    assert logged == {"request": CODE, "messages": 1, "orders_kept": 1}
    assert await cli._delete_customer(uuid.UUID(customer_id), CODE, True) == 1  # already done

    # Writing again starts a new, empty card.
    await _writes(make_client, jobs, channel, f"977{phone}", "Privatname Rai", "Hello again")
    assert len((await owner.get("/api/v1/conversations")).json()["items"]) == 2


async def test_bill_stays_as_printed_and_merged_cards_go_too(
    make_client: ClientFactory, platform_db: AsyncEngine, jobs: Jobs, removed: list[str]
) -> None:
    owner, tenant_id = await _shop(make_client, platform_db)
    main = (await owner.post("/api/v1/customers", json={"display_name": "Billname Main"})).json()
    twin = (await owner.post("/api/v1/customers", json={"display_name": "Billname Twin"})).json()
    order = await _order(owner, main["id"])
    await owner.post(f"/api/v1/orders/{order['id']}/status", json={"status": "CONFIRMED"})
    invoice = (await owner.post(f"/api/v1/orders/{order['id']}/invoice")).json()
    async with platform_db.begin() as conn:
        await conn.execute(
            text("UPDATE customers SET status = 'merged', merged_into_customer_id = :m WHERE id = :t"),
            {"m": uuid.UUID(main["id"]), "t": uuid.UUID(twin["id"])},
        )
        await conn.execute(text("UPDATE orders SET status = 'DELIVERED' WHERE id = :o"), {"o": uuid.UUID(order["id"])})

    assert await cli._delete_customer(uuid.UUID(twin["id"]), CODE, True) == 1  # points to the main card
    assert await cli._delete_customer(uuid.UUID(main["id"]), CODE, True) == 0
    left = await _everything(platform_db, tenant_id, skip={"audit_logs", "invoices"})
    assert "Billname" not in left and "Privat" not in "".join(
        r for r in left.splitlines() if not r.startswith("webhook")
    )
    bill = (await owner.get(f"/api/v1/invoices/{invoice['id']}")).json()
    assert bill["buyer"]["name"] == "Billname Main"


async def test_storage_failure_deletes_nothing(
    make_client: ClientFactory,
    platform_db: AsyncEngine,
    fake_adapter: FakeAdapter,
    jobs: Jobs,
    removed: list[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _, tenant_id = await _shop(make_client, platform_db)
    channel = await connect_channel(platform_db, tenant_id)
    phone = f"97798{uuid.uuid4().int % 10**8:08d}"
    await _writes(make_client, jobs, channel, phone, "Privatname Rai", "Hello")
    await _attach(platform_db, tenant_id, "Privatname Rai", f"private-{phone}")

    async def down(_: str) -> None:
        raise storage.StorageUnavailable()

    monkeypatch.setattr(storage, "delete", down)
    async with platform_db.connect() as conn:
        found = await conn.execute(text("SELECT id FROM customers WHERE tenant_id = :t"), {"t": tenant_id})
        customer_id = found.scalar_one()
    before = await _everything(platform_db, tenant_id, skip=set())
    assert await cli._delete_customer(customer_id, CODE, True) == 1
    after = await _everything(platform_db, tenant_id, skip=set())
    assert sorted(after.splitlines()) == sorted(before.splitlines())


async def test_the_file_itself_is_removed(platform_db: AsyncEngine) -> None:
    from sqlalchemy.ext.asyncio import AsyncSession

    from app.models import StoredObject

    async with AsyncSession(platform_db) as session, session.begin():
        stored = await storage.put(
            session,
            tenant_id=None,
            data=b"photo",
            content_type="image/png",
            purpose="media",
            key_prefix="test",
            extension="png",
        )
        row = await session.get_one(StoredObject, stored.object_id)
        assert await storage.get(row) == b"photo"
        await storage.delete(stored.key)
        with pytest.raises(storage.StorageUnavailable):
            await storage.get(row)
        await storage.delete(stored.key)  # already gone is fine


async def test_search_finds_merged_cards_and_numbers_written_differently(
    make_client: ClientFactory, platform_db: AsyncEngine, removed: list[str], capsys: pytest.CaptureFixture[str]
) -> None:
    owner, _ = await _shop(make_client, platform_db)
    main_phone, old_phone = (f"98{uuid.uuid4().int % 10**8:08d}" for _ in range(2))
    main = (await owner.post("/api/v1/customers", json={"display_name": "Main", "phone": main_phone})).json()
    old = (await owner.post("/api/v1/customers", json={"display_name": "Old", "phone": old_phone})).json()
    merged = await owner.post(
        "/api/v1/customers/merge", json={"source_customer_id": old["id"], "target_customer_id": main["id"]}
    )
    assert merged.status_code == 200, merged.text
    nepali = main_phone.translate(str.maketrans("0123456789", "०१२३४५६७८९"))
    for words in (main_phone, f"0{main_phone}", f"+977 {main_phone[:3]}-{main_phone[3:]}", nepali, old_phone):
        assert await cli._find_customer(words) == 0
        out = capsys.readouterr().out
        assert out.startswith(main["id"]) and "1 found" in out, words
    assert await cli._find_customer("ab") == 1


async def test_waits_while_a_message_is_still_being_handled(
    make_client: ClientFactory, platform_db: AsyncEngine, fake_adapter: FakeAdapter, jobs: Jobs, removed: list[str]
) -> None:
    _, tenant_id = await _shop(make_client, platform_db)
    channel = await connect_channel(platform_db, tenant_id)
    phone = f"97798{uuid.uuid4().int % 10**8:08d}"
    await _writes(make_client, jobs, channel, phone, "Waiting Rai", "Hello")
    async with platform_db.begin() as conn:
        found = await conn.execute(text("SELECT id FROM customers WHERE tenant_id = :t"), {"t": tenant_id})
        customer_id = found.scalar_one()
        event = "UPDATE webhook_events SET processing_status = :s WHERE strpos(payload::text, :p) > 0"
        await conn.execute(text(event), {"s": "failed", "p": phone})
    assert await cli._delete_customer(customer_id, CODE, True) == 1
    async with platform_db.begin() as conn:
        await conn.execute(text(event), {"s": "dead", "p": phone})
    assert await cli._delete_customer(customer_id, CODE, True) == 0
