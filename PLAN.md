# Royalty Radar: build plan

## Context

Royalty Radar finds royalties that songwriters earned but never received ("black box" money) and tells the publisher exactly what to correct. You upload three CSVs (the publisher catalog, the collecting-society registrations and the DSP stream reports). The app links every version of a song across those systems (codes, then fuzzy titles, then Claude for unclear cases). It then flags 6 error types (🔴 unregistered · 🟠 split ≠ 100 / split mismatch · 🟡 title / missing ISWC / wrong writer), estimates blocked € per country, ranks the fixes by € and has Claude write a correction ready to send.

This is a 24h hackathon (HackStage, 12–13 Dec 2026). The jury scores Impact 30, Functionality 25, Originality 20, Applicability 15 and Presentation 10. There are fixed gates: **H8 checkpoint** (files in, problems and € out, terminal is enough, never cut), **H18 feature freeze** and **H24 demo**.

**Current state (explored):**
- Python package `royaltyradar/` is scaffolded. These already work:
  - `loader.read_csv/load_dir` and the `schema.py` contract.
  - The `estimate.blocked_eur` formula.
  - `llm.complete` (Opus 5.5, server-side fallback).
  - The FastAPI app `royaltyradar/api.py` and `pipeline.analyze` (reports `pending` while steps are stubs).
- **Stubs:** `matching.*`, `diagnose.diagnose`, `estimate.totals_by_territory`, `evaluate.score` and `resolve.draft_correction`.
- `web/` holds Next.js 16.5 + React 19.3 + Tailwind 4: 4 pages (map/bars, issues, songs + detail with Resolve button, import), server actions and `lib/api.ts` → Python API. It has no animation libs yet.
- Commit 1 (`7b911d5`) already replaced Streamlit with FastAPI + `web/` and updated the README.
- `data/*.csv` hold headers only.

**Decision kept:** Python (pandas + rapidfuzz + Anthropic SDK) stays the engine behind FastAPI. **Next.js replaces Streamlit** for the UI, with React Bits components for animation. No Streamlit anywhere.

---

## Progress (12 Dec 2026)

