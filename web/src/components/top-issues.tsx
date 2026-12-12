"use client";

import { useRouter } from "next/navigation";
import type { CSSProperties } from "react";

import AnimatedList from "@/components/reactbits/AnimatedList";
import CountUp from "@/components/reactbits/CountUp";
import { SeverityIcon } from "@/components/ui";
import { ERROR_TYPES, SEVERITY, TERRITORY_NAMES } from "@/lib/labels";
import type { Issue } from "@/lib/types";
import { Flag } from "@/components/flag";

/** The ten issues worth the most money, one per row, in plain words. Enter or click opens the song. */
export function TopIssues({ issues }: { issues: Issue[] }) {
  const router = useRouter();
  const top = issues.slice(0, 10);

  return (
    <AnimatedList
      items={top.map((issue) => ({ id: `${issue.song_id}-${issue.territory}-${issue.error_type}`, title: issue.title }))}
      animation="slide"
      stagger={0.06}
      animateOnce
      enableArrowNavigation
      showGradients={false}
      frame={false}
      gap={8}
      width="100%"
      maxHeight="none"
      radius={12}
      accentColor="#338ced"
      itemClassName="px-4! py-3.5!"
      style={{ "--al-tile": "var(--surface)", "--al-tile-edge": "var(--border)" } as CSSProperties}
      onItemSelect={(_, i) => router.push(`/songs/${encodeURIComponent(top[i].song_id)}`)}
      renderItem={(_, i, selected) => {
        const issue = top[i];
        return (
          <div className="grid w-full grid-cols-[2rem_1fr_auto] items-center gap-4" data-selected={selected || undefined}>
            <span className="tabular text-center text-sm font-semibold text-muted">{i + 1}</span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className="truncate font-medium">{issue.title}</span>
                <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                  <SeverityIcon severity={issue.severity} size={10} />
                  {ERROR_TYPES[issue.error_type]} ·
                  <Flag code={issue.territory} size="xs" decorative />
                  {TERRITORY_NAMES[issue.territory] ?? issue.territory}
                </span>
              </div>
              <p className="mt-1 text-sm text-muted">{issue.note}</p>
            </div>
            <div className="text-right">
              <div className="tabular text-lg font-semibold">
                <CountUp to={Math.round(issue.blocked_eur)} separator="." suffix=" €" duration={1.2} delay={i * 0.06} />
              </div>
              <div className="text-xs text-muted">{SEVERITY[issue.severity].label}</div>
            </div>
          </div>
        );
      }}
    />
  );
}
