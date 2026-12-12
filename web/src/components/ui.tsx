import { Grid } from "ldrs/react";
import "ldrs/react/Grid.css";
import { useTranslations } from "next-intl";
import { Suspense, type ReactNode } from "react";

import { PENDING_STEPS, SEVERITY_COLOR } from "@/lib/labels";
import type { Severity } from "@/lib/types";

/* ---------- loading ---------- */

const LOADER_SIZE = { sm: 18, md: 36, lg: 60 } as const;

/** The one loader in the app (ldrs Grid), in ink. */
export function Loader({ size = "md", label }: { size?: keyof typeof LOADER_SIZE; label?: string }) {
  const t = useTranslations("common");
  return (
    <span role="status" aria-label={label ?? t("loading")} className="inline-flex">
      <Grid size={LOADER_SIZE[size]} speed={1.5} color="#111110" />
    </span>
  );
}

/** Suspense fallback for a screen or a section: the loader, centred in the space the content will take. */
export function Fallback({ className = "min-h-[50vh]", label }: { className?: string; label?: string }) {
  return (
    <div className={`grid place-items-center ${className}`}>
      <Loader size="lg" label={label} />
    </div>
  );
}

/** Suspense whose loader waits ~300 ms before it shows, so fast loads never flash it. No fade on arrival (design). */
export function Loading({ fallback, children }: { fallback: ReactNode; children: ReactNode }) {
  return <Suspense fallback={<div className="loading-delayed">{fallback}</div>}>{children}</Suspense>;
}

/* ---------- severity ---------- */

/** Severity is never colour alone: Critical ▲, Medium ◆, Info ○. */
export function SeverityIcon({ severity, size = 13 }: { severity: Severity; size?: number }) {
  const color = SEVERITY_COLOR[severity];
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden className="shrink-0">
      {severity === "red" && <path d="M6 1.2 11.3 10.6H.7Z" fill={color} />}
      {severity === "orange" && <path d="M6 .8 11.2 6 6 11.2.8 6Z" fill={color} />}
      {severity === "yellow" && <circle cx="6" cy="6" r="4.4" fill="none" stroke={color} strokeWidth="1.6" />}
    </svg>
  );
}

/** A small badge: icon and text, transparent ground, 18 % ink outline. */
export function SeverityBadge({ severity, children }: { severity: Severity; children?: ReactNode }) {
  const t = useTranslations("severity");
  return (
    <span className="sev-badge" style={{ color: SEVERITY_COLOR[severity] }}>
      <SeverityIcon severity={severity} />
      {children ?? t(`${severity}.label`)}
    </span>
  );
}

/* ---------- notices ---------- */

export function Notice({ tone = "info", title, children }: { tone?: "info" | "error"; title: string; children?: ReactNode }) {
  return (
    <div role={tone === "error" ? "alert" : "status"} className="glass-card px-7 py-5">
      <p className="m-0 flex items-center gap-2.5 text-[15px] font-bold">
        {tone === "error" && <SeverityIcon severity="red" />}
        {title}
      </p>
      {children && <div className="mt-1.5 text-sm leading-relaxed text-gray">{children}</div>}
    </div>
  );
}

export function PendingNotice({ step }: { step: string }) {
  const t = useTranslations("notices");
  return (
    <Notice title={t("pendingTitle")}>
      {t.rich("pendingBody", { step: PENDING_STEPS[step] ?? step, code: (chunks) => <Code>{chunks}</Code> })}
    </Notice>
  );
}

export function ApiDown({ message }: { message: string }) {
  const t = useTranslations("notices");
  return (
    <Notice tone="error" title={t("apiDownTitle")}>
      {message} {t("apiDownStart")} <Code>uvicorn royaltyradar.api:app --reload</Code>
    </Notice>
  );
}

export function Code({ children }: { children: ReactNode }) {
  return <code className="rounded-doc bg-step-2 px-1.5 py-0.5 font-mono text-[0.85em] text-ink">{children}</code>;
}
