"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(display-mode: standalone), (display-mode: window-controls-overlay)";

function subscribe(onChange: () => void) {
  const mq = matchMedia(QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function snapshot() {
  return matchMedia(QUERY).matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** True when the app runs installed (home screen / app window), not in a browser tab. */
export function useStandalone() {
  return useSyncExternalStore(subscribe, snapshot, () => false);
}

function subscribeMotion(onChange: () => void) {
  const mq = matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

export function useReducedMotion() {
  return useSyncExternalStore(
    subscribeMotion,
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}
