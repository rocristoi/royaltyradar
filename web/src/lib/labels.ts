import type { ErrorType, Severity } from "./types";

const LOCALE = "en-GB";
const eur = new Intl.NumberFormat(LOCALE, { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const eurPrecise = new Intl.NumberFormat(LOCALE, { style: "currency", currency: "EUR", maximumFractionDigits: 4 });
const int = new Intl.NumberFormat(LOCALE);

/** "€42,341" */
export const formatEur = (n: number) => eur.format(n);
/** "€0.004" */
export const formatRate = (n: number) => eurPrecise.format(n);
export const formatInt = (n: number) => int.format(n);

export const TERRITORY_NAMES: Record<string, string> = {
  RO: "Romania",
  DE: "Germany",
  TR: "Turkey",
  FR: "France",
};

/** Severity: always a shape and a word, never colour alone. Red = money stuck, orange = split, yellow = data. */
export const SEVERITY: Record<Severity, { label: string; hint: string; color: string }> = {
  red: { label: "Critical", hint: "not registered, money held", color: "var(--rr-critical)" },
  orange: { label: "Medium", hint: "wrong shares", color: "var(--rr-medium)" },
  yellow: { label: "Info", hint: "data differs", color: "var(--rr-info)" },
};

export const ERROR_TYPES: Record<ErrorType, string> = {
  unregistered: "Not registered",
  split_not_100: "Shares don't add up to 100%",
  split_mismatch: "Shares differ from catalog",
  title_mismatch: "Different title",
  missing_iswc: "Missing ISWC",
  wrong_writer: "Wrong writer or IPI",
};

/** Where each pipeline step lives, for the "pending" notice. */
export const PENDING_STEPS: Record<string, string> = {
  diagnose: "royaltyradar/diagnose.py · diagnose()",
  totals_by_territory: "royaltyradar/estimate.py · totals_by_territory()",
};

export const MATCH_METHODS: Record<string, string> = {
  isrc: "ISRC",
  iswc: "ISWC",
  title: "Similar title",
  llm: "Decided by AI",
  none: "Unmatched",
};

/** "12 Dec 2026" */
export const formatDate = (d: Date) => new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "short", year: "numeric" }).format(d);

export const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** "1 issue", "30 issues" */
export function plural(n: number, one: string, many: string) {
  return n === 1 ? `1 ${one}` : `${formatInt(n)} ${many}`;
}

const pctFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 2 });
/** "33.33%" */
export const formatPct = (n: number) => `${pctFormat.format(n)}%`;
