/**
 * Datele demo ale Royalty Radar — exact cele din design (catalog fictiv).
 * Toate numele sunt fictive. În producție, toate acestea vin din analiza reală (backend).
 */

export type Severity = "critical" | "medium" | "info";
export type CountryCode = "RO" | "DE" | "TR" | "FR";

/** Tarif mediu presupus pe ascultare (€). Ipoteză afișată deschis în UI. */
export const RATES: Record<CountryCode, number> = { RO: 0.0012, DE: 0.004, TR: 0.0015, FR: 0.0035 };

export const IMPORT_FILES = [
  { key: "catalog", name: "Catalog", description: "Your works and recordings: title, ISRC, ISWC, writers, shares.", file: "catalog_2026.csv", rows: 160,
    columns: ["title", "isrc", "iswc", "writer", "share"],
    preview: [
      ["Străzile Ne Țin Minte", "ROM3D2269164", "T-936.767.846-9", "Andrei Mărgineanu", "50"],
      ["Străzile Ne Țin Minte", "ROM3D2269164", "T-936.767.846-9", "Ioana Șerban", "50"],
      ["Hollow Skyline", "ROM3D2252297", "T-721.218.382-5", "Ilinca Sârbulescu", "100"],
      ["Mâini Reci Pe Volan", "ROA7K2302758", "T-631.691.672-8", "Ilinca Sârbulescu", "50"],
      ["Mâini Reci Pe Volan", "ROA7K2302758", "T-631.691.672-8", "Sorina Mățăuanu", "50"],
      ["Dansez Cu Umbra Ta", "ROA7K1992779", "T-677.641.645-0", "Radu Pâslaru", "100"],
      ["Oglinzi Fără Ramă", "ROM3D2287685", "T-521.209.849-3", "Radu Pâslaru", "70"],
      ["Oglinzi Fără Ramă", "ROM3D2287685", "T-521.209.849-3", "Tudor Belcin", "30"],
      ["Dor De Tine În Pixeli", "ROB2Q2161994", "T-867.043.303-6", "Darius Vârlan", "100"],
    ] },
  { key: "registrations", name: "Registrations", description: "What is on file at GEMA, MESAM, SACEM and UCMR-ADA.", file: "registrations.xlsx", rows: 387,
    columns: ["society", "title", "iswc", "writer"],
    preview: [
      ["GEMA", "Străzile Ne Țin Minte", "T-936.767.846-9", "Andrei Margineanu"],
      ["GEMA", "Străzile Ne Țin Minte", "T-936.767.846-9", "Ioana Șerban"],
      ["SACEM", "Străzile Ne Țin Minte", "T-936.767.846-9", "Andrei Mărgineanu"],
      ["SACEM", "Străzile Ne Țin Minte", "T-936.767.846-9", "Ioana Șerban"],
      ["UCMR-ADA", "Străzile Ne Țin Minte", "T-936.767.846-9", "Andrei Mărgineanu"],
      ["UCMR-ADA", "Străzile Ne Țin Minte", "T-936.767.846-9", "Ioana Șerban"],
      ["MESAM", "Străzile Ne Țin Minte", "T-936.767.846-9", "Andrei Mărgineanu"],
      ["MESAM", "Străzile Ne Țin Minte", "T-936.767.846-9", "Ioana Șerban"],
      ["SACEM", "Hollow Skyline", "T-721.218.382-5", "Ilinca Sârbulescu"],
    ] },
  { key: "streams", name: "Streams", description: "Reports from streaming platforms, by country.", file: "dsp_usage.csv", rows: 2400,
    columns: ["territory", "dsp", "title", "isrc", "streams"],
    preview: [
      ["DE", "Spotify", "Străzile Ne Țin Minte", "ROM3D2269164", "271768"],
      ["DE", "Spotify", "Hollow Skyline", "ROM3D2252297", "419890"],
      ["DE", "Spotify", "Mâini Reci Pe Volan", "ROA7K2302758", "316378"],
      ["FR", "Spotify", "Dansez Cu Umbra Ta", "ROA7K1992779", "271856"],
      ["DE", "Spotify", "Oglinzi Fără Ramă", "ROM3D2287685", "274395"],
      ["DE", "Spotify", "Dor De Tine În Pixeli", "ROB2Q2161994", "210924"],
      ["DE", "Spotify", "Wildfire Lullaby", "ROB2Q2461214", "313256"],
      ["DE", "Spotify", "Vară În Mansardă", "ROZ4V1932592", "288141"],
      ["DE", "Spotify", "Shadow Carousel", "ROM3D1958083", "309378"],
    ] },
] as const;

