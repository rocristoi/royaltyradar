"use client";

import Link from "next/link";
import { useState } from "react";

import { formatEur, formatInt, TERRITORY_NAMES } from "@/lib/labels";

interface Row {
  territory: string;
  blocked_eur: number;
  issues: number;
}

/** Blocked € per territory: one series, sorted, a row per territory (zeros included). */
export function TerritoryBars({ rows }: { rows: Row[] }) {
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(...rows.map((r) => r.blocked_eur), 1);
  const total = rows.reduce((sum, r) => sum + r.blocked_eur, 0);

  return (
    <ul className="space-y-1" onMouseLeave={() => setHover(null)}>
      {rows.map((row) => {
        const pct = (row.blocked_eur / max) * 100;
        const share = total ? Math.round((row.blocked_eur / total) * 100) : 0;
        const active = hover === row.territory;
        return (
          <li key={row.territory} className="relative">
            <Link
              href={`/issues?territory=${row.territory}`}
              onMouseEnter={() => setHover(row.territory)}
              onFocus={() => setHover(row.territory)}
              onBlur={() => setHover(null)}
              className={`grid grid-cols-[7.5rem_1fr_6.5rem] items-center gap-4 rounded-lg px-2 py-2.5 outline-none transition-colors ${
                active ? "bg-surface-2" : ""
              }`}
            >
              <span className="text-sm">
                <span className="font-mono text-xs text-muted">{row.territory}</span>{" "}
                {TERRITORY_NAMES[row.territory] ?? row.territory}
              </span>
              <span className="relative h-5 border-l border-baseline">
                <span
                  className="absolute inset-y-0 left-0 rounded-r bg-series transition-[width] duration-500"
                  style={{ width: `${pct}%`, opacity: hover && !active ? 0.45 : 1 }}
                />
              </span>
              <span className="tabular text-right text-sm font-medium">{formatEur(row.blocked_eur)}</span>
            </Link>
            {active && (
              <div
                role="tooltip"
                className="pointer-events-none absolute -top-2 z-10 -translate-y-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-xs shadow-xl"
                style={{ left: `calc(8rem + ${Math.min(pct, 80)}% * 0.7)` }}
              >
                <div className="font-medium">{TERRITORY_NAMES[row.territory] ?? row.territory}</div>
                <div className="tabular mt-1 text-muted">
                  {formatEur(row.blocked_eur)} · {share}% din total
                </div>
                <div className="tabular text-muted">{formatInt(row.issues)} probleme</div>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
