# Royalty Radar: design handoff

Written 12 Dec 2026 for the next AI (or person) who continues this design. Read this file first, then `package/CLAUDE.md` (the full design rules, in Romanian).

## 1. What this is

Royalty Radar is a B2B web app for music publishers. The publisher uploads 3 files (catalog, registrations at collecting societies, streaming reports). The app matches songs across countries, shows how much royalty money is blocked per country, and writes the correction document. It is demoed live at HACKSTAGE 2026, so it must look like a real product, not a generic dashboard.

**Scope: design only.** The user iterates on the design here. A colleague integrates it later, in Next.js (App Router) + Tailwind v4 + TypeScript. Do not start a backend or a full app unless the user asks.

## 2. Where things stand

| Area | State |
|---|---|
| Import (`Main.dc.html`) | **Being perfected now.** Not yet declared final by the user. |
| Nav | Redesigned; the same on every screen. The custom cursor was removed; the normal system cursor stays. |
| Map (`Harta.dc.html`) | **Rebuilt at the user's request** as a mirror of Import: amount on the right at title size, globe on the left, 3 country cards, button in the same corner. Not yet approved. |
| Issues, Song, Registration, AI matches | Redesigned with the Import logic: no frames, huge titles over a graphic, frosted 32 px cards. Issues and AI matches now use the exact structure and sizes of Import and Map. The same globe is on every page: centred on Issues, Song and Registration, whole in the top right on AI matches. Not yet approved. |

**The user's plan, in their words:** "we are now perfecting the main page (import) so later we can use the same logics to redesign the rest of the pages."

### Next steps
1. **Ask whether Import is approved.** Do not redesign other pages before that.
2. **Logo.** Placed in the nav: the all-ink mark from `logo/rr-mark-mono.svg`, as the brand sheet asks for inside the product. It replaced the orange placeholder circle. The version with the orange dot (`rr-mark-hero.svg`) is for outside the app.
3. **Then the other pages**, with what the user decides on Map.
4. **Sample data.** Row counts now match the CSVs (160, 387, 2,400; matching: 2,244 by code, 84 by title, 72 by AI). Still invented:
   - AI match scores and reasons are sample values (the screen says so).

## 3. How to run it

Needs only Python 3. From this folder:

```bash
python3 preview/build.py --serve
```

Then open http://localhost:4173. Edit a file in `package/design/screens/` and reload the page: it rebuilds each time. If the port is busy, put `PORT=4180 ` in front of the command.

Fonts come from Google Fonts, so you need internet. Without the condensed font the titles look wide and break.

No way to run it? `screenshots/` has every screen at 1440 px wide.

## 4. What is in this folder

| Path | What it is |
|---|---|
| `package/` | The design package: full copy as of 12 Dec 2026. **Work here.** |
| `package/design/screens/*.dc.html` | **The visual source of truth.** One file per screen. File names are Romanian: Final = finish page, Mesaj = toast, Harta = Map, Probleme = Issues, Piesa = Song, Inregistrare = Registration, Potriviri = AI matches, Glob = globe, Secventa = globe animation stages, Tokens = design system. |
| `package/src/` | React parts already built: nav, globe, upload cards, toast, title comparison and progress helpers (`data/title-diff.ts`, `data/progress.ts`), CSS tokens, demo data. Pages are **not** built in React. |
| `package/CLAUDE.md` | Full rules, routes, motion and component list (Romanian). |
| `preview/` | Local preview. `runtime.js` is a stand-in for the design editor's missing `support.js`. Never ship it. `site/` is generated. |
| `data/` | The CSVs behind the numbers. Fictional data. Read only. |
| `logo/`, `brand-identity/` | Logo files and brand sheet. |
| `screenshots/` | Current look of the 7 screens, plus two phone views and the radar moment. |

This is a copy. The original package is one level up, in `royalty-radar-design/`. Agree with the user on one place to work in, so the two do not drift apart.

## 5. Decisions the user has made

Do not undo these without asking.

- **White theme**, not black. All interface text in **simple English**. Song titles and writer names stay as they are. (The old black, Romanian version is in `Branding/royalty-radar-design.zip`, not included here.)
- **Import globe:** orange, dense dots, to the right and partly off screen, slowly rotating, not confined to the text frame. Made about 10% smaller in the last round.
- **Title "UPLOAD CATALOG":** large and overlapping the globe, but reduced once so the cards sit higher.
- **No frame around the Import hero text** (removed on request: no border, no corner marks). Title, "Countries checked" and the paragraph sit straight on the page, on the same 32 px edge as the cards.
- **Container corners are 32 px, design-wide**, the same curve as the nav (60 px tall) and the main button (64 px). Applied on Import only so far; when redesigning the other screens, move their frames and the Map glass panel to 32 px. Generated documents stay 4 px, like paper (confirm with the user when you get there).
- **3 upload cards are frosted glass**, a little see-through, so the globe shows through blurred. Their table fades use masks, not white gradients.
- **3 upload cards:** they follow the logic of the React Bits *AccordionGallery* (hover opens one, the others shrink and dim). They show file previews instead of photos. 3D tilt was left out because it hurts reading.
- **Map mirrors Import** (the user's request): the blocked amount is outside any container, same size as the Import title, on the right; one card per country; the button is the Import button in the same corner. The globe is the same size, on the left, and no longer unfolds into a flat map.
- **Nav:** only the 4 page buttons plus the logo on their left. Compact centred pill, fixed at the top while scrolling. No app name, no text on the right. The buttons use the React Bits *JellyRadio* motion.
- **Issues:** the hero is "30 issues found" with the total in orange (the user removed the single top issue from it; Hollow Skyline is row 1). All 30 issues in one card, with a checkbox per row, "Select all", "Fix selected (n)" (marks rows "Ready" in place) and "Fix" per row, which opens that song's document (Piesa for issue 3, Inregistrare for the other 29, data in `src/data/issue-docs.ts`) and leaves the row "Ready"; the first 10 show, "See 20 smaller issues" opens the rest. Amounts for 11–30 are sample values.
- **AI matches:** the globe's own dots show the percentage of the chosen card, in orange, the rest gray (the user's request; the old dot field is gone). The big quote card ("Different title, different artist…") was removed on request.
- **Cursor:** the custom chrome cursor was fully discarded. Do not bring it back.
- **Page transitions:** the new page slides in from the right and pushes the old one left (back: the other way); the nav stays. **One globe through all pages, no fade** (the user rejected the crossfade). While the pages slide a full window, the globe only moves to its next place: right on Import, left on Map, centred behind the title on Issues, whole and smaller in the top right on AI matches. From Import to Map it turns to Europe while the orange drains out of every country that owes nothing. Details: `package/CLAUDE.md`, "Mișcare" 2 and 8.
- **16 additions, all approved by the user** (they asked for the whole list): the country filter turns the globe; a radar beam and a row count after Analyze; the blocked total drops and "ready to claim" grows with each fix; a finish page (`Final.dc.html`); pointing at a row lights its country; Map cards open the filtered list; "Fix next issue" on every document; Undo messages (`Mesaj.dc.html`); AI matches cards filter the table; search and sort on Issues; card lists instead of tables on phones; differences marked in titles; "Same song / Not the same" for AI scores under 95; the globe can be dragged; the logo in the nav; error and empty states.

