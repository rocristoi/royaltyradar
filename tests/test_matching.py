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
