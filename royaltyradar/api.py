"""HTTP API for the Next.js dashboard (web/).

    uvicorn royaltyradar.api:app --reload --port 8000

The dataset lives in memory: it starts from RR_DATA_DIR (default data/) and is replaced
by POST /api/dataset. The analysis (matching, which may call Claude, diagnosis, €) runs
once per dataset and is memoized; pages only read it. An upload is analysed before it
replaces the current dataset, so a file that breaks the analysis never takes the app down.
"""

from __future__ import annotations

import hashlib
import itertools
import os
import threading
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Literal

import pandas as pd
from fastapi import FastAPI, HTTPException, Query, UploadFile
from fastapi.responses import Response, StreamingResponse
from pydantic import BaseModel

from . import __version__
from .config import settings
from .diagnose import Issue
from .evaluate import score
from .loader import SchemaError, clean, load_answer_key, load_dir, read_csv, validate
from .outbox import Outbox, OutboxError, OutboxMessage
from .pipeline import Analysis, analyze
from .estimate import totals_by_song
from .resolve import SOCIETY_LANGUAGE, corrections_zip, draft_correction, plan, stream_correction
from .schema import FILES, SOCIETIES, TERRITORIES, ErrorType

DATA_DIR = Path(os.getenv("RR_DATA_DIR", Path(__file__).resolve().parent.parent / "data"))

app = FastAPI(title="Royalty Radar API", version=__version__)


Lang = Literal["en", "ro", "de", "fr", "tr"]


def dataset_version(raw: dict[str, pd.DataFrame]) -> str:
    """Short hash of the data and the assumptions: the client keys its own state (sent requests,
    drafts) on it, so nothing carries over to another dataset where S001 is another song."""
    h = hashlib.sha256(repr(settings).encode())
    for name in sorted(raw):
        h.update(name.encode())
        h.update(raw[name].to_csv(index=False).encode())
    return h.hexdigest()[:10]


@dataclass
class _State:
    """One dataset and its analysis. Never mutated after it is published, except to fill in the
    analysis once (under its own lock), so a swap can never mix two datasets."""

    frames: dict[str, pd.DataFrame]
    warnings: list[str]
    source: str
    answer_key: pd.DataFrame | None
    version: str
    analysis: Analysis | None = None
    lock: threading.Lock = field(default_factory=threading.Lock)

    @classmethod
    def build(cls, raw: dict[str, pd.DataFrame], source: str, answer_key: pd.DataFrame | None) -> _State:
        frames = clean(raw)
        return cls(frames, validate(frames), source, answer_key, dataset_version(raw))

    def analyzed(self) -> Analysis:
        """Computed once (a lock, so parallel page loads don't each call Claude)."""
        with self.lock:
            if self.analysis is None:
                self.analysis = analyze(self.frames)
            return self.analysis


class AnalysisFailed(RuntimeError):
    pass


class _Dataset:
    def __init__(self) -> None:
        # The demo data is analysed lazily, on the first page load.
        self._state = _State.build(load_dir(DATA_DIR), f"{DATA_DIR.name}/", load_answer_key(DATA_DIR))

    def reset(self) -> None:
        self._publish(_State.build(load_dir(DATA_DIR), f"{DATA_DIR.name}/", load_answer_key(DATA_DIR)))

    def replace(self, frames: dict[str, pd.DataFrame], source: str) -> None:
        self._publish(_State.build(frames, source, None))

    def _publish(self, state: _State) -> None:
        """Analyse first, then swap in one assignment: on failure the current dataset stays."""
        try:
            state.analyzed()
        except Exception as e:  # noqa: BLE001: any bug on unexpected data must not replace good data
            raise AnalysisFailed(f"The files could not be analysed ({e.__class__.__name__}: {e}).") from e
        self._state = state

    frames = property(lambda self: self._state.frames)
    warnings = property(lambda self: self._state.warnings)
    source = property(lambda self: self._state.source)
    answer_key = property(lambda self: self._state.answer_key)
    version = property(lambda self: self._state.version)

    @property
    def analysis(self) -> Analysis:
        return self._state.analyzed()


