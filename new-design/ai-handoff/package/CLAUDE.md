# Royalty Radar — predare design → cod

Aplicație web B2B pentru editurile muzicale (publisheri). Editura încarcă 3 fișiere: catalogul, înregistrările la organismele de colectare și rapoartele de ascultări. Aplicația potrivește piesele între țări (după cod, după titlu, iar cazurile neclare cu AI), arată câți bani din drepturi de autor sunt blocați pe fiecare țară și generează documentul de corectură gata de trimis.

Se prezintă live la HACKSTAGE 2026. Trebuie să arate ca un produs real, nu ca un dashboard generic.

**Versiunea curentă (12.12.2026): temă albă, interfață în engleză.** Dacă ai început deja integrarea pe varianta neagră, în română, vezi „Ce s-a schimbat” de mai jos.

**Stack țintă:** Next.js (App Router) + Tailwind v4 + TypeScript. Backendul (Python, FastAPI) e separat; acest pachet acoperă doar frontendul.

## Ce s-a schimbat față de varianta neagră
- Tokeni redenumiți: `--rr-black` → `--rr-white` (fundal), `--rr-bone` → `--rr-ink` (text). Clasele: `bg-black` → `bg-white`, `text-bone` → `text-ink`. Toate celelalte culori au valori noi, cu același nume.
- `glass-button` e acum negru și își setează singur textul alb (scoate `text-black` de pe butoane).
- Documentele generate: hârtie albă cu contur de 1 px cerneală.
- Nav: secțiunile sunt chip-uri separate (gri `#F1F1EE`); cea activă e cerneală cu text alb, puțin mai mare, și își împinge vecinele când o alegi. Bara e o pastilă compactă, pe centru, fixă sus la derulare: un cerc portocaliu (loc pentru logo) și cele 4 chip-uri. Fără numele aplicației și fără textul din dreapta.
- Import: titlul se suprapune peste glob, iar cardurile încep mai sus, ca să se vadă fără derulare. Textul hero nu mai are cadru (fără contur și fără colțuri): titlul, valoarea „Countries checked” și paragraful stau direct pe pagină, aliniate la marginea de 32 px, ca și cardurile. Globul iese în sus, în jos și spre dreapta, pe sub nav și sub carduri. Cele 3 fișiere sunt un acordeon (`UploadAccordion`), din sticlă mată, prin care se vede globul, cu colțuri de 32 px.
- Paginile interioare (Hartă, Probleme, Piesă, Înregistrare, Potriviri) urmează logica de pe Import: fără cadre cu colțuri, titlu uriaș peste o grafică, carduri de sticlă mată cu rază 32 px. Harta oglindește Import: suma uriașă în dreapta, globul în stânga, 3 carduri de țară. Același glob stă pe toate paginile: la dreapta pe Import, la stânga pe Hartă, la mijloc pe Probleme, Piesă și Înregistrare, întreg în dreapta sus pe Potriviri. Harta plată nu se mai folosește.
- Cursorul personalizat (crom negru) a fost scos de tot: rămâne cursorul normal al sistemului. Nu-l readuce.
- Trecerea între pagini: pagina nouă intră din dreapta și o împinge pe cea veche spre stânga (înapoi, invers). Un singur glob trece prin toate paginile, fără estompare (vezi „Mișcare”, punctele 2 și 8).
- Globul de pe Import e portocaliu și folosește un set nou, mai des (`globe-dense.json`). Valoarea „Countries checked” stă în stânga, deasupra titlului.
- `globe-fill.json` ține doar de harta plată, care nu mai apare pe nicio pagină. Se poate scoate împreună cu modul `sequence`.
- Textul mic de peste glob are un fundal alb cu margini moi (`.rr-clear` în `Nav.dc.html`), ca să se citească. Folosește-l la orice text sub 24 px pus peste puncte.
- Toate textele sunt în engleză; `<html lang="en">`.
- Numere în format englezesc: `€42,341`, `€0.004`, `2,485,800`. Simbolul € stă în față. `formatEUR` întoarce acum și simbolul.
- Date fără ambiguitate: `12 Dec 2026`.
- Metodele din `MATCHES` sunt `"AI" | "CODE" | "TITLE"`.
- Fișierele de design și-au păstrat numele în română; rutele propuse sunt în engleză.

