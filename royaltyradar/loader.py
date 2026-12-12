"""Step 1 · Import: load the three CSVs, check them against the fixed schema, clean them."""

from __future__ import annotations

from pathlib import Path
from typing import IO

import pandas as pd

from .normalize import normalize_ipi, normalize_isrc, normalize_iswc, normalize_title, parse_share, parse_streams
from .schema import ANSWER_KEY, DSP_USAGE_COLUMNS, FILES, SOCIETIES, TERRITORIES

USAGE_KEY = ["territory", "dsp", "isrc_n", "reported_title", "period"]  # one DSP report line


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
            # object dtype: an unreadable share stays None (pandas would turn it into NaN, which
            # slips through `x or 0` and ends up as invalid JSON).
            df["share"] = pd.Series([parse_share(v) for v in df["share_pct"]], index=df.index, dtype=object)
        if "streams" in df:
            df["streams_n"] = df["streams"].map(parse_streams)
        out[key] = df.reset_index(drop=True)
    return out


def usable(frames: dict[str, pd.DataFrame]) -> dict[str, pd.DataFrame]:
    """What the analysis runs on: rows from known territories only, and each DSP line once
    (validate() reports what is dropped here)."""
    out = dict(frames)
    for key in ("registrations", "dsp_usage"):
        if key in out and "territory" in out[key]:
            out[key] = out[key][out[key]["territory"].isin(TERRITORIES)].reset_index(drop=True)
    if "dsp_usage" in out:
        out["dsp_usage"] = out["dsp_usage"].drop_duplicates(DSP_USAGE_COLUMNS).reset_index(drop=True)
    return out


def catalog_split_broken(catalog: pd.DataFrame) -> list[str]:
    """Songs whose catalog shares are unreadable or do not add up to 100%: not a truth to check splits against."""
    share = pd.to_numeric(catalog["share"], errors="coerce")
    unknown = share.isna().groupby(catalog["song_id"], sort=False).any()
    totals = share.groupby(catalog["song_id"], sort=False).sum()
    return [sid for sid in totals.index if unknown[sid] or abs(totals[sid] - 100) > 0.01]


def _codes_on_several_songs(catalog: pd.DataFrame, col: str) -> list[str]:
    songs = catalog[catalog[col] != ""].groupby(col)["song_id"].nunique()
    return sorted(songs[songs > 1].index)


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
        off = catalog_split_broken(catalog)
        if len(off):
            warnings.append(f"catalog.csv: shares do not add up to 100% for {', '.join(off[:5])}"
                            + ("…" if len(off) > 5 else "") + "; their splits are not checked")
        for col, label in (("isrc_n", "ISRC"), ("iswc_n", "ISWC")):
            shared = _codes_on_several_songs(catalog, col)
            if shared:
                warnings.append(f"catalog.csv: {len(shared)} {label} codes are used by more than one song; "
                                "those songs are matched by title instead")
        no_ipi = catalog.loc[catalog["ipi_n"] == "", "song_id"].unique()
        if len(no_ipi):
            warnings.append(f"catalog.csv: writers without an IPI on {', '.join(no_ipi[:5])}"
                            + ("…" if len(no_ipi) > 5 else "") + "; their IPIs at the societies are not checked")
    usage = frames.get("dsp_usage")
    if usage is not None and not usage.empty:
        exact = int(usage.duplicated(DSP_USAGE_COLUMNS).sum())
        if exact:
            warnings.append(f"dsp_usage.csv: {exact} duplicate rows, counted once")
        rest = usage.drop_duplicates(DSP_USAGE_COLUMNS)
        conflicting = int(rest.duplicated(USAGE_KEY).sum())
        if conflicting:
            warnings.append(f"dsp_usage.csv: {conflicting} rows report the same track, DSP and period "
                            "with different streams; all are counted")
    regs = frames.get("registrations")
    if regs is not None and not regs.empty:
        wrong = regs[regs["territory"].isin(TERRITORIES)
                     & (regs["society"].str.upper() != regs["territory"].map(SOCIETIES).str.upper())]
        if len(wrong):
            pairs = sorted({f"{s} in {t}" for t, s in zip(wrong["territory"], wrong["society"])})
            warnings.append(f"registrations.csv: society does not match the territory ({', '.join(pairs[:5])})")
        coded = regs[regs["iswc_n"] != ""]
        titles = coded.assign(t=coded["title"].map(normalize_title)).groupby(["territory", "iswc_n"])["t"].nunique()
        if int((titles > 1).sum()):
            warnings.append(f"registrations.csv: {int((titles > 1).sum())} works whose rows have different titles "
                            "for the same ISWC")
    return warnings
