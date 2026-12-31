"""One-time links sent to a person: set your password (invite), reset it, confirm your email.

Only the hash of each link's token is stored. A link works once; asking for a new one of the same
kind cancels the old one. Setting or resetting a password ends every login session of that person.
"""

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Literal

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.database import set_tenant_context
from app.core.exceptions import AppError
from app.core.security import (
    generate_opaque_token,
    hash_password,
    hash_token,
    password_problems,
)
from app.models import AuthToken, PlatformUser, RefreshToken, User
from app.services import audit
from app.services.audit import RequestInfo
from app.services.mail import outbox

Purpose = Literal["invite", "password_reset", "verify_email"]
Realm = Literal["user", "platform_user"]
Account = User | PlatformUser

TTL: dict[str, timedelta] = {
    "invite": timedelta(days=7),
    "password_reset": timedelta(hours=1),
    "verify_email": timedelta(days=3),
}
RESETS_PER_HOUR = 3

_PATH = {
    ("user", "invite"): "/set-password",
    ("user", "password_reset"): "/reset-password",
    ("user", "verify_email"): "/verify-email",
    ("platform_user", "invite"): "/admin/set-password",
    ("platform_user", "password_reset"): "/admin/reset-password",
}


class LinkInvalid(AppError):
    status, code, title = 400, "link_invalid", "This link has expired or was already used. Ask for a new one."


class PasswordRejected(AppError):
    status, code, title = 422, "password_rejected", "Choose a different password"


@dataclass(frozen=True)
class Link:
    token: str
    url: str
    expires_at: datetime


def url_for(realm: Realm, purpose: Purpose, token: str) -> str:
    return f"{get_settings().app_base_url.rstrip('/')}{_PATH[(realm, purpose)]}?token={token}"


def _realm(account: Account) -> Realm:
    return "platform_user" if isinstance(account, PlatformUser) else "user"


async def issue(session: AsyncSession, account: Account, purpose: Purpose, *, sent_by_email: bool = False) -> Link:
    """A fresh link; any earlier unused link of this kind for the person stops working."""
    realm = _realm(account)
    now = datetime.now(UTC)
    await session.execute(
        update(AuthToken)
        .where(
            AuthToken.subject_type == realm,
            AuthToken.subject_id == account.id,
            AuthToken.purpose == purpose,
            AuthToken.used_at.is_(None),
        )
        .values(used_at=now)
    )
    token = generate_opaque_token()
    expires = now + TTL[purpose]
    session.add(
        AuthToken(
            subject_type=realm,
            subject_id=account.id,
            purpose=purpose,
            token_hash=hash_token(token),
            expires_at=expires,
            sent_by_email=sent_by_email,
        )
    )
    await session.flush()
    return Link(token, url_for(realm, purpose, token), expires)


async def mark_emailed(session: AsyncSession, link: Link) -> None:
    await session.execute(
        update(AuthToken).where(AuthToken.token_hash == hash_token(link.token)).values(sent_by_email=True)
    )


async def recent_count(session: AsyncSession, account: Account, purpose: Purpose, *, within: timedelta) -> int:
    return (
        await session.execute(
            select(func.count())
            .select_from(AuthToken)
            .where(
                AuthToken.subject_type == _realm(account),
                AuthToken.subject_id == account.id,
                AuthToken.purpose == purpose,
                AuthToken.created_at > datetime.now(UTC) - within,
            )
        )
    ).scalar_one()


async def lookup(
    session: AsyncSession, token: str, realm: Realm, purposes: tuple[Purpose, ...], *, lock: bool = False
) -> tuple[AuthToken, Account] | None:
    query = select(AuthToken).where(
        AuthToken.token_hash == hash_token(token),
        AuthToken.subject_type == realm,
        AuthToken.purpose.in_(purposes),
        AuthToken.used_at.is_(None),
        AuthToken.expires_at > datetime.now(UTC),
    )
    row = (await session.execute(query.with_for_update() if lock else query)).scalar_one_or_none()
    if row is None:
        return None
    account: Account | None = await session.get(PlatformUser if realm == "platform_user" else User, row.subject_id)
    if account is None or not account.is_active or (isinstance(account, User) and account.deleted_at):
        return None
    return row, account


