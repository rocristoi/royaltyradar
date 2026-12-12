"use server";

import { refresh } from "next/cache";

import { ApiError, request } from "@/lib/api";
import type { ErrorType } from "@/lib/types";

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    if (e instanceof ApiError) return { ok: false, error: e.message };
    throw e;
  }
}

/** Step 6 · "Rezolvă": the correction text for one issue, written by Claude via the Python API. */
export async function resolveIssue(song_id: string, territory: string, error_type: ErrorType) {
  return run(() =>
    request<{ text: string }>("/api/resolve", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ song_id, territory, error_type }),
    }),
  );
}

export async function uploadDataset(_prev: ActionResult<Record<string, number>> | null, form: FormData) {
  const result = await run(async () => {
    const res = await request<{ counts: Record<string, number> }>("/api/dataset", { method: "POST", body: form });
    return res.counts;
  });
  if (result.ok) refresh();
  return result;
}

export async function resetDataset() {
  const result = await run(() => request<{ source: string }>("/api/dataset/reset", { method: "POST" }));
  if (result.ok) refresh();
  return result;
}
