"use client";

import { useTranslations } from "next-intl";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { resetDataset, uploadDataset } from "@/app/actions";
import { Globe } from "@/components/globe/Globe";
import { Notice } from "@/components/ui";
import { checkFile, UploadAccordion, type UploadCard } from "@/components/upload/UploadAccordion";
import { formatInt } from "@/lib/labels";
import { useGo, useScreenReady } from "@/lib/navigation";
import { haptic } from "@/lib/native/haptics";
import { clearReady } from "@/lib/progress";

/** The three inputs and the columns the engine reads (royaltyradar/schema.py). Texts: messages/en.json, upload.files.<key>. */
const FILES = [
  { key: "catalog", columns: ["song_id", "title", "artists", "isrc", "iswc", "writer_name", "writer_ipi", "share_pct"] },
  { key: "registrations", columns: ["territory", "society", "title", "iswc", "writer_name", "writer_ipi", "share_pct"] },
  { key: "dsp_usage", columns: ["territory", "dsp", "reported_title", "isrc", "streams", "period"] },
] as const;
type Key = (typeof FILES)[number]["key"];
type Picked = { file: File; rows: number | null; preview: string[][] };

const SCAN_MS = 2200;
const PREVIEW_ROWS = 9;

/** Which input a file belongs to, from its name: 'GEMA_registrations_2026.csv' → registrations. */
function slotFor(filename: string): Key | null {
  const n = filename.toLowerCase();
  if (n.includes("regist") || n.includes("inregistr")) return "registrations";
  if (n.includes("usage") || n.includes("dsp") || n.includes("stream") || n.includes("ascult")) return "dsp_usage";
  if (n.includes("catalog")) return "catalog";
  return null;
}

/** One CSV line into cells (quotes allowed). */
function cells(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (quoted && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else quoted = !quoted;
    } else if ((c === "," || c === ";" || c === "\t") && !quoted) {
      out.push(cur);
      cur = "";
    } else cur += c;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

/** Row count and the first rows, in the order of the columns the card shows. */
async function read(file: File, columns: readonly string[]): Promise<{ rows: number | null; preview: string[][] }> {
  try {
    const lines = (await file.text()).replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim() !== "");
    const head = cells(lines[0] ?? "").map((h) => h.toLowerCase());
    const at = columns.map((c) => head.indexOf(c));
    const preview = lines.slice(1, PREVIEW_ROWS + 1).map((l) => {
      const row = cells(l);
      return at.map((i) => (i >= 0 ? (row[i] ?? "") : ""));
    });
    return { rows: Math.max(0, lines.length - 1), preview };
  } catch {
    return { rows: null, preview: [] };
  }
}

type LaunchQueue = { setConsumer: (fn: (params: { files: { getFile: () => Promise<File> }[] }) => void) => void };

