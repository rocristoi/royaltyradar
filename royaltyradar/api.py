"""HTTP API for the Next.js dashboard (web/).

    uvicorn royaltyradar.api:app --reload --port 8000

The dataset lives in memory: it starts from RR_DATA_DIR (default data/) and is replaced
by POST /api/dataset. The analysis (matching, which may call Claude, diagnosis, €) runs
once per dataset and is memoized; pages only read it.
"""

from __future__ import annotations

import os
import threading
from dataclasses import asdict
from pathlib import Path

import pandas as pd
from fastapi import FastAPI, HTTPException, UploadFile
from fastapi.responses import Response, StreamingResponse
from pydantic import BaseModel

from . import __version__
from .config import settings
from .diagnose import Issue
from .evaluate import score
from .loader import SchemaError, clean, load_answer_key, load_dir, read_csv, validate
from .pipeline import Analysis, analyze
from .resolve import SOCIETY_LANGUAGE, corrections_zip, draft_correction, plan, stream_correction
from .schema import FILES, SOCIETIES, TERRITORIES, ErrorType

DATA_DIR = Path(os.getenv("RR_DATA_DIR", Path(__file__).resolve().parent.parent / "data"))

app = FastAPI(title="Royalty Radar API", version=__version__)


class _Dataset:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self.reset()

    def reset(self) -> None:
        self._set(load_dir(DATA_DIR), f"{DATA_DIR.name}/", load_answer_key(DATA_DIR))

    def replace(self, frames: dict[str, pd.DataFrame], source: str) -> None:
        self._set(frames, source, None)

    def _set(self, raw: dict[str, pd.DataFrame], source: str, answer_key: pd.DataFrame | None) -> None:
        self.frames = clean(raw)
        self.warnings = validate(self.frames)
        self.source = source
        self.answer_key = answer_key
        self._analysis: Analysis | None = None

    @property
    def analysis(self) -> Analysis:
        """Computed once per dataset (a lock, so parallel page loads don't each call Claude)."""
        with self._lock:
            if self._analysis is None:
                self._analysis = analyze(self.frames)
            return self._analysis


dataset = _Dataset()


# ---------- serialization ----------


def issue_json(issue: Issue) -> dict:
    data = asdict(issue)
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
            "model": settings.model,
            "fuzzy_high": settings.fuzzy_high,
            "fuzzy_low": settings.fuzzy_low,
        },
        "dataset": {
            "source": dataset.source,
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
        found = [i for i in found if i["territory"] == territory]
    if severity:
        found = [i for i in found if i["severity"] == severity]
    if song_id:
        found = [i for i in found if i["song_id"] == song_id]
    return {"pending": analysis.pending, "issues": found}


@app.get("/api/songs")
def songs() -> dict:
    eur: dict[str, float] = {}
    count: dict[str, int] = {}
    for i in dataset.analysis.issues:
        eur[i.song_id] = eur.get(i.song_id, 0) + i.blocked_eur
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
    try:
        frames = {
            key: read_csv(uploads[key].file, cols, uploads[key].filename or fname)
            for key, (fname, cols) in FILES.items()
        }
    except (SchemaError, pd.errors.ParserError, UnicodeDecodeError) as e:
        raise HTTPException(422, str(e)) from e
    dataset.replace(frames, "upload")
    return dataset_summary()


def dataset_summary() -> dict:
    """What the import page animates: rows in, links per tier, issues, €."""
    analysis = dataset.analysis
    return {
        "source": dataset.source,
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
    lang: str = "en"  # en, or the society's language (de / fr / tr / ro)


def find_issue(req: ResolveRequest) -> Issue:
    issue = next(
        (i for i in dataset.analysis.issues
         if (i.song_id, i.territory, ErrorType(i.error_type)) == (req.song_id, req.territory, req.error_type)),
        None,
    )
    if issue is None:
        raise HTTPException(404, "No such issue in the current analysis.")
    return issue


def resolve_context(req: ResolveRequest) -> tuple[Issue, dict, dict | None]:
    issue = find_issue(req)
    info = song_json(song_row(req.song_id))
    works = works_for(req.song_id, req.territory)
    registration = None
    if not works.empty:
        work = works.iloc[0]
        registration = {"society": work["society"], "title": work["title"], "iswc": work["iswc"],
                        "writers": registration_rows(work)}
    return issue, info, registration


@app.post("/api/resolve/preview")
def resolve_preview(req: ResolveRequest) -> dict:
    """The document kind, recipient and exact changes: instant, no LLM. The letter streams separately."""
    issue, info, _ = resolve_context(req)
    out = plan(issue, info, req.lang).to_json()
    out["society_language"] = SOCIETY_LANGUAGE.get(req.territory, "en")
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
    issue, info, registration = resolve_context(req)
    return StreamingResponse(stream_correction(issue, info, registration, req.lang),
                             media_type="text/plain; charset=utf-8")


@app.get("/api/corrections.zip")
def corrections(lang: str = "en", territory: str | None = None) -> Response:
    """All corrections at once, ordered by €: one letter per issue + index.csv."""
    issues = [i for i in dataset.analysis.issues if not territory or i.territory == territory]
    if not issues:
        raise HTTPException(404, "No issues in the current analysis.")

    def context(issue: Issue) -> tuple[dict, dict | None]:
        req = ResolveRequest(song_id=issue.song_id, territory=issue.territory, error_type=issue.error_type)
        _, info, registration = resolve_context(req)
        return info, registration

    data = corrections_zip(issues, context, lang)
    name = f"royalty-radar-requests{'-' + territory if territory else ''}.zip"
    return Response(data, media_type="application/zip",
                    headers={"content-disposition": f'attachment; filename="{name}"'})
