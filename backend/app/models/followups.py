"""Follow-up suggestions: a drafted message about a stalled lead, an unpaid order or a late delivery.

The system only drafts. A person reads it, edits it if they want, and presses Send.
"""

import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, ForeignKey, ForeignKeyConstraint, Index, text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TenantOwned, Timestamps, UUIDPrimaryKey, check_in

FOLLOWUP_KINDS = ("lead_silent", "payment_overdue", "delivery_late")
FOLLOWUP_STATUSES = ("pending", "sent", "dismissed", "expired")
FOLLOWUP_LANGUAGES = ("en", "ne")


class FollowupSuggestion(UUIDPrimaryKey, TenantOwned, Timestamps, Base):
    __tablename__ = "followup_suggestions"
    __extra_table_args__ = (
        ForeignKeyConstraint(["tenant_id", "conversation_id"], ["conversations.tenant_id", "conversations.id"]),
        ForeignKeyConstraint(["tenant_id", "customer_id"], ["customers.tenant_id", "customers.id"]),
        CheckConstraint(check_in("kind", FOLLOWUP_KINDS), name="kind"),
        CheckConstraint(check_in("status", FOLLOWUP_STATUSES), name="status"),
        CheckConstraint(check_in("language", FOLLOWUP_LANGUAGES), name="language"),
        # One waiting suggestion per lead or order and kind.
        Index(
            "followup_suggestions_pending_key",
            "tenant_id",
            "kind",
            "subject_id",
            unique=True,
            postgresql_where=text("status = 'pending'"),
        ),
        Index("ix_followup_suggestions_tenant_id_status", "tenant_id", "status", "created_at"),
        Index("ix_followup_suggestions_conversation", "tenant_id", "conversation_id", "handled_at"),
    )

    kind: Mapped[str]
    # The lead (lead_silent) or the order (payment_overdue, delivery_late).
    subject_id: Mapped[uuid.UUID]
    subject_number: Mapped[str]
    conversation_id: Mapped[uuid.UUID]
    customer_id: Mapped[uuid.UUID]
    assigned_to_user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
    body: Mapped[str]
    language: Mapped[str]
    status: Mapped[str] = mapped_column(server_default=text("'pending'"))
    snoozed_until: Mapped[datetime | None]
    handled_by_user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
    handled_at: Mapped[datetime | None]
    sent_message_id: Mapped[uuid.UUID | None]