export const TOTAL_BLOCKED = 42341;
export const TOTAL_ISSUES = 30;

export const COUNTRIES = [
  { code: "DE", name: "Germany", org: "GEMA", blocked: 26268, issues: 11, share: 62 },
  { code: "TR", name: "Turkey", org: "MESAM", blocked: 10479, issues: 10, share: 25 },
  { code: "FR", name: "France", org: "SACEM", blocked: 5594, issues: 9, share: 13 },
] as const;
/** România (UCMR-ADA) = țara catalogului, referința. Rămâne gri pe hartă. */

/** Top 10 probleme, sortate după sumă. Primele 10 = 91% din suma blocată; celelalte 20 sunt sub 934 € fiecare. */
export const TOP_ISSUES: {
  rank: number; severity: Severity; title: string; country: CountryCode; org: string;
  streams: number | null; cause: string; blocked: number; note?: string; detail?: "diff" | "registration";
}[] = [
  { rank: 1, severity: "critical", title: "Hollow Skyline", country: "DE", org: "GEMA", streams: 2485800, cause: "Streamed in Germany (2,485,800 streams) but not registered with GEMA.", blocked: 9943, detail: "registration" },
  { rank: 2, severity: "critical", title: "Oglinzi Fără Ramă", country: "DE", org: "GEMA", streams: 1862921, cause: "Streamed in Germany (1,862,921 streams) but not registered with GEMA.", blocked: 7452 },
  { rank: 3, severity: "info", title: "Străzile Ne Țin Minte", country: "DE", org: "GEMA", streams: 2156232, cause: "Andrei Mărgineanu is listed without an IPI at GEMA.", blocked: 4312, note: "50%, Andrei’s share", detail: "diff" },
  { rank: 4, severity: "critical", title: "Dansez Cu Umbra Ta", country: "TR", org: "MESAM", streams: 2602147, cause: "Streamed in Turkey (2,602,147 streams) but not registered with MESAM.", blocked: 3903 },
  { rank: 5, severity: "critical", title: "Dor De Tine În Pixeli", country: "FR", org: "SACEM", streams: 1084467, cause: "Streamed in France (1,084,467 streams) but not registered with SACEM.", blocked: 3796 },
  { rank: 6, severity: "critical", title: "Mâini Reci Pe Volan", country: "TR", org: "MESAM", streams: 2227257, cause: "Streamed in Turkey (2,227,257 streams) but not registered with MESAM.", blocked: 3341 },
  { rank: 7, severity: "critical", title: "Wildfire Lullaby", country: "TR", org: "MESAM", streams: 1280170, cause: "Streamed in Turkey (1,280,170 streams) but not registered with MESAM.", blocked: 1920 },
  { rank: 8, severity: "critical", title: "Tăceri Pe Repeat", country: "DE", org: "GEMA", streams: 421077, cause: "Streamed in Germany (421,077 streams) but not registered with GEMA.", blocked: 1684 },
  { rank: 9, severity: "info", title: "Luna Peste Cartierul Nou", country: "DE", org: "GEMA", streams: null, cause: "Radu Pâslaru is listed without an IPI at GEMA.", blocked: 1428 },
  { rank: 10, severity: "info", title: "Fragile Fireworks", country: "TR", org: "MESAM", streams: null, cause: "Ioana Șerban is listed without an IPI at MESAM.", blocked: 934 },
];

