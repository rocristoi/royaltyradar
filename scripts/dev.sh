#!/usr/bin/env bash
# Start the Python API and the Next.js dashboard together; Ctrl-C stops both.
#   scripts/dev.sh
set -euo pipefail
cd "$(dirname "$0")/.."

PY=python
[ -x .venv/bin/python ] && PY=.venv/bin/python

"$PY" -m uvicorn royaltyradar.api:app --reload --port 8000 &
API=$!
(cd web && npm run dev) &
WEB=$!

trap 'kill $API $WEB 2>/dev/null; wait 2>/dev/null' INT TERM EXIT
wait
