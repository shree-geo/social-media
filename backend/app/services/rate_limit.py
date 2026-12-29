"""Small per-hour limits for endpoints that anyone can call (ARCHITECTURE.md §21). Counted in Redis.

When Redis is down the request is let through: Nginx still limits each address, and a form that a
person needs must not stop working because a counter is away.
"""

import hashlib
import hmac
import ipaddress
from datetime import timedelta

from fastapi import Request
from redis.asyncio import Redis

from app.core.config import get_settings
from app.core.exceptions import RateLimited
from app.core.logging import get_logger

log = get_logger(__name__)

WINDOW = timedelta(hours=1)
_TIMEOUT = 1.0  # seconds: a slow Redis must not hold up the form


def client_address(request: Request) -> str:
    """Who is calling. Our Nginx always overwrites X-Real-IP; X-Forwarded-For can start with an invented address."""
    raw = request.headers.get("x-real-ip") or (request.client.host if request.client else "")
    try:
        address = ipaddress.ip_address(raw)
    except ValueError:
        return raw
    if address.version == 6:  # one home or phone gets a whole /64, so count that as one caller
        return str(ipaddress.ip_network((address, 64), strict=False))
    return raw


def _key(scope: str, who: str) -> str:
    """Hashed with our secret, so no address or phone number is readable in Redis."""
    digest = hmac.new(get_settings().jwt_secret.encode(), f"{scope}|{who}".encode(), hashlib.sha256).hexdigest()
    return f"limit:{scope}:{digest[:32]}"


async def check(scope: str, who: str, *, limit: int) -> None:
    """Count one use; more than ``limit`` within an hour of the first raises :class:`RateLimited`."""
    key = _key(scope, who)
    client = Redis.from_url(str(get_settings().redis_url), socket_timeout=_TIMEOUT, socket_connect_timeout=_TIMEOUT)
    try:
        async with client.pipeline(transaction=True) as pipe:
            pipe.set(key, 0, ex=int(WINDOW.total_seconds()), nx=True)
            pipe.incr(key)
            used = int((await pipe.execute())[1])
    except Exception as exc:
        log.warning("rate_limit_unavailable", scope=scope, error=type(exc).__name__)
        return
    finally:
        await client.aclose()
    if used > limit:
        log.info("rate_limited", scope=scope)
        raise RateLimited()
