"""requests from the public website

* ``contact_requests``: messages from the contact form.
* ``deletion_requests``: requests to delete a person's data, from the form and from Meta.
  Codes already given to Meta users are copied from the audit log, so they can still be checked.

Platform side only: the tenant runtime role gets no access to either table.

Revision ID: 0017
Revises: 0016
Create Date: 2026-12-29 00:00:00.000000+00:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0017"
down_revision: str | None = "0016"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_LOCALES = ("en", "ne")


def _in(column: str, values: tuple[str, ...]) -> str:
    return f"{column} IN ({', '.join(repr(v) for v in values)})"


def _time(name: str, *, now: bool = False) -> sa.Column[sa.DateTime]:
    default = sa.text("now()") if now else None
    return sa.Column(name, sa.DateTime(timezone=True), server_default=default, nullable=not now)


def upgrade() -> None:
    op.create_table(
        "contact_requests",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("phone", sa.Text(), nullable=False),
        sa.Column("shop_name", sa.Text(), nullable=True),
        sa.Column("email", sa.Text(), nullable=True),
        sa.Column("channels", postgresql.JSONB(), server_default=sa.text("'[]'::jsonb"), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("locale", sa.Text(), nullable=False),
        sa.Column("status", sa.Text(), server_default=sa.text("'new'"), nullable=False),
        sa.Column("staff_note", sa.Text(), nullable=True),
        sa.Column("handled_by", sa.UUID(), nullable=True),
        _time("handled_at"),
        sa.Column("request_key", sa.Text(), nullable=False),
        _time("created_at", now=True),
        _time("updated_at", now=True),
        sa.CheckConstraint(_in("status", ("new", "handled")), name=op.f("contact_requests_status_check")),
        sa.CheckConstraint(_in("locale", _LOCALES), name=op.f("contact_requests_locale_check")),
        sa.CheckConstraint(
            "(status = 'handled') = (handled_at IS NOT NULL)", name=op.f("contact_requests_handled_at_check")
        ),
        sa.CheckConstraint("jsonb_typeof(channels) = 'array'", name=op.f("contact_requests_channels_check")),
        sa.CheckConstraint(
            "length(name) <= 120 AND length(phone) <= 30 AND length(shop_name) <= 120"
            " AND length(email) <= 254 AND length(message) <= 2000 AND length(staff_note) <= 2000",
            name=op.f("contact_requests_lengths_check"),
        ),
        sa.ForeignKeyConstraint(
            ["handled_by"],
            ["platform_users.id"],
            name=op.f("contact_requests_handled_by_fkey"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("contact_requests_pkey")),
        sa.UniqueConstraint("request_key", name=op.f("contact_requests_request_key_key")),
    )
    op.create_index("ix_contact_requests_status_created_at", "contact_requests", ["status", sa.text("created_at DESC")])
    op.create_index("ix_contact_requests_created_at", "contact_requests", ["created_at"])

    op.create_table(
        "deletion_requests",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("code", sa.Text(), nullable=False),
        sa.Column("source", sa.Text(), nullable=False),
        sa.Column("who", sa.Text(), nullable=True),
        sa.Column("identifier", sa.Text(), nullable=True),
        sa.Column("contact", sa.Text(), nullable=True),
        sa.Column("shop_name", sa.Text(), nullable=True),
        sa.Column("locale", sa.Text(), nullable=True),
        sa.Column("status", sa.Text(), server_default=sa.text("'received'"), nullable=False),
        sa.Column("staff_note", sa.Text(), nullable=True),
        sa.Column("handled_by", sa.UUID(), nullable=True),
        _time("closed_at"),
        _time("details_cleared_at"),
        sa.Column("request_key", sa.Text(), nullable=True),
        _time("created_at", now=True),
        _time("updated_at", now=True),
        sa.CheckConstraint(_in("source", ("form", "meta")), name=op.f("deletion_requests_source_check")),
        sa.CheckConstraint(_in("who", ("customer", "owner", "staff")), name=op.f("deletion_requests_who_check")),
        sa.CheckConstraint(_in("locale", _LOCALES), name=op.f("deletion_requests_locale_check")),
        sa.CheckConstraint(
            _in("status", ("received", "working", "done", "refused")), name=op.f("deletion_requests_status_check")
        ),
        sa.CheckConstraint(
            "(status IN ('done', 'refused')) = (closed_at IS NOT NULL)", name=op.f("deletion_requests_closed_at_check")
        ),
        sa.CheckConstraint("code = upper(code)", name=op.f("deletion_requests_code_check")),
        sa.CheckConstraint(
            "source <> 'form' OR (request_key IS NOT NULL AND locale IS NOT NULL"
            " AND (details_cleared_at IS NOT NULL OR (identifier IS NOT NULL AND contact IS NOT NULL)))",
            name=op.f("deletion_requests_form_details_check"),
        ),
        sa.CheckConstraint(
            "details_cleared_at IS NULL OR (closed_at IS NOT NULL AND identifier IS NULL AND contact IS NULL"
            " AND shop_name IS NULL AND staff_note IS NULL)",
            name=op.f("deletion_requests_details_cleared_at_check"),
        ),
        sa.CheckConstraint(
            "length(identifier) <= 120 AND length(contact) <= 254 AND length(shop_name) <= 120"
            " AND length(staff_note) <= 2000",
            name=op.f("deletion_requests_lengths_check"),
        ),
        sa.ForeignKeyConstraint(
            ["handled_by"],
            ["platform_users.id"],
            name=op.f("deletion_requests_handled_by_fkey"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("deletion_requests_pkey")),
        sa.UniqueConstraint("code", name=op.f("deletion_requests_code_key")),
        sa.UniqueConstraint("request_key", name=op.f("deletion_requests_request_key_key")),
    )
    op.create_index(
        "ix_deletion_requests_status_created_at", "deletion_requests", ["status", sa.text("created_at DESC")]
    )
    op.create_index(
        "ix_deletion_requests_to_clear",
        "deletion_requests",
        ["closed_at"],
        postgresql_where=sa.text("closed_at IS NOT NULL AND details_cleared_at IS NULL"),
    )

    # Default privileges give the runtime role every new table, so take these two back.
    op.execute("REVOKE ALL ON contact_requests, deletion_requests FROM app_runtime")

    # The audit row's own id is reused: it is already a unique UUIDv7 from the same moment.
    op.execute(
        "INSERT INTO deletion_requests (id, code, source, status, closed_at, created_at, updated_at) "
        "SELECT id, upper(after->>'confirmation_code'), 'meta', 'done', created_at, created_at, created_at "
        "FROM audit_logs WHERE action = 'META_DATA_DELETION' AND after->>'confirmation_code' IS NOT NULL "
        "ON CONFLICT (code) DO NOTHING"
    )


def downgrade() -> None:
    op.drop_table("deletion_requests")
    op.drop_table("contact_requests")
