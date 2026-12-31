"""Sending one prepared message. SMTP works with any provider; tests swap in a recorder."""

import asyncio
import smtplib
import ssl
from email.message import EmailMessage
from typing import Protocol

from app.core.config import get_settings


class Transport(Protocol):
    async def send(self, message: EmailMessage) -> None: ...


class NotConfigured(Exception):
    """Email isn't set up on this server (no SMTP host or sender address)."""


class SmtpTransport:
    async def send(self, message: EmailMessage) -> None:
        settings = get_settings()
        if not settings.email_configured:
            raise NotConfigured("Email is not set up: SMTP_HOST and EMAIL_FROM are empty.")
        await asyncio.to_thread(self._send_blocking, message)

    @staticmethod
    def _send_blocking(message: EmailMessage) -> None:
        s = get_settings()
        context = ssl.create_default_context()
        if s.smtp_port == 465:  # implicit TLS
            server: smtplib.SMTP = smtplib.SMTP_SSL(s.smtp_host, s.smtp_port, timeout=20, context=context)
        else:
            server = smtplib.SMTP(s.smtp_host, s.smtp_port, timeout=20)
        with server:
            if s.smtp_port != 465 and s.smtp_use_tls:
                server.starttls(context=context)
            if s.smtp_username:
                server.login(s.smtp_username, s.smtp_password)
            server.send_message(message)


_transport: Transport = SmtpTransport()


def get_transport() -> Transport:
    return _transport


def set_transport(transport: Transport) -> None:
    """Tests and one-off scripts replace how mail leaves the building."""
    global _transport
    _transport = transport
