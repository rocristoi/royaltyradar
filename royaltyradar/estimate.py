"""Step 4 · Estimate in €.

blocked € = streams × assumed rate in that territory × missing share
The rates are assumptions (settings.rates): show them on screen.

One song × territory can have several issues (say, a wrong title and a wrong split).
Each issue keeps its own € ("what fixing this one brings"). Totals combine them so the same
money is never counted twice:
- share loss (unregistered, splits, writers, duplicates): per writer, the largest share any
  issue says that writer loses, summed over writers (a missing writer is both a split and a
  writer issue: counted once);
- link risk (no ISWC, another ISWC, another title): odds that the society fails to link the
  work, combined as 1 − Π(1 − r), applied to the money that still reaches the writers.
"""

from __future__ import annotations

import pandas as pd

from .config import settings
from .diagnose import COUNTRY, Issue, fmt_int
from .schema import LINK_RISK


def rate_for(territory: str) -> float:
    return settings.rates.get(territory, settings.rate_eur_per_stream)


def blocked_eur(streams: int, missing_share_pct: float, rate: float = settings.rate_eur_per_stream) -> float:
    return streams * rate * missing_share_pct / 100


def apply_estimates(issues: list[Issue]) -> None:
    for issue in issues:
        issue.blocked_eur = round(blocked_eur(issue.streams, issue.missing_share_pct, rate_for(issue.territory)), 2)


def combined_missing(issues: list[Issue]) -> float:
    """The share of the money blocked by all these issues together (same song × territory)."""
    by_writer: dict[str, float] = {}
    keep = 1.0  # chance the society still links the work
    for i in issues:
        kind = getattr(i.error_type, "value", i.error_type)
        if kind in LINK_RISK:
            keep *= 1 - min(100.0, i.missing_share_pct) / 100
            continue
        for key, lost in (i.lost_by_writer or {"*": i.missing_share_pct}).items():
            by_writer[key] = max(by_writer.get(key, 0.0), lost)
    share_loss = min(100.0, by_writer.get("*", 0.0) + sum(v for k, v in by_writer.items() if k != "*"))
    return round(share_loss + (100 - share_loss) * (1 - keep), 2)


def capped_by_song_territory(issues: list[Issue]) -> pd.DataFrame:
    """One row per song × territory: blocked € with the issues combined (see the module docstring)."""
    columns = ["song_id", "territory", "streams", "missing_share_pct", "blocked_eur", "issues"]
    if not issues:
        return pd.DataFrame(columns=columns)
    groups: dict[tuple[str, str], list[Issue]] = {}
    for i in issues:
        groups.setdefault((i.song_id, i.territory), []).append(i)
    rows = []
    for (song_id, territory), group in groups.items():
        streams = max(i.streams for i in group)
        missing = combined_missing(group)
        rows.append({"song_id": song_id, "territory": territory, "streams": streams, "missing_share_pct": missing,
                     "blocked_eur": round(blocked_eur(streams, missing, rate_for(territory)), 2), "issues": len(group)})
    return pd.DataFrame(rows, columns=columns)


def totals_by_song(issues: list[Issue]) -> dict[str, float]:
    """Blocked € per song, combined like the territory totals (so the two add up to the same)."""
    capped = capped_by_song_territory(issues)
    return {k: round(float(v), 2) for k, v in capped.groupby("song_id")["blocked_eur"].sum().items()}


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
    """'€18,400 blocked, most of it in Germany and Turkey.'"""
    if by_territory is None or by_territory.empty or by_territory["blocked_eur"].sum() <= 0:
        return "No blocked money found."
    total = by_territory["blocked_eur"].sum()
    rows = by_territory[by_territory["blocked_eur"] > 0]
    # The biggest country, plus the second when it holds at least a fifth of the money.
    top = [rows.iloc[0]["territory"]]
    if len(rows) > 1 and rows.iloc[1]["blocked_eur"] >= 0.2 * total:
        top.append(rows.iloc[1]["territory"])
    top = [COUNTRY.get(t, t) for t in top]
    where = " and ".join(top)
    lead = "most of it in" if len(rows) > len(top) else "in"
    return f"€{fmt_int(round(total))} blocked, {lead} {where}."
