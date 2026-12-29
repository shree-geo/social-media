"""Requests from the public website (DATABASE.md §6). The writer may belong to no business, so there is no tenant.

Platform side only: the runtime role has no access to these tables (see migration 0017).
"""

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import CheckConstraint, ForeignKey, Index, text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, Timestamps, UUIDPrimaryKey, check_in

CONTACT_STATUSES = ("new", "handled")
DELETION_STATUSES = ("received", "working", "done", "refused")
DELETION_SOURCES = ("form", "meta")
DELETION_ASKERS = ("customer", "owner", "staff")
LOCALES = ("en", "ne")


class ContactRequest(UUIDPrimaryKey, Timestamps, Base):
    """One message from the contact form. Deleted 12 months after it arrives."""

    __tablename__ = "contact_requests"
    __table_args__ = (
        CheckConstraint(check_in("status", CONTACT_STATUSES), name="status"),
        CheckConstraint(check_in("locale", LOCALES), name="locale"),
        CheckConstraint("(status = 'handled') = (handled_at IS NOT NULL)", name="handled_at"),
        CheckConstraint("jsonb_typeof(channels) = 'array'", name="channels"),
        CheckConstraint(
            "length(name) <= 120 AND length(phone) <= 30 AND length(shop_name) <= 120"
            " AND length(email) <= 254 AND length(message) <= 2000 AND length(staff_note) <= 2000",
            name="lengths",
        ),
        Index("ix_contact_requests_status_created_at", "status", text("created_at DESC")),
        Index("ix_contact_requests_created_at", "created_at"),
    )

    name: Mapped[str]
    phone: Mapped[str]
    shop_name: Mapped[str | None]
    email: Mapped[str | None]
    channels: Mapped[list[Any]] = mapped_column(server_default=text("'[]'::jsonb"))
    message: Mapped[str]
    locale: Mapped[str]
    status: Mapped[str] = mapped_column(server_default=text("'new'"))
    staff_note: Mapped[str | None]  # private: never shown to the visitor
    handled_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("platform_users.id", ondelete="SET NULL"))
    handled_at: Mapped[datetime | None]
    request_key: Mapped[str] = mapped_column(unique=True)  # pressing "send" twice saves once


class DeletionRequest(UUIDPrimaryKey, Timestamps, Base):
    """One request to delete a person's data, from the form or from Meta. The row stays as proof.

    90 days after it is closed the personal details are emptied and ``details_cleared_at`` is set.
    """

    __tablename__ = "deletion_requests"
    __table_args__ = (
        CheckConstraint(check_in("source", DELETION_SOURCES), name="source"),
        CheckConstraint(check_in("who", DELETION_ASKERS), name="who"),
        CheckConstraint(check_in("locale", LOCALES), name="locale"),
        CheckConstraint(check_in("status", DELETION_STATUSES), name="status"),
        CheckConstraint("(status IN ('done', 'refused')) = (closed_at IS NOT NULL)", name="closed_at"),
        CheckConstraint("code = upper(code)", name="code"),
        CheckConstraint(
            "source <> 'form' OR (request_key IS NOT NULL AND locale IS NOT NULL"
            " AND (details_cleared_at IS NOT NULL OR (identifier IS NOT NULL AND contact IS NOT NULL)))",
            name="form_details",
        ),
        CheckConstraint(
            "details_cleared_at IS NULL OR (closed_at IS NOT NULL AND identifier IS NULL AND contact IS NULL"
            " AND shop_name IS NULL AND staff_note IS NULL)",
            name="details_cleared_at",
        ),
        CheckConstraint(
            "length(identifier) <= 120 AND length(contact) <= 254 AND length(shop_name) <= 120"
            " AND length(staff_note) <= 2000",
            name="lengths",
        ),
        Index("ix_deletion_requests_status_created_at", "status", text("created_at DESC")),
        Index(
            "ix_deletion_requests_to_clear",
            "closed_at",
            postgresql_where=text("closed_at IS NOT NULL AND details_cleared_at IS NULL"),
        ),
    )

    code: Mapped[str] = mapped_column(unique=True)  # given to the person; answers only with the status
    source: Mapped[str]
    who: Mapped[str | None]
    identifier: Mapped[str | None]  # phone, email or profile name they used
    contact: Mapped[str | None]  # phone or email where we can reach them
    shop_name: Mapped[str | None]
    locale: Mapped[str | None]
    status: Mapped[str] = mapped_column(server_default=text("'received'"))
    staff_note: Mapped[str | None]
    handled_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("platform_users.id", ondelete="SET NULL"))
    closed_at: Mapped[datetime | None]
    details_cleared_at: Mapped[datetime | None]
    request_key: Mapped[str | None] = mapped_column(unique=True)
