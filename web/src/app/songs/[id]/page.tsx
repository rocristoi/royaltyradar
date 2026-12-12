import type { Metadata } from "next";
import Link from "next/link";
import { Screen } from "@/components/screen";
import { Suspense, ViewTransition, type ReactNode } from "react";

import { ChipLinks } from "@/components/controls";
import { Flag } from "@/components/flag";
import { ResolvePanel } from "@/components/resolve-panel";
import { ApiDown, DataTable, Fallback, Meta, MethodBadge, Money, PendingNotice, SeverityBadge, SeverityIcon } from "@/components/ui";
import { api, attempt } from "@/lib/api";
import { ERROR_TYPES, formatPct, formatInt, MATCH_METHODS, plural, SEVERITY, TERRITORY_NAMES } from "@/lib/labels";
import { fixHref } from "@/lib/links";
import type { Issue, Registration, SongDetail, Writer } from "@/lib/types";

export async function generateMetadata({ params }: PageProps<"/songs/[id]">): Promise<Metadata> {
  return { title: decodeURIComponent((await params).id) };
}

/** 04 · Detaliul piesei (and 03b, the registration request, when the song is not registered). */
export default function SongPage({ params, searchParams }: PageProps<"/songs/[id]">) {
  return (
    <Screen>
      <Suspense fallback={<Fallback />}>
        <Song params={params} searchParams={searchParams} />
      </Suspense>
    </Screen>
  );
}

const WHY: Record<Issue["error_type"], string> = {
  unregistered: "O piesă neînregistrată nu are ce compara, așa că Royalty Radar trece direct la cerere: datele piesei din catalog și solicitarea de înregistrare, gata de trimis.",
  split_not_100: "Procentele înregistrate nu dau 100%, așa că partea lipsă rămâne nerepartizată.",
  split_mismatch: "Procentele înregistrate diferă de catalog, deci banii ajung la alți autori decât trebuie.",
  title_mismatch: "Titlul înregistrat e altul decât cel raportat, așa că ascultările nu se leagă sigur de operă.",
  missing_iswc: "Fără ISWC, organismul nu poate lega sigur ascultările de operă.",
  wrong_writer: "Fără autorul corect sau fără IPI, organismul nu poate atribui partea lui, așa că banii rămân nerepartizați.",
};

async function Song({ params, searchParams }: { params: PageProps<"/songs/[id]">["params"]; searchParams: PageProps<"/songs/[id]">["searchParams"] }) {
  const id = decodeURIComponent((await params).id);
  const fix = (await searchParams).fix;
  const [[detail, error], [list]] = await Promise.all([attempt(api.song(id)), attempt(api.issues({ song_id: id }))]);
  if (error) {
    return error.status === 404 ? <p className="pt-10 text-gray">Piesa {id} nu e în catalog.</p> : <ApiDown message={error.message} />;
  }
  const { song } = detail;
  const issues = [...(list?.issues ?? [])].sort((a, b) => b.blocked_eur - a.blocked_eur);
  const issue = issues.find((i) => `${i.territory}-${i.error_type}` === fix) ?? issues[0];
  const place = issue ? detail.territories.find((t) => t.territory === issue.territory) : undefined;

  return (
    <article className="pt-2 md:pt-8">
      <nav aria-label="Cale" className="hidden items-center gap-2.5 text-[13px] text-gray md:flex">
        <Link href="/issues" transitionTypes={["nav-back"]} className="hover:text-bone">
          Top probleme
        </Link>
        <span aria-hidden>/</span>
        <span className="text-bone">{song.title}</span>
      </nav>

      {list?.pending && <PendingNotice step={list.pending} />}

      {issue && (
        <div className="mt-2 flex flex-wrap items-center gap-3.5 md:mt-8">
          <SeverityBadge severity={issue.severity} />
          <span className="inline-flex items-center gap-2 text-sm text-gray">
            <Flag code={issue.territory} size="sm" decorative />
            {TERRITORY_NAMES[issue.territory] ?? issue.territory} · {issue.society}
          </span>
        </div>
      )}

      <ViewTransition name={`song-${song.song_id}`} share="morph" default="none">
        <h1 className="font-display text-screen m-0 mt-6 tracking-[-0.015em] text-balance">{song.title}</h1>
      </ViewTransition>

      {issues.length > 1 && (
        <div className="mt-6">
          <ChipLinks
            label="Problemele piesei"
            items={issues.map((i) => ({
              href: fixHref(i),
              active: i === issue,
              content: (
                <>
                  <SeverityIcon severity={i.severity} size={10} />
                  {i.territory} · {ERROR_TYPES[i.error_type]}
                </>
              ),
            }))}
          />
        </div>
      )}

      <div className="mt-7 flex flex-wrap items-end justify-between gap-x-16 gap-y-7 border-t border-line pt-7">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
          <Meta
            items={[
              song.artists,
              song.iswc ? `ISWC ${song.iswc}` : "fără ISWC",
              song.isrc ? `ISRC ${song.isrc}` : null,
              place && place.streams > 0 ? (
                <span key="s">
                  <span className="text-bone">{formatInt(place.streams)}</span> ascultări în {place.territory}
                </span>
              ) : null,
            ]}
          />
          {issue ? (
            <p className="m-0 max-w-[720px] text-[19px] leading-snug md:text-[22px]">
              {issue.note || ERROR_TYPES[issue.error_type]} <span className="text-gray">{WHY[issue.error_type]}</span>
            </p>
          ) : (
            <p className="m-0 text-[19px] text-gray">Nicio problemă pentru piesa asta: e înregistrată corect peste tot.</p>
          )}
        </div>
        {issue && (
          <div className="flex flex-[1_1_300px] flex-col gap-2 md:items-end">
            <Money value={issue.blocked_eur} className="text-amount" />
            <span className="text-sm text-gray">
              blocați la {issue.society}
              {issue.missing_share_pct < 100 ? `, ${formatPct(issue.missing_share_pct)} din drepturi` : ""}
            </span>
          </div>
        )}
      </div>

      {issue && place && (
        <ResolvePanel
          key={`${issue.territory}-${issue.error_type}`}
          songId={song.song_id}
          territory={issue.territory}
          errorType={issue.error_type}
          title={song.title}
          society={issue.society}
          action={
            issue.error_type === "unregistered"
              ? `Generează cererea de înregistrare către ${issue.society}, cu datele din catalog.`
              : `Generează cererea de corectură către ${issue.society}, cu valorile din catalog.`
          }
          comparison={issue.error_type === "unregistered" ? <CatalogOnly song={song} /> : <Comparison song={song} place={place} />}
        />
      )}

      {detail.territories.some((t) => t.usage.length > 0) && <Usage territories={detail.territories} />}
    </article>
  );
}

