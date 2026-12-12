"use client";

import { useSyncExternalStore } from "react";

import { formatDate } from "./labels";

const none = () => () => {};

/**
 * Today as "12 Dec 2026", read in the browser only. Reading the clock while the server prerenders the page
 * shell is refused by Next (Cache Components), so the server renders nothing and the browser fills it in.
 */
export function useToday(): string | null {
  return useSyncExternalStore(
    none,
    () => formatDate(new Date()),
    () => null,
  );
}
