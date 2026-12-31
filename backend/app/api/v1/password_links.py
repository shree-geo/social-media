"""Forgot password, set password (first login) and reset password: the same for staff and platform staff."""

from collections.abc import Callable
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Request
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.api.deps import request_info
from app.models import PlatformUser, User
from app.schemas.auth import StrictModel
from app.services import account_links, auth
from app.services.account_links import Realm
from app.services.mail import outbox

Sessions = Callable[[], async_sessionmaker[AsyncSession]]

TOKEN = Annotated[str, Field(min_length=20, max_length=200)]


class ForgotPasswordRequest(StrictModel):
    email: EmailStr


class NewPasswordRequest(StrictModel):
    token: TOKEN
    new_password: str = Field(min_length=1, max_length=256)


class LinkInfoRequest(StrictModel):
    token: TOKEN


class LinkInfo(BaseModel):
    valid: bool
    purpose: str | None = None
    email: str | None = None
    full_name: str | None = None


class Acknowledged(BaseModel):
    detail: str


def add_routes(router: APIRouter, *, realm: Realm, session_scope: Sessions) -> None:
    model = PlatformUser if realm == "platform_user" else User

    @router.post("/forgot-password", status_code=202)
    async def forgot_password(
        body: ForgotPasswordRequest, request: Request, background: BackgroundTasks
    ) -> Acknowledged:
        """Always answers the same, so nobody can use this to find out who has an account."""
        async with session_scope()() as session, session.begin():
            account = await auth._find_account(session, model, body.email)
            if isinstance(account, User) and not await auth.memberships_for(session, account.id):
                account = None
            email_id = await account_links.request_reset(session, account=account, request=request_info(request))
        background.add_task(outbox.dispatch, email_id)
        return Acknowledged(detail="If that email has an account, we've sent a link to reset the password.")

    async def redeem(
        body: NewPasswordRequest,
        request: Request,
        background: BackgroundTasks,
        purposes: tuple[account_links.Purpose, ...],
    ) -> None:
        async with session_scope()() as session, session.begin():
            _, email_id = await account_links.set_password(
                session,
                realm=realm,
                token=body.token,
                new_password=body.new_password,
                purposes=purposes,
                request=request_info(request),
            )
        background.add_task(outbox.dispatch, email_id)

    @router.post("/set-password", status_code=204)
    async def set_password(body: NewPasswordRequest, request: Request, background: BackgroundTasks) -> None:
        await redeem(body, request, background, ("invite",))

    @router.post("/reset-password", status_code=204)
    async def reset_password(body: NewPasswordRequest, request: Request, background: BackgroundTasks) -> None:
        await redeem(body, request, background, ("password_reset",))

    @router.post("/link-info")
    async def link_info(body: LinkInfoRequest) -> LinkInfo:
        """Lets the page say who the link is for, or that it has expired, before asking for a password."""
        async with session_scope()() as session, session.begin():
            found = await account_links.lookup(session, body.token, realm, ("invite", "password_reset"))
        if found is None:
            return LinkInfo(valid=False)
        row, account = found
        return LinkInfo(valid=True, purpose=row.purpose, email=account.email, full_name=account.full_name)
