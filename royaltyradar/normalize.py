"""Normalisation shared by every step: codes (ISRC, ISWC, IPI), titles and writer names.

The same song shows up spelled differently in each system; these functions map the
spellings onto one comparable form. They never change the data shown on screen.
"""

from __future__ import annotations

import re
import unicodedata

_NON_ALNUM = re.compile(r"[^0-9A-Za-z]")
_NON_DIGIT = re.compile(r"\D")


def normalize_isrc(code: str) -> str:
    """'ro-rr1-26-00001 ' -> 'RORR12600001'."""
    return _NON_ALNUM.sub("", code or "").upper()


def normalize_iswc(code: str) -> str:
    """'T-413.164.752-1' -> 'T4131647521'."""
    return _NON_ALNUM.sub("", code or "").upper()


def normalize_ipi(code: str) -> str:
    """Digits only, leading zeros dropped: '03746317213' -> '3746317213'."""
    return _NON_DIGIT.sub("", code or "").lstrip("0")


def parse_share(value: str) -> float | None:
    """'33,33' or '33.33' or '33.33%' -> 33.33; None when it is not a number."""
    text = (value or "").strip().rstrip("%").replace(",", ".")
    try:
        return float(text)
    except ValueError:
        return None


def parse_streams(value: str) -> int | None:
    """'12 345', '12,345' or '12345' -> 12345; None when it is not a number."""
    text = re.sub(r"[\s,_.]", "", value or "")
    return int(text) if text.isdigit() else None


# ---------- titles and names ----------

# ș/ş and ț/ţ (cedilla vs comma) and Turkish dotless ı do not decompose with NFKD.
_LETTERS = str.maketrans({"ș": "s", "ş": "s", "ț": "t", "ţ": "t", "ı": "i", "İ": "I", "ğ": "g", "Ğ": "G",
                          "Ș": "S", "Ş": "S", "Ț": "T", "Ţ": "T", "ß": "ss", "æ": "ae", "ø": "o"})

_VERSION_WORDS = (
    r"radio edit|edit|extended(?: mix)?|club mix|original mix|mix|remix(?:ed)?|remaster(?:ed)?|live(?: at [^)\]]*)?"
    r"|acoustic|unplugged|instrumental|version|versiune|cover|sped up|slowed|explicit|clean|single|bonus track"
    r"|official(?: music)? (?:audio|video|visualizer)|lyric video|lyrics?|visualizer|audio|video|hq|hd"
)
# "(Radio Edit)", "[Remastered 2019]", "(Remix 2024)", "(Live at Arenele Romane)"
_BRACKETED = re.compile(r"[\(\[]\s*([^\)\]]*)\s*[\)\]]")
# "Piesa X - Remix 2024", "Piesa X – Radio Edit"
_DASH_SUFFIX = re.compile(rf"\s+[-–—]\s+((?:[^-–—]*\b(?:{_VERSION_WORDS})\b[^-–—]*|\d{{4}}))\s*$", re.I)
_FEAT = re.compile(r"\s*[\(\[]?\b(?:feat\.?|ft\.?|featuring)\s+[^\)\]]*[\)\]]?", re.I)
_IS_VERSION = re.compile(rf"\b(?:{_VERSION_WORDS})\b|^\d{{4}}$", re.I)
_PUNCT = re.compile(r"[^\w\s]")
_SPACES = re.compile(r"\s+")


def strip_diacritics(text: str) -> str:
    """'Nopțile Albe' -> 'Noptile Albe', 'Işık' -> 'Isik'."""
    text = unicodedata.normalize("NFKD", (text or "").translate(_LETTERS))
    return "".join(c for c in text if not unicodedata.combining(c))


def _split_version(title: str) -> tuple[str, list[str]]:
    """Title without version tags and featured artists, plus the tags that were removed."""
    tags: list[str] = []
    text = title or ""

    def bracket(m: re.Match) -> str:
        inner = m.group(1).strip()
        if _IS_VERSION.search(inner) or re.match(r"(?:feat\.?|ft\.?|featuring|with)\b", inner, re.I):
            if not re.match(r"(?:feat\.?|ft\.?|featuring|with)\b", inner, re.I):
                tags.append(inner)
            return " "
        return m.group(0)

    text = _BRACKETED.sub(bracket, text)
    text = _FEAT.sub(" ", text)
    while (m := _DASH_SUFFIX.search(text)) is not None:
        tags.append(m.group(1).strip())
        text = text[: m.start()]
    return text, tags


def normalize_title(title: str) -> str:
    """The comparable core of a title.

    'Piesa X (Radio Edit)', 'PIESA X feat. Y' and 'Piesa X - Remix 2024' all -> 'piesa x'.
    Diacritics, case, punctuation, version tags and featured artists are dropped.
    """
    core, _ = _split_version(title)
    core = strip_diacritics(core).casefold()
    core = _PUNCT.sub(" ", core)
    return _SPACES.sub(" ", core).strip()


def version_tag(title: str) -> str | None:
    """The version that normalize_title() removed, for display: 'Piesa X - Remix 2024' -> 'Remix 2024'."""
    _, tags = _split_version(title)
    return " · ".join(tags) or None


def normalize_name(name: str) -> str:
    """Writer names: diacritics, case and word order ignored ('Pop Ana' == 'ana pop')."""
    words = _PUNCT.sub(" ", strip_diacritics(name).casefold()).split()
    return " ".join(sorted(words))
