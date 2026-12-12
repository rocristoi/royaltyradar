"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { resetDataset, uploadDataset } from "@/app/actions";
import { Button } from "@/components/controls";
import { Notice } from "@/components/ui";
import { formatInt, plural } from "@/lib/labels";
import { haptic } from "@/lib/native/haptics";

const FILES = [
  {
    name: "catalog",
    title: "Catalog",
    what: "Operele și înregistrările tale: titlu, ISRC, ISWC, autori, procente.",
    columns: "song_id, title, artists, isrc, iswc, writer_name, writer_ipi, share_pct",
  },
  {
    name: "registrations",
    title: "Înregistrări",
    what: "Ce e declarat la GEMA, MESAM, SACEM și UCMR-ADA.",
    columns: "territory, society, title, iswc, writer_name, writer_ipi, share_pct",
  },
  {
    name: "dsp_usage",
    title: "Ascultări",
    what: "Rapoartele platformelor de streaming, pe țară.",
    columns: "territory, dsp, reported_title, isrc, streams, period",
  },
] as const;

type Key = (typeof FILES)[number]["name"];
type Picked = { file: File; rows: number | null };

/** Which input a file belongs to, from its name: 'GEMA_registrations_2026.csv' → registrations. */
function slotFor(filename: string): Key | null {
  const n = filename.toLowerCase();
  if (n.includes("regist")) return "registrations";
  if (n.includes("usage") || n.includes("dsp") || n.includes("stream") || n.includes("ascult")) return "dsp_usage";
  if (n.includes("catalog")) return "catalog";
  return null;
}

async function countRows(file: File): Promise<number | null> {
  try {
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
    return Math.max(0, lines.length - 1);
  } catch {
    return null;
  }
}

type LaunchQueue = { setConsumer: (fn: (params: { files: { getFile: () => Promise<File> }[] }) => void) => void };

