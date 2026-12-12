"""Step 2 · Matching, in three tiers:
1. exact codes (ISRC for usage, ISWC for registrations)
2. similar titles (rapidfuzz on normalised titles; writer IPIs as extra evidence)
3. Claude decides the unclear cases (one batched call, cached)

Done when: "Piesa X (Radio Edit)" is linked to "Piesa X".

Every usage line and every registered work ends up with: song_id (or None),
match_method (isrc | iswc | title | llm | none), match_score (0-100), match_reason.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

import anthropic
import pandas as pd
from pydantic import BaseModel
from rapidfuzz import fuzz, process

from . import llm
from .config import settings
from .loader import clean
from .prompts import MATCH_SYSTEM, match_prompt
from .normalize import normalize_title, version_tag

METHODS = ["isrc", "iswc", "title", "llm", "none"]
MATCH_COLUMNS = ["song_id", "match_method", "match_score", "match_reason", "candidates"]


# ---------- the three tables being matched ----------


def _writers(rows: pd.DataFrame) -> list[dict]:
    return rows[["writer_name", "writer_ipi", "ipi_n", "share"]].to_dict("records")


def song_index(catalog: pd.DataFrame) -> pd.DataFrame:
    """One row per catalog song: the truth every other row is matched against."""
    rows = []
    for song_id, g in catalog.groupby("song_id", sort=False):
        first = g.iloc[0]
        rows.append(
            {
                "song_id": song_id,
                "title": first["title"],
                "artists": first["artists"],
                "isrc": first["isrc"],
                "iswc": first["iswc"],
                "isrc_n": first["isrc_n"],
                "iswc_n": first["iswc_n"],
                "norm_title": normalize_title(first["title"]),
                "writers": _writers(g),
                "ipis": frozenset(g["ipi_n"]) - {""},
            }
        )
    return pd.DataFrame(rows, columns=["song_id", "title", "artists", "isrc", "iswc", "isrc_n", "iswc_n",
                                       "norm_title", "writers", "ipis"])


def group_registrations(registrations: pd.DataFrame) -> pd.DataFrame:
    """One row per registered work: all writer rows with the same territory, society, title and ISWC."""
    rows = []
    for (territory, society, title, iswc_n), g in registrations.groupby(
        ["territory", "society", "title", "iswc_n"], sort=False
    ):
        rows.append(
            {
                "item_id": f"R{len(rows) + 1}",
                "territory": territory,
                "society": society,
                "title": title,
                "iswc": next((c for c in g["iswc"] if c), ""),
                "iswc_n": iswc_n,
                "norm_title": normalize_title(title),
                "writers": _writers(g),
                "ipis": frozenset(g["ipi_n"]) - {""},
            }
        )
    return pd.DataFrame(rows, columns=["item_id", "territory", "society", "title", "iswc", "iswc_n",
                                       "norm_title", "writers", "ipis"])


def group_usage(usage: pd.DataFrame) -> pd.DataFrame:
    """One row per (territory, ISRC, reported title), streams summed over DSPs and periods."""
    usage = usage.assign(streams_n=usage["streams_n"].fillna(0).astype(int))
    rows = []
    for (territory, isrc_n, title), g in usage.groupby(["territory", "isrc_n", "reported_title"], sort=False):
        rows.append(
            {
                "item_id": f"U{len(rows) + 1}",
                "territory": territory,
                "title": title,
                "isrc": next((c for c in g["isrc"] if c), ""),
                "isrc_n": isrc_n,
                "norm_title": normalize_title(title),
                "version": version_tag(title),
                "dsps": sorted(set(g["dsp"])),
                "streams": int(g["streams_n"].sum()),
            }
        )
    return pd.DataFrame(rows, columns=["item_id", "territory", "title", "isrc", "isrc_n", "norm_title",
                                       "version", "dsps", "streams"])


def _with_match(items: pd.DataFrame, song_id, method: str, score, reason, candidates=None) -> pd.DataFrame:
    n = len(items)
    return items.assign(
        song_id=song_id,
        match_method=method,
        match_score=score,
        match_reason=reason,
        candidates=candidates if candidates is not None else [[] for _ in range(n)],
    )


# ---------- tier 1 · codes ----------


def match_by_codes(songs: pd.DataFrame, items: pd.DataFrame, code: str) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Exact match on a normalised code ('isrc' or 'iswc'). Returns (matched, unmatched)."""
    col = f"{code}_n"
    lookup = {c: s for c, s in zip(songs[col], songs["song_id"]) if c}
    hit = items[col].map(lookup)
    found = hit.notna()
    matched = _with_match(items[found], hit[found].values, code, 100.0, f"{code.upper()} identic")
    return matched, items[~found]


