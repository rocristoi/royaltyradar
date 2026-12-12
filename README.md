# Royalty Radar

Găsește banii blocați ai autorilor, pe fiecare țară, și generează corecturile.
HackStage, 12–13 dec 2026.

## Stack

- **Motorul (Python):** pandas, **rapidfuzz** pentru titluri similare, **Claude prin API** pentru cazurile
  neclare și corecturi. Expus printr-un API **FastAPI** (`royaltyradar/api.py`).
- **Interfața (`web/`):** **Next.js 16** (App Router, TypeScript, Tailwind CSS 4), sistemul de design al
  echipei din `new-design/` (temă albă: cerneală, gri, portocaliu doar pentru banii încă blocați; carduri de
  sticlă mată cu colțuri de 32 px; Archivo variabil). Un singur glob din puncte (`web/src/components/globe/`,
  WebGL) trece prin toate paginile: paginile alunecă una peste alta (view transitions, `web/src/lib/navigation.tsx`),
  iar globul se mută la locul lui pe fiecare pagină. Rute: `/` Import, `/map` Hartă, `/issues` Probleme,
  `/songs/[id]` cererea unei probleme, `/matches` Potriviri AI, `/finish` final. Ce e „Ready” ține de
  browser (`web/src/lib/progress.ts`). Se instalează ca aplicație (**PWA**: manifest, service worker,
  offline, haptice, badge cu numărul de probleme, Web Share pentru corecturi).
  Paginile citesc API-ul pe server; încărcarea CSV-urilor trece prin Server Actions, iar scrisoarea de
  la „Rezolvă” vine în flux printr-un Route Handler, deci API-ul Python nu e expus browserului.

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
python -m royaltyradar data/ --score   # checkpoint H8, în terminal: „30 din 30 greșeli găsite”
pytest
cd web && npm run lint && npm run typecheck && npm run build
```

### Demo pe scenă, fără internet

Răspunsurile lui Claude (potrivirile neclare și câte o scrisoare pentru fiecare problemă din datele demo)
sunt în cache, în `data/llm_cache/`, versionate în repo. Cu `RR_OFFLINE=1` în `.env`, tot fluxul,
inclusiv scrisoarea care se scrie „live”, rulează fără rețea și fără cheie API. După ce se schimbă datele
sau prompturile: `python scripts/warm_cache.py`.

Datele demo sunt setul echipei: catalogul nostru de 80 de piese, iar înregistrările, ascultările și cheia
construite din el cu `python scripts/team_data/build.py` (determinist, seed 1213; 30 de greșeli plantate).
Alternativa: `python scripts/generate_data.py` (seed 42, 40 de greșeli).

Outbox demo: „Send” compune cererea ca e-mail real (From, To, Date, Message-ID, UTF-8) și o pune în coadă;
un worker o „livrează” scriind fișierul `.eml` în `data/outbox/` (queued → sending → delivered). Nu se contactează
niciun server de e-mail, iar adresele societăților sunt pe domeniul rezervat `.example`. Mesajele se văd la `/outbox`
(fiecare, exact cum îl primește societatea, cu „Download .eml”), iar outbox-ul e și evidența cererilor trimise.
API: `GET/POST/DELETE /api/outbox`, `GET/DELETE /api/outbox/{id}`, `GET /api/outbox/{id}/eml`.

Toate corecturile deodată: „Download all … requests (.zip)” pe Issues sau „Download all … letters” pe pagina finală, sau `GET /api/corrections.zip`
(opțional `?territory=DE`): câte o scrisoare per problemă, în ordinea banilor, plus `index.csv`.

## Producție

- Aplicația: **https://kodianu.koders.ro** · Coolify: **https://kodianu-serv.koders.ro**
- Coolify (v4) pe serverul `132.243.242.78` construiește `docker-compose.yml`: `web` (Next.js, public, portul 3000)
  și `api` (FastAPI, doar în rețeaua internă, `http://api:8000`).
