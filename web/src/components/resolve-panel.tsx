"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { previewResolve } from "@/app/actions";
import { Button, Segmented } from "@/components/controls";
import { formatDate } from "@/lib/labels";
import { haptic } from "@/lib/native/haptics";
import { shareText } from "@/lib/native/share";
import type { ErrorType, ResolvePreview } from "@/lib/types";

const LANG_NAMES: Record<string, string> = { ro: "RO", de: "DE", fr: "FR", tr: "TR", en: "EN" };
const LANG_LONG: Record<string, string> = { ro: "română", de: "germană", fr: "franceză", tr: "turcă", en: "engleză" };
const SUBJECT = /^(subject|subiect|betreff|objet|konu)\s*:\s*/i;

type Status = "idle" | "planning" | "writing" | "done" | "error";

/** Splits "Subject: …" off the letter, so the document can show it in its header. */
function splitLetter(text: string) {
  const lines = text.replace(/^\s+/, "").split("\n");
  if (lines.length && SUBJECT.test(lines[0])) return { subject: lines[0].replace(SUBJECT, ""), body: lines.slice(1).join("\n").replace(/^\s+/, "") };
  return { subject: "", body: text };
}

/**
 * "Rezolvă": the exact changes first (computed, instant), then the letter streams in, written by Claude
 * (or the template when Claude is not available), into a document ready to send.
 */
