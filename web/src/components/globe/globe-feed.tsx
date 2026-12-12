"use client";

import { useEffect } from "react";

import { globeStore, type GlobeData } from "@/components/globe/store";

/** Rendered by the server with fresh totals; hands them to the one globe without remounting it. */
export function GlobeFeed({ data }: { data: GlobeData | null }) {
  useEffect(() => {
    const current = globeStore.get().data;
    if (current?.key === data?.key) return;
    globeStore.set({ data });
  }, [data]);
  return null;
}