/** Problemele 11–30, sub „See more” pe Probleme. Cauzele vin din answer_key.csv; sumele sunt valori de exemplu
 *  care dau totalurile pe țară (DE €26,268, TR €10,479, FR €5,594). Înlocuiește-le cu rezultatele reale. */
export const MORE_ISSUES: typeof TOP_ISSUES = [
  { rank: 11, severity: "medium", title: "Shadow Carousel", country: "DE", org: "GEMA", streams: null, cause: "Shares differ at GEMA: Darius Vârlan 70% instead of 60%, Vlad Țîrlea 30% instead of 40%.", blocked: 412 },
  { rank: 12, severity: "medium", title: "Satellite Kisses", country: "FR", org: "SACEM", streams: null, cause: "Shares differ at SACEM: Erik Dalgren 80% instead of 70%, Lena Holtzer 20% instead of 30%.", blocked: 388 },
  { rank: 13, severity: "info", title: "Ultimul Tramvai Spre Noi", country: "FR", org: "SACEM", streams: null, cause: "Ioana Șerban has a different IPI at SACEM (00219540942).", blocked: 331 },
  { rank: 14, severity: "info", title: "Cartierul Meu De Aur", country: "DE", org: "GEMA", streams: 79500, cause: "Reported as “Cartierul Meu De Aur - Remix 2024”, without an ISRC.", blocked: 318 },
  { rank: 15, severity: "info", title: "Rust And Roses", country: "FR", org: "SACEM", streams: null, cause: "Registered at SACEM without an ISWC.", blocked: 276 },
  { rank: 16, severity: "info", title: "Țărm De Hârtie", country: "DE", org: "GEMA", streams: 66000, cause: "Reported as “Țărm De Hârtie [Official Audio]”, without an ISRC.", blocked: 264 },
  { rank: 17, severity: "info", title: "Rochie De Fum", country: "FR", org: "SACEM", streams: null, cause: "Registered at SACEM without an ISWC.", blocked: 242 },
  { rank: 18, severity: "info", title: "Bilet Doar Dus Spre Mare", country: "DE", org: "GEMA", streams: 55250, cause: "Reported as “BILET DOAR DUS SPRE MARE (Radio Edit)”, without an ISRC.", blocked: 221 },
  { rank: 19, severity: "info", title: "Echoes In Chrome", country: "FR", org: "SACEM", streams: null, cause: "Registered at SACEM without an ISWC.", blocked: 207 },
  { rank: 20, severity: "info", title: "Somn Pe Marginea Lunii", country: "FR", org: "SACEM", streams: 48000, cause: "The platform report has no ISRC for this song.", blocked: 168 },
  { rank: 21, severity: "info", title: "Cerul Meu De Carton", country: "DE", org: "GEMA", streams: 37000, cause: "The platform report has no ISRC for this song.", blocked: 148 },
  { rank: 22, severity: "info", title: "Glass Highway", country: "FR", org: "SACEM", streams: 33429, cause: "The platform report has no ISRC for this song.", blocked: 117 },
  { rank: 23, severity: "medium", title: "Vară În Mansardă", country: "TR", org: "MESAM", streams: null, cause: "Shares differ at MESAM: Diana Ostafie 50% instead of 40%, Victor Albeanu 30% instead of 40%.", blocked: 96 },
  { rank: 24, severity: "medium", title: "Pași Pe Gheață Subțire", country: "DE", org: "GEMA", streams: null, cause: "Shares in your catalog add up to 95%, not 100%.", blocked: 86 },
  { rank: 25, severity: "info", title: "Orașul Nu Doarme Azi", country: "TR", org: "MESAM", streams: null, cause: "Registered at MESAM without an ISWC.", blocked: 74 },
  { rank: 26, severity: "medium", title: "Cerul Meu De Carton", country: "FR", org: "SACEM", streams: null, cause: "Shares in your catalog add up to 110%, not 100%.", blocked: 69 },
  { rank: 27, severity: "info", title: "Cartierul Meu De Aur", country: "TR", org: "MESAM", streams: 42000, cause: "Reported as “Cartierul Meu De Aur feat. Maelis”, without an ISRC.", blocked: 63 },
  { rank: 28, severity: "info", title: "Inimă De Asfalt Cald", country: "TR", org: "MESAM", streams: 38667, cause: "The platform report has no ISRC for this song.", blocked: 58 },
  { rank: 29, severity: "info", title: "Când Se Stinge Orașul", country: "TR", org: "MESAM", streams: 32667, cause: "The platform report has no ISRC for this song.", blocked: 49 },
  { rank: 30, severity: "medium", title: "Rochie De Fum", country: "TR", org: "MESAM", streams: null, cause: "Shares in your catalog add up to 90%, not 100%.", blocked: 41 },
];


