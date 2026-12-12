import pandas as pd
import pytest

from royaltyradar.diagnose import diagnose_frames, pair_writers
from royaltyradar.loader import clean
from royaltyradar.schema import ErrorType

CATALOG = [
    ("S1", "Piesa X", "Ana", "RO-AAA-26-00001", "T-111.111.111-1", "Ana Pop", "111", "60"),
    ("S1", "Piesa X", "Ana", "RO-AAA-26-00001", "T-111.111.111-1", "Ion Ionescu", "222", "40"),
]
GOOD = [("DE", "GEMA", "Piesa X", "T-111.111.111-1", "Ana Pop", "111", "60"),
        ("DE", "GEMA", "Piesa X", "T-111.111.111-1", "Ion Ionescu", "222", "40")]
STREAMS = [("DE", "Spotify", "Piesa X (Radio Edit)", "RO-AAA-26-00001", "100000", "Q3")]


def run(registrations, usage=STREAMS):
    frames = clean({
        "catalog": pd.DataFrame(CATALOG, columns=["song_id", "title", "artists", "isrc", "iswc", "writer_name",
                                                  "writer_ipi", "share_pct"]),
        "registrations": pd.DataFrame(registrations, columns=["territory", "society", "title", "iswc",
                                                              "writer_name", "writer_ipi", "share_pct"]),
        "dsp_usage": pd.DataFrame(usage, columns=["territory", "dsp", "reported_title", "isrc", "streams",
                                                  "period"]),
    })
    issues, _ = diagnose_frames(frames)
    return issues


def only(issues):
    assert len(issues) == 1, [(i.error_type, i.note) for i in issues]
    return issues[0]


def test_clean_song_has_no_issues():
    assert run(GOOD) == []


def test_unregistered():
    issue = only(run([]))
    assert issue.error_type == ErrorType.UNREGISTERED and issue.territory == "DE"
    assert issue.missing_share_pct == 100 and issue.streams == 100000
    assert issue.society == "GEMA" and "not registered with GEMA" in issue.note


def test_split_not_100():
    regs = [GOOD[0], GOOD[1][:-1] + ("30",)]
    issue = only(run(regs))
    assert issue.error_type == ErrorType.SPLIT_NOT_100 and issue.missing_share_pct == 10
    assert issue.evidence["registered_total"] == 90


def test_split_mismatch():
    regs = [GOOD[0][:-1] + ("40",), GOOD[1][:-1] + ("60",)]
    issue = only(run(regs))
    assert issue.error_type == ErrorType.SPLIT_MISMATCH
    assert issue.missing_share_pct == 20  # Ana gets 40 instead of 60
    assert "Ana Pop has 40% instead of 60%" in issue.note


@pytest.mark.parametrize(
    "writer, expected, missing",
    [(("DE", "GEMA", "Piesa X", "T-111.111.111-1", "Ion Ionescu", "229", "40"), "IPI 229", 40),  # wrong IPI: all of it
     (("DE", "GEMA", "Piesa X", "T-111.111.111-1", "Ion Ionscu", "222", "40"), '"Ion Ionscu"', 4),  # spelling: 10%
     (("DE", "GEMA", "Piesa X", "T-111.111.111-1", "Ion IONESCU", "", "40"),  # no IPI: half
      'Ion Ionescu appears as "Ion IONESCU", without an IPI (correct: 222)', 20)],
)
def test_wrong_writer(writer, expected, missing):
    issue = only(run([GOOD[0], writer]))
    assert issue.error_type == ErrorType.WRONG_WRITER and issue.missing_share_pct == missing
    assert expected in issue.note


def test_missing_iswc_is_linked_by_title():
    regs = [r[:3] + ("",) + r[4:] for r in GOOD]
    issue = only(run(regs))
    assert issue.error_type == ErrorType.MISSING_ISWC and issue.missing_share_pct == 50


def test_title_mismatch():
    regs = [r[:2] + ("PIESA X",) + r[3:] for r in GOOD]
    issue = only(run(regs))
    assert issue.error_type == ErrorType.TITLE_MISMATCH
    assert issue.evidence == {"catalog_title": "Piesa X", "registered_title": "PIESA X"}


def test_registered_without_streams_is_still_checked():
    regs = [r[:2] + ("PIESA X",) + r[3:] for r in GOOD]
    issue = only(run(regs, usage=[]))
    assert issue.error_type == ErrorType.TITLE_MISMATCH and issue.streams == 0


def test_pair_writers_by_ipi_then_name():
    cat = [{"writer_name": "Ana Pop", "ipi_n": "111", "share": 60.0},
           {"writer_name": "Ion Ionescu", "ipi_n": "222", "share": 40.0}]
    reg = [{"writer_name": "Ion Ionescu", "ipi_n": "999", "share": 40.0},
           {"writer_name": "A. Pop", "ipi_n": "111", "share": 60.0},
           {"writer_name": "Cineva", "ipi_n": "555", "share": 0.0}]
    hows = [(c and c["writer_name"], r and r["writer_name"], how) for c, r, how in pair_writers(cat, reg)]
    assert hows == [("Ana Pop", "A. Pop", "ipi"), ("Ion Ionescu", "Ion Ionescu", "name"), (None, "Cineva", "extra")]
