import type { Severity } from "./types";

const LOCALE = "en-GB";
const eur = new Intl.NumberFormat(LOCALE, { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const eurPrecise = new Intl.NumberFormat(LOCALE, { style: "currency", currency: "EUR", maximumFractionDigits: 4 });
const int = new Intl.NumberFormat(LOCALE);

/** "€42,341" */
export const formatEur = (n: number) => eur.format(n);
/** "€0.004" */
export const formatRate = (n: number) => eurPrecise.format(n);
export const formatInt = (n: number) => int.format(n);

/** Severity colours (the words live in messages/en.json under "severity"). Always paired with a shape. */
export const SEVERITY_COLOR: Record<Severity, string> = {
  red: "var(--rr-critical)",
  orange: "var(--rr-medium)",
  yellow: "var(--rr-info)",
};

/** Where each pipeline step lives, for the "pending" notice. */
export const PENDING_STEPS: Record<string, string> = {
  diagnose: "royaltyradar/diagnose.py · diagnose()",
  totals_by_territory: "royaltyradar/estimate.py · totals_by_territory()",
};

/** "12 Dec 2026" */
export const formatDate = (d: Date) => new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "short", year: "numeric" }).format(d);

export const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

const pctFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 2 });
/** "33.33%" */
export const formatPct = (n: number) => `${pctFormat.format(n)}%`;
