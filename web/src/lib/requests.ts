"use client";

import { useSyncExternalStore } from "react";

/**
 * The email address used for each society, typed once and reused for every request to it (localStorage).
 * Whether a request was sent lives in the outbox (lib/outbox.ts); what is ready to send, in lib/progress.ts.
 */

/** The fields that identify an issue for the API; issue_id holds the dataset version and the work. */
export type IssueRef = { issue_id: string; song_id: string; territory: string; error_type: string; work_id: string };

const EMAILS = "rr-society-emails-v1";

type Emails = Record<string, string>; // society -> address

const listeners = new Set<() => void>();
let cache: Emails | null = null;

function read(): Emails {
  if (cache) return cache;
  try {
    cache = JSON.parse(localStorage.getItem(EMAILS) ?? "{}") as Emails;
  } catch {
    cache = {};
  }
  return cache;
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== EMAILS) return;
    cache = null;
    l();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

export function useSocietyEmail(society: string): string {
  return useSyncExternalStore(subscribe, () => read()[society] ?? "", () => "");
}

export function setSocietyEmail(society: string, email: string) {
  const next = { ...read(), [society]: email.trim() };
  localStorage.setItem(EMAILS, JSON.stringify(next));
  cache = next;
  listeners.forEach((l) => l());
}
