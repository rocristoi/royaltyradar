"use client";

import { useTranslations } from "next-intl";
import { useState, useSyncExternalStore } from "react";

import { Button } from "@/components/controls";
import { haptic } from "@/lib/native/haptics";
import { canShareFiles, shareFile } from "@/lib/native/share";

/**
 * All corrections as one zip. Where the system share sheet takes files (phones, Safari), "Share"
 * hands the zip to Mail, Drive, WhatsApp…; elsewhere it downloads.
 */
export function ShareZip({ territory, label }: { territory?: string; label: string }) {
  const t = useTranslations("share");
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const href = `/api/corrections${territory ? `?territory=${territory}` : ""}`;

  async function run() {
    setState("busy");
    try {
      const res = await fetch(href);
      if (!res.ok) throw new Error(await res.text());
      const name = /filename="?([^";]+)"?/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? t("fileName");
      const file = new File([await res.blob()], name, { type: "application/zip" });
      const outcome = await shareFile(file, label);
      if (outcome !== "cancelled") haptic("success");
      setState(outcome === "cancelled" ? "idle" : "done");
      setTimeout(() => setState("idle"), 1800);
    } catch {
      haptic("warning");
      setState("error");
    }
  }

  const mobileShare = useSyncExternalStore(
    () => () => {},
    () => canShareFiles([new File([], "x.zip", { type: "application/zip" })]),
    () => false,
  );
  return (
    <Button onClick={run} pending={state === "busy"} pendingLabel={t("preparing")}>
      {state === "done" ? t("done") : state === "error" ? t("failed") : mobileShare ? t("share", { what: label }) : t("download", { what: label })}
    </Button>
  );
}
