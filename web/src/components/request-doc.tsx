"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { previewResolve } from "@/app/actions";
import { usePublisher } from "@/components/chrome/account";
import { Segmented } from "@/components/controls";
import { SendControls } from "@/components/outbox/send-controls";
import { Loader } from "@/components/ui";
import { formatDate } from "@/lib/labels";
import { haptic } from "@/lib/native/haptics";
import { setSocietyEmail, useSocietyEmail, type IssueRef } from "@/lib/requests";
import type { ErrorType, ResolvePreview } from "@/lib/types";

export type RequestIssue = IssueRef & { error_type: ErrorType; title: string; society: string; rank: number };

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

/**
 * The request for one issue, as the design's generated document (white paper, 1 px ink outline): the email
 * Claude writes from the catalog (To, Subject, Body), streamed in, in English or the society's language.
 * It can be copied, opened in the email app, or sent from the outbox (SendControls).
 * `work` is the identifying line ("ISWC … / ISRC … / artist"); `aside` sits right of the actions (ready state).
 */
export function RequestDoc({ issue, work, aside }: { issue: RequestIssue; work: string; aside?: ReactNode }) {
  const t = useTranslations("request");
  const tc = useTranslations("common");
  const publisher = usePublisher();
  const key = issue.issue_id; // per dataset and per work: a new upload never reopens an old draft
  const [lang, setLang] = useState("en");
  const [, rerender] = useState(0);
  const draft: Draft = drafts.get(`${key}|${lang}`) ?? { preview: null, text: "", status: "loading" };
  const savedEmail = useSocietyEmail(issue.society);
  const [typed, setTyped] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);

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
  const fallbackTo = preview?.recipient_email ?? "";
  const email = typed ?? (savedEmail || fallbackTo);
  const languages = Array.from(new Set(["en", preview?.society_language ?? "en"]));
  const mailto = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const ref = `RR-${issue.territory}-${String(issue.rank).padStart(4, "0")}`;
  const from = publisher ? `${publisher.contact} · ${publisher.name}` : "";

  return (
    <div className="flex flex-col gap-5">
      <article className="paper rr-doc" aria-label={`${preview?.kind ?? t("fallbackKind")}: ${issue.title}`}>
        <div className="rr-doc-line flex items-baseline justify-between gap-4 border-b-2 border-ink pb-4" style={{ animationDelay: "0.25s" }}>
          <span className="font-display text-[30px] leading-none">{t("brand")}</span>
          <span className="num text-[12px] text-gray">
            {t("ref", { ref, date: formatDate(new Date()) })}
          </span>
        </div>

        <div className="rr-doc-line flex flex-col gap-3.5" style={{ animationDelay: "0.4s" }}>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <span className="font-display text-[44px] leading-[0.9]">{preview?.kind ?? t("fallbackKind")}</span>
            {languages.length > 1 && (
              <Segmented
                label={t("languageLabel")}
                value={lang}
                disabled={!ready && draft.status !== "error"}
                onChange={setLang}
                items={languages.map((l) => ({ value: l, content: isLang(l) ? t(`languages.${l}`) : l.toUpperCase() }))}
              />
            )}
          </div>
          <div className="paper-grid">
            <label htmlFor={`to-${key}`} className="paper-label">
              {t("fields.to")}
            </label>
            <span className="flex min-w-0 flex-col gap-1">
              <span className="flex items-center gap-2">
                <input
                  id={`to-${key}`}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={email}
                  placeholder={t("emailPlaceholder", { society: issue.society })}
                  onChange={(e) => setTyped(e.target.value)}
                  onBlur={() => typed !== null && setSocietyEmail(issue.society, typed)}
                  className="h-9 min-w-0 flex-1 rounded-doc border border-line-strong bg-white px-2.5 text-[13px] text-ink outline-none placeholder:text-gray-dim focus:border-ink"
                />
                <Copy label={t("copyAddress")} value={email} />
              </span>
              <span className="text-[11px] text-gray">{t("emailRemembered", { society: issue.society })}</span>
            </span>
            {from && (
              <>
                <span className="paper-label">{t("fields.from")}</span>
                <span>{from}</span>
              </>
            )}
            <span className="paper-label">{t("fields.subject")}</span>
            <span className="flex items-start justify-between gap-2">
              <span className="font-bold">{subject || (draft.status === "error" ? tc("none") : <Writing />)}</span>
              <Copy label={t("copySubject")} value={ready ? subject : ""} />
            </span>
            <span className="paper-label">{t("fields.work")}</span>
            <span className="num text-[12px]">{work}</span>
          </div>
        </div>

        {preview && preview.changes.length > 0 && (
          <div className="rr-doc-line flex flex-col gap-2" style={{ animationDelay: "0.55s" }}>
            <span className="paper-label">{t("changes")}</span>
            <table className="dt-paper">
              <thead>
                <tr>
                  <th scope="col" style={{ width: "28%" }}>
                    {t("changeField")}
                  </th>
                  <th scope="col" style={{ width: "36%" }}>
                    {t("changeRegistered", { society: issue.society })}
                  </th>
                  <th scope="col" style={{ width: "36%" }}>
                    {t("changeCorrect")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {preview.changes.map((c) => (
                  <tr key={`${c.field}-${c.correct}`}>
                    <td>{c.field}</td>
                    <td className="num">{c.registered}</td>
                    <td className="num font-bold">{c.correct}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="rr-doc-line flex flex-col gap-2" style={{ animationDelay: "0.7s" }}>
          <span className="flex items-center justify-between gap-3">
            <span className="paper-label">{t("fields.body")}</span>
            <Copy label={t("copyBody")} value={ready ? body : ""} />
          </span>
          {draft.status === "error" && !body ? (
            <p className="m-0 text-sm text-critical">{draft.error}</p>
          ) : (
            <div className="min-h-40 text-[14px] leading-relaxed whitespace-pre-wrap select-text">
              {body || <Writing />}
              {draft.status === "writing" && body && <span className="ml-0.5 inline-block h-[1.05em] w-[7px] animate-pulse bg-ink align-text-bottom" aria-hidden />}
            </div>
          )}
        </div>

        <div className="rr-doc-line flex items-end justify-between gap-4 border-t border-ink/20 pt-4 text-[12px] text-gray" style={{ animationDelay: "0.85s" }}>
          <span>{publisher ? `${publisher.contact}, ${publisher.name}` : ""}</span>
          <span className="num text-[10px]">1 / 1</span>
        </div>
      </article>

      <div className="rr-doc-actions flex flex-wrap items-center gap-3">
        <a
          href={ready ? mailto : undefined}
          aria-disabled={!ready}
          onClick={() => haptic("tap")}
          className={`btn-ghost ${ready ? "" : "pointer-events-none"}`}
        >
          {t("openInEmailApp")}
        </a>
        <SendControls
          issue={{ issue_id: issue.issue_id, song_id: issue.song_id, territory: issue.territory, error_type: issue.error_type, work_id: issue.work_id }}
          society={issue.society}
          to={email}
          subject={subject}
          body={body}
          lang={lang}
          ready={ready}
          variant="ghost"
        />
        {aside && <span className="ml-auto flex items-center gap-3 text-[13px] text-gray">{aside}</span>}
      </div>
    </div>
  );
}

/** A small copy button for one field of the email. */
function Copy({ label, value }: { label: string; value: string }) {
  const tc = useTranslations("common");
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      disabled={!value}
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        haptic("success");
        setDone(true);
        setTimeout(() => setDone(false), 1400);
      }}
      aria-label={label}
      title={label}
      className="press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-2 text-[12px] font-semibold text-ink hover:bg-step-2 disabled:text-gray-dim disabled:hover:bg-transparent"
    >
      {done ? <Check /> : <CopyIcon />}
      <span className="max-sm:sr">{done ? tc("copied") : tc("copy")}</span>
    </button>
  );
}

function Writing() {
  const t = useTranslations("request");
  return (
    <span className="inline-flex items-center gap-2.5 font-normal text-gray">
      <Loader size="sm" label={t("writing")} /> {t("writing")}
    </span>
  );
}

function Check() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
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
