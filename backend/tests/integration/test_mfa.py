"""Two-step login with an authenticator app."""

import httpx
import pytest
from sqlalchemy.ext.asyncio import AsyncEngine

from app.core.config import get_settings
from app.services import mfa
from tests.integration.conftest import Mailbox
from tests.integration.helpers import ADMIN_PASSWORD, ClientFactory, _platform_admin
from tests.integration.test_staff_management import PASSPHRASE, _add_staff, _owner

pytestmark = pytest.mark.integration


@pytest.fixture(autouse=True)
def _clock_stands_still(monkeypatch: pytest.MonkeyPatch) -> None:
    """A test must not cross into the next 30 seconds: "the same code" would then be another one."""
    real, step = mfa.current_step, mfa.current_step()
    monkeypatch.setattr(mfa, "current_step", lambda now=None: real(now) if now else step)


def _code(secret: str, ahead: int = 0) -> str:
    return mfa.code_for(secret, mfa.current_step() + ahead)


async def _turn_on(client: httpx.AsyncClient, prefix: str = "/api/v1/auth") -> tuple[str, list[str]]:
    setup = await client.post(f"{prefix}/mfa/setup")
    assert setup.status_code == 200, setup.text
    secret = setup.json()["secret"]
    assert setup.json()["otpauth_uri"].startswith("otpauth://totp/") and "<svg" in setup.json()["qr_svg"]
    enabled = await client.post(f"{prefix}/mfa/enable", json={"code": _code(secret)})
    assert enabled.status_code == 200, enabled.text
    codes = enabled.json()["recovery_codes"]
    assert len(codes) == 10
    return secret, codes


async def test_the_code_math_matches_the_standard() -> None:
    # RFC 6238 test vector (SHA-1, secret "12345678901234567890", time 59s → step 1) gives 94287082; we use 6 digits.
    import base64

    secret = base64.b32encode(b"12345678901234567890").decode().rstrip("=")
    assert mfa.code_for(secret, 1) == "287082"
    assert (
        mfa.matching_step(
            secret,
            "287082",
            after=None,
            now=__import__("datetime").datetime.fromtimestamp(59, __import__("datetime").UTC),
        )
        == 1
    )


async def test_owner_turns_it_on_then_needs_the_code_to_sign_in(
    make_client: ClientFactory, platform_db: AsyncEngine, mailbox: Mailbox
) -> None:
    owner, created, _ = await _owner(make_client, platform_db)
    email = str(created["owner_email"])
    secret, _ = await _turn_on(owner)
    await mailbox.flush()
    assert len(mailbox.to(email, "mfa_enabled")) == 1
    assert (await owner.get("/api/v1/auth/me")).json()["mfa_enabled"] is True
    assert (await owner.get("/api/v1/auth/mfa/status")).json()["recovery_codes_left"] == 10

    other = await make_client()
    first = await other.post("/api/v1/auth/login", json={"email": email, "password": PASSPHRASE})
    assert first.status_code == 200 and first.json()["mfa_required"] is True and first.json()["mfa_challenge"]
    assert (await other.get("/api/v1/auth/me")).status_code == 401  # no session until the code is checked
    challenge = first.json()["mfa_challenge"]

    # The code used to turn it on can't be used again; the next one works.
    replay = await other.post("/api/v1/auth/login/mfa", json={"challenge": challenge, "code": _code(secret)})
    assert replay.status_code == 401 and replay.json()["code"] == "mfa_code_invalid"
    ok = await other.post("/api/v1/auth/login/mfa", json={"challenge": challenge, "code": _code(secret, ahead=1)})
    assert ok.status_code == 200, ok.text
    assert (await other.get("/api/v1/auth/me")).status_code == 200


async def test_wrong_codes_lock_the_account_and_a_challenge_is_not_a_session(
    make_client: ClientFactory, platform_db: AsyncEngine
) -> None:
    owner, created, _ = await _owner(make_client, platform_db)
    email = str(created["owner_email"])
    await _turn_on(owner)
    other = await make_client()
    challenge = (await other.post("/api/v1/auth/login", json={"email": email, "password": PASSPHRASE})).json()[
        "mfa_challenge"
    ]
    codes = [
        (await other.post("/api/v1/auth/login/mfa", json={"challenge": challenge, "code": "000000"})).json()["code"]
        for _ in range(6)
    ]
    assert codes[:5] == ["mfa_code_invalid"] * 5 and codes[5] == "account_locked"

    junk = await other.post("/api/v1/auth/login/mfa", json={"challenge": "x" * 40, "code": "123456"})
    assert junk.status_code == 401 and junk.json()["code"] == "mfa_challenge_invalid"
    # A session token can't be used as a challenge, and a challenge can't open the app.
    assert (await other.get("/api/v1/users")).status_code == 401


async def test_recovery_codes_work_once_and_raise_a_warning_email(
    make_client: ClientFactory, platform_db: AsyncEngine, mailbox: Mailbox
) -> None:
    owner, created, _ = await _owner(make_client, platform_db)
    email = str(created["owner_email"])
    _, recovery = await _turn_on(owner)
    other = await make_client()

    async def sign_in(code: str) -> httpx.Response:
        challenge = (await other.post("/api/v1/auth/login", json={"email": email, "password": PASSPHRASE})).json()[
            "mfa_challenge"
        ]
        return await other.post("/api/v1/auth/login/mfa", json={"challenge": challenge, "recovery_code": code})

    assert (await sign_in(recovery[0])).status_code == 200
    assert (await sign_in(recovery[0])).status_code == 401  # used
    assert (await sign_in(recovery[1].upper().replace("-", " "))).status_code == 200  # forgiving about format
    await mailbox.flush()
    assert len(mailbox.to(email, "mfa_recovery_used")) == 2
    assert (await owner.get("/api/v1/auth/mfa/status")).json()["recovery_codes_left"] == 8


