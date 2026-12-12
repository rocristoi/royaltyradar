"""Step 6 · "Rezolvă": the LLM writes the correction or registration request for one issue,
ready to send to the society in that territory."""

from .diagnose import Issue


def draft_correction(issue: Issue, song: dict, registration: dict | None) -> str:
    """Build the prompt from the issue + catalog truth + what the society has, call llm.complete."""
    raise NotImplementedError