## Ce e în pachet

| Cale | Ce e |
|---|---|
| `design/screens/*.dc.html` | **Sursa de adevăr vizuală.** Fiecare ecran, exact cum a fost aprobat. Citește-le înainte să implementezi un ecran. |
| `design/screens/canvas.json` | Indexul canvasului de design (ordinea ecranelor, dimensiuni). Doar referință. |
| `src/app/globals.css` | Tokenii ca variabile CSS + `@theme` pentru Tailwind v4 + utilitarele `font-display`, `readout`, `glass-nav`, `glass-button`, `glass-panel`. |
| `src/app/layout.tsx` | Archivo prin `next/font`, cu axa de lățime (`wdth`). |
| `src/components/globe/globe-engine.ts` | Globul din puncte, port 1:1 din design (WebGL, cu canvas 2D ca rezervă; fără dependențe). |
| `src/components/globe/Globe.tsx` | Componenta React pentru glob + `useMoneyCounter` + `formatEUR`. |
| `src/components/nav/Nav.tsx` | Bara de navigare completă, gata de pus în `layout.tsx`. |
| `src/components/nav/JellyNav.tsx`, `jelly-nav.css` | Chip-urile cu efect de jeleu, adaptate după JellyRadio (React Bits). Cer pachetul `motion`: `npm i motion`. |
| `src/components/upload/UploadAccordion.tsx`, `upload-accordion.css` | Cele 3 carduri de încărcare, cu drag & drop și selector de fișier. Datele de exemplu: `IMPORT_FILES` (`columns`, `preview`). Logica din AccordionGallery (React Bits), fără gsap. |
| `public/globe-dense.json` | Setul dens pentru globul de pe Import (138.470 de puncte uniforme, un bit pe punct: uscat/ocean). |
| `public/globe-fill.json` | Puncte în plus pentru harta plată: aceeași grilă, completată în afara Europei. |
| `public/globe-data.json` | Punctele globului (22.048 de puncte de uscat, generate din contururi reale de țări). |
| `src/data/demo.ts` | Toate datele demo, exact cele din design. |
| `src/data/issue-docs.ts` | Documentul fiecărei probleme, în afară de nr. 3 (care e în `demo.ts`). |

### Cum citești un `.dc.html`

Sunt fișiere HTML cu stiluri inline, în formatul editorului de design:
- `<x-dc>…</x-dc>` conține markupul; `<helmet>` are fonturile și CSS-ul comun al ecranului.
- `{{nume}}` = valoare calculată în `renderVals()` din scriptul de la final (`class Component extends DCLogic`).
- `<sc-if value="{{cond}}">` = randare condiționată; `<sc-for list="{{items}}" as="r">` = buclă.
- `<dc-import name="Nav" …>` = componentă din alt fișier (`Nav.dc.html`, `Glob.dc.html`).
- `onClick="{{handler}}"` = handler din `renderVals()`.

Traduce-le în componente React + clase Tailwind. Păstrează valorile (dimensiuni, spațieri, culori) exact; stilurile inline repetate devin utilitare sau componente.

## Ecrane și rute