async def test_turning_it_off_needs_password_and_a_code_and_new_recovery_codes_replace_old(
    make_client: ClientFactory, platform_db: AsyncEngine, mailbox: Mailbox
) -> None:
    owner, created, _ = await _owner(make_client, platform_db)
    email = str(created["owner_email"])
    secret, old_codes = await _turn_on(owner)

    wrong_password = await owner.post(
        "/api/v1/auth/mfa/disable", json={"password": "nope nope nope", "code": _code(secret, 1)}
    )
    assert wrong_password.status_code == 401
    renewed = await owner.post(
        "/api/v1/auth/mfa/recovery-codes", json={"password": PASSPHRASE, "code": _code(secret, 1)}
    )
    assert renewed.status_code == 200 and set(renewed.json()["recovery_codes"]).isdisjoint(old_codes)

    off = await owner.post(
        "/api/v1/auth/mfa/disable", json={"password": PASSPHRASE, "recovery_code": renewed.json()["recovery_codes"][0]}
    )
    assert off.status_code == 204, off.text
    await mailbox.flush()
    assert len(mailbox.to(email, "mfa_disabled")) == 1
    other = await make_client()
    assert (await other.post("/api/v1/auth/login", json={"email": email, "password": PASSPHRASE})).json()[
        "mfa_required"
    ] is False


async def test_an_owner_can_reset_a_teammates_two_step_login_but_not_vice_versa(
    make_client: ClientFactory, platform_db: AsyncEngine, mailbox: Mailbox
) -> None:
    owner, _, _ = await _owner(make_client, platform_db)
    user_id, email, staff = await _add_staff(owner, make_client, "SALES")
    await _turn_on(staff)

    sales_id = (await owner.get("/api/v1/users")).json()
    owner_id = next(u["user_id"] for u in sales_id if u["email"] != email)
    assert (await staff.post(f"/api/v1/users/{owner_id}/reset-mfa")).status_code == 403  # staff can't manage people

    assert (await owner.post(f"/api/v1/users/{user_id}/reset-mfa")).status_code == 204
    await mailbox.flush()
    assert len(mailbox.to(email, "mfa_reset")) == 1
    assert (await staff.get("/api/v1/auth/me")).status_code == 401  # their sessions ended
    fresh = await make_client()
    assert (await fresh.post("/api/v1/auth/login", json={"email": email, "password": PASSPHRASE})).json()[
        "mfa_required"
    ] is False
    assert (await owner.post(f"/api/v1/users/{owner_id}/reset-mfa")).status_code == 409  # not your own, here


async def test_platform_team_must_set_up_before_using_the_console_and_cannot_turn_it_off(
    make_client: ClientFactory, platform_db: AsyncEngine, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(get_settings(), "platform_mfa_required", True)
    email = await _platform_admin(platform_db)
    admin = await make_client()
    assert (
        await admin.post("/api/v1/platform/auth/login", json={"email": email, "password": ADMIN_PASSWORD})
    ).status_code == 200

    me = await admin.get("/api/v1/platform/auth/me")
    assert me.status_code == 200 and me.json()["mfa_required"] is True and me.json()["mfa_enabled"] is False
    blocked = await admin.get("/api/v1/platform/plans")
    assert blocked.status_code == 403 and blocked.json()["code"] == "mfa_setup_required"

    secret, _ = await _turn_on(admin, "/api/v1/platform/auth")
    assert (await admin.get("/api/v1/platform/plans")).status_code == 200  # same session, now allowed
    off = await admin.post(
        "/api/v1/platform/auth/mfa/disable", json={"password": ADMIN_PASSWORD, "code": _code(secret, 1)}
    )
    assert off.status_code == 403

    again = await make_client()
    first = await again.post("/api/v1/platform/auth/login", json={"email": email, "password": ADMIN_PASSWORD})
    assert first.json()["mfa_required"] is True
    done = await again.post(
        "/api/v1/platform/auth/login/mfa", json={"challenge": first.json()["mfa_challenge"], "code": _code(secret, 1)}
    )
    assert done.status_code == 200 and (await again.get("/api/v1/platform/plans")).status_code == 200


async def test_a_tenant_challenge_cannot_finish_a_platform_login(
    make_client: ClientFactory, platform_db: AsyncEngine
) -> None:
    owner, created, _ = await _owner(make_client, platform_db)
    await _turn_on(owner)
    other = await make_client()
    challenge = (
        await other.post("/api/v1/auth/login", json={"email": created["owner_email"], "password": PASSPHRASE})
    ).json()["mfa_challenge"]
    wrong_door = await other.post("/api/v1/platform/auth/login/mfa", json={"challenge": challenge, "code": "123456"})
    assert wrong_door.status_code == 401 and wrong_door.json()["code"] == "mfa_challenge_invalid"
