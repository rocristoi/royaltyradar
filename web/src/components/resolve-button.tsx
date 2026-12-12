"use client";

import { useState, useTransition } from "react";

import { resolveIssue } from "@/app/actions";
import type { ErrorType } from "@/lib/types";

export function ResolveButton({ songId, territory, errorType }: { songId: string; territory: string; errorType: ErrorType }) {
  const [pending, startTransition] = useTransition();
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const resolve = () =>
    startTransition(async () => {
      setError(null);
      const result = await resolveIssue(songId, territory, errorType);
      if (result.ok) setText(result.data.text);
      else setError(result.error);
    });

  const copy = async () => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={resolve}
        disabled={pending}
        className="inline-flex items-center gap-2 rounded-lg bg-accent px-3.5 py-1.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {pending && <span className="size-3 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
        {pending ? "Scriu corectura…" : text ? "Generează din nou" : "Rezolvă"}
      </button>
      {error && <p className="text-sm text-critical">{error}</p>}
      {text && (
        <div className="rounded-lg border border-border bg-bg">
          <div className="flex items-center justify-between border-b border-border px-4 py-2">
            <span className="text-xs text-muted">Corectură gata de trimis</span>
            <button type="button" onClick={copy} className="text-xs text-muted hover:text-text">
              {copied ? "Copiat ✓" : "Copiază"}
            </button>
          </div>
          <pre className="max-h-96 overflow-auto px-4 py-3 font-sans text-sm leading-relaxed whitespace-pre-wrap">{text}</pre>
        </div>
      )}
    </div>
  );
}
