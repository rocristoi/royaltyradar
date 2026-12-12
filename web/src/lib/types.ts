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

export interface Issue {
  song_id: string;
  title: string; // catalog title, added by /api/issues
  territory: string;
  error_type: ErrorType;
  severity: Severity;
  note: string;
  streams: number;
  missing_share_pct: number;
  blocked_eur: number;
}

export interface Overview {
  settings: {
    rate_eur_per_stream: number;
    model: string;
    fuzzy_high: number;
    fuzzy_low: number;
  };
  dataset: {
    source: string;
    counts: Record<"catalog" | "registrations" | "dsp_usage", number>;
    songs: number;
  };
  territories: string[];
  pending: string | null;
  total_eur: number;
  issue_count: number;
  by_territory: { territory: string; blocked_eur: number; issues: number }[];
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
}

export interface Writer {
  writer_name: string;
  writer_ipi: string;
  share_pct: string;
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
  territories: { territory: string; streams: number; registrations: Registration[] }[];
}
