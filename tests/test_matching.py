import pytest

from royaltyradar.normalize import normalize_name, normalize_title, strip_diacritics, version_tag


@pytest.mark.parametrize(
    "title",
    ["Piesa X (Radio Edit)", "PIESA X feat. Y", "Piesa X - Remix 2024", "Piesa X [Remastered]",
     "piesa x (feat. Y)", "Piesa X (Live at Arenele Romane)", "Piesa X – Extended Mix", "Piesa X - 2024"],
)
def test_versions_of_a_song_share_one_title(title):
    assert normalize_title(title) == "piesa x"


def test_diacritics_and_case_are_ignored():
    assert normalize_title("Nopțile Albe") == normalize_title("NOPTILE ALBE") == normalize_title("Nopţile albe")
    assert strip_diacritics("Işık Ğ") == "Isik G"


def test_title_words_that_are_not_versions_stay():
    assert normalize_title("Noi doi (cu tine)") == "noi doi cu tine"
    assert normalize_title("Sub pod - Partea 2") == "sub pod partea 2"
    assert normalize_title("Stay with me") == "stay with me"


def test_version_tag_is_kept_for_display():
    assert version_tag("Piesa X - Remix 2024") == "Remix 2024"
    assert version_tag("Piesa X (Radio Edit)") == "Radio Edit"
    assert version_tag("Piesa X") is None


def test_writer_names_ignore_order_and_diacritics():
    assert normalize_name("Pop Ana") == normalize_name("ana pop")
    assert normalize_name("Ștefan Popescu") == normalize_name("Stefan Popescu")
    assert normalize_name("Ștefan Popscu") != normalize_name("Stefan Popescu")


# ---------- tiers ----------

from pathlib import Path  # noqa: E402

import pandas as pd  # noqa: E402

from royaltyradar.loader import clean, load_dir  # noqa: E402
from royaltyradar.matching import group_registrations, group_usage, match_all, match_by_codes, song_index  # noqa: E402

DATA = Path(__file__).resolve().parent.parent / "data"

CATALOG = pd.DataFrame(
    {
        "song_id": ["S1", "S1", "S2"],
        "title": ["Piesa X", "Piesa X", "Dor de tine"],
        "artists": ["Ana", "Ana", "Ion"],
        "isrc": ["RO-AAA-26-00001", "RO-AAA-26-00001", "RO-AAA-26-00002"],
        "iswc": ["T-111.111.111-1", "T-111.111.111-1", "T-222.222.222-2"],
        "writer_name": ["Ana Pop", "Ion Ionescu", "Ion Ionescu"],
        "writer_ipi": ["111", "222", "222"],
        "share_pct": ["60", "40", "100"],
    }
)


def frames(registrations: list[dict], usage: list[dict]) -> dict[str, pd.DataFrame]:
    regs = pd.DataFrame(registrations, columns=["territory", "society", "title", "iswc", "writer_name",
                                                "writer_ipi", "share_pct"])
    use = pd.DataFrame(usage, columns=["territory", "dsp", "reported_title", "isrc", "streams", "period"])
    return clean({"catalog": CATALOG, "registrations": regs.fillna(""), "dsp_usage": use.fillna("")})


def test_registrations_group_into_works_and_usage_sums_streams():
    f = frames(
        [{"territory": "DE", "society": "GEMA", "title": "Piesa X", "iswc": "T-111.111.111-1",
          "writer_name": "Ana Pop", "writer_ipi": "111", "share_pct": "60"},
         {"territory": "DE", "society": "GEMA", "title": "Piesa X", "iswc": "T1111111111",
          "writer_name": "Ion Ionescu", "writer_ipi": "222", "share_pct": "40"}],
        [{"territory": "DE", "dsp": "Spotify", "reported_title": "Piesa X", "isrc": "RO-AAA-26-00001",
          "streams": "1000", "period": "Q3"},
         {"territory": "DE", "dsp": "Deezer", "reported_title": "Piesa X", "isrc": "ROAAA2600001",
          "streams": "500", "period": "Q3"}],
    )
    works = group_registrations(f["registrations"])
    assert len(works) == 1 and len(works.iloc[0]["writers"]) == 2  # two ISWC spellings, one work
    lines = group_usage(f["dsp_usage"])
    assert len(lines) == 1 and lines.iloc[0]["streams"] == 1500
    assert lines.iloc[0]["dsps"] == ["Deezer", "Spotify"]


def test_tier1_codes():
    f = frames([], [{"territory": "DE", "dsp": "Spotify", "reported_title": "PIESA X (Radio Edit)",
                     "isrc": "roaaa2600001", "streams": "10", "period": "Q3"},
                    {"territory": "DE", "dsp": "Spotify", "reported_title": "Piesa X", "isrc": "",
                     "streams": "10", "period": "Q3"}])
    songs = song_index(f["catalog"])
    matched, rest = match_by_codes(songs, group_usage(f["dsp_usage"]), "isrc")
    assert matched["song_id"].tolist() == ["S1"] and matched.iloc[0]["match_method"] == "isrc"
    assert len(rest) == 1


def test_demo_data_codes_link_most_lines():
    m = match_all(load_dir(DATA))
    assert m.stats["usage"]["isrc"] > 0.8 * len(m.usage)
    assert m.stats["registrations"]["iswc"] > 0.8 * len(m.registrations)


