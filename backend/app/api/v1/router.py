from fastapi import APIRouter, Depends

from app.api.deps import verify_csrf
from app.api.v1 import (
    audit,
    auth,
    business_settings,
    channels,
    conversations,
    customers,
    events,
    followups,
    fulfilment,
    leads,
    meta_callbacks,
    orders,
    products,
    public,
    reports,
    undelivered,
    users,
    webhooks,
)
from app.api.v1.platform import auth as platform_auth
from app.api.v1.platform import emails as platform_emails
from app.api.v1.platform import overview as platform_overview
from app.api.v1.platform import settings as platform_settings
from app.api.v1.platform import tenants as platform_tenants
from app.api.v1.platform import webhook_events as platform_webhook_events
from app.api.v1.platform import website_requests as platform_website_requests

# Every cookie-authenticated route requires the CSRF header on state-changing methods.
# Webhooks are called by providers (no cookies), so they are mounted without CSRF.
api_router = APIRouter(dependencies=[Depends(verify_csrf)])
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(audit.router)
api_router.include_router(undelivered.router)
api_router.include_router(customers.router)
api_router.include_router(followups.router)
api_router.include_router(conversations.router)
api_router.include_router(events.router)
api_router.include_router(channels.router)
api_router.include_router(products.router)
api_router.include_router(leads.router)
api_router.include_router(orders.router)
api_router.include_router(fulfilment.router)
api_router.include_router(public.router)
api_router.include_router(reports.router)
api_router.include_router(business_settings.router)

platform_router = APIRouter(prefix="/platform")
platform_router.include_router(platform_auth.router)
platform_router.include_router(platform_tenants.router)
platform_router.include_router(platform_emails.router)
platform_router.include_router(platform_overview.router)
platform_router.include_router(platform_webhook_events.router)
platform_router.include_router(platform_website_requests.router)
platform_router.include_router(platform_settings.router)
api_router.include_router(platform_router)

webhook_router = APIRouter()
# Meta callbacks first: /webhooks/meta/... must not be captured by /webhooks/{provider}.
webhook_router.include_router(meta_callbacks.router)
webhook_router.include_router(webhooks.router)
