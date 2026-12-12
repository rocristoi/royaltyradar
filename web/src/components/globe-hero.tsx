"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useCallback, useState } from "react";

import { Flag } from "@/components/flag";
import { fillFor, Globe, RAMP } from "@/components/globe";
import { formatEur, formatInt, TERRITORY_NAMES } from "@/lib/labels";
import type { TerritoryTotal } from "@/lib/types";

/** Landing hero, centred: the headline, the globe, and the countries ranked by € under it. */
export function GlobeHero({ rows, societies, children }: { rows: TerritoryTotal[]; societies: Record<string, string>; children: ReactNode }) {
  const router = useRouter();
  const [focus, setFocus] = useState<string | null>(null);
  const ranked = [...rows].sort((a, b) => b.blocked_eur - a.blocked_eur);
  const max = Math.max(0, ...rows.map((r) => r.blocked_eur));
  const total = rows.reduce((s, r) => s + r.blocked_eur, 0);
  const open = useCallback((t: string) => router.push(`/issues?territory=${t}`), [router]);
  const hover = useCallback(() => {}, []); // the globe shows its own hover label; the cards drive focus

  return (
    <section className="flex flex-col items-center text-center">
      {children}

      <div className="relative mt-4 w-full max-w-5xl">
        <Globe rows={rows} focus={focus} onHover={hover} onOpen={open} />
      </div>

      <ul className="mt-2 grid w-full max-w-4xl grid-cols-2 gap-3 text-left md:grid-cols-4" onMouseLeave={() => setFocus(null)}>
        {ranked.map((r) => {
          const share = total ? Math.round((r.blocked_eur / total) * 100) : 0;
          const active = focus === r.territory;
          return (
            <li key={r.territory}>
              <Link
                href={`/issues?territory=${r.territory}`}
                onMouseEnter={() => setFocus(r.territory)}
                onFocus={() => setFocus(r.territory)}
                onBlur={() => setFocus(null)}
                className={`block rounded-xl border px-4 py-3 outline-none transition-colors ${
                  active ? "border-white/25 bg-surface-2" : "border-border bg-surface/60 hover:bg-surface-2"
                }`}
              >
                <span className="flex items-center gap-2 text-sm">
                  <Flag code={r.territory} size="md" decorative />
                  {TERRITORY_NAMES[r.territory] ?? r.territory}
                  <span className="ml-auto text-xs text-muted">{societies[r.territory] ?? ""}</span>
                </span>
                <span className="tabular mt-2 block text-lg font-semibold">{r.blocked_eur > 0 ? formatEur(r.blocked_eur) : "—"}</span>
                <span className="relative mt-2 block h-1 overflow-hidden rounded-full bg-surface-2">
                  <span
                    className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-700"
                    style={{ width: `${max ? (r.blocked_eur / max) * 100 : 0}%`, background: fillFor(r.blocked_eur, max) ?? "transparent" }}
                  />
                </span>
                <span className="tabular mt-1.5 block text-xs text-muted">
                  {r.blocked_eur > 0 ? `${share}% · ${formatInt(r.issues)} probleme` : "nimic blocat"}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="mt-4 flex items-center gap-3 text-xs text-muted" aria-hidden>
        <span className="flex gap-0.5">
          {RAMP.map((c) => (
            <span key={c} className="h-1.5 w-6 first:rounded-l-full last:rounded-r-full" style={{ background: c }} />
          ))}
        </span>
        mai luminos = mai mulți bani blocați · trage ca să rotești, rotița pentru zoom
      </div>
    </section>
  );
}
