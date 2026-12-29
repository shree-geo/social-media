"""The emails we send: what each one says, in English and Nepali. How they look is in layout.py."""

from collections.abc import Callable
from typing import Any

from app.services.mail.layout import Brand, Mail, Rendered, Text, render_mail

Context = Brand
_Text = Text


def _layout(
    ctx: Context,
    *,
    title: Text,
    body: list[Text],
    button: tuple[Text, str] | None = None,
    note: Text | None = None,
    details: list[tuple[Text, str]] | None = None,
    warning: bool = True,
) -> Rendered:
    return render_mail(ctx, Mail(title, body, button, details or [], note, warning))


def _name(p: dict[str, Any]) -> str:
    return str(p.get("name") or "")


def setup_invite(p: dict[str, Any], ctx: Context) -> Rendered:
    n, b = _name(p), str(p.get("business") or "")
    return _layout(
        ctx,
        title=_Text(f"Set your password for {ctx.app_name}", f"{ctx.app_name} को पासवर्ड राख्नुहोस्"),
        body=[
            _Text(
                f"Hello {n}, your {ctx.app_name} account for {b} is ready.",
                f"नमस्ते {n}, {b} को लागि तपाईंको {ctx.app_name} खाता तयार छ।",
            ),
            _Text("Choose your own password to get started.", "सुरु गर्न आफ्नै पासवर्ड राख्नुहोस्।"),
        ],
        button=(_Text("Set my password", "पासवर्ड राख्नुहोस्"), str(p["link"])),
        note=_Text(
            f"This link works once and until {p['expires']}. If you weren't expecting it, ignore this email.",
            f"यो लिङ्क एक पटक मात्र, {p['expires']} सम्म चल्छ। अपेक्षित थिएन भने यो इमेल बेवास्ता गर्नुहोस्।",
        ),
    )


def password_reset(p: dict[str, Any], ctx: Context) -> Rendered:
    n = _name(p)
    return _layout(
        ctx,
        title=_Text("Reset your password", "पासवर्ड रिसेट गर्नुहोस्"),
        body=[
            _Text(
                f"Hello {n}, we got a request to reset your {ctx.app_name} password.",
                f"नमस्ते {n}, तपाईंको {ctx.app_name} पासवर्ड रिसेट गर्ने अनुरोध आयो।",
            ),
        ],
        button=(_Text("Choose a new password", "नयाँ पासवर्ड राख्नुहोस्"), str(p["link"])),
        note=_Text(
            "This link works once and for 1 hour. If you didn't ask for it, ignore this email: your password stays the same.",
            "यो लिङ्क एक पटक मात्र, १ घण्टासम्म चल्छ। तपाईंले माग्नुभएको होइन भने बेवास्ता गर्नुहोस्: पासवर्ड नबदलिने छ।",
        ),
    )


def verify_email(p: dict[str, Any], ctx: Context) -> Rendered:
    n = _name(p)
    return _layout(
        ctx,
        title=_Text("Confirm your email address", "आफ्नो इमेल ठेगाना पुष्टि गर्नुहोस्"),
        body=[
            _Text(
                f"Hello {n}, please confirm this is your email address for {ctx.app_name}.",
                f"नमस्ते {n}, यो {ctx.app_name} को लागि तपाईंकै इमेल हो भनी पुष्टि गर्नुहोस्।",
            ),
        ],
        button=(_Text("Confirm email", "इमेल पुष्टि गर्नुहोस्"), str(p["link"])),
        note=_Text("This link works once and for 3 days.", "यो लिङ्क एक पटक मात्र, ३ दिनसम्म चल्छ।"),
    )


def _notice(title: _Text, body: _Text, p: dict[str, Any], ctx: Context) -> Rendered:
    return _layout(
        ctx,
        title=title,
        body=[body],
        note=_Text(
            "If this wasn't you, contact us right away.",
            "यो तपाईंले गर्नुभएको होइन भने तुरुन्तै हामीलाई सम्पर्क गर्नुहोस्।",
        ),
        warning=False,
    )


def password_changed(p: dict[str, Any], ctx: Context) -> Rendered:
    n = _name(p)
    return _notice(
        _Text("Your password was changed", "तपाईंको पासवर्ड बदलियो"),
        _Text(
            f"Hello {n}, the password for your {ctx.app_name} account was just changed and you were signed out everywhere.",
            f"नमस्ते {n}, तपाईंको {ctx.app_name} खाताको पासवर्ड भर्खरै बदलियो र सबै ठाउँबाट साइन आउट गरियो।",
        ),
        p,
        ctx,
    )


def mfa_enabled(p: dict[str, Any], ctx: Context) -> Rendered:
    n = _name(p)
    return _notice(
        _Text("Two-step login turned on", "दुई-चरणे लगइन सुरु भयो"),
        _Text(
            f"Hello {n}, two-step login is now on for your {ctx.app_name} account.",
            f"नमस्ते {n}, तपाईंको {ctx.app_name} खातामा दुई-चरणे लगइन सुरु भयो।",
        ),
        p,
        ctx,
    )


def mfa_disabled(p: dict[str, Any], ctx: Context) -> Rendered:
    n = _name(p)
    return _notice(
        _Text("Two-step login turned off", "दुई-चरणे लगइन बन्द भयो"),
        _Text(
            f"Hello {n}, two-step login was turned off for your {ctx.app_name} account.",
            f"नमस्ते {n}, तपाईंको {ctx.app_name} खाताको दुई-चरणे लगइन बन्द गरियो।",
        ),
        p,
        ctx,
    )


