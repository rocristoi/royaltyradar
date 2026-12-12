from pathlib import Path

import pandas as pd

from royaltyradar.loader import clean, load_answer_key, load_dir, validate
from royaltyradar.normalize import normalize_ipi, normalize_isrc, normalize_iswc, parse_share, parse_streams

DATA = Path(__file__).resolve().parent.parent / "data"


def test_codes_normalise_to_one_spelling():
    assert normalize_isrc(" ro-rr1-26-00001 ") == normalize_isrc("RORR12600001") == "RORR12600001"
    assert normalize_iswc("T-413.164.752-1") == normalize_iswc("T4131647521") == "T4131647521"
    assert normalize_ipi("03746317213") == normalize_ipi("3746317213 ") == "3746317213"
    assert normalize_isrc("") == ""


def test_numbers_accept_local_formats():
    assert parse_share("33,33") == parse_share("33.33%") == 33.33
    assert parse_share("n/a") is None
    assert parse_streams("12 345") == parse_streams("12,345") == 12345
    assert parse_streams("") is None


def test_clean_adds_typed_and_normalised_columns():
    frames = clean(load_dir(DATA))
    catalog, usage = frames["catalog"], frames["dsp_usage"]
    assert {"isrc_n", "iswc_n", "ipi_n", "share"} <= set(catalog.columns)
    assert all(isinstance(x, float) for x in catalog["share"])
    assert usage["streams_n"].notna().all()
    # The original text stays untouched for display.
    assert catalog["isrc"].iloc[0] == pd.read_csv(DATA / "catalog.csv", dtype=str)["isrc"].iloc[0]


def test_demo_data_is_valid_and_has_a_key():
    frames = clean(load_dir(DATA))
    assert validate(frames) == []
    key = load_answer_key(DATA)
    assert key is not None and len(key) >= 30


def test_validate_reports_file_problems():
    frames = clean(
        {
            "catalog": pd.DataFrame(
                {"song_id": ["S1", "S1"], "title": ["X", "X"], "artists": ["A", "A"], "isrc": ["", ""],
                 "iswc": ["", ""], "writer_name": ["Ana", "Ana"], "writer_ipi": ["1", "1"],
                 "share_pct": ["50", "abc"]}
            ),
            "dsp_usage": pd.DataFrame(
                {"territory": ["xx"], "dsp": ["Spotify"], "reported_title": ["X"], "isrc": [""],
                 "streams": ["lots"], "period": ["Q3"]}
            ),
        }
    )
    text = " | ".join(validate(frames))
    assert "XX" in text and "share_pct" in text and "streams" in text and "listed twice" in text
    assert frames["catalog"]["share"].tolist() == [50.0, None]  # None, not NaN: NaN is not valid JSON
    assert "do not add up to 100% for S1" in text
