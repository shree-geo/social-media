"""Creating tenant users: each new person gets a set-your-password link (ONBOARDING_AND_CHANNEL_SETUP.md §3).

Used by the platform console (tenant Owner) and by tenant Owners/Admins (staff).
"""

import secrets
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime

from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import platform_sessionmaker
from app.core.exceptions import AppError, Conflict, Forbidden, NotFound
from app.core.security import hash_password
from app.models import MembershipRole, RefreshToken, Role, Tenant, TenantMembership, User
from app.services import account_links, audit
from app.services.audit import ActorType, RequestInfo
from app.services.mail import outbox


class InvalidRole(AppError):
    status, code, title = 422, "invalid_role", "Unknown role"


@dataclass(frozen=True)
class LoginDetails:
    """Shown once to whoever created the login; only the link's hash is stored."""

    user_id: uuid.UUID
    email: str
    setup_link: str | None  # None when an existing account was linked
    expires_at: datetime | None
    email_id: uuid.UUID | None = None  # the invite email, if one was queued (dispatch it after commit)


async def _system_role(session: AsyncSession, code: str) -> Role:
    role = (await session.execute(select(Role).where(Role.tenant_id.is_(None), Role.code == code))).scalar_one_or_none()
    if role is None:
        raise InvalidRole(f"Unknown role {code}")
    return role


def _unusable_password_hash() -> str:
    """Nobody knows this password: the person sets their own through the link."""
    return hash_password(secrets.token_urlsafe(48))


async def _invite(
    session: AsyncSession, user: User, *, tenant_id: uuid.UUID, send_email: bool
) -> tuple[account_links.Link, uuid.UUID | None]:
    link = await account_links.issue(session, user, "invite", sent_by_email=send_email)
    user.temp_password_expires_at = link.expires_at  # "set up by" date, shown to the team
    email_id: uuid.UUID | None = None
    if send_email:
        tenant = await session.get(Tenant, tenant_id)
        email_id = await outbox.queue(
            session,
            kind="setup_invite",
            to_email=user.email,
            to_name=user.full_name,
            tenant_id=tenant_id,
            params={
                "name": user.full_name,
                "business": tenant.business_name if tenant else "",
                "link": link.url,
                "expires": link.expires_at.strftime("%d %b %Y"),
            },
        )
    return link, email_id


async def add_tenant_user(
    session: AsyncSession,
    *,
    tenant_id: uuid.UUID,
    email: str,
    full_name: str,
    phone: str | None,
    role_code: str,
    actor_type: ActorType,
    actor_id: uuid.UUID | None,
    request: RequestInfo,
    send_email: bool = True,
) -> LoginDetails:
    role = await _system_role(session, role_code)
    user = (
        await session.execute(
            select(User).where(func.lower(User.email) == email.strip().lower(), User.deleted_at.is_(None))
        )
    ).scalar_one_or_none()

    new_user = user is None
    if user is None:
        user = User(
            email=email.strip(),
            full_name=full_name,
            phone=phone,
            password_hash=_unusable_password_hash(),
            must_change_password=True,
        )
        session.add(user)
        await session.flush()
        await audit.record(
            session,
            action="USER_CREATED",
            actor_type=actor_type,
            actor_id=actor_id,
            tenant_id=tenant_id,
            resource_type="user",
            resource_id=user.id,
            after={"email": user.email, "full_name": full_name},
            request=request,
        )
    else:
        existing = (
            await session.execute(
                select(TenantMembership.id).where(
                    TenantMembership.tenant_id == tenant_id, TenantMembership.user_id == user.id
                )
            )
        ).scalar_one_or_none()
        if existing is not None:
            raise Conflict("This person already has a login for this business.")

    membership = TenantMembership(tenant_id=tenant_id, user_id=user.id, status="active", joined_at=datetime.now(UTC))
    session.add(membership)
    await session.flush()
    session.add(MembershipRole(membership_id=membership.id, role_id=role.id, tenant_id=tenant_id, granted_by=actor_id))
    await audit.record(
        session,
        action="MEMBERSHIP_CREATED",
        actor_type=actor_type,
        actor_id=actor_id,
        tenant_id=tenant_id,
        resource_type="membership",
        resource_id=membership.id,
        after={"user_id": user.id, "full_name": user.full_name, "role": role_code},
        request=request,
    )
    if not new_user:
        return LoginDetails(user.id, user.email, None, None)
    link, email_id = await _invite(session, user, tenant_id=tenant_id, send_email=send_email)
    return LoginDetails(user.id, user.email, link.url, link.expires_at, email_id)


async def reset_login(
    session: AsyncSession,
    *,
    tenant_id: uuid.UUID,
    user_id: uuid.UUID,
    actor_type: ActorType,
    actor_id: uuid.UUID | None,
    request: RequestInfo,
    send_email: bool = True,
) -> LoginDetails:
    """A new set-your-password link; the old password and all sessions stop working immediately."""
    member = (
        await session.execute(
            select(TenantMembership.id).where(
                TenantMembership.tenant_id == tenant_id, TenantMembership.user_id == user_id
            )
        )
    ).scalar_one_or_none()
    user = await session.get(User, user_id)
    if member is None or user is None or user.deleted_at is not None:
        raise NotFound()

    user.password_hash = _unusable_password_hash()
    user.must_change_password = True
    user.failed_login_count = 0
    user.locked_until = None
    await session.execute(
        update(RefreshToken)
        .where(
            RefreshToken.subject_type == "user", RefreshToken.subject_id == user.id, RefreshToken.revoked_at.is_(None)
        )
        .values(revoked_at=datetime.now(UTC))
    )
    await audit.record(
        session,
        action="LOGIN_RESET",
        actor_type=actor_type,
        actor_id=actor_id,
        tenant_id=tenant_id,
        resource_type="user",
        resource_id=user.id,
        request=request,
    )
    link, email_id = await _invite(session, user, tenant_id=tenant_id, send_email=send_email)
    return LoginDetails(user.id, user.email, link.url, link.expires_at, email_id)


