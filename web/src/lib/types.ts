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
  | "wrong_writer";

export type MatchMethod = "isrc" | "iswc" | "title" | "llm" | "none";

export interface Issue {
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

export interface Overview {
  settings: {
    rate_eur_per_stream: number;
    rates: Record<string, number>;
    risk_missing_iswc: number;
    risk_title: number;
    model: string;
    fuzzy_high: number;
    fuzzy_low: number;
  };
  dataset: {
    source: string;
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
  counts: Record<string, number>;
  warnings: string[];
  match_stats: MatchStats | null;
  unmatched_streams: number;
  issue_count: number;
  total_eur: number;
  headline: string;
}

export interface MapShape {
  id: string;
  name: string;
  territory: string | null;
  d: string;
}

/** Country outlines projected on the server (lib/geo.ts); the client only draws them. */
export interface MapGeometry {
  width: number;
  height: number;
  shapes: MapShape[];
  labels: { territory: string; x: number; y: number }[];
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
  changes: ResolveChange[];
}
