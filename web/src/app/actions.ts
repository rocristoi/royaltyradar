"use server";

import { refresh, revalidatePath } from "next/cache";

import { ApiError, request } from "@/lib/api";
import type { ErrorType, ResolvePreview, UploadResult } from "@/lib/types";

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    if (e instanceof ApiError) return { ok: false, error: e.message };
    throw e;
  }
}

/** Step 6 · "Get request": document kind, recipient and the exact changes (instant; the letter streams separately). */
export async function previewResolve(song_id: string, territory: string, error_type: ErrorType, work_id: string, lang: string) {
  return run(() =>
    request<ResolvePreview>("/api/resolve/preview", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ song_id, territory, error_type, work_id, lang }),
    }),
  );
}

/** New data: every page the browser keeps (Activity, client cache) must read it again. */
function changed() {
  revalidatePath("/", "layout");
  refresh();
}

export async function uploadDataset(_prev: ActionResult<UploadResult> | null, form: FormData) {
  const result = await run(() => request<UploadResult>("/api/dataset", { method: "POST", body: form }));
  if (result.ok) changed();
  return result;
}

export async function resetDataset() {
  const result = await run(() => request<UploadResult>("/api/dataset/reset", { method: "POST" }));
  if (result.ok) changed();
  return result;
}
