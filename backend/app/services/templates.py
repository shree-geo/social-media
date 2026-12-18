"""WhatsApp message templates: the only messages allowed after the 24-hour reply window.

Businesses write templates in Meta's WhatsApp Manager and Meta reviews them. We copy each
business account's templates (``sync``), show the approved ones in the inbox, let the agent
fill in the variables, and send them like any other outbound message (``messaging.queue_template``).

Templates we can't fill in yet (image/video/document headers, buttons that need a value) are
listed but not sendable, with the reason.
"""

import re
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppError
from app.core.logging import get_logger
from app.integrations.meta import graph
from app.models import ChannelAccount, ChannelConnection, MessageTemplate
from app.models.channels import TEMPLATE_STATUSES
from app.services import channels

log = get_logger(__name__)

# Re-read the business account's templates when the copy is older than this.
STALE_AFTER = timedelta(minutes=15)
_MAX_PAGES = 10
_FIELDS = "id,name,language,status,category,components,parameter_format,rejected_reason"
_PLACEHOLDER = re.compile(r"\{\{\s*([A-Za-z0-9_]+)\s*\}\}")
_BUTTONS_WITHOUT_VALUES = {"QUICK_REPLY", "URL", "PHONE_NUMBER"}

# WhatsApp's limits on a filled-in variable.
HEADER_TEXT_LIMIT = 60
BODY_VALUE_LIMIT = 1024


class TemplatesUnavailable(AppError):
    status, code, title = 409, "templates_unavailable", "This channel has no message templates"


class TemplateNotSendable(AppError):
    status, code, title = 422, "template_not_sendable", "This template can't be sent"


class TemplateValuesInvalid(AppError):
    status, code, title = 422, "template_values_invalid", "Fill in the template's blanks"


@dataclass(frozen=True)
class Variable:
    key: str  # "body.1", "header.1", "body.first_name": what the agent fills in
    component: str  # "header" | "body"
    name: str  # "1" or the named parameter
    example: str | None


@dataclass(frozen=True)
class Parsed:
    header: str | None
    body: str
    footer: str | None
    buttons: tuple[str, ...]
    variables: tuple[Variable, ...]
    unsupported_reason: str | None


def _component(components: list[Any], kind: str) -> dict[str, Any] | None:
    return next((c for c in components if str(c.get("type", "")).upper() == kind), None)


def _examples(component: dict[str, Any], kind: str, named: bool) -> dict[str, str]:
    example = component.get("example") or {}
    if named:
        rows = example.get(f"{kind}_text_named_params") or []
        return {str(r.get("param_name")): str(r.get("example")) for r in rows if r.get("param_name")}
    values = example.get(f"{kind}_text") or []
    if values and isinstance(values[0], list):  # body examples are a list of lists
        values = values[0]
    return {str(i + 1): str(v) for i, v in enumerate(values)}


def _variables(component: dict[str, Any] | None, kind: str, named: bool) -> list[Variable]:
    if component is None:
        return []
    examples = _examples(component, kind, named)
    seen: list[str] = []
    for name in _PLACEHOLDER.findall(str(component.get("text") or "")):
        if name not in seen:
            seen.append(name)
    if not named:
        seen.sort(key=lambda n: int(n) if n.isdigit() else 0)
    return [Variable(f"{kind}.{n}", kind, n, examples.get(n)) for n in seen]


