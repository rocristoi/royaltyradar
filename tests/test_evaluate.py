from pathlib import Path

import pandas as pd

from royaltyradar.cli import main
from royaltyradar.diagnose import Issue
from royaltyradar.evaluate import score
from royaltyradar.loader import load_answer_key, load_dir
from royaltyradar.pipeline import analyze
from royaltyradar.schema import ErrorType

DATA = Path(__file__).resolve().parent.parent / "data"


def test_score_counts_hits_misses_and_extras():
    key = pd.DataFrame({"song_id": ["S1", "S2"], "territory": ["DE", "TR"],
                        "error_type": ["unregistered", "missing_iswc"], "note": ["", ""]})
    issues = [Issue("S1", "DE", ErrorType.UNREGISTERED, ""), Issue("S3", "RO", ErrorType.TITLE_MISMATCH, "")]
    s = score(issues, key)
    assert (s.found, s.planted, s.text) == (1, 2, "1 of 2 planted errors found · 1 false alarm")
    assert not s.perfect
    assert s.missed == [("S2", "TR", "missing_iswc")] and s.extra == [("S3", "RO", "title_mismatch")]
    assert s.by_type == {"missing_iswc": (0, 1), "unregistered": (1, 1)}


def test_demo_data_end_to_end_offline():
    # Offline and with an empty LLM cache (conftest): codes + fuzzy titles alone must find the planted errors.
    s = score(analyze(load_dir(DATA)).issues, load_answer_key(DATA))
    assert s.found / s.planted >= 0.9, s.missed
    assert not s.extra, s.extra  # and nothing flagged that was not planted


def test_cli_prints_checkpoint(capsys):
    main([str(DATA), "--score", "--top", "3"])  # exits 1 on a miss or a false alarm
    out = capsys.readouterr().out
    assert "blocked" in out and "planted errors found" in out and "Top 3" in out
