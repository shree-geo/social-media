"""The invoice page: Nepali text survives, user text is escaped, cancelled invoices say so."""

from datetime import date
from decimal import Decimal

from app.models import Invoice, InvoiceItem
from app.services.invoices import render_html


def _invoice(**overrides: object) -> Invoice:
    values: dict[str, object] = {
        "invoice_number": "INV-2083-0001",
        "status": "ISSUED",
        "issue_date": date(2026, 12, 22),
        "due_date": date(2026, 12, 22),
        "currency": "NPR",
        "subtotal": Decimal("1000.00"),
        "tax_total": Decimal("130.00"),
        "shipping_fee": Decimal("0"),
        "grand_total": Decimal("1130.00"),
        "seller_snapshot": {"business_name": "सुन्दर पसल", "vat_registered": True, "tax_number": "123456789"},
        "buyer_snapshot": {"name": "राम शर्मा", "phone": "9801111111"},
    }
    values.update(overrides)
    return Invoice(**values)


def _item(description: str = "Office chair") -> InvoiceItem:
    return InvoiceItem(
        position=0,
        description=description,
        sku="CH-1",
        quantity=Decimal("1"),
        unit="pcs",
        unit_price=Decimal("1000"),
        discount_amount=Decimal("0"),
        tax_rate=Decimal("13"),
        line_total=Decimal("1000"),
    )


def test_nepali_names_and_title_are_printed() -> None:
    page = render_html(_invoice(), [_item()], None)
    assert "सुन्दर पसल" in page and "राम शर्मा" in page
    assert "Tax Invoice" in page and "कर बीजक" in page
    assert "INV-2083-0001" in page and "Cancelled" not in page


def test_not_vat_registered_is_a_plain_invoice() -> None:
    page = render_html(_invoice(seller_snapshot={"business_name": "Shop", "vat_registered": False}), [_item()], None)
    assert "Tax Invoice" not in page and "बीजक" in page


def test_customer_typed_text_cannot_inject_html() -> None:
    page = render_html(
        _invoice(buyer_snapshot={"name": "<script>alert(1)</script>"}), [_item("<b>bold</b>")], "<i>x</i>"
    )
    assert "<script>" not in page and "<b>bold</b>" not in page and "<i>x</i>" not in page
    assert "&lt;script&gt;" in page


def test_cancelled_invoice_is_marked() -> None:
    assert "Cancelled" in render_html(_invoice(status="CANCELLED"), [_item()], None)
