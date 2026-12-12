"""Normalisation shared by every step: codes (ISRC, ISWC, IPI), titles and writer names.

The same song shows up spelled differently in each system; these functions map the
spellings onto one comparable form. They never change the data shown on screen.
"""

from __future__ import annotations

import re

_NON_ALNUM = re.compile(r"[^0-9A-Za-z]")
_NON_DIGIT = re.compile(r"\D")


def normalize_isrc(code: str) -> str:
    """'ro-rr1-26-00001 ' -> 'RORR12600001'."""
    return _NON_ALNUM.sub("", code or "").upper()


def normalize_iswc(code: str) -> str:
    """'T-413.164.752-1' -> 'T4131647521'."""
    return _NON_ALNUM.sub("", code or "").upper()


def normalize_ipi(code: str) -> str:
    """Digits only, leading zeros dropped: '03746317213' -> '3746317213'."""
    return _NON_DIGIT.sub("", code or "").lstrip("0")


def parse_share(value: str) -> float | None:
    """'33,33' or '33.33' or '33.33%' -> 33.33; None when it is not a number."""
    text = (value or "").strip().rstrip("%").replace(",", ".")
    try:
        return float(text)
    except ValueError:
        return None


def parse_streams(value: str) -> int | None:
    """'12 345', '12,345' or '12345' -> 12345; None when it is not a number."""
    text = re.sub(r"[\s,_.]", "", value or "")
    return int(text) if text.isdigit() else None
