<p align="center">
  <img src=".github/banner.jpg" alt="Royalty Radar: Kodianu team, HackStage 2026 submission. A dotted globe with Germany, Turkey and France in orange." width="100%">
</p>

<p align="center">
  <b>Find the royalties stuck abroad, country by country, and send the fix.</b><br>
  Kodianu team · HackStage 2026 (12–13 Dec) · Live demo: <a href="https://kodianu.koders.ro">kodianu.koders.ro</a>
</p>

---

## What it does

A song earns royalties in every country where it is streamed, but the money only reaches its writers if the
local collecting society can tie each stream to the right work and the right people. A missing ISWC, a writer
registered under the wrong IPI, a title spelled differently or shares that do not add up to 100% are enough
for the money to stay blocked.

Royalty Radar is a web app for music publishers. The publisher uploads three files and the app:

1. **Matches** every reported stream and every society registration to a song in the catalog: by code
   (ISRC, ISWC) first, then by similar title, and the unclear cases with AI, each with its reason.
2. **Diagnoses** what is wrong, per country: unregistered works, wrong or missing writers and codes, shares
   that do not add up, titles that do not match. Each issue gets a severity: Critical ▲, Medium ◆, Info ○.
3. **Estimates** the money blocked by each issue, in euros, from the streams and an assumed rate per country.
4. **Writes the fix**: the registration, correction or claim the society needs, as a ready-to-send letter,
   in English or the society's language. Each one can be sent from the app, copied or shared, and all of
   them download at once as a zip.

On the demo data it finds **30 of 30 planted errors, with 0 false alarms**.

**Demo flow:** Import → *Analyze* → Map (money blocked per country) → Issues → *Fix* → the song's request →
*Send* → *Fix next issue* → … → Finish. Separately, *See AI matches* shows every decision the AI made and why.

## Tech stack

**Engine (Python):** pandas, **rapidfuzz** for similar titles, **Claude via the Anthropic API** for unclear
matches and for the letters. Served by a **FastAPI** app (`royaltyradar/api.py`).

**Web app (`web/`):** **Next.js 16** (App Router, Cache Components), TypeScript, Tailwind CSS 4, next-intl (every
UI string lives in `web/messages/en.json`). It follows the team's design system in `new-design/`: a white theme,
ink and grey, orange only for money that is still blocked, frosted-glass cards with 32 px corners, and the
variable Archivo typeface.

- **Motion.** One dotted globe (`web/src/components/globe/`, WebGL) runs through every page. The new page slides in
  from the right and pushes the old one out (going back, the other way), while the globe travels from its place
  on the old page to its place on the new one (View Transitions, `web/src/lib/navigation.tsx`). A page waits for
  its data before it slides in, so a slide never shows a loader. Visited pages stay mounted and keep their data
  for 5 minutes; uploading new files or loading the demo data clears them.
- **Routes:** `/` Import, `/map` Map, `/issues` Issues, `/songs/[id]` the request for one issue, `/matches` AI
  matches, `/finish` Finish, `/songs` catalog, `/outbox` sent emails, `/offline`. Progress ("Ready") is kept in
  the browser (`web/src/lib/progress.ts`).
- **Account.** The publisher using the app is hypothetical (Earth Records, Andreea Popescu; `RR_PUBLISHER_*` in
  `royaltyradar/config.py`). The nav shows only her picture; a click opens the details. She signs the letters.
- **Installable (PWA):** manifest, service worker, offline page, haptics, an app badge with the number of
  issues, Web Share for requests, and CSV files that open straight into the app.
- **Brand and sharing:** the rounded-R mark is the favicon (`icon.svg`, white in dark tabs, plus `favicon.ico`),
  the Apple icon and the PWA icons. Shared links show `opengraph-image.jpg` (1200×630). Meta tags, Open Graph,
  an X card, `robots.txt` and `sitemap.xml`; the public address comes from `RR_SITE_URL`.
