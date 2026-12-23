"""email outbox, invite links, MFA recovery codes, subscription reminders

* ``email_outbox``: every email we send, queued first so a mail-server outage never loses one.
  The body's secrets (links) live encrypted in ``payload_enc`` and are wiped once sent.
* ``auth_tokens``: new purpose ``invite`` (set-your-password link) and ``sent_by_email``.
* ``mfa_recovery_codes`` and ``mfa_last_step`` (a used 6-digit code can't be replayed).
* ``subscription_reminders``: one row per reminder sent, so the daily job never repeats itself.

Revision ID: 0015
Revises: 0014
Create Date: 2026-12-22 00:00:00.000000+00:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0015"
down_revision: str | None = "0014"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_STATUSES = ("queued", "sending", "sent", "failed", "dead")
_KINDS = ("d15", "d7", "d3", "d1", "grace", "expired")


def _in(column: str, values: tuple[str, ...]) -> str:
    return f"{column} IN ({', '.join(repr(v) for v in values)})"


def upgrade() -> None:
    op.create_table(
        "email_outbox",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("kind", sa.Text(), nullable=False),
        sa.Column("to_email", sa.Text(), nullable=False),
        sa.Column("to_name", sa.Text(), nullable=True),
        sa.Column("payload_enc", sa.LargeBinary(), nullable=True),
        sa.Column("status", sa.Text(), server_default=sa.text("'queued'"), nullable=False),
        sa.Column("attempts", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column("next_attempt_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_error", sa.Text(), nullable=True),
        sa.Column("tenant_id", sa.UUID(), nullable=True),
        sa.Column("dedupe_key", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("sent_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint(_in("status", _STATUSES), name=op.f("email_outbox_status_check")),
        sa.ForeignKeyConstraint(
            ["tenant_id"], ["tenants.id"], name=op.f("email_outbox_tenant_id_fkey"), ondelete="SET NULL"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("email_outbox_pkey")),
    )
    op.create_index(
        "email_outbox_dedupe_key_key",
        "email_outbox",
        ["dedupe_key"],
        unique=True,
        postgresql_where=sa.text("dedupe_key IS NOT NULL"),
    )
    op.create_index("ix_email_outbox_created_at", "email_outbox", ["created_at"])
    op.create_index(
        "ix_email_outbox_pending",
        "email_outbox",
        ["status", "next_attempt_at"],
        postgresql_where=sa.text("status IN ('queued', 'sending', 'failed')"),
    )

    op.drop_constraint(op.f("auth_tokens_purpose_check"), "auth_tokens", type_="check")
    op.create_check_constraint(
        op.f("auth_tokens_purpose_check"), "auth_tokens", _in("purpose", ("verify_email", "password_reset", "invite"))
    )
    op.add_column(
        "auth_tokens", sa.Column("sent_by_email", sa.Boolean(), server_default=sa.text("false"), nullable=False)
    )
    op.create_index("ix_auth_tokens_subject", "auth_tokens", ["subject_type", "subject_id", "purpose"])

    op.add_column("users", sa.Column("mfa_last_step", sa.BigInteger(), nullable=True))
    op.add_column("platform_users", sa.Column("mfa_last_step", sa.BigInteger(), nullable=True))
    op.create_table(
        "mfa_recovery_codes",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("subject_type", sa.Text(), nullable=False),
        sa.Column("subject_id", sa.UUID(), nullable=False),
        sa.Column("code_hash", sa.Text(), nullable=False),
        sa.Column("used_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            _in("subject_type", ("user", "platform_user")), name=op.f("mfa_recovery_codes_subject_type_check")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("mfa_recovery_codes_pkey")),
    )
    op.create_index("ix_mfa_recovery_codes_subject", "mfa_recovery_codes", ["subject_type", "subject_id"])

    op.create_table(
        "subscription_reminders",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("subscription_id", sa.UUID(), nullable=False),
        sa.Column("kind", sa.Text(), nullable=False),
        sa.Column("expiry_date", sa.Date(), nullable=False),
        sa.Column("sent_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(_in("kind", _KINDS), name=op.f("subscription_reminders_kind_check")),
        sa.ForeignKeyConstraint(
            ["subscription_id"],
            ["subscriptions.id"],
            name=op.f("subscription_reminders_subscription_id_fkey"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("subscription_reminders_pkey")),
        sa.UniqueConstraint(
            "subscription_id",
            "kind",
            "expiry_date",
            name=op.f("subscription_reminders_subscription_id_kind_expiry_date_key"),
        ),
    )
    # Platform-side bookkeeping: the tenant runtime role never touches these two.
    op.execute("REVOKE ALL ON subscription_reminders FROM app_runtime")


def downgrade() -> None:
    op.drop_table("subscription_reminders")
    op.drop_table("mfa_recovery_codes")
    op.drop_column("platform_users", "mfa_last_step")
    op.drop_column("users", "mfa_last_step")
    op.drop_index("ix_auth_tokens_subject", table_name="auth_tokens")
    op.drop_column("auth_tokens", "sent_by_email")
    op.execute("DELETE FROM auth_tokens WHERE purpose = 'invite'")
    op.drop_constraint(op.f("auth_tokens_purpose_check"), "auth_tokens", type_="check")
    op.create_check_constraint(
        op.f("auth_tokens_purpose_check"), "auth_tokens", _in("purpose", ("verify_email", "password_reset"))
    )
    op.drop_table("email_outbox")