# ---------- tier 2 · similar titles ----------

IPI_BONUS = 10  # a registration whose writers' IPIs overlap the song's: more likely the same work
IPI_PENALTY = 15  # registered writers, none of them the song's: less likely


def title_score(item: pd.Series, song: pd.Series) -> float:
    """token_sort_ratio on normalised titles, nudged by writer IPIs when the item has writers.
    Not token_set_ratio: it scores 'Dor' vs 'Dor de mare' as 100."""
    score = fuzz.token_sort_ratio(item["norm_title"], song["norm_title"])
    item_ipis = item.get("ipis")
    if item_ipis and song["ipis"]:
        score += IPI_BONUS if item_ipis & song["ipis"] else -IPI_PENALTY
    return round(max(0.0, min(100.0, score)), 1)


def match_by_title(
    songs: pd.DataFrame, items: pd.DataFrame, high: float | None = None, low: float | None = None
) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """Returns (matched, ambiguous, unmatched). score >= high and no tie -> matched;
    low <= score < high, or a tie between two songs -> ambiguous (left to Claude)."""
    high = settings.fuzzy_high if high is None else high
    low = settings.fuzzy_low if low is None else low
    choices = songs["norm_title"].tolist()
    buckets: dict[str, list] = {"matched": [], "ambiguous": [], "unmatched": []}

    for _, item in items.iterrows():
        hits = process.extract(item["norm_title"], choices, scorer=fuzz.token_sort_ratio, limit=5)
        cands = sorted(
            ((songs.iloc[i]["song_id"], title_score(item, songs.iloc[i])) for _, _, i in hits),
            key=lambda c: -c[1],
        )[:3]
        best_id, best = cands[0] if cands else (None, 0.0)
        tie = len(cands) > 1 and cands[1][1] >= best
        row = item.to_dict()
        if best >= high and not tie:
            buckets["matched"].append(
                {**row, "song_id": best_id, "match_method": "title", "match_score": best,
                 "match_reason": f"titlu asemănător (scor {best:.0f})", "candidates": cands}
            )
        elif best >= low:
            buckets["ambiguous"].append(
                {**row, "song_id": None, "match_method": "none", "match_score": best,
                 "match_reason": "neclar: titlu parțial asemănător", "candidates": [c for c in cands if c[1] >= low]}
            )
        else:
            buckets["unmatched"].append(
                {**row, "song_id": None, "match_method": "none", "match_score": best,
                 "match_reason": "niciun titlu asemănător în catalog", "candidates": cands[:1]}
            )
    columns = list(items.columns) + MATCH_COLUMNS
    out = tuple(pd.DataFrame(buckets[k], columns=columns, index=[r["item_id"] for r in buckets[k]])
                for k in ("matched", "ambiguous", "unmatched"))
    return out  # type: ignore[return-value]


# ---------- tier 3 · Claude decides the unclear cases ----------


class MatchDecision(BaseModel):
    item_id: str
    song_id: str | None
    confidence: Literal["high", "medium", "low"]
    reason: str


class MatchDecisions(BaseModel):
    decisions: list[MatchDecision]


