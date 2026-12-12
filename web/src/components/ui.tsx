import { Grid } from "ldrs/react";
import "ldrs/react/Grid.css";
import { useTranslations } from "next-intl";
import { Suspense, type ReactNode } from "react";

import { formatEur, PENDING_STEPS, SEVERITY_COLOR } from "@/lib/labels";
import type { MatchMethod, Severity } from "@/lib/types";

/* ---------- loading ---------- */

const LOADER_SIZE = { sm: 18, md: 36, lg: 60 } as const;

/** The one loader in the app (ldrs Grid), in bone. */
export function Loader({ size = "md", label }: { size?: keyof typeof LOADER_SIZE; label?: string }) {
  const t = useTranslations("common");
  return (
    <span role="status" aria-label={label ?? t("loading")} className="inline-flex">
      <Grid size={LOADER_SIZE[size]} speed={1.5} color="#EFE7D6" />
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

/**
 * Suspense with manners: the loader waits ~300 ms before it fades in (fast loads never flash it),
 * and the content fades up when it arrives instead of popping in.
 */
export function Loading({ fallback, children }: { fallback: ReactNode; children: ReactNode }) {
  return (
    <Suspense fallback={<div className="loading-delayed">{fallback}</div>}>
      <div className="reveal">{children}</div>
    </Suspense>
  );
}

/* ---------- buttons (classes; the interactive wrappers are in controls.tsx) ---------- */

export type ButtonVariant = "primary" | "secondary" | "quiet";
export type ButtonSize = "md" | "lg";

/** One primary button per screen: a flat bone capsule. Secondary is an outline, quiet is an underlined word. */
export function buttonClass(variant: ButtonVariant = "secondary", size: ButtonSize = "md", extra = "") {
  const base = "press inline-flex items-center justify-center gap-2.5 whitespace-nowrap outline-offset-4 disabled:cursor-not-allowed";
  const v = {
    primary:
      "rounded-full bg-bone font-label text-black hover:bg-[#f7f1e4] disabled:border disabled:border-line-strong disabled:bg-transparent disabled:text-gray",
    secondary:
      "rounded-doc border border-line-strong font-label text-bone hover:border-bone/60 hover:bg-step-1 disabled:text-gray disabled:hover:border-line-strong",
    quiet: "text-sm font-semibold text-bone underline decoration-gray-dim underline-offset-4 hover:decoration-bone",
  }[variant];
  const s =
    variant === "quiet"
      ? "min-h-11"
      : {
          md: variant === "primary" ? "h-12 px-6 text-[15px]" : "h-11 px-4 text-sm",
          lg: "h-14 px-8 text-[17px] md:h-16 md:px-11 md:text-xl",
        }[size];
  return `${base} ${v} ${s} ${extra}`;
}

/* ---------- type ---------- */

export function ScreenTitle({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <h1 className={`font-display text-screen m-0 text-balance ${className}`}>{children}</h1>;
}

/** A section: a rule on top, a condensed title, an optional aside on the right. No box. */
export function Section({
  title,
  aside,
  children,
  className = "",
  label,
}: {
  title?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
  label?: string;
}) {
  return (
    <section aria-label={label} className={`border-t border-line pt-6 ${className}`}>
      {(title || aside) && (
        <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          {title && <h2 className="font-display text-section m-0">{title}</h2>}
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

/** Inline metadata: "Maelis · ISWC T-… · ISRC …". The first item is the emphasised one. */
export function Meta({ items, className = "" }: { items: ReactNode[]; className?: string }) {
  return (
    <p className={`num m-0 flex flex-wrap gap-x-6 gap-y-1.5 text-[13px] text-gray md:text-sm ${className}`}>
      {items.filter(Boolean).map((item, i) => (
        <span key={i} className={i === 0 ? "font-bold text-bone" : ""}>
          {item}
        </span>
      ))}
    </p>
  );
}

/** Money is orange, condensed and tabular. Nothing else is orange. */
export function Money({ value, className = "" }: { value: number; className?: string }) {
  return <span className={`font-display num whitespace-nowrap text-money ${className}`}>{formatEur(value)}</span>;
}

/* ---------- severity and match method ---------- */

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

export function SeverityBadge({ severity, children }: { severity: Severity; children?: ReactNode }) {
  const t = useTranslations("severity");
  return (
    <span
      className="inline-flex h-7 items-center gap-2 whitespace-nowrap rounded-doc border border-line-strong/80 pr-3 pl-2.5 text-[13px] font-bold"
      style={{ color: SEVERITY_COLOR[severity] }}
    >
      <SeverityIcon severity={severity} />
      {children ?? t(`${severity}.label`)}
    </span>
  );
}

/** How a reported line was linked: AI (solid), a code (outline), or rejected (✕). */
export function MethodBadge({ method, rejected = false }: { method: MatchMethod; rejected?: boolean }) {
  const t = useTranslations("matchMethods");
  const base = "inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-doc px-2 font-label text-xs tracking-[0.06em]";
  if (rejected)
    return (
      <span className={`${base} border border-bone/50 text-bone`}>
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
          <path d="M2 2l6 6M8 2l-6 6" />
        </svg>
        {t("rejected")}
      </span>
    );
  if (method === "llm") return <span className={`${base} bg-bone text-black`}>{t("llm")}</span>;
  if (method === "isrc" || method === "iswc") return <span className={`${base} border border-line-strong text-gray`}>{t(method)}</span>;
  if (method === "title") return <span className={`${base} border border-line-strong text-bone`}>{t("title")}</span>;
  return <span className={`${base} border border-dashed border-gray-dim text-gray`}>{t("none")}</span>;
}

/* ---------- notices ---------- */

export function Notice({ tone = "info", title, children }: { tone?: "info" | "error"; title: string; children?: ReactNode }) {
  return (
    <div role={tone === "error" ? "alert" : "status"} className="border-y border-line py-4">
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
  return <code className="rounded-doc bg-step-2 px-1.5 py-0.5 font-mono text-[0.85em] text-bone">{children}</code>;
}

/* ---------- tables ---------- */

/**
 * Flat table with thin rules. On phones each row becomes a stacked block: cells carry a `data-label`
 * (set by the page) that is shown before the value.
 */
export function DataTable({ children, minWidth = 860, className = "" }: { children: ReactNode; minWidth?: number; className?: string }) {
  return (
    <div className={`md:overflow-x-auto ${className}`}>
      <table
        style={{ ["--min-w" as string]: `${minWidth}px` }}
        className={[
          "w-full border-separate border-spacing-0 text-left text-sm md:min-w-(--min-w)",
          "[&_th]:readout [&_th]:border-b [&_th]:border-line-strong [&_th]:px-3.5 [&_th]:pb-3 [&_th]:font-semibold",
          "[&_td]:border-b [&_td]:border-line/60 [&_td]:px-3.5 [&_td]:py-4 [&_td]:align-middle",
          "[&_th:first-child]:pl-0 [&_td:first-child]:pl-0 [&_th:last-child]:pr-0 [&_td:last-child]:pr-0",
          "[&_tbody_tr:last-child_td]:border-b-0",
          // phones: each row becomes a block. Cells read "LABEL ........ value"; data-primary is the row's title,
          // data-full a full-width line under it (long text), so rows read like a native list.
          "max-md:[&_thead]:sr-only max-md:[&_tbody]:block max-md:[&_tr]:flex max-md:[&_tr]:flex-col max-md:[&_tr]:border-b max-md:[&_tr]:border-line max-md:[&_tr]:py-3.5",
          "max-md:[&_td]:block max-md:[&_td]:order-2 max-md:[&_td]:border-0 max-md:[&_td]:px-0 max-md:[&_td]:py-1 max-md:[&_td]:text-right",
          "max-md:[&_td[data-label]]:before:float-left max-md:[&_td[data-label]]:before:pr-4 max-md:[&_td[data-label]]:before:pt-0.5 max-md:[&_td[data-label]]:before:content-[attr(data-label)] max-md:[&_td[data-label]]:before:readout",
          "max-md:[&_td[data-primary]]:order-0 max-md:[&_td[data-primary]]:text-left max-md:[&_td[data-full]]:order-1 max-md:[&_td[data-full]]:pb-2 max-md:[&_td[data-full]]:text-left max-md:[&_td[data-full]]:text-gray",
          "max-md:[&_td[data-desktop]]:hidden",
        ].join(" ")}
      >
        {children}
      </table>
    </div>
  );
}
