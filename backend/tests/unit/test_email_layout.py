"""Every email uses the one shared layout: same header, both languages, logo attached, footer."""

import re

import pytest

from app.services.mail import outbox, templates
from app.services.mail.layout import COMPANY, LOGO_CID, Brand

BRAND = Brand(app_name="MyLeadToday", support_phone="+977-9800000000", support_email="help@example.com")
SAMPLES: dict[str, dict[str, object]] = {
    "setup_invite": {"name": "Asha", "business": "Shop", "link": "https://app.test/set?token=abc", "expires": "29 Dec"},
    "password_reset": {"name": "Asha", "link": "https://app.test/reset?token=abc"},
    "verify_email": {"name": "Asha", "link": "https://app.test/verify?token=abc"},
    "password_changed": {"name": "Asha"},
    "mfa_enabled": {"name": "Asha"},
    "mfa_disabled": {"name": "Asha"},
    "mfa_recovery_used": {"name": "Asha", "left": 4},
    "mfa_reset": {"name": "Asha", "by": "Ram"},
    "website_request": {"request": "contact", "link": "https://app.test/admin/requests?tab=contact"},
    "renewal_reminder": {"name": "Asha", "business": "Shop", "date": "30 Dec 2026", "reminder": "d7"},
}


def test_every_kind_has_a_sample() -> None:
    assert set(SAMPLES) == set(templates.REGISTRY)


@pytest.mark.parametrize("kind", sorted(SAMPLES))
def test_every_email_uses_the_shared_layout(kind: str) -> None:
    rendered = templates.render(kind, SAMPLES[kind], BRAND)
    html = rendered.html
    assert f"cid:{LOGO_CID}" in html and "MyLeadToday" in html  # header
    assert re.search(r"[\u0900-\u097f]", html)  # Nepali is always there
    assert "+977-9800000000" in html and "help@example.com" in html  # support contact
    assert COMPANY in html  # line under the card
    assert "·" in rendered.subject  # English · Nepali


@pytest.mark.parametrize("kind", sorted(SAMPLES))
def test_logo_travels_inside_the_message(kind: str) -> None:
    rendered = templates.render(kind, SAMPLES[kind], BRAND)
    message = outbox._message(rendered, kind=kind, to_email="a@example.com", to_name="Asha")
    parts = {part.get_content_type(): part for part in message.walk()}
    assert parts["image/png"]["Content-ID"] == f"<{LOGO_CID}>"
    assert message.get_body(preferencelist=("plain",)) is not None


def test_footer_skips_contact_when_not_set() -> None:
    bare = Brand(app_name="MyLeadToday", support_phone=None, support_email=None)
    html = templates.render("mfa_enabled", SAMPLES["mfa_enabled"], bare).html
    assert "Need help?" not in html


def test_button_emails_show_the_link_twice_and_notices_do_not() -> None:
    with_button = templates.render("password_reset", SAMPLES["password_reset"], BRAND).html
    assert with_button.count("https://app.test/reset?token=abc") == 3  # button, copy line text and href
    assert "https://app.test" not in templates.render("mfa_enabled", SAMPLES["mfa_enabled"], BRAND).html
