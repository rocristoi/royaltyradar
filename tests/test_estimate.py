import pandas as pd
import pytest

from royaltyradar.config import _parse_rates
from royaltyradar.diagnose import Issue
from royaltyradar.estimate import apply_estimates, capped_by_song_territory, headline, rate_for, totals_by_territory
from royaltyradar.schema import ErrorType


def issue(song, t, kind, streams, missing):
    return Issue(song_id=song, territory=t, error_type=kind, note="", streams=streams, missing_share_pct=missing)


def test_rates_are_per_territory_with_a_fallback():
    assert _parse_rates("ro:0.001, DE:0.004") == {"RO": 0.001, "DE": 0.004}
    assert rate_for("DE") == 0.004 and rate_for("XX") > 0


def test_each_issue_gets_its_own_euros():
    issues = [issue("S1", "DE", ErrorType.UNREGISTERED, 1_000_000, 100)]
    apply_estimates(issues)
    assert issues[0].blocked_eur == pytest.approx(1_000_000 * rate_for("DE"))


def test_totals_never_count_the_same_money_twice():
    issues = [issue("S1", "DE", ErrorType.TITLE_MISMATCH, 100_000, 25),
              issue("S1", "DE", ErrorType.MISSING_ISWC, 100_000, 50),
              issue("S1", "DE", ErrorType.WRONG_WRITER, 100_000, 40),
              issue("S2", "TR", ErrorType.UNREGISTERED, 100_000, 100)]
    capped = capped_by_song_territory(issues).set_index("song_id")
    assert capped.at["S1", "missing_share_pct"] == 100  # 25 + 50 + 40, capped
    totals = totals_by_territory(issues)
    assert totals["territory"].tolist() == ["DE", "TR"]  # sorted by €
    assert totals.set_index("territory").at["DE", "issues"] == 3
    assert totals["blocked_eur"].sum() == pytest.approx(100_000 * (rate_for("DE") + rate_for("TR")))


def test_no_issues_gives_empty_totals():
    assert totals_by_territory([]).empty
    assert headline(totals_by_territory([])) == "Niciun ban blocat găsit."


@pytest.mark.parametrize(
    "rows, expected",
    [([("DE", 10_400), ("TR", 6_000), ("RO", 1_000)], "17.400 € blocați, cei mai mulți în Germania și Turcia."),
     ([("DE", 9_000), ("RO", 1_000)], "10.000 € blocați, cei mai mulți în Germania."),
     ([("TR", 500)], "500 € blocați, în Turcia.")],
)
def test_headline(rows, expected):
    assert headline(pd.DataFrame(rows, columns=["territory", "blocked_eur"])) == expected