async def _end_sessions(session: AsyncSession, account: Account) -> None:
    await session.execute(
        update(RefreshToken)
        .where(
            RefreshToken.subject_type == _realm(account),
            RefreshToken.subject_id == account.id,
            RefreshToken.revoked_at.is_(None),
        )
        .values(revoked_at=datetime.now(UTC))
    )


async def set_password(
    session: AsyncSession,
    *,
    realm: Realm,
    token: str,
    new_password: str,
    purposes: tuple[Purpose, ...],
    request: RequestInfo,
) -> tuple[Account, uuid.UUID | None]:
    """Redeem an invite or reset link. Returns the person and the id of any email that was queued."""
    found = await lookup(session, token, realm, purposes, lock=True)
    if found is None:
        raise LinkInvalid()
    row, account = found
    if problems := password_problems(new_password, email=account.email):
        raise PasswordRejected(" ".join(problems), problems=problems)

    now = datetime.now(UTC)
    account.password_hash = hash_password(new_password)
    account.must_change_password = False
    account.temp_password_expires_at = None
    account.password_changed_at = now
    account.failed_login_count = 0
    account.locked_until = None
    # Opening a link that only reached the inbox proves the email address is theirs.
    emailed = row.purpose == "password_reset" or row.sent_by_email
    if isinstance(account, User) and emailed and account.email_verified_at is None:
        account.email_verified_at = now
    await session.execute(
        update(AuthToken)
        .where(
            AuthToken.subject_type == realm,
            AuthToken.subject_id == account.id,
            AuthToken.purpose.in_(("invite", "password_reset")),
            AuthToken.used_at.is_(None),
        )
        .values(used_at=now)
    )
    await _end_sessions(session, account)
    from app.services.auth import memberships_for

    tenant_ids: list[uuid.UUID | None] = [None]
    if isinstance(account, User):
        tenant_ids = [m.tenant_id for m in await memberships_for(session, account.id)] or [None]
    for tenant_id in tenant_ids:  # each business sees that its own team member set a password
        if tenant_id is not None:
            await set_tenant_context(session, tenant_id)
        await audit.record(
            session,
            action="PASSWORD_RESET" if row.purpose == "password_reset" else "PASSWORD_CHANGED",
            actor_type=realm,
            actor_id=account.id,
            tenant_id=tenant_id,
            resource_type=realm,
            resource_id=account.id,
            after={"how": row.purpose},
            request=request,
        )

    email_id: uuid.UUID | None = None
    if row.purpose == "password_reset":
        email_id = await outbox.queue(
            session,
            kind="password_changed",
            to_email=account.email,
            to_name=account.full_name,
            params={"name": account.full_name},
        )
    elif isinstance(account, User) and account.email_verified_at is None:
        verify = await issue(session, account, "verify_email", sent_by_email=True)
        email_id = await outbox.queue(
            session,
            kind="verify_email",
            to_email=account.email,
            to_name=account.full_name,
            params={"name": account.full_name, "link": verify.url},
        )
    return account, email_id


async def request_reset(session: AsyncSession, *, account: Account | None, request: RequestInfo) -> uuid.UUID | None:
    """Queue a reset email if this is a real, active person. The caller answers the same way either way."""
    if account is None or not account.is_active:
        return None
    if await recent_count(session, account, "password_reset", within=timedelta(hours=1)) >= RESETS_PER_HOUR:
        return None
    link = await issue(session, account, "password_reset", sent_by_email=True)
    await audit.record(
        session,
        action="PASSWORD_RESET_REQUESTED",
        actor_type=_realm(account),
        actor_id=account.id,
        tenant_id=None,
        resource_type=_realm(account),
        resource_id=account.id,
        request=request,
    )
    return await outbox.queue(
        session,
        kind="password_reset",
        to_email=account.email,
        to_name=account.full_name,
        params={"name": account.full_name, "link": link.url},
    )


async def verify_email(session: AsyncSession, *, token: str, request: RequestInfo) -> User:
    found = await lookup(session, token, "user", ("verify_email",), lock=True)
    if found is None:
        raise LinkInvalid()
    row, account = found
    assert isinstance(account, User)
    now = datetime.now(UTC)
    row.used_at = now
    if account.email_verified_at is None:
        account.email_verified_at = now
        await audit.record(
            session,
            action="EMAIL_VERIFIED",
            actor_type="user",
            actor_id=account.id,
            tenant_id=None,
            resource_type="user",
            resource_id=account.id,
            request=request,
        )
    return account
