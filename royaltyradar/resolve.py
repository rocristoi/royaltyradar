"""Step 6 · "Get request": the correction or registration request for one issue, ready to send
to the society in that territory.

The changes are computed here, deterministically, from the diagnosis evidence: Claude
never decides a code or a percentage. Claude only writes the letter around them; when it
is unavailable the template writes it, so the button never fails on stage.
"""

from __future__ import annotations

import csv
import io
import re
import unicodedata
import zipfile
from collections.abc import Callable, Iterator
from concurrent.futures import ThreadPoolExecutor
from dataclasses import asdict, dataclass, replace

import anthropic

from . import llm
from .config import settings
from .diagnose import COUNTRY, Issue, fmt_pct
from .prompts import RESOLVE_SYSTEM, resolve_prompt
from .schema import SOCIETIES, ErrorType

KINDS = {
    ErrorType.UNREGISTERED: "Work registration request",
    ErrorType.SPLIT_NOT_100: "Share correction request",
    ErrorType.SPLIT_MISMATCH: "Share correction request",
    ErrorType.POSSIBLY_REGISTERED: "Work identification request",
    ErrorType.DUPLICATE_REGISTRATION: "Duplicate registration notice",
}
SOCIETY_LANGUAGE = {"RO": "ro", "DE": "de", "FR": "fr", "TR": "tr"}
LLM_ERRORS = (llm.LLMUnavailable, RuntimeError, anthropic.APIError)


@dataclass
class Change:
    field: str
    registered: str
    correct: str


@dataclass
class Correction:
    kind: str
    recipient: str
    language: str
    changes: list[Change]
    subject: str = ""
    body: str = ""
    source: str = ""  # claude | template

    def to_json(self) -> dict:
        return asdict(self)


def document_kind(issue: Issue) -> str:
    return KINDS.get(ErrorType(issue.error_type), "Work data update request")


def _share(x) -> str:
    return "—" if x is None else fmt_pct(x)


def _who(w: dict | None) -> str:
    return "—" if w is None else f"{w['name']} (IPI {w['ipi']})"


def changes_for(issue: Issue, song: dict) -> list[Change]:
    """What the society must change: registered value -> catalog value. Built from the evidence only."""
    kind = ErrorType(issue.error_type)
    ev = issue.evidence
    if kind == ErrorType.UNREGISTERED:
        out = [Change("Work", "not registered", f"\"{song['title']}\", ISWC {song['iswc'] or '—'}")]
        out += [Change(f"Writer: {w['writer_name']}", "—", f"IPI {w['writer_ipi']}, {_share(w['share_pct'])}")
                for w in song["writers"]]
        return out
    if kind in (ErrorType.SPLIT_NOT_100, ErrorType.SPLIT_MISMATCH):
        out = []
        for pair in ev.get("writers", []):
            cat, reg = pair.get("catalog"), pair.get("registered")
            if cat and (reg is None or abs((reg["share"] or 0) - (cat["share"] or 0)) > 0.01):
                out.append(Change(f"Share {cat['name']}", _share(reg and reg["share"]), _share(cat["share"])))
            elif reg and cat is None:
                out.append(Change(f"Share {reg['name']}", _share(reg["share"]), "remove"))
        return out
    if kind == ErrorType.WRONG_WRITER:
        out = []
        for p in ev.get("writers", []):
            cat, reg = p.get("catalog"), p.get("registered")
            if p["problem"] == "missing":
                out.append(Change("Missing writer", "—", f"{_who(cat)}, {_share(cat['share'])}"))
            elif p["problem"] == "extra":
                out.append(Change("Extra writer", _who(reg), "remove"))
            elif p["problem"] == "ipi":
                out.append(Change(f"IPI {cat['name']}", reg["ipi"] or "—", cat["ipi"]))
            else:
                out.append(Change("Writer name", reg["name"], cat["name"]))
        return out
    if kind == ErrorType.POSSIBLY_REGISTERED:
        reg = ev.get("registered") or {}
        return [Change("Work", f"\"{reg.get('title', '—')}\", ISWC {reg.get('iswc') or '—'}",
                       f"\"{song['title']}\", ISWC {song['iswc'] or '—'}"),
                Change("Recording linked to the work", "—", f"ISRC {song['isrc'] or '—'}")]
    if kind == ErrorType.DUPLICATE_REGISTRATION:
        works = ev.get("works") or []
        registered = "; ".join(f"\"{w['title']}\" (ISWC {w['iswc'] or '—'})" for w in works) if len(works) > 1 \
            else "writers listed twice"
        return [Change("Duplicate registration", registered, f"one work: \"{song['title']}\", ISWC {song['iswc'] or '—'}")]
    if kind == ErrorType.MISSING_ISWC:
        return [Change("ISWC", "—", ev.get("catalog_iswc") or song["iswc"])]
    if kind == ErrorType.ISWC_MISMATCH:
        return [Change("ISWC", ev.get("registered_iswc") or "—", ev.get("catalog_iswc") or song["iswc"])]
    if kind == ErrorType.TITLE_MISMATCH:
        return [Change("Title", ev["registered_title"], ev["catalog_title"])]
    return []


