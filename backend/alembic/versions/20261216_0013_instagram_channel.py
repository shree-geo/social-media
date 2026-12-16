"""instagram as a chat channel

Widens the provider / source-channel CHECK constraints to accept "instagram". No data changes.

Revision ID: 0013
Revises: 0012
Create Date: 2026-12-16 00:00:00.000000+00:00
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0013"
down_revision: str | None = "0012"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_BEFORE = ("whatsapp", "messenger")
_AFTER = ("whatsapp", "messenger", "instagram")

# (table, constraint name, column, values that are not chat channels)
_CHECKS = (
    ("channel_connections", "channel_connections_provider_check", "provider", ()),
    ("channel_accounts", "channel_accounts_provider_check", "provider", ()),
    ("channel_setup_sessions", "channel_setup_sessions_provider_check", "provider", ()),
    ("customer_identities", "customer_identities_provider_check", "provider", ("phone", "email")),
    ("orders", "orders_source_channel_check", "source_channel", ("phone", "walk_in", "other")),
    ("leads", "leads_source_channel_check", "source_channel", ("phone", "walk_in", "other")),
)


def _replace(channels: tuple[str, ...]) -> None:
    for table, name, column, extra in _CHECKS:
        values = ", ".join(f"'{v}'" for v in (*channels, *extra))
        op.execute(f"ALTER TABLE {table} DROP CONSTRAINT {name}")
        op.execute(f"ALTER TABLE {table} ADD CONSTRAINT {name} CHECK ({column} IN ({values}))")


def upgrade() -> None:
    _replace(_AFTER)


def downgrade() -> None:
    # Fails if Instagram rows exist: remove them (or disconnect and archive) first.
    _replace(_BEFORE)
