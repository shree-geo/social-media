"""Business settings an owner or admin changes in the app (``settings.manage``)."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr, Field

from app.api.deps import TenantContext, require
from app.models import TenantSettings
from app.schemas.auth import StrictModel
from app.services import audit

router = APIRouter(prefix="/settings", tags=["settings"])

Manager = Annotated[TenantContext, Depends(require("settings.manage"))]
Editor = Annotated[TenantContext, Depends(require("settings.manage", write=True))]


class BusinessSettingsOut(BaseModel):
    orders_need_lead: bool
    # Days before a follow-up is suggested; null = that rule is off.
    followup_lead_days: int | None
    followup_payment_days: int | None
    followup_delivery_days: int | None


Days = Annotated[int, Field(ge=1, le=60)]


class BusinessSettingsUpdate(StrictModel):
    orders_need_lead: bool | None = None
    # Send null to switch a rule off; leave the field out to keep it as it is.
    followup_lead_days: Days | None = None
    followup_payment_days: Days | None = None
    followup_delivery_days: Days | None = None


async def _settings(ctx: TenantContext) -> TenantSettings:
    row = await ctx.session.get(TenantSettings, ctx.tenant_id)
    if row is None:  # businesses created before settings rows existed
        row = TenantSettings(tenant_id=ctx.tenant_id)
        ctx.session.add(row)
        await ctx.session.flush()
        await ctx.session.refresh(row)
    return row


_RULES = ("followup_lead_days", "followup_payment_days", "followup_delivery_days")


def _out(row: TenantSettings) -> BusinessSettingsOut:
    return BusinessSettingsOut(
        orders_need_lead=row.orders_need_lead,
        followup_lead_days=row.followup_lead_days,
        followup_payment_days=row.followup_payment_days,
        followup_delivery_days=row.followup_delivery_days,
    )


@router.get("")
async def get_settings(ctx: Manager) -> BusinessSettingsOut:
    return _out(await _settings(ctx))


@router.patch("")
async def update_settings(body: BusinessSettingsUpdate, ctx: Editor) -> BusinessSettingsOut:
    row = await _settings(ctx)
    changes = {}
    if body.orders_need_lead is not None:
        changes["orders_need_lead"] = body.orders_need_lead
    for rule in _RULES:
        if rule in body.model_fields_set:
            changes[rule] = getattr(body, rule)
    before = {name: getattr(row, name) for name in changes if getattr(row, name) != changes[name]}
    for name in before:
        setattr(row, name, changes[name])
    if before:
        await audit.record(
            ctx.session,
            action="SETTINGS_CHANGED",
            actor_type="user",
            actor_id=ctx.user_id,
            tenant_id=ctx.tenant_id,
            resource_type="tenant_settings",
            resource_id=ctx.tenant_id,
            before=before,
            after={name: changes[name] for name in before},
            request=ctx.request,
        )
    return _out(row)


# --- business details: the name, PAN/VAT and address printed on every new invoice ------------


class BusinessDetails(BaseModel):
    business_name: str
    legal_name: str | None
    phone: str | None
    email: str | None
    tax_number: str | None
    vat_registered: bool
    street: str | None
    city: str | None
    invoice_footer: str | None
    complete: bool  # PAN/VAT and address are filled in: the setup step turns green


class BusinessDetailsUpdate(StrictModel):
    business_name: str | None = Field(default=None, max_length=200)
    legal_name: str | None = Field(default=None, max_length=200)
    phone: str | None = Field(default=None, max_length=30)
    email: EmailStr | None = None
    tax_number: str | None = Field(default=None, max_length=30)
    vat_registered: bool | None = None
    street: str | None = Field(default=None, max_length=200)
    city: str | None = Field(default=None, max_length=100)
    invoice_footer: str | None = Field(default=None, max_length=500)


def _details(ctx: TenantContext, settings: TenantSettings) -> BusinessDetails:
    tenant = ctx.tenant
    address = tenant.address or {}
    return BusinessDetails(
        business_name=tenant.business_name,
        legal_name=tenant.legal_name,
        phone=tenant.phone,
        email=str(tenant.email) if tenant.email else None,
        tax_number=tenant.tax_number,
        vat_registered=tenant.vat_registered,
        street=address.get("street"),
        city=address.get("city"),
        invoice_footer=settings.invoice_footer,
        complete=bool(tenant.tax_number and (address.get("street") or address.get("city"))),
    )


@router.get("/business")
async def get_business(ctx: Manager) -> BusinessDetails:
    return _details(ctx, await _settings(ctx))


@router.patch("/business")
async def update_business(body: BusinessDetailsUpdate, ctx: Editor) -> BusinessDetails:
    """Applies to invoices issued from now on; invoices already issued keep the details they were issued with."""
    settings = await _settings(ctx)
    before = _details(ctx, settings).model_dump(exclude={"complete"})
    sent = body.model_fields_set
    tenant = ctx.tenant

    def text(name: str) -> str | None:
        value = getattr(body, name)
        return str(value).strip() or None if value is not None else None

    if "business_name" in sent:
        name = text("business_name")
        if not name:
            raise HTTPException(422, "The business name can't be empty.")
        tenant.business_name = name
    for field in ("legal_name", "phone", "tax_number"):
        if field in sent:
            setattr(tenant, field, text(field))
    if "email" in sent:
        tenant.email = text("email")
    if "vat_registered" in sent and body.vat_registered is not None:
        tenant.vat_registered = body.vat_registered
    if sent & {"street", "city"}:
        address = dict(tenant.address or {})
        for key in ("street", "city"):
            if key in sent:
                value = text(key)
                if value:
                    address[key] = value
                else:
                    address.pop(key, None)
        tenant.address = address or None
    if "invoice_footer" in sent:
        settings.invoice_footer = text("invoice_footer")
    await ctx.session.flush()

    after = _details(ctx, settings).model_dump(exclude={"complete"})
    changed = {k for k in after if after[k] != before[k]}
    if changed:
        await audit.record(
            ctx.session,
            action="BUSINESS_DETAILS_CHANGED",
            actor_type="user",
            actor_id=ctx.user_id,
            tenant_id=ctx.tenant_id,
            resource_type="tenant",
            resource_id=ctx.tenant_id,
            before={k: before[k] for k in sorted(changed)},
            after={k: after[k] for k in sorted(changed)},
            request=ctx.request,
        )
    return _details(ctx, settings)
