"""Thin wrapper around the Claude API, used by matching tier 3 and by "Rezolvă".

Credentials: `ant auth login`, or set ANTHROPIC_API_KEY in .env.
"""

from functools import cache

import anthropic

from .config import settings


@cache
def client() -> anthropic.Anthropic:
    return anthropic.Anthropic()


def complete(system: str, prompt: str, max_tokens: int = 16000) -> str:
    """One request, text back. Server-side fallbacks retry on another model if a request is declined."""
    response = client().beta.messages.create(
        model=settings.model,
        max_tokens=max_tokens,
        system=system,
        messages=[{"role": "user", "content": prompt}],
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
    )
    if response.stop_reason == "refusal":
        raise RuntimeError("The model declined this request.")
    return "".join(block.text for block in response.content if block.type == "text")
