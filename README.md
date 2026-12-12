# Royalty Radar

Găsește banii blocați ai autorilor, pe fiecare țară, și generează corecturile.
HackStage, 12–13 dec 2026.

## Stack

Cel recomandat în roadmap: **Python + pandas**, **rapidfuzz** pentru titluri similare,
**Claude prin API** pentru cazurile neclare și corecturi, **Streamlit** pentru interfață.

## Pornire

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # apoi: ant auth login, sau pune ANTHROPIC_API_KEY în .env
python -m royaltyradar data/  # checkpoint H8, în terminal
streamlit run app.py          # cele 3 ecrane
pytest
```

## Structura

| Pas | Fișier |
|---|---|
| 1 · Import | `royaltyradar/loader.py`, `royaltyradar/schema.py` |
| 2 · Potrivire (coduri → titluri similare → AI) | `royaltyradar/matching.py` |
| 3 · Diagnostic 🔴 🟠 🟡 | `royaltyradar/diagnose.py` |
| 4 · Estimare € | `royaltyradar/estimate.py` |
| 5 · Dashboard (harta · probleme · detaliu) | `app.py` |
| 6 · Rezolvă | `royaltyradar/resolve.py`, `royaltyradar/llm.py` |
| 7 · Test față de cheie | `royaltyradar/evaluate.py` |

Formatul datelor: [`data/README.md`](data/README.md). Ipotezele (tarif, praguri) sunt în `.env`.

## Folosirea AI

Documentație cerută de regulament, de completat la final: tool-urile AI și bibliotecile
folosite, ce părți a generat AI-ul. Scheletul acestui repo a fost generat cu Claude Code.
