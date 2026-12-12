"""Settings read from the environment (.env). Every assumption shown on screen lives here."""

import os
from dataclasses import dataclass

from dotenv import load_dotenv

load_dotenv()


@dataclass(frozen=True)
class Settings:
    model: str = os.getenv("RR_MODEL", "claude-opus-5-5")
    rate_eur_per_stream: float = float(os.getenv("RR_RATE_EUR_PER_STREAM", "0.003"))
    fuzzy_high: int = int(os.getenv("RR_FUZZY_HIGH", "92"))
    fuzzy_low: int = int(os.getenv("RR_FUZZY_LOW", "75"))
    # Share of the money assumed at risk when a registration has no ISWC / a different title
    # (the society may fail to link the streams). Assumptions: shown on screen.
    risk_missing_iswc: float = float(os.getenv("RR_RISK_MISSING_ISWC", "50"))
    risk_title: float = float(os.getenv("RR_RISK_TITLE", "25"))
    # Plan B #3: RR_LLM_MATCHING=0 keeps matching to codes + similar titles.
    llm_matching: bool = os.getenv("RR_LLM_MATCHING", "1").lower() not in ("0", "false", "no")


settings = Settings()