/* ---------- catalog vs society ---------- */

/** Same rule as the engine: case and diacritics do not make a different person. */
const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .trim()
    .toLocaleLowerCase("ro");

/** Outlines the characters that differ, when two spellings have the same length ("Mărgineanu" / "Margineanu"). */
function Marked({ value, other }: { value: string; other: string }) {
  if (!value || !other || value === other || [...value].length !== [...other].length) return <>{value || "—"}</>;
  const a = [...value];
  const b = [...other];
  return (
    <>
      {a.map((ch, i) =>
        ch === b[i] ? (
          ch
        ) : (
          <mark key={i} className="rounded-[2px] bg-transparent px-0.5 text-bone outline outline-1 outline-offset-1 outline-bone">
            {ch}
          </mark>
        ),
      )}
    </>
  );
}

type Row = { field: string; catalog: string; registered: string; differs: boolean; status: string };

function rowsFor(song: SongDetail["song"], regs: Registration[]): Row[] {
  const rows: Row[] = [];
  const reg0 = regs[0];
  const title = reg0?.title ?? "";
  rows.push({ field: "Titlu", catalog: song.title, registered: title, differs: norm(title) !== norm(song.title), status: "Alt titlu" });
  rows.push({ field: "ISWC", catalog: song.iswc, registered: reg0?.iswc ?? "", differs: (reg0?.iswc ?? "") !== song.iswc, status: "ISWC lipsă" });

  const used = new Set<Registration>();
  for (const w of song.writers) {
    const match =
      regs.find((r) => !used.has(r) && w.writer_ipi && r.writer_ipi === w.writer_ipi) ??
      regs.find((r) => !used.has(r) && norm(r.writer_name) === norm(w.writer_name));
    if (match) used.add(match);
    const name = match?.writer_name ?? "";
    rows.push({
      field: "Autor",
      catalog: w.writer_name,
      registered: name,
      differs: !match || name !== w.writer_name,
      status: !match ? "Lipsește" : norm(name) === norm(w.writer_name) ? "Diacritice" : "Alt nume",
    });
    rows.push({
      field: `IPI ${w.writer_name.split(" ")[0]}`,
      catalog: w.writer_ipi,
      registered: match?.writer_ipi ?? "",
      differs: (match?.writer_ipi ?? "") !== w.writer_ipi,
      status: match?.writer_ipi ? "Alt IPI" : "IPI lipsă",
    });
    rows.push({
      field: `Procent ${w.writer_name.split(" ")[0]}`,
      catalog: pct(w.share_pct),
      registered: match ? pct(match.share_pct) : "",
      differs: !match || match.share_pct !== w.share_pct,
      status: "Alt procent",
    });
  }
  for (const r of regs.filter((r) => !used.has(r))) {
    rows.push({ field: "Autor în plus", catalog: "", registered: `${r.writer_name} (${pct(r.share_pct)})`, differs: true, status: "Nu e în catalog" });
  }
  const sum = (xs: (Writer | Registration)[]) => Math.round(xs.reduce((s, x) => s + (x.share_pct ?? 0), 0) * 100) / 100;
  const total = sum(regs);
  rows.push({ field: "Total procente", catalog: pct(sum(song.writers)), registered: pct(total), differs: Math.abs(total - 100) > 0.01, status: "Nu dă 100%" });
  return rows;
}

const pct = (n: number | null) => (n === null || n === undefined ? "" : formatPct(n));