/** Severitate: neînregistrată = critic; procente greșite = mediu; autor/IPI greșit, ISWC lipsă, titlu diferit = informativ. */

/** Detaliul piesei (diff catalog vs. GEMA) — „Străzile Ne Țin Minte”. */
export const TRACK_DETAIL = {
  title: "Străzile Ne Țin Minte",
  artist: "Maelis",
  isrc: "ROM3D2269164",
  iswc: "T-936.767.846-9",
  country: "DE" as CountryCode,
  org: "GEMA",
  streams: 2156232,
  blocked: 4312,
  blockedNote: "blocked at GEMA, Andrei’s share (50%)",
  summary: "At GEMA, Andrei Mărgineanu is listed without an IPI, and his name is spelled without the “ă”.",
  summaryWhy: "Without an IPI, GEMA cannot assign his 50% share, so the money stays unpaid.",
  /** status: null = identic; altfel textul badge-ului informativ. markChar = indexul literei diferite de evidențiat (în ambele coloane). */
  fields: [
    { field: "Title", catalog: "Străzile Ne Țin Minte", registered: "Străzile Ne Țin Minte", status: null },
    { field: "Artist", catalog: "Maelis", registered: "Maelis", status: null },
    { field: "ISWC", catalog: "T-936.767.846-9", registered: "T-936.767.846-9", status: null },
    { field: "Composer", catalog: "Andrei Mărgineanu", registered: "Andrei Margineanu", status: "Missing “ă”", markChar: 8 },
    { field: "Composer IPI", catalog: "00786579303", registered: null, status: "Missing IPI" },
    { field: "Lyricist", catalog: "Ioana Șerban", registered: "Ioana Șerban", status: null },
    { field: "Lyricist IPI", catalog: "00219540831", registered: "00219540831", status: null },
    { field: "Composer share", catalog: "50%", registered: "50%", status: null },
    { field: "Lyricist share", catalog: "50%", registered: "50%", status: null },
  ],
};

/** Documentul de corectură generat la „Rezolvă” (în engleză, pentru GEMA). */
export const CORRECTION_DOC = {
  ref: "RR-DE-0007",
  date: "12 Dec 2026",
  to: "GEMA, Work Registration",
  from: "Northbeat Publishing (fictitious)",
  subject: "Composer name and missing IPI: Străzile Ne Țin Minte",
  work: "ISWC T-936.767.846-9 / ISRC ROM3D2269164 / Maelis",
  issue: "The composer is registered as “Andrei Margineanu” (missing diacritic) and without an IPI number. His 50% share of royalties from 2,156,232 streams in Germany cannot be allocated.",
  correctValues: [
    { role: "Composer", name: "Andrei Mărgineanu", ipi: "00786579303", share: "50%" },
    { role: "Lyricist", name: "Ioana Șerban", ipi: "00219540831", share: "50%" },
  ],
  request: "Please correct the composer name to “Andrei Mărgineanu”, add the IPI above to the work registration, and release the royalties held for his share.",
};