- **Security boundary.** Pages read the API on the server, CSV uploads go through Server Actions, and the letter
  streams through a Route Handler, so the Python API is never exposed to the browser.

## Getting started

```bash
# 1 · Python API (terminal 1)
python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
cp .env.example .env              # then: ant auth login, or put ANTHROPIC_API_KEY in .env
uvicorn royaltyradar.api:app --reload --port 8000

# 2 · Web app (terminal 2)
cd web
npm install
cp .env.example .env.local        # RR_API_URL (default http://127.0.0.1:8000), RR_SITE_URL (optional)
npm run dev                       # http://localhost:3000

# Or both with one command (Ctrl-C stops both)
scripts/dev.sh

# Checks
python -m royaltyradar data/ --score   # "30 of 30 planted errors found · 0 false alarms"
pytest
cd web && npm run lint && npm run typecheck && npm run build
```

Judge the animations on a production build (`npm run build && npm start`): under `npm run dev`, the first visit
to a page waits while the page compiles.

### Offline stage demo

Claude's answers (the unclear matches and one letter per issue in the demo data) are cached in
`data/llm_cache/` and committed. With `RR_OFFLINE=1` in `.env`, the whole flow, including the letter that writes
itself "live", runs with no network and no API key. After changing the data or the prompts, refresh the cache
with `python scripts/warm_cache.py`.

### Demo data

The team's own set: our catalog of 80 songs, with the registrations, streaming reports and answer key built from
it by `python scripts/team_data/build.py` (deterministic, seed 1213, 30 planted errors). Alternative:
`python scripts/generate_data.py` (seed 42, 40 errors). On Import, *Or use the demo data* reloads it.
File formats: [`data/README.md`](data/README.md).

### Demo outbox

*Send* composes the request as a real email (From, To, Date, Message-ID, UTF-8) and queues it; a worker
"delivers" it by writing an `.eml` file to `data/outbox/` (queued → sending → delivered). No mail server is ever
contacted, and the society addresses use the reserved `.example` domain. Messages are listed at `/outbox`, each
exactly as the society would receive it, with *Download .eml*; the outbox doubles as the record of sent requests.
API: `GET/POST/DELETE /api/outbox`, `GET/DELETE /api/outbox/{id}`, `GET /api/outbox/{id}/eml`.

All requests at once: *Download all … requests (.zip)* on Issues, *Download all … letters* on Finish, or
`GET /api/corrections.zip` (optionally `?territory=DE`): one letter per issue, largest amount first, plus
`index.csv`.

## Deployment

- App: **https://kodianu.koders.ro** · Coolify: **https://kodianu-serv.koders.ro**
- Coolify (v4) on `132.243.242.78` builds `docker-compose.yml`: `web` (Next.js, public, port 3000) and `api`
  (FastAPI, internal network only, `http://api:8000`).
- Every push to `main` triggers a new deployment (GitHub webhook → Coolify).
- Settings (`ANTHROPIC_API_KEY`, `RR_OFFLINE`, `RR_MODEL`, `RR_LLM_MATCHING`) are changed in Coolify, on the
  `royaltyradar` application, under Environment Variables. For a demo without network: `RR_OFFLINE=1`.
- `RR_SITE_URL` (the address used in shared links, robots and the sitemap) is read at build time; default
  `https://kodianu.koders.ro`.

## Project structure

