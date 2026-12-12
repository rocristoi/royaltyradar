import Link from "next/link";
import { Suspense } from "react";

import DecryptedText from "@/components/reactbits/DecryptedText";
import { ResolveButton } from "@/components/resolve-button";
import { ApiDown, Card, Code, PendingNotice, SeverityBadge, Skeleton, Table } from "@/components/ui";
import { api, attempt } from "@/lib/api";
import { ERROR_TYPES, formatEur, formatInt, MATCH_METHODS } from "@/lib/labels";
import type { Issue, Registration, SongDetail, Writer } from "@/lib/types";
import { Country } from "@/components/flag";

export default function SongPage({ params }: PageProps<"/songs/[id]">) {
  return (
    <>
      <Link href="/songs" className="mb-4 inline-block text-sm text-muted hover:text-text">
        ← Piese
      </Link>
      <Suspense fallback={<SongSkeleton />}>
        <Song params={params} />
      </Suspense>
    </>
  );
}

async function Song({ params }: { params: PageProps<"/songs/[id]">["params"] }) {
  const id = decodeURIComponent((await params).id);
  const [[detail, error], [list]] = await Promise.all([attempt(api.song(id)), attempt(api.issues({ song_id: id }))]);
  if (error) {
    return error.status === 404 ? (
      <p className="text-sm text-muted">Piesa {id} nu e în catalog.</p>
    ) : (
      <ApiDown message={error.message} />
    );
  }

  const { song } = detail;
  const issues = list?.issues ?? [];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">{song.title}</h1>
        <p className="mt-1 text-sm text-muted">{song.artists}</p>
        <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm">
          {(
            [
              ["ID", song.song_id],
              ["ISRC", song.isrc],
              ["ISWC", song.iswc],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="flex gap-2">
              <dt className="text-muted">{k}</dt>
              <dd className="font-mono">
                {v ? (
                  <DecryptedText text={v} animateOn="view" sequential revealDirection="start" speed={35} encryptedClassName="text-muted" />
                ) : (
                  "—"
                )}
              </dd>
            </div>
          ))}
        </dl>
      </header>

      {list?.pending && <PendingNotice step={list.pending} />}

      {issues.length > 0 && (
        <Card title={`Probleme · ${issues.length}`}>
          <ul className="-my-5 divide-y divide-border">
            {issues.map((issue) => (
              <IssueRow key={`${issue.territory}-${issue.error_type}`} issue={issue} />
            ))}
          </ul>
        </Card>
      )}

      <Card title="Catalog · autori și cote">
        <WritersTable writers={song.writers} />
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {detail.territories.map((t) => (
          <TerritoryCard key={t.territory} catalog={song.writers} territory={t} />
        ))}
      </div>
    </div>
  );
}

function IssueRow({ issue }: { issue: Issue }) {
  return (
    <li className="grid gap-4 py-5 md:grid-cols-[1fr_auto]">
      <div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <SeverityBadge severity={issue.severity} />
          <span className="font-medium">{ERROR_TYPES[issue.error_type]}</span>
          <Country code={issue.territory} className="text-muted" />
        </div>
        {issue.note && <p className="mt-1.5 text-sm text-muted">{issue.note}</p>}
        <div className="mt-3">
          <ResolveButton songId={issue.song_id} territory={issue.territory} errorType={issue.error_type} />
        </div>
      </div>
      <div className="tabular text-right">
        <div className="text-lg font-semibold">{formatEur(issue.blocked_eur)}</div>
        <div className="text-xs text-muted">{formatInt(issue.streams)} ascultări</div>
      </div>
    </li>
  );
}

function sumShares(rows: Writer[]) {
  return Math.round(rows.reduce((sum, r) => sum + (r.share_pct ?? 0), 0) * 100) / 100;
}

function WritersTable({ writers }: { writers: Writer[] }) {
  const total = sumShares(writers);
  return (
    <Table>
      <thead>
        <tr>
          <th>Autor</th>
          <th>IPI</th>
          <th className="text-right">Cotă</th>
        </tr>
      </thead>
      <tbody>
        {writers.map((w) => (
          <tr key={`${w.writer_ipi}-${w.writer_name}`}>
            <td>{w.writer_name}</td>
            <td className="font-mono text-xs">{w.writer_ipi}</td>
            <td className="tabular text-right">{w.share_pct}%</td>
          </tr>
        ))}
        <tr>
          <td colSpan={2} className="text-xs text-muted">
            Total
          </td>
          <td className={`tabular text-right font-medium ${Math.abs(total - 100) > 0.01 ? "text-serious" : ""}`}>
            {total}%
          </td>
        </tr>
      </tbody>
    </Table>
  );
}

