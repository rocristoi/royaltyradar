"use client";

import { useSyncExternalStore } from "react";

import type { TerritoryTotal } from "@/lib/types";

/**
 * What the one globe needs to know, shared between the server-fed data and the screens that sync to it
 * (the Hartă counter). A tiny external store: no context provider, no re-render of the layout.
 */
export type GlobeData = { rows: TerritoryTotal[]; total: number; key: string };

/** The globe → map sequence, in seconds from its start (eidanu's "Secvența glob → hartă"). */
export const SEQ = {
  turn: 1.4, // the globe eases onto Europe
  lights: [1.4, 1.9, 2.4], // countries light up, most money first
  light: 0.6,
  counter: [1.4, 3.4], // the € counter climbs
  unfold: [3.5, 5.0], // orthographic → flat
  labels: 5.0,
  done: 5.7,
} as const;

type State = {
  data: GlobeData | null;
  /** performance.now() when the sequence started; null when it is not playing. */
  start: number | null;
  /** The sequence for this dataset has already played: show the end state. */
  done: boolean;
};

let state: State = { data: null, start: null, done: false };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const globeStore = {
  get: () => state,
  set(patch: Partial<State>) {
    state = { ...state, ...patch };
    emit();
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

const SERVER: State = { data: null, start: null, done: false };

export function useGlobeState() {
  return useSyncExternalStore(globeStore.subscribe, globeStore.get, () => SERVER);
}

const PLAYED = "rr-globe-played";

export function playedFor(key: string) {
  try {
    return sessionStorage.getItem(PLAYED) === key;
  } catch {
    return false;
  }
}

export function markPlayed(key: string) {
  try {
    sessionStorage.setItem(PLAYED, key);
  } catch {
    // private mode: the sequence just plays again next time
  }
}