def plan(issue: Issue, song: dict, lang: str = "en") -> Correction:
    """Everything except the letter: instant, no LLM."""
    return Correction(kind=document_kind(issue), recipient=issue.society or SOCIETIES.get(issue.territory, ""),
                      language=lang, changes=changes_for(issue, song))


def facts(issue: Issue, song: dict, registration: dict | None, correction: Correction) -> dict:
    return {
        "document": correction.kind,
        "society": correction.recipient,
        "territory": COUNTRY.get(issue.territory, issue.territory),
        "problem": issue.note,
        "work": {"title": song["title"], "iswc": song["iswc"], "isrc": song["isrc"], "artists": song["artists"],
                 "writers": [{"name": w["writer_name"], "ipi": w["writer_ipi"], "share_pct": w["share_pct"]}
                             for w in song["writers"]]},
        "as_registered": None if registration is None else {
            "title": registration["title"], "iswc": registration["iswc"],
            "writers": [{"name": w["writer_name"], "ipi": w["writer_ipi"], "share_pct": w["share_pct"]}
                        for w in registration["writers"]]},
        "requested_changes": [{"field": c.field, "registered": c.registered, "correct": c.correct}
                              for c in correction.changes],
        "streams_in_territory": issue.streams,
        "sender": settings.publisher,
    }


def build_prompt(issue: Issue, song: dict, registration: dict | None, correction: Correction) -> tuple[str, str]:
    return RESOLVE_SYSTEM, resolve_prompt(facts(issue, song, registration, correction), correction.language)


def plan_group(issues: list[Issue], song: dict, lang: str = "en") -> tuple[Issue, Correction]:
    """One request for several issues of the same song at the same society: the notes joined, the
    changes merged (each field once), so the society gets one consistent letter, not three."""
    if len(issues) == 1:
        return issues[0], plan(issues[0], song, lang)
    kinds = list(dict.fromkeys(document_kind(i) for i in issues))
    changes, seen = [], set()
    for i in issues:
        for c in changes_for(i, song):
            if (c.field, c.correct) not in seen:
                seen.add((c.field, c.correct))
                changes.append(c)
    merged = replace(issues[0], note=" ".join(dict.fromkeys(i.note for i in issues)))
    return merged, Correction(kind=kinds[0] if len(kinds) == 1 else "Work data update request",
                              recipient=issues[0].society or SOCIETIES.get(issues[0].territory, ""),
                              language=lang, changes=changes)


def template_correction(issue: Issue, song: dict, correction: Correction) -> str:
    """The offline letter, in English (Claude writes the other languages)."""
    writers = "\n".join(f"  - {w['writer_name']}, IPI {w['writer_ipi']}, {_share(w['share_pct'])}"
                        for w in song["writers"])
    changes = "\n".join(f"  - {c.field}: {c.registered} → {c.correct}" for c in correction.changes)
    p = settings.publisher
    return (
        f"Subject: {correction.kind} – \"{song['title']}\" (ISWC {song['iswc'] or '—'})\n\n"
        f"Dear {correction.recipient},\n\n"
        f"We are writing about the work \"{song['title']}\" ({song['artists']}), "
        f"ISWC {song['iswc'] or '—'}, ISRC {song['isrc'] or '—'}.\n"
        f"Writers, according to our catalog:\n{writers}\n\n"
        f"Issue found: {issue.note}\n\n"
        f"Requested changes:\n{changes}\n\n"
        "Please also release or redistribute the royalties withheld for this work in your territory.\n\n"
        f"Kind regards,\n{p['contact']}\n{p['role']}, {p['name']}\n{p['city']}"
    )