/** 01 · Import: three columns, drop anywhere, Analizează sends the globe into the map. */
export function UploadForm({ current }: { current: Record<Key, number> | null }) {
  const router = useRouter();
  const [picked, setPicked] = useState<Partial<Record<Key, Picked>>>({});
  const [over, setOver] = useState<Key | "page" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [action, setAction] = useState<"upload" | "demo" | null>(null);
  const inputs = useRef<Partial<Record<Key, HTMLInputElement | null>>>({});

  async function put(key: Key, file: File) {
    setError(null);
    setPicked((p) => ({ ...p, [key]: { file, rows: null } }));
    haptic("select");
    const rows = await countRows(file);
    setPicked((p) => (p[key]?.file === file ? { ...p, [key]: { file, rows } } : p));
  }

  function route(files: File[], fallback?: Key) {
    if (files.length === 1 && fallback) return void put(fallback, files[0]);
    const unknown: string[] = [];
    for (const f of files) {
      const slot = slotFor(f.name);
      if (slot) void put(slot, f);
      else unknown.push(f.name);
    }
    if (unknown.length) {
      haptic("warning");
      setError(`Nu știu unde merge ${unknown.join(", ")}: trage-l pe coloana potrivită.`);
    }
  }

  // Drop anywhere on the screen: files are sorted into columns by name.
  useEffect(() => {
    let depth = 0;
    const enter = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes("Files")) return;
      depth++;
      setOver((o) => o ?? "page");
    };
    const leave = () => {
      depth = Math.max(0, depth - 1);
      if (depth === 0) setOver(null);
    };
    const overFn = (e: DragEvent) => e.preventDefault();
    const drop = (e: DragEvent) => {
      e.preventDefault();
      depth = 0;
      setOver(null);
      const files = Array.from(e.dataTransfer?.files ?? []);
      if (files.length) route(files);
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragleave", leave);
    window.addEventListener("dragover", overFn);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("dragover", overFn);
      window.removeEventListener("drop", drop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Installed app: CSVs opened with Royalty Radar (manifest file_handlers) land here.
  useEffect(() => {
    const queue = (window as Window & { launchQueue?: LaunchQueue }).launchQueue;
    queue?.setConsumer(async ({ files }) => {
      route(await Promise.all(files.map((h) => h.getFile())));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const keys = FILES.map((f) => f.name);
  const n = keys.filter((k) => picked[k]).length;
  const ready = n === 3;
  const total = keys.reduce((sum, k) => sum + (picked[k]?.rows ?? 0), 0);

  function analyze() {
    const form = new FormData();
    for (const k of keys) form.append(k, picked[k]!.file);
    setAction("upload");
    start(async () => {
      const result = await uploadDataset(null, form);
      if (!result.ok) {
        haptic("warning");
        setError(result.error);
        setAction(null);
        return;
      }
      haptic("success");
      router.push("/");
    });
  }

  function demo() {
    setAction("demo");
    start(async () => {
      const result = await resetDataset();
      if (!result.ok) {
        haptic("warning");
        setError(result.error);
        setAction(null);
        return;
      }
      haptic("success");
      router.push("/");
    });
  }

  return (
    <div>
      <div className={`grid border-t border-line bg-black md:grid-cols-3 ${over === "page" ? "outline outline-1 outline-bone/40" : ""}`}>
        {FILES.map((f, i) => {
          const p = picked[f.name];
          const hot = over === f.name;
          return (
            <div
              key={f.name}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setOver(f.name);
              }}
              onDragLeave={() => setOver("page")}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setOver(null);
                route(Array.from(e.dataTransfer.files), f.name);
              }}
              className={`flex min-h-[260px] min-w-0 flex-col gap-5 py-7 md:min-h-[300px] md:px-8 md:first:pl-0 ${
                i > 0 ? "border-t border-line md:border-t-0 md:border-l" : ""
              }`}
            >
              <div className="flex flex-col gap-2">
                <h2 className="font-display m-0 text-[40px] md:text-[44px]">{f.title}</h2>
                <p className="m-0 max-w-[340px] text-sm leading-normal text-gray md:min-h-[42px]">{f.what}</p>
              </div>

              {p ? (
                <div className="flex flex-col gap-3.5">
                  <div className="flex items-baseline gap-3">
                    <span className="font-display num text-[80px] md:text-[96px]">{p.rows === null ? "…" : formatInt(p.rows)}</span>
                    <span className="text-[15px] text-gray">rânduri</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-t border-line pt-3.5">
                    <span className="truncate text-[13px] text-gray">{p.file.name}</span>
                    <button
                      type="button"
                      onClick={() => {
                        haptic("select");
                        inputs.current[f.name]?.click();
                      }}
                      className="press h-11 shrink-0 px-1 text-[13px] font-semibold text-bone underline decoration-gray-dim underline-offset-4"
                    >
                      Înlocuiește
                    </button>
                  </div>
                </div>
              ) : (
                <label
                  htmlFor={`file-${f.name}`}
                  className={`press flex h-[72px] cursor-pointer flex-row items-center justify-between gap-3.5 rounded-doc border border-dashed px-5 md:h-[150px] md:flex-col md:items-start md:justify-center md:p-6 ${
                    hot ? "border-bone bg-step-1" : "border-bone/30 hover:border-bone/60"
                  }`}
                >
                  <span className="text-base">
                    <span className="hidden md:inline">Trage fișierul aici</span>
                    <span className="md:hidden">Alege fișierul</span>
                  </span>
                  <span className="flex items-center justify-between gap-3 md:w-full">
                    <span className="hidden h-11 items-center rounded-doc border border-line-strong px-4 font-label text-sm md:inline-flex">Alege fișierul</span>
                    <span className="text-xs text-gray">
                      CSV
                      {current ? ` · acum ${formatInt(current[f.name])} rânduri` : ""}
                    </span>
                  </span>
                  <span className="sr-only">{f.title}: coloanele {f.columns}</span>
                </label>
              )}
              <input
                ref={(el) => {
                  inputs.current[f.name] = el;
                }}
                id={`file-${f.name}`}
                type="file"
                accept=".csv,text/csv"
                aria-label={`Fișierul ${f.title}`}
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void put(f.name, file);
                  e.target.value = "";
                }}
              />
              <p className="m-0 font-mono text-[11px] leading-relaxed break-words text-gray-dim">{f.columns}</p>
            </div>
          );
        })}
      </div>

      {error && (
        <div className="mt-6">
          <Notice tone="error" title="Nu am putut citi fișierele">
            {error}
          </Notice>
        </div>
      )}

      <div className="mt-8 flex flex-col-reverse gap-5 md:flex-row md:items-center md:justify-between">
        <p className="num m-0 text-[15px] text-gray" aria-live="polite">
          {ready
            ? `Toate cele 3 fișiere sunt alese: ${plural(total, "rând", "rânduri")} în total.`
            : `${n} din 3 fișiere alese. Adaugă-le pe toate ca să pornești analiza.`}
        </p>
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
          <Button variant="secondary" onClick={demo} disabled={pending} pending={pending && action === "demo"} pendingLabel="Încarc demo…">
            Folosește datele demo
          </Button>
          <Button
            variant="primary"
            size="lg"
            onClick={analyze}
            disabled={!ready}
            pending={pending && action === "upload"}
            pendingLabel="Analizez…"
          >
            Analizează
          </Button>
        </div>
      </div>
    </div>
  );
}
