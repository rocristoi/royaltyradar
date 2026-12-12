"use client";

import { useMemo, useSyncExternalStore } from "react";

/**
 * The demo outbox (royaltyradar/outbox.py), seen from the browser. It is the record of which
 * requests were sent: one store for the whole app, loaded once, kept live while anything is on
 * its way (queued → sending → delivered). Nothing here ever reaches a real mail server.
 */

// Mirrors OutboxMessage in royaltyradar/outbox.py. Keep the two in step.
export type OutboxStatus = "queued" | "sending" | "delivered" | "failed";
export type OutboxVia = "outbox" | "email_app";

export interface OutboxMessage {
  id: string;
  message_id: string;
  issue_id: string;
  song_id: string;
  title: string;
  territory: string;
  society: string;
  to: string;
  from_name: string;
  from_addr: string;
  subject: string;
  body: string;
  lang: string;
  /** "email_app": the user sent it from their own email app and only noted it here (no .eml). */
  via: OutboxVia;
  status: OutboxStatus;
  created_at: string;
  delivered_at: string | null;
  error: string | null;
}

/** Which issue a request answers: the fields the API needs to find it. */
export type OutboxIssue = { issue_id: string; song_id: string; territory: string; error_type: string; work_id: string };

export type OutboxResult = { ok: true; message: OutboxMessage } | { ok: false; error: string };

export const isPending = (m: Pick<OutboxMessage, "status">) => m.status === "queued" || m.status === "sending";

const POLL_MS = 1000;

let messages: OutboxMessage[] | null = null;
let loading: Promise<void> | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function set(next: OutboxMessage[]) {
  messages = next;
  emit();
  schedule();
}

/** Polls only while something is still on its way and someone is looking. */
function schedule() {
  if (timer || !listeners.size || !messages?.some(isPending)) return;
  timer = setTimeout(() => {
    timer = null;
    void load();
  }, POLL_MS);
}

async function errorText(res: Response) {
  const text = await res.text();
  try {
    const detail = JSON.parse(text).detail;
    return typeof detail === "string" ? detail : text || res.statusText;
  } catch {
    return text || res.statusText;
  }
}

function load(): Promise<void> {
  loading ??= (async () => {
    try {
      const res = await fetch("/api/outbox", { cache: "no-store" });
      if (res.ok) set(((await res.json()) as { messages: OutboxMessage[] }).messages);
      else if (messages === null) set([]);
    } catch {
      if (messages === null) set([]); // API down: nothing shows as sent; the next action retries
    } finally {
      loading = null;
    }
  })();
  return loading;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (messages === null) void load();
  else schedule();
  return () => {
    listeners.delete(listener);
    if (!listeners.size && timer) {
      clearTimeout(timer);
      timer = null;
    }
  };
}

/** Every message, newest first; null until the first load. */
export function useOutbox(): OutboxMessage[] | null {
  return useSyncExternalStore(
    subscribe,
    () => messages,
    () => null,
  );
}

/** The latest request sent for this issue (an email from the outbox wins over an "email app" note). */
export function useSentMessage(issueId: string): OutboxMessage | null {
  const all = useOutbox();
  return useMemo(() => {
    const mine = (all ?? []).filter((m) => m.issue_id === issueId && m.status !== "failed");
    return mine.find((m) => m.via === "outbox") ?? mine[0] ?? null;
  }, [all, issueId]);
}

/** issue_id → its latest sent request: for lists that show "Sent" on each row. */
export function useSentByIssue(): Map<string, OutboxMessage> {
  const all = useOutbox();
  return useMemo(() => {
    const map = new Map<string, OutboxMessage>();
    for (const m of all ?? []) if (m.status !== "failed" && !map.has(m.issue_id)) map.set(m.issue_id, m);
    return map;
  }, [all]);
}

async function post(issue: OutboxIssue, fields: { to: string; subject: string; body: string; lang: string; via: OutboxVia }): Promise<OutboxResult> {
  try {
    const res = await fetch("/api/outbox", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        song_id: issue.song_id,
        territory: issue.territory,
        error_type: issue.error_type,
        work_id: issue.work_id,
        ...fields,
      }),
    });
    if (!res.ok) return { ok: false, error: await errorText(res) };
    const message = (await res.json()) as OutboxMessage;
    set([message, ...(messages ?? []).filter((m) => m.id !== message.id)]);
    return { ok: true, message };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/** Composes the email on the server and queues it. What the user sees is what is sent. */
export function sendEmail(issue: OutboxIssue, email: { to: string; subject: string; body: string; lang: string }) {
  return post(issue, { ...email, via: "outbox" });
}

/** Notes a request the user sent from their own email app (so the issue shows as sent). */
export function markSentElsewhere(issue: OutboxIssue, email: { to: string; subject: string; body: string; lang: string }) {
  return post(issue, { ...email, via: "email_app" });
}

/** Undoes markSentElsewhere. An email sent from the outbox can't be unsent (the API answers 409). */
export async function removeNote(id: string): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch(`/api/outbox/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => null);
  if (!res?.ok) return { ok: false, error: res ? await errorText(res) : undefined };
  set((messages ?? []).filter((m) => m.id !== id));
  return { ok: true };
}

/** Empties the demo outbox (every issue shows as not sent again). */
export async function clearOutbox(): Promise<boolean> {
  const res = await fetch("/api/outbox", { method: "DELETE" }).catch(() => null);
  if (res?.ok) set([]);
  return Boolean(res?.ok);
}

/** Loose check before enabling Send; the API validates for real. */
export const looksLikeEmail = (s: string) => /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(s.trim());