def mfa_recovery_used(p: dict[str, Any], ctx: Context) -> Rendered:
    n = _name(p)
    left = int(p.get("left", 0))
    return _notice(
        _Text("A recovery code was used to sign in", "रिकभरी कोड प्रयोग गरेर साइन इन गरियो"),
        _Text(
            f"Hello {n}, a recovery code was used to sign in to your account. {left} codes are left.",
            f"नमस्ते {n}, तपाईंको खातामा रिकभरी कोड प्रयोग गरेर साइन इन गरियो। {left} कोड बाँकी छन्।",
        ),
        p,
        ctx,
    )


def mfa_reset(p: dict[str, Any], ctx: Context) -> Rendered:
    n = _name(p)
    return _notice(
        _Text("Your two-step login was reset", "तपाईंको दुई-चरणे लगइन रिसेट गरियो"),
        _Text(
            f"Hello {n}, your two-step login for {ctx.app_name} was reset by {p.get('by') or 'an administrator'}. You will be asked to set it up again.",
            f"नमस्ते {n}, {ctx.app_name} को दुई-चरणे लगइन {p.get('by') or 'प्रशासक'} ले रिसेट गर्नुभयो। तपाईंलाई फेरि सेटअप गर्न भनिनेछ।",
        ),
        p,
        ctx,
    )


_REMINDER = {
    "d15": (15, "in 15 days", "१५ दिनमा"),
    "d7": (7, "in 7 days", "७ दिनमा"),
    "d3": (3, "in 3 days", "३ दिनमा"),
    "d1": (1, "tomorrow", "भोलि"),
}


def renewal_reminder(p: dict[str, Any], ctx: Context) -> Rendered:
    n, b, when_date = _name(p), str(p.get("business") or ""), str(p.get("date") or "")
    kind = str(p.get("reminder"))
    trial = bool(p.get("trial"))
    what_en, what_ne = ("free trial", "निःशुल्क परीक्षण") if trial else ("package", "प्याकेज")
    if kind in _REMINDER:
        _, en, ne = _REMINDER[kind]
        title = _Text(f"Your {what_en} ends {en}", f"तपाईंको {what_ne} {ne} सकिन्छ")
        body = [
            _Text(
                f"Hello {n}, the {what_en} for {b} ends on {when_date}.",
                f"नमस्ते {n}, {b} को {what_ne} {when_date} मा सकिन्छ।",
            ),
            _Text(
                "Contact us to renew so your team keeps working without a break.",
                "टोली बिना रोकावट काम गरिरहोस् भनेर नवीकरणका लागि हामीलाई सम्पर्क गर्नुहोस्।",
            ),
        ]
    elif kind == "grace":
        days = int(p.get("grace_days", 7))
        title = _Text(
            f"Your {what_en} has ended: {days} days left to renew",
            f"तपाईंको {what_ne} सकियो: नवीकरणका लागि {days} दिन बाँकी",
        )
        body = [
            _Text(
                f"Hello {n}, the {what_en} for {b} ended on {when_date}. Everything still works for {days} more days.",
                f"नमस्ते {n}, {b} को {what_ne} {when_date} मा सकियो। थप {days} दिन सबै काम गर्छ।",
            ),
            _Text("Please renew before then to avoid a pause.", "रोकिनबाट बच्न त्यसअघि नवीकरण गर्नुहोस्।"),
        ]
    else:
        title = _Text(f"Your account is paused: {what_en} expired", f"तपाईंको खाता रोकियो: {what_ne} सकियो")
        body = [
            _Text(
                f"Hello {n}, the {what_en} for {b} expired and access is paused. Your data is safe.",
                f"नमस्ते {n}, {b} को {what_ne} सकियो र पहुँच रोकियो। तपाईंको डेटा सुरक्षित छ।",
            ),
            _Text(
                "Contact us to renew and continue where you left off.",
                "नवीकरण गरेर जहाँ छोडेको थियो त्यहीँबाट जारी राख्न हामीलाई सम्पर्क गर्नुहोस्।",
            ),
        ]
    return _layout(ctx, title=title, body=body)


_WEBSITE_REQUEST = {
    "contact": _Text("New message from the website", "वेबसाइटबाट नयाँ सन्देश"),
    "deletion": _Text("New request to delete data", "डाटा मेटाउने नयाँ अनुरोध"),
}


def website_request(p: dict[str, Any], ctx: Context) -> Rendered:
    """To our own team. No name, phone or message: those stay in the admin console."""
    return _layout(
        ctx,
        title=_WEBSITE_REQUEST[str(p["request"])],
        body=[
            _Text(
                "Someone sent it from the public website. Open the admin console to read it and answer.",
                "कसैले वेबसाइटबाट पठाउनुभएको हो। पढ्न र जवाफ दिन एडमिन कन्सोल खोल्नुहोस्।",
            ),
        ],
        button=(_Text("Open the request", "अनुरोध खोल्नुहोस्"), str(p["link"])),
        warning=False,
    )


REGISTRY: dict[str, Callable[[dict[str, Any], Context], Rendered]] = {
    "setup_invite": setup_invite,
    "password_reset": password_reset,
    "verify_email": verify_email,
    "password_changed": password_changed,
    "mfa_enabled": mfa_enabled,
    "mfa_disabled": mfa_disabled,
    "mfa_recovery_used": mfa_recovery_used,
    "mfa_reset": mfa_reset,
    "renewal_reminder": renewal_reminder,
    "website_request": website_request,
}


def render(kind: str, params: dict[str, Any], ctx: Context) -> Rendered:
    return REGISTRY[kind](params, ctx)