To look at the rare states: `Main.dc.html#wrong-type`, `Main.dc.html#missing-column`, `Probleme.dc.html#empty`, `Harta.dc.html#empty`.

## 6. Rules that are easy to break

- **Orange `#F04E00` means money that is still blocked. Money ready to claim is black.** Exceptions: the globe on Import and on the finish page, and the chosen percentage on AI matches (asked for by the user). No orange buttons, accents or hovers.
- **Glass only on:** the nav, the main button, the 3 upload cards on Import and the frosted content cards (`.glass-card`). One main button per screen.
- **One font:** Archivo. Titles at 62% width, weight 900, uppercase. Numbers use `tabular-nums`.
- **Number format:** €42,341, €0.004, 12 Dec 2026.
- **Motion:** only the moments listed in `package/CLAUDE.md`. Everything respects "reduce motion".
- **Severity** always has an icon and text, never colour alone.
- React Bits components are **adapted**, not pasted: our colours, real links, keyboard support, fewer dependencies. Keep the credit comments, and check the React Bits licence before commercial use.

## 7. Technical traps

- **Keep design and React in sync.** Nav, globe, upload cards and CSS tokens exist twice: in `design/screens/` and in `src/`. Change both, then update `CLAUDE.md` and `Tokens.dc.html` (which holds a copy of `globals.css`).
- **The globe's size does not depend on the title.** Its box (`.hero-sky`) and size (`--ball`, window size only) are in `Glob.dc.html`, shared by every page. A page places the globe with an empty `.globe-spot` element, and `view="import|map|issues|matches"` sets its colours and direction. Keep the box the same on every page, or the globe jumps. Only on AI matches does the size follow the hero's height.
- `.hero-sky` in `Main.dc.html` starts 200 px above the content. The nav keeps 92 px free at the top of each page.
- `.rr` on Import has `overflow: clip`. Using `hidden` instead can break fixed and sticky elements.
- The Import globe draws with WebGL because canvas 2D was too slow at that size (about 12 ms per frame, now about 2 ms). Canvas 2D remains as fallback.
- React needs one package: `npm i motion`.
- **Page transitions in the preview:** `preview/runtime.js` now changes pages inside one document (like the Next.js app will) and wraps the swap in `document.startViewTransition`. It also takes down the old page's components and its own `<helmet>` styles. Real page loads (cross-document view transitions) were aborted by the embedded browser in Claude ("Page already revealed"), so do not go back to plain links for testing.
- **A hidden browser pane skips view transitions.** Show the pane before testing, or the page just changes with no slide.
- **Not ported to React yet:** the page slide and its direction (`Nav.dc.html`: the `::view-transition-*` rules and `swipeDirection`). The shared globe is ported (`Globe.tsx`: `view`, `share`, `country`, `hint`, `done`, `scan`).

## 8. What was checked, and what was not

Checked:
- All 6 screens with the new nav, scrolled, at 1280 and 375 px wide.
- Import at 1920, 1440, 1280 and 820 px wide.
- Cards open by hover, click and keyboard; the next empty card opens after an upload.
- React parts pass type checking and build in a temporary Next.js app. The nav, globe and upload cards were seen running there. That app is not included.
- The 16 additions, at 1920, 1440, 1280, 1024, 820 and 375 px: fix, undo, next issue, fix selected, finish, search, sort, wrong files dropped on a card, reduced motion, no WebGL. The React versions ran in the temporary app.

Not checked:
- Dragging the globe with a finger.
- The Download buttons do nothing yet, on any page.
- A real phone, or Safari and Firefox.
- How smooth the motion feels on the demo computer.
- Import's hero has no React version yet, only the design file.

## 9. Working with this user

- Reply in the language of their latest message (they use Romanian and English).
- They give short visual feedback and expect you to make the change, look at the result yourself, and report briefly in plain words.
- They often paste a React Bits component and want its **logic** adapted to this design.
- Keep the scope to what was asked. Offer one clear next step.

## 10. Prompt to start the next AI

> Read HANDOFF.md, then package/CLAUDE.md. Run the preview and look at all 6 screens, or use screenshots/ if you cannot run it. This is design work only. Tell me in a few lines what you understood and what you would do next on the Import page. Do not change anything yet.