def parse(template: MessageTemplate) -> Parsed:
    components = list(template.components or [])
    named = template.parameter_format.upper() == "NAMED"
    header = _component(components, "HEADER")
    body = _component(components, "BODY")
    footer = _component(components, "FOOTER")
    buttons = (_component(components, "BUTTONS") or {}).get("buttons") or []

    reason: str | None = None
    if template.status != "APPROVED":
        reason = {
            "PENDING": "Meta is still reviewing this template.",
            "REJECTED": "Meta rejected this template.",
            "PAUSED": "Meta paused this template after customers reported or blocked it.",
            "DISABLED": "Meta disabled this template.",
        }.get(template.status, "This template is not approved.")
    elif (template.category or "").upper() == "AUTHENTICATION":
        reason = "Login-code templates are sent by apps, not from the inbox."
    elif header and str(header.get("format") or "TEXT").upper() != "TEXT":
        reason = "Templates with a picture, video or document header can't be sent from the inbox yet."
    elif any(
        str(b.get("type", "")).upper() not in _BUTTONS_WITHOUT_VALUES or "{{" in str(b.get("url") or "")
        for b in buttons
    ):
        reason = "This template has a button that needs a value, which the inbox can't fill in yet."

    return Parsed(
        header=str(header.get("text")) if header and header.get("text") else None,
        body=str((body or {}).get("text") or ""),
        footer=str(footer.get("text")) if footer and footer.get("text") else None,
        buttons=tuple(str(b.get("text") or "") for b in buttons if b.get("text")),
        variables=(*_variables(header, "header", named), *_variables(body, "body", named)),
        unsupported_reason=reason,
    )


def _fill(text: str | None, kind: str, values: dict[str, str]) -> str | None:
    if text is None:
        return None
    return _PLACEHOLDER.sub(lambda m: values.get(f"{kind}.{m.group(1)}", m.group(0)), text)


def check_values(parsed: Parsed, values: dict[str, str]) -> dict[str, str]:
    """The agent's values, trimmed, for exactly this template's variables; raises if any is wrong."""
    clean: dict[str, str] = {}
    problems: list[str] = []
    for var in parsed.variables:
        value = (values.get(var.key) or "").strip()
        label = f"Blank {{{{{var.name}}}}}"
        if not value:
            problems.append(f"{label} is empty.")
        elif "\n" in value or "\t" in value or "     " in value:
            problems.append(f"{label} can't have line breaks, tabs or long runs of spaces (WhatsApp's rule).")
        elif len(value) > BODY_VALUE_LIMIT:
            problems.append(f"{label} is longer than {BODY_VALUE_LIMIT} characters.")
        clean[var.key] = value
    header = _fill(parsed.header, "header", clean)
    if header is not None and len(header) > HEADER_TEXT_LIMIT and not problems:
        problems.append(f"The title is longer than {HEADER_TEXT_LIMIT} characters once filled in. Shorten its blank.")
    if problems:
        raise TemplateValuesInvalid(" ".join(problems))
    return clean


def render(parsed: Parsed, values: dict[str, str]) -> str:
    """The message as the customer sees it (stored as the message body for the thread)."""
    parts = [_fill(parsed.header, "header", values), _fill(parsed.body, "body", values), parsed.footer]
    return "\n\n".join(p for p in parts if p)


def provider_components(template: MessageTemplate, parsed: Parsed, values: dict[str, str]) -> list[dict[str, Any]]:
    """The ``components`` Meta's Cloud API expects for the filled-in variables."""
    named = template.parameter_format.upper() == "NAMED"
    out: list[dict[str, Any]] = []
    for kind in ("header", "body"):
        params: list[dict[str, Any]] = []
        for var in parsed.variables:
            if var.component != kind:
                continue
            param: dict[str, Any] = {"type": "text", "text": values[var.key]}
            if named:
                param["parameter_name"] = var.name
            params.append(param)
        if params:
            out.append({"type": kind, "parameters": params})
    return out


# --- copy from Meta --------------------------------------------------------------------


def _status(raw: Any) -> str:
    value = str(raw or "").upper()
    return value if value in TEMPLATE_STATUSES else "OTHER"


async def _fetch(waba_id: str, token: str) -> list[dict[str, Any]]:
    found: list[dict[str, Any]] = []
    after: str | None = None
    for _ in range(_MAX_PAGES):
        params: dict[str, Any] = {"fields": _FIELDS, "limit": 100}
        if after:
            params["after"] = after
        page = await graph.get(f"/{waba_id}/message_templates", token=token, **params)
        found.extend(page.get("data") or [])
        after = ((page.get("paging") or {}).get("cursors") or {}).get("after")
        if not after or not (page.get("paging") or {}).get("next"):
            break
    return found


