"""follow-up suggestions

Drafted follow-up messages (silent lead, overdue payment, late delivery) that staff approve,
and the per-business rules that switch each one on or off.

Revision ID: 0016
Revises: 0015
Create Date: 2026-12-23 00:00:00.000000+00:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0016"
down_revision: str | None = "0015"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _in(column: str, values: tuple[str, ...]) -> str:
    return f"{column} IN ({', '.join(repr(v) for v in values)})"


def upgrade() -> None:
    op.add_column("tenant_settings", sa.Column("followup_lead_days", sa.Integer(), server_default="2", nullable=True))
    op.add_column("tenant_settings", sa.Column("followup_payment_days", sa.Integer(), server_default="3", nullable=True))
    op.add_column(
        "tenant_settings", sa.Column("followup_delivery_days", sa.Integer(), server_default="1", nullable=True)
    )
    for column in ("lead", "payment", "delivery"):
        op.create_check_constraint(
            op.f(f"tenant_settings_followup_{column}_days_check"),
            "tenant_settings",
            f"followup_{column}_days IS NULL OR followup_{column}_days BETWEEN 1 AND 60",
        )
    # Every business gets a settings row, so the follow-up job can rely on it.
    op.execute("INSERT INTO tenant_settings (tenant_id) SELECT id FROM tenants ON CONFLICT DO NOTHING")

    op.create_table(
        "followup_suggestions",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("tenant_id", sa.UUID(), nullable=False),
        sa.Column("kind", sa.Text(), nullable=False),
        sa.Column("subject_id", sa.UUID(), nullable=False),
        sa.Column("subject_number", sa.Text(), nullable=False),
        sa.Column("conversation_id", sa.UUID(), nullable=False),
        sa.Column("customer_id", sa.UUID(), nullable=False),
        sa.Column("assigned_to_user_id", sa.UUID(), nullable=True),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("language", sa.Text(), nullable=False),
        sa.Column("status", sa.Text(), server_default=sa.text("'pending'"), nullable=False),
        sa.Column("snoozed_until", sa.DateTime(timezone=True), nullable=True),
        sa.Column("handled_by_user_id", sa.UUID(), nullable=True),
        sa.Column("handled_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("sent_message_id", sa.UUID(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            _in("kind", ("lead_silent", "payment_overdue", "delivery_late")),
            name=op.f("followup_suggestions_kind_check"),
        ),
        sa.CheckConstraint(
            _in("status", ("pending", "sent", "dismissed", "expired")), name=op.f("followup_suggestions_status_check")
        ),
        sa.CheckConstraint(_in("language", ("en", "ne")), name=op.f("followup_suggestions_language_check")),
        sa.ForeignKeyConstraint(
            ["tenant_id"], ["tenants.id"], name=op.f("followup_suggestions_tenant_id_fkey"), ondelete="RESTRICT"
        ),
        sa.ForeignKeyConstraint(
            ["tenant_id", "conversation_id"],
            ["conversations.tenant_id", "conversations.id"],
            name=op.f("followup_suggestions_tenant_id_conversation_id_fkey"),
        ),
        sa.ForeignKeyConstraint(
            ["tenant_id", "customer_id"],
            ["customers.tenant_id", "customers.id"],
            name=op.f("followup_suggestions_tenant_id_customer_id_fkey"),
        ),
        sa.ForeignKeyConstraint(
            ["assigned_to_user_id"], ["users.id"], name=op.f("followup_suggestions_assigned_to_user_id_fkey")
        ),
        sa.ForeignKeyConstraint(
            ["handled_by_user_id"], ["users.id"], name=op.f("followup_suggestions_handled_by_user_id_fkey")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("followup_suggestions_pkey")),
        sa.UniqueConstraint("tenant_id", "id", name=op.f("followup_suggestions_tenant_id_id_key")),
    )
    op.create_index("ix_followup_suggestions_tenant_id", "followup_suggestions", ["tenant_id"])
    op.create_index(
        "followup_suggestions_pending_key",
        "followup_suggestions",
        ["tenant_id", "kind", "subject_id"],
        unique=True,
        postgresql_where=sa.text("status = 'pending'"),
    )
    op.create_index(
        "ix_followup_suggestions_tenant_id_status", "followup_suggestions", ["tenant_id", "status", "created_at"]
    )
    op.create_index(
        "ix_followup_suggestions_conversation", "followup_suggestions", ["tenant_id", "conversation_id", "handled_at"]
    )
    op.execute("ALTER TABLE followup_suggestions ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE followup_suggestions FORCE ROW LEVEL SECURITY")
    op.execute(
        "CREATE POLICY tenant_isolation ON followup_suggestions FOR ALL TO app_runtime "
        "USING (tenant_id = app_current_tenant()) WITH CHECK (tenant_id = app_current_tenant())"
    )


def downgrade() -> None:
    op.drop_table("followup_suggestions")
    for column in ("lead", "payment", "delivery"):
        op.drop_constraint(op.f(f"tenant_settings_followup_{column}_days_check"), "tenant_settings", type_="check")
        op.drop_column("tenant_settings", f"followup_{column}_days")
