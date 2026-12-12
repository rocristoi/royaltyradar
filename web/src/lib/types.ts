// Mirrors royaltyradar/api.py. Keep the two in step.

export const TERRITORIES = ["RO", "DE", "TR", "FR"] as const;
export type Territory = (typeof TERRITORIES)[number];

export type Severity = "red" | "orange" | "yellow";

export type ErrorType =
  | "unregistered"
  | "split_not_100"
  | "split_mismatch"
  | "title_mismatch"
  | "missing_iswc"
  | "wrong_writer"
  | "iswc_mismatch"
  | "duplicate_registration"
  | "possibly_registered";

export type MatchMethod = "isrc" | "iswc" | "title" | "ipi" | "llm" | "none";

export interface Issue {
  /** Unique per issue and per dataset (changes when another dataset is loaded): key client state on it. */
  issue_id: string;
  /** The registered work the issue is about ("" when there is none). */
  work_id: string;
  song_id: string;
  title: string; // catalog title
  territory: string;
  society: string;
  error_type: ErrorType;
  severity: Severity;
  note: string;
  streams: number;
  missing_share_pct: number;
  blocked_eur: number;
  match_method: MatchMethod | "";
  /** Catalog vs registered values; the shape depends on error_type (see diagnose.py). */
  evidence: Record<string, unknown>;
}

export type MatchStats = Record<"usage" | "registrations", Record<MatchMethod, number>>;

export interface Score {
  found: number;
  planted: number;
  text: string;
  by_type: Record<string, { found: number; planted: number }>;
  missed: [string, string, string][];
  extra: [string, string, string][];
}

/** The publisher using the app: the signed-in account, and the sender of every request. */
export interface Publisher {
  name: string;
  contact: string;
  role: string;
  city: string;
}

export interface Overview {
  publisher: Publisher;
  settings: {
    rate_eur_per_stream: number;
    rates: Record<string, number>;
    risk_missing_iswc: number;
    risk_title: number;
    risk_missing_ipi: number;
    risk_name: number;
    risk_duplicate: number;
    model: string;
    fuzzy_high: number;
    fuzzy_low: number;
  };
  dataset: {
    source: string;
    version: string;
    counts: Record<"catalog" | "registrations" | "dsp_usage", number>;
    songs: number;
    warnings: string[];
  };
  territories: string[];
  societies: Record<string, string>;
  pending: string | null;
  headline: string;
  total_eur: number;
  issue_count: number;
  by_territory: TerritoryTotal[];
  match_stats: MatchStats | null;
  unmatched_streams: number;
  score: Score | null;
}

export interface TerritoryTotal {
  territory: string;
  blocked_eur: number;
  issues: number;
  songs: number;
}

export interface IssueList {
  pending: string | null;
  issues: Issue[];
}

export interface SongSummary {
  song_id: string;
  title: string;
  artists: string;
  writers: number;
  issues: number;
  blocked_eur: number;
}

export interface Writer {
  writer_name: string;
  writer_ipi: string;
  share_pct: number | null;
}

export interface Registration extends Writer {
  territory: string;
  society: string;
  title: string;
  iswc: string;
}

export interface SongDetail {
  song: {
    song_id: string;
    title: string;
    artists: string;
    isrc: string;
    iswc: string;
    writers: Writer[];
  };
  territories: {
    territory: string;
    society: string;
    streams: number;
    usage: UsageLine[];
    registrations: Registration[];
  }[];
}

export interface UsageLine {
  title: string;
  version: string | null;
  dsps: string[];
  streams: number;
  isrc: string;
  match_method: MatchMethod;
  match_reason: string;
}

export interface MatchLink {
  kind: "usage" | "registration";
  item_id: string;
  territory: string;
  title: string;
  society: string | null;
  streams: number | null;
  song_id: string | null;
  song_title: string | null;
  match_method: MatchMethod;
  match_score: number;
  match_reason: string;
  candidates: { song_id: string; title: string; score: number }[];
}

export interface MatchList {
  pending: string | null;
  stats?: MatchStats;
  matches: MatchLink[];
}

export interface UploadResult {
  source: string;
  version: string;
  counts: Record<string, number>;
  warnings: string[];
  match_stats: MatchStats | null;
  unmatched_streams: number;
  issue_count: number;
  total_eur: number;
  headline: string;
}

export interface ResolveChange {
  field: string;
  registered: string;
  correct: string;
}

export interface ResolvePreview {
  kind: string;
  recipient: string;
  language: string;
  society_language: string;
  /** The society's demo outbox address (.example domain): pre-fills To. */
  recipient_email: string;
  changes: ResolveChange[];
}
