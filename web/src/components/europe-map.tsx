"use client";

import { motion, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { formatEur, formatInt, TERRITORY_NAMES } from "@/lib/labels";
import type { MapGeometry, TerritoryTotal } from "@/lib/types";

/**
 * Sequential blue, one hue (dataviz palette steps 650 -> 250). On the dark surface the
 * near-zero end recedes toward the background, so more € reads brighter.
 */
const RAMP = ["#0f4a96", "#1b64be", "#257de0", "#519ced", "#84b9f3"];

function fillFor(value: number, max: number) {
  if (value <= 0 || max <= 0) return "var(--surface-2)";
  return RAMP[Math.min(RAMP.length - 1, Math.floor((value / max) * RAMP.length))];
}

/** Blocked € per territory on a map of Europe. Click a country for its issues. */
export function EuropeMap({ geometry, rows }: { geometry: MapGeometry; rows: TerritoryTotal[] }) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [hover, setHover] = useState<string | null>(null);

  const byTerritory = Object.fromEntries(rows.map((r) => [r.territory, r]));
  const max = Math.max(0, ...rows.map((r) => r.blocked_eur));
  const total = rows.reduce((sum, r) => sum + r.blocked_eur, 0);
  const ranked = [...rows].filter((r) => r.blocked_eur > 0).sort((a, b) => b.blocked_eur - a.blocked_eur);
  const rank = Object.fromEntries(ranked.map((r, i) => [r.territory, i]));
  const top = ranked[0]?.territory;
  const labelAt = Object.fromEntries(geometry.labels.map((l) => [l.territory, l]));

  const open = (t: string) => router.push(`/issues?territory=${t}`);
  const hovered = hover ? byTerritory[hover] : null;
  const hoverLabel = hover ? labelAt[hover] : null;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${geometry.width} ${geometry.height}`}
        className="h-auto w-full"
        role="img"
        aria-label={`Hartă: bani blocați pe țări. ${ranked
          .map((r) => `${TERRITORY_NAMES[r.territory] ?? r.territory} ${formatEur(r.blocked_eur)}`)
          .join(", ")}.`}
        onMouseLeave={() => setHover(null)}
      >
        {/* Context: every other country, recessive. */}
        <g>
          {geometry.shapes
            .filter((s) => !s.territory)
            .map((s) => (
              <path key={s.id} d={s.d} fill="#1a1a1b" stroke="var(--grid)" strokeWidth={0.6} />
            ))}
        </g>

        {/* Our four territories, filled by blocked €. */}
        <g>
          {geometry.shapes
            .filter((s) => s.territory)
            .map((s) => {
              const t = s.territory!;
              const row = byTerritory[t];
              const value = row?.blocked_eur ?? 0;
              const active = hover === t;
              const dim = hover !== null && !active;
              return (
                <motion.path
                  key={s.id}
                  d={s.d}
                  role="link"
                  tabIndex={0}
                  aria-label={`${TERRITORY_NAMES[t] ?? t}: ${formatEur(value)} blocați. Vezi problemele.`}
                  className="cursor-pointer outline-none"
                  stroke={active ? "var(--text)" : "var(--bg)"}
                  strokeWidth={active ? 1.6 : 1}
                  initial={reduce ? false : { fill: "#1a1a1b" }}
                  animate={{ fill: fillFor(value, max), opacity: dim ? 0.55 : 1 }}
                  transition={{ fill: { duration: 0.9, delay: 0.25 + (rank[t] ?? 4) * 0.18 }, opacity: { duration: 0.15 } }}
                  onMouseEnter={() => setHover(t)}
                  onFocus={() => setHover(t)}
                  onBlur={() => setHover(null)}
                  onClick={() => open(t)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      open(t);
                    }
                  }}
                />
              );
            })}
        </g>

        {/* Radar ping on the country with the most money. */}
        {top && labelAt[top] && !reduce && (
          <g pointerEvents="none">
            {[0, 1].map((i) => (
              <motion.circle
                key={i}
                cx={labelAt[top].x}
                cy={labelAt[top].y}
                fill="none"
                stroke="var(--accent)"
                strokeWidth={1.5}
                initial={{ r: 8, opacity: 0.7 }}
                animate={{ r: 70, opacity: 0 }}
                transition={{ duration: 2.4, repeat: Infinity, delay: 1.2 + i * 1.2, ease: "easeOut" }}
              />
            ))}
          </g>
        )}

        {/* Direct labels: name + €, in text inks with a surface halo. */}
        <g pointerEvents="none" style={{ paintOrder: "stroke" }} stroke="var(--bg)" strokeWidth={6} strokeLinejoin="round">
          {geometry.labels.map(({ territory: t, x, y }) => {
            const value = byTerritory[t]?.blocked_eur ?? 0;
            return (
              <motion.g
                key={t}
                initial={reduce ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.6 + (rank[t] ?? 4) * 0.18 }}
              >
                <text x={x} y={y - 9} textAnchor="middle" fontSize={19} fill="var(--muted)">
                  {TERRITORY_NAMES[t] ?? t}
                </text>
                <text x={x} y={y + 19} textAnchor="middle" fontSize={26} fontWeight={600} fill="var(--text)" className="tabular">
                  {value > 0 ? formatEur(value) : "—"}
                </text>
              </motion.g>
            );
          })}
        </g>
      </svg>

      {hovered && hoverLabel && (
        <div
          role="tooltip"
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+28px)] rounded-lg border border-border bg-surface-2 px-3 py-2 text-xs shadow-xl"
          style={{ left: `${(hoverLabel.x / geometry.width) * 100}%`, top: `${(hoverLabel.y / geometry.height) * 100}%` }}
        >
          <div className="font-medium">{TERRITORY_NAMES[hovered.territory] ?? hovered.territory}</div>
          <div className="tabular mt-1 text-text">{formatEur(hovered.blocked_eur)}</div>
          <div className="tabular text-muted">
            {total ? Math.round((hovered.blocked_eur / total) * 100) : 0}% din total · {formatInt(hovered.issues)} probleme ·{" "}
            {formatInt(hovered.songs)} piese
          </div>
          <div className="mt-1 text-muted">Click pentru probleme →</div>
        </div>
      )}

      <Legend max={max} />
    </div>
  );
}

function Legend({ max }: { max: number }) {
  return (
    <div className="mt-3 flex items-center gap-3 text-xs text-muted" aria-hidden>
      <span className="tabular">0 €</span>
      <span className="flex gap-0.5">
        {RAMP.map((c) => (
          <span key={c} className="h-2.5 w-8 first:rounded-l last:rounded-r" style={{ background: c }} />
        ))}
      </span>
      <span className="tabular">{formatEur(max)}</span>
      <span className="ml-2">mai luminos = mai mulți bani blocați</span>
    </div>
  );
}
