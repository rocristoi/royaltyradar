"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { previewResolve } from "@/app/actions";
import { usePublisher } from "@/components/chrome/account";
import { Button, Segmented } from "@/components/controls";
import { buttonClass, Loader } from "@/components/ui";
import { territoryName } from "@/lib/i18n";
import { formatDate, formatEur } from "@/lib/labels";
import { haptic } from "@/lib/native/haptics";
import { setSent, setSocietyEmail, useSentAt, useSocietyEmail, type IssueRef } from "@/lib/requests";
import type { ErrorType, ResolvePreview } from "@/lib/types";

export type RequestIssue = IssueRef & { error_type: ErrorType; title: string; society: string; blocked_eur: number };

/** Languages a request can be written in; their names are in messages/en.json: request.languages.<code>. */
const LANGS = ["en", "de", "fr", "tr", "ro"] as const;
type Lang = (typeof LANGS)[number];
const isLang = (l: string): l is Lang => (LANGS as readonly string[]).includes(l);
const SUBJECT = /^(subject|subiect|betreff|objet|konu)\s*:\s*/i;

type Draft = { preview: ResolvePreview | null; text: string; status: "loading" | "writing" | "done" | "error"; error?: string };

/** Drafts already written this session, per issue and language: reopening is instant. */
const drafts = new Map<string, Draft>();

function split(text: string) {
  const t = text.replace(/^\s+/, "");
  const nl = t.indexOf("\n");
  const first = nl < 0 ? t : t.slice(0, nl);
  if (SUBJECT.test(first)) return { subject: first.replace(SUBJECT, "").trim(), body: nl < 0 ? "" : t.slice(nl + 1).replace(/^\s+/, "") };
  return { subject: "", body: t };
}

/** "Get request": opens the request as an email (To, Subject, Body) in a side panel, or a bottom sheet on phones. */
export function RequestButton({ issue, size = "md", variant }: { issue: RequestIssue; size?: "sm" | "md"; variant?: "primary" | "secondary" }) {
  const [open, setOpen] = useState(false);
  const t = useTranslations("request");
  const sentAt = useSentAt(issue);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      {size === "sm" ? (
        <button
          ref={trigger}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            haptic("tap");
            setOpen(true);
          }}
          className="press relative z-10 inline-flex h-9 items-center rounded-doc border border-line-strong px-3 font-label text-[12px] whitespace-nowrap text-bone hover:border-bone/60 hover:bg-step-2"
        >
          {sentAt ? t("view") : t("get")}
        </button>
      ) : (
        <Button ref={trigger} variant={variant ?? (sentAt ? "secondary" : "primary")} onClick={() => setOpen(true)}>
          {sentAt ? t("view") : t("get")}
        </Button>
      )}
      {open && (
        <RequestSheet
          issue={issue}
          onClose={() => {
            setOpen(false);
            trigger.current?.focus();
          }}
        />
      )}
    </>
  );
}