def _split_subject(text: str) -> tuple[str, str]:
    first, _, rest = text.strip().partition("\n")
    if ":" in first and len(first) < 200:
        return first.split(":", 1)[1].strip(), rest.strip()
    return "", text.strip()


def write_letter(issue: Issue, song: dict, registration: dict | None, correction: Correction,
                 use_claude: bool = True) -> Correction:
    """The letter for a planned correction: Claude (cached), or the template, which is English only,
    so then the correction says language "en" whatever was asked."""
    try:
        if not use_claude:
            raise llm.LLMUnavailable("template requested")
        text = llm.complete(*build_prompt(issue, song, registration, correction))
        correction.source = "claude"
    except LLM_ERRORS:
        text = template_correction(issue, song, correction)
        correction.source, correction.language = "template", "en"
    correction.subject, correction.body = _split_subject(text)
    return correction


def draft_correction(issue: Issue, song: dict, registration: dict | None, lang: str = "en") -> Correction:
    """The whole correction, letter included (Claude, cached; the template if Claude is unavailable)."""
    return write_letter(issue, song, registration, plan(issue, song, lang))


def stream_correction(issue: Issue, song: dict, registration: dict | None, lang: str = "en",
                      meta: dict | None = None) -> Iterator[str]:
    """The letter as it is written. Falls back to the template if Claude fails before writing anything.
    Before the first chunk is yielded, meta gets source (claude | template) and the actual language."""
    meta = {} if meta is None else meta
    correction = plan(issue, song, lang)
    chunks = llm.stream_text(*build_prompt(issue, song, registration, correction))
    try:
        first = next(chunks, "")
    except LLM_ERRORS:
        meta.update(source="template", language="en")
        yield template_correction(issue, song, correction)
        return
    meta.update(source="claude", language=lang)
    yield first
    try:
        yield from chunks
    except LLM_ERRORS:
        yield "\n\n[Writing was interrupted. Press Get request again to retry.]"


def _slug(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^A-Za-z0-9]+", "-", text).strip("-")[:40] or "song"


def corrections_zip(issues: list[Issue], context: Callable[[Issue], tuple[dict, dict | None]], lang: str = "en") -> bytes:
    """Every request, ordered by €: one .txt per song × society (its issues merged, see plan_group),
    plus index.csv with one row per issue. Cached letters are instant; the first settings.zip_claude_max
    are written by Claude four at a time, the rest (or all, when Claude is unavailable) by the template."""
    groups: dict[tuple[str, str], list[Issue]] = {}
    for issue in issues:
        groups.setdefault((issue.song_id, issue.territory), []).append(issue)
    ordered = list(groups.values())

    def one(job: tuple[int, list[Issue]]) -> Correction:
        rank, group = job
        song, registration = context(group[0])
        merged, correction = plan_group(group, song, lang)
        return write_letter(merged, song, registration, correction, use_claude=rank <= settings.zip_claude_max)

    with ThreadPoolExecutor(4) as pool:
        corrections = list(pool.map(one, enumerate(ordered, 1)))

    buf = io.BytesIO()
    index = io.StringIO()
    rows = csv.writer(index)
    rows.writerow(["rank", "file", "song_id", "title", "territory", "society", "error_type", "blocked_eur", "source"])
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for rank, (group, c) in enumerate(zip(ordered, corrections), 1):
            first = group[0]
            kind = ErrorType(first.error_type).value if len(group) == 1 else f"{len(group)}-issues"
            name = f"{rank:02d}_{first.territory}_{_slug(c.recipient)}_{_slug(first.title)}_{kind}.txt"
            text = (f"{c.subject}\n\n" if c.subject else "") + c.body + "\n"
            z.writestr(name, text)
            for issue in group:
                rows.writerow([rank, name, issue.song_id, issue.title, issue.territory, c.recipient,
                               ErrorType(issue.error_type).value, f"{issue.blocked_eur:.2f}", c.source])
        z.writestr("index.csv", "\ufeff" + index.getvalue())  # BOM: Excel opens the diacritics right
    return buf.getvalue()