| Fișier design | Rută propusă | Punct focal |
|---|---|---|
| `Main.dc.html` | `/` (Import) | Globul mare care se rotește lent + titlul „UPLOAD CATALOG”. Titlul: `font-size: max(72px, min(17vw, 24vh))`. Straturi: glob, apoi textul hero (fără cadru, `.hero-copy`), apoi cardurile; nav-ul deasupra (fix, `z-50`). Containerul paginii are `overflow: clip`, ca globul să nu adauge derulare pe orizontală. 3 carduri care se deschid (`UploadAccordion`); „Analyze” = buton principal de sticlă. „Analyze” citește fișierele 2,2 s: raza de radar face două ture pe glob (`scan`), rândurile se numără în titlu, cardurile se estompează, apoi Hartă. Fișier greșit: cardul spune de ce (`checkFile`); de văzut la `#wrong-type` și `#missing-column`. |
| `Harta.dc.html` | `/map` | Oglinda paginii Import: aceeași mărime de titlu, același glob, același rând de carduri, același buton în același colț, cu părțile inversate. „€42,341 BLOCKED” în dreapta, aliniat la dreapta, liber peste glob; globul în stânga (`view="map"`, `.globe-spot` la 20%). 3 carduri de sticlă, câte unul pe țară (nume, probleme, sumă, cea mai mare problemă, tarif). „See all 30 issues” în dreapta jos, ca „Analyze”. Stratul globului (`.hero-sky`) și mărimea lui sunt în `Glob.dc.html`. Cardurile sunt linkuri: arătat, unul aprinde țara pe glob (`hint`); apăsat, deschide Issues filtrat pe țara lui. Sumele scad cu ce e „Ready”. Fără bani blocați: `#empty`. |
| `Probleme.dc.html` | `/issues` | Aceeași structură și aceleași mărimi ca Import și Hartă. Globul la mijloc, în spatele titlului „30 ISSUES FOUND” (stânga) și al totalului €42,341 (dreapta, pe rândul al doilea); e rotit (`VIEWS.issues`) ca țările portocalii să se vadă deasupra sumei. Jos, în același colț, butonul principal „See AI matches”. Dedesubt, un card de sticlă cu toate cele 30, Hollow Skyline pe locul 1: filtru pe țară, bifă pe fiecare rând și „Select all”, „Fix selected (n)” (buton fantomă) și „Fix” pe fiecare rând, care deschide documentul piesei; la întoarcere rândul e „Ready”, lista e în același loc, iar „Ready” redeschide documentul. Primele 10 se văd, „See 20 smaller issues” le deschide pe restul (`MORE_ISSUES`). Titlul subliniat duce la aceeași pagină, fără să marcheze rândul. Filtrul pe țară schimbă titlul și suma și întoarce globul spre ea (`country`). Căutare (fără diacritice și majuscule), sortare după sumă, gravitate, țară sau titlu. Suma portocalie = încă blocat; sub ea, în negru, „ready to claim”. Când toate 30 sunt gata, butonul principal e „Finish”. Fără rezultate la căutare: „No match”. Fără probleme: `#empty`. |
| `Piesa.dc.html` | `/song/[id]` | Peste globul de pe Probleme, care stă pe loc: titlul uriaș și suma. Diff-ul catalog vs. organism într-un card de sticlă, cu litera diferită conturată; „Fix this” generează documentul de corectură (hârtie albă) în cardul din dreapta. Deschisă din „Fix”, pagina are documentul gata făcut. Doar problema nr. 3. Jos: „Fix next issue”, ca pe pagina documentelor. |
| `Inregistrare.dc.html` | `/registration/[id]` | Peste globul de pe Probleme, care stă pe loc: titlul uriaș și suma. Documentul celorlalte 29 de probleme (`src/data/issue-docs.ts`), lângă un card de sticlă cu ce diferă. Patru feluri: „Registration request” (piesă neînregistrată), „Correction request” (IPI, procente, ISWC), „Usage claim” (raport fără ISRC), „Share confirmation” (procentele din catalog nu dau 100%; merge la autori, nu la organism). Numărul problemei vine din `sessionStorage` (`rr-issue`); în aplicație vine din URL. Globul se întoarce spre țara piesei. Jos, „Fix next issue” deschide următorul document (întâi țara din filtru, `nextIssue`); la ultimul, „Finish”. „Undo” și „Not ready yet” scot problema din „Ready”; atunci butonul e „Mark as ready”. |
| `Potriviri.dc.html` | `/matches` | Aceeași structură ca Import și Hartă. „AI MATCHES” în stânga; globul întreg în dreapta sus. Punctele globului arată procentul ales: portocalii cele din cardul ales, gri restul. 3 carduri-buton (hover, focus sau atingere; cel ales rămâne ales, pornește „By AI”), cu cifra cardului ales în portocaliu. Apoi tabelul deciziilor și butonul „See all 30 issues”. Click pe un card filtrează și tabelul. Titlurile arată ce diferă (`compareTitles`): litera greșită în chenar, cuvintele în plus pe gri. Sub scorul 95 (`SURE_SCORE`) omul alege: „Same song” sau „Not the same”. |
| `Nav.dc.html` | componentă `<Nav active>` | Bara de navigare din sticlă, aceeași pe toate ecranele, fixă la 16 px de sus. Semnul negru (`.nav-logo`, din `logo/rr-mark-mono.svg`) duce la Import; foaia de brand cere ca în aplicație să fie mereu negru. Bara ocupă 92 px la începutul paginii, ca să nu acopere conținutul. |
| `Final.dc.html` | `/finish` | Pagina de final, oglinda paginii Import: globul portocaliu în dreapta, „€42,341 TO CLAIM” în negru, câte un card pe organism (scrisori, sumă, feluri) și un singur buton, „Download all 30 letters”. Arată doar ce e „Ready”. |
| `Mesaj.dc.html` | componentă `<Toast>` | Mesaj scurt jos, 8 s, cu „Undo” (`src/components/toast/`). |
| `Glob.dc.html` | componentă `<Globe>` | Deja portată în `src/components/globe/`. |
| `Secventa.dc.html` | — | Documentație: cele 4 cadre-cheie ale globului între Import și Hartă. |
| `Tokens.dc.html` | — | Documentație: tokeni, tipografie, componente, mișcare. |

