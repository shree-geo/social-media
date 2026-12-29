"""The visitor's address comes from our Nginx, never from a header the visitor can write."""

import pytest
from fastapi import Request

from app.core.client_ip import client_ip


@pytest.mark.parametrize(
    ("headers", "peer", "expected"),
    [
        ({"x-real-ip": "198.51.100.7", "x-forwarded-for": "203.0.113.99, 198.51.100.7"}, "172.24.0.5", "198.51.100.7"),
        ({"x-real-ip": "2001:DB8::1"}, "172.24.0.5", "2001:db8::1"),
        ({"x-forwarded-for": "203.0.113.99"}, "172.24.0.5", "172.24.0.5"),  # invented, and no Nginx in front
        ({"x-real-ip": "not an address"}, "172.24.0.5", "172.24.0.5"),
        ({}, "testclient", None),  # the log's column takes only real addresses
        ({}, None, None),
    ],
)
def test_client_ip(headers: dict[str, str], peer: str | None, expected: str | None) -> None:
    scope = {
        "type": "http",
        "headers": [(k.encode(), v.encode()) for k, v in headers.items()],
        "client": (peer, 1) if peer else None,
    }
    assert client_ip(Request(scope)) == expected