dataset = _Dataset()
# Demo outbox: sent requests as .eml files, never handed to a mail server (see outbox.py).
outbox = Outbox(Path(settings.outbox_dir) if settings.outbox_dir else DATA_DIR / "outbox")


# ---------- serialization ----------


def issue_id(issue: Issue) -> str:
    """Unique per issue and per dataset: two works of one song in one territory are two issues."""
    return f"{dataset.version}:{issue.song_id}|{issue.territory}|{ErrorType(issue.error_type).value}|{issue.work_id}"


def issue_json(issue: Issue) -> dict:
    data = asdict(issue)
    data.pop("lost_by_writer", None)  # internal: how estimate.py combines issues
    data["issue_id"] = issue_id(issue)
    error_type = ErrorType(issue.error_type)
    data["error_type"] = error_type.value
    data["severity"] = error_type.severity.name.lower()  # red | orange | yellow
    data["streams"] = int(issue.streams)
    return data


def _writer(w: dict) -> dict:
    return {"writer_name": w["writer_name"], "writer_ipi": w["writer_ipi"], "share_pct": _num(w["share"])}


def _num(x) -> float | None:
    return None if x is None or pd.isna(x) else float(x)


def _songs() -> pd.DataFrame:
    matches = dataset.analysis.matches
    if matches is not None:
        return matches.songs
    from .matching import song_index  # analysis not available yet: index the catalog directly

    return song_index(dataset.frames["catalog"])


def song_row(song_id: str) -> pd.Series:
    songs = _songs()
    rows = songs[songs["song_id"] == song_id]
    if rows.empty:
        raise HTTPException(404, f"Song {song_id} is not in the catalog.")
    return rows.iloc[0]


def song_json(song: pd.Series) -> dict:
    return {
        "song_id": song["song_id"],
        "title": song["title"],
        "artists": song["artists"],
        "isrc": song["isrc"],
        "iswc": song["iswc"],
        "writers": [_writer(w) for w in song["writers"]],
    }


def candidates_json(candidates: list, titles: dict[str, str]) -> list[dict]:
    return [{"song_id": sid, "title": titles.get(sid, ""), "score": float(s)} for sid, s in candidates]


def works_for(song_id: str, territory: str | None = None) -> pd.DataFrame:
    regs = dataset.analysis.matches.registrations
    out = regs[regs["song_id"] == song_id]
    return out if territory is None else out[out["territory"] == territory]


def registration_rows(work: pd.Series) -> list[dict]:
    return [{"territory": work["territory"], "society": work["society"], "title": work["title"],
             "iswc": work["iswc"], **_writer(w)} for w in work["writers"]]


# ---------- routes ----------


@app.get("/api/health")
def health() -> dict:
    return {"ok": True, "version": __version__}


def score_json() -> dict | None:
    if dataset.answer_key is None or dataset.analysis.pending:
        return None
    s = score(dataset.analysis.issues, dataset.answer_key)
    return {"found": s.found, "planted": s.planted, "text": s.text,
            "by_type": {k: {"found": f, "planted": p} for k, (f, p) in s.by_type.items()},
            "missed": [list(k) for k in s.missed], "extra": [list(k) for k in s.extra]}


@app.get("/api/overview")
def overview() -> dict:
    analysis = dataset.analysis
    by_territory = []
    if analysis.by_territory is not None:
        by_territory = [
            {"territory": r["territory"], "blocked_eur": float(r["blocked_eur"]), "issues": int(r["issues"]),
             "songs": int(r["songs"])}
            for _, r in analysis.by_territory.iterrows()
        ]
    matches = analysis.matches
    return {
        "publisher": settings.publisher,
        "settings": {
            "rate_eur_per_stream": settings.rate_eur_per_stream,
            "rates": {t: settings.rates.get(t, settings.rate_eur_per_stream) for t in TERRITORIES},
            "risk_missing_iswc": settings.risk_missing_iswc,
            "risk_title": settings.risk_title,
            "risk_missing_ipi": settings.risk_missing_ipi,
            "risk_name": settings.risk_name,
            "risk_duplicate": settings.risk_duplicate,
            "model": settings.model,
            "fuzzy_high": settings.fuzzy_high,
            "fuzzy_low": settings.fuzzy_low,
        },
        "dataset": {
            "source": dataset.source,
            "version": dataset.version,
            "counts": {name: len(df) for name, df in dataset.frames.items()},
            "songs": dataset.frames["catalog"]["song_id"].nunique(),
            "warnings": dataset.warnings,
        },
        "territories": TERRITORIES,
        "societies": SOCIETIES,
        "pending": analysis.pending,
        "headline": analysis.headline,
        "total_eur": analysis.total_eur,
        "issue_count": len(analysis.issues),
        "by_territory": by_territory,
        "match_stats": matches.stats if matches is not None else None,
        "unmatched_streams": matches.unmatched_streams if matches is not None else 0,
        "score": score_json(),
    }


