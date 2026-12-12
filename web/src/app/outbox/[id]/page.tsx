import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getFormatter, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Chevron } from "@/components/chevron";
import { LiveStatus } from "@/components/outbox/outbox-list";
import { ApiDown, Fallback } from "@/components/ui";
import { ApiError, request } from "@/lib/api";
import type { OutboxMessage } from "@/lib/outbox";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("outbox"))("title") };
}

function load(id: string) {
  return request<OutboxMessage>(`/api/outbox/${encodeURIComponent(id)}`);
}

/** One sent request, the way the society's inbox shows it: headers, then the plain-text body. */
export default function OutboxMessagePage({ params }: PageProps<"/outbox/[id]">) {
  return (
    <main className="rr-main">
      <Suspense fallback={<Fallback />}>
        <Message params={params} />
      </Suspense>
    </main>
  );
}

async function Message({ params }: { params: PageProps<"/outbox/[id]">["params"] }) {
  const { id } = await params;
  await connection(); // live data (status, dates): rendered per request, never prerendered
  const [t, format] = await Promise.all([getTranslations("outbox"), getFormatter()]);
  let m: OutboxMessage;
  try {
    m = await load(id);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    if (e instanceof ApiError) return <ApiDown message={e.message} />;
    throw e;
  }
  const date = format.dateTime(new Date(m.created_at), { dateStyle: "full", timeStyle: "short" });
  const rows: [string, React.ReactNode][] = [
    [t("fields.from"), `${m.from_name} <${m.from_addr}>`],
    [t("fields.to"), m.society ? `${m.society} <${m.to}>` : m.to],
    [t("fields.date"), date],
    [t("fields.subject"), <strong key="s">{m.subject}</strong>],
  ];

  return (
    <>
      <Link href="/outbox" className="btn-text">
        <Chevron dir="left" />
        {t("back")}
      </Link>
      <div className="mt-4 mb-6">
        <LiveStatus initial={m} />
      </div>

      <article className="max-w-[760px] rounded-doc border border-ink bg-white">
        <dl className="m-0 grid grid-cols-[max-content_1fr] gap-x-5 gap-y-2 border-b border-line px-5 py-4 text-[14px] md:px-7">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-gray">{label}</dt>
              <dd className="m-0 min-w-0 break-words">{value}</dd>
            </div>
          ))}
          <dt className="text-[12px] text-gray">{t("fields.messageId")}</dt>
          <dd className="num m-0 min-w-0 text-[12px] break-all text-gray">{m.message_id}</dd>
        </dl>
        <div className="px-5 py-5 text-[15px] leading-relaxed whitespace-pre-wrap select-text md:px-7">{m.body}</div>
      </article>

      {m.via === "email_app" && <p className="m-0 mt-3 max-w-[760px] text-[13px] text-gray">{t("noCopy")}</p>}

      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
        {m.via === "outbox" && (
          <a href={`/api/outbox/${encodeURIComponent(m.id)}/eml`} download className="btn-ghost">
            {t("downloadEml")}
          </a>
        )}
        <Link href={`/songs/${encodeURIComponent(m.song_id)}`} className="btn-text">
          {t("openSong")}
        </Link>
      </div>
    </>
  );
}
