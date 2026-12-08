"""add currency to expected_purchases

Revision ID: 011_currency_expected_purchases
Revises: 010_credit_limit_to_numeric
Create Date: 2026-12-07
"""
from alembic import op
import sqlalchemy as sa

revision = '011_currency_expected_purchases'
down_revision = '010_credit_limit_to_numeric'
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    columns = [row[0] for row in bind.execute(
        sa.text("SELECT column_name FROM information_schema.columns WHERE table_name='expected_purchases'")
    )]
    if 'currency' not in columns:
        op.add_column(
            'expected_purchases',
            sa.Column('currency', sa.Enum('PEN', 'USD', name='currency'), nullable=False, server_default='PEN')
        )


def downgrade() -> None:
    op.drop_column('expected_purchases', 'currency')
