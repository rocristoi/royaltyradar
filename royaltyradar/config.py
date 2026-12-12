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
    # Plan B #3: RR_LLM_MATCHING=0 keeps matching to codes + similar titles.
    llm_matching: bool = os.getenv("RR_LLM_MATCHING", "1").lower() not in ("0", "false", "no")


settings = Settings()