export function ImportScreen({
  countries,
  societies,
  current,
}: {
  /** Countries the engine checks: "RO DE TR FR". */
  countries: string[];
  /** The foreign societies, for the scan's last step. */
  societies: string[];
  /** Rows in the dataset loaded now (the demo data, at first): counted in the title while the demo loads. */
  current: number | null;
}) {
  useScreenReady();
  const t = useTranslations("import");
  const tu = useTranslations("upload");
  const go = useGo();
  const [picked, setPicked] = useState<Partial<Record<Key, Picked>>>({});
  const [bad, setBad] = useState<Partial<Record<Key, { file: string; why: string }>>>({});
  const [error, setError] = useState<string | null>(null);
  const [scan, setScan] = useState(0); // 0 = not reading; 0..1 = the beam's progress
  const [action, setAction] = useState<"upload" | "demo" | null>(null);
  const raf = useRef(0);

  const why = (problem: NonNullable<Awaited<ReturnType<typeof checkFile>>>) =>
    problem.kind === "type"
      ? tu("problems.type")
      : problem.missing.length === 1
        ? tu("problems.column", { column: problem.missing[0] })
        : tu("problems.columns", { columns: problem.missing.map((c) => `“${c}”`).join(", ") });

  async function put(key: Key, file: File) {
    setError(null);
    const columns = FILES.find((f) => f.key === key)!.columns;
    const problem = await checkFile(file, columns);
    if (problem) {
      haptic("warning");
      setPicked((p) => ({ ...p, [key]: undefined }));
      setBad((b) => ({ ...b, [key]: { file: file.name, why: why(problem) } }));
      return;
    }
    haptic("select");
    setBad((b) => ({ ...b, [key]: undefined }));
    setPicked((p) => ({ ...p, [key]: { file, rows: null, preview: [] } }));
    const { rows, preview } = await read(file, columns);
    setPicked((p) => (p[key]?.file === file ? { ...p, [key]: { file, rows, preview } } : p));
  }

  function route(files: File[]) {
    const unknown: string[] = [];
    for (const f of files) {
      const slot = slotFor(f.name);
      if (slot) void put(slot, f);
      else unknown.push(f.name);
    }
    if (unknown.length) {
      haptic("warning");
      setError(tu("unknownFile", { files: unknown.join(", ") }));
    }
  }

  // Drop anywhere outside the cards: files are sorted by name. A drop on a card goes to that card.
  useEffect(() => {
    const over = (e: DragEvent) => e.dataTransfer?.types.includes("Files") && e.preventDefault();
    const drop = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      const files = Array.from(e.dataTransfer.files ?? []);
      if (files.length) route(files);
    };
    window.addEventListener("dragover", over);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragover", over);
      window.removeEventListener("drop", drop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Installed app: CSVs opened with Royalty Radar (manifest file_handlers) land here.
  useEffect(() => {
    const queue = (window as Window & { launchQueue?: LaunchQueue }).launchQueue;
    queue?.setConsumer(async ({ files }) => route(await Promise.all(files.map((h) => h.getFile()))));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Next keeps this page mounted but hidden after leaving it (Activity). Hiding ends a running scan, so the
  // page comes back ready for a new analysis instead of stuck on "Loading the demo data…".
  const shown = useRef(true);
  const stopBeam = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
      stopBeam.current();
      setScan(0);
      setAction(null);
    };
  }, []);

  const n = FILES.filter((f) => picked[f.key]).length;
  const ready = n === 3;
  const rows = FILES.reduce((a, f) => a + (picked[f.key]?.rows ?? 0), 0);
  const scanning = action !== null;

  /** Analyze (or the demo data): the beam goes round the globe twice while the rows are counted, then Map. */
  async function analyze(kind: "upload" | "demo") {
    if (scanning) return;
    setError(null);
    setAction(kind);
    haptic("tap");
    clearReady(); // a new analysis: nothing is ready yet
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduce) window.scrollTo({ top: 0, behavior: "smooth" });
    const beam = new Promise<void>((resolve) => {
      stopBeam.current = () => {
        cancelAnimationFrame(raf.current);
        resolve();
      };
      if (reduce) return resolve();
      const t0 = performance.now();
      const tick = () => {
        const p = Math.min(1, (performance.now() - t0) / SCAN_MS);
        setScan(Math.max(0.001, p));
        if (p < 1) raf.current = requestAnimationFrame(tick);
        else resolve();
      };
      tick();
    });
    let result;
    if (kind === "upload") {
      const form = new FormData();
      for (const f of FILES) form.append(f.key, picked[f.key]!.file);
      result = await uploadDataset(null, form);
    } else {
      result = await resetDataset();
    }
    if (!shown.current) return; // left the page meanwhile: the data is loaded, the other page stays
    if (!result.ok) {
      stopBeam.current();
      haptic("warning");
      setScan(0);
      setAction(null);
      setError(result.error);
      return;
    }
    await beam;
    if (!shown.current) return;
    haptic("success");
    go("/map");
  }

  const total = action === "demo" ? (current ?? 0) : rows;
  const count = Math.round(total * (1 - Math.pow(1 - scan, 2)));
  const step = scan < 0.3 ? t("scan.read") : scan < 0.62 ? t("scan.match") : t("scan.check", { societies: societies.join(", ") });

  const cards: UploadCard[] = FILES.map((f) => {
    const p = picked[f.key];
    return {
      key: f.key,
      name: tu(`files.${f.key}.title`),
      description: tu(`files.${f.key}.what`),
      columns: f.columns,
      loaded: p ? { file: p.file.name, rows: p.rows, preview: p.preview } : null,
      error: bad[f.key] ?? null,
    };
  });

  const status = ready
    ? tu("statusReady", { rows: formatInt(rows) })
    : tu("statusSome", { count: n }) + " " + (FILES.some((f) => bad[f.key]) ? tu("statusBad") : tu("statusAdd"));

  return (
    <>
      <div className="stage" data-scan={scanning ? "1" : undefined}>
        <div className="hero-sky">
          <div className="globe-spot" />
          <Globe mode="spin" view="import" scan={scanning && scan > 0} ariaLabel={t("globeLabel")} />
        </div>
        <section aria-label={t("sectionLabel")} className="hero-copy">
          <div className="readout hero-readout">
            <span>{t("countriesChecked")}</span>
            <b>{countries.join(" ")}</b>
          </div>
          <h1 className="font-display hero-title m-0">
            <span className="num">{scanning && scan > 0 ? formatInt(count) : t("titleLine1")}</span>
            <br />
            {scanning && scan > 0 ? t("rowsWord") : t("titleLine2")}
          </h1>
          <div className="hero-foot">
            <p className="hero-lead rr-clear" aria-live="polite">
              {scanning ? step : t("lead")}
            </p>
          </div>
        </section>
        <div className="mt-4">
          <UploadAccordion cards={cards} onFile={(k, f) => void put(k as Key, f)} onClear={(k) => setPicked((p) => ({ ...p, [k]: undefined }))} label={tu("cardsLabel")} />
        </div>
      </div>

      <div className="page-foot">
        <p className="num">
          {status}{" "}
          <button type="button" className="btn-text" onClick={() => analyze("demo")} disabled={scanning}>
            {action === "demo" ? tu("loadingDemo") : tu("useDemo")}
          </button>
        </p>
        {ready || action === "upload" ? (
          <button type="button" className="btn-main btn-lg" onClick={() => analyze("upload")} aria-disabled={scanning || undefined}>
            {action === "upload" && <span className="scan-dot" aria-hidden />}
            {action === "upload" ? tu("analyzing") : tu("analyze")}
          </button>
        ) : (
          <button type="button" disabled className="btn-off">
            {tu("analyze")}
          </button>
        )}
      </div>

      {error && (
        <div className="import-note">
          <Notice tone="error" title={tu("readError")}>
            {error}
          </Notice>
        </div>
      )}
    </>
  );
}
