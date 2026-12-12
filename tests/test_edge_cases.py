"""Edge cases the demo data does not exercise: each one used to give a wrong € figure, a wrong letter or a 500."""

import io
import json
import zipfile
from types import SimpleNamespace

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from royaltyradar import api, llm
from royaltyradar.api import app, issue_json
from royaltyradar.diagnose import diagnose_frames
from royaltyradar.estimate import apply_estimates, totals_by_territory
from royaltyradar.loader import clean
from royaltyradar.matching import match_all
from royaltyradar.schema import ErrorType

COLS = {
    "catalog": ["song_id", "title", "artists", "isrc", "iswc", "writer_name", "writer_ipi", "share_pct"],
    "registrations": ["territory", "society", "title", "iswc", "writer_name", "writer_ipi", "share_pct"],
    "dsp_usage": ["territory", "dsp", "reported_title", "isrc", "streams", "period"],
}
CATALOG = [("S1", "Piesa X", "Ana", "ROA001", "T-111.111.111-1", "Ana Pop", "111", "60"),
           ("S1", "Piesa X", "Ana", "ROA001", "T-111.111.111-1", "Ion Ionescu", "222", "40")]
GOOD = [("DE", "GEMA", "Piesa X", "T-111.111.111-1", "Ana Pop", "111", "60"),
        ("DE", "GEMA", "Piesa X", "T-111.111.111-1", "Ion Ionescu", "222", "40")]
STREAMS = [("DE", "Spotify", "Piesa X", "ROA001", "100000", "2026-07")]


def frames(registrations, catalog=CATALOG, usage=STREAMS):
    return clean({name: pd.DataFrame(rows, columns=COLS[name]) for name, rows in
                  (("catalog", catalog), ("registrations", registrations), ("dsp_usage", usage))})


def issues(registrations, **kw):
    found, _ = diagnose_frames(frames(registrations, **kw))
    apply_estimates(found)
    return found


def kinds(found):
    return sorted(i.error_type.value for i in found)


def test_unreadable_share_is_not_a_split_and_stays_valid_json():
    regs = [GOOD[0], GOOD[1][:-1] + ("n/a",)]
    found = issues(regs)
    assert ErrorType.SPLIT_NOT_100 not in {i.error_type for i in found}
    json.dumps([issue_json(i) for i in found], allow_nan=False)  # NaN used to break /api/issues


def test_a_row_without_iswc_does_not_split_the_work():
    regs = [GOOD[0], GOOD[1][:3] + ("",) + GOOD[1][4:]]
    assert issues(regs) == []  # used to be two half-works: split_not_100 ×2 and wrong_writer ×2


def test_another_iswc_is_flagged():
    regs = [r[:3] + ("T-999.999.999-9",) + r[4:] for r in GOOD]
    (issue,) = issues(regs)
    assert issue.error_type == ErrorType.ISWC_MISMATCH
    assert issue.evidence == {"catalog_iswc": "T-111.111.111-1", "registered_iswc": "T-999.999.999-9"}


def test_translated_title_with_the_same_writers_is_linked_not_unregistered():
    regs = [r[:2] + ("Das Lied X von heute",) + ("",) + r[4:] for r in GOOD]
    found = issues(regs)
    assert ErrorType.UNREGISTERED not in {i.error_type for i in found}
    assert kinds(found) == ["missing_iswc", "title_mismatch"]
    m = match_all(frames(regs))
    assert m.registrations["match_method"].tolist() == ["ipi"]


def test_unlinked_lookalike_is_possibly_registered():
    regs = [("DE", "GEMA", "Das Lied X von heute", "", "Ana Pop", "111", "60"),
            ("DE", "GEMA", "Das Lied X von heute", "", "Max Mustermann", "999", "40")]
    (issue,) = issues(regs)  # writers half in common: offline, Claude cannot confirm it
    assert issue.error_type == ErrorType.POSSIBLY_REGISTERED and issue.work_id == "R1"
    assert "Das Lied X von heute" in issue.note and issue.missing_share_pct == 100


def test_empty_catalog_ipi_is_not_held_against_the_society():
    catalog = [CATALOG[0], CATALOG[1][:6] + ("",) + CATALOG[1][7:]]
    assert issues(GOOD, catalog=catalog) == []  # used to ask GEMA to change IPI 222 to ""


def test_duplicate_usage_rows_count_once():
    once = totals_by_territory(issues([]))["blocked_eur"].sum()
    twice = totals_by_territory(issues([], usage=STREAMS * 2))["blocked_eur"].sum()
    assert once == twice > 0


