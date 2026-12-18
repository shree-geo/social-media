"""message templates

WhatsApp message templates copied from each business account (WABA), for messages after the
24-hour reply window. Messages may be of type "template".

Revision ID: 0014
Revises: 0013
Create Date: 2026-12-18 00:00:00.000000+00:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0014"
down_revision: str | None = "0013"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_TYPES = (
    "text",
    "image",
    "video",
    "audio",
    "document",
    "sticker",
    "location",
    "contacts",
    "interactive",
    "reaction",
    "unsupported",
)
_TYPES_NEW = (*_TYPES[:-1], "template", "unsupported")
_STATUSES = ("APPROVED", "PENDING", "REJECTED", "PAUSED", "DISABLED", "IN_APPEAL", "ARCHIVED", "DELETED", "OTHER")


def _in(column: str, values: tuple[str, ...]) -> str:
    return f"{column} IN ({', '.join(repr(v) for v in values)})"


def _message_types(values: tuple[str, ...]) -> None:
    op.drop_constraint(op.f("messages_message_type_check"), "messages", type_="check")
    op.create_check_constraint(op.f("messages_message_type_check"), "messages", _in("message_type", values))


def upgrade() -> None:
    op.create_table(
        "message_templates",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("tenant_id", sa.UUID(), nullable=False),
        sa.Column("connection_id", sa.UUID(), nullable=False),
        sa.Column("provider", sa.Text(), nullable=False),
        sa.Column("external_template_id", sa.Text(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("language", sa.Text(), nullable=False),
        sa.Column("category", sa.Text(), nullable=True),
        sa.Column("status", sa.Text(), nullable=False),
        sa.Column("status_reason", sa.Text(), nullable=True),
        sa.Column("parameter_format", sa.Text(), server_default=sa.text("'POSITIONAL'"), nullable=False),
        sa.Column("components", postgresql.JSONB(), server_default=sa.text("'[]'::jsonb"), nullable=False),
        sa.Column("synced_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            _in("provider", ("whatsapp", "messenger", "instagram")), name=op.f("message_templates_provider_check")
        ),
        sa.CheckConstraint(_in("status", _STATUSES), name=op.f("message_templates_status_check")),
        sa.ForeignKeyConstraint(
            ["tenant_id"], ["tenants.id"], name=op.f("message_templates_tenant_id_fkey"), ondelete="RESTRICT"
        ),
        sa.ForeignKeyConstraint(
            ["tenant_id", "connection_id"],
            ["channel_connections.tenant_id", "channel_connections.id"],
            name=op.f("message_templates_tenant_id_connection_id_fkey"),
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("message_templates_pkey")),
        sa.UniqueConstraint("tenant_id", "id", name=op.f("message_templates_tenant_id_id_key")),
    )
    op.create_index("ix_message_templates_tenant_id", "message_templates", ["tenant_id"])
    op.create_index(
        "message_templates_connection_name_language_key",
        "message_templates",
        ["connection_id", "name", "language"],
        unique=True,
    )
    op.execute("ALTER TABLE message_templates ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE message_templates FORCE ROW LEVEL SECURITY")
    op.execute(
        "CREATE POLICY tenant_isolation ON message_templates FOR ALL TO app_runtime "
        "USING (tenant_id = app_current_tenant()) WITH CHECK (tenant_id = app_current_tenant())"
    )
    _message_types(_TYPES_NEW)


def downgrade() -> None:
    # Fails while template messages exist: they have no other type to become.
    _message_types(_TYPES)
    op.drop_table("message_templates")
