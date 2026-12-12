"""Step 4 · Estimate in €.

blocked € = streams × assumed rate in that territory × missing share
The rates are assumptions (settings.rates): show them on screen.

One song × territory can have several issues (say, a wrong title and a wrong split).
Each issue keeps its own € ("what fixing this one brings"), but totals cap the missing
share at 100% per song × territory, so the same money is never counted twice.
"""

from __future__ import annotations

import pandas as pd

from .config import settings
from .diagnose import COUNTRY, Issue, fmt_int


def rate_for(territory: str) -> float:
    return settings.rates.get(territory, settings.rate_eur_per_stream)


def blocked_eur(streams: int, missing_share_pct: float, rate: float = settings.rate_eur_per_stream) -> float:
    return streams * rate * missing_share_pct / 100


def apply_estimates(issues: list[Issue]) -> None:
    for issue in issues:
        issue.blocked_eur = round(blocked_eur(issue.streams, issue.missing_share_pct, rate_for(issue.territory)), 2)


def capped_by_song_territory(issues: list[Issue]) -> pd.DataFrame:
    """One row per song × territory: blocked € with the missing share capped at 100%."""
    if not issues:
        return pd.DataFrame(columns=["song_id", "territory", "streams", "missing_share_pct", "blocked_eur", "issues"])
    df = pd.DataFrame(
        [{"song_id": i.song_id, "territory": i.territory, "streams": i.streams, "missing": i.missing_share_pct}
         for i in issues]
    )
    g = df.groupby(["song_id", "territory"], sort=False).agg(
        streams=("streams", "max"), missing_share_pct=("missing", "sum"), issues=("missing", "size")
    ).reset_index()
    g["missing_share_pct"] = g["missing_share_pct"].clip(upper=100)
    g["blocked_eur"] = [
        round(blocked_eur(s, m, rate_for(t)), 2) for s, m, t in zip(g["streams"], g["missing_share_pct"], g["territory"])
    ]
    return g


def totals_by_territory(issues: list[Issue]) -> pd.DataFrame:
    """Sum blocked € per territory, sorted descending.

    Columns: territory, blocked_eur, issues (count), songs (count). The dashboard reads these names.
    """
    capped = capped_by_song_territory(issues)
    if capped.empty:
        return pd.DataFrame(columns=["territory", "blocked_eur", "issues", "songs"])
    out = capped.groupby("territory").agg(
        blocked_eur=("blocked_eur", "sum"), issues=("issues", "sum"), songs=("song_id", "nunique")
    ).reset_index()
    out["blocked_eur"] = out["blocked_eur"].round(2)
    return out.sort_values("blocked_eur", ascending=False, ignore_index=True)


def headline(by_territory: pd.DataFrame) -> str:
    """'18.400 € blocați, cei mai mulți în Germania și Turcia.'"""
    if by_territory is None or by_territory.empty or by_territory["blocked_eur"].sum() <= 0:
        return "Niciun ban blocat găsit."
    total = by_territory["blocked_eur"].sum()
    rows = by_territory[by_territory["blocked_eur"] > 0]
    # The biggest country, plus the second when it holds at least a fifth of the money.
    top = [rows.iloc[0]["territory"]]
    if len(rows) > 1 and rows.iloc[1]["blocked_eur"] >= 0.2 * total:
        top.append(rows.iloc[1]["territory"])
    top = [COUNTRY.get(t, t) for t in top]
    where = " și ".join(top)
    lead = "cei mai mulți în" if len(rows) > len(top) else "în"
    return f"{fmt_int(round(total))} € blocați, {lead} {where}."
