"use client";

import { useRef, useState } from "react";

import { previewResolve } from "@/app/actions";
import ClickSpark from "@/components/reactbits/ClickSpark";
import ShinyText from "@/components/reactbits/ShinyText";
import StarBorder from "@/components/reactbits/StarBorder";
import type { ErrorType, ResolvePreview } from "@/lib/types";
import { Flag } from "@/components/flag";

const LANG_NAMES: Record<string, string> = { ro: "Română", de: "Deutsch", fr: "Français", tr: "Türkçe", en: "English" };

type Status = "idle" | "planning" | "writing" | "done" | "error";

/**
 * "Rezolvă": first the exact changes (computed, instant), then the letter streams in,
 * written by Claude (or the template when Claude is unavailable).
 */
export function ResolveButton({ songId, territory, errorType }: { songId: string; territory: string; errorType: ErrorType }) {
  const [status, setStatus] = useState<Status>("idle");
  const [preview, setPreview] = useState<ResolvePreview | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [lang, setLang] = useState("ro");
  const [copied, setCopied] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const busy = status === "planning" || status === "writing";

  async function run(language = lang) {
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setError(null);
    setText("");
    setStatus("planning");

    const planned = await previewResolve(songId, territory, errorType, language);
    if (!planned.ok) {
      setError(planned.error);
      setStatus("error");
      return;
    }
    setPreview(planned.data);
    setStatus("writing");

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
    } catch (e) {
      if (controller.signal.aborted) return;
      setError(e instanceof Error ? e.message : String(e));
      setStatus("error");
    }
  }

  function switchLang(next: string) {
    setLang(next);
    if (status !== "idle") void run(next);
  }

  async function copy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  function download() {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href: url, download: `corectura-${songId}-${territory}-${errorType}.txt` });
    a.click();
    URL.revokeObjectURL(url);
  }

  function print() {
    const w = window.open("", "_blank", "width=800,height=900");
    if (!w) return;
    const pre = w.document.createElement("pre");
    pre.textContent = text;
    pre.style.cssText = "font: 14px/1.6 system-ui, sans-serif; white-space: pre-wrap; max-width: 680px; margin: 48px auto;";
    w.document.title = preview?.kind ?? "Corectură";
    w.document.body.appendChild(pre);
    w.print();
  }

  const languages = preview ? Array.from(new Set(["ro", preview.society_language, "en"])) : ["ro"];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <ClickSpark sparkColor={["#338ced", "#84b9f3", "#efefef"]} sparkCount={10} sparkRadius={26} disabled={busy}>
          <StarBorder
            as="button"
            type="button"
            onClick={() => void run()}
            disabled={busy}
            color="#338ced"
            radius={10}
            duration={5}
            backgroundColor="var(--surface-2)"
            textColor="var(--text)"
            className="px-4 py-2 text-sm font-medium disabled:opacity-70"
          >
            {busy ? (
              <span className="inline-flex items-center gap-2">
                <span className="size-3 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                {status === "planning" ? "Calculez modificările…" : "Scriu corectura…"}
              </span>
            ) : (
              <ShinyText text={status === "idle" ? "Rezolvă" : "Generează din nou"} color="#efefef" shineColor="#84b9f3" speed={2.5} />
            )}
          </StarBorder>
        </ClickSpark>

        {preview && (
          <div className="flex items-center gap-1 text-xs" role="group" aria-label="Limba scrisorii">
            {languages.map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => switchLang(l)}
                aria-pressed={lang === l}
                className={`rounded-full border px-2.5 py-1 transition-colors ${
                  lang === l ? "border-text/40 bg-surface-2 text-text" : "border-border text-muted hover:text-text"
                }`}
              >
                {LANG_NAMES[l] ?? l}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && <p className="text-sm text-critical">{error}</p>}

      {preview && (
        <div className="overflow-hidden rounded-lg border border-border bg-bg">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
            <span className="text-sm font-medium">
              {preview.kind}{" "}
              <span className="inline-flex items-center gap-1.5 font-normal text-muted">
                · către <Flag code={territory} size="xs" decorative /> {preview.recipient}
              </span>
            </span>
            {status === "done" && (
              <span className="flex gap-3 text-xs">
                <button type="button" onClick={copy} className="text-muted hover:text-text">
                  {copied ? "Copiat ✓" : "Copiază"}
                </button>
                <button type="button" onClick={download} className="text-muted hover:text-text">
                  Descarcă .txt
                </button>
                <button type="button" onClick={print} className="text-muted hover:text-text">
                  Tipărește
                </button>
              </span>
            )}
          </div>

          {preview.changes.length > 0 && (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-xs text-muted">
                  <th className="px-4 py-2 font-medium">Modificare</th>
                  <th className="px-4 py-2 font-medium">Înregistrat acum</th>
                  <th className="px-4 py-2 font-medium">Corect</th>
                </tr>
              </thead>
              <tbody>
                {preview.changes.map((c) => (
                  <tr key={c.field} className="border-t border-border">
                    <td className="px-4 py-2">{c.field}</td>
                    <td className="px-4 py-2 font-mono text-xs text-serious line-through decoration-serious/50">{c.registered}</td>
                    <td className="px-4 py-2 font-mono text-xs text-good">{c.correct}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {(text || status === "writing") && (
            <pre
              aria-live="polite"
              aria-busy={status === "writing"}
              className="max-h-[28rem] overflow-auto border-t border-border px-4 py-3 font-sans text-sm leading-relaxed whitespace-pre-wrap"
            >
              {text}
              {status === "writing" && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-series align-text-bottom" />}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}