def _llm_item(item: pd.Series, songs: pd.DataFrame, source: str) -> dict:
    by_id = songs.set_index("song_id")
    out = {
        "item_id": item["item_id"],
        "source": source,
        "territory": item["territory"],
        "title": item["title"],
        "candidates": [
            {"song_id": sid, "title": by_id.at[sid, "title"], "artists": by_id.at[sid, "artists"],
             "writers": [w["writer_name"] for w in by_id.at[sid, "writers"]]}
            for sid, _ in item["candidates"]
        ],
    }
    if isinstance(item.get("writers"), list):
        out["writers"] = [w["writer_name"] for w in item["writers"]]
    return out


def match_with_llm(ambiguous: pd.DataFrame, songs: pd.DataFrame, source: str) -> pd.DataFrame:
    """One batched call for all ambiguous items. A song_id Claude returns is accepted only if it is
    one of that item's candidates and the confidence is not low. Offline, refused or unreachable:
    the items stay unmatched, with the reason shown in the UI."""
    if ambiguous.empty or not settings.llm_matching:
        return ambiguous
    items = [_llm_item(row, songs, source) for _, row in ambiguous.sort_values("item_id").iterrows()]
    try:
        result = llm.complete_json(MATCH_SYSTEM, match_prompt(items), MatchDecisions)
    except (llm.LLMUnavailable, RuntimeError, anthropic.APIError) as e:
        reason = f"neclar; AI indisponibil ({e})"
        return ambiguous.assign(match_reason=reason)

    decisions = {d.item_id: d for d in result.decisions}
    out = ambiguous.copy()
    for idx, row in out.iterrows():
        d = decisions.get(row["item_id"])
        allowed = {sid for sid, _ in row["candidates"]}
        if d is None:
            out.at[idx, "match_reason"] = "neclar; Claude nu a răspuns pentru acest rând"
        elif d.song_id in allowed and d.confidence != "low":
            out.at[idx, "song_id"] = d.song_id
            out.at[idx, "match_method"] = "llm"
            out.at[idx, "match_reason"] = f"Claude: {d.reason}"
        else:
            out.at[idx, "match_reason"] = f"Claude: {d.reason}"
    return out


# ---------- all tiers ----------


@dataclass
class Matches:
    songs: pd.DataFrame
    usage: pd.DataFrame  # grouped usage lines + match columns
    registrations: pd.DataFrame  # registered works + match columns

    @property
    def stats(self) -> dict[str, dict[str, int]]:
        """How many lines each tier linked, per table: {"usage": {"isrc": 210, ...}, ...}."""
        out = {}
        for name, df in (("usage", self.usage), ("registrations", self.registrations)):
            counts = df["match_method"].value_counts()
            out[name] = {m: int(counts.get(m, 0)) for m in METHODS}
        return out

    @property
    def unmatched_streams(self) -> int:
        return int(self.usage.loc[self.usage["song_id"].isna(), "streams"].sum())


def match_all(frames: dict[str, pd.DataFrame]) -> Matches:
    """Run the tiers on cleaned (or raw) frames."""
    if "isrc_n" not in frames["catalog"]:
        frames = clean(frames)
    songs = song_index(frames["catalog"])
    usage = group_usage(frames["dsp_usage"])
    regs = group_registrations(frames["registrations"])

    linked = {}
    sources = {"usage": "DSP stream report", "registrations": "collecting society registration"}
    for name, items, code in (("usage", usage, "isrc"), ("registrations", regs, "iswc")):
        by_code, rest = match_by_codes(songs, items, code)
        by_title, ambiguous, unmatched = match_by_title(songs, rest)
        ambiguous = match_with_llm(ambiguous, songs, sources[name])
        parts = [df for df in (by_code, by_title, ambiguous, unmatched) if not df.empty]
        order = {item_id: i for i, item_id in enumerate(items["item_id"])}
        merged = pd.concat(parts, ignore_index=True) if parts else _with_match(items, None, "none", 0.0, "")
        linked[name] = merged.sort_values("item_id", key=lambda s: s.map(order)).reset_index(drop=True)

    return Matches(songs=songs, usage=linked["usage"], registrations=linked["registrations"])
