"""Step 1 · Import: load the three CSVs, check them against the fixed schema, clean them."""

from __future__ import annotations

from pathlib import Path
from typing import IO

import pandas as pd

from .normalize import normalize_ipi, normalize_isrc, normalize_iswc, parse_share, parse_streams
from .schema import ANSWER_KEY, FILES, TERRITORIES


class SchemaError(ValueError):
    pass


def read_csv(source: str | Path | IO, expected: list[str], name: str) -> pd.DataFrame:
    df = pd.read_csv(source, dtype=str, keep_default_na=False)
    df.columns = [c.strip() for c in df.columns]
    missing = [c for c in expected if c not in df.columns]
    if missing:
        raise SchemaError(f"{name}: missing columns {missing}")
    return df[expected]


def load_dir(data_dir: str | Path) -> dict[str, pd.DataFrame]:
    """Load catalog, registrations and dsp_usage from a folder (raw strings, as in the files)."""
    data_dir = Path(data_dir)
    return {key: read_csv(data_dir / fname, cols, fname) for key, (fname, cols) in FILES.items()}


def load_answer_key(data_dir: str | Path) -> pd.DataFrame | None:
    path = Path(data_dir) / ANSWER_KEY[0]
    if not path.exists():
        return None
    return read_csv(path, ANSWER_KEY[1], ANSWER_KEY[0])


def clean(frames: dict[str, pd.DataFrame]) -> dict[str, pd.DataFrame]:
    """Typed copies of the raw frames. Original columns keep their text (shown on screen);
    normalised codes go in new *_n columns, shares and streams become numbers."""
    out = {}
    for key, df in frames.items():
        df = df.apply(lambda col: col.str.strip()).copy()
        if "territory" in df:
            df["territory"] = df["territory"].str.upper()
        if "isrc" in df:
            df["isrc_n"] = df["isrc"].map(normalize_isrc)
        if "iswc" in df:
            df["iswc_n"] = df["iswc"].map(normalize_iswc)
        if "writer_ipi" in df:
            df["ipi_n"] = df["writer_ipi"].map(normalize_ipi)
        if "share_pct" in df:
            df["share"] = df["share_pct"].map(parse_share)
        if "streams" in df:
            df["streams_n"] = df["streams"].map(parse_streams)
        out[key] = df.reset_index(drop=True)
    return out


def validate(frames: dict[str, pd.DataFrame]) -> list[str]:
    """Problems in the files themselves (not royalty issues). Non-fatal: shown on the import page.
    Expects frames from clean()."""
    warnings = []
    for key, df in frames.items():
        fname = FILES[key][0]
        if "territory" in df:
            unknown = sorted(set(df["territory"]) - set(TERRITORIES))
            if unknown:
                warnings.append(f"{fname}: unknown territories {unknown}, left out of the analysis")
        if "share" in df:
            bad = int(df["share"].isna().sum())
            if bad:
                warnings.append(f"{fname}: {bad} rows where share_pct is not a number")
        if "streams_n" in df:
            bad = int(df["streams_n"].isna().sum())
            if bad:
                warnings.append(f"{fname}: {bad} rows where streams is not a number, counted as 0")
    catalog = frames.get("catalog")
    if catalog is not None and not catalog.empty:
        dupes = catalog.duplicated(["song_id", "writer_name"]).sum()
        if dupes:
            warnings.append(f"catalog.csv: {dupes} writers listed twice on the same song")
        totals = catalog.groupby("song_id")["share"].sum()
        off = totals[(totals - 100).abs() > 0.01]
        if len(off):
            warnings.append(f"catalog.csv: cotele nu dau 100% la {', '.join(off.index[:5])}"
                            + ("…" if len(off) > 5 else ""))
    return warnings
