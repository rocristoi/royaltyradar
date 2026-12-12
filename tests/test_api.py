from fastapi.testclient import TestClient

from royaltyradar import api
from royaltyradar.loader import load_answer_key
from royaltyradar.api import app

client = TestClient(app)

CATALOG = (
    "song_id,title,artists,isrc,iswc,writer_name,writer_ipi,share_pct\n"
    "S1,Piesa X,Ana,ROA001,T-1,Ana Pop,111,60\n"
    "S1,Piesa X,Ana,ROA001,T-1,Ion Ionescu,222,40\n"
)
REGISTRATIONS = (
    "territory,society,title,iswc,writer_name,writer_ipi,share_pct\n"
    "DE,GEMA,Piesa X,T-1,Ana Pop,111,60\n"
)
USAGE = "territory,dsp,reported_title,isrc,streams,period\nDE,Spotify,Piesa X (Radio Edit),ROA001,1000,2026-Q3\n"


def upload(catalog=CATALOG):
    files = {
        "catalog": ("catalog.csv", catalog),
        "registrations": ("registrations.csv", REGISTRATIONS),
        "dsp_usage": ("dsp_usage.csv", USAGE),
    }
    return client.post("/api/dataset", files=files)


def test_overview_reports_totals():
    body = client.get("/api/overview").json()
    assert body["territories"] == ["RO", "DE", "TR", "FR"]
    assert body["settings"]["rate_eur_per_stream"] > 0
    assert set(body["dataset"]["counts"]) == {"catalog", "registrations", "dsp_usage"}
    assert body["pending"] is None
    assert body["issue_count"] > 0 and body["total_eur"] > 0
    assert body["by_territory"][0]["blocked_eur"] >= body["by_territory"][-1]["blocked_eur"]


def test_upload_and_song_detail():
    body = upload().json()
    assert body["counts"]["catalog"] == 2
    assert body["match_stats"]["usage"]["isrc"] == 1
    songs = client.get("/api/songs").json()["songs"]
    assert [(s["song_id"], s["title"], s["writers"]) for s in songs] == [("S1", "Piesa X", 2)]
    assert songs[0]["issues"] >= 1  # Ion Ionescu is missing from the GEMA registration

    detail = client.get("/api/songs/S1").json()
    assert len(detail["song"]["writers"]) == 2
    assert detail["song"]["writers"][0]["share_pct"] == 60
    de = next(t for t in detail["territories"] if t["territory"] == "DE")
    assert de["streams"] == 1000 and de["usage"][0]["version"] == "Radio Edit"
    assert len(de["registrations"]) == 1 and de["society"] == "GEMA"

    issues = client.get("/api/issues", params={"song_id": "S1"}).json()["issues"]
    assert {i["error_type"] for i in issues} == {"wrong_writer", "split_not_100"}  # Ion missing: 60% registered
    assert all(i["title"] == "Piesa X" and i["evidence"]["writers"] for i in issues)
    client.post("/api/dataset/reset")


def test_analysis_is_memoized(monkeypatch):
    calls = []
    real = api.analyze
    monkeypatch.setattr(api, "analyze", lambda frames: calls.append(1) or real(frames))
    client.post("/api/dataset/reset")  # analyses once, for the summary it returns
    for _ in range(3):
        client.get("/api/overview")
        client.get("/api/issues")
    assert len(calls) == 1
    client.post("/api/dataset/reset")


def test_overview_has_headline_matches_and_score():
    body = client.get("/api/overview").json()
    assert "blocked" in body["headline"] and body["headline"].startswith("€")
    assert body["match_stats"]["usage"]["isrc"] > 0
    planted = len(load_answer_key(api.DATA_DIR))
    assert body["score"]["planted"] == planted and body["score"]["text"].endswith("planted errors found")
    assert body["settings"]["rates"]["DE"] > 0


def test_matches_lists_title_and_unmatched_links_with_reasons():
    body = client.get("/api/matches").json()
    methods = {m["match_method"] for m in body["matches"]}
    assert "title" in methods and "isrc" not in methods
    unmatched = [m for m in body["matches"] if m["match_method"] == "none"]
    assert all(m["match_reason"] for m in unmatched)
    only_title = client.get("/api/matches", params={"method": "title"}).json()["matches"]
    assert {m["match_method"] for m in only_title} == {"title"}


def test_upload_with_missing_column_is_rejected():
    response = upload(catalog="song_id,title\nS1,X\n")
    assert response.status_code == 422
    assert "isrc" in response.json()["detail"]


def test_unknown_song_is_404():
    assert client.get("/api/songs/nope").status_code == 404
