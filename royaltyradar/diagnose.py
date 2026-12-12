"""Step 3 · Diagnosis: each problem gets a type (🔴 🟠 🟡), a territory and a song."""

from dataclasses import dataclass

import pandas as pd

from .schema import ErrorType


@dataclass
class Issue:
    song_id: str
    territory: str
    error_type: ErrorType
    note: str
    streams: int = 0
    missing_share_pct: float = 0.0  # share of the money that does not reach the writers
    blocked_eur: float = 0.0


def diagnose(catalog: pd.DataFrame, registrations: pd.DataFrame, usage: pd.DataFrame) -> list[Issue]:
    """Run all six checks and return one Issue per (song, territory, error type)."""
    raise NotImplementedError