/** Same rule as the engine: case and diacritics do not make a different person. */
const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .trim()
    .toLocaleLowerCase("ro");

/** A registration row next to the catalog writer it should describe; differences are flagged. */
function compare(reg: Registration, catalog: Writer[]) {
  const match =
    catalog.find((w) => w.writer_ipi && w.writer_ipi === reg.writer_ipi) ??
    catalog.find((w) => norm(w.writer_name) === norm(reg.writer_name));
  return {
    name: !match || norm(match.writer_name) !== norm(reg.writer_name),
    ipi: !match || match.writer_ipi !== reg.writer_ipi,
    share: !match || match.share_pct !== reg.share_pct,
    expected: match,
  };
}

function Diff({ off, expected, children }: { off: boolean; expected?: string; children: React.ReactNode }) {
  if (!off) return <>{children}</>;
  return (
    <span className="text-serious" title={expected !== undefined ? `În catalog: ${expected}` : "Nu e în catalog"}>
      {children}
      <span className="sr-only"> (diferit de catalog{expected !== undefined ? `: ${expected}` : ""})</span>
    </span>
  );
}

function TerritoryCard({ territory: t, catalog }: { territory: SongDetail["territories"][number]; catalog: Writer[] }) {
  const regs = t.registrations;
  const total = sumShares(regs);
  const society = regs[0]?.society ?? t.society;

  return (
    <Card
      title={
        <span>
          <Country code={t.territory} size="md" />
          {society && <span className="ml-2 font-normal text-muted">· {society}</span>}
        </span>
      }
      actions={<span className="tabular text-xs text-muted">{formatInt(t.streams)} ascultări</span>}
    >
      {t.usage.length > 0 && (
        <ul className="mb-9 space-y-1.5 text-xs">
          {t.usage.map((u) => (
            <li key={`${u.title}-${u.isrc}`} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
              <span>
                <span className="text-text">„{u.title}”</span>{" "}
                <span className="text-muted">
                  · {u.dsps.join(", ")} · legat prin {MATCH_METHODS[u.match_method] ?? u.match_method}
                </span>
                {u.match_method === "llm" && <span className="block text-muted">{u.match_reason}</span>}
              </span>
              <span className="tabular text-muted">{formatInt(u.streams)}</span>
            </li>
          ))}
        </ul>
      )}

      {regs.length === 0 ? (
        <p className="text-sm">
          {t.streams > 0 ? (
            <span className="text-critical">Ascultată aici, dar neînregistrată.</span>
          ) : (
            <span className="text-muted">Nicio înregistrare, nicio ascultare.</span>
          )}
        </p>
      ) : (
        <>
          <Table>
            <thead>
              <tr>
                <th>Autor</th>
                <th>IPI</th>
                <th className="text-right">Cotă</th>
              </tr>
            </thead>
            <tbody>
              {regs.map((reg, i) => {
                const d = compare(reg, catalog);
                return (
                  <tr key={i}>
                    <td>
                      <Diff off={d.name} expected={d.expected?.writer_name}>
                        {reg.writer_name}
                      </Diff>
                    </td>
                    <td className="font-mono text-xs">
                      <Diff off={d.ipi} expected={d.expected?.writer_ipi}>
                        {reg.writer_ipi || "—"}
                      </Diff>
                    </td>
                    <td className="tabular text-right">
                      <Diff off={d.share} expected={d.expected ? `${d.expected.share_pct}%` : undefined}>
                        {reg.share_pct}%
                      </Diff>
                    </td>
                  </tr>
                );
              })}
              <tr>
                <td colSpan={2} className="text-xs text-muted">
                  Total
                </td>
                <td className={`tabular text-right font-medium ${Math.abs(total - 100) > 0.01 ? "text-serious" : ""}`}>
                  {total}%
                </td>
              </tr>
            </tbody>
          </Table>
          <dl className="mt-8 space-y-1 text-xs text-muted">
            <div>
              Titlu înregistrat: <span className="text-text">{regs[0].title}</span>
            </div>
            <div>
              ISWC: {regs[0].iswc ? <Code>{regs[0].iswc}</Code> : <span className="text-serious">lipsește</span>}
            </div>
          </dl>
        </>
      )}
    </Card>
  );
}

function SongSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-24" />
      <Skeleton className="h-48" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-56" />
        <Skeleton className="h-56" />
      </div>
    </div>
  );
}
