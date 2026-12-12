"""The fixed data contract (roadmap, page 4) and the six planted error types."""

from enum import Enum

CATALOG_COLUMNS = ["song_id", "title", "artists", "isrc", "iswc", "writer_name", "writer_ipi", "share_pct"]
REGISTRATIONS_COLUMNS = ["territory", "society", "title", "iswc", "writer_name", "writer_ipi", "share_pct"]
DSP_USAGE_COLUMNS = ["territory", "dsp", "reported_title", "isrc", "streams", "period"]
ANSWER_KEY_COLUMNS = ["song_id", "territory", "error_type", "note"]

FILES = {
    "catalog": ("catalog.csv", CATALOG_COLUMNS),
    "registrations": ("registrations.csv", REGISTRATIONS_COLUMNS),
    "dsp_usage": ("dsp_usage.csv", DSP_USAGE_COLUMNS),
}

ANSWER_KEY = ("answer_key.csv", ANSWER_KEY_COLUMNS)

TERRITORIES = ["RO", "DE", "TR", "FR"]
SOCIETIES = {"RO": "UCMR-ADA", "DE": "GEMA", "TR": "MESAM", "FR": "SACEM"}


class Severity(str, Enum):
    RED = "🔴"  # money fully blocked
    ORANGE = "🟠"  # split wrong
    YELLOW = "🟡"  # data differs


class ErrorType(str, Enum):
    UNREGISTERED = "unregistered"  # streams in a territory, no registration there
    SPLIT_NOT_100 = "split_not_100"  # writer shares do not add up to 100%
    SPLIT_MISMATCH = "split_mismatch"  # territory shares differ from the catalog
    TITLE_MISMATCH = "title_mismatch"  # "Radio Edit", "feat.", case, diacritics
    MISSING_ISWC = "missing_iswc"  # registration in a territory has no ISWC
    WRONG_WRITER = "wrong_writer"  # IPI or writer name misspelled

    @property
    def severity(self) -> Severity:
        return {
            ErrorType.UNREGISTERED: Severity.RED,
            ErrorType.SPLIT_NOT_100: Severity.ORANGE,
            ErrorType.SPLIT_MISMATCH: Severity.ORANGE,
        }.get(self, Severity.YELLOW)
