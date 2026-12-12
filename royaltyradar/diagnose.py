"""Step 3 · Diagnosis: each problem gets a type (🔴 🟠 🟡), a territory, a song and a plain-words note.

The catalog is the truth. For every song × territory we compare it with what the society
registered (the works matched to the song) and with the streams reported there.
missing_share_pct is the part of the money that does not reach the right writers;
estimate.py turns it into €.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field

import pandas as pd
from rapidfuzz import fuzz

from .config import settings
from .loader import catalog_split_broken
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
    work_id: str = ""  # the registered work this issue is about (registration item_id), "" when there is none
    # Share of the money each writer does not get, by writer key ("*" = the whole work). estimate.py
    # combines these per song × territory so two checks never count the same writer's money twice.
    lost_by_writer: dict = field(default_factory=dict)


def fmt_int(n: int) -> str:
    return f"{n:,}"


def fmt_pct(x: float | None) -> str:
    return "?%" if share(x) is None else f"{x:g}%"


def share(x) -> float | None:
    """A writer share as a number, or None when it is unknown (None, NaN or not a number)."""
    try:
        value = float(x)
    except (TypeError, ValueError):
        return None
    return None if math.isnan(value) else value


def shares_known(writers: list[dict]) -> bool:
    return all(share(w["share"]) is not None for w in writers)


def writer_key(w: dict) -> str:
    """Stable id of a writer across checks: the IPI, else the normalised name."""
    return w["ipi_n"] or "name:" + normalize_name(w["writer_name"])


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
    catalog_ok: bool = True  # catalog shares readable and adding up to 100: a truth to check splits against
    lookalikes: list = field(default_factory=list)  # unlinked registrations here that may be this song

    def issue(self, error_type: ErrorType, note: str, missing: float, lost: dict | None = None,
              work_id: str | None = None, **evidence) -> Issue:
        missing = round(min(100.0, max(0.0, missing)), 2)
        return Issue(
            song_id=self.song["song_id"], territory=self.territory, error_type=error_type, note=note,
            streams=self.streams, missing_share_pct=missing,
            title=self.song["title"], society=self.society, match_method=self.match_method, evidence=evidence,
            work_id=(self.work["item_id"] if self.work is not None else "") if work_id is None else work_id,
            lost_by_writer={k: round(v, 2) for k, v in lost.items() if v > 0} if lost is not None else {"*": missing},
        )


def _registered(work: pd.Series) -> dict:
    return {"item_id": work["item_id"], "title": work["title"], "iswc": work["iswc"],
            "writers": [_writer(w) for w in work["writers"]]}


def check_unregistered(c: Context) -> list[Issue]:
    if c.work is not None or c.streams <= 0:
        return []
    if c.lookalikes:
        other, why = c.lookalikes[0]
        return [c.issue(
            ErrorType.POSSIBLY_REGISTERED,
            f"Streamed in {COUNTRY.get(c.territory, c.territory)} ({fmt_int(c.streams)} streams) but not linked to "
            f"any {c.society} registration. {c.society} has \"{other['title']}\" with {why}: probably this work, "
            "registered under another title.",
            100, work_id=other["item_id"],
            writers=[_writer(w) for w in c.song["writers"]], iswc=c.song["iswc"],
            registered=_registered(other), candidates=[_registered(w) for w, _ in c.lookalikes],
        )]
    return [c.issue(
        ErrorType.UNREGISTERED,
        f"Streamed in {COUNTRY.get(c.territory, c.territory)} ({fmt_int(c.streams)} streams) "
        f"but not registered with {c.society}.",
        100,
        writers=[_writer(w) for w in c.song["writers"]], iswc=c.song["iswc"],
    )]


def _total(work: pd.Series) -> float:
    return round(sum(share(w["share"]) or 0 for w in work["writers"]), 2)


def _short_by_writer(c: Context) -> dict[str, float]:
    """What each catalog writer is missing at the society: catalog share minus registered share."""
    lost = {}
    for cw, rw, _ in pair_writers(c.song["writers"], c.work["writers"]):
        if cw is not None:
            lost[writer_key(cw)] = max(0.0, (share(cw["share"]) or 0) - (share(rw["share"]) or 0 if rw else 0))
    return lost


def check_split_total(c: Context) -> list[Issue]:
    if c.work is None or not shares_known(c.work["writers"]):
        return []  # an unreadable share is a file problem (reported on import), not a split
    total = _total(c.work)
    if abs(total - 100) <= 0.01:
        return []
    # Over 100%: the claims conflict and societies hold the whole work. Under: the gap is unpaid.
    over = total > 100
    missing = 100.0 if over else 100 - total
    return [c.issue(
        ErrorType.SPLIT_NOT_100,
        f"At {c.society}, the writer shares add up to {fmt_pct(total)} instead of 100%.",
        missing,
        lost={"*": 100.0} if over or not c.catalog_ok else _short_by_writer(c),
        registered_total=total,
        writers=[{"catalog": _writer(cw), "registered": _writer(rw)}
                 for cw, rw, _ in pair_writers(c.song["writers"], c.work["writers"])],
    )]


def check_split_mismatch(c: Context) -> list[Issue]:
    if c.work is None or not c.catalog_ok or not shares_known(c.work["writers"]) or abs(_total(c.work) - 100) > 0.01:
        return []
    diffs = [(cw, rw) for cw, rw, _ in pair_writers(c.song["writers"], c.work["writers"])
             if cw and rw and abs(share(cw["share"]) - share(rw["share"])) > 0.01]
    if not diffs:
        return []
    parts = [f"{cw['writer_name']} has {fmt_pct(rw['share'])} instead of {fmt_pct(cw['share'])}" for cw, rw in diffs]
    lost = {writer_key(cw): max(0.0, share(cw["share"]) - share(rw["share"])) for cw, rw in diffs}
    return [c.issue(
        ErrorType.SPLIT_MISMATCH,
        f"At {c.society}, " + "; ".join(parts) + ".",
        sum(lost.values()),
        lost=lost,
        writers=[{"catalog": _writer(cw), "registered": _writer(rw)} for cw, rw in diffs],
    )]


def check_writers(c: Context) -> list[Issue]:
    """Missing, extra or wrong writers. How much of a writer's share is at risk depends on the problem:
    societies pay by IPI, so a wrong IPI or a missing writer blocks the whole share, a missing IPI
    part of it (risk_missing_ipi) and a spelling difference with the right IPI little (risk_name)."""
    if c.work is None:
        return []
    problems, parts, lost = [], [], {}
    for cw, rw, how in pair_writers(c.song["writers"], c.work["writers"]):
        spelled_differently = rw is not None and cw is not None and \
            normalize_name(cw["writer_name"]) != normalize_name(rw["writer_name"])
        if how == "missing":
            parts.append(f"{cw['writer_name']} is missing")
            problem, weight = "missing", 100.0
        elif how == "extra":
            parts.append(f"\"{rw['writer_name']}\" is not a writer of this song")
            problem, weight = "extra", 100.0
        elif cw["ipi_n"] and cw["ipi_n"] != rw["ipi_n"]:
            if rw["ipi_n"]:
                parts.append(f"{cw['writer_name']} has IPI {rw['writer_ipi']} instead of {cw['writer_ipi']}")
                problem, weight = "ipi", 100.0
            else:
                spelled = (f" appears as \"{rw['writer_name']}\","
                           if rw["writer_name"].strip() != cw["writer_name"].strip() else "")
                parts.append(f"{cw['writer_name']}{spelled} without an IPI (correct: {cw['writer_ipi']})")
                problem, weight = "ipi", settings.risk_missing_ipi
        elif spelled_differently:
            # Also when the catalog has no IPI for the writer: then only the name can be compared.
            parts.append(f"{cw['writer_name']} is spelled \"{rw['writer_name']}\"")
            problem, weight = "name", settings.risk_name
        else:
            continue
        problems.append({"catalog": _writer(cw), "registered": _writer(rw), "problem": problem})
        key = writer_key(cw) if cw is not None else "extra:" + writer_key(rw)
        lost[key] = lost.get(key, 0.0) + (share((cw or rw)["share"]) or 0) * weight / 100
    if not problems:
        return []
    return [c.issue(ErrorType.WRONG_WRITER, f"At {c.society}, " + "; ".join(parts) + ".", sum(lost.values()),
                    lost=lost, writers=problems)]


def check_iswc(c: Context) -> list[Issue]:
    if c.work is None or not c.song["iswc_n"]:
        return []  # no ISWC in the catalog: nothing to compare against
    if not c.work["iswc_n"]:
        return [c.issue(
            ErrorType.MISSING_ISWC,
            f"The {c.society} registration has no ISWC ({c.song['iswc']}), so it can only be linked to the song by title.",
            settings.risk_missing_iswc,
            catalog_iswc=c.song["iswc"], registered_iswc="",
        )]
    if c.work["iswc_n"] in c.song["iswc_codes"]:
        return []
    return [c.issue(
        ErrorType.ISWC_MISMATCH,
        f"The {c.society} registration has ISWC {c.work['iswc']} instead of {c.song['iswc']}, "
        "so the streams may be paid to another work.",
        settings.risk_missing_iswc,
        catalog_iswc=c.song["iswc"], registered_iswc=c.work["iswc"],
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


# ---------- duplicates ----------


def dedupe_writers(work: pd.Series) -> tuple[pd.Series, list[dict]]:
    """The work with each writer once (by IPI, else by name), and the writer rows that were repeats."""
    seen, kept, repeats = set(), [], []
    for w in work["writers"]:
        key = writer_key(w)
        (repeats if key in seen else kept).append(w)
        seen.add(key)
    if not repeats:
        return work, []
    work = work.copy()
    work["writers"] = kept
    return work, repeats


def duplicate_issues(ctx: Context, works: list[pd.Series], repeats: dict[str, list[dict]]) -> list[Issue]:
    """One issue per song × territory registered more than once: as separate works, or as the same
    writers listed twice on one work."""
    if len(works) > 1:
        titles = ", ".join(f"\"{w['title']}\" (ISWC {w['iswc'] or '—'})" for w in works)
        note = f"At {ctx.society}, the work is registered {len(works)} times: {titles}."
        work_id = works[1]["item_id"]
    elif any(repeats.values()):
        work_id, rows = next((k, v) for k, v in repeats.items() if v)
        names = ", ".join(dict.fromkeys(w["writer_name"] for w in rows))
        note = f"At {ctx.society}, {names} {'is' if len(rows) == 1 else 'are'} listed twice on the work: it looks registered twice."
    else:
        return []
    return [ctx.issue(ErrorType.DUPLICATE_REGISTRATION, note, settings.risk_duplicate, work_id=work_id,
                      works=[_registered(w) for w in works])]


def _lookalikes(song: pd.Series, others: pd.DataFrame) -> list[tuple[pd.Series, str]]:
    """Unlinked registrations that may be this song: writers in common, or the song among the candidates."""
    out = []
    for _, w in others.iterrows():
        shared = len(song["ipis"] & w["ipis"])
        named = any(sid == song["song_id"] for sid, _ in w["candidates"])
        if shared:
            out.append((shared + named, w, "the same writers" if w["ipis"] == song["ipis"] else "writers in common"))
        elif named:
            out.append((0.5, w, "a similar title"))
    return [(w, why) for _, w, why in sorted(out, key=lambda x: -x[0])]


# ---------- all songs × territories ----------


def diagnose(matches: Matches) -> list[Issue]:
    """Run every check on every song × territory that has streams or a registration."""
    usage = matches.usage[matches.usage["song_id"].notna()]
    regs = matches.registrations[matches.registrations["song_id"].notna()]
    unlinked = matches.registrations[matches.registrations["song_id"].isna()]
    broken = set(catalog_split_broken(_catalog_rows(matches.songs)))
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
            # Several works for one song in one territory: check each, and report the duplicate.
            found = [] if work_rows is None else [w for _, w in work_rows.iterrows()]
            repeats = {}
            for i, w in enumerate(found):
                found[i], repeats[w["item_id"]] = dedupe_writers(w)
            base = dict(song=song, territory=t, streams=n, match_method=str(method.get(key, "")),
                        catalog_ok=song["song_id"] not in broken)
            if found:
                ctx = Context(work=found[0], society=found[0]["society"], **base)
                issues.extend(duplicate_issues(ctx, found, repeats))
            else:
                here = unlinked[unlinked["territory"] == t]
                found = [None]
            for work in found:
                ctx = Context(work=work, society=work["society"] if work is not None else SOCIETIES.get(t, t),
                              lookalikes=_lookalikes(song, here) if work is None else [], **base)
                for check in CHECKS:
                    issues.extend(check(ctx))
    return issues


def _catalog_rows(songs: pd.DataFrame) -> pd.DataFrame:
    """The catalog's writer rows back from the song index (song_id, share), for catalog_split_broken."""
    rows = [{"song_id": s, "share": w["share"]} for s, ws in zip(songs["song_id"], songs["writers"]) for w in ws]
    return pd.DataFrame(rows, columns=["song_id", "share"])


def diagnose_frames(frames: dict[str, pd.DataFrame]) -> tuple[list[Issue], Matches]:
    matches = match_all(frames)
    return diagnose(matches), matches
