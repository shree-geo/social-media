"""An ended login session stops working at once, not when its 15-minute access token expires."""

import httpx
import pytest
from sqlalchemy.ext.asyncio import AsyncEngine

from tests.integration.helpers import ClientFactory, _admin_client, _create_tenant, _owner_session, _super_admin_plan

pytestmark = pytest.mark.integration


def _copy_cookies(source: httpx.AsyncClient, target: httpx.AsyncClient) -> None:
    for cookie in source.cookies.jar:
        if cookie.value is not None:
            target.cookies.set(cookie.name, cookie.value)


async def test_logout_ends_the_access_token_immediately(make_client: ClientFactory, platform_db: AsyncEngine) -> None:
    admin = await _admin_client(make_client, platform_db)
    created = await _create_tenant(admin, await _super_admin_plan(platform_db))
    owner = await _owner_session(make_client, created)
    assert (await owner.get("/api/v1/auth/me")).status_code == 200

    stolen = await make_client()  # someone who copied the cookies before the user logged out
    _copy_cookies(owner, stolen)
    assert (await stolen.get("/api/v1/auth/me")).status_code == 200

    assert (await owner.post("/api/v1/auth/logout")).status_code == 204

    assert (await stolen.get("/api/v1/auth/me")).status_code == 401


async def test_platform_login_reset_ends_the_owner_session(
    make_client: ClientFactory, platform_db: AsyncEngine
) -> None:
    admin = await _admin_client(make_client, platform_db)
    created = await _create_tenant(admin, await _super_admin_plan(platform_db))
    owner = await _owner_session(make_client, created)
    assert (await owner.get("/api/v1/auth/me")).status_code == 200

    reset = await admin.post(f"/api/v1/platform/tenants/{created['tenant_id']}/owner/reset-login")
    assert reset.status_code == 200, reset.text
    assert reset.json()["temporary_password"]  # the admin console shows this once, with the copy-paste message
    assert reset.json()["share_message"]

    assert (await owner.get("/api/v1/auth/me")).status_code == 401


async def test_platform_admin_logout_ends_the_admin_token(make_client: ClientFactory, platform_db: AsyncEngine) -> None:
    admin = await _admin_client(make_client, platform_db)
    stolen = await make_client()
    _copy_cookies(admin, stolen)
    assert (await stolen.get("/api/v1/platform/auth/me")).status_code == 200

    assert (await admin.post("/api/v1/platform/auth/logout")).status_code == 204

    assert (await stolen.get("/api/v1/platform/auth/me")).status_code == 401
