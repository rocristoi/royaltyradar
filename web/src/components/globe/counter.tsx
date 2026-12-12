"use client";

import { useEffect, useState } from "react";

import { SEQ, useGlobeState } from "@/components/globe/store";
import { formatInt } from "@/lib/labels";

/**
 * The € figure on the map. While the globe plays its sequence the number climbs with the lights
 * (1,4 s → 3,4 s); otherwise it is the total. Same clock as the globe, so they never drift.
 */
export function MapCounter({ total }: { total: number }) {
  const { start, done } = useGlobeState();
  const target = Math.round(total);
  const [value, setValue] = useState<number | null>(null);

  useEffect(() => {
    if (start === null) return;
    let raf = 0;
    const [from, to] = SEQ.counter;
    const tick = () => {
      const e = (performance.now() - start) / 1000;
      const p = Math.max(0, Math.min(1, (e - from) / (to - from)));
      setValue(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [start, target]);

  const shown = done || start === null || value === null ? target : value;
  return (
    <>
      <span aria-hidden className="num">
        {formatInt(shown)} €
      </span>
      <span className="sr-only">{formatInt(target)} €</span>
    </>
  );
}
