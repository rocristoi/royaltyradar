import type { ErrorType, Severity } from "./types";

const eur = new Intl.NumberFormat("ro-RO", { style: "currency", currency: "EUR", currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 });
const eurPrecise = new Intl.NumberFormat("ro-RO", { style: "currency", currency: "EUR", currencyDisplay: "narrowSymbol", maximumFractionDigits: 4 });
const int = new Intl.NumberFormat("ro-RO");

export const formatEur = (n: number) => eur.format(n);
export const formatRate = (n: number) => eurPrecise.format(n);
export const formatInt = (n: number) => int.format(n);

export const TERRITORY_NAMES: Record<string, string> = {
  RO: "România",
  DE: "Germania",
  TR: "Turcia",
  FR: "Franța",
};

/** Severity: always a shape and a word, never colour alone. Red = money stuck, orange = split, yellow = data. */
export const SEVERITY: Record<Severity, { label: string; hint: string; color: string }> = {
  red: { label: "Critic", hint: "neînregistrată, banii stau", color: "var(--rr-critical)" },
  orange: { label: "Mediu", hint: "procente greșite", color: "var(--rr-medium)" },
  yellow: { label: "Informativ", hint: "date diferite", color: "var(--rr-info)" },
};

export const ERROR_TYPES: Record<ErrorType, string> = {
  unregistered: "Neînregistrată",
  split_not_100: "Cotele nu dau 100%",
  split_mismatch: "Cote diferite de catalog",
  title_mismatch: "Titlu diferit",
  missing_iswc: "Lipsește ISWC",
  wrong_writer: "Autor sau IPI greșit",
};

/** Where each pipeline step lives, for the "pending" notice. */
export const PENDING_STEPS: Record<string, string> = {
  diagnose: "royaltyradar/diagnose.py · diagnose()",
  totals_by_territory: "royaltyradar/estimate.py · totals_by_territory()",
};

export const MATCH_METHODS: Record<string, string> = {
  isrc: "ISRC",
  iswc: "ISWC",
  title: "Titlu asemănător",
  llm: "Decis de AI",
  none: "Nepotrivit",
};

/** Romanian date, the way the app shows "today". */
export const formatDate = (d: Date) =>
  new Intl.DateTimeFormat("ro-RO", { day: "2-digit", month: "2-digit", year: "numeric" }).format(d);

export const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** Romanian counting: "1 problemă", "9 probleme", "30 de probleme". */
export function plural(n: number, one: string, many: string) {
  if (n === 1) return `1 ${one}`;
  const rest = n % 100;
  return `${formatInt(n)} ${rest === 0 || rest >= 20 ? "de " : ""}${many}`;
}

const pctFormat = new Intl.NumberFormat("ro-RO", { maximumFractionDigits: 2 });
/** "33,33%" */
export const formatPct = (n: number) => `${pctFormat.format(n)}%`;
