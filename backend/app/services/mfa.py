"""Two-step login with an authenticator app (TOTP, RFC 6238) and one-time recovery codes.

* The secret is stored sealed (encrypted); a person is "enrolling" while a secret exists but ``mfa_enabled_at`` is empty.
* A code can be used once: the step number of the last accepted code is remembered, so a code that was
  watched over a shoulder or intercepted cannot be replayed within its 30 seconds.
* Wrong codes count towards the same lockout as wrong passwords.
"""

import base64
import hashlib
import hmac
import io
import re
import secrets
import struct
import uuid
from datetime import UTC, datetime, timedelta
from urllib.parse import quote

import jwt
import segno
from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.crypto import seal, unseal
from app.core.exceptions import AppError, Conflict
from app.core.security import JWT_ALGORITHM, hash_token, verify_password
from app.models import MfaRecoveryCode, PlatformUser, RefreshToken, User
from app.services import audit
from app.services.audit import RequestInfo
from app.services.brand_colors import INK
from app.services.mail import outbox

Account = User | PlatformUser

STEP_SECONDS = 30
DIGITS = 6
WINDOW = 1  # also accept the code from one step before or after, for clock drift
RECOVERY_CODES = 10
CHALLENGE_TTL = timedelta(minutes=5)
MAX_FAILED = 5
LOCKOUT = timedelta(minutes=15)
_CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"


class MfaCodeInvalid(AppError):
    status, code, title = 401, "mfa_code_invalid", "That code is not right. Check your authenticator app and try again."


class MfaChallengeInvalid(AppError):
    status, code, title = 401, "mfa_challenge_invalid", "This sign-in took too long. Sign in again."


class MfaLocked(AppError):
    status, code, title = 423, "account_locked", "Too many failed attempts. Try again in 15 minutes."


class MfaSetupRequired(AppError):
    status, code, title = 403, "mfa_setup_required", "Set up two-step login first"


def _kind(account: Account) -> str:
    return "platform_user" if isinstance(account, PlatformUser) else "user"


def _aad(account: Account) -> bytes:
    return f"mfa|{_kind(account)}|{account.id}".encode()


# --- the one-time code itself ------------------------------------------------------------


def new_secret() -> str:
    return base64.b32encode(secrets.token_bytes(20)).decode().rstrip("=")


def _decode(secret: str) -> bytes:
    return base64.b32decode(secret + "=" * (-len(secret) % 8))


