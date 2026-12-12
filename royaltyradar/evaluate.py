"""Step 7 · End-to-end test: compare found issues with answer_key.csv ("38 din 40")."""

import pandas as pd

from .diagnose import Issue


def score(issues: list[Issue], answer_key: pd.DataFrame) -> tuple[int, int]:
    """Return (found, planted), matching on (song_id, territory, error_type)."""
    raise NotImplementedError
