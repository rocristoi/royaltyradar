"use client";
// Cele 3 fișiere de pe Import: cardul de sub cursor se deschide, celelalte se strâng.
// Logica e din AccordionGallery (React Bits, reactbits.dev); în locul pozelor stau primele rânduri din fișier.
// Diferențe: titlul e buton (aria-expanded), se poate trage un fișier peste orice card, fără gsap.
import { useRef, useState, type DragEvent } from "react";
import "./upload-accordion.css";

export interface UploadCard {
  key: string;
  name: string;
  description: string;
  columns: readonly string[];
  /** null = fișierul nu e încă încărcat */
  loaded: { file: string; rows: number; preview: readonly (readonly string[])[] } | null;
  /** fișierul ales nu se poate folosi; textul vine din checkFile */
  error?: { file: string; why: string } | null;
}
interface Props {
  cards: readonly UploadCard[];
  onFile: (key: string, file: File) => void;
  onClear: (key: string) => void;
}
const EMPTY_ROWS = 9;

/** Verificarea din designul ecranului: e tabel? are coloanele? "" = e bun. XLSX se verifică doar după nume; conținutul, la citire. */
export async function checkFile(file: File, columns: readonly string[]): Promise<string> {
  if (!/\.(csv|tsv|xlsx)$/i.test(file.name)) return "is not a table. Use a CSV, XLSX or TSV file.";
  if (/xlsx$/i.test(file.name)) return "";
  const head = (await file.slice(0, 4096).text()).replace(/^\uFEFF/, "").split(/\r?\n/)[0].split(/[,;\t]/).map((c) => c.trim().replace(/^"|"$/g, "").toLowerCase());
  const missing = columns.filter((c) => !head.includes(c));
  if (!missing.length) return "";
  return missing.length === 1 ? `has no “${missing[0]}” column. Add it, or choose another file.` : `has no columns named ${missing.map((c) => `“${c}”`).join(", ")}. Add them, or choose another file.`;
}

export function UploadAccordion({ cards, onFile, onClear }: Props) {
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
  const drop = (i: number) => (e: DragEvent) => { e.preventDefault(); take(i, e.dataTransfer.files[0]); };

  return (
    <section aria-label={`Your ${cards.length} files`} className="upa">
      {cards.map((c, i) => {
        const on = i === active;
        const rows = c.loaded?.preview ?? Array.from({ length: EMPTY_ROWS }, () => c.columns.map(() => ""));
        const count = c.loaded?.rows.toLocaleString("en-US");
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
            onDragOver={(e) => { e.preventDefault(); setOver(i); setActive(i); }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(-1); }}
            onDrop={drop(i)}
          >
            <h2 className="upa__head">
              <button type="button" aria-expanded={on} onFocus={() => setActive(i)}>{c.name}</button>
            </h2>
            <div className="upa__media" aria-hidden="true">
              <span className="readout">{c.loaded ? "Preview" : "Columns we look for"}</span>
              <table className="upa__table">
                <thead><tr>{c.columns.map((h) => <th key={h}>{h}</th>)}</tr></thead>
                <tbody>{rows.map((r, j) => <tr key={j}>{r.map((v, k) => <td key={k}>{v}</td>)}</tr>)}</tbody>
              </table>
            </div>
            <div className="upa__detail">
              <p className="upa__desc">{c.description}</p>
              {c.loaded ? (
                <div>
                  <div><span className="upa__count">{count}</span><span className="upa__unit">rows</span></div>
                  <div className="upa__file">
                    <span>{c.loaded.file}</span>
                    <button type="button" className="upa__replace" onClick={() => onClear(c.key)}>Replace</button>
                  </div>
                </div>
              ) : (
                <div>
                  {c.error ? (
                    <p className="upa__bad" role="alert">
                      <svg width="16" height="16" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1.2 L11.3 10.6 H0.7 Z" fill="#C8262B" /></svg>
                      <span><b className="break-words">{c.error.file}</b> {c.error.why}</span>
                    </p>
                  ) : <p className="upa__drop">Drop your file here</p>}
                  <div className="upa__row">
                    <button type="button" className="upa__choose" onClick={() => inputs.current[i]?.click()}>{c.error ? "Choose another file" : "Choose file"}</button>
                    <span>CSV, XLSX or TSV</span>
                  </div>
                  <input
                    ref={(el) => { inputs.current[i] = el; }}
                    type="file" accept=".csv,.xlsx,.tsv" hidden
                    onChange={(e) => take(i, e.target.files?.[0])}
                  />
                </div>
              )}
            </div>
            <div className="upa__peek">
              {c.loaded ? <><b>{count}</b><span>rows</span></> : <b className={`upa__todo${c.error ? " upa__badpeek" : ""}`}>{c.error ? "Try another file" : "Add file"}</b>}
            </div>
          </div>
        );
      })}
    </section>
  );
}