def synced_at(account: ChannelAccount) -> datetime | None:
    raw = (account.provider_metadata or {}).get("templates_synced_at")
    try:
        return datetime.fromisoformat(raw) if raw else None
    except (TypeError, ValueError):
        return None


def is_stale(account: ChannelAccount, now: datetime | None = None) -> bool:
    last = synced_at(account)
    return last is None or (now or datetime.now(UTC)) - last > STALE_AFTER


async def sync(session: AsyncSession, account: ChannelAccount) -> int:
    """Replace our copy of this account's WABA templates with Meta's. Returns how many there are.

    Raises :class:`graph.GraphError` when Meta can't be reached; the old copy is kept.
    """
    connection = await session.get(ChannelConnection, account.connection_id)
    waba_id = (connection.external_business_id if connection else None) or (account.provider_metadata or {}).get(
        "waba_id"
    )
    token = await channels.access_token(session, account)
    if not waba_id or token is None:
        raise TemplatesUnavailable("This WhatsApp number isn't fully connected. Reconnect it on the Channels page.")
    rows = await _fetch(str(waba_id), token)
    now = datetime.now(UTC)
    existing = {
        (t.name, t.language): t
        for t in (
            await session.execute(select(MessageTemplate).where(MessageTemplate.connection_id == account.connection_id))
        ).scalars()
    }
    keep: set[uuid.UUID] = set()
    for row in rows:
        key = (str(row.get("name") or ""), str(row.get("language") or ""))
        if not all(key) or _status(row.get("status")) == "DELETED":
            continue
        template = existing.get(key)
        if template is None:
            template = MessageTemplate(
                tenant_id=account.tenant_id,
                connection_id=account.connection_id,
                provider=account.provider,
                name=key[0],
                language=key[1],
                status="OTHER",
                external_template_id="",
                synced_at=now,
            )
            session.add(template)
            existing[key] = template
        template.external_template_id = str(row.get("id") or "")
        template.category = row.get("category")
        template.status = _status(row.get("status"))
        reason = row.get("rejected_reason")
        template.status_reason = None if reason in (None, "", "NONE") else str(reason)
        template.parameter_format = str(row.get("parameter_format") or "POSITIONAL").upper()
        template.components = list(row.get("components") or [])
        template.synced_at = now
        await session.flush()
        keep.add(template.id)
    gone = [t.id for t in existing.values() if t.id not in keep]
    if gone:
        await session.execute(delete(MessageTemplate).where(MessageTemplate.id.in_(gone)))
    account.provider_metadata = {**(account.provider_metadata or {}), "templates_synced_at": now.isoformat()}
    return len(keep)


async def for_account(session: AsyncSession, account: ChannelAccount) -> list[MessageTemplate]:
    rows = await session.execute(
        select(MessageTemplate)
        .where(MessageTemplate.connection_id == account.connection_id)
        .order_by(MessageTemplate.name, MessageTemplate.language)
    )
    return list(rows.scalars())


async def apply_status_event(
    session: AsyncSession, connection_id: uuid.UUID, accounts: list[ChannelAccount], data: dict[str, Any]
) -> bool:
    """Meta's ``message_template_status_update`` webhook: approved, rejected, paused, ..."""
    template_id = str(data.get("message_template_id") or "")
    template = (
        await session.execute(
            select(MessageTemplate).where(
                MessageTemplate.connection_id == connection_id, MessageTemplate.external_template_id == template_id
            )
        )
    ).scalar_one_or_none()
    if template is not None:
        status = _status(data.get("event"))
        if status == "DELETED":
            await session.delete(template)
        else:
            template.status = status
            reason = data.get("reason")
            template.status_reason = None if reason in (None, "", "NONE") else str(reason)
    # A template we haven't copied yet (or a new version of its text): re-read on the next look.
    for account in accounts:
        metadata = dict(account.provider_metadata or {})
        metadata.pop("templates_synced_at", None)
        account.provider_metadata = metadata
    return True
