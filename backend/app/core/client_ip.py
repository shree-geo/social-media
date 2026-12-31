"""The visitor's address, for the activity log and for limits."""

import ipaddress

from fastapi import Request


def client_ip(request: Request) -> str | None:
    """Our Nginx always overwrites X-Real-IP. X-Forwarded-For can start with an address the visitor invented."""
    for raw in (request.headers.get("x-real-ip"), request.client.host if request.client else None):
        try:
            return str(ipaddress.ip_address(raw or ""))
        except ValueError:
            continue
    return None
