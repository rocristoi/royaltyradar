"use client";

import { useActionState, useTransition } from "react";

import { resetDataset, uploadDataset } from "@/app/actions";

const FILES = [
  { name: "catalog", file: "catalog.csv", columns: "song_id, title, artists, isrc, iswc, writer_name, writer_ipi, share_pct" },
  { name: "registrations", file: "registrations.csv", columns: "territory, society, title, iswc, writer_name, writer_ipi, share_pct" },
  { name: "dsp_usage", file: "dsp_usage.csv", columns: "territory, dsp, reported_title, isrc, streams, period" },
] as const;

export function UploadForm() {
  const [state, action, pending] = useActionState(uploadDataset, null);
  const [resetting, startReset] = useTransition();

  return (
    <form action={action} className="space-y-5">
      {FILES.map((f) => (
        <label key={f.name} className="block">
          <span className="text-sm font-medium">{f.file}</span>
          <span className="mt-0.5 block font-mono text-xs text-muted">{f.columns}</span>
          <input
            type="file"
            name={f.name}
            accept=".csv,text/csv"
            required
            className="mt-2 block w-full rounded-lg border border-border bg-bg text-sm text-muted file:mr-4 file:border-0 file:border-r file:border-border file:bg-surface-2 file:px-4 file:py-2 file:text-sm file:text-text hover:file:bg-surface"
          />
        </label>
      ))}

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {pending ? "Încarc…" : "Încarcă și analizează"}
        </button>
        <button
          type="button"
          disabled={resetting}
          onClick={() => startReset(async () => void (await resetDataset()))}
          className="rounded-lg border border-border px-4 py-2 text-sm text-muted transition-colors hover:text-text disabled:opacity-60"
        >
          Revino la data/
        </button>
      </div>

      {state && !state.ok && <p className="text-sm text-critical">{state.error}</p>}
      {state?.ok && (
        <p className="text-sm text-good">
          Încărcat: {Object.entries(state.data.counts).map(([k, n]) => `${k} ${n}`).join(" · ")} rânduri.
        </p>
      )}
    </form>
  );
}