**Fluxul demo:** Import → Analyze (raza de radar) → Map → un card de țară sau „See all 30 issues” → Issues → „Fix” → documentul → „Fix next issue” de câte ori vrei → înapoi la listă, unde suma blocată scade. „Select all” + „Fix selected” le termină pe toate → „Finish”. Separat, „See AI matches”.

**Layout:** paginile sunt pe toată lățimea ecranului (fără `max-width` pe container, margine laterală 32 px). Doar blocurile de text citit au `max-width`, ca liniile să rămână scurte.

## Reguli de design (obligatorii)

### Culori — paletă strictă, nimic altceva
- **Alb** `#FFFFFF` pentru fundal; trepte `#F7F7F5`, `#F1F1EE`, `#E7E7E3` pentru hover și rânduri evidențiate.
- **Cerneală** `#111110`: text, România pe glob, butonul principal, conturul documentelor generate (hârtie albă).
- **Gri** `#66645E` (text secundar, puncte inactive) și `#9A978F` (doar decor).
- **Portocaliu** `#F04E00` = **bani încă blocați**: sume în €, contorul, țările aprinse pe glob. **Banii gata de încasat sunt negri.** Excepții: procentul ales pe Potriviri (punctele globului și cifra cardului) și globul de pe Import și de pe pagina finală, unde începe și se termină drumul. Nimic altceva nu e portocaliu: nici butoane, nici accente, nici hover. Are 3,6:1 pe alb, deci se folosește doar la cifre de minimum 24 px bold.
- **Severitate**, doar în badge-uri mici, **mereu cu iconiță + text**: critic `#C8262B` (triunghi), mediu `#8A6A00` (romb), informativ `#4F6078` (cerc gol). Badge-ul are fundal transparent și contur cerneală 18%; fără fundaluri colorate.
- Liniile sunt cerneală cu opacitate (`--rr-line` 14%, `--rr-line-strong` 24%).

### Sticlă — doar aceste elemente, nicăieri altundeva
1. Bara de navigare (`glass-nav`, pastilă).
2. Butonul principal (`glass-button`, pastilă neagră lucioasă cu text alb): „Analyze”, „Fix this”, „See all 30 issues”, „See AI matches”, „Fix next issue”, „Mark as ready”, „Finish”, „Download all 30 letters”. Un singur buton principal pe ecran.
3. (Scos: panoul cifrei-erou de pe Hartă. Suma stă liber pe pagină.)
4. Cardurile de încărcare de pe Import (`UploadAccordion`): sticlă mată, puțin transparentă, ca globul să se vadă estompat prin ele. Alb 60% (`#F7F7F5`) închis, 72% deschis, 80% `#F1F1EE` la tragerea unui fișier; `backdrop-filter: blur(20px) saturate(140%)`; fără umbră. Tabelul din card se estompează cu `mask-image`, nu cu gradienturi albe, altfel apar benzi albe peste sticlă.
5. Cardurile de conținut de pe celelalte pagini (`.glass-card` în `Nav.dc.html`): același alb 66%, `blur(20px) saturate(140%)`, rază 32 px, contur cerneală 14%, fără umbră. Cardurile țărilor de pe Hartă, tabelul problemelor, diff-ul, procentele de pe Potriviri.

Restul e plat: alb, linii subțiri, text. Fără umbre pe carduri, fără glow, fără gradienturi decorative.

