"""Step 2 · Matching, in three tiers:
1. exact codes (ISRC / ISWC)
2. similar titles (rapidfuzz)
3. the LLM decides the unclear cases

Done when: "Piesa X (Radio Edit)" is linked to "Piesa X".
"""

import pandas as pd


def normalize_title(title: str) -> str:
    """Lowercase, strip diacritics, drop '(Radio Edit)', 'feat. ...' and similar noise."""
    raise NotImplementedError


def match_by_codes(catalog: pd.DataFrame, other: pd.DataFrame) -> pd.DataFrame:
    """Tier 1: join on ISRC (usage) or ISWC (registrations)."""
    raise NotImplementedError


def match_by_title(catalog: pd.DataFrame, unmatched: pd.DataFrame) -> pd.DataFrame:
    """Tier 2: rapidfuzz on normalized titles, thresholds from settings.fuzzy_high/low."""
    raise NotImplementedError


def match_with_llm(candidates: pd.DataFrame) -> pd.DataFrame:
    """Tier 3: ask the LLM (llm.py) to decide pairs scored between fuzzy_low and fuzzy_high."""
    raise NotImplementedError
