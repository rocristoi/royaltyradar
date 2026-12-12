import type { CSSProperties, ReactNode } from "react";

import SpotlightCard from "@/components/reactbits/SpotlightCard";

import { PENDING_STEPS, SEVERITY } from "@/lib/labels";
import type { Severity } from "@/lib/types";

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions}
    </header>
  );
}

export function Card({ title, actions, children, className = "" }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-border bg-surface ${className}`}>
      {(title || actions) && (
        <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-3.5">
          <h2 className="text-sm font-medium">{title}</h2>
          {actions}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

/** A headline number. The spotlight follows the pointer (React Bits); reduced motion turns it off. */
export function StatTile({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <SpotlightCard
      className="rounded-xl! px-5! py-4!"
      spotlightColor="rgba(51, 140, 237, 0.22)"
      style={{ "--spotlight-card-surface": "var(--surface)", "--spotlight-card-border": "var(--border)" } as CSSProperties}
    >
      <div className="text-xs font-medium uppercase tracking-wide text-muted">{label}</div>
      <div className="tabular mt-2 text-3xl font-semibold tracking-tight">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </SpotlightCard>
  );
}

export function Notice({ tone = "info", title, children }: { tone?: "info" | "error"; title: string; children?: ReactNode }) {
  const color = tone === "error" ? "var(--critical)" : "var(--series)";
  return (
    <div className="rounded-xl border border-border bg-surface px-5 py-4" style={{ borderLeft: `3px solid ${color}` }}>
      <p className="text-sm font-medium">{title}</p>
      {children && <div className="mt-1 text-sm text-muted">{children}</div>}
    </div>
  );
}

export function PendingNotice({ step }: { step: string }) {
  return (
    <Notice title="Analiza nu rulează încă">
      Următorul pas de implementat: <Code>{PENDING_STEPS[step] ?? step}</Code>. Datele sunt încărcate; cifrele apar aici
      imediat ce pasul întoarce rezultate.
    </Notice>
  );
}

export function ApiDown({ message }: { message: string }) {
  return (
    <Notice tone="error" title="Nu pot citi datele">
      {message} Pornește API-ul: <Code>uvicorn royaltyradar.api:app --reload</Code>
    </Notice>
  );
}

export function Code({ children }: { children: ReactNode }) {
  return <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[0.8em] text-text">{children}</code>;
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-surface-2 ${className}`} />;
}

/** Severity is never color alone: each level has its own shape and a label. */
export function SeverityIcon({ severity, size = 12 }: { severity: Severity; size?: number }) {
  const color = SEVERITY[severity].color;
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden className="shrink-0">
      {severity === "red" && <polygon points="3.5,0.5 8.5,0.5 11.5,3.5 11.5,8.5 8.5,11.5 3.5,11.5 0.5,8.5 0.5,3.5" fill={color} />}
      {severity === "orange" && <polygon points="6,0.5 11.5,11 0.5,11" fill={color} />}
      {severity === "yellow" && <circle cx="6" cy="6" r="5.5" fill={color} />}
    </svg>
  );
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-text">
      <SeverityIcon severity={severity} />
      {SEVERITY[severity].label}
    </span>
  );
}

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="-mx-5 -my-5 overflow-x-auto">
      <table className="w-full text-left text-sm [&_td]:px-5 [&_td]:py-3 [&_th]:px-5 [&_th]:py-2.5 [&_th]:text-xs [&_th]:font-medium [&_th]:text-muted [&_tbody_tr]:border-t [&_tbody_tr]:border-border">
        {children}
      </table>
    </div>
  );
}
