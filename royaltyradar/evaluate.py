"""Step 7 · End-to-end test: compare found issues with answer_key.csv ("38 of 40 · 2 false alarms").
Recall alone hides a detector that flags everything: the false alarms are part of the score."""

from __future__ import annotations

from dataclasses import dataclass, field

import pandas as pd

from .diagnose import Issue

Key = tuple[str, str, str]  # (song_id, territory, error_type)


@dataclass
class Score:
    found: int
    planted: int
    missed: list[Key] = field(default_factory=list)  # planted, not found
    extra: list[Key] = field(default_factory=list)  # found, not planted
    by_type: dict[str, tuple[int, int]] = field(default_factory=dict)  # error_type -> (found, planted)

    @property
    def text(self) -> str:
        alarms = len(self.extra)
        return (f"{self.found} of {self.planted} planted errors found · "
                f"{alarms} false alarm{'' if alarms == 1 else 's'}")

    @property
    def perfect(self) -> bool:
        return self.found == self.planted and not self.extra


def score(issues: list[Issue], answer_key: pd.DataFrame) -> Score:
    """Match on (song_id, territory, error_type)."""
    found = {(i.song_id, i.territory, str(getattr(i.error_type, "value", i.error_type))) for i in issues}
    planted = set(zip(answer_key["song_id"], answer_key["territory"], answer_key["error_type"]))
    hits = found & planted
    by_type = {}
    for kind in sorted({k[2] for k in planted}):
        of_kind = {k for k in planted if k[2] == kind}
        by_type[kind] = (len(of_kind & hits), len(of_kind))
    return Score(found=len(hits), planted=len(planted), missed=sorted(planted - found),
                 extra=sorted(found - planted), by_type=by_type)
