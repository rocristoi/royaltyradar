"use client";

import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

import { haptic } from "@/lib/native/haptics";
import {
  looksLikeEmail,
  markSentElsewhere,
  removeNote,
  sendEmail,
  useSentMessage,
  type OutboxIssue,
  type OutboxMessage,
} from "@/lib/outbox";

export type SendControlsProps = {
  /** The issue the request answers (issue_id keys the "sent" state). */
  issue: OutboxIssue;
  /** Shown on the button: "Send to GEMA". */
  society: string;
  /** The email exactly as shown to the user; the host owns the To field and the letter. */
  to: string;
  subject: string;
  body: string;
  lang: string;
  /** False while the letter is still being written. */
  ready: boolean;
  /** "main" (default) is the screen's one main button; "ghost" when the screen already has one. */
  variant?: "main" | "ghost";
};

/**
 * Send a request through the demo outbox, then follow it: queued → sending → delivered, with a link
 * to the email as the society receives it. Also notes requests sent from the user's own email app.
 */
export function SendControls({ issue, society, to, subject, body, lang, ready, variant = "main" }: SendControlsProps) {
  const t = useTranslations("outbox");
  const sent = useSentMessage(issue.issue_id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const email = { to: to.trim(), subject, body, lang };
  const canSend = ready && !busy && looksLikeEmail(to) && subject.trim() !== "" && body.trim() !== "";

  async function run(action: () => Promise<{ ok: boolean; error?: string }>) {
    setBusy(true);
    setError(null);
    const result = await action();
    setBusy(false);
    if (result.ok) haptic("success");
    else {
      haptic("warning");
      setError(result.error ?? t("failedGeneric"));
    }
  }

  if (sent) {
    return (
      <div className="flex flex-col gap-2">
        <SentLine message={sent} />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          {sent.via === "outbox" ? (
            <>
              <Link href={`/outbox/${sent.id}`} className="btn-text">
                {t("viewInOutbox")}
              </Link>
              {sent.status === "delivered" && (
                <button type="button" className="btn-text" disabled={!canSend} onClick={() => run(() => sendEmail(issue, email))}>
                  {t("sendAgain")}
                </button>
              )}
            </>
          ) : (
            <button type="button" className="btn-text" disabled={busy} onClick={() => run(() => removeNote(sent.id))}>
              {t("undo")}
            </button>
          )}
        </div>
        {error && <ErrorLine text={error} />}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <button
          type="button"
          className={`${variant === "main" ? "btn-main" : "btn-ghost"} disabled:cursor-not-allowed disabled:opacity-40`}
          disabled={!canSend}
          onClick={() => run(() => sendEmail(issue, email))}
        >
          {busy ? t("sending") : t("send", { society })}
        </button>
        <button type="button" className="btn-text" disabled={!canSend} onClick={() => run(() => markSentElsewhere(issue, email))}>
          {t("markSentElsewhere")}
        </button>
      </div>
      {ready && to.trim() !== "" && !looksLikeEmail(to) && <ErrorLine text={t("badAddress")} />}
      {error && <ErrorLine text={error} />}
    </div>
  );
}

/** "Delivered to works@gema.example · 12 Dec, 20:41", live while it is on its way. */
export function SentLine({ message }: { message: OutboxMessage }) {
  const t = useTranslations("outbox");
  const format = useFormatter();
  const time = format.dateTime(new Date(message.delivered_at ?? message.created_at), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const text =
    message.via === "email_app"
      ? t("sentElsewhere", { time })
      : message.status === "delivered"
        ? t("deliveredTo", { to: message.to, time })
        : message.status === "failed"
          ? t("failed", { error: message.error ?? "" })
          : t(message.status === "queued" ? "queuedFor" : "sendingTo", { to: message.to });
  return (
    <p className="m-0 flex items-center gap-2 text-[15px] font-semibold text-ink" role="status" aria-live="polite">
      <StatusIcon status={message.via === "email_app" ? "delivered" : message.status} />
      <span className="num">{text}</span>
    </p>
  );
}

export function StatusIcon({ status }: { status: OutboxMessage["status"] }) {
  const path = {
    queued: <path d="M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />,
    sending: <path d="M4 12h13m0 0-5-5m5 5-5 5M20 5v14" />,
    delivered: <path d="m5 12.5 4.5 4.5L19 7.5" />,
    failed: <path d="M12 8v5m0 3.5v.5M10.3 3.9 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0Z" />,
  }[status];
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0" aria-hidden>
      {path}
    </svg>
  );
}

function ErrorLine({ text }: { text: string }) {
  return <p className="m-0 text-[13px] text-critical">{text}</p>;
}