### Tipografie — Archivo, o singură familie
- Titluri și cifre: `font-display` (lățime 62%, grosime 900, majuscule, line-height 0.86).
- Text de interfață: Archivo la lățime normală, 13–22 px, gri sau cerneală.
- Coduri (ISRC, ISWC, IPI): același font, `tabular-nums`. Fără monospace.
- Toate cifrele din tabele, contoare și sume: `tabular-nums`.
- Majusculele apar doar la titlurile condensate și la valorile de pe margini (`readout`, 11 px, lățime 75%, +6% spațiere). Fără etichete cu majuscule peste tot.
- Format englezesc: € în față, virgulă la mii, punct la zecimale (€42,341, €0.004).

### Cadrul cu colțuri (scos)
Nu se mai folosește pe niciun ecran: obiectul principal stă liber peste grafică, iar conținutul în carduri de sticlă. Regula veche, pentru referință: obiectul principal al ecranului stă într-un cadru alb (excepție: Import, unde textul hero stă liber peste glob) cu border 1 px cerneală 10% și rază 4 px, cu:
- 4 colțuri în paranteză (24×24 px, la 16 px de margine, linie cerneală 55%);
- câte un reper scurt la mijlocul fiecărei laturi (10 px, cerneală 35%);
- valori mici pe margini (`readout`) care spun ceva util: dată, tarif, număr de fișiere. Niciodată decor.

Componenta `<Frame>` nu mai e necesară.

### Raze
**32 px pentru orice container** (carduri, cadre, panouri; tokenul `--rr-radius-container`, clasa `rounded-container`): aceeași curbă ca nav-ul (60 px înălțime) și butonul principal (64 px), ca toate colțurile ecranului să se potrivească. E standardul pentru tot designul și e aplicat pe toate ecranele.
4 px documentele generate (foaia de hârtie) · 6 px badge-uri · 999 px pastile (nav, butoane, chip-uri).