- Fiecare push pe `main` declanșează automat o nouă implementare (webhook GitHub → Coolify).
- Variabilele (`ANTHROPIC_API_KEY`, `RR_OFFLINE`, `RR_MODEL`, `RR_LLM_MATCHING`) se schimbă în Coolify,
  la aplicația `royaltyradar`, secțiunea Environment Variables. Pentru demo fără rețea: `RR_OFFLINE=1`.

## Structura

| Pas | Fișier |
|---|---|
| 1 · Import | `royaltyradar/loader.py`, `royaltyradar/schema.py` · UI: `web/src/app/page.tsx`, `web/src/components/import-screen.tsx` |
| 2 · Potrivire (coduri → titluri similare → AI) | `royaltyradar/matching.py` |
| 3 · Diagnostic 🔴 🟠 🟡 | `royaltyradar/diagnose.py` |
| 4 · Estimare € | `royaltyradar/estimate.py` |
| 2–4 legate | `royaltyradar/pipeline.py` |
| API HTTP | `royaltyradar/api.py` (`/api/overview`, `/api/issues`, `/api/songs`, `/api/matches`, `/api/score`, `/api/dataset`, `/api/resolve`, `/api/resolve/preview`, `/api/resolve/stream`, `/api/outbox`) |
| 5 · Dashboard: ① harta · ② probleme · ③ detaliu · ④ final | `web/src/app/map`, `web/src/app/issues`, `web/src/app/songs/[id]`, `web/src/app/finish` |
| Potriviri AI (ce a decis Claude și de ce) | `web/src/app/matches` |
| 6 · Rezolvă | `royaltyradar/resolve.py`, `royaltyradar/llm.py`, `royaltyradar/prompts.py` · UI: `web/src/components/request-doc.tsx`, `web/src/app/api/resolve/route.ts` |
| 6b · Outbox demo (cererea trimisă ca e-mail real, care nu pleacă de pe server) | `royaltyradar/outbox.py` · UI: `web/src/app/outbox`, `web/src/components/outbox/send-controls.tsx`, `web/src/lib/outbox.ts` |
| 7 · Test față de cheie | `royaltyradar/evaluate.py` |

Contractul JSON dintre API și interfață: `web/src/lib/types.ts` (ține-l în pas cu `api.py`).

Planul de lucru, pas cu pas, cu toate commit-urile: [`PLAN.md`](PLAN.md).

Formatul datelor: [`data/README.md`](data/README.md). Ipotezele (tarif, praguri) sunt în `.env`.

## Folosirea AI

Documentație cerută de regulament.

**AI în produs (Claude, prin API, modelul `claude-opus-5-5`):**
- *Potrivirea neclară* (`royaltyradar/matching.py`, treapta 3): rândurile pe care codurile și titlurile
  asemănătoare nu le pot decide merg într-un singur apel, cu răspuns structurat (schemă Pydantic). Claude
  poate alege doar dintre candidații propuși și scrie motivul, afișat pe ecranul „Potriviri AI”.
- *Corecturile* (`royaltyradar/resolve.py`): Claude scrie scrisoarea către societate (română sau limba
  societății). Modificările concrete (coduri, cote, nume) le calculează codul, nu modelul; Claude doar le
  pune în scrisoare. Fără Claude, un șablon scrie scrisoarea.
- Toate prompturile sunt în `royaltyradar/prompts.py`.

**AI în construcție:** codul a fost scris cu **Claude Code**: scheletul, motorul Python (normalizare,
potrivire, diagnostic, estimare, evaluare), API-ul și interfața Next.js, pe ecranele și tokenii de design
ai echipei.

**Biblioteci:** pandas, rapidfuzz, anthropic, FastAPI, uvicorn, pydantic, python-dotenv, pytest ·
Next.js, React, Tailwind CSS, ldrs (loader), d3-geo, topojson-client, world-atlas, country-flag-icons.

**Date:** sintetice: catalogul echipei (nume fictive, generat cu Claude) și fișierele construite din el de
`scripts/team_data/build.py`, cu greșeli plantate intenționat și o cheie
cu răspunsurile (`data/answer_key.csv`). Tarifele pe ascultare sunt ipoteze, afișate pe ecran.
Pasul următor: import/export în formatele oficiale CWR (înregistrări) și DDEX (rapoarte DSP).
