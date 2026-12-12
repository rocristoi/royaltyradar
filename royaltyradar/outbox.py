"""The demo outbox: requests sent from the app, as real emails that never leave the server.

"Send" composes an RFC 5322 message (From, To, Date, Message-ID, UTF-8 body) and queues it; one
worker thread delivers the queue, where "delivering" means writing the .eml into the outbox folder.
No mail server is ever contacted, and the default society addresses use the reserved .example
domain, so a demo can never email a real society.

The outbox is also the app's record of what was sent ("Sent 12 Dec" on an issue): requests sent
from the user's own email app are logged here too (via "email_app"), without an .eml, since the
app never saw what finally went out.

State: <dir>/index.json (every message, newest last, written atomically) + <dir>/<id>.eml.
"""

from __future__ import annotations

import json
import os
import queue
import shutil
import threading
import time
import uuid
from dataclasses import asdict, dataclass, fields
from datetime import datetime, timezone
from email.message import EmailMessage
from email.utils import format_datetime, formataddr, make_msgid, parseaddr
from pathlib import Path
from typing import Literal

Via = Literal["outbox", "email_app"]
Status = Literal["queued", "sending", "delivered", "failed"]
PENDING = ("queued", "sending")

MAX_SUBJECT = 300
MAX_BODY = 20_000


class OutboxError(ValueError):
    """The message cannot be sent as given (bad address, empty or oversized text)."""


@dataclass
class OutboxMessage:
    id: str
    message_id: str
    issue_id: str
    song_id: str
    title: str
    territory: str
    society: str
    to: str
    from_name: str
    from_addr: str
    subject: str
    body: str
    lang: str
    via: Via
    status: Status
    created_at: str
    delivered_at: str | None = None
    error: str | None = None

    def to_json(self) -> dict:
        return asdict(self)


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def valid_address(address: str) -> bool:
    name, addr = parseaddr(address)
    if not addr or name or addr != address.strip():
        return False
    local, _, domain = addr.rpartition("@")
    return bool(local) and "." in domain and not any(c.isspace() for c in addr)


def build_mime(msg: OutboxMessage) -> EmailMessage:
    """The email exactly as the society would receive it."""
    mime = EmailMessage()
    mime["From"] = formataddr((msg.from_name, msg.from_addr))
    mime["To"] = formataddr((msg.society, msg.to)) if msg.society else msg.to
    mime["Subject"] = msg.subject
    mime["Date"] = format_datetime(datetime.fromisoformat(msg.created_at))
    mime["Message-ID"] = msg.message_id
    mime["Content-Language"] = msg.lang
    mime["X-Royalty-Radar-Issue"] = msg.issue_id
    mime.set_content(msg.body, charset="utf-8")
    return mime