@app.get("/api/issues")
def issues(territory: str | None = None, severity: str | None = None, song_id: str | None = None) -> dict:
    analysis = dataset.analysis
    found = [issue_json(i) for i in analysis.issues]
    if territory:
        found = [i for i in found if i["territory"] == territory.upper()]
    if severity:
        found = [i for i in found if i["severity"] == severity]
    if song_id:
        found = [i for i in found if i["song_id"] == song_id]
    return {"pending": analysis.pending, "issues": found}


@app.get("/api/songs")
def songs() -> dict:
    issues = dataset.analysis.issues
    eur = totals_by_song(issues)  # combined like the overview, so the songs add up to its total
    count: dict[str, int] = {}
    for i in issues:
        count[i.song_id] = count.get(i.song_id, 0) + 1
    return {
        "songs": [
            {"song_id": s["song_id"], "title": s["title"], "artists": s["artists"], "writers": len(s["writers"]),
             "issues": count.get(s["song_id"], 0), "blocked_eur": round(eur.get(s["song_id"], 0.0), 2)}
            for _, s in _songs().iterrows()
        ]
    }


@app.get("/api/songs/{song_id}")
def song(song_id: str) -> dict:
    info = song_json(song_row(song_id))
    matches = dataset.analysis.matches
    usage = matches.usage[matches.usage["song_id"] == song_id] if matches is not None else pd.DataFrame()
    territories = []
    for t in TERRITORIES:
        lines = usage[usage["territory"] == t] if not usage.empty else usage
        works = works_for(song_id, t) if matches is not None else pd.DataFrame()
        territories.append({
            "territory": t,
            "society": SOCIETIES.get(t, t),
            "streams": int(lines["streams"].sum()) if not lines.empty else 0,
            "usage": [
                {"title": r["title"], "version": r["version"], "dsps": r["dsps"], "streams": int(r["streams"]),
                 "isrc": r["isrc"], "match_method": r["match_method"], "match_reason": r["match_reason"]}
                for _, r in lines.iterrows()
            ],
            "registrations": [row for _, w in works.iterrows() for row in registration_rows(w)],
        })
    return {"song": info, "territories": territories}


@app.get("/api/matches")
def matches(method: str | None = None) -> dict:
    """Links made by similar titles or by Claude, and lines left unmatched, with the reasons.
    Code matches (ISRC / ISWC) are counted, not listed: there is nothing to explain."""
    m = dataset.analysis.matches
    if m is None:
        return {"pending": dataset.analysis.pending, "matches": []}
    titles = dict(zip(m.songs["song_id"], m.songs["title"]))
    out = []
    for kind, df in (("usage", m.usage), ("registration", m.registrations)):
        df = df[~df["match_method"].isin(["isrc", "iswc"])]
        if method:
            df = df[df["match_method"] == method]
        for _, r in df.iterrows():
            out.append({
                "kind": kind,
                "item_id": r["item_id"],
                "territory": r["territory"],
                "title": r["title"],
                "society": r.get("society") if kind == "registration" else None,
                "streams": int(r["streams"]) if kind == "usage" else None,
                "song_id": r["song_id"],
                "song_title": titles.get(r["song_id"]) if r["song_id"] else None,
                "match_method": r["match_method"],
                "match_score": float(r["match_score"]),
                "match_reason": r["match_reason"],
                "candidates": candidates_json(r["candidates"], titles),
            })
    order = {"llm": 0, "none": 1, "title": 2}
    out.sort(key=lambda x: (order.get(x["match_method"], 3), -(x["streams"] or 0)))
    return {"pending": None, "stats": m.stats, "matches": out}


