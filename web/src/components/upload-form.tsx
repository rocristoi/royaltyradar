"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { resetDataset, uploadDataset } from "@/app/actions";
import { Button } from "@/components/controls";
import { Notice } from "@/components/ui";
import { formatInt, plural } from "@/lib/labels";
import { haptic } from "@/lib/native/haptics";

const FILES = [
  { name: "catalog", title: "Catalog", what: "piese, coduri, autori, procente" },
  { name: "registrations", title: "Înregistrări", what: "ce e declarat la GEMA, MESAM, SACEM, UCMR-ADA" },
  { name: "dsp_usage", title: "Ascultări", what: "rapoartele platformelor, pe țară" },
] as const;

type Key = (typeof FILES)[number]["name"];
type Picked = { file: File; rows: number | null };

/** Which input a file belongs to, from its name: 'GEMA_registrations_2026.csv' → registrations. */
function slotFor(filename: string): Key | null {
  const n = filename.toLowerCase();
  if (n.includes("regist") || n.includes("inregistr")) return "registrations";
  if (n.includes("usage") || n.includes("dsp") || n.includes("stream") || n.includes("ascult")) return "dsp_usage";
  if (n.includes("catalog")) return "catalog";
  return null;
}

async function countRows(file: File): Promise<number | null> {
  try {
    return Math.max(0, (await file.text()).split(/\r?\n/).filter((l) => l.trim() !== "").length - 1);
  } catch {
    return null;
  }
}

type LaunchQueue = { setConsumer: (fn: (params: { files: { getFile: () => Promise<File> }[] }) => void) => void };

/** 01 · Import: three files in a plain list. Drop them anywhere; Analizează sends the globe into the map. */
export function UploadForm({ current }: { current: Record<Key, number> | null }) {
  const router = useRouter();
  const [picked, setPicked] = useState<Partial<Record<Key, Picked>>>({});
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [action, setAction] = useState<"upload" | "demo" | null>(null);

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
      setError(`Nu știu unde merge ${unknown.join(", ")}. Alege-l din rândul potrivit.`);
    }
  }

  // Drop anywhere on the screen: files are sorted by name.
  useEffect(() => {
    let depth = 0;
    const enter = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes("Files")) return;
      depth++;
      setDragging(true);
    };
    const leave = () => {
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const over = (e: DragEvent) => e.preventDefault();
    const drop = (e: DragEvent) => {
      e.preventDefault();
      depth = 0;
      setDragging(false);
      const files = Array.from(e.dataTransfer?.files ?? []);
      if (files.length) route(files);
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragleave", leave);
    window.addEventListener("dragover", over);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragleave", leave);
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

  const keys = FILES.map((f) => f.name);
  const n = keys.filter((k) => picked[k]).length;
  const ready = n === 3;

  function submit(kind: "upload" | "demo") {
    setAction(kind);
    start(async () => {
      let result;
      if (kind === "upload") {
        const form = new FormData();
        for (const k of keys) form.append(k, picked[k]!.file);
        result = await uploadDataset(null, form);
      } else {
        result = await resetDataset();
      }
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
      <ul className={`m-0 list-none border-t p-0 transition-colors ${dragging ? "border-bone" : "border-line"}`}>
        {FILES.map((f) => {
          const p = picked[f.name];
          return (
            <li key={f.name} className="border-b border-line">
              <label
                htmlFor={`file-${f.name}`}
                className={`press flex min-h-[72px] cursor-pointer items-center gap-4 py-4 hover:bg-step-1 md:gap-8 md:px-2 ${dragging ? "bg-step-1" : ""}`}
              >
                <span className="flex min-w-0 flex-1 flex-col gap-1 md:flex-row md:items-baseline md:gap-8">
                  <span className="text-[17px] font-bold md:w-40 md:shrink-0">{f.title}</span>
                  {p ? (
                    <span className="num truncate text-sm text-bone">
                      {p.file.name}
                      <span className="text-gray">{p.rows === null ? "" : ` · ${plural(p.rows, "rând", "rânduri")}`}</span>
                    </span>
                  ) : (
                    <span className="truncate text-sm text-gray">
                      {f.what}
                      {current ? <span className="max-md:hidden"> · acum {formatInt(current[f.name])} rânduri</span> : null}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-sm font-semibold underline decoration-gray-dim underline-offset-4">{p ? "Schimbă" : "Alege"}</span>
              </label>
              <input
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
            </li>
          );
        })}
      </ul>

      <p className="m-0 mt-4 text-[13px] text-gray">
        Fișiere CSV. <span className="max-md:hidden">Poți trage toate trei deodată, oriunde pe ecran.</span>
      </p>

      {error && (
        <div className="mt-6">
          <Notice tone="error" title="Nu am putut citi fișierele">
            {error}
          </Notice>
        </div>
      )}

      <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
        <Button variant="primary" onClick={() => submit("upload")} disabled={!ready} pending={pending && action === "upload"} pendingLabel="Analizez…">
          {ready ? "Analizează" : `Analizează (${n} din 3)`}
        </Button>
        <Button variant="quiet" onClick={() => submit("demo")} disabled={pending} pending={pending && action === "demo"} pendingLabel="Încarc…">
          sau folosește datele demo
        </Button>
      </div>
    </div>
  );
}