from royaltyradar.matching import match_by_title  # noqa: E402


def usage_lines(*titles: str) -> pd.DataFrame:
    rows = [{"territory": "DE", "dsp": "Spotify", "reported_title": t, "isrc": "", "streams": "10", "period": "Q3"}
            for t in titles]
    return group_usage(frames([], rows)["dsp_usage"])


def test_tier2_links_versions_and_leaves_lookalikes_to_the_ai():
    songs = song_index(frames([], [])["catalog"])
    matched, ambiguous, unmatched = match_by_title(
        songs, usage_lines("Piesa X (Radio Edit)", "PIESA X feat. Y", "Piesa X - Remix 2024", "Dor de tin",
                           "Dor de mine", "Dor de mare", "Altceva complet"), high=92, low=75)
    by_title = dict(zip(matched["title"], matched["song_id"]))
    assert by_title == {"Piesa X (Radio Edit)": "S1", "PIESA X feat. Y": "S1", "Piesa X - Remix 2024": "S1",
                        "Dor de tin": "S2"}  # a typo scores 95: still a match
    assert ambiguous["title"].tolist() == ["Dor de mine"]  # 91: a different song? Claude decides
    assert ambiguous.iloc[0]["candidates"][0][0] == "S2"
    assert sorted(unmatched["title"]) == ["Altceva complet", "Dor de mare"]


def test_tier2_writer_ipis_confirm_a_registration():
    regs = [{"territory": "DE", "society": "GEMA", "title": "Piesa X", "iswc": "", "writer_name": "Ana Pop",
             "writer_ipi": "111", "share_pct": "60"},
            {"territory": "DE", "society": "GEMA", "title": "Dor de mine", "iswc": "", "writer_name": "Alt Autor",
             "writer_ipi": "999", "share_pct": "100"}]
    f = frames(regs, [])
    matched, ambiguous, unmatched = match_by_title(song_index(f["catalog"]), group_registrations(f["registrations"]),
                                                   high=92, low=75)
    assert matched["title"].tolist() == ["Piesa X"] and matched.iloc[0]["match_score"] == 100
    # 91 for the title, minus the penalty (none of the registered writers is the song's): 76, Claude decides
    assert ambiguous["title"].tolist() == ["Dor de mine"] and ambiguous.iloc[0]["match_score"] == 75.9


def test_demo_data_every_registration_is_linked():
    m = match_all(load_dir(DATA))
    assert m.registrations["song_id"].notna().all()
    planted = (pd.read_csv(DATA / "answer_key.csv")["error_type"] == "missing_iswc").sum()
    assert m.stats["registrations"]["title"] == planted  # registrations planted without ISWC


from royaltyradar import llm  # noqa: E402
from royaltyradar.matching import MatchDecision, MatchDecisions, match_with_llm  # noqa: E402


def ambiguous_lines():
    songs = song_index(frames([], [])["catalog"])
    _, ambiguous, _ = match_by_title(songs, usage_lines("Dor de mine", "Dor de tine tu"), high=92, low=75)
    return songs, ambiguous


def test_tier3_accepts_only_confident_candidates(monkeypatch):
    songs, ambiguous = ambiguous_lines()
    ids = dict(zip(ambiguous["title"], ambiguous["item_id"]))
    seen = {}

    def fake(system, prompt, schema):
        seen["prompt"] = prompt
        return MatchDecisions(decisions=[
            MatchDecision(item_id=ids["Dor de tine tu"], song_id="S2", confidence="high", reason="Subtitlu."),
            MatchDecision(item_id=ids["Dor de mine"], song_id="S2", confidence="low", reason="Alt sens."),
        ])

    monkeypatch.setattr(llm, "complete_json", fake)
    out = match_with_llm(ambiguous, songs, "DSP stream report").set_index("title")
    assert out.at["Dor de tine tu", "song_id"] == "S2" and out.at["Dor de tine tu", "match_method"] == "llm"
    assert out.at["Dor de mine", "song_id"] is None and out.at["Dor de mine", "match_reason"] == "Claude: Alt sens."
    assert "Dor de tine" in seen["prompt"]  # the candidate is in the prompt


def test_tier3_rejects_songs_that_were_not_candidates(monkeypatch):
    songs, ambiguous = ambiguous_lines()
    monkeypatch.setattr(llm, "complete_json", lambda *a: MatchDecisions(decisions=[
        MatchDecision(item_id=i, song_id="S1", confidence="high", reason="?") for i in ambiguous["item_id"]]))
    out = match_with_llm(ambiguous, songs, "DSP stream report")
    assert out["song_id"].isna().all()


def test_tier3_offline_leaves_items_unmatched():
    songs, ambiguous = ambiguous_lines()
    out = match_with_llm(ambiguous, songs, "DSP stream report")  # conftest: offline, empty cache
    assert out["song_id"].isna().all()
    assert out["match_reason"].str.contains("AI indisponibil").all()


@pytest.mark.parametrize("title", ["Piesa X [Official Audio]", "Piesa X (Official Music Video)", "Piesa X (Lyric Video)",
                                   "Piesa X - Official Video", "Piesa X (Visualizer)"])
def test_platform_tags_are_not_part_of_the_title(title):
    assert normalize_title(title) == "piesa x"
