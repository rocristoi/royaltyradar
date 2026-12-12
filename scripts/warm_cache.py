"""Fill the LLM cache for the demo dataset, so the stage demo runs offline (RR_OFFLINE=1).

    python scripts/warm_cache.py              # Claude's match decisions + an English letter per issue
    python scripts/warm_cache.py --society 5  # + the society-language letter for the top 5 issues
"""

from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from royaltyradar.api import dataset, resolve_context
from royaltyradar.api import ResolveRequest
from royaltyradar.resolve import SOCIETY_LANGUAGE, draft_correction

ROOT = Path(__file__).resolve().parent.parent


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--society", type=int, default=5, help="top N issues also in the society's language")
    args = parser.parse_args()

    analysis = dataset.analysis  # runs matching: caches Claude's decisions
    jobs = [(i, "en") for i in analysis.issues]
    jobs += [(i, SOCIETY_LANGUAGE.get(i.territory, "en")) for i in analysis.issues[: args.society]
             if SOCIETY_LANGUAGE.get(i.territory) not in ("en", None)]

    def warm(job):
        issue, lang = job
        req = ResolveRequest(song_id=issue.song_id, territory=issue.territory, error_type=issue.error_type, lang=lang)
        issue, song, registration = resolve_context(req)
        return draft_correction(issue, song, registration, lang).source

    with ThreadPoolExecutor(4) as pool:
        sources = list(pool.map(warm, jobs))
    print(f"{len(jobs)} letters: {sources.count('claude')} by Claude, {sources.count('template')} from the template")


if __name__ == "__main__":
    main()