function RequestSheet({ issue, onClose }: { issue: RequestIssue; onClose: () => void }) {
  const t = useTranslations("request");
  const tc = useTranslations("common");
  const tn = useTranslations("territories");
  const ta = useTranslations("account");
  const publisher = usePublisher();
  const titleId = useId();
  const key = issue.issue_id; // per dataset and per work: a new upload never reopens an old draft
  const [lang, setLang] = useState("en");
  const [, rerender] = useState(0);
  const draft: Draft = drafts.get(`${key}|${lang}`) ?? { preview: null, text: "", status: "loading" };
  const [shown, setShown] = useState(false);
  const [drag, setDrag] = useState(0);
  const sentAt = useSentAt(issue);
  const savedEmail = useSocietyEmail(issue.society);
  const [email, setEmail] = useState(savedEmail);
  const panel = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const abort = useRef<AbortController | null>(null);

  // Enter animation, scroll lock, Escape, focus.
  useEffect(() => {
    const raf = requestAnimationFrame(() => setShown(true));
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      root.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      abort.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function close() {
    setShown(false);
    setTimeout(onClose, 220);
  }

  // Write (or reuse) the request in the chosen language.
  useEffect(() => {
    const cacheKey = `${key}|${lang}`;
    if (drafts.get(cacheKey)?.status === "done") return;
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    const update = (d: Draft) => {
      if (controller.signal.aborted) return;
      drafts.set(cacheKey, d);
      rerender((n) => n + 1);
    };
    (async () => {
      update({ preview: null, text: "", status: "loading" });
      const planned = await previewResolve(issue.song_id, issue.territory, issue.error_type, issue.work_id, lang);
      if (controller.signal.aborted) return;
      if (!planned.ok) {
        haptic("warning");
        return update({ preview: null, text: "", status: "error", error: planned.error });
      }
      let text = "";
      update({ preview: planned.data, text, status: "writing" });
      try {
        const res = await fetch("/api/resolve", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ song_id: issue.song_id, territory: issue.territory, error_type: issue.error_type, work_id: issue.work_id, lang }),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) throw new Error((await res.text()) || res.statusText);
        const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          text += value;
          update({ preview: planned.data, text, status: "writing" });
        }
        update({ preview: planned.data, text, status: "done" });
      } catch (e) {
        if (controller.signal.aborted) return;
        haptic("warning");
        update({ preview: planned.data, text, status: "error", error: e instanceof Error ? e.message : String(e) });
      }
    })();
    return () => controller.abort();
  }, [key, lang, issue.song_id, issue.territory, issue.error_type, issue.work_id]);

  const { subject, body } = split(draft.text);
  const ready = draft.status === "done";
  const preview = draft.preview;
  const languages = Array.from(new Set(["en", preview?.society_language ?? "en"]));
  const mailto = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  // Swipe down to close (phones): drag the header.
  const start = useRef<number | null>(null);
  const dragHandlers = {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType !== "touch" || window.matchMedia("(min-width: 768px)").matches) return;
      start.current = e.clientY;
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (start.current === null) return;
      setDrag(Math.max(0, e.clientY - start.current));
    },
    onPointerUp: () => {
      if (start.current === null) return;
      start.current = null;
      if (drag > 110) {
        haptic("select");
        close();
      }
      setDrag(0);
    },
  };

  return createPortal(
    <div className="fixed inset-0 z-[60]" role="presentation">
      <div
        onClick={close}
        className={`absolute inset-0 bg-black/70 transition-opacity duration-200 ${shown ? "opacity-100" : "opacity-0"}`}
        aria-hidden
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={drag ? { transform: `translateY(${drag}px)`, transition: "none" } : undefined}
        className={[
          "absolute flex flex-col border-line-strong bg-step-1 transition-transform duration-[220ms] ease-[cubic-bezier(0.2,0.7,0.2,1)]",
          // phones: bottom sheet
          "inset-x-0 bottom-0 max-h-[92dvh] rounded-t-[14px] border-t",
          // desktop: right side panel
          "md:inset-y-0 md:right-0 md:left-auto md:max-h-none md:w-[min(600px,100vw)] md:rounded-none md:border-t-0 md:border-l",
          shown ? "translate-y-0 md:translate-x-0" : "translate-y-full md:translate-x-full md:translate-y-0",
        ].join(" ")}
      >
        <header {...dragHandlers} className="shrink-0 touch-none border-b border-line px-5 pt-2 pb-4 md:px-7 md:pt-6">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-bone/25 md:hidden" aria-hidden />
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="m-0 text-[13px] text-gray">{preview?.kind ?? t("fallbackKind")}</p>
              <h2 id={titleId} className="font-display m-0 mt-1.5 text-[26px] leading-[0.95]">
                {t("to", { society: issue.society })}
              </h2>
              <p className="m-0 mt-2 truncate text-sm text-gray">
                <span className="text-bone">{issue.title}</span> · {territoryName(tn, issue.territory)} ·{" "}
                <span className="text-money">{formatEur(issue.blocked_eur)}</span>
              </p>
              {publisher && <p className="m-0 mt-1 truncate text-[13px] text-gray">{ta("from", { contact: publisher.contact, label: publisher.name })}</p>}
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={close}
              aria-label={tc("close")}
              className="press -mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-full text-gray hover:text-bone"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
          {languages.length > 1 && (
            <div className="mt-4 flex items-center gap-3">
              <span className="text-[13px] text-gray">{t("language")}</span>
              <Segmented
                label={t("languageLabel")}
                value={lang}
                disabled={!ready && draft.status !== "error"}
                onChange={setLang}
                items={languages.map((l) => ({ value: l, content: isLang(l) ? t(`languages.${l}`) : l.toUpperCase() }))}
              />
            </div>
          )}
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 md:px-7">
          <Field label={t("fields.to")} copyLabel={t("copyAddress")} copy={email}>
            <input
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              placeholder={t("emailPlaceholder", { society: issue.society })}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => setSocietyEmail(issue.society, email)}
              className="h-11 w-full rounded-doc border border-line-strong bg-black px-3 text-[15px] text-bone outline-none placeholder:text-gray-dim focus:border-bone/70"
            />
            <p className="m-0 mt-1.5 text-xs text-gray">{t("emailRemembered", { society: issue.society })}</p>
          </Field>

          <Field label={t("fields.subject")} copyLabel={t("copySubject")} copy={ready ? subject : ""}>
            <div className="min-h-6 text-[15px] leading-snug font-semibold">{subject || (draft.status === "error" ? tc("none") : <Writing />)}</div>
          </Field>

          <Field label={t("fields.body")} copyLabel={t("copyBody")} copy={ready ? body : ""}>
            {draft.status === "error" && !body ? (
              <p className="m-0 text-sm text-critical">{draft.error}</p>
            ) : (
              <div className="rounded-doc border border-line bg-black px-4 py-3.5">
                <div className="min-h-40 text-[14px] leading-relaxed whitespace-pre-wrap select-text">
                  {body || <Writing />}
                  {draft.status === "writing" && body && <span className="ml-0.5 inline-block h-[1.05em] w-[7px] animate-pulse bg-bone align-text-bottom" aria-hidden />}
                </div>
              </div>
            )}
          </Field>
        </div>

        <footer className="shrink-0 border-t border-line px-5 pt-4 pb-[max(1rem,var(--safe-bottom))] md:px-7">
          {sentAt ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="m-0 flex items-center gap-2 text-[15px] font-semibold">
                <Check /> {t("sentOn", { date: formatDate(new Date(sentAt)) })}
              </p>
              <div className="flex items-center gap-3">
                <a href={mailto} className={buttonClass("secondary")} onClick={() => haptic("tap")}>
                  {t("openInEmail")}
                </a>
                <Button variant="quiet" onClick={() => setSent(issue, false)}>
                  {t("markNotSent")}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <a
                href={ready ? mailto : undefined}
                aria-disabled={!ready}
                onClick={() => haptic("tap")}
                className={buttonClass("secondary", "md", ready ? "" : "pointer-events-none opacity-40")}
              >
                {t("openInEmailApp")}
              </a>
              <Button
                variant="primary"
                disabled={!ready}
                onClick={() => {
                  setSent(issue, true);
                  haptic("success");
                }}
              >
                {t("markSent")}
              </Button>
            </div>
          )}
        </footer>
      </div>
    </div>,
    document.body,
  );
}

