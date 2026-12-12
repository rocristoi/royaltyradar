"""The demo outbox: real RFC 5322 emails, queued and delivered to a folder, never to a mail server."""

from email import policy
from email.parser import BytesParser

import pytest
from fastapi.testclient import TestClient

from royaltyradar import api
from royaltyradar.outbox import Outbox

client = TestClient(api.app)


@pytest.fixture(autouse=True)
def fast_outbox(tmp_path, monkeypatch):
    box = Outbox(tmp_path / "outbox", latency=(0, 0))
    monkeypatch.setattr(api, "outbox", box)
    return box


def first_issue() -> dict:
    return client.get("/api/issues").json()["issues"][0]


def send(issue: dict, **over) -> object:
    body = {"song_id": issue["song_id"], "territory": issue["territory"], "error_type": issue["error_type"],
            "work_id": issue["work_id"], "lang": "en", "to": "works@gema.example",
            "subject": "Share correction – „Dor de țară”", "body": "Bună ziua,\nRugăm corectați cotele.\n", **over}
    return client.post("/api/outbox", json=body)


def test_preview_prefills_the_society_demo_address():
    issue = first_issue()
    body = client.post("/api/resolve/preview", json={k: issue[k] for k in ("song_id", "territory", "error_type", "work_id")})
    assert body.json()["recipient_email"].endswith(".example")


def test_send_queues_then_delivers_a_real_email(fast_outbox):
    issue = first_issue()
    res = send(issue)
    assert res.status_code == 201
    msg = res.json()
    assert msg["issue_id"] == issue["issue_id"] and msg["via"] == "outbox"
    assert msg["status"] in ("queued", "sending", "delivered")

    fast_outbox.drain()
    msg = client.get(f"/api/outbox/{msg['id']}").json()
    assert msg["status"] == "delivered" and msg["delivered_at"]
    assert [m["id"] for m in client.get("/api/outbox", params={"issue_id": issue["issue_id"]}).json()["messages"]] == [msg["id"]]

    eml = client.get(f"/api/outbox/{msg['id']}/eml")
    assert eml.headers["content-type"].startswith("message/rfc822")
    parsed = BytesParser(policy=policy.default).parsebytes(eml.content)
    assert parsed["To"].addresses[0].addr_spec == "works@gema.example"
    assert parsed["From"].addresses[0].addr_spec.endswith(".example")
    assert parsed["Subject"] == "Share correction – „Dor de țară”"
    assert parsed["Message-ID"] == msg["message_id"] and parsed["Date"]
    assert parsed["X-Royalty-Radar-Issue"] == issue["issue_id"]
    assert "corectați" in parsed.get_content()


def test_rejects_unknown_issue_and_bad_input():
    issue = first_issue()
    assert send({**issue, "song_id": "NOPE"}).status_code == 404
    assert send(issue, to="not an address").status_code == 422
    assert send(issue, to="Name <a@b.example>").status_code == 422
    assert send(issue, subject="  ").status_code == 422
    assert send(issue, body="x" * 20_001).status_code == 422
    assert client.get("/api/outbox").json()["messages"] == []


def test_only_email_app_notes_can_be_removed(fast_outbox):
    issue = first_issue()
    sent = send(issue).json()
    note = send(issue, via="email_app").json()
    assert note["status"] == "delivered"
    assert client.get(f"/api/outbox/{note['id']}/eml").status_code == 404  # the app never saw the final email
    assert client.delete(f"/api/outbox/{sent['id']}").status_code == 409
    assert client.delete(f"/api/outbox/{note['id']}").status_code == 200
    assert client.delete("/api/outbox/missing").status_code == 404

    assert client.delete("/api/outbox").status_code == 200
    fast_outbox.drain()
    assert client.get("/api/outbox").json()["messages"] == []


def test_persists_and_requeues_pending(tmp_path):
    slow = Outbox(tmp_path / "box", latency=(60, 0))  # never gets past "queued"
    m = slow.send(issue_id="v:S1|DE|x|W", song_id="S1", title="T", territory="DE", society="GEMA",
                  to="works@gema.example", from_name="A, B", from_addr="a@b.example", subject="S", body="B", lang="en")
    reopened = Outbox(tmp_path / "box", latency=(0, 0))
    reopened.drain()
    again = reopened.get(m.id)
    assert again is not None and again.status == "delivered"
    assert (tmp_path / "box" / f"{m.id}.eml").exists()