@app.get("/api/score")
def score_route() -> dict:
    result = score_json()
    if result is None:
        raise HTTPException(404, "No answer key for the current dataset.")
    return result


@app.post("/api/dataset")
def upload_dataset(catalog: UploadFile, registrations: UploadFile, dsp_usage: UploadFile) -> dict:
    uploads = {"catalog": catalog, "registrations": registrations, "dsp_usage": dsp_usage}
    limit = settings.max_upload_mb * 1024 * 1024
    for key, upload in uploads.items():
        if upload.size is not None and upload.size > limit:
            raise HTTPException(413, f"{upload.filename or key}: larger than {settings.max_upload_mb:g} MB.")
    try:
        frames = {
            key: read_csv(uploads[key].file, cols, uploads[key].filename or fname)
            for key, (fname, cols) in FILES.items()
        }
        dataset.replace(frames, "upload")
    except (SchemaError, pd.errors.ParserError, pd.errors.EmptyDataError, UnicodeDecodeError, AnalysisFailed) as e:
        raise HTTPException(422, str(e)) from e
    return dataset_summary()


def dataset_summary() -> dict:
    """What the import page animates: rows in, links per tier, issues, €."""
    analysis = dataset.analysis
    return {
        "source": dataset.source,
        "version": dataset.version,
        "counts": {name: len(df) for name, df in dataset.frames.items()},
        "warnings": dataset.warnings,
        "match_stats": analysis.matches.stats if analysis.matches is not None else None,
        "unmatched_streams": analysis.matches.unmatched_streams if analysis.matches is not None else 0,
        "issue_count": len(analysis.issues),
        "total_eur": analysis.total_eur,
        "headline": analysis.headline,
    }


@app.post("/api/dataset/reset")
def reset_dataset() -> dict:
    dataset.reset()
    return dataset_summary()


class ResolveRequest(BaseModel):
    song_id: str
    territory: str
    error_type: ErrorType
    work_id: str | None = None  # which registered work, when a song has several in one territory
    lang: Lang = "en"  # en, or the society's language: anything else would only buy uncached LLM calls


def find_issue(req: ResolveRequest) -> Issue:
    wanted = (req.song_id, req.territory.upper(), req.error_type)
    issue = next(
        (i for i in dataset.analysis.issues
         if (i.song_id, i.territory, ErrorType(i.error_type)) == wanted
         and (req.work_id is None or i.work_id == req.work_id)),
        None,
    )
    if issue is None:
        raise HTTPException(404, "No such issue in the current analysis.")
    return issue


def registration_for(issue: Issue) -> dict | None:
    """The registered work the issue is about (for possibly_registered: the lookalike work)."""
    if not issue.work_id:
        return None
    regs = dataset.analysis.matches.registrations
    rows = regs[regs["item_id"] == issue.work_id]
    if rows.empty:
        return None
    work = rows.iloc[0]
    return {"society": work["society"], "title": work["title"], "iswc": work["iswc"],
            "writers": registration_rows(work)}


def issue_context(issue: Issue) -> tuple[dict, dict | None]:
    return song_json(song_row(issue.song_id)), registration_for(issue)


def resolve_context(req: ResolveRequest) -> tuple[Issue, dict, dict | None]:
    issue = find_issue(req)
    info, registration = issue_context(issue)
    return issue, info, registration


@app.post("/api/resolve/preview")
def resolve_preview(req: ResolveRequest) -> dict:
    """The document kind, recipient and exact changes: instant, no LLM. The letter streams separately."""
    issue, info, _ = resolve_context(req)
    out = plan(issue, info, req.lang).to_json()
    out["society_language"] = SOCIETY_LANGUAGE.get(req.territory.upper(), "en")
    out["recipient_email"] = settings.society_emails.get(req.territory.upper(), "")
    return out


@app.post("/api/resolve")
def resolve(req: ResolveRequest) -> dict:
    issue, info, registration = resolve_context(req)
    correction = draft_correction(issue, info, registration, req.lang)
    out = correction.to_json()
    out["text"] = (f"{correction.subject}\n\n" if correction.subject else "") + correction.body
    return out