## Mișcare — doar aceste momente
1. **Globul se rotește** pe Import: 6°/s, continuu (`<Globe mode="spin" view="import" />`, într-un strat absolut cât toată lățimea paginii (`.hero-sky`, în `Glob.dc.html`); locul lui îl dă un element gol, `.globe-spot`. Mărimea lui depinde doar de fereastră (`--ball`), nu de titlu sau carduri; e tăiat la marginea de jos a cardurilor. Globul e portocaliu, des, trece pe sub titlu și e tăiat doar de marginea paginii; e desenat cu WebGL; pornește cu Europa și Africa în față).
2. **Globul pe Hartă** (`<Globe mode="spin" view="map" />`). Pornește portocaliu, se întoarce spre Europa în 1,7 s, iar portocaliul se scurge (0,25–1,6 s) din toate țările, mai puțin Germania, Turcia și Franța; România devine neagră. Etichetele apar de la 1,45 s, la câte 0,16 s; sub 1260 px lățime dispar, fiindcă titlul acoperă Europa. Apoi globul se leagănă încet, 3° în fiecare parte. Nu se mai desface în hartă plată. Reglajele: `VIEWS` și `EU` în `Glob.dc.html`, `VIEWS` și `EUROPE` în `globe-engine.ts`.
3. **Contorul** 0 → €42,341 între 0,35 s și 2 s, easeOutCubic (`useMoneyCounter`).
4. **Documentul apare** la „Fix this”: urcă 28 px în 0,7 s, apoi secțiunile intră la câte 0,15 s (`.rr-doc`, `.rr-doc-line` cu `animation-delay`).
5. **Chip-urile din nav** (`JellyNav`): la click, secțiunea aleasă crește cu 12% (întâi pe lățime, apoi pe înălțime), iar vecinele se dau la o parte; se așază în circa 0,4 s. Reglajele sunt constantele de la începutul fișierului. De la tastatură și la schimbările din afara barei („Analyze”, înapoi) trece direct în starea finală.
6. **Cardurile de pe Import** (`UploadAccordion`): cardul de sub cursor (sau cu focus) ocupă 56% din rând, celelalte se strâng și se estompează, în 0,6 s. Pornește deschis cardul fără fișier; după încărcare se deschide singur următorul gol. Sub 1140 px stau unul sub altul.
8. **Trecerea între pagini** (view transitions; regulile CSS sunt în `Nav.dc.html`, `Glob.dc.html`, `Main.dc.html`). Pagina nouă intră din dreapta și o împinge pe cea veche spre stânga, în 0,9 s, `cubic-bezier(0.65, 0, 0.35, 1)` (`--rr-swipe`, `--rr-swipe-ease`). Spre o pagină de mai devreme în flux (Import 0, Hartă 1, Probleme 2, Piesă și Înregistrare 3, Final 4, Potriviri 5) merge invers (`html.rr-back`). Bara (`rr-nav`) stă pe loc și arată direct secțiunea nouă.
   - **Un singur glob, pe toate paginile:** stratul globului (`.hero-sky`) are același nume peste tot (`rr-globe`) și aceeași cutie. Poza paginii vechi e ascunsă, globul paginii noi e viu de la primul cadru și pornește exact din poziția celui vechi, deci nu există estompare. Pagina spune unde ajunge globul printr-un element gol, `.globe-spot`: Import 80%, Hartă 20%, Probleme/Piesă/Înregistrare 50% din lățime, Potriviri un cerc în dreapta sus. Globul se mută și își schimbă mărimea pe aceeași curbă cu paginile, citind progresul tranziției din browser (`travel()`). Culorile și încotro privește sunt în `VIEWS`. Dacă globul paginii vechi era derulat în afara ecranului, intră odată cu pagina nouă.
   - **Predarea globului:** înainte de schimbarea paginii, aplicația trimite `window` evenimentul `rr:navigate` cu `{ from, to }` (browserul trimite `pageswap` între documente). Globul salvează în `sessionStorage` (`rr-globe-handoff`) locul, mărimea, rotirea, înclinarea, culorile și punctele aprinse; pagina următoare le citește o dată (valabile 4 s).
   - **În Next.js:** navigarea din aplicație (`router.push`, `<Link>`) se face în `document.startViewTransition(() => …)` (sau `<ViewTransition>` din React), cu `rr:navigate` trimis înainte. Regulile `::view-transition-*` merg în `globals.css`, numele pe elementele din pagini. `Globe.tsx` știe deja predarea și trecerea; pune-l într-un strat cu `view-transition-name: rr-globe`. Direcția alunecării nu e portată (vezi „De știut”).
   - **Procentul pe glob** (Potriviri): pagina scrie pe `.globe-spot` `data-share="de la până la"` (în React, `<Globe share={range} />`, din `MATCH_METHODS`). Fiecare punct are un număr fix între 0 și 1 și e aprins dacă pică în interval, deci 3% înseamnă cam 3% din puncte. Schimbarea pornește din mijlocul globului spre margini, în 0,9 s. Procentele mici au puncte mai mari, ca să se vadă.
   - **Ce stă peste glob** (titlul, cardurile) are `view-transition-class: rr-up rr-p-<pagina>` și un nume unic. Alunecă tot grupul, nu doar poza (Chrome păstrează pe grup blur-ul sticlei, deci dacă ar aluneca doar poza, ar rămâne în urmă un dreptunghi estompat). Ce pleacă: regula comună din `Nav.dc.html`; ce vine: regula din stilurile paginii noi (`:root::view-transition-group(*.rr-p-<pagina>)`), fiindcă doar ele sunt încărcate.
   - Fără view transitions (Firefox mai vechi), pagina se schimbă direct, iar globul trece singur în locul lui.

9. **Globul răspunde paginii.** Pagina scrie pe `.globe-spot`: `data-cc` (întoarce globul spre țară, 1,7 s; celelalte două devin gri), `data-hint` (aprinde țara arătată, fără întoarcere), `data-done` (cât din banii DE, TR, FR e gata: partea aceea din puncte devine gri, în circa 2 s), `data-scan` (raza). În React: `<Globe country hint done scan />`; `done` vine din `doneShare(ready)` în `src/data/progress.ts`.
10. **Globul se rotește cu mâna**, pe orice pagină: se trage de el, inclusiv de titlu; lăsat liber mai merge puțin, apoi revine singur. Pe touch, doar pe orizontală, ca pagina să se deruleze.
11. **Suma de pe Issues** coboară la noua valoare în 0,9 s după „Fix”, „Undo” sau schimbarea țării.
12. **De la un document la următorul** (aceeași pagină): conținutul vechi iese spre stânga, cel nou intră din dreapta (`rr-side-a`, `rr-side-b`).

