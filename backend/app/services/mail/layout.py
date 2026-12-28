"""The one email layout every message uses: centred card, logo, English then Nepali, one button.

Emails describe *what to say* (a `Mail`); this file decides *how it looks*. Change the look here only.
Styles are inline and the structure is tables because mail apps (Gmail, Outlook) ignore most modern CSS.
Colours come from app/services/brand_colors.py, generated from the app theme (frontend/src/styles/theme.css).
"""

from dataclasses import dataclass, field
from html import escape
from pathlib import Path

from app.services.brand_colors import (
    ATTENTION_INK,
    ATTENTION_SOFT,
    INK,
    LINE,
    MUTED,
    ON_PRIMARY,
    PAPER,
    PRIMARY,
    PRIMARY_SOFT,
    SUBTLE,
    SURFACE,
)

LOGO_CID = "myleadtoday-logo"
LOGO_PATH = Path(__file__).parent / "assets" / "logo.png"

TAGLINE_EN = "Every chat, every order, in one place."
TAGLINE_NE = "हरेक च्याट, हरेक अर्डर, एकै ठाउँमा।"
COMPANY = "Young Mind Creation Pvt. Ltd., Nepal"
WEBSITE = "https://myleadtoday.cloud"

FONT = "Arial,'Noto Sans Devanagari','Noto Sans',sans-serif"


@dataclass(frozen=True)
class Text:
    en: str
    ne: str


@dataclass(frozen=True)
class Brand:
    app_name: str
    support_phone: str | None
    support_email: str | None


@dataclass(frozen=True)
class Mail:
    """What an email says. Only `title` and `body` are required."""

    title: Text
    body: list[Text]
    button: tuple[Text, str] | None = None  # label, link
    details: list[tuple[Text, str]] = field(default_factory=list)  # small table: label, value
    note: Text | None = None  # notice box under the content
    warning: bool = True  # True: marigold (expiry, security). False: soft brick (information)


@dataclass(frozen=True)
class Rendered:
    subject: str
    text: str
    html: str


def _h(value: str) -> str:
    return escape(value, quote=True)


def _both(t: Text) -> str:
    return f"{t.en} · {t.ne}"


def _contact_lines(brand: Brand) -> list[Text]:
    bits = [b for b in (brand.support_phone, brand.support_email) if b]
    if not bits:
        return []
    return [Text("Need help? " + " · ".join(bits), "सहयोग चाहिन्छ? " + " · ".join(bits))]


def render_text(brand: Brand, mail: Mail) -> str:
    out = [mail.title.en, "", *[p.en for p in mail.body]]
    for label, value in mail.details:
        out.append(f"{label.en}: {value}")
    if mail.button:
        out += ["", f"{mail.button[0].en}: {mail.button[1]}"]
    if mail.note:
        out += ["", mail.note.en]
    out += ["", "—", mail.title.ne, "", *[p.ne for p in mail.body]]
    for label, value in mail.details:
        out.append(f"{label.ne}: {value}")
    if mail.button:
        out += ["", f"{mail.button[0].ne}: {mail.button[1]}"]
    if mail.note:
        out += ["", mail.note.ne]
    for line in _contact_lines(brand):
        out += ["", line.en, line.ne]
    out += ["", brand.app_name, f"{TAGLINE_EN} · {TAGLINE_NE}", f"{COMPANY} · {WEBSITE}"]
    return "\n".join(out) + "\n"


def _paragraphs(mail: Mail) -> str:
    en = "".join(f'<p style="margin:0 0 10px;font:16px/1.65 {FONT};color:{INK}">{_h(p.en)}</p>' for p in mail.body)
    ne = "".join(f'<p style="margin:0 0 6px;font:15px/1.7 {FONT};color:{MUTED}">{_h(p.ne)}</p>' for p in mail.body)
    return en + ne


def _details(mail: Mail) -> str:
    if not mail.details:
        return ""
    rows = "".join(
        f'<tr><td align="left" style="padding:10px 18px;font:13px {FONT};color:{MUTED};border-bottom:1px solid {LINE}" '
        f'width="45%">{_h(_both(label))}</td>'
        f'<td align="right" style="padding:10px 18px;font:700 14px {FONT};color:{INK};border-bottom:1px solid {LINE}">'
        f"{_h(value)}</td></tr>"
        for label, value in mail.details
    )
    return (
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" '
        f'style="margin:22px 0 4px;background:{PAPER};border-radius:10px">{rows}</table>'
    )