function Field({ label, copy, copyLabel, children }: { label: string; copy: string; copyLabel: string; children: React.ReactNode }) {
  const tc = useTranslations("common");
  const [done, setDone] = useState(false);
  return (
    <section className="mb-6 last:mb-0">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3 className="readout m-0">{label}</h3>
        <button
          type="button"
          disabled={!copy}
          onClick={async () => {
            await navigator.clipboard.writeText(copy);
            haptic("success");
            setDone(true);
            setTimeout(() => setDone(false), 1400);
          }}
          className="press -my-2 inline-flex h-9 items-center gap-1.5 px-1 text-[13px] font-semibold text-bone disabled:text-gray-dim"
        >
          {done ? <Check /> : <CopyIcon />}
          {done ? tc("copied") : copyLabel}
        </button>
      </div>
      {children}
    </section>
  );
}

function Writing() {
  const t = useTranslations("request");
  return (
    <span className="inline-flex items-center gap-2.5 text-gray">
      <Loader size="sm" label={t("writing")} /> {t("writing")}
    </span>
  );
}

function Check() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="8" y="8" width="12" height="12" rx="1.5" />
      <path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8" />
    </svg>
  );
}

/** The status cell in tables: "Sent 12 Dec" or "Open". */
export function RequestStatus({ issue }: { issue: IssueRef }) {
  const t = useTranslations("request");
  const sentAt = useSentAt(issue);
  return sentAt ? (
    <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-bone">
      <Check /> {t("statusSent", { date: formatDate(new Date(sentAt)).replace(/ \d{4}$/, "") })}
    </span>
  ) : (
    <span className="text-[13px] text-gray">{t("statusOpen")}</span>
  );
}
