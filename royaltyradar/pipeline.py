"""Steps 2-4 chained: the data the dashboard and the CLI show.

While a step is still a stub (NotImplementedError), the pipeline does not crash:
it reports which step is pending, and the UI shows that instead of numbers.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import pandas as pd

from .diagnose import Issue, diagnose_frames
from .estimate import apply_estimates, headline, totals_by_territory
from .matching import Matches


@dataclass
class Analysis:
    issues: list[Issue] = field(default_factory=list)
    by_territory: pd.DataFrame | None = None
    matches: Matches | None = None
    pending: str | None = None  # name of the first step that is not implemented yet

    @property
    def total_eur(self) -> float:
        """Capped per song × territory (see estimate.py), so it is never double-counted."""
        if self.by_territory is None:
            return sum(i.blocked_eur for i in self.issues)
        return round(float(self.by_territory["blocked_eur"].sum()), 2)

    @property
    def headline(self) -> str:
        return headline(self.by_territory) if self.by_territory is not None else ""


def analyze(frames: dict[str, pd.DataFrame]) -> Analysis:
    try:
        issues, matches = diagnose_frames(frames)
    except NotImplementedError:
        return Analysis(pending="diagnose")

    apply_estimates(issues)
    issues.sort(key=lambda i: i.blocked_eur, reverse=True)

    try:
        by_territory = totals_by_territory(issues)
    except NotImplementedError:
        return Analysis(issues=issues, matches=matches, pending="totals_by_territory")
    return Analysis(issues=issues, by_territory=by_territory, matches=matches)
