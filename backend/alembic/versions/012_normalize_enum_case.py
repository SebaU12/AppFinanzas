"""normalize enum values to lowercase (paymentmethod, categorytype)

Production DB was created with uppercase enum values (DEBIT, CASH, CREDIT,
INCOME, EXPENSE). Code expects lowercase. This migration converts both the
enum type definitions and the existing row data.

Revision ID: 012_normalize_enum_case
Revises: 011_currency_expected_purchases
Create Date: 2026-12-07
"""
from alembic import op
import sqlalchemy as sa

revision = '012_normalize_enum_case'
down_revision = '011_currency_expected_purchases'
branch_labels = None
depends_on = None


def _enum_values(bind, enum_name):
    result = bind.execute(
        sa.text("SELECT enumlabel FROM pg_enum JOIN pg_type ON pg_enum.enumtypid = pg_type.oid WHERE pg_type.typname = :name"),
        {"name": enum_name}
    )
    return [row[0] for row in result]


def upgrade() -> None:
    bind = op.get_bind()

    # ── paymentmethod ──────────────────────────────────────────────────────
    pm_values = _enum_values(bind, 'paymentmethod')
    if any(v != v.lower() for v in pm_values):
        # 1. Convert columns to plain text
        bind.execute(sa.text("ALTER TABLE transactions ALTER COLUMN payment_method TYPE VARCHAR USING payment_method::text"))
        bind.execute(sa.text("ALTER TABLE expected_purchases ALTER COLUMN payment_method TYPE VARCHAR USING payment_method::text"))

        # 2. Lowercase existing data
        bind.execute(sa.text("UPDATE transactions SET payment_method = LOWER(payment_method)"))
        bind.execute(sa.text("UPDATE expected_purchases SET payment_method = LOWER(payment_method)"))

        # 3. Recreate enum with lowercase values
        bind.execute(sa.text("DROP TYPE paymentmethod"))
        bind.execute(sa.text("CREATE TYPE paymentmethod AS ENUM ('cash', 'debit', 'credit')"))

        # 4. Restore columns to enum type
        bind.execute(sa.text("ALTER TABLE transactions ALTER COLUMN payment_method TYPE paymentmethod USING payment_method::paymentmethod"))
        bind.execute(sa.text("ALTER TABLE expected_purchases ALTER COLUMN payment_method TYPE paymentmethod USING payment_method::paymentmethod"))

    # ── categorytype ───────────────────────────────────────────────────────
    ct_values = _enum_values(bind, 'categorytype')
    if any(v != v.lower() for v in ct_values):
        bind.execute(sa.text("ALTER TABLE categories ALTER COLUMN type TYPE VARCHAR USING type::text"))
        bind.execute(sa.text("UPDATE categories SET type = LOWER(type)"))
        bind.execute(sa.text("DROP TYPE categorytype"))
        bind.execute(sa.text("CREATE TYPE categorytype AS ENUM ('income', 'expense')"))
        bind.execute(sa.text("ALTER TABLE categories ALTER COLUMN type TYPE categorytype USING type::categorytype"))


def downgrade() -> None:
    # Intentionally a no-op: reverting to uppercase enums would re-break the app.
    pass
