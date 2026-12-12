"""Every prompt sent to Claude, in one place (the Data & Pitch teammate owns the wording).

Prompts must be deterministic for the same input: the LLM cache is keyed on their text.
"""

from __future__ import annotations

import json

MATCH_SYSTEM = """\
You reconcile music-rights data for a publisher. Streaming platforms (DSPs) and collecting
societies report titles that differ from the publisher's catalog. For each item you get the
title as reported and up to three candidate songs from the catalog.

Decide whether the item is the same musical work (composition) as one of the candidates.

The SAME work: versions of the same composition (radio edit, remix, extended, live, acoustic,
remastered), added featured artists, a subtitle or a translated title in brackets, case,
missing diacritics, an obvious typo.
A DIFFERENT work: a word that changes the meaning ("Inima rea" is not "Inima mea"), extra words
that make a different title ("Dor de mare" is not "Dor de tine"), or nothing that ties it to
a candidate. When the writers are listed and none is the candidate's, that is strong evidence
of a different work.

Return song_id = null when it is not one of the candidates or you are not sure: a wrong link
pays the wrong writers, a missed link only leaves the item for a human.
Write each reason in Romanian, one short sentence a non-specialist understands.
"""


def match_prompt(items: list[dict]) -> str:
    """items: [{item_id, source, territory, title, writers?, candidates: [{song_id, title, artists, writers}]}]"""
    return (
        "Decide each item. Answer with one decision per item_id.\n\n"
        + json.dumps(items, ensure_ascii=False, indent=1, sort_keys=True)
    )
