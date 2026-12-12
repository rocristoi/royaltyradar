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
from dataclasses import asdict, dataclass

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
    if kind == ErrorType.MISSING_ISWC:
        return [Change("ISWC", "—", ev.get("catalog_iswc") or song["iswc"])]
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


def draft_correction(issue: Issue, song: dict, registration: dict | None, lang: str = "en") -> Correction:
    """The whole correction, letter included (Claude, cached; the template if Claude is unavailable)."""
    correction = plan(issue, song, lang)
    try:
        text = llm.complete(*build_prompt(issue, song, registration, correction))
        correction.source = "claude"
    except LLM_ERRORS:
        text = template_correction(issue, song, correction)
        correction.source = "template"
    correction.subject, correction.body = _split_subject(text)
    return correction


def stream_correction(issue: Issue, song: dict, registration: dict | None, lang: str = "en") -> Iterator[str]:
    """The letter as it is written. Falls back to the template if Claude fails before writing anything."""
    correction = plan(issue, song, lang)
    wrote = False
    try:
        for chunk in llm.stream_text(*build_prompt(issue, song, registration, correction)):
            wrote = True
            yield chunk
    except LLM_ERRORS:
        if wrote:
            yield "\n\n[Writing was interrupted. Press Get request again to retry.]"
            return
        yield template_correction(issue, song, correction)


def _slug(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^A-Za-z0-9]+", "-", text).strip("-")[:40] or "song"


def corrections_zip(issues: list[Issue], context: Callable[[Issue], tuple[dict, dict | None]], lang: str = "en") -> bytes:
    """Every correction, one .txt per issue (ordered by €), plus index.csv. Cached letters are instant;
    the rest are written by Claude four at a time, or by the template when Claude is unavailable."""

    def one(issue: Issue) -> Correction:
        song, registration = context(issue)
        return draft_correction(issue, song, registration, lang)

    with ThreadPoolExecutor(4) as pool:
        corrections = list(pool.map(one, issues))

    buf = io.BytesIO()
    index = io.StringIO()
    rows = csv.writer(index)
    rows.writerow(["rank", "file", "song_id", "title", "territory", "society", "error_type", "blocked_eur", "source"])
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for rank, (issue, c) in enumerate(zip(issues, corrections), 1):
            name = f"{rank:02d}_{issue.territory}_{c.recipient}_{_slug(issue.title)}_{ErrorType(issue.error_type).value}.txt"
            text = (f"{c.subject}\n\n" if c.subject else "") + c.body + "\n"
            z.writestr(name, text)
            rows.writerow([rank, name, issue.song_id, issue.title, issue.territory, c.recipient,
                           ErrorType(issue.error_type).value, f"{issue.blocked_eur:.2f}", c.source])
        z.writestr("index.csv", "\ufeff" + index.getvalue())  # BOM: Excel opens the diacritics right
    return buf.getvalue()
