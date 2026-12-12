"""Step 1 · Import: load the three CSVs and check them against the fixed schema."""

from pathlib import Path
from typing import IO

import pandas as pd

from .schema import FILES


class SchemaError(ValueError):
    pass


def read_csv(source: str | Path | IO, expected: list[str], name: str) -> pd.DataFrame:
    df = pd.read_csv(source, dtype=str, keep_default_na=False)
    missing = [c for c in expected if c not in df.columns]
    if missing:
        raise SchemaError(f"{name}: missing columns {missing}")
    return df[expected]


def load_dir(data_dir: str | Path) -> dict[str, pd.DataFrame]:
    """Load catalog, registrations and dsp_usage from a folder."""
    data_dir = Path(data_dir)
    return {key: read_csv(data_dir / fname, cols, fname) for key, (fname, cols) in FILES.items()}
