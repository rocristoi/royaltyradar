import type { Metadata } from "next";
import { Suspense } from "react";

import { UploadForm } from "@/components/upload-form";
import { ApiDown, Card, Code, PageHeader, Skeleton } from "@/components/ui";
import { api, attempt } from "@/lib/api";
import { formatInt, formatRate } from "@/lib/labels";
import { Flag } from "@/components/flag";

export const metadata: Metadata = { title: "Import date" };

export default function ImportPage() {
  return (
    <>
      <PageHeader
        title="Import date"
        description="Cele trei CSV-uri, în formatul fix din data/README.md. Încărcarea înlocuiește setul curent din API."
      />
      <div className="grid gap-6 lg:grid-cols-5">
        <Card title="Încarcă CSV-uri" className="lg:col-span-3">
          <UploadForm />
        </Card>
        <div className="space-y-6 lg:col-span-2">
          <Suspense fallback={<Skeleton className="h-64" />}>
            <Current />
          </Suspense>
        </div>
      </div>
    </>
  );
}

async function Current() {
  const [overview, error] = await attempt(api.overview());
  if (error) return <ApiDown message={error.message} />;
  const { dataset, settings } = overview;

  return (
    <>
      <Card title="Setul curent">
        <dl className="space-y-2 text-sm">
          <Row label="Sursa" value={<Code>{dataset.source}</Code>} />
          <Row label="catalog.csv" value={`${formatInt(dataset.counts.catalog)} rânduri`} />
          <Row label="registrations.csv" value={`${formatInt(dataset.counts.registrations)} rânduri`} />
          <Row label="dsp_usage.csv" value={`${formatInt(dataset.counts.dsp_usage)} rânduri`} />
        </dl>
      </Card>
      <Card title="Ipoteze (din .env, afișate pe scenă)">
        <dl className="space-y-2 text-sm">
          {Object.entries(settings.rates).map(([t, rate]) => (
            <Row
              key={t}
              label={
                <span className="inline-flex items-center gap-1.5">
                  Tarif / ascultare · <Flag code={t} size="xs" /> {t}
                </span>
              }
              value={formatRate(rate)}
            />
          ))}
          <Row label="În risc fără ISWC / cu alt titlu" value={`${settings.risk_missing_iswc}% / ${settings.risk_title}%`} />
          <Row label="Prag potrivire titlu" value={`≥ ${settings.fuzzy_high}`} />
          <Row label="Zonă decisă de AI" value={`${settings.fuzzy_low}–${settings.fuzzy_high}`} />
          <Row label="Model" value={<Code>{settings.model}</Code>} />
        </dl>
      </Card>
    </>
  );
}

function Row({ label, value }: { label: React.ReactNode; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="tabular text-right">{value}</dd>
    </div>
  );
}
