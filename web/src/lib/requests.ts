"use client";

import { useSyncExternalStore } from "react";

/**
 * What the publisher did with each request, kept on this device (localStorage):
 * which requests were sent, and the email address used for each society (typed once, reused).
 * The analysis API stays read-only; this is the user's own to-do state.
 */

/** issue_id already holds the dataset version and the work: a new upload never inherits "sent" marks. */
export type IssueRef = { issue_id: string; song_id: string; territory: string; error_type: string; work_id: string };
export const requestKey = (i: Pick<IssueRef, "issue_id">) => i.issue_id;

const SENT = "rr-sent-v2";
const EMAILS = "rr-society-emails-v1";

type Sent = Record<string, string>; // key -> ISO date
type Emails = Record<string, string>; // society -> address

function read<T>(name: string): T {
  try {
    return JSON.parse(localStorage.getItem(name) ?? "{}") as T;
  } catch {
    return {} as T;
  }
}

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
let sentCache: Sent | null = null;
let emailCache: Emails | null = null;

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === SENT || e.key === EMAILS) {
      sentCache = emailCache = null;
      l();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

const getSent = () => (sentCache ??= read<Sent>(SENT));
const getEmails = () => (emailCache ??= read<Emails>(EMAILS));
const EMPTY = {};

export function useSentMap(): Sent {
  return useSyncExternalStore(subscribe, getSent, () => EMPTY);
}

export function useSentAt(ref: IssueRef): string | null {
  return useSentMap()[requestKey(ref)] ?? null;
}

export function setSent(ref: IssueRef, sent: boolean) {
  const next = { ...getSent() };
  if (sent) next[requestKey(ref)] = new Date().toISOString();
  else delete next[requestKey(ref)];
  localStorage.setItem(SENT, JSON.stringify(next));
  sentCache = next;
  emit();
}

export function useSocietyEmail(society: string): string {
  return useSyncExternalStore(subscribe, () => getEmails()[society] ?? "", () => "");
}

export function setSocietyEmail(society: string, email: string) {
  const next = { ...getEmails(), [society]: email.trim() };
  localStorage.setItem(EMAILS, JSON.stringify(next));
  emailCache = next;
  emit();
}