/** Cererea de înregistrare (piesă neînregistrată, nu are diff) — „Hollow Skyline”. */
export const REGISTRATION_DOC = {
  ref: "RR-DE-0001",
  date: "12 Dec 2026",
  to: "GEMA, Work Registration",
  from: "Northbeat Publishing (fictitious)",
  subject: "Unregistered work: Hollow Skyline (DJ Orvan)",
  issue: "This work is not registered with GEMA. It received 2,485,800 streams in Germany in the reported period (Jul–Sep 2026), and the related royalties cannot be distributed until the work is registered.",
  work: { title: "Hollow Skyline", artist: "DJ Orvan", isrc: "ROM3D2252297", iswc: "T-721.218.382-5", territory: "Germany (GEMA)", period: "Jul–Sep 2026, 2,485,800 streams" },
  writers: [{ role: "Author", name: "Ilinca Sârbulescu", ipi: "00249827706", share: "100%" }],
  request: "Please register the work with the details above and allocate the royalties held for the streams reported in Germany.",
};

/**
 * Potriviri AI. Scorurile și motivele AI sunt valori de exemplu: aplicația le înlocuiește la rulare.
 * score: 0–100 doar pentru AI; null (cod sau titlu) → afișează „Exact”. catalog: null → „REJECTED”.
 */
export const MATCHES: { reported: string; source?: string; catalog: string | null; /** cea mai apropiată piesă, când AI nu a găsit potrivire */ closest?: string; method: "AI" | "CODE" | "TITLE"; score: number | null; why: string }[] = [
  { reported: "PARFUM DE VISINE VERZI (Radio Edit)", catalog: "Parfum De Vișine Verzi", method: "AI", score: 98, why: "Same title. Only the accents and “Radio Edit” are different." },
  { reported: "faded arcade (Extended Mix)", catalog: "Faded Arcade", method: "AI", score: 97, why: "Same title. “Extended Mix” is a longer version of the same work." },
  { reported: "Ne Vedem La Răsărit Târziu - Remix 2024", catalog: "Ne Vedem La Răsărit Târziu", method: "AI", score: 93, why: "A remix of the same work. The rest of the title is identical." },
  { reported: "Șapte Etaje De Dor feat. Ilka", catalog: "Șapte Etaje De Dor", method: "AI", score: 96, why: "Same title. Ilka is the artist in your catalog." },
  { reported: "Cherry Voltage [Official Audio]", catalog: "Cherry Voltage", method: "AI", score: 99, why: "Same title. “Official Audio” is only a label added by the platform." },
  { reported: "Străzile Ne Țin Minte Iar", catalog: null, closest: "Străzile Ne Țin Minte", method: "AI", score: 38, why: "Different title, different artist, not the same work." },
  { reported: "Velvet Static Dreams", catalog: null, closest: "Velvet Static", method: "AI", score: 41, why: "Looks like “Velvet Static”, but the extra word makes it a different title." },
  { reported: "COASTLINE FEVER", source: "No ISRC in the report", catalog: "Coastline Fever", method: "TITLE", score: null, why: "Same title once capital letters are ignored." },
  { reported: "Străzile Ne Țin Minte", source: "ISRC ROM3D2269164", catalog: "Străzile Ne Țin Minte", method: "CODE", score: null, why: "Same ISRC in both files." },
];

/** Sub scorul ăsta, omul are ultimul cuvânt: „Same song” / „Not the same”. Rândurile astea stau primele. */
export const SURE_SCORE = 95;

/**
 * Procente pe metode, din 2.400 de rânduri. Cod, titlu și AI sunt numărate în dsp_usage.csv (2.400 de rânduri);
 * toate cele 2.400 de rânduri își găsesc piesa în catalog.
 * range: partea din punctele globului care stă pentru metodă (<Globe share={range} />).
 */
export const MATCH_METHODS = [
  { key: "CODE", label: "By code", share: 93.5, range: [0, 0.935], rows: 2244, note: "Same ISRC in the report and in your catalog" },
  { key: "TITLE", label: "By title", share: 3.5, range: [0.935, 0.97], rows: 84, note: "Same title once the spelling is cleaned up" },
  { key: "AI", label: "By AI", share: 3, range: [0.97, 1], rows: 72, note: "Versions, remixes and different spellings" },
] as const;
