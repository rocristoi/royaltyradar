"""Thin wrapper around the Claude API, used by matching tier 3 and by the correction requests.

Credentials: `ant auth login`, or set ANTHROPIC_API_KEY in .env.

Every answer is cached on disk (RR_LLM_CACHE_DIR, default data/llm_cache/, committed), keyed by model,
system prompt and prompt, so a demo replays the same text without the network.
RR_OFFLINE=1 serves the cache only and never calls the API.
"""

from __future__ import annotations

import hashlib
import json
import os
from collections.abc import Iterator
from functools import cache
from pathlib import Path
from typing import TypeVar

import anthropic
from pydantic import BaseModel

from .config import settings

ROOT = Path(__file__).resolve().parent.parent
CACHE_DIR = Path(os.getenv("RR_LLM_CACHE_DIR", ROOT / "data" / "llm_cache"))
# Server-side fallback: if a request is declined, the API retries it on another model in the same call.
FALLBACK = {"betas": ["server-side-fallback-2026-07-01"], "fallbacks": "default"}

T = TypeVar("T", bound=BaseModel)


class LLMUnavailable(RuntimeError):
    """Offline with nothing cached, or the API could not be reached."""


@cache
def client() -> anthropic.Anthropic:
    return anthropic.Anthropic()


def offline() -> bool:
    return os.getenv("RR_OFFLINE", "").lower() in ("1", "true", "yes")


# ---------- cache ----------


def cache_key(*parts: str) -> str:
    return hashlib.sha256(json.dumps([settings.model, *parts], ensure_ascii=False).encode()).hexdigest()


def cache_get(key: str) -> dict | None:
    path = CACHE_DIR / f"{key}.json"
    return json.loads(path.read_text("utf-8")) if path.exists() else None


def cache_put(key: str, value: dict) -> None:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    (CACHE_DIR / f"{key}.json").write_text(json.dumps(value, ensure_ascii=False, indent=1), "utf-8")


def _check(response) -> None:
    if response.stop_reason == "refusal":
        raise RuntimeError("Modelul a refuzat cererea.")


UNAVAILABLE = (anthropic.APIConnectionError, anthropic.AuthenticationError, anthropic.PermissionDeniedError)


def _call(fn):
    try:
        return fn()
    except UNAVAILABLE as e:
        raise LLMUnavailable(f"Claude nu e disponibil: {e.__class__.__name__}") from e


# ---------- calls ----------


def complete(system: str, prompt: str, max_tokens: int = 16000) -> str:
    """One request, text back."""
    key = cache_key("text", system, prompt)
    if (hit := cache_get(key)) is not None:
        return hit["text"]
    if offline():
        raise LLMUnavailable("RR_OFFLINE=1 and the answer is not in the cache.")
    response = _call(lambda: client().beta.messages.create(
        model=settings.model,
        max_tokens=max_tokens,
        system=system,
        messages=[{"role": "user", "content": prompt}],
        **FALLBACK,
    ))
    _check(response)
    text = "".join(block.text for block in response.content if block.type == "text")
    cache_put(key, {"text": text})
    return text


def complete_json(system: str, prompt: str, schema: type[T], max_tokens: int = 16000) -> T:
    """One request, validated against a Pydantic schema (structured outputs)."""
    key = cache_key("json", schema.__name__, system, prompt)
    if (hit := cache_get(key)) is not None:
        return schema.model_validate(hit)
    if offline():
        raise LLMUnavailable("RR_OFFLINE=1 and the answer is not in the cache.")
    response = _call(lambda: client().beta.messages.parse(
        model=settings.model,
        max_tokens=max_tokens,
        system=system,
        messages=[{"role": "user", "content": prompt}],
        output_format=schema,
        **FALLBACK,
    ))
    _check(response)
    parsed = response.parsed_output
    if parsed is None:
        raise RuntimeError("The answer does not match the schema.")
    cache_put(key, parsed.model_dump(mode="json"))
    return parsed


def stream_text(system: str, prompt: str, max_tokens: int = 16000) -> Iterator[str]:
    """Text as it is written. A cached answer is replayed in small chunks, so the UI looks the same."""
    key = cache_key("text", system, prompt)
    if (hit := cache_get(key)) is not None:
        text = hit["text"]
        for i in range(0, len(text), 24):
            yield text[i : i + 24]
        return
    if offline():
        raise LLMUnavailable("RR_OFFLINE=1 and the answer is not in the cache.")

    parts: list[str] = []
    try:
        with client().beta.messages.stream(
            model=settings.model,
            max_tokens=max_tokens,
            system=system,
            messages=[{"role": "user", "content": prompt}],
            **FALLBACK,
        ) as stream:
            for text in stream.text_stream:
                parts.append(text)
                yield text
            final = stream.get_final_message()
    except UNAVAILABLE as e:
        raise LLMUnavailable(f"Claude nu e disponibil: {e.__class__.__name__}") from e
    _check(final)
    cache_put(key, {"text": "".join(parts)})
