"""Settings read from the environment (.env). Every assumption shown on screen lives here."""

import os
from dataclasses import dataclass, field

from dotenv import load_dotenv

load_dotenv()


def _parse_pairs(text: str) -> dict[str, str]:
    """'RO:a,DE:b' -> {'RO': 'a', 'DE': 'b'}"""
    pairs = {}
    for part in text.split(","):
        if ":" in part:
            territory, value = part.split(":", 1)
            pairs[territory.strip().upper()] = value.strip()
    return pairs


def _parse_rates(text: str) -> dict[str, float]:
    """'RO:0.0012,DE:0.004' -> {'RO': 0.0012, 'DE': 0.004}"""
    return {k: float(v) for k, v in _parse_pairs(text).items()}


# Demo addresses on the reserved .example domain (RFC 2606): a demo email can never reach a real society.
DEFAULT_SOCIETY_EMAILS = ("RO:works@ucmr-ada.example,DE:works@gema.example,"
                          "TR:works@mesam.example,FR:works@sacem.example")


@dataclass(frozen=True)
class Settings:
    model: str = os.getenv("RR_MODEL", "claude-opus-5-5")
    rate_eur_per_stream: float = float(os.getenv("RR_RATE_EUR_PER_STREAM", "0.003"))
    # Assumed author payout per stream, per territory (EUR). Assumptions: shown on screen.
    # Territories not listed fall back to rate_eur_per_stream.
    rates: dict[str, float] = field(default_factory=lambda: _parse_rates(
        os.getenv("RR_RATES", "RO:0.0012,DE:0.0040,TR:0.0015,FR:0.0035")))
    fuzzy_high: int = int(os.getenv("RR_FUZZY_HIGH", "92"))
    fuzzy_low: int = int(os.getenv("RR_FUZZY_LOW", "75"))
    # Share of the money assumed at risk when a registration has no ISWC / a different title
    # (the society may fail to link the streams). Assumptions: shown on screen.
    risk_missing_iswc: float = float(os.getenv("RR_RISK_MISSING_ISWC", "50"))
    risk_title: float = float(os.getenv("RR_RISK_TITLE", "25"))
    # A registered writer's share at risk when the society has no IPI for them / only spells the
    # name differently (societies pay by IPI), and the share at risk when a work is registered twice.
    risk_missing_ipi: float = float(os.getenv("RR_RISK_MISSING_IPI", "50"))
    risk_name: float = float(os.getenv("RR_RISK_NAME", "10"))
    risk_duplicate: float = float(os.getenv("RR_RISK_DUPLICATE", "50"))
    # Ambiguous matches sent to Claude per call; letters in the zip written by Claude (the rest: template).
    llm_batch: int = int(os.getenv("RR_LLM_BATCH", "50"))
    zip_claude_max: int = int(os.getenv("RR_ZIP_CLAUDE_MAX", "40"))
    max_upload_mb: float = float(os.getenv("RR_MAX_UPLOAD_MB", "20"))
    # Plan B #3: RR_LLM_MATCHING=0 keeps matching to codes + similar titles.
    llm_matching: bool = os.getenv("RR_LLM_MATCHING", "1").lower() not in ("0", "false", "no")
    # The publisher using the app (a hypothetical label for the demo): shown as the signed-in account
    # and used to sign every request. Not a real company.
    publisher_name: str = os.getenv("RR_PUBLISHER_NAME", "Earth Records")
    publisher_contact: str = os.getenv("RR_PUBLISHER_CONTACT", "Andreea Popescu")
    publisher_role: str = os.getenv("RR_PUBLISHER_ROLE", "Rights & Royalties Manager")
    publisher_city: str = os.getenv("RR_PUBLISHER_CITY", "Bucharest")
    # The demo outbox: the sender, where each society's requests go, and where sent emails are kept
    # (.eml + index). Demo only: nothing is ever handed to a mail server. repr=False: addresses are not
    # assumptions, so changing them must not change the dataset version (api.dataset_version).
    publisher_email: str = field(repr=False, default=os.getenv("RR_PUBLISHER_EMAIL",
                                                               "andreea.popescu@earth-records.example"))
    society_emails: dict[str, str] = field(repr=False, default_factory=lambda: _parse_pairs(
        os.getenv("RR_SOCIETY_EMAILS", DEFAULT_SOCIETY_EMAILS)))
    outbox_dir: str = field(repr=False, default=os.getenv("RR_OUTBOX_DIR", ""))  # "" = data/outbox

    @property
    def publisher(self) -> dict[str, str]:
        return {"name": self.publisher_name, "contact": self.publisher_contact,
                "role": self.publisher_role, "city": self.publisher_city}


settings = Settings()
