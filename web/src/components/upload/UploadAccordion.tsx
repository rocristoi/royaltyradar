"use client";
// Cele 3 fișiere de pe Import: cardul de sub cursor se deschide, celelalte se strâng.
// Logica e din AccordionGallery (React Bits, reactbits.dev); în locul pozelor stau primele rânduri din fișier.
// Diferențe: titlul e buton (aria-expanded), se poate trage un fișier peste orice card, fără gsap.
import { useTranslations } from "next-intl";
import { useRef, useState, type DragEvent } from "react";

import { formatInt } from "@/lib/labels";

import "./upload-accordion.css";

export interface UploadCard {
  key: string;
  name: string;
  description: string;
  columns: readonly string[];
  /** null = fișierul nu e încă încărcat */
  loaded: { file: string; rows: number | null; preview: readonly (readonly string[])[] } | null;
  /** fișierul ales nu se poate folosi; textul vine din checkFile */
  error?: { file: string; why: string } | null;
}
interface Props {
  cards: readonly UploadCard[];
  onFile: (key: string, file: File) => void;
  onClear: (key: string) => void;
  label: string;
}
const EMPTY_ROWS = 9;

export type FileProblem = { kind: "type" } | { kind: "columns"; missing: string[] } | null;

/** Is it a CSV, and does it have the columns the engine reads (royaltyradar/schema.py)? null = it is fine. */
export async function checkFile(file: File, columns: readonly string[]): Promise<FileProblem> {
  if (!/\.csv$/i.test(file.name) && file.type !== "text/csv") return { kind: "type" };
  const head = (await file.slice(0, 4096).text())
    .replace(/^﻿/, "")
    .split(/\r?\n/)[0]
    .split(/[,;\t]/)
    .map((c) => c.trim().replace(/^"|"$/g, "").toLowerCase());
  const missing = columns.filter((c) => !head.includes(c));
  return missing.length ? { kind: "columns", missing } : null;
}

export function UploadAccordion({ cards, onFile, onClear, label }: Props) {
  const t = useTranslations("upload");
  // Pornește deschis cardul care mai are nevoie de fișier.
  const [active, setActive] = useState(() => Math.max(0, cards.findIndex((c) => !c.loaded)));
  const [over, setOver] = useState(-1);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  const take = (i: number, file?: File) => {
    setOver(-1);
    if (!file) return;
    onFile(cards[i].key, file);
    // După încărcare se deschide singur următorul card gol.
    const next = cards.findIndex((c, j) => j !== i && !c.loaded);
    setActive(next >= 0 ? next : i);
  };
  const drop = (i: number) => (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    take(i, e.dataTransfer.files[0]);
  };

  return (
    <section aria-label={label} className="upa">
      {cards.map((c, i) => {
        const on = i === active;
        const rows = c.loaded?.preview.length ? c.loaded.preview : Array.from({ length: EMPTY_ROWS }, () => c.columns.map(() => ""));
        const count = c.loaded?.rows == null ? "…" : formatInt(c.loaded.rows);
        return (
          <div
            key={c.key}
            className="upa__panel"
            data-on={on}
            data-side={on ? "none" : i < active ? "left" : "right"}
            data-loaded={!!c.loaded}
            data-drop={i === over}
            data-bad={!!c.error && !c.loaded}
            onMouseEnter={() => setActive(i)}
            onClick={() => setActive(i)}
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setOver(i);
              setActive(i);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(-1);
            }}
            onDrop={drop(i)}
          >
            <h2 className="upa__head">
              <button type="button" aria-expanded={on} onFocus={() => setActive(i)}>
                {c.name}
              </button>
            </h2>
            <div className="upa__media" aria-hidden="true">
              <span className="readout">{c.loaded ? t("preview") : t("columnsWeLookFor")}</span>
              <table className="upa__table">
                <thead>
                  <tr>
                    {c.columns.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, j) => (
                    <tr key={j}>
                      {r.map((v, k) => (
                        <td key={k}>{v}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="upa__detail">
              <p className="upa__desc">{c.description}</p>
              {c.loaded ? (
                <div>
                  <div>
                    <span className="upa__count">{count}</span>
                    <span className="upa__unit">{t("rowsUnit", { count: c.loaded.rows ?? 0 })}</span>
                  </div>
                  <div className="upa__file">
                    <span className="truncate">{c.loaded.file}</span>
                    <button type="button" className="upa__replace" onClick={() => onClear(c.key)}>
                      {t("replace")}
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  {c.error ? (
                    <p className="upa__bad" role="alert">
                      <svg width="16" height="16" viewBox="0 0 12 12" aria-hidden="true">
                        <path d="M6 1.2 L11.3 10.6 H0.7 Z" fill="#C8262B" />
                      </svg>
                      <span>
                        <b className="mr-[0.28em] break-words">{c.error.file}</b> {c.error.why}
                      </span>
                    </p>
                  ) : (
                    <p className="upa__drop">{t("dropHere")}</p>
                  )}
                  <div className="upa__row">
                    <button type="button" className="upa__choose" onClick={() => inputs.current[i]?.click()}>
                      {c.error ? t("chooseAnother") : t("choose")}
                    </button>
                    <span>{t("formats")}</span>
                  </div>
                  <input
                    ref={(el) => {
                      inputs.current[i] = el;
                    }}
                    type="file"
                    accept=".csv,text/csv"
                    aria-label={t("fileLabel", { title: c.name })}
                    hidden
                    onChange={(e) => {
                      take(i, e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </div>
              )}
            </div>
            <div className="upa__peek">
              {c.loaded ? (
                <>
                  <b>{count}</b>
                  <span>{t("rowsUnit", { count: c.loaded.rows ?? 0 })}</span>
                </>
              ) : (
                <b className={`upa__todo${c.error ? " upa__badpeek" : ""}`}>{c.error ? t("tryAnother") : t("addFile")}</b>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
}
