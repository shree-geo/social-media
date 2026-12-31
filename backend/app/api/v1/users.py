"""Tenant staff logins: /api/v1/users"""

import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, BackgroundTasks, Depends
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select

from app.api.deps import TenantContext, require
from app.core.exceptions import Conflict, Forbidden, NotFound
from app.models import MembershipRole, Role, TenantMembership, User
from app.schemas.auth import StrictModel
from app.schemas.platform import LoginDetailsOut
from app.services import entitlements, mfa, users
from app.services.login_messages import login_details_out
from app.services.mail import outbox

router = APIRouter(prefix="/users", tags=["users"])

StaffRole = Literal["ADMIN", "MANAGER", "SALES", "DELIVERY", "ACCOUNTANT", "VIEWER", "OWNER"]


class UserCreate(StrictModel):
    full_name: str = Field(min_length=1, max_length=200)
    email: EmailStr
    phone: str | None = Field(default=None, max_length=30)
    role: StaffRole
    send_email: bool = True  # email the person their set-your-password link


class UserUpdate(StrictModel):
    full_name: str | None = Field(default=None, min_length=1, max_length=200)
    phone: str | None = Field(default=None, max_length=30)
    role: StaffRole | None = None
    status: Literal["active", "disabled"] | None = None


class UserOut(BaseModel):
    user_id: str
    full_name: str
    email: str
    phone: str | None
    roles: list[str]
    status: str
    must_change_password: bool
    mfa_enabled: bool = False


@router.get("")
async def list_users(ctx: Annotated[TenantContext, Depends(require("user.manage"))]) -> list[UserOut]:
    rows = await ctx.session.execute(
        select(TenantMembership, User, Role.code)
        .join(User, User.id == TenantMembership.user_id)
        .outerjoin(MembershipRole, MembershipRole.membership_id == TenantMembership.id)
        .outerjoin(Role, Role.id == MembershipRole.role_id)
        .where(TenantMembership.tenant_id == ctx.tenant_id)
        .order_by(User.full_name)
    )
    by_user: dict[str, UserOut] = {}
    for membership, user, role_code in rows:
        item = by_user.setdefault(
            str(user.id),
            UserOut(
                user_id=str(user.id),
                full_name=user.full_name,
                email=user.email,
                phone=user.phone,
                roles=[],
                status=membership.status,
                must_change_password=user.must_change_password,
                mfa_enabled=user.mfa_enabled_at is not None,
            ),
        )
        if role_code:
            item.roles.append(role_code)
    return list(by_user.values())


def _login_out(details: users.LoginDetails, full_name: str) -> LoginDetailsOut:
    return login_details_out(details, full_name)


@router.patch("/{user_id}", status_code=204)
async def update_user(
    user_id: uuid.UUID,
    body: UserUpdate,
    ctx: Annotated[TenantContext, Depends(require("user.manage", write=True))],
) -> None:
    if body.status == "active":
        # Turning someone back on uses a seat, so it is checked against the plan like adding a person.
        await entitlements.require_capacity(
            ctx.session, tenant_id=ctx.tenant_id, plan_id=ctx.subscription.plan_id, key="max_users"
        )
    await users.update_member(
        ctx.session,
        tenant_id=ctx.tenant_id,
        user_id=user_id,
        acting_user_id=ctx.user_id,
        acting_roles=ctx.roles,
        full_name=body.full_name,
        phone=body.phone,
        role_code=body.role,
        status=body.status,
        request=ctx.request,
    )


@router.post("/{user_id}/reset-login")
async def reset_user_login(
    user_id: uuid.UUID,
    ctx: Annotated[TenantContext, Depends(require("user.manage", write=True))],
    background: BackgroundTasks,
    send_email: bool = True,
) -> LoginDetailsOut:
    if user_id == ctx.user_id:
        raise Conflict("Use Change password to change your own password.", code="self_change")
    target_roles = await users.member_roles(ctx.session, ctx.tenant_id, user_id)
    if "OWNER" in target_roles and "OWNER" not in ctx.roles:
        raise Forbidden("Only an Owner can reset an Owner's login.")
    if await users.belongs_to_other_business(ctx.tenant_id, user_id):
        raise Conflict(
            "This person also works for another business, so their password can't be reset here. "
            "Ask them to use Change password, or contact us.",
            code="shared_login",
        )
    details = await users.reset_login(
        ctx.session,
        tenant_id=ctx.tenant_id,
        user_id=user_id,
        actor_type="user",
        actor_id=ctx.user_id,
        request=ctx.request,
        send_email=send_email,
    )
    background.add_task(outbox.dispatch, details.email_id)
    user = await ctx.session.get(User, user_id)
    return _login_out(details, user.full_name if user else details.email)


@router.post("/{user_id}/reset-mfa", status_code=204)
async def reset_user_mfa(
    user_id: uuid.UUID,
    ctx: Annotated[TenantContext, Depends(require("user.manage", write=True))],
    background: BackgroundTasks,
) -> None:
    """For someone who lost their phone and recovery codes: they sign in with just a password, then set it up again."""
    if user_id == ctx.user_id:
        raise Conflict("Use Two-step login in your account page to change your own.", code="self_change")
    target_roles = await users.member_roles(ctx.session, ctx.tenant_id, user_id)
    if "OWNER" in target_roles and "OWNER" not in ctx.roles:
        raise Forbidden("Only an Owner can reset an Owner's two-step login.")
    if await users.belongs_to_other_business(ctx.tenant_id, user_id):
        raise Conflict(
            "This person also works for another business, so their two-step login can't be reset here. Contact us.",
            code="shared_login",
        )
    target = await ctx.session.get(User, user_id)
    if target is None or not target_roles:
        raise NotFound()
    actor = await ctx.session.get(User, ctx.user_id)
    email_id = await mfa.admin_reset(
        ctx.session,
        target,
        by_name=actor.full_name if actor else "your team",
        actor_type="user",
        actor_id=ctx.user_id,
        tenant_id=ctx.tenant_id,
        request=ctx.request,
    )
    background.add_task(outbox.dispatch, email_id)


@router.post("", status_code=201)
async def create_user(
    body: UserCreate,
    ctx: Annotated[TenantContext, Depends(require("user.manage", write=True))],
    background: BackgroundTasks,
) -> LoginDetailsOut:
    if body.role == "OWNER" and "OWNER" not in ctx.roles:
        raise Forbidden("Only an Owner can add another Owner.")
    await entitlements.require_capacity(
        ctx.session, tenant_id=ctx.tenant_id, plan_id=ctx.subscription.plan_id, key="max_users"
    )
    details = await users.add_tenant_user(
        ctx.session,
        tenant_id=ctx.tenant_id,
        email=body.email,
        full_name=body.full_name,
        phone=body.phone,
        role_code=body.role,
        actor_type="user",
        actor_id=ctx.user_id,
        request=ctx.request,
        send_email=body.send_email,
    )
    background.add_task(outbox.dispatch, details.email_id)
    return _login_out(details, body.full_name)
