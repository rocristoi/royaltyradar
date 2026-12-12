"use client";

import { useSyncExternalStore } from "react";

/**
 * The publisher's own progress, kept on this device (localStorage), like the "sent" marks in requests.ts:
 * - ready: issues whose request is written and ready to send ("Fix", "Fix this", "Fix selected", "Mark as ready").
 *   Keys are issue_ids, which carry the dataset version: a new upload starts with nothing ready.
 * - checks: the user's answer on an AI decision the AI was not sure about ("Same song" / "Not the same").
 * The analysis API stays read-only.
 */

type Marks = Record<string, string>;

function store(name: string) {
  const listeners = new Set<() => void>();
  let cache: Marks | null = null;
  const EMPTY: Marks = {};
  const read = (): Marks => {
    if (cache) return cache;
    try {
      cache = JSON.parse(localStorage.getItem(name) ?? "{}") as Marks;
    } catch {
      cache = {};
    }
    return cache;
  };
  const write = (next: Marks) => {
    cache = next;
    try {
      localStorage.setItem(name, JSON.stringify(next));
    } catch {}
    listeners.forEach((l) => l());
  };
  const subscribe = (l: () => void) => {
    listeners.add(l);
    const onStorage = (e: StorageEvent) => {
      if (e.key !== name) return;
      cache = null;
      l();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(l);
      window.removeEventListener("storage", onStorage);
    };
  };
  return {
    use: () => useSyncExternalStore(subscribe, read, () => EMPTY),
    get: read,
    write,
  };
}

const ready = store("rr-ready-v1");
const checks = store("rr-checks-v1");

/** issue_id → ISO date it became ready. */
export const useReady = ready.use;
export const getReady = ready.get;

export function setReady(ids: string[], on: boolean) {
  const next = { ...ready.get() };
  const now = new Date().toISOString();
  for (const id of ids) {
    if (on) next[id] = now;
    else delete next[id];
  }
  ready.write(next);
}

/** Put a saved ready map back (Undo). */
export function restoreReady(snapshot: Marks) {
  ready.write({ ...snapshot });
}

/** A new analysis: nothing is ready yet. */
export function clearReady() {
  ready.write({});
}

/** item key → "yes" | "no". */
export const useChecks = checks.use;

export function setCheck(key: string, answer: "yes" | "no" | null) {
  const next = { ...checks.get() };
  if (answer) next[key] = answer;
  else delete next[key];
  checks.write(next);
}

export function restoreChecks(snapshot: Marks) {
  checks.write({ ...snapshot });
}
export const getChecks = checks.get;

/* ---------- where the Issues list was, to come back to it from a document (sessionStorage) ---------- */

export type ListState = { cc: string; q: string; sort: string; more: boolean; sel: string[]; y: number; t: number };
const LIST = "rr-list";

export function saveList(state: Omit<ListState, "t">) {
  try {
    sessionStorage.setItem(LIST, JSON.stringify({ ...state, t: Date.now() }));
  } catch {}
}

export function loadList(): ListState | null {
  try {
    return JSON.parse(sessionStorage.getItem(LIST) ?? "null") as ListState | null;
  } catch {
    return null;
  }
}

/** The total last shown on Issues, so it runs down from there after a fix (design: rr-seen). */
export function loadSeen(): { cc: string; left: number } | null {
  try {
    return JSON.parse(sessionStorage.getItem("rr-seen") ?? "null");
  } catch {
    return null;
  }
}
export function saveSeen(cc: string, left: number) {
  try {
    sessionStorage.setItem("rr-seen", JSON.stringify({ cc, left }));
  } catch {}
}

/** "Fix" on Issues: the document page says "ready" once, with Undo. */
export function flagNew(issueId: string) {
  try {
    sessionStorage.setItem("rr-new", issueId);
  } catch {}
}
export function takeNew(issueId: string): boolean {
  try {
    if (sessionStorage.getItem("rr-new") !== issueId) return false;
    sessionStorage.removeItem("rr-new");
    return true;
  } catch {
    return false;
  }
}

/** Leaving a document page: Issues puts its filter, search and scroll back if it opens right after (design: rr-back). */
export function markBack() {
  try {
    sessionStorage.setItem("rr-back", String(Date.now()));
  } catch {}
}
export function takeBack(): boolean {
  try {
    const at = Number(sessionStorage.getItem("rr-back") ?? 0);
    sessionStorage.removeItem("rr-back");
    return Date.now() - at < 4000;
  } catch {
    return false;
  }
}