function Comparison({ song, place }: { song: SongDetail["song"]; place: SongDetail["territories"][number] }) {
  const regs = place.registrations;
  const society = regs[0]?.society ?? place.society;
  const rows = rowsFor(song, regs);
  const off = rows.filter((r) => r.differs).length;

  return (
    <>
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="font-display text-section m-0">Catalog față în față cu {society}</h2>
        <span className="text-[13px] text-gray">
          {off} de corectat, {rows.length - off} identice
        </span>
      </div>
      <DataTable minWidth={620}>
        <thead>
          <tr>
            <th scope="col" className="w-[22%]">
              Câmp
            </th>
            <th scope="col" className="w-[28%]">
              Catalog
            </th>
            <th scope="col" className="w-[28%]">
              Înregistrat la {society}
            </th>
            <th scope="col" className="w-[22%]">
              Stare
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const cell = r.differs ? "bg-step-2" : "";
            return (
              <tr key={`${r.field}-${r.catalog}-${r.registered}`} className={r.differs ? "" : "max-md:hidden!"}>
                <td data-primary className={`text-[13px] max-md:!pb-0 ${cell} ${r.differs ? "text-bone" : "text-gray"}`}>
                  {r.field}
                </td>
                <td data-label="Catalog" className={`num ${cell} ${r.differs ? "font-bold" : ""}`}>
                  <Marked value={r.catalog} other={r.registered} />
                </td>
                <td data-label={`La ${society}`} className={`num ${cell}`}>
                  {r.registered ? (
                    <Marked value={r.registered} other={r.catalog} />
                  ) : (
                    <span className="inline-flex h-6 items-center rounded-doc border border-dashed border-bone/50 px-2 text-[13px]">lipsește</span>
                  )}
                </td>
                <td data-label="Stare" className={cell}>
                  {r.differs ? (
                    <span className="inline-flex items-center gap-2 text-[13px] font-bold" style={{ color: SEVERITY.yellow.color }}>
                      <SeverityIcon severity="yellow" size={11} />
                      {r.status}
                    </span>
                  ) : (
                    <span className="text-[13px] text-gray">Identic</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </DataTable>
      {rows.length > off && (
        <details className="group border-b border-line md:hidden">
          <summary className="press flex min-h-12 cursor-pointer list-none items-center justify-between text-sm text-gray [&::-webkit-details-marker]:hidden">
            {rows.length - off === 1 ? "Un câmp identic" : `Cele ${rows.length - off} câmpuri identice`}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden className="transition-transform group-open:rotate-180">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </summary>
          <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 pb-4 text-sm">
            {rows
              .filter((r) => !r.differs)
              .map((r) => (
                <div key={`${r.field}-${r.catalog}`} className="contents">
                  <dt className="text-gray">{r.field}</dt>
                  <dd className="num m-0 text-right">{r.catalog}</dd>
                </div>
              ))}
          </dl>
        </details>
      )}
    </>
  );
}

function CatalogOnly({ song }: { song: SongDetail["song"] }) {
  return (
    <>
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="font-display text-section m-0">Datele din catalog</h2>
        <span className="text-[13px] text-gray">{plural(song.writers.length, "autor", "autori")}</span>
      </div>
      <DataTable minWidth={560}>
        <thead>
          <tr>
            <th scope="col">Autor</th>
            <th scope="col">IPI</th>
            <th scope="col" className="text-right">
              Procent
            </th>
          </tr>
        </thead>
        <tbody>
          {song.writers.map((w) => (
            <tr key={`${w.writer_ipi}-${w.writer_name}`}>
              <td data-primary className="font-bold">
                {w.writer_name}
              </td>
              <td data-label="IPI" className="num">
                {w.writer_ipi || "—"}
              </td>
              <td data-label="Procent" className="num text-right">
                {pct(w.share_pct)}
              </td>
            </tr>
          ))}
        </tbody>
      </DataTable>
    </>
  );
}

/* ---------- how the streams were linked ---------- */

function Usage({ territories }: { territories: SongDetail["territories"] }): ReactNode {
  const lines = territories.flatMap((t) => t.usage.map((u) => ({ ...u, territory: t.territory })));
  return (
    <section aria-label="Cum am legat ascultările" className="mt-16 border-t border-line pt-6">
      <h2 className="font-display m-0 text-[32px]">Cum am legat ascultările</h2>
      <ul className="m-0 mt-4 list-none divide-y divide-line/60 p-0">
        {lines.map((u) => (
          <li key={`${u.territory}-${u.title}-${u.isrc}`} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1.5 py-3 text-sm">
            <span className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-bold">{u.territory}</span>
              <span>„{u.title}”</span>
              <span className="text-gray">{u.dsps.join(", ")}</span>
            </span>
            <span className="flex items-center gap-3">
              <span className="num text-gray">{formatInt(u.streams)}</span>
              <MethodBadge method={u.match_method} />
            </span>
            {u.match_method === "llm" && <span className="w-full text-[13px] text-gray">{u.match_reason}</span>}
            {u.match_method === "title" && <span className="sr-only">{MATCH_METHODS.title}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
