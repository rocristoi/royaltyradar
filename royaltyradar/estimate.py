"""Step 4 · Estimate in €.

blocked € = streams × assumed average rate × missing share
The rate is an assumption (settings.rate_eur_per_stream): show it on screen.
"""

import pandas as pd

from .config import settings
from .diagnose import Issue


def blocked_eur(streams: int, missing_share_pct: float, rate: float = settings.rate_eur_per_stream) -> float:
    return streams * rate * missing_share_pct / 100


def totals_by_territory(issues: list[Issue]) -> pd.DataFrame:
    """Sum blocked € per territory, sorted descending.

    Columns: territory, blocked_eur, issues (count). The dashboard reads these names.
    """
    raise NotImplementedError