class Outbox:
    """Thread-safe, persisted to a folder; one daemon worker delivers what is queued.

    latency: seconds spent queued, then sending (a demo shows the queue move; tests pass (0, 0))."""

    def __init__(self, directory: Path, latency: tuple[float, float] = (0.6, 0.8)) -> None:
        self.dir = Path(directory)
        self.latency = latency
        self._lock = threading.Lock()
        self._queue: queue.Queue[str] = queue.Queue()
        self._worker: threading.Thread | None = None
        self._messages: dict[str, OutboxMessage] = self._load()
        # Whatever was still on its way when the API stopped goes out again.
        pending = [m for m in self._messages.values() if m.status in PENDING]
        for m in pending:
            m.status = "queued"
            self._queue.put(m.id)
        if pending:
            self._start()

    # ---------- storage ----------

    @property
    def _index(self) -> Path:
        return self.dir / "index.json"

    def _load(self) -> dict[str, OutboxMessage]:
        try:
            rows = json.loads(self._index.read_text(encoding="utf-8"))
        except FileNotFoundError:
            return {}
        except (OSError, ValueError):
            return {}  # a damaged index must not take the API down; the next save rewrites it
        names = {f.name for f in fields(OutboxMessage)}
        out = {}
        for row in rows if isinstance(rows, list) else []:
            try:
                m = OutboxMessage(**{k: v for k, v in row.items() if k in names})
            except TypeError:
                continue
            out[m.id] = m
        return out

    def _save(self) -> None:
        """Call with the lock held. Atomic: a crash mid-write leaves the previous index."""
        self.dir.mkdir(parents=True, exist_ok=True)
        tmp = self._index.with_suffix(".json.tmp")
        tmp.write_text(json.dumps([m.to_json() for m in self._messages.values()], ensure_ascii=False, indent=1),
                       encoding="utf-8")
        os.replace(tmp, self._index)

    def _eml_path(self, message_id: str) -> Path:
        return self.dir / f"{message_id}.eml"

    # ---------- the worker ----------

    def _start(self) -> None:
        if self._worker is None or not self._worker.is_alive():
            self._worker = threading.Thread(target=self._run, name="rr-outbox", daemon=True)
            self._worker.start()

    def _set(self, message_id: str, **changes) -> OutboxMessage | None:
        with self._lock:
            m = self._messages.get(message_id)
            if m is None:  # cleared while queued
                return None
            for k, v in changes.items():
                setattr(m, k, v)
            self._save()
            return m

    def _run(self) -> None:
        while True:
            message_id = self._queue.get()
            try:
                time.sleep(self.latency[0])
                m = self._set(message_id, status="sending")
                if m is None:
                    continue
                time.sleep(self.latency[1])
                self._deliver(m)
                if self._set(message_id, status="delivered", delivered_at=_now(), error=None) is None:
                    self._eml_path(message_id).unlink(missing_ok=True)  # cleared while it was sending
            except Exception as e:  # noqa: BLE001: one bad message must not stop the queue
                self._set(message_id, status="failed", error=f"{e.__class__.__name__}: {e}")
            finally:
                self._queue.task_done()

    def _deliver(self, m: OutboxMessage) -> None:
        """The demo transport: the message is written out, never handed to a mail server."""
        data = bytes(build_mime(m))
        path = self._eml_path(m.id)
        tmp = path.with_suffix(".eml.tmp")
        self.dir.mkdir(parents=True, exist_ok=True)
        tmp.write_bytes(data)
        os.replace(tmp, path)

    # ---------- public ----------

    def send(self, *, issue_id: str, song_id: str, title: str, territory: str, society: str, to: str,
             from_name: str, from_addr: str, subject: str, body: str, lang: str,
             via: Via = "outbox") -> OutboxMessage:
        to, subject, body = to.strip(), subject.strip(), body.strip()
        if not valid_address(to):
            raise OutboxError(f"“{to}” is not an email address.")
        if not subject or len(subject) > MAX_SUBJECT:
            raise OutboxError(f"The subject must be 1 to {MAX_SUBJECT} characters.")
        if not body or len(body) > MAX_BODY:
            raise OutboxError(f"The body must be 1 to {MAX_BODY:,} characters.")
        domain = from_addr.rpartition("@")[2] or "royaltyradar.example"
        manual = via == "email_app"
        m = OutboxMessage(
            id=uuid.uuid4().hex[:12], message_id=make_msgid(domain=domain), issue_id=issue_id, song_id=song_id,
            title=title, territory=territory, society=society, to=to, from_name=from_name, from_addr=from_addr,
            subject=subject, body=body, lang=lang, via=via, status="delivered" if manual else "queued",
            created_at=_now(), delivered_at=_now() if manual else None,
        )
        with self._lock:
            self._messages[m.id] = m
            self._save()
        if not manual:
            self._queue.put(m.id)
            self._start()
        return m

    def list(self, issue_id: str | None = None) -> list[OutboxMessage]:
        """Newest first."""
        with self._lock:
            out = [m for m in self._messages.values() if issue_id is None or m.issue_id == issue_id]
        return sorted(out, key=lambda m: m.created_at, reverse=True)

    def get(self, message_id: str) -> OutboxMessage | None:
        with self._lock:
            return self._messages.get(message_id)

    def eml(self, message_id: str) -> bytes | None:
        """The delivered file; for a message still queued, the email as it will go out. None for
        requests sent from the user's email app: the app never saw the final text."""
        m = self.get(message_id)
        if m is None or m.via != "outbox":
            return None
        path = self._eml_path(m.id)
        return path.read_bytes() if path.exists() else bytes(build_mime(m))

    def remove(self, message_id: str) -> bool:
        """Only an "email_app" entry can go (it is just a note); an email sent from here can't be unsent."""
        with self._lock:
            m = self._messages.get(message_id)
            if m is None:
                raise KeyError(message_id)
            if m.via != "email_app":
                return False
            del self._messages[message_id]
            self._save()
            return True

    def clear(self) -> None:
        """Resets the demo: every message and every .eml."""
        with self._lock:
            self._messages.clear()
            if self.dir.exists():
                shutil.rmtree(self.dir)
            self._save()

    def drain(self, timeout: float = 5.0) -> None:
        """Waits until the queue is empty (tests)."""
        end = time.monotonic() + timeout
        while self._queue.unfinished_tasks and time.monotonic() < end:
            time.sleep(0.01)