Nimic altceva nu se mișcă. Fără fade-in pe secțiuni; cardurile care se pot apăsa își schimbă doar fundalul și conturul. Toate respectă `prefers-reduced-motion` (afișează direct starea finală).

## Componente de construit
`Nav` (gata), `Globe` (gata), `Toast` (gata, în `layout.tsx`), `GlassCard`, `Checkbox` (buton cu `role="checkbox"`, acceptă „mixed”), `IssueList` (selecție, „Fix selected”, „Fix” pe rând, „See more”), `Readout`, `GlassButton`, `GhostButton`, `SeverityBadge`, `MethodBadge` (AI = cerneală plin cu text alb; CODE și TITLE = contur gri), `RejectedBadge` („REJECTED”), `UploadAccordion` (gata), `CountryCard`, `IssueTable`, `DiffTable` (cu litera diferită conturată), `CorrectionDoc`, `RegistrationDoc`, `CountryFilterChips`.

## Ordine recomandată de implementare
1. `npm i motion`, apoi `globals.css`, `layout.tsx` (pune `<Nav />` aici, nu în pagini: dacă se remontează, animația nu se vede), butoanele. Verifică că fontul se încarcă cu axa `wdth` (altfel titlurile ies late și se rup).
2. Hartă (ecranul principal pentru juriu): `Globe` + contor + cardurile țărilor.
3. Import, cu navigare spre Hartă la „Analyze”.
4. Top probleme → Detaliul piesei → document; Cererea de înregistrare.
5. Potriviri AI.
6. Conectare la backend: înlocuiește `src/data/demo.ts` cu răspunsurile API, păstrând aceleași forme de date.

## De știut
- **Datele sunt fictive.** Niciun nume real de artist sau autor.
- **Problemele 11–30 au sume de exemplu** (`MORE_ISSUES`): cauzele vin din `answer_key.csv`, sumele dau totalurile pe țară. Pe ecran, când lista e deschisă, scrie „Amounts for issues 11 to 30 are sample values.” „Fix” deschide documentul; „Fix selected” marchează mai multe rânduri „Ready” fără să plece din pagină. Descărcările nu fac încă nimic. Ce e „Ready” ține până la încărcarea altor fișiere.
- **Ecranul AI matches are valori de exemplu** la scoruri și motive (`MATCHES`), ca ecranul să fie complet. Înlocuiește-le cu rezultatele reale, apoi scoate nota „Sample values…” din josul tabelului. Procentele (`MATCH_METHODS`) sunt numărate în `dsp_usage.csv`: 2.244 după cod, 84 după titlu, 72 cu AI, adică toate cele 2.400 de rânduri. Cele două decizii „REJECTED” din tabel sunt exemple, nu rânduri din fișier.
- **Scorul** apare doar la deciziile AI, cu o linie subțire dedesubt; la cod și titlu scrie „Exact”. Piesele respinse au badge-ul „REJECTED” în coloana catalogului și scorul în gri.
- **Limba:** toată interfața și documentele generate sunt în engleză simplă, pentru un public internațional. Titlurile pieselor și numele autorilor rămân cum sunt în catalog.
- **Pe telefon** (sub 820 px) tabelele de pe Issues și AI matches devin liste de carduri (`.rr-stack` în `Nav.dc.html`; așezarea celulelor, în fiecare pagină).
- **Starea din design** stă în `sessionStorage`: `rr-ready`, `rr-cc`, `rr-seen`, `rr-checks`, `rr-list`, `rr-issue`, `rr-fix`, `rr-new`, `rr-back`. „Analyze” o golește. În aplicație, primele patru vin din starea ei, nu din browser.
- **Accesibilitate:** focus vizibil (contur cerneală 2 px), zone de atingere de minimum 44 px, `aria-label` pe glob, severitatea niciodată doar prin culoare.
- **În `src/` lipsesc** alunecarea paginilor și direcția ei: sursa e `Nav.dc.html` (regulile `::view-transition-*` și `swipeDirection`).
- **Fontul condensat:** dacă axa de lățime nu se încarcă (de exemplu la export), titlurile ies late. Verifică pe Hartă și pe Top probleme că „30 ISSUES FOUND” și „€42,341” încap.
