# Royalty Radar

Găsește banii blocați ai autorilor, pe fiecare țară, și generează corecturile.
HackStage, 12–13 dec 2026.

## Stack

- **Motorul (Python):** pandas, **rapidfuzz** pentru titluri similare, **Claude prin API** pentru cazurile
  neclare și corecturi. Expus printr-un API **FastAPI** (`royaltyradar/api.py`).
- **Interfața (`web/`):** **Next.js 16** (App Router, TypeScript, Tailwind CSS 4). Paginile citesc API-ul
  pe server; încărcarea CSV-urilor și „Rezolvă” trec prin Server Actions, deci API-ul Python nu e
  expus browserului.

## Pornire

```bash
# 1 · API-ul Python (terminalul 1)
python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
cp .env.example .env              # apoi: ant auth login, sau pune ANTHROPIC_API_KEY în .env
uvicorn royaltyradar.api:app --reload --port 8000

# 2 · Interfața (terminalul 2)
cd web
npm install
cp .env.example .env.local        # RR_API_URL, implicit http://127.0.0.1:8000
npm run dev                       # http://localhost:3000

# Sau ambele dintr-o comandă (Ctrl-C le oprește pe amândouă)
scripts/dev.sh

# Verificări
python -m royaltyradar data/      # checkpoint H8, în terminal
pytest
cd web && npm run lint && npm run typecheck && npm run build
```

Cât timp un pas e încă stub (`NotImplementedError`), API-ul răspunde cu `pending` și interfața
arată ce fișier urmează, în loc de cifre.

## Structura

| Pas | Fișier |
|---|---|
| 1 · Import | `royaltyradar/loader.py`, `royaltyradar/schema.py` · UI: `web/src/app/import` |
| 2 · Potrivire (coduri → titluri similare → AI) | `royaltyradar/matching.py` |
| 3 · Diagnostic 🔴 🟠 🟡 | `royaltyradar/diagnose.py` |
| 4 · Estimare € | `royaltyradar/estimate.py` |
| 2–4 legate | `royaltyradar/pipeline.py` |
| API HTTP | `royaltyradar/api.py` (`/api/overview`, `/api/issues`, `/api/songs`, `/api/dataset`, `/api/resolve`) |
| 5 · Dashboard: ① harta · ② probleme · ③ detaliu | `web/src/app/page.tsx`, `web/src/app/issues`, `web/src/app/songs/[id]` |
| 6 · Rezolvă | `royaltyradar/resolve.py`, `royaltyradar/llm.py` · UI: `web/src/components/resolve-button.tsx` |
| 7 · Test față de cheie | `royaltyradar/evaluate.py` |

Contractul JSON dintre API și interfață: `web/src/lib/types.ts` (ține-l în pas cu `api.py`).

Planul de lucru, pas cu pas, cu toate commit-urile: [`PLAN.md`](PLAN.md).

Formatul datelor: [`data/README.md`](data/README.md). Ipotezele (tarif, praguri) sunt în `.env`.

## Folosirea AI

Documentație cerută de regulament, de completat la final: tool-urile AI și bibliotecile
folosite, ce părți a generat AI-ul. Scheletul acestui repo a fost generat cu Claude Code.
