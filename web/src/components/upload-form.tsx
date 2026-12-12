"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";

import { type ActionResult, resetDataset, uploadDataset } from "@/app/actions";
import Stepper, { Step } from "@/components/reactbits/Stepper";
import { formatEur, formatInt, MATCH_METHODS } from "@/lib/labels";
import type { MatchMethod, UploadResult } from "@/lib/types";

const FILES = [
  { name: "catalog", file: "catalog.csv", what: "catalogul editurii: piese, autori, cote, coduri",
    columns: "song_id, title, artists, isrc, iswc, writer_name, writer_ipi, share_pct" },
  { name: "registrations", file: "registrations.csv", what: "ce știe fiecare societate, pe țări",
    columns: "territory, society, title, iswc, writer_name, writer_ipi, share_pct" },
  { name: "dsp_usage", file: "dsp_usage.csv", what: "ascultările raportate de platforme",
    columns: "territory, dsp, reported_title, isrc, streams, period" },
] as const;

type Key = (typeof FILES)[number]["name"];

/** Which input a dropped file belongs to, from its name: 'GEMA_registrations_2026.csv' -> registrations. */
function slotFor(filename: string): Key | null {
  const n = filename.toLowerCase();
  if (n.includes("regist")) return "registrations";
  if (n.includes("usage") || n.includes("dsp") || n.includes("stream")) return "dsp_usage";
  if (n.includes("catalog")) return "catalog";
  return null;
}

export function UploadForm() {
  const inputs = useRef<Partial<Record<Key, HTMLInputElement | null>>>({});
  const [names, setNames] = useState<Partial<Record<Key, string>>>({});
  const [over, setOver] = useState<Key | null>(null);
  const [result, setResult] = useState<ActionResult<UploadResult> | null>(null);
  const [pending, start] = useTransition();

  function put(key: Key, file: File) {
    const input = inputs.current[key];
    if (!input) return;
    const dt = new DataTransfer();
    dt.items.add(file);
    input.files = dt.files;
    setNames((n) => ({ ...n, [key]: file.name }));
  }

  function drop(key: Key, files: FileList) {
    if (files.length === 1) return put(key, files[0]);
    for (const f of Array.from(files)) {
      const slot = slotFor(f.name);
      if (slot) put(slot, f);
    }
  }

  const ready = FILES.every((f) => names[f.name]);

  return (
    <div className="space-y-6">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          start(async () => setResult(await uploadDataset(null, form)));
        }}
      >
        {FILES.map((f) => (
          <label
            key={f.name}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(f.name);
            }}
            onDragLeave={() => setOver(null)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(null);
              drop(f.name, e.dataTransfer.files);
            }}
            className={`flex cursor-pointer items-center gap-4 rounded-xl border border-dashed px-4 py-3.5 transition-colors ${
              over === f.name ? "border-series bg-series/10" : names[f.name] ? "border-good/50 bg-surface-2" : "border-border hover:bg-surface-2/60"
            }`}
          >
            <span
              className={`grid size-9 shrink-0 place-items-center rounded-lg text-sm ${names[f.name] ? "bg-good/15 text-good" : "bg-surface-2 text-muted"}`}
              aria-hidden
            >
              {names[f.name] ? "✓" : "↥"}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">
                {f.file} <span className="font-normal text-muted">· {f.what}</span>
              </span>
              <span className="mt-0.5 block truncate font-mono text-xs text-muted">{names[f.name] ?? f.columns}</span>
            </span>
            <input
              ref={(el) => {
                inputs.current[f.name] = el;
              }}
              type="file"
              name={f.name}
              accept=".csv,text/csv"
              required
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) setNames((n) => ({ ...n, [f.name]: file.name }));
              }}
            />
          </label>
        ))}
        <p className="text-xs text-muted">Trage fișierele aici (toate trei deodată merg), sau click pe fiecare rând.</p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={pending || !ready}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {pending ? "Analizez…" : "Încarcă și analizează"}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => start(async () => setResult(await resetDataset()))}
            className="rounded-lg border border-border px-4 py-2 text-sm text-muted transition-colors hover:text-text disabled:opacity-60"
          >
            Folosește datele demo
          </button>
        </div>
      </form>

      {result && !result.ok && <p className="text-sm text-critical">{result.error}</p>}
      {result?.ok && <Pipeline key={JSON.stringify(result.data.counts) + result.data.total_eur} data={result.data} />}
    </div>
  );
}

/** The four steps the files just went through, played one after another. */
function Pipeline({ data }: { data: UploadResult }) {
  const [step, setStep] = useState(1);
  useEffect(() => {
    if (step >= 4) return;
    const t = setTimeout(() => setStep((s) => s + 1), 900);
    return () => clearTimeout(t);
  }, [step]);

  const linked = (m: MatchMethod) => (data.match_stats ? data.match_stats.usage[m] + data.match_stats.registrations[m] : 0);

  return (
    <Stepper
      step={step}
      onStepChange={setStep}
      showFooter={false}
      transition="slide"
      accentColor="#338ced"
      width="100%"
      frame={false}
    >
      <Step title="Import">
        <p className="text-sm">
          {Object.entries(data.counts)
            .map(([k, n]) => `${k} ${formatInt(n)} rânduri`)
            .join(" · ")}
        </p>
        {data.warnings.length > 0 && (
          <ul className="mt-2 space-y-1 text-xs text-warning">
            {data.warnings.map((w) => (
              <li key={w}>! {w}</li>
            ))}
          </ul>
        )}
      </Step>
      <Step title="Potrivire">
        <p className="text-sm">
          {(["isrc", "iswc", "title", "llm", "none"] as MatchMethod[])
            .map((m) => `${MATCH_METHODS[m]} ${formatInt(linked(m))}`)
            .join(" · ")}
        </p>
        <p className="mt-1 text-xs text-muted">{formatInt(data.unmatched_streams)} ascultări rămase în black box</p>
      </Step>
      <Step title="Diagnostic">
        <p className="text-sm">{formatInt(data.issue_count)} probleme găsite, fiecare cu tip, țară și cauză.</p>
      </Step>
      <Step title="Estimare €">
        <p className="text-sm font-medium">{data.headline || formatEur(data.total_eur)}</p>
        <p className="mt-1 text-xs text-muted">
          Vezi{" "}
          <Link href="/" className="underline">
            harta
          </Link>{" "}
          sau{" "}
          <Link href="/issues" className="underline">
            problemele
          </Link>
          .
        </p>
      </Step>
    </Stepper>
  );
}
