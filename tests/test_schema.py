from pathlib import Path

import pandas as pd
import pytest

from royaltyradar.estimate import blocked_eur
from royaltyradar.loader import SchemaError, load_dir, read_csv
from royaltyradar.schema import ANSWER_KEY_COLUMNS, ErrorType, Severity

DATA = Path(__file__).resolve().parent.parent / "data"


def test_data_files_match_schema():
    frames = load_dir(DATA)
    assert set(frames) == {"catalog", "registrations", "dsp_usage"}


def test_answer_key_matches_schema():
    assert list(pd.read_csv(DATA / "answer_key.csv").columns) == ANSWER_KEY_COLUMNS


def test_missing_column_is_reported(tmp_path):
    bad = tmp_path / "catalog.csv"
    bad.write_text("song_id,title\n")
    with pytest.raises(SchemaError, match="isrc"):
        read_csv(bad, ["song_id", "title", "isrc"], "catalog.csv")


def test_error_types_with_severity():
    assert len(ErrorType) == 9  # the six planted types + iswc_mismatch, duplicate, possibly_registered
    assert ErrorType.UNREGISTERED.severity is Severity.RED
    assert ErrorType.POSSIBLY_REGISTERED.severity is Severity.RED
    assert ErrorType.MISSING_ISWC.severity is Severity.YELLOW


def test_blocked_eur_formula():
    assert blocked_eur(1_000_000, 50, rate=0.003) == pytest.approx(1500)
