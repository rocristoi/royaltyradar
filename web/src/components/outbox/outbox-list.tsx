"use client";

import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import { SentLine, StatusIcon } from "@/components/outbox/send-controls";
import { Loader } from "@/components/ui";
import { clearOutbox, useOutbox, type OutboxMessage } from "@/lib/outbox";

/** Every request sent, newest first, live while any is still on its way. */
export function OutboxList() {
  const t = useTranslations("outbox");
  const format = useFormatter();
  const messages = useOutbox();

  if (messages === null) {
    return (
      <div className="py-16">
        <Loader label={t("loading")} />
      </div>
    );
  }
  if (!messages.length) return <p className="m-0 py-10 text-[15px] text-gray">{t("empty")}</p>;

  return (
    <>
      <div className="mt-8 flex items-center justify-between gap-4">
        <p className="readout m-0">{t("count", { count: messages.length })}</p>
        <button
          type="button"
          className="btn-text"
          onClick={() => {
            if (window.confirm(t("clearConfirm"))) void clearOutbox();
          }}
        >
          {t("clear")}
        </button>
      </div>
      <ul aria-label={t("listLabel")} className="m-0 list-none border-t border-line p-0">
        {messages.map((m) => (
          <li key={m.id} className="border-b border-line">
            <Link href={`/outbox/${m.id}`} className="grid gap-x-6 gap-y-1 px-1 py-4 hover:bg-step-1 md:grid-cols-[150px_220px_1fr_auto] md:items-baseline">
              <span className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                <StatusIcon status={m.via === "email_app" ? "delivered" : m.status} />
                {m.via === "email_app" ? t("status.emailApp") : t(`status.${m.status}`)}
              </span>
              <span className="min-w-0 truncate text-[14px]">
                <span className="font-semibold">{m.society}</span> <span className="text-gray">{m.to}</span>
              </span>
              <span className="min-w-0 truncate text-[14px]">
                {m.subject} <span className="text-gray">· {m.title}</span>
              </span>
              <span className="num text-[13px] text-gray">
                {format.dateTime(new Date(m.created_at), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

/** One message's status on its own page, kept live from the outbox store. */
export function LiveStatus({ initial }: { initial: OutboxMessage }) {
  const messages = useOutbox();
  return <SentLine message={messages?.find((m) => m.id === initial.id) ?? initial} />;
}
