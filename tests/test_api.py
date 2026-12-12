from fastapi.testclient import TestClient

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


def test_overview_reports_pending_steps():
    body = client.get("/api/overview").json()
    assert body["territories"] == ["RO", "DE", "TR", "FR"]
    assert body["settings"]["rate_eur_per_stream"] > 0
    assert set(body["dataset"]["counts"]) == {"catalog", "registrations", "dsp_usage"}
    # Remove once totals_by_territory() is implemented.
    assert body["pending"] == "totals_by_territory"
    assert body["issue_count"] > 0


def test_upload_and_song_detail():
    assert upload().json()["counts"]["catalog"] == 2
    songs = client.get("/api/songs").json()["songs"]
    assert songs == [{"song_id": "S1", "title": "Piesa X", "artists": "Ana", "writers": 2}]

    detail = client.get("/api/songs/S1").json()
    assert len(detail["song"]["writers"]) == 2
    de = next(t for t in detail["territories"] if t["territory"] == "DE")
    assert de["streams"] == 1000
    assert len(de["registrations"]) == 1
    client.post("/api/dataset/reset")


def test_upload_with_missing_column_is_rejected():
    response = upload(catalog="song_id,title\nS1,X\n")
    assert response.status_code == 422
    assert "isrc" in response.json()["detail"]


def test_unknown_song_is_404():
    assert client.get("/api/songs/nope").status_code == 404
