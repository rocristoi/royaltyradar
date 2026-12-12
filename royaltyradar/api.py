"""HTTP API for the Next.js dashboard (web/).

    uvicorn royaltyradar.api:app --reload --port 8000

The dataset lives in memory: it starts from RR_DATA_DIR (default data/) and is
replaced by POST /api/dataset. Steps that are still stubs come back as `pending`.
"""

from __future__ import annotations

import os
from dataclasses import asdict
from pathlib import Path

import pandas as pd
from fastapi import FastAPI, HTTPException, UploadFile
from pydantic import BaseModel

from . import __version__
from .config import settings
from .diagnose import Issue
from .loader import SchemaError, load_dir, read_csv
from .pipeline import analyze
from .resolve import draft_correction
from .schema import FILES, TERRITORIES, ErrorType

DATA_DIR = Path(os.getenv("RR_DATA_DIR", Path(__file__).resolve().parent.parent / "data"))

app = FastAPI(title="Royalty Radar API", version=__version__)


class _Dataset:
    def __init__(self) -> None:
        self.reset()

    def reset(self) -> None:
        self.frames = load_dir(DATA_DIR)
        self.source = f"{DATA_DIR.name}/"

    def replace(self, frames: dict[str, pd.DataFrame], source: str) -> None:
        self.frames = frames
        self.source = source


dataset = _Dataset()


# ---------- serialization ----------


def issue_json(issue: Issue) -> dict:
    data = asdict(issue)
    error_type = ErrorType(issue.error_type)
    data["error_type"] = error_type.value
    data["severity"] = error_type.severity.name.lower()  # red | orange | yellow
    return data


def song_rows(song_id: str) -> pd.DataFrame:
    catalog = dataset.frames["catalog"]
    rows = catalog[catalog["song_id"] == song_id]
    if rows.empty:
        raise HTTPException(404, f"Song {song_id} is not in the catalog.")
    return rows


def song_json(rows: pd.DataFrame) -> dict:
    first = rows.iloc[0]
    return {
        "song_id": first["song_id"],
        "title": first["title"],
        "artists": first["artists"],
        "isrc": first["isrc"],
        "iswc": first["iswc"],
        "writers": rows[["writer_name", "writer_ipi", "share_pct"]].to_dict("records"),
    }


def related(df: pd.DataFrame, code_col: str, code: str, title_col: str, title: str) -> pd.DataFrame:
    """Rows that belong to a song: same code, or same title ignoring case.
    TODO: switch to matching.py (fuzzy + LLM tiers) once it is implemented."""
    same_code = (df[code_col] == code) & (code != "")
    same_title = df[title_col].str.casefold() == title.casefold()
    return df[same_code | same_title]


# ---------- routes ----------


@app.get("/api/health")
def health() -> dict:
    return {"ok": True, "version": __version__}


@app.get("/api/overview")
def overview() -> dict:
    analysis = analyze(dataset.frames)
    by_territory = []
    if analysis.by_territory is not None:
        by_territory = analysis.by_territory.to_dict("records")
    return {
        "settings": {
            "rate_eur_per_stream": settings.rate_eur_per_stream,
            "model": settings.model,
            "fuzzy_high": settings.fuzzy_high,
            "fuzzy_low": settings.fuzzy_low,
        },
        "dataset": {
            "source": dataset.source,
            "counts": {name: len(df) for name, df in dataset.frames.items()},
            "songs": dataset.frames["catalog"]["song_id"].nunique(),
        },
        "territories": TERRITORIES,
        "pending": analysis.pending,
        "total_eur": analysis.total_eur,
        "issue_count": len(analysis.issues),
        "by_territory": by_territory,
    }


@app.get("/api/issues")
def issues(territory: str | None = None, severity: str | None = None, song_id: str | None = None) -> dict:
    analysis = analyze(dataset.frames)
    titles = dataset.frames["catalog"].drop_duplicates("song_id").set_index("song_id")["title"]
    found = [{**issue_json(i), "title": titles.get(i.song_id, "")} for i in analysis.issues]
    if territory:
        found = [i for i in found if i["territory"] == territory]
    if severity:
        found = [i for i in found if i["severity"] == severity]
    if song_id:
        found = [i for i in found if i["song_id"] == song_id]
    return {"pending": analysis.pending, "issues": found}


@app.get("/api/songs")
def songs() -> dict:
    catalog = dataset.frames["catalog"]
    grouped = catalog.groupby("song_id", sort=False).agg(
        title=("title", "first"), artists=("artists", "first"), writers=("writer_name", "count")
    )
    return {"songs": grouped.reset_index().to_dict("records")}


@app.get("/api/songs/{song_id}")
def song(song_id: str) -> dict:
    rows = song_rows(song_id)
    info = song_json(rows)
    regs = related(dataset.frames["registrations"], "iswc", info["iswc"], "title", info["title"])
    usage = related(dataset.frames["dsp_usage"], "isrc", info["isrc"], "reported_title", info["title"])
    streams = (
        usage.assign(streams=pd.to_numeric(usage["streams"], errors="coerce").fillna(0).astype(int))
        .groupby("territory")["streams"]
        .sum()
    )
    return {
        "song": info,
        "territories": [
            {
                "territory": t,
                "streams": int(streams.get(t, 0)),
                "registrations": regs[regs["territory"] == t].to_dict("records"),
            }
            for t in TERRITORIES
        ],
    }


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
    return {"counts": {name: len(df) for name, df in frames.items()}}


@app.post("/api/dataset/reset")
def reset_dataset() -> dict:
    dataset.reset()
    return {"source": dataset.source}


class ResolveRequest(BaseModel):
    song_id: str
    territory: str
    error_type: ErrorType


@app.post("/api/resolve")
def resolve(req: ResolveRequest) -> dict:
    analysis = analyze(dataset.frames)
    issue = next(
        (
            i
            for i in analysis.issues
            if (i.song_id, i.territory, ErrorType(i.error_type)) == (req.song_id, req.territory, req.error_type)
        ),
        None,
    )
    if issue is None:
        raise HTTPException(404, "No such issue in the current analysis.")

    info = song_json(song_rows(req.song_id))
    regs = related(dataset.frames["registrations"], "iswc", info["iswc"], "title", info["title"])
    regs = regs[regs["territory"] == req.territory]
    registration = None
    if not regs.empty:
        registration = {**regs.iloc[0].to_dict(), "writers": regs.to_dict("records")}

    try:
        text = draft_correction(issue, info, registration)
    except NotImplementedError as e:
        raise HTTPException(501, "resolve.draft_correction is not implemented yet.") from e
    except RuntimeError as e:  # llm.complete: the model declined
        raise HTTPException(502, str(e)) from e
    return {"text": text}
