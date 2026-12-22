"""Gap-free human-readable document numbers (ARCHITECTURE.md §15, DATABASE.md §6)."""

import uuid
from datetime import date

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.system import PLATFORM_SEQUENCE_TENANT

# AD date of 1 Shrawan (the start of the Nepali fiscal year) for each BS year. It falls on 16 or 17 July and
# only a calendar table knows which. Generated from the nepali-date-converter data the frontend already uses.
_SHRAWAN_1 = {
    2070: date(2013, 7, 16),
    2071: date(2014, 7, 17),
    2072: date(2015, 7, 17),
    2073: date(2016, 7, 16),
    2074: date(2017, 7, 16),
    2075: date(2018, 7, 17),
    2076: date(2019, 7, 17),
    2077: date(2020, 7, 16),
    2078: date(2021, 7, 16),
    2079: date(2022, 7, 17),
    2080: date(2023, 7, 17),
    2081: date(2024, 7, 16),
    2082: date(2025, 7, 17),
    2083: date(2026, 7, 17),
    2084: date(2027, 7, 17),
    2085: date(2028, 7, 16),
    2086: date(2029, 7, 17),
    2087: date(2030, 7, 17),
    2088: date(2031, 7, 17),
    2089: date(2032, 7, 16),
    2090: date(2033, 7, 16),
}
_TABLE_END = date(2034, 7, 16)  # the table is only trusted up to roughly the end of fiscal year 2090-91


def nepali_fiscal_year_key(today: date) -> str:
    """Nepali fiscal year (starts 1 Shrawan) as ``2082-83``.

    Inside the calendar table the real 1 Shrawan date is used. Outside it (before BS 2070 or after mid-2034)
    we fall back to a fixed 16 July boundary, which can be one day off; extend the table before then.
    """
    if _SHRAWAN_1[min(_SHRAWAN_1)] <= today < _TABLE_END:
        fy_start = max(year for year, first_day in _SHRAWAN_1.items() if first_day <= today)
    else:
        fy_start = today.year + 57 if (today.month, today.day) >= (7, 16) else today.year + 56
    return f"{fy_start}-{(fy_start + 1) % 100:02d}"


def period_key(numbering_period: str, today: date) -> str:
    return nepali_fiscal_year_key(today) if numbering_period == "np_fiscal_year" else str(today.year)


async def next_number(session: AsyncSession, tenant_id: uuid.UUID, doc_type: str, period: str) -> str:
    """Allocate the next number in the caller's transaction (row lock serializes concurrent callers)."""
    value = (
        await session.execute(
            text(
                "INSERT INTO document_sequences (tenant_id, doc_type, period_key, next_value) "
                "VALUES (:tenant, :doc, :period, 2) "
                "ON CONFLICT (tenant_id, doc_type, period_key) "
                "DO UPDATE SET next_value = document_sequences.next_value + 1 "
                "RETURNING next_value - 1"
            ),
            {"tenant": tenant_id, "doc": doc_type, "period": period},
        )
    ).scalar_one()
    return f"{doc_type}-{period}-{value:06d}"


async def next_platform_number(session: AsyncSession, doc_type: str, period: str) -> str:
    return await next_number(session, PLATFORM_SEQUENCE_TENANT, doc_type, period)