@app.post("/api/resolve/stream")
def resolve_stream(req: ResolveRequest) -> StreamingResponse:
    """The letter as it is written. x-rr-source (claude | template) and x-rr-language say what it
    really is: the template is English whatever language was asked."""
    issue, info, registration = resolve_context(req)
    meta: dict = {}
    chunks = stream_correction(issue, info, registration, req.lang, meta)
    first = next(chunks, "")  # fills meta: headers go out before the body
    return StreamingResponse(itertools.chain([first], chunks), media_type="text/plain; charset=utf-8",
                             headers={"x-rr-source": meta.get("source", ""),
                                      "x-rr-language": meta.get("language", req.lang)})


@app.get("/api/corrections.zip")
def corrections(lang: Lang = "en", territory: str | None = Query(None)) -> Response:
    """All requests at once, ordered by €: one letter per song × society + index.csv."""
    territory = territory.upper() if territory else None
    issues = [i for i in dataset.analysis.issues if not territory or i.territory == territory]
    if not issues:
        raise HTTPException(404, "No issues in the current analysis.")
    data = corrections_zip(issues, issue_context, lang)
    name = f"royalty-radar-requests{'-' + territory if territory else ''}.zip"
    return Response(data, media_type="application/zip",
                    headers={"content-disposition": f'attachment; filename="{name}"'})


# ---------- demo outbox ----------


class SendRequest(ResolveRequest):
    """The request exactly as the user saw it: what is shown is what is sent."""

    to: str
    subject: str
    body: str
    via: Literal["outbox", "email_app"] = "outbox"


def outbox_message(message_id: str) -> OutboxMessage:
    m = outbox.get(message_id)
    if m is None:
        raise HTTPException(404, "No such message in the outbox.")
    return m


@app.get("/api/outbox")
def outbox_list(issue_id: str | None = None) -> dict:
    """Every request sent, newest first (also the app's record of which issues were sent)."""
    return {"messages": [m.to_json() for m in outbox.list(issue_id)]}


@app.post("/api/outbox", status_code=201)
def outbox_send(req: SendRequest) -> dict:
    """Queues the email (or, via email_app, notes a request the user sent from their own email app)."""
    issue = find_issue(req)
    p = settings.publisher
    try:
        m = outbox.send(issue_id=issue_id(issue), song_id=issue.song_id, title=issue.title,
                        territory=issue.territory, society=issue.society or SOCIETIES.get(issue.territory, ""),
                        to=req.to, from_name=f"{p['contact']}, {p['name']}", from_addr=settings.publisher_email,
                        subject=req.subject, body=req.body, lang=req.lang, via=req.via)
    except OutboxError as e:
        raise HTTPException(422, str(e)) from e
    return m.to_json()


@app.get("/api/outbox/{message_id}")
def outbox_get(message_id: str) -> dict:
    return outbox_message(message_id).to_json()


@app.get("/api/outbox/{message_id}/eml")
def outbox_eml(message_id: str) -> Response:
    """The email as a file (opens in any mail app)."""
    m = outbox_message(message_id)
    data = outbox.eml(message_id)
    if data is None:
        raise HTTPException(404, "Sent from your email app: there is no copy of the final email here.")
    name = f"{m.territory}-{m.society or 'request'}-{m.id}.eml".replace(" ", "-")
    return Response(data, media_type="message/rfc822",
                    headers={"content-disposition": f'attachment; filename="{name}"'})


@app.delete("/api/outbox/{message_id}")
def outbox_remove(message_id: str) -> dict:
    """Undo "Mark as sent". An email sent from the outbox can't be unsent: 409."""
    try:
        removed = outbox.remove(message_id)
    except KeyError:
        raise HTTPException(404, "No such message in the outbox.") from None
    if not removed:
        raise HTTPException(409, "This email was sent from the outbox and can't be unsent.")
    return {"ok": True}


@app.delete("/api/outbox")
def outbox_clear() -> dict:
    """Empties the demo outbox."""
    outbox.clear()
    return {"ok": True}
