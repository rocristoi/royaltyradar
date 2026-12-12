import "server-only";

import { getTranslations } from "next-intl/server";

import { LOCALE } from "@/i18n/request";

import type { IssueList, MatchList, Overview, Score, SongDetail, SongSummary } from "./types";

export const API_URL = process.env.RR_API_URL ?? "http://127.0.0.1:8000";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function detail(res: Response): Promise<string> {
  try {
    const body = await res.json();
    return typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
  } catch {
    return res.statusText;
  }
}

/** "The Python API is not responding at …", from messages/en.json. */
export async function unreachable() {
  const t = await getTranslations({ locale: LOCALE, namespace: "errors" });
  return t("apiUnreachable", { url: API_URL });
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, cache: "no-store" });
  } catch {
    throw new ApiError(await unreachable(), 503);
  }
  if (!res.ok) throw new ApiError(await detail(res), res.status);
  return res.json() as Promise<T>;
}

export const api = {
  overview: () => request<Overview>("/api/overview"),
  issues: (filters: { territory?: string; severity?: string; song_id?: string } = {}) => {
    const qs = new URLSearchParams(Object.entries(filters).filter((e): e is [string, string] => Boolean(e[1])));
    return request<IssueList>(`/api/issues${qs.size ? `?${qs}` : ""}`);
  },
  songs: () => request<{ songs: SongSummary[] }>("/api/songs"),
  song: (id: string) => request<SongDetail>(`/api/songs/${encodeURIComponent(id)}`),
  matches: (method?: string) => request<MatchList>(`/api/matches${method ? `?method=${encodeURIComponent(method)}` : ""}`),
  score: () => request<Score>("/api/score"),
};

/** Await an API call without throwing, so a page can show why it has no data. */
export async function attempt<T>(promise: Promise<T>): Promise<[T, null] | [null, ApiError]> {
  try {
    return [await promise, null];
  } catch (e) {
    if (e instanceof ApiError) return [null, e];
    throw e;
  }
}
