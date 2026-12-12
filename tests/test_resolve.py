import pandas as pd
from fastapi.testclient import TestClient

from royaltyradar import llm
from royaltyradar.api import app
from royaltyradar.diagnose import diagnose_frames
from royaltyradar.loader import clean
from royaltyradar.resolve import changes_for, draft_correction, plan, stream_correction, template_correction
from royaltyradar.schema import ErrorType

SONG = {
    "song_id": "S1", "title": "Piesa X", "artists": "Ana", "isrc": "RO-AAA-26-00001", "iswc": "T-111.111.111-1",
    "writers": [{"writer_name": "Ana Pop", "writer_ipi": "111", "share_pct": 60.0},
                {"writer_name": "Ion Ionescu", "writer_ipi": "222", "share_pct": 40.0}],
}
CATALOG = [("S1", "Piesa X", "Ana", "RO-AAA-26-00001", "T-111.111.111-1", "Ana Pop", "111", "60"),
           ("S1", "Piesa X", "Ana", "RO-AAA-26-00001", "T-111.111.111-1", "Ion Ionescu", "222", "40")]


def issues_for(registrations):
    frames = clean({
        "catalog": pd.DataFrame(CATALOG, columns=["song_id", "title", "artists", "isrc", "iswc", "writer_name",
                                                  "writer_ipi", "share_pct"]),
        "registrations": pd.DataFrame(registrations, columns=["territory", "society", "title", "iswc",
                                                              "writer_name", "writer_ipi", "share_pct"]),
        "dsp_usage": pd.DataFrame([("DE", "Spotify", "Piesa X", "RO-AAA-26-00001", "1000", "Q3")],
                                  columns=["territory", "dsp", "reported_title", "isrc", "streams", "period"]),
    })
    return {i.error_type: i for i in diagnose_frames(frames)[0]}


def reg(name, ipi, share, title="Piesa X", iswc="T-111.111.111-1"):
    return ("DE", "GEMA", title, iswc, name, ipi, share)


def test_changes_are_exact_and_deterministic():
    split = issues_for([reg("Ana Pop", "111", "40"), reg("Ion Ionescu", "222", "60")])[ErrorType.SPLIT_MISMATCH]
    assert [(c.field, c.registered, c.correct) for c in changes_for(split, SONG)] == [
        ("Cotă Ana Pop", "40%", "60%"), ("Cotă Ion Ionescu", "60%", "40%")]

    writer = issues_for([reg("Ana Pop", "111", "60"), reg("Ion Ionescu", "229", "40")])[ErrorType.WRONG_WRITER]
    assert [(c.field, c.registered, c.correct) for c in changes_for(writer, SONG)] == [("IPI Ion Ionescu", "229", "222")]

    title = issues_for([reg("Ana Pop", "111", "60", "PIESA X"), reg("Ion Ionescu", "222", "40", "PIESA X")])
    assert [(c.registered, c.correct) for c in changes_for(title[ErrorType.TITLE_MISMATCH], SONG)] == [("PIESA X", "Piesa X")]

    unregistered = issues_for([])[ErrorType.UNREGISTERED]
    p = plan(unregistered, SONG)
    assert p.kind == "Cerere de înregistrare a operei" and p.recipient == "GEMA"
    assert [c.field for c in p.changes] == ["Operă", "Autor: Ana Pop", "Autor: Ion Ionescu"]


def test_offline_falls_back_to_the_template():
    issue = issues_for([])[ErrorType.UNREGISTERED]
    correction = draft_correction(issue, SONG, None)  # conftest: offline, empty cache
    assert correction.source == "template"
    assert correction.subject.startswith("Cerere de înregistrare a operei")
    assert "T-111.111.111-1" in correction.body and "IPI 222" in correction.body
    streamed = "".join(stream_correction(issue, SONG, None))
    assert streamed == template_correction(issue, SONG, plan(issue, SONG))


def test_claude_gets_the_facts_and_writes_the_letter(monkeypatch):
    seen = {}

    def fake(system, prompt):
        seen["prompt"] = prompt
        return "Subject: Registration request\nDear GEMA, ..."

    monkeypatch.setattr(llm, "complete", fake)
    issue = issues_for([])[ErrorType.UNREGISTERED]
    correction = draft_correction(issue, SONG, None, lang="de")
    assert correction.source == "claude" and correction.subject == "Registration request"
    assert "German" in seen["prompt"] and "T-111.111.111-1" in seen["prompt"] and '"ipi": "222"' in seen["prompt"]


def test_resolve_endpoints():
    client = TestClient(app)
    client.post("/api/dataset/reset")
    issue = client.get("/api/issues").json()["issues"][0]
    body = {k: issue[k] for k in ("song_id", "territory", "error_type")}
    preview = client.post("/api/resolve/preview", json=body).json()
    assert preview["changes"] and preview["recipient"] == issue["society"]
    full = client.post("/api/resolve", json=body).json()
    assert full["source"] == "template" and full["text"].startswith(full["subject"])
    with client.stream("POST", "/api/resolve/stream", json=body) as r:
        text = "".join(r.iter_text())
    assert issue["title"] in text
    assert client.post("/api/resolve", json={**body, "territory": "XX"}).status_code == 404


def test_corrections_zip_has_one_letter_per_issue_and_an_index():
    import csv
    import io
    import zipfile

    client = TestClient(app)
    client.post("/api/dataset/reset")
    issues = client.get("/api/issues").json()["issues"]
    r = client.get("/api/corrections.zip")
    assert r.status_code == 200 and r.headers["content-type"] == "application/zip"
    z = zipfile.ZipFile(io.BytesIO(r.content))
    letters = [n for n in z.namelist() if n.endswith(".txt")]
    assert len(letters) == len(issues)
    index = list(csv.DictReader(io.StringIO(z.read("index.csv").decode("utf-8-sig"))))
    assert [row["song_id"] for row in index] == [i["song_id"] for i in issues]  # ordered by €
    assert issues[0]["title"] in z.read(letters[0]).decode()
    de = client.get("/api/corrections.zip", params={"territory": "DE"})
    assert len([n for n in zipfile.ZipFile(io.BytesIO(de.content)).namelist() if n.endswith(".txt")]) == \
        len([i for i in issues if i["territory"] == "DE"])
