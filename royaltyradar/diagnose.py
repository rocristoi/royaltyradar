"""Step 3 · Diagnosis: each problem gets a type (🔴 🟠 🟡), a territory, a song and a plain-words note.

The catalog is the truth. For every song × territory we compare it with what the society
registered (the works matched to the song) and with the streams reported there.
missing_share_pct is the part of the money that does not reach the right writers;
estimate.py turns it into €.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import pandas as pd
from rapidfuzz import fuzz

from .config import settings
from .matching import Matches, match_all
from .normalize import normalize_name
from .schema import SOCIETIES, TERRITORIES, ErrorType

COUNTRY = {"RO": "Romania", "DE": "Germany", "TR": "Turkey", "FR": "France"}
NAME_MATCH = 85  # writer names at least this similar (normalised) are the same person


@dataclass
class Issue:
    song_id: str
    territory: str
    error_type: ErrorType
    note: str
    streams: int = 0
    missing_share_pct: float = 0.0  # share of the money that does not reach the writers
    blocked_eur: float = 0.0
    title: str = ""
    society: str = ""
    match_method: str = ""  # how the streams were linked to the song (isrc / title / llm)
    evidence: dict = field(default_factory=dict)  # catalog vs registered values, for the UI and the request


def fmt_int(n: int) -> str:
    return f"{n:,}"


def fmt_pct(x: float) -> str:
    return f"{x:g}%"


# ---------- writers ----------


def pair_writers(catalog: list[dict], registered: list[dict]) -> list[tuple[dict | None, dict | None, str]]:
    """Pair each catalog writer with a registered one: same IPI first, then a similar name.
    Returns (catalog_writer | None, registered_writer | None, how) with how in {ipi, name, missing, extra}."""
    pairs = []
    left = list(registered)
    pending = []
    for cw in catalog:
        reg = next((r for r in left if cw["ipi_n"] and r["ipi_n"] == cw["ipi_n"]), None)
        if reg is not None:
            left.remove(reg)
            pairs.append((cw, reg, "ipi"))
        else:
            pending.append(cw)
    for cw in pending:
        scored = [(fuzz.ratio(normalize_name(cw["writer_name"]), normalize_name(r["writer_name"])), r) for r in left]
        score, reg = max(scored, key=lambda s: s[0], default=(0, None))
        if reg is not None and score >= NAME_MATCH:
            left.remove(reg)
            pairs.append((cw, reg, "name"))
        else:
            pairs.append((cw, None, "missing"))
    pairs += [(None, r, "extra") for r in left]
    return pairs


def _writer(w: dict | None) -> dict | None:
    return None if w is None else {"name": w["writer_name"], "ipi": w["writer_ipi"], "share": w["share"]}


# ---------- the six checks ----------
# Each takes the context of one song × territory and returns the issues it finds.


@dataclass
class Context:
    song: pd.Series
    territory: str
    streams: int
    work: pd.Series | None  # the registered work matched to the song in this territory
    society: str
    match_method: str

    def issue(self, error_type: ErrorType, note: str, missing: float, **evidence) -> Issue:
        return Issue(
            song_id=self.song["song_id"], territory=self.territory, error_type=error_type, note=note,
            streams=self.streams, missing_share_pct=round(min(100.0, max(0.0, missing)), 2),
            title=self.song["title"], society=self.society, match_method=self.match_method, evidence=evidence,
        )


def check_unregistered(c: Context) -> list[Issue]:
    if c.work is not None or c.streams <= 0:
        return []
    return [c.issue(
        ErrorType.UNREGISTERED,
        f"Streamed in {COUNTRY.get(c.territory, c.territory)} ({fmt_int(c.streams)} streams) "
        f"but not registered with {c.society}.",
        100,
        writers=[_writer(w) for w in c.song["writers"]], iswc=c.song["iswc"],
    )]


def _total(work: pd.Series) -> float:
    return round(sum(w["share"] or 0 for w in work["writers"]), 2)


def check_split_total(c: Context) -> list[Issue]:
    if c.work is None:
        return []
    total = _total(c.work)
    if abs(total - 100) <= 0.01:
        return []
    return [c.issue(
        ErrorType.SPLIT_NOT_100,
        f"At {c.society}, the writer shares add up to {fmt_pct(total)} instead of 100%.",
        abs(100 - total),
        registered_total=total,
        writers=[{"catalog": _writer(cw), "registered": _writer(rw)}
                 for cw, rw, _ in pair_writers(c.song["writers"], c.work["writers"])],
    )]


def check_split_mismatch(c: Context) -> list[Issue]:
    if c.work is None or abs(_total(c.work) - 100) > 0.01:
        return []
    diffs = [(cw, rw) for cw, rw, _ in pair_writers(c.song["writers"], c.work["writers"])
             if cw and rw and abs((cw["share"] or 0) - (rw["share"] or 0)) > 0.01]
    if not diffs:
        return []
    parts = [f"{cw['writer_name']} has {fmt_pct(rw['share'])} instead of {fmt_pct(cw['share'])}" for cw, rw in diffs]
    return [c.issue(
        ErrorType.SPLIT_MISMATCH,
        f"At {c.society}, " + "; ".join(parts) + ".",
        sum(max(0.0, cw["share"] - rw["share"]) for cw, rw in diffs),
        writers=[{"catalog": _writer(cw), "registered": _writer(rw)} for cw, rw in diffs],
    )]


def check_writers(c: Context) -> list[Issue]:
    if c.work is None:
        return []
    problems, parts, missing = [], [], 0.0
    for cw, rw, how in pair_writers(c.song["writers"], c.work["writers"]):
        if how == "missing":
            parts.append(f"{cw['writer_name']} is missing")
            problem = "missing"
        elif how == "extra":
            parts.append(f"\"{rw['writer_name']}\" is not a writer of this song")
            problem = "extra"
        elif cw["ipi_n"] != rw["ipi_n"]:
            if rw["ipi_n"]:
                parts.append(f"{cw['writer_name']} has IPI {rw['writer_ipi']} instead of {cw['writer_ipi']}")
            else:
                spelled = (f" appears as \"{rw['writer_name']}\","
                           if rw["writer_name"].strip() != cw["writer_name"].strip() else "")
                parts.append(f"{cw['writer_name']}{spelled} without an IPI (correct: {cw['writer_ipi']})")
            problem = "ipi"
        elif normalize_name(cw["writer_name"]) != normalize_name(rw["writer_name"]):
            parts.append(f"{cw['writer_name']} is spelled \"{rw['writer_name']}\"")
            problem = "name"
        else:
            continue
        problems.append({"catalog": _writer(cw), "registered": _writer(rw), "problem": problem})
        missing += (cw or rw)["share"] or 0
    if not problems:
        return []
    return [c.issue(ErrorType.WRONG_WRITER, f"At {c.society}, " + "; ".join(parts) + ".", missing, writers=problems)]


def check_iswc(c: Context) -> list[Issue]:
    if c.work is None or not c.song["iswc_n"] or c.work["iswc_n"]:
        return []
    return [c.issue(
        ErrorType.MISSING_ISWC,
        f"The {c.society} registration has no ISWC ({c.song['iswc']}), so it can only be linked to the song by title.",
        settings.risk_missing_iswc,
        catalog_iswc=c.song["iswc"], registered_iswc="",
    )]


def check_title(c: Context) -> list[Issue]:
    if c.work is None or c.work["title"].strip() == c.song["title"].strip():
        return []
    return [c.issue(
        ErrorType.TITLE_MISMATCH,
        f"At {c.society}, the work is registered as \"{c.work['title']}\" instead of \"{c.song['title']}\".",
        settings.risk_title,
        catalog_title=c.song["title"], registered_title=c.work["title"],
    )]


CHECKS = [check_unregistered, check_split_total, check_split_mismatch, check_writers, check_iswc, check_title]


# ---------- all songs × territories ----------


def diagnose(matches: Matches) -> list[Issue]:
    """Run every check on every song × territory that has streams or a registration."""
    usage = matches.usage[matches.usage["song_id"].notna()]
    regs = matches.registrations[matches.registrations["song_id"].notna()]
    streams = usage.groupby(["song_id", "territory"])["streams"].sum()
    # How the streams were linked: the method that brought the most streams.
    method = (usage.groupby(["song_id", "territory", "match_method"])["streams"].sum()
              .reset_index().sort_values("streams").drop_duplicates(["song_id", "territory"], keep="last")
              .set_index(["song_id", "territory"])["match_method"])
    works = {key: g for key, g in regs.groupby(["song_id", "territory"])}

    issues: list[Issue] = []
    for _, song in matches.songs.iterrows():
        for t in TERRITORIES:
            key = (song["song_id"], t)
            n = int(streams.get(key, 0))
            work_rows = works.get(key)
            if n <= 0 and work_rows is None:
                continue
            # Several works for one song in one territory: check each (duplicate registrations).
            candidates = [None] if work_rows is None else [w for _, w in work_rows.iterrows()]
            for work in candidates:
                ctx = Context(song=song, territory=t, streams=n, work=work,
                              society=work["society"] if work is not None else SOCIETIES.get(t, t),
                              match_method=str(method.get(key, "")))
                for check in CHECKS:
                    issues.extend(check(ctx))
    return issues


def diagnose_frames(frames: dict[str, pd.DataFrame]) -> tuple[list[Issue], Matches]:
    matches = match_all(frames)
    return diagnose(matches), matches