def code_for(secret: str, step: int) -> str:
    digest = hmac.new(_decode(secret), struct.pack(">Q", step), hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    number = (struct.unpack(">I", digest[offset : offset + 4])[0] & 0x7FFFFFFF) % 10**DIGITS
    return f"{number:0{DIGITS}d}"


def current_step(now: datetime | None = None) -> int:
    return int((now or datetime.now(UTC)).timestamp()) // STEP_SECONDS


def matching_step(secret: str, code: str, *, after: int | None, now: datetime | None = None) -> int | None:
    """The step this code belongs to, or None. Steps at or before ``after`` were already used."""
    cleaned = code.replace(" ", "")
    if len(cleaned) != DIGITS or not cleaned.isdigit():
        return None
    now_step = current_step(now)
    for step in range(now_step - WINDOW, now_step + WINDOW + 1):
        if hmac.compare_digest(code_for(secret, step), cleaned) and (after is None or step > after):
            return step
    return None


def provisioning_uri(secret: str, email: str) -> str:
    issuer = get_settings().app_name
    return f"otpauth://totp/{quote(issuer)}:{quote(email)}?secret={secret}&issuer={quote(issuer)}&digits={DIGITS}&period={STEP_SECONDS}"


def qr_svg(uri: str) -> str:
    out = io.BytesIO()
    segno.make(uri, error="m").save(out, kind="svg", scale=5, border=2, dark=INK, xmldecl=False, svgns=True)
    svg = out.getvalue().decode()
    # Without a viewBox the browser can only crop the image, never shrink it to fit its box.
    return re.sub(r'width="(\d+)" height="(\d+)"', r'viewBox="0 0 \1 \2"', svg, count=1)


# --- helpers over an account -----------------------------------------------------------


def secret_of(account: Account) -> str | None:
    return unseal(account.mfa_secret_enc, _aad(account)).decode() if account.mfa_secret_enc else None


def is_enabled(account: Account) -> bool:
    return account.mfa_enabled_at is not None


async def recovery_left(session: AsyncSession, account: Account) -> int:
    return (
        await session.execute(
            select(func.count())
            .select_from(MfaRecoveryCode)
            .where(
                MfaRecoveryCode.subject_type == _kind(account),
                MfaRecoveryCode.subject_id == account.id,
                MfaRecoveryCode.used_at.is_(None),
            )
        )
    ).scalar_one()


def _normalise_recovery(code: str) -> str:
    return code.strip().lower().replace(" ", "").replace("-", "")


async def _new_recovery_codes(session: AsyncSession, account: Account) -> list[str]:
    await session.execute(
        delete(MfaRecoveryCode).where(
            MfaRecoveryCode.subject_type == _kind(account), MfaRecoveryCode.subject_id == account.id
        )
    )
    codes = ["".join(secrets.choice(_CODE_ALPHABET) for _ in range(10)) for _ in range(RECOVERY_CODES)]
    session.add_all(
        MfaRecoveryCode(subject_type=_kind(account), subject_id=account.id, code_hash=hash_token(c)) for c in codes
    )
    return [f"{c[:5]}-{c[5:]}" for c in codes]


def _note_failure(account: Account) -> None:
    account.failed_login_count += 1
    if account.failed_login_count >= MAX_FAILED:
        account.locked_until = datetime.now(UTC) + LOCKOUT
        account.failed_login_count = 0


def locked(account: Account) -> bool:
    return bool(account.locked_until and account.locked_until > datetime.now(UTC))


async def check_code(
    session: AsyncSession, account: Account, *, code: str | None = None, recovery_code: str | None = None
) -> str:
    """Accept an authenticator code or a recovery code. Returns "totp" or "recovery"; raises if wrong or locked.

    A wrong answer is counted here and the caller must commit it (the app commits before raising).
    """
    if locked(account):
        raise MfaLocked()
    if code:
        secret = secret_of(account)
        step = matching_step(secret, code, after=account.mfa_last_step) if secret else None
        if step is not None:
            account.mfa_last_step = step
            account.failed_login_count = 0
            return "totp"
    elif recovery_code:
        row = (
            await session.execute(
                select(MfaRecoveryCode)
                .where(
                    MfaRecoveryCode.subject_type == _kind(account),
                    MfaRecoveryCode.subject_id == account.id,
                    MfaRecoveryCode.code_hash == hash_token(_normalise_recovery(recovery_code)),
                    MfaRecoveryCode.used_at.is_(None),
                )
                .with_for_update()
            )
        ).scalar_one_or_none()
        if row is not None:
            row.used_at = datetime.now(UTC)
            account.failed_login_count = 0
            return "recovery"
    _note_failure(account)
    raise MfaCodeInvalid()


# --- sign-in challenge ---------------------------------------------------------------------


def make_challenge(account: Account, tenant_id: uuid.UUID | None) -> str:
    now = datetime.now(UTC)
    payload = {
        "typ": "mfa_challenge",
        "sub": str(account.id),
        "st": _kind(account),
        "tid": str(tenant_id) if tenant_id else None,
        "iat": int(now.timestamp()),
        "exp": int((now + CHALLENGE_TTL).timestamp()),
    }
    return jwt.encode(payload, get_settings().jwt_secret, algorithm=JWT_ALGORITHM)


def read_challenge(token: str, expected_kind: str) -> tuple[uuid.UUID, uuid.UUID | None]:
    try:
        payload = jwt.decode(token, get_settings().jwt_secret, algorithms=[JWT_ALGORITHM], options={"require": ["exp"]})
        if payload.get("typ") != "mfa_challenge" or payload.get("st") != expected_kind:
            raise MfaChallengeInvalid()
        return uuid.UUID(payload["sub"]), (uuid.UUID(payload["tid"]) if payload.get("tid") else None)
    except (jwt.PyJWTError, ValueError, KeyError) as exc:
        raise MfaChallengeInvalid() from exc


# --- turning it on and off -----------------------------------------------------------------


async def _audit(session: AsyncSession, account: Account, action: str, request: RequestInfo, **after: object) -> None:
    kind: audit.ActorType = "platform_user" if isinstance(account, PlatformUser) else "user"
    from app.core.database import set_tenant_context
    from app.services.auth import memberships_for

    tenants: list[uuid.UUID | None] = [None]
    if isinstance(account, User):
        tenants = [m.tenant_id for m in await memberships_for(session, account.id)] or [None]
    for tenant_id in tenants:
        if tenant_id is not None:
            await set_tenant_context(session, tenant_id)
        await audit.record(
            session,
            action=action,
            actor_type=kind,
            actor_id=account.id,
            tenant_id=tenant_id,
            resource_type=_kind(account),
            resource_id=account.id,
            after=dict(after) or None,
            request=request,
        )


async def _tell(session: AsyncSession, account: Account, kind: str, **params: object) -> uuid.UUID | None:
    return await outbox.queue(
        session,
        kind=kind,
        to_email=account.email,
        to_name=account.full_name,
        params={"name": account.full_name, **params},
    )


async def begin_enrolment(session: AsyncSession, account: Account) -> tuple[str, str]:
    """Make a fresh secret (replacing any half-finished one). Returns (secret, otpauth uri)."""
    if is_enabled(account):
        raise Conflict("Two-step login is already on.", code="mfa_already_enabled")
    secret = new_secret()
    account.mfa_secret_enc = seal(secret.encode(), _aad(account))
    account.mfa_last_step = None
    return secret, provisioning_uri(secret, account.email)


async def finish_enrolment(
    session: AsyncSession, account: Account, *, code: str, request: RequestInfo
) -> tuple[list[str], uuid.UUID | None]:
    secret = secret_of(account)
    if is_enabled(account) or secret is None:
        raise Conflict("Start the setup again.", code="mfa_not_started")
    step = matching_step(secret, code, after=None)
    if step is None:
        raise MfaCodeInvalid()
    account.mfa_last_step = step
    account.mfa_enabled_at = datetime.now(UTC)
    codes = await _new_recovery_codes(session, account)
    await _audit(session, account, "MFA_ENABLED", request)
    return codes, await _tell(session, account, "mfa_enabled")


async def _verify_sensitive(
    session: AsyncSession, account: Account, *, password: str, code: str | None, recovery_code: str | None
) -> str:
    if not verify_password(account.password_hash, password):
        _note_failure(account)
        raise MfaCodeInvalid("That password or code is not right.")
    return await check_code(session, account, code=code, recovery_code=recovery_code)


async def disable(
    session: AsyncSession,
    account: Account,
    *,
    password: str,
    code: str | None,
    recovery_code: str | None,
    request: RequestInfo,
) -> uuid.UUID | None:
    await _verify_sensitive(session, account, password=password, code=code, recovery_code=recovery_code)
    await _clear(session, account)
    await _audit(session, account, "MFA_DISABLED", request)
    return await _tell(session, account, "mfa_disabled")


async def regenerate_recovery_codes(
    session: AsyncSession,
    account: Account,
    *,
    password: str,
    code: str | None,
    recovery_code: str | None,
    request: RequestInfo,
) -> list[str]:
    await _verify_sensitive(session, account, password=password, code=code, recovery_code=recovery_code)
    codes = await _new_recovery_codes(session, account)
    await _audit(session, account, "MFA_RECOVERY_CODES_RENEWED", request)
    return codes


async def _clear(session: AsyncSession, account: Account) -> None:
    account.mfa_secret_enc = None
    account.mfa_enabled_at = None
    account.mfa_last_step = None
    await session.execute(
        delete(MfaRecoveryCode).where(
            MfaRecoveryCode.subject_type == _kind(account), MfaRecoveryCode.subject_id == account.id
        )
    )


async def admin_reset(
    session: AsyncSession,
    target: Account,
    *,
    by_name: str,
    actor_type: audit.ActorType,
    actor_id: uuid.UUID | None,
    tenant_id: uuid.UUID | None,
    request: RequestInfo,
) -> uuid.UUID | None:
    """For someone who lost their phone and recovery codes: clear it and end their sessions."""
    await _clear(session, target)
    await session.execute(
        update(RefreshToken)
        .where(
            RefreshToken.subject_type == _kind(target),
            RefreshToken.subject_id == target.id,
            RefreshToken.revoked_at.is_(None),
        )
        .values(revoked_at=datetime.now(UTC))
    )
    await audit.record(
        session,
        action="MFA_RESET",
        actor_type=actor_type,
        actor_id=actor_id,
        tenant_id=tenant_id,
        resource_type=_kind(target),
        resource_id=target.id,
        request=request,
    )
    return await _tell(session, target, "mfa_reset", by=by_name)


async def note_recovery_used(session: AsyncSession, account: Account, request: RequestInfo) -> uuid.UUID | None:
    await _audit(session, account, "MFA_RECOVERY_USED", request)
    return await _tell(session, account, "mfa_recovery_used", left=await recovery_left(session, account))