class LastOwner(AppError):
    status, code, title = 409, "last_owner", "A business needs at least one active Owner"


class SelfChange(AppError):
    status, code, title = 409, "self_change", "You can't change your own access"


async def _member(session: AsyncSession, tenant_id: uuid.UUID, user_id: uuid.UUID) -> tuple[TenantMembership, User]:
    row = (
        await session.execute(
            select(TenantMembership, User)
            .join(User, User.id == TenantMembership.user_id)
            .where(TenantMembership.tenant_id == tenant_id, TenantMembership.user_id == user_id)
        )
    ).one_or_none()
    if row is None or row[1].deleted_at is not None:
        raise NotFound()
    return row[0], row[1]


async def _role_codes(session: AsyncSession, membership_id: uuid.UUID) -> list[str]:
    return list(
        (
            await session.execute(
                select(Role.code)
                .join(MembershipRole, MembershipRole.role_id == Role.id)
                .where(MembershipRole.membership_id == membership_id)
            )
        ).scalars()
    )


async def _active_owner_count(session: AsyncSession, tenant_id: uuid.UUID, *, excluding: uuid.UUID) -> int:
    return int(
        (
            await session.execute(
                select(func.count(func.distinct(TenantMembership.id)))
                .select_from(TenantMembership)
                .join(MembershipRole, MembershipRole.membership_id == TenantMembership.id)
                .join(Role, Role.id == MembershipRole.role_id)
                .where(
                    TenantMembership.tenant_id == tenant_id,
                    TenantMembership.status == "active",
                    TenantMembership.id != excluding,
                    Role.code == "OWNER",
                )
            )
        ).scalar_one()
    )


async def belongs_to_other_business(tenant_id: uuid.UUID, user_id: uuid.UUID) -> bool:
    """True when this login also works for another business.

    Memberships are isolated per business, so this looks across them with the platform role. A business
    must not be able to reset a password that also opens someone else's business.
    """
    async with platform_sessionmaker()() as other:
        found = await other.execute(
            select(TenantMembership.id)
            .where(TenantMembership.user_id == user_id, TenantMembership.tenant_id != tenant_id)
            .limit(1)
        )
        return found.first() is not None


async def member_roles(session: AsyncSession, tenant_id: uuid.UUID, user_id: uuid.UUID) -> list[str]:
    membership, _ = await _member(session, tenant_id, user_id)
    return await _role_codes(session, membership.id)


async def update_member(
    session: AsyncSession,
    *,
    tenant_id: uuid.UUID,
    user_id: uuid.UUID,
    acting_user_id: uuid.UUID,
    acting_roles: frozenset[str],
    full_name: str | None,
    phone: str | None,
    role_code: str | None,
    status: str | None,
    request: RequestInfo,
) -> None:
    """Edit a staff member's details, role or active/disabled state.

    Rules: you can't change your own role or disable yourself; only an Owner can touch an Owner or grant
    Owner; a business always keeps at least one active Owner. Disabling also ends that person's sessions
    in this business at once.
    """
    membership, user = await _member(session, tenant_id, user_id)
    current_roles = await _role_codes(session, membership.id)
    is_owner = "OWNER" in current_roles
    if (is_owner or role_code == "OWNER") and "OWNER" not in acting_roles:
        raise Forbidden("Only an Owner can change an Owner.")

    changing_role = role_code is not None and [role_code] != current_roles
    disabling = status == "disabled" and membership.status != "disabled"
    enabling = status == "active" and membership.status != "active"
    if user_id == acting_user_id and (changing_role or disabling):
        raise SelfChange("You can't change your own role or disable yourself. Ask another Owner.")
    losing_owner = is_owner and (disabling or (changing_role and role_code != "OWNER"))
    if losing_owner and await _active_owner_count(session, tenant_id, excluding=membership.id) == 0:
        raise LastOwner("This is the only active Owner. Add another Owner first.")

    before = {"full_name": user.full_name, "phone": user.phone, "roles": current_roles, "status": membership.status}
    if full_name is not None:
        user.full_name = full_name
    if phone is not None:
        user.phone = phone or None
    if changing_role and role_code is not None:
        role = await _system_role(session, role_code)
        await session.execute(delete(MembershipRole).where(MembershipRole.membership_id == membership.id))
        session.add(
            MembershipRole(membership_id=membership.id, role_id=role.id, tenant_id=tenant_id, granted_by=acting_user_id)
        )
    if status is not None:
        membership.status = status
    if disabling:
        await session.execute(
            update(RefreshToken)
            .where(
                RefreshToken.subject_type == "user",
                RefreshToken.subject_id == user_id,
                RefreshToken.active_tenant_id == tenant_id,
                RefreshToken.revoked_at.is_(None),
            )
            .values(revoked_at=datetime.now(UTC))
        )
    await session.flush()
    await audit.record(
        session,
        action="MEMBERSHIP_DISABLED" if disabling else "MEMBERSHIP_ENABLED" if enabling else "MEMBERSHIP_UPDATED",
        actor_type="user",
        actor_id=acting_user_id,
        tenant_id=tenant_id,
        resource_type="membership",
        resource_id=membership.id,
        before=before,
        after={
            "full_name": user.full_name,
            "phone": user.phone,
            "roles": [role_code] if changing_role and role_code else current_roles,
            "status": membership.status,
        },
        request=request,
    )
