"""Steps 2-4 chained: the data the dashboard and the CLI show.

While a step is still a stub (NotImplementedError), the pipeline does not crash:
it reports which step is pending, and the UI shows that instead of numbers.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import pandas as pd

from .diagnose import Issue, diagnose_frames
from .estimate import blocked_eur, totals_by_territory
from .matching import Matches


@dataclass
class Analysis:
    issues: list[Issue] = field(default_factory=list)
    by_territory: pd.DataFrame | None = None
    matches: Matches | None = None
    pending: str | None = None  # name of the first step that is not implemented yet

    @property
    def total_eur(self) -> float:
        return sum(i.blocked_eur for i in self.issues)


def analyze(frames: dict[str, pd.DataFrame]) -> Analysis:
    try:
        issues, matches = diagnose_frames(frames)
    except NotImplementedError:
        return Analysis(pending="diagnose")

    for issue in issues:
        if not issue.blocked_eur:
            issue.blocked_eur = blocked_eur(issue.streams, issue.missing_share_pct)
    issues.sort(key=lambda i: i.blocked_eur, reverse=True)

    try:
        by_territory = totals_by_territory(issues)
    except NotImplementedError:
        return Analysis(issues=issues, matches=matches, pending="totals_by_territory")
    return Analysis(issues=issues, by_territory=by_territory, matches=matches)
