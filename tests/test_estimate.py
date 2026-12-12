import pandas as pd
import pytest

from royaltyradar.config import _parse_rates
from royaltyradar.diagnose import Issue
from royaltyradar.estimate import (apply_estimates, capped_by_song_territory, combined_missing, headline, rate_for,
                                   totals_by_song, totals_by_territory)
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
    # 40% lost by a writer; of the other 60%, the society fails to link 1 - 0.75 × 0.5 = 62.5%
    assert capped.at["S1", "missing_share_pct"] == pytest.approx(40 + 60 * 0.625)
    assert capped.at["S2", "missing_share_pct"] == 100
    totals = totals_by_territory(issues)
    assert totals["territory"].tolist() == ["DE", "TR"]  # sorted by €: DE 310, TR 150
    assert totals.set_index("territory").at["DE", "issues"] == 3


def test_a_missing_writer_is_counted_once():
    """Ion (40%) missing: a split issue and a writer issue about the same money."""
    split = issue("S1", "DE", ErrorType.SPLIT_NOT_100, 1000, 40)
    split.lost_by_writer = {"111": 0.0, "222": 40.0}
    writer = issue("S1", "DE", ErrorType.WRONG_WRITER, 1000, 40)
    writer.lost_by_writer = {"222": 40.0}
    assert combined_missing([split, writer]) == 40
    assert totals_by_song([split, writer]) == {"S1": pytest.approx(1000 * rate_for("DE") * 0.4)}


def test_over_100_blocks_everything():
    over = issue("S1", "DE", ErrorType.SPLIT_NOT_100, 1000, 100)
    over.lost_by_writer = {"*": 100.0}
    title = issue("S1", "DE", ErrorType.TITLE_MISMATCH, 1000, 25)
    assert combined_missing([over, title]) == 100


def test_no_issues_gives_empty_totals():
    assert totals_by_territory([]).empty
    assert headline(totals_by_territory([])) == "No blocked money found."


@pytest.mark.parametrize(
    "rows, expected",
    [([("DE", 10_400), ("TR", 6_000), ("RO", 1_000)], "€17,400 blocked, most of it in Germany and Turkey."),
     ([("DE", 9_000), ("RO", 1_000)], "€10,000 blocked, most of it in Germany."),
     ([("TR", 500)], "€500 blocked, in Turkey.")],
)
def test_headline(rows, expected):
    assert headline(pd.DataFrame(rows, columns=["territory", "blocked_eur"])) == expected
