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

export const SEVERITY: Record<Severity, { label: string; color: string }> = {
  red: { label: "Bani blocați", color: "var(--critical)" },
  orange: { label: "Împărțire greșită", color: "var(--serious)" },
  yellow: { label: "Date diferite", color: "var(--warning)" },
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
  llm: "Decis de Claude",
  none: "Nepotrivit",
};