def test_same_writers_listed_twice_is_a_duplicate_not_a_split():
    regs = GOOD + [r[:2] + ("Piesa X (Radio Edit)",) + r[3:] for r in GOOD]
    assert kinds(issues(regs)) == ["duplicate_registration"]


def test_shares_over_100_block_the_whole_work():
    regs = [GOOD[0], GOOD[1][:-1] + ("50",)]
    (issue,) = issues(regs)
    assert issue.error_type == ErrorType.SPLIT_NOT_100 and issue.missing_share_pct == 100


def test_code_shared_by_two_songs_is_not_trusted():
    catalog = CATALOG + [("S2", "Alta", "Ion", "ROA001", "T-2", "Ion Ionescu", "222", "100")]
    m = match_all(frames(GOOD, catalog=catalog))
    assert m.usage["match_method"].tolist() == ["title"] and m.usage["song_id"].tolist() == ["S1"]


def test_unknown_territory_is_left_out():
    m = match_all(frames(GOOD, usage=STREAMS + [("XX", "Spotify", "Nimic", "ZZZ", "500", "2026-07")]))
    assert m.unmatched_streams == 0


# ---------- API ----------

client = TestClient(app)


def csv_text(rows, name):
    return pd.DataFrame(rows, columns=COLS[name]).to_csv(index=False)


def upload(registrations=GOOD[:1]):
    files = {name: (f"{name}.csv", csv_text(rows, name)) for name, rows in
             (("catalog", CATALOG), ("registrations", registrations), ("dsp_usage", STREAMS))}
    return client.post("/api/dataset", files=files)


@pytest.fixture(autouse=True)
def demo_after():
    yield
    client.post("/api/dataset/reset")


def test_song_totals_add_up_to_the_overview():
    assert upload().status_code == 200  # Ion missing: split_not_100 + wrong_writer, the same 40%
    overview = client.get("/api/overview").json()
    songs = client.get("/api/songs").json()["songs"]
    assert sum(s["blocked_eur"] for s in songs) == pytest.approx(overview["total_eur"])
    assert overview["total_eur"] == pytest.approx(100000 * 0.004 * 0.4)


def test_a_failing_analysis_keeps_the_current_dataset(monkeypatch):
    before = client.get("/api/overview").json()["dataset"]
    monkeypatch.setattr(api, "analyze", lambda frames: 1 / 0)
    r = upload()
    assert r.status_code == 422 and "ZeroDivisionError" in r.json()["detail"]
    assert client.get("/api/overview").json()["dataset"] == before


def test_issue_ids_change_with_the_dataset():
    demo_ids = {i["issue_id"] for i in client.get("/api/issues").json()["issues"]}
    upload()
    ids = {i["issue_id"] for i in client.get("/api/issues").json()["issues"]}
    assert ids and not ids & demo_ids


def test_resolve_rejects_unknown_languages_and_says_when_it_used_the_template():
    upload()
    issue = client.get("/api/issues").json()["issues"][0]
    body = {k: issue[k] for k in ("song_id", "territory", "error_type", "work_id")}
    assert client.post("/api/resolve", json={**body, "lang": "xx"}).status_code == 422
    with client.stream("POST", "/api/resolve/stream", json={**body, "lang": "de"}) as r:
        assert r.headers["x-rr-source"] == "template" and r.headers["x-rr-language"] == "en"
    assert client.post("/api/resolve", json={**body, "lang": "de"}).json()["language"] == "en"


def test_zip_sends_one_letter_per_song_and_society():
    upload()
    n = len(client.get("/api/issues").json()["issues"])
    z = zipfile.ZipFile(io.BytesIO(client.get("/api/corrections.zip").content))
    letters = [name for name in z.namelist() if name.endswith(".txt")]
    assert n == 2 and len(letters) == 1
    assert len(z.read("index.csv").decode("utf-8-sig").strip().splitlines()) == 1 + n


# ---------- LLM cache ----------


def test_a_broken_cache_file_is_a_miss(tmp_path, monkeypatch):
    monkeypatch.setattr(llm, "CACHE_DIR", tmp_path)
    (tmp_path / "k.json").write_text('{"text": "half')
    assert llm.cache_get("k") is None
    llm.cache_put("k", {"text": "whole"})
    assert llm.cache_get("k") == {"text": "whole"} and not list(tmp_path.glob("*.tmp"))


def test_a_cut_off_answer_is_an_error():
    with pytest.raises(RuntimeError, match="cut off"):
        llm._check(SimpleNamespace(stop_reason="max_tokens"))