Done and pushed to `main`: every numbered commit (1–24) plus the deployment.
- Team dataset merged (PR #2): 80 songs, 30 planted errors. `python -m royaltyradar data/ --score` →
  **42.341 € blocați, cei mai mulți în Germania și Turcia · 30 din 30 greșeli găsite**, no false positives,
  with Claude matching live and offline (committed cache).
- Tuning on the team data (Commit 22): one real miss fixed: `[Official Audio]`-style tags are now ignored in
  titles, so "Cherry Voltage [Official Audio]" (124.714 streams, no ISRC) left the black box. Claude
  rejected all four look-alike titles that reached it. A writer registered without an IPI now reads
  „apare ca „Andrei Margineanu”, fără IPI (corect: …)”.
- Pitch hook: S001 „Străzile Ne Țin Minte”, 2,1 mil. ascultări în DE; at GEMA the writer is
  „Andrei Margineanu” without an IPI → 4.312 € and a generated GEMA letter.
- Zip export (Commit 21): all corrections, ordered by €, with `index.csv`; per country on the issues page.
- Production: https://kodianu.koders.ro (Coolify at https://kodianu-serv.koders.ro); every push to `main`
  redeploys through a GitHub webhook.

- Redesign (Commits 25–27): eidanu's design system on every screen; React Bits removed. One dot globe in the
  layout (spin on Import → light DE/TR/FR → unfold into the map on Hartă), installable PWA (manifest, service
  worker, offline bar, haptics, app badge, Web Share, pull-to-refresh, tab slides). Regenerate the globe with
  `node web/scripts/build-globe-dots.mjs`.

Open: the backup video and pitch rehearsals (Step 11). After a data or prompt change: `python scripts/warm_cache.py`.

## Ground rules

- **Commits:** plain `git commit` as the repo's git user. **No `Co-Authored-By`, no `Claude-Session` trailers**, ever. Imperative subject ≤ 72 chars, short body when useful.
- **Branching (build phase, H0–H18): always on `main`.** No feature branches and no PRs, so no time goes to reviews and merges. **Commit and push as often as possible**, after every small working unit (a function plus its test, one component, one endpoint) and not only at the numbered commits below. Those are the *minimum* set; split them further whenever a piece works. `git pull --rebase` before each push so the two of you never diverge for long.
- **Bug fixes (after the H18 freeze): use PRs.** Make a short-lived branch `fix/<what>` from `main`, open a PR with `gh pr create`, and merge it after the teammate checks it.
- Every commit leaves `main` working: `pytest` green, and `npm run lint && npm run build` green for web commits. Never push a broken `main`.
- Python ↔ TS contract: `web/src/lib/types.ts` mirrors `royaltyradar/api.py`. Change both in the same commit.
- Every assumption shown on screen (rate per stream, risk weights, fuzzy thresholds) lives in `royaltyradar/config.py` / `.env`.
- Before writing Next.js code, read the relevant guide in `web/node_modules/next/dist/docs/` (per `web/AGENTS.md`: this Next version has breaking changes). Load the `dataviz` skill before building the map and bars.
- LLM: model `claude-opus-5-5` (from `RR_MODEL`), server-side fallback (`betas=["server-side-fallback-2026-07-01"]`, `fallbacks="default"`), always check `stop_reason == "refusal"`. Every LLM result is cached on disk, so the demo is deterministic and works offline (`RR_OFFLINE=1`).

## Tech stack

| Layer | Choice |
|---|---|
| Engine | Python 3.12, pandas, rapidfuzz, pydantic (via FastAPI), python-dotenv |
| AI | `anthropic` SDK, Claude Opus 5.5: structured outputs (`messages.parse` + Pydantic) for matching, streaming for corrections |
| API | FastAPI + uvicorn (`royaltyradar/api.py`); in-memory dataset, memoized analysis |
| Web | Next.js 16.5 (App Router, `cacheComponents`), React 19.3, Tailwind 4, TypeScript |
| Animation | Canvas dot globe (own code), React `<ViewTransition>`, CSS; loader `ldrs` Grid. React Bits was used until the redesign and removed. |
| Map | `d3-geo` + `topojson-client` + `world-atlas/countries-110m.json`; paths computed server-side, animated client-side |
| Tests | pytest + httpx TestClient; `next lint` / `next build` |
| Later (pitch only) | CWR / DDEX import-export, mentioned as next step, not built |

## Data contract clarifications (agree with the Data teammate at H1, before H4)

The columns are fixed (`data/README.md`). The rules below decide how the answer key is scored, so they must be agreed explicitly:
1. One row per writer in `catalog.csv` and `registrations.csv`. `share_pct` is 0–100 with a decimal point. Territory is one of RO, DE, TR, FR. Society names: RO=UCMR-ADA, DE=GEMA, TR=MESAM, FR=SACEM.
2. A "registered work" means all registration rows with the same (territory, society, title, iswc).
3. `split_not_100` is planted **in registrations** (per territory), not in the catalog. The catalog is the truth and sums to 100.
4. `unregistered` songs must have streams in that territory.
5. DSP title variants ("Radio Edit", "feat.", "Remix 2024") in `dsp_usage.csv` are **matching tests, not errors**. `title_mismatch` is planted in registrations only.
6. Some usage rows have an empty ISRC (forces the title tier). 3–5 are deliberately ambiguous (similar titles of *different* songs) so Claude has real decisions to make.
7. `answer_key.csv` has one row per (song_id, territory, error_type).

---

## Step-by-step implementation (functions + commits)

### Step 0 · Housekeeping (now)
- Update `README.md`:
  - Stack becomes FastAPI + Next.js + React Bits.
  - Run instructions: `uvicorn royaltyradar.api:app --reload` + `cd web && npm run dev`.
  - Structure table: `app.py` → `web/`.
- Add `scripts/dev.sh`: starts uvicorn and `next dev` together and kills both on Ctrl-C.
- Add `.cache/` to `.gitignore`.
- Write this plan to `PLAN.md`.
- Save feedback memories:
  - "commit without Co-Authored-By trailers".
  - "during the build phase commit and push to main as often as possible, no branches or PRs; bug fixes after the freeze go through PRs".
- **Commit 1:** `Replace Streamlit with FastAPI API and Next.js dashboard` (the existing uncommitted work + README + dev script)
- **Commit 2:** `Add build plan`

### Step 1 · Synthetic data (H1–H4, Data teammate owns; code helps)
`scripts/generate_data.py`: deterministic (seed 42), plain stdlib + pandas. Gives a reproducible dataset whose answer key is consistent by construction. If the teammate hand-edits the CSVs, the generator stays as the test fixture.
- `make_catalog(n=80) -> DataFrame`: Romanian-flavoured titles/artists, 1–4 writers, shares summing to 100, ISRC `RO-XXX-26-NNNNN`, ISWC `T-NNN.NNN.NNN-C`, 9-digit IPIs.
- `make_registrations(catalog) -> DataFrame`: each song registered in the countries where it streams.
- `make_usage(catalog) -> DataFrame`: Spotify/YouTube/Apple rows per territory, 2026-Q3. Streams are log-normal; DE/TR are heavy so the story is "mostly Germany and Turkey".
- `plant_errors(catalog, regs, usage, n=40) -> (regs, usage, answer_key)`: one helper per type (`_unregister`, `_break_split_total`, `_shift_split`, `_vary_title`, `_drop_iswc`, `_misspell_writer`). It also adds DSP title variants, missing ISRCs and ambiguous decoys (not errors).
- `main()` writes the 4 CSVs to `data/`.
- **Commit 3:** `Add synthetic data generator and demo dataset (80 songs, 40 planted errors)`

### Step 2 · Import & clean (H1–H2) · `royaltyradar/loader.py`, `schema.py`
- `schema.py`: add `SOCIETIES = {"RO": "UCMR-ADA", "DE": "GEMA", "TR": "MESAM", "FR": "SACEM"}`, `ANSWER_KEY = ("answer_key.csv", ANSWER_KEY_COLUMNS)`.
- `normalize_isrc(s)`: uppercase, strip `-`/spaces. `normalize_iswc(s)`: drop `-`/`.`. `normalize_ipi(s)`: digits only, strip leading zeros. Put these in `royaltyradar/normalize.py`, shared by every step.
- `clean(frames) -> dict[str, DataFrame]`:
  - Strip whitespace.
  - Add `isrc_n` / `iswc_n` / `ipi_n` columns.
  - `share_pct` → float (accepts `33,33`), `streams` → int.
  - Uppercase territory.
- `validate(frames) -> list[str]`: non-fatal warnings (unknown territory, non-numeric share, duplicate song_id/writer). They are shown on the import page.
- `load_answer_key(path) -> DataFrame | None`.
- Tests `tests/test_loader.py`: clean/validate, comma decimals, code normalisation.
- **Commit 4:** `Clean imported CSVs and normalize ISRC, ISWC and IPI codes`

### Step 3 · Matching in 3 tiers (H1–H7) · `royaltyradar/matching.py`, `normalize.py`, `prompts.py`, `llm.py`

`normalize.py`:
- `strip_diacritics(s)`: NFKD + the explicit map ș/ş→s, ț/ţ→t, ı→i, ğ→g.
- `normalize_title(title)`: casefold and strip diacritics. Drop `( … )` / `[ … ]` version tags and ` - <version>` suffixes (radio edit, remix, mix, edit, live, acoustic, remaster(ed), extended, version, a 4-digit year). Drop `feat./ft./featuring …`, drop punctuation, collapse spaces.
- `version_tag(title) -> str | None`: the tag that was stripped, shown in the UI ("Radio Edit").
- `normalize_name(name)`: diacritics, casefold, tokens sorted (handles "Pop Ana" vs "Ana Pop").

`matching.py` (each row of usage/registrations ends with `song_id`, `match_method ∈ {isrc, iswc, title, llm, none}`, `match_score`, `match_reason`):
- `song_index(catalog) -> DataFrame`: one row per song (song_id, title, artists, isrc_n, iswc_n, norm_title, ipis: frozenset).
- `group_registrations(regs) -> DataFrame`: one row per registered work (`reg_id`, territory, society, title, iswc_n, writers: list[dict], ipis).
- `group_usage(usage) -> DataFrame`: one row per (territory, isrc_n, reported_title), streams summed, `use_id`.
- `match_by_codes(songs, items, code) -> (matched, unmatched)`: tier 1, exact `isrc_n` (usage) / `iswc_n` (registrations), score 100.
- `title_score(item, song) -> float`: `fuzz.token_sort_ratio` on normalized titles. For registrations add +10 if the IPIs overlap and −15 if none overlap (clamped 0–100). Not `token_set_ratio`: it scores "Dor" vs "Dor de mare" as 100.
- `match_by_title(songs, unmatched) -> (matched, ambiguous, unmatched)`: tier 2, `process.extract` top 3. ≥ `fuzzy_high` → matched. `fuzzy_low`–`fuzzy_high` → ambiguous (keeps the candidates). Below that → unmatched.
- `match_with_llm(ambiguous, songs) -> DataFrame`: tier 3. **One batched call** for all ambiguous items via `llm.complete_json` with a Pydantic schema:
  - `MatchDecision(item_id, song_id | None, confidence, reason)` inside `MatchDecisions(decisions: list[...])`.
  - A returned song_id must be one of that item's candidates. Anything else is discarded.
  - Offline, or when the model refuses, the item stays unmatched with method `none` and reason "AI indisponibil".
- `match_all(frames) -> Matches`: dataclass with `usage`, `registrations` (both with song_id + method) and `stats` (`{"isrc": n, "iswc": n, "title": n, "llm": n, "none": n}`). `unmatched_streams` and `unmatched_eur` are the black box shown on screen.

`prompts.py` (the Data teammate owns the wording): `MATCH_SYSTEM`, `match_prompt(items, candidates)`, `RESOLVE_SYSTEM`, `resolve_prompt(...)`.

`llm.py`:
- `complete_json(system, prompt, schema: type[BaseModel]) -> BaseModel`: `client.beta.messages.parse(..., output_format=schema, betas=[fallback], fallbacks="default")`. Verify the exact signature against the installed SDK. On a refusal it raises `RuntimeError`.
- `stream_text(system, prompt) -> Iterator[str]`: `client.beta.messages.stream(...)` → `text_stream`, same fallback betas.
- `cached(key_parts, fn)`: JSON cache in `.cache/llm/<sha256>.json`, keyed by model + system + prompt. Honours `RR_OFFLINE=1`: cache only, never calls the API.
- `available() -> bool`: credentials present and not offline.

Tests `tests/test_matching.py`:
- The roadmap's "done when" cases: "Piesa X (Radio Edit)", "PIESA X feat. Y" and "Piesa X - Remix 2024" all → "piesa x".
- Diacritics: Romanian ș/ț, Turkish ı.
- Code tier, title-tier thresholds, decoys not auto-matched.
- LLM tier with `llm.complete_json` monkeypatched, invalid song_id rejected, offline path.

Commits:
- **Commit 5:** `Normalize titles and writer names for matching`
- **Commit 6:** `Match usage and registrations by ISRC and ISWC`
- **Commit 7:** `Match remaining rows by fuzzy title with rapidfuzz`
- **Commit 8:** `Resolve ambiguous matches with Claude, cached on disk`

### Step 4 · Diagnosis (H7–H8) · `royaltyradar/diagnose.py`
- `Issue` gets new fields: `title`, `society`, `match_method`, `evidence: dict` (catalog vs registered values, used by the UI diff and by the Resolve step). `note` is plain Romanian, e.g. *„Ascultată în Germania (412.000 ascultări), dar neînregistrată la GEMA."*
- `pair_writers(catalog_writers, reg_writers) -> list[(cat | None, reg | None, how)]`: by `ipi_n` first, then `normalize_name` with ratio ≥ 85.
- One check per error type, each `(song, territory, regs, streams) -> list[Issue]`. The missing share drives the € figure:
  - `check_unregistered`: streams > 0 and no registered work → 🔴, missing 100%.
  - `check_split_total`: |Σ registered shares − 100| > 0.01 → 🟠, missing |100 − Σ|.
  - `check_split_mismatch`: Σ = 100 but paired shares differ → 🟠, missing Σ max(0, catalog − registered).
  - `check_writers`: unpaired writer, IPI differs, or name differs while IPI matches → 🟡 `wrong_writer`, missing = that writer's catalog share.
  - `check_iswc`: catalog has an ISWC and the registration doesn't → 🟡, missing = `RR_RISK_MISSING_ISWC` (default 50, an assumption shown on screen).
  - `check_title`: registered title ≠ catalog title after trimming only (case and diacritics count) → 🟡, missing = `RR_RISK_TITLE` (default 25).
- `diagnose(songs, matches) -> list[Issue]`: loops over every song × territory that has streams or registrations and runs `CHECKS`. The old `(catalog, registrations, usage)` signature stays as a thin wrapper around `match_all`.
- Tests `tests/test_diagnose.py`: one minimal fixture per error type, asserting exactly that issue (type, territory, missing share), plus a clean song with zero issues.
- **Commit 9:** `Diagnose the six error types per song and territory`

### Step 5 · € estimate (H7–H8) · `royaltyradar/estimate.py`, `config.py`
- `config.py`:
  - `rates: dict[str, float]` from `RR_RATES="RO:0.0011,DE:0.0040,TR:0.0009,FR:0.0035"`, falling back to `RR_RATE_EUR_PER_STREAM`. All are assumptions, shown on screen.
  - `risk_missing_iswc` and `risk_title` (the risk weights).
- `rate_for(territory) -> float`.
- `apply_estimates(issues) -> None`: `blocked_eur = streams × rate_for(t) × missing_share / 100`.
- `capped_by_song_territory(issues) -> DataFrame`: Σ missing share per (song, territory) capped at 100%, so totals never count the same money twice.
- `totals_by_territory(issues) -> DataFrame[territory, blocked_eur, issues, songs]`: built on the capped values, sorted descending. The column names are already read by the dashboard.
- `headline(by_territory) -> str`: *„18.400 € blocați, cei mai mulți în Germania și Turcia."*
- `pipeline.analyze` returns `Analysis(issues, by_territory, matches, stats, total_eur (capped), headline, pending)`.
- Tests `tests/test_estimate.py`: the formula, per-territory rates, the cap, sorting.
- **Commit 10:** `Estimate blocked € per territory, capped per song`

### Step 6 · H8 checkpoint in the terminal · `royaltyradar/cli.py`, `evaluate.py`
- `cli.main()`: `python -m royaltyradar data/ [--score] [--offline] [--top 10]` prints, in order:
  1. Match stats per tier.
  2. The headline.
  3. A per-territory table.
  4. The top N issues (severity, title, territory, cause, €).
  5. With `--score`: "Găsite X din Y" plus what was missed and what is extra.
- `evaluate.score(issues, answer_key) -> Score`: dataclass (found, planted, missed: list, extra: list, by_type: dict). It matches on (song_id, territory, error_type).
- Tests: `tests/test_evaluate.py`. `tests/test_data.py` runs the generated dataset end to end offline (committed LLM cache) and asserts found/planted ≥ 0.9.
- **Commit 11:** `Print H8 checkpoint summary and score against answer key` ✅ **H8 gate**

### Step 7 · API for the screens · `royaltyradar/api.py`
- `_Dataset`:
  - Holds `frames`, `warnings` and a lazily memoized `analysis` (computed once).
  - `replace()` and `reset()` clear the memo.
  - Today `analyze()` runs on every request, which would mean an LLM call per page view.
- Replace `related()` with the match results (`matches.usage` / `matches.registrations` filtered by song_id).
- `issue_json` adds title, society, evidence and match_method.
- `/api/overview` adds `headline`, `match_stats`, `unmatched_streams`, `rates`, risk weights and `score` (when `answer_key.csv` exists and the source is `data/`).
- New endpoints:
  - `GET /api/matches?method=title|llm|none`: the fuzzy and AI links with their reasons, for the "Potriviri AI" screen.
  - `GET /api/score`.
- `POST /api/dataset` returns `counts`, `warnings` and `match_stats`.
- Update `tests/test_api.py`: drop the `pending == "diagnose"` assertion, cover the new fields, and assert the memo (`analysis` built once).
- Mirror everything in `web/src/lib/types.ts`, `lib/api.ts` and `lib/labels.ts` (`PENDING_STEPS` can go).
- **Commit 12:** `Memoize analysis in the API and serve matches, score and headline`

### Step 8 · UI with React Bits (H8–H14) · `web/`
Setup:
- Write `web/components.json` by hand: aliases `@/components`, `@/lib/utils`, CSS `src/app/globals.css`, Tailwind v4. **Don't run `shadcn init`, which would overwrite the existing theme tokens.** Add `registries: {"@react-bits": "https://reactbits.dev/r/{name}.json"}` if the namespace doesn't resolve.
- Add `src/lib/utils.ts` (`cn` with clsx + tailwind-merge) and `npm i motion d3-geo topojson-client world-atlas` (+ `@types/d3-geo @types/topojson-client`).
- `npx shadcn@latest add @react-bits/{CountUp,SplitText,BlurText,ShinyText,AnimatedContent,SpotlightCard,StarBorder,ClickSpark,DecryptedText,AnimatedList,Stepper,Aurora}-TS-TW` installs into `src/components/reactbits/`.
- Check each added file for `"use client"` and add it where missing.
- `src/components/motion-safe.tsx`: a `useReducedMotion` gate so every animation respects `prefers-reduced-motion`.
- Use at most one WebGL background (Aurora, low opacity, layout only).

Screens (the jury sees 3, plus import and matches):
1. **`/` Harta**:
   - `lib/geo.ts` (server): `europePaths()` loads world-atlas 110m and projects with `geoConicConformal`, fitted to Europe + Turkey. It returns `{id, iso2, d}` path strings, so the client never ships topojson.
   - `components/europe-map.tsx` (client): fills RO/DE/TR/FR on a sequential scale by blocked € (other countries neutral). `motion` animates the fill in and a radar ping pulses on the top country. A hover tooltip shows € / issue count, and a click goes to `/issues?territory=XX`.
   - Headline in `SplitText` with the total in `CountUp`. Stat tiles become `SpotlightCard`s, including the score tile "38 din 40 greșeli găsite" and the black-box tile "X ascultări nepotrivite".
   - `TerritoryBars` stays under the map as the accessible table (Plan B #1).
2. **`/issues` Top probleme**:
   - The top 10 enter with an `AnimatedList` stagger and show the song **title** (not the ID), the cause in plain words (`note`), the version tag, the territory and the € in `CountUp`.
   - The existing filters stay, plus a "rank by €" number badge.
3. **`/songs/[id]` Detaliu + Rezolvă**:
   - ISRC/ISWC shown with `DecryptedText`.
   - Issue rows carry the evidence diff (registered → correct, highlighted).
   - `ResolveButton` gets a `StarBorder` wrapper and `ClickSpark`, with the label in `ShinyText`.
   - The correction panel streams (Step 9) with a blinking caret, then offers Copy / Download .txt / Print.
- **`/import`**:
  - Drag-and-drop zones per file and a "Folosește datele demo" button (calls reset).
  - After upload a `Stepper` animates Import → Potrivire → Diagnostic → Estimare with live counts (`match_stats`, issues, €). Validation warnings are listed.
- **`/matches` Potriviri AI** (new nav item): a table of rows linked by title or by Claude. It shows reported title → catalog title, score, method badge and Claude's one-line reason. It proves the AI part to the jury.
- Page-level `AnimatedContent` fade-up on cards. Nav and layout stay as they are.

Commits:
- **Commit 13:** `Set up React Bits registry, motion and map dependencies`
- **Commit 14:** `Animated Europe map of blocked € with headline and score`
- **Commit 15:** `Animated top-issues list with plain-language causes`
- **Commit 16:** `Song detail: evidence diff, decrypted codes, animated Resolve`
- **Commit 17:** `Import page: drag-and-drop, demo data, pipeline stepper`
- **Commit 18:** `Matches page showing fuzzy and Claude decisions`

### Step 9 · Rezolvă (H14–H16) · `royaltyradar/resolve.py`, API, web
- `changes_for(issue) -> list[Change(field, registered, correct)]`: **deterministic**, built from the evidence. The LLM never invents codes or percentages.
- `document_kind(issue)`: one of three documents:
  - `unregistered` → "Cerere de înregistrare a operei".
  - The two split types → "Cerere de corectare a cotelor".
  - The rest → "Cerere de actualizare a datelor operei".
- `build_prompt(issue, song, registration, changes, lang) -> (system, prompt)`: uses `prompts.RESOLVE_*`. The letter is addressed to `SOCIETIES[t]` and lists the identifiers and the exact changes. `lang` is `ro` by default and can be the society's language (de/tr/fr).
- `template_correction(issue, song, changes, lang) -> str`: an offline fallback, so the button never fails on stage (Plan B #2).
- `draft_correction(issue, song, registration, lang="ro") -> Correction(kind, recipient, subject, body, changes)`: cached, falls back to the template.
- `stream_correction(...) -> Iterator[str]`: yields the cached text in chunks when it is cached, otherwise streams live and caches at the end.
- API:
  - `POST /api/resolve` returns structured JSON.
  - `POST /api/resolve/stream` is a `StreamingResponse` (text/plain).
  - `GET /api/corrections.zip` bundles every issue's correction (stretch, first to cut).
- Web:
  - `src/app/api/resolve/route.ts` is a route handler that proxies the stream from `RR_API_URL`.
  - `ResolveButton` reads `res.body` with a reader and appends chunks. The changes table renders first, then the letter streams in.
  - A language toggle (RO / society language).
- Tests `tests/test_resolve.py`: changes per type, template fallback offline, prompt contains the facts, LLM mocked.
- **Commit 19:** `Draft corrections with Claude from deterministic changes, template fallback`
- **Commit 20:** `Stream corrections into the Resolve panel`
- **Commit 21:** `Export corrections as text, print view and zip` *(cut first if late)*

### Step 10 · Integration, end-to-end test, tuning (H16–H18)
- Run the full flow. Compare with `answer_key.csv` (`python -m royaltyradar data/ --score`). Tune `RR_FUZZY_*`, the normalisation rules and the prompts until misses are explained. Record the pitch number.
- Warm and commit the demo LLM cache (`data/llm_cache/`) so the stage demo is offline-safe. Set `RR_LLM_CACHE_DIR` and point it there for demo.
- **Commit 22:** `Tune thresholds and prompts against the answer key (X/Y found)`
- **Commit 23:** `Commit demo LLM cache for offline stage run`
- 🔒 **H18 freeze**. After this only bug fixes, each on a `fix/<what>` branch merged through a PR.

### Step 11 · Delivery (H18–H24)
- `README.md` gets the run steps and a "Folosirea AI" section required by the rules: AI tools used (Claude Code, Claude API Opus 5.5), libraries, which parts AI generated, and that the data is synthetic. CWR/DDEX is the next step.
- Deployment for the submission link: API on Render/Fly (`uvicorn`, `RR_OFFLINE=1` + committed cache) and web on Vercel (`RR_API_URL`). Record a backup video of the 3-screen flow.
- **Commit 24:** `Document AI usage, data, and deployment`
- **Commit 25+:** `Fix …`: post-freeze bugs only, each one through a `fix/*` branch and a PR into `main`.

---

## Plan B (cut in this order, never cut H8)
1. Map → `TerritoryBars` table sorted by € (it already exists).
2. Rezolvă → one perfect example (the template plus a cached Claude output for the demo song). Drop the zip, streaming and language toggle.
3. AI matching → fuzzy titles only (`match_with_llm` returns nothing, method `none`).

Extra cuts if needed: `/matches` page, Aurora background, drag-and-drop.

## Risks and mitigations
- **Data late at H4** → the generator (Step 1) unblocks the code; the teammate tunes it instead of writing CSVs by hand.
- **LLM latency or cost on every page view** → memoized analysis, one batched match call, disk cache, `RR_OFFLINE`.
- **Stage Wi-Fi / API down** → committed cache + template fallback + backup video.
- **Double-counted €** → the per-(song, territory) cap.
- **React Bits component not React 19 / RSC safe** → add `"use client"`; each component is isolated, so swap or drop it.

## Verification
- After each Python step: `pytest`. At H8: `python -m royaltyradar data/ --score` prints the headline, the territory table, the top 10 and "X din Y".
- API: `uvicorn royaltyradar.api:app --reload`, then `curl localhost:8000/api/overview | jq` (headline, by_territory, match_stats, score).
- Web: `cd web && npm run lint && npm run build`, then `scripts/dev.sh`. In the browser:
  1. Import the demo files and watch the stepper.
  2. The map shows countries coloured by €, with the hover tooltip and click-through.
  3. The top 10 is sorted by €.
  4. A song's detail page: Rezolvă streams a letter with the correct changes table.
  5. `/matches` shows Claude's reasons.
  6. Toggle OS reduced motion and check that the animations stop.
- Offline rehearsal: `RR_OFFLINE=1` with no API key. The whole flow still works from the cache or template.
- End to end: the score ≥ 90% of the planted errors; every miss explained in the commit message for Commit 22.
