"""Tests never call the Claude API: offline, with an empty cache. Tier-3 tests mock llm.complete_json."""

import os
import tempfile

os.environ["RR_OFFLINE"] = "1"
os.environ["RR_LLM_CACHE_DIR"] = tempfile.mkdtemp(prefix="rr-llm-cache-")
os.environ["RR_OUTBOX_DIR"] = tempfile.mkdtemp(prefix="rr-outbox-")