export function ResolvePanel({
  songId,
  territory,
  errorType,
  title,
  society,
  comparison,
  action,
}: {
  songId: string;
  territory: string;
  errorType: ErrorType;
  title: string;
  society: string;
  comparison: ReactNode;
  action: string;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const [preview, setPreview] = useState<ResolvePreview | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [lang, setLang] = useState("ro");
  const [note, setNote] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const docRef = useRef<HTMLElement>(null);
  const busy = status === "planning" || status === "writing";

  useEffect(() => () => abort.current?.abort(), []);

  async function run(language = lang) {
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setError(null);
    setText("");
    setStatus("planning");

    const planned = await previewResolve(songId, territory, errorType, language);
    if (controller.signal.aborted) return;
    if (!planned.ok) {
      haptic("warning");
      setError(planned.error);
      setStatus("error");
      return;
    }
    setPreview(planned.data);
    setStatus("writing");
    requestAnimationFrame(() => {
      if (window.matchMedia("(max-width: 767px)").matches) docRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    try {
      const res = await fetch("/api/resolve", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ song_id: songId, territory, error_type: errorType, lang: language }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) throw new Error((await res.text()) || res.statusText);
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        setText((t) => t + value);
      }
      setStatus("done");
      haptic("success");
    } catch (e) {
      if (controller.signal.aborted) return;
      haptic("warning");
      setError(e instanceof Error ? e.message : String(e));
      setStatus("error");
    }
  }

  const flash = (message: string) => {
    setNote(message);
    setTimeout(() => setNote(null), 1800);
  };

  const { subject, body } = splitLetter(text);
  const languages = preview ? Array.from(new Set(["ro", preview.society_language, "en"])) : ["ro"];
  const today = formatDate(new Date());

  return (
    <div className="mt-12 flex flex-wrap items-start gap-8 md:mt-14">
      <section aria-label="Diferențe" className="min-w-0 flex-[999_1_640px]">
        {comparison}
        <div className="mt-9 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
          <Button variant="primary" size="lg" onClick={() => void run()} pending={busy} pendingLabel={status === "planning" ? "Calculez…" : "Scriu…"}>
            {status === "idle" ? "Rezolvă" : "Scrie din nou"}
          </Button>
          <span className="max-w-[380px] text-sm leading-normal text-gray">{action}</span>
        </div>
        {error && <p className="mt-4 text-sm text-critical">{error}</p>}
      </section>

      <section ref={docRef} aria-label="Corectura" className="min-w-0 flex-[1_1_480px] scroll-mt-20">
        {!preview ? (
          <div className="hidden min-h-[640px] flex-col items-center justify-center gap-3 rounded-doc border border-dashed md:flex border-bone/28 p-10 text-center md:min-h-[640px]">
            <p className="font-display m-0 text-[36px] md:text-[40px]">Corectura apare aici</p>
            <p className="m-0 max-w-[300px] text-sm leading-normal text-gray">Apasă Rezolvă. Documentul se completează din catalog, gata de trimis.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            <article
              key={`${lang}-${preview.kind}`}
              aria-label={`${preview.kind}, către ${preview.recipient}`}
              aria-busy={status === "writing"}
              className="doc print-doc flex flex-col gap-6 rounded-doc bg-bone px-6 py-8 text-black md:px-10 md:pt-10 md:pb-8"
            >
              <div className="doc-line flex items-baseline justify-between gap-4 border-b-2 border-black pb-3.5" style={{ ["--i" as string]: 0 }}>
                <span className="font-display text-[24px] leading-none md:text-[26px]">Royalty Radar</span>
                <span className="num text-[11px] text-gray-dim">
                  Ref. RR-{territory}-{songId} / {today}
                </span>
              </div>

              <div className="doc-line flex flex-col gap-3.5" style={{ ["--i" as string]: 1 }}>
                <span className="font-display text-[30px] leading-[0.9] md:text-[38px]">{preview.kind}</span>
                <dl className="m-0 grid grid-cols-[68px_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-[13px] leading-normal">
                  <DocLabel>Către</DocLabel>
                  <dd className="m-0">{preview.recipient}</dd>
                  <DocLabel>Subiect</DocLabel>
                  <dd className="m-0 font-bold">{subject || title}</dd>
                </dl>
              </div>

              {preview.changes.length > 0 && (
                <div className="doc-line flex flex-col gap-2" style={{ ["--i" as string]: 2 }}>
                  <DocLabel as="span">Modificări</DocLabel>
                  <table className="w-full border-separate border-spacing-0 text-left text-[12px] md:text-[13px]">
                    <thead>
                      <tr>
                        {["Câmp", "Înregistrat acum", "Corect"].map((h) => (
                          <th key={h} scope="col" className="border-b border-black pr-2 pb-1.5 font-label text-[10px] tracking-[0.06em] text-gray-dim">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {preview.changes.map((c) => (
                        <tr key={c.field}>
                          <td className="border-b border-black/14 py-2 pr-2">{c.field}</td>
                          <td className="num border-b border-black/14 py-2 pr-2 text-gray-dim line-through">{c.registered}</td>
                          <td className="num border-b border-black/14 py-2 font-bold underline decoration-[1.5px] underline-offset-[3px]">{c.correct}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="doc-line flex flex-col gap-2" style={{ ["--i" as string]: 3 }}>
                <DocLabel as="span">Scrisoarea</DocLabel>
                <p aria-live="polite" className="m-0 min-h-24 text-[13px] leading-relaxed whitespace-pre-wrap md:text-[14px]">
                  {body}
                  {status === "writing" && <span className="ml-0.5 inline-block h-[1.05em] w-[7px] animate-pulse bg-black align-text-bottom" aria-hidden />}
                </p>
              </div>

              <div
                className="doc-line flex items-end justify-between gap-4 border-t border-black/20 pt-3.5 text-[12px] text-gray-dim"
                style={{ ["--i" as string]: 4 }}
              >
                <span>
                  {society} · în {LANG_LONG[lang] ?? lang}
                </span>
                <span className="num text-[10px]">1 / 1</span>
              </div>
            </article>

            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Segmented
                  label="Limba scrisorii"
                  value={lang}
                  disabled={busy}
                  onChange={(l) => {
                    setLang(l);
                    void run(l);
                  }}
                  items={languages.map((l) => ({ value: l, content: LANG_NAMES[l] ?? l }))}
                />
                <span className="text-xs text-gray" aria-live="polite">
                  {note ?? `Scrisă în ${LANG_LONG[lang] ?? lang} pentru ${preview.recipient}`}
                </span>
              </div>
              {status === "done" && (
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    onClick={async () => {
                      const outcome = await shareText({ title: `${preview.kind}: ${title}`, text });
                      if (outcome === "copied") flash("Copiată în clipboard");
                    }}
                  >
                    Trimite
                  </Button>
                  <Button onClick={() => window.print()}>Descarcă PDF</Button>
                  <Button
                    variant="quiet"
                    onClick={async () => {
                      await navigator.clipboard.writeText(text);
                      haptic("success");
                      flash("Copiată în clipboard");
                    }}
                  >
                    Copiază
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function DocLabel({ children, as: Tag = "dt" }: { children: ReactNode; as?: "dt" | "span" }) {
  return <Tag className="pt-0.5 font-label text-[10px] tracking-[0.06em] text-gray-dim">{children}</Tag>;
}