| Step | Where |
|---|---|
| 1 · Import | `royaltyradar/loader.py`, `royaltyradar/schema.py` · UI: `web/src/app/page.tsx`, `web/src/components/import-screen.tsx`, `web/src/components/upload/` |
| 2 · Matching (codes → similar titles → AI) | `royaltyradar/matching.py` |
| 3 · Diagnosis: Critical ▲ · Medium ◆ · Info ○ | `royaltyradar/diagnose.py` |
| 4 · € estimate | `royaltyradar/estimate.py` |
| Steps 2–4 together | `royaltyradar/pipeline.py` |
| HTTP API | `royaltyradar/api.py` (`/api/overview`, `/api/issues`, `/api/songs`, `/api/matches`, `/api/score`, `/api/dataset`, `/api/resolve`, `/api/resolve/preview`, `/api/resolve/stream`, `/api/corrections.zip`, `/api/outbox`) |
| 5 · Dashboard: map · issues · song request · finish | `web/src/app/map`, `web/src/app/issues`, `web/src/app/songs/[id]`, `web/src/app/finish` |
| AI matches (what Claude decided and why; *By AI* counts the lines it linked and the ones it rejected) | `web/src/app/matches`, `web/src/components/matches-screen.tsx` |
| 6 · The request (*Fix this*, the letter streaming in) | `royaltyradar/resolve.py`, `royaltyradar/llm.py`, `royaltyradar/prompts.py` · UI: `web/src/components/song-screen.tsx`, `web/src/components/request-doc.tsx`, `web/src/app/api/resolve/route.ts` |
| 6b · Demo outbox (a real email that never leaves the server) | `royaltyradar/outbox.py` · UI: `web/src/app/outbox`, `web/src/components/outbox/`, `web/src/lib/outbox.ts` |
| 7 · Scoring against the answer key | `royaltyradar/evaluate.py` |
| Navigation, page slides, shared globe | `web/src/lib/navigation.tsx`, `web/src/components/nav/`, `web/src/components/globe/`, `web/src/app/globals.css` |
| Brand, SEO, PWA | `web/src/app/layout.tsx` (meta tags), `web/src/app/opengraph-image.jpg`, `icon.svg`, `favicon.ico`, `apple-icon.png`, `manifest.ts`, `robots.ts`, `sitemap.ts`, `web/public/icons/`, `web/public/sw.js` |

The JSON contract between the API and the web app is `web/src/lib/types.ts` (keep it in step with `api.py`).
The step-by-step work plan, with every commit: [`PLAN.md`](PLAN.md). Assumptions (rates, thresholds) live in
`.env`.

## Use of AI

Documentation required by the competition rules.

**AI in the product (Claude via the API, model `claude-opus-5-5`):**
- *Unclear matches* (`royaltyradar/matching.py`, tier 3): rows that codes and similar titles cannot settle go to
  Claude in one call with a structured answer (a Pydantic schema). Claude may only choose among the proposed
  candidates, and must give a reason, which the *AI matches* screen shows. Below a score of 95 the person has
  the last word (*Same song* / *Not the same*).
- *Requests* (`royaltyradar/resolve.py`): Claude writes the letter to the society, in English or in the
  society's language (German, French, Turkish, Romanian). The concrete changes (codes, shares, names) are
  computed by the code, not the model; Claude only puts them into the letter. Without Claude, a template writes
  the letter in English.
- All prompts are in `royaltyradar/prompts.py`.

**AI in the build:** the code was written with **Claude Code**: the scaffold, the Python engine (normalisation,
matching, diagnosis, estimates, evaluation), the API and the Next.js app, on the team's screens and design
tokens. The Claude Code conversations from the hackathon are in [`conversations/`](conversations/), all of them
in one file: [`conversations/royalty-radar-all-conversations.md`](conversations/royalty-radar-all-conversations.md).

**Libraries:** pandas, rapidfuzz, anthropic, FastAPI, uvicorn, python-multipart, python-dotenv, pytest, httpx ·
Next.js, React, next-intl, motion (the nav chips), Tailwind CSS, ldrs (loader).

**Data:** synthetic. The team's catalog (fictional names, generated with Claude) and the files built from it by
`scripts/team_data/build.py`, with deliberately planted errors and an answer key (`data/answer_key.csv`). The
rates per stream are assumptions and are shown as such on screen.

**Next step:** import and export in the official formats, CWR (registrations) and DDEX (DSP reports).
