import type { ErrorType, Issue, Overview, Severity } from "./types";

/** The countries whose money the globe lights, in the globe's order (components/globe/globe-engine.ts: OWING). */
export const GLOBE_COUNTRIES = ["DE", "TR", "FR"] as const;
export type GlobeCountry = (typeof GLOBE_COUNTRIES)[number];
export const isGlobeCountry = (c: string | null | undefined): c is GlobeCountry => (GLOBE_COUNTRIES as readonly string[]).includes(c ?? "");

/** An issue as the pages use it: its rank by money and its part of the country's blocked total. */
export interface IssueRow extends Issue {
  rank: number;
  /**
   * The issue's part of its country's total. The API combines issues of one song × country (a writer can be
   * missing from a split issue and a writer issue), so per-issue € can add up to more than the total. Amounts
   * here are scaled per country so they add up to the API's totals, and "still blocked" never goes below 0.
   */
  amount: number;
}

export function rankIssues(issues: Issue[], overview: Pick<Overview, "by_territory"> | null): IssueRow[] {
  const naive = new Map<string, number>();
  for (const i of issues) naive.set(i.territory, (naive.get(i.territory) ?? 0) + i.blocked_eur);
  const scale = (territory: string) => {
    const total = overview?.by_territory.find((r) => r.territory === territory)?.blocked_eur;
    const sum = naive.get(territory) ?? 0;
    return total === undefined || sum <= 0 ? 1 : total / sum;
  };
  return [...issues]
    .sort((a, b) => b.blocked_eur - a.blocked_eur || a.title.localeCompare(b.title))
    .map((i, n) => ({ ...i, rank: n + 1, amount: i.blocked_eur * scale(i.territory) }));
}

export const sum = (rows: Pick<IssueRow, "amount">[]) => rows.reduce((a, r) => a + r.amount, 0);

type Ready = Record<string, string>;
export const isReady = (ready: Ready, r: Pick<Issue, "issue_id">) => Boolean(ready[r.issue_id]);
export const blocked = (rows: IssueRow[], ready: Ready, cc?: string | null) => rows.filter((r) => !ready[r.issue_id] && (!cc || r.territory === cc));
export const claimable = (rows: IssueRow[], ready: Ready, cc?: string | null) => rows.filter((r) => ready[r.issue_id] && (!cc || r.territory === cc));

/** For <Globe done>: the part of each country's money that is ready to claim (a country owing nothing is done). */
export function doneShare(rows: IssueRow[], ready: Ready): number[] {
  return GLOBE_COUNTRIES.map((c) => {
    const all = sum(rows.filter((r) => r.territory === c));
    return all > 0 ? sum(claimable(rows, ready, c)) / all : 1;
  });
}

/** "Fix next issue": the same country first (the Issues filter), then the next by rank. undefined = all are ready. */
export function nextIssue(rows: IssueRow[], ready: Ready, current: IssueRow, cc?: string | null): IssueRow | undefined {
  const open = blocked(rows, ready).filter((r) => r.issue_id !== current.issue_id);
  const same = open.filter((r) => r.territory === cc);
  const pool = same.length ? same : open;
  return pool.find((r) => r.rank > current.rank) ?? pool[0];
}

/** Most severe first: critical, medium, info. */
export const SEVERITY_ORDER: Record<Severity, number> = { red: 0, orange: 1, yellow: 2 };

/**
 * The kind of letter each issue produces. Same mapping as royaltyradar/resolve.py (KINDS), so the counts on
 * Finish match the documents. Labels: messages/en.json, letterKinds.<kind>.
 */
export type LetterKind = "registration" | "share" | "identification" | "duplicate" | "update";
export const LETTER_KIND: Record<ErrorType, LetterKind> = {
  unregistered: "registration",
  split_not_100: "share",
  split_mismatch: "share",
  possibly_registered: "identification",
  duplicate_registration: "duplicate",
  title_mismatch: "update",
  missing_iswc: "update",
  wrong_writer: "update",
  iswc_mismatch: "update",
};
export const LETTER_KINDS: LetterKind[] = ["registration", "update", "share", "identification", "duplicate"];

/** Accents and capitals don't matter when searching ("Strazile" finds "Străzile"). */
export const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