def _button(mail: Mail) -> str:
    if not mail.button:
        return ""
    label, url = mail.button
    return (
        '<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:26px auto 14px">'
        f'<tr><td style="background:{PRIMARY};border-radius:10px">'
        f'<a href="{_h(url)}" style="display:inline-block;padding:15px 34px;font:700 16px/1 {FONT};color:{ON_PRIMARY};'
        f'text-decoration:none">{_h(_both(label))}</a></td></tr></table>'
        f'<p style="margin:0 0 6px;font:12px/1.6 {FONT};color:{SUBTLE};word-break:break-all">'
        "Or copy this link · वा यो लिङ्क कपी गर्नुहोस्<br>"
        f'<a href="{_h(url)}" style="color:{PRIMARY}">{_h(url)}</a></p>'
    )


def _note(mail: Mail) -> str:
    if not mail.note:
        return ""
    bg, ink = (ATTENTION_SOFT, ATTENTION_INK) if mail.warning else (PRIMARY_SOFT, PRIMARY)
    return (
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0 4px">'
        f'<tr><td align="center" style="background:{bg};border-radius:10px;padding:14px 18px;font:13px/1.7 {FONT};'
        f'color:{ink}">{_h(mail.note.en)}<br><span style="opacity:.85">{_h(mail.note.ne)}</span></td></tr></table>'
    )


def _footer(brand: Brand) -> str:
    lines = _contact_lines(brand)
    if not lines:
        return ""
    contact = f"{_h(lines[0].en)}<br>{_h(lines[0].ne)}"
    return (
        f'<div style="border-top:1px solid {LINE};padding-top:22px;font:13px/1.8 {FONT};color:{MUTED}">{contact}</div>'
    )


def render_html(brand: Brand, mail: Mail) -> str:
    return (
        '<!doctype html><html lang="en"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        '<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">'
        f"<title>{_h(mail.title.en)}</title></head>"
        f'<body style="margin:0;padding:0;background:{PAPER}">'
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{PAPER}">'
        '<tr><td align="center" style="padding:32px 12px">'
        f'<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;'
        f'background:{SURFACE};border-radius:16px;border:1px solid {LINE}">'
        # header: logo + brand name, separated from the content by a line
        f'<tr><td align="center" style="padding:34px 40px 26px;border-bottom:1px solid {LINE};font-family:{FONT}">'
        f'<img src="cid:{LOGO_CID}" width="56" height="56" alt="{_h(brand.app_name)}" '
        'style="display:block;margin:0 auto 14px;border:0">'
        f'<div style="font:700 20px/1.2 {FONT};color:{PRIMARY}">{_h(brand.app_name)}</div></td></tr>'
        # content
        f'<tr><td align="center" style="padding:36px 40px 8px;font-family:{FONT};color:{INK};text-align:center">'
        f'<h1 style="margin:0 0 6px;font:700 26px/1.3 {FONT};color:{INK}">{_h(mail.title.en)}</h1>'
        f'<h2 style="margin:0 0 20px;font:600 18px/1.4 {FONT};color:{MUTED}">{_h(mail.title.ne)}</h2>'
        f"{_paragraphs(mail)}{_details(mail)}{_button(mail)}{_note(mail)}</td></tr>"
        # footer
        f'<tr><td align="center" style="padding:24px 40px 36px;font-family:{FONT}">{_footer(brand)}</td></tr></table>'
        # under the card
        f'<div style="max-width:560px;padding:20px 16px 0;font:12px/1.8 {FONT};color:{SUBTLE};text-align:center">'
        f"{_h(TAGLINE_EN)} · {_h(TAGLINE_NE)}<br>{_h(COMPANY)} &nbsp;·&nbsp; "
        f'<a href="{WEBSITE}" style="color:{SUBTLE}">{_h(WEBSITE.removeprefix("https://"))}</a></div>'
        "</td></tr></table></body></html>"
    )


def render_mail(brand: Brand, mail: Mail) -> Rendered:
    return Rendered(
        subject=f"{mail.title.en} · {mail.title.ne}",
        text=render_text(brand, mail),
        html=render_html(brand, mail),
    )
