"""The ready-to-paste WhatsApp message with a person's set-your-password link (ONBOARDING_AND_CHANNEL_SETUP.md §3.2)."""

from datetime import datetime

from app.core.config import get_settings
from app.schemas.platform import LoginDetailsOut


def share_message(*, app_name: str, full_name: str, email: str, setup_link: str, expires_at: datetime) -> str:
    expires = expires_at.strftime("%Y-%m-%d")
    return (
        f"Hello {full_name}! Your {app_name} account is ready.\n"
        f"Choose your password here: {setup_link}\n"
        f"Your login email: {email}\n"
        f"The link works once, until {expires}.\n"
        "\n"
        f"नमस्ते {full_name}! तपाईंको {app_name} खाता तयार छ।\n"
        f"आफ्नो पासवर्ड यहाँ राख्नुहोस्: {setup_link}\n"
        f"लगइन इमेल: {email}\n"
        f"यो लिङ्क एक पटक मात्र, {expires} सम्म चल्छ।"
    )


def login_details_out(details: object, full_name: str) -> LoginDetailsOut:
    """What the team sees once after creating or resetting a login."""
    from app.services.users import LoginDetails

    assert isinstance(details, LoginDetails)
    settings = get_settings()
    message = None
    if details.setup_link and details.expires_at:
        message = share_message(
            app_name=settings.app_name,
            full_name=full_name,
            email=details.email,
            setup_link=details.setup_link,
            expires_at=details.expires_at,
        )
    return LoginDetailsOut(
        login_url=f"{settings.app_base_url}/login",
        email=details.email,
        setup_link=details.setup_link,
        expires_at=details.expires_at,
        share_message=message,
        email_sent=details.email_id is not None,
    )
