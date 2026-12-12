"use client";

import { useTranslations } from "next-intl";
import { useState, useSyncExternalStore } from "react";

import { haptic } from "@/lib/native/haptics";
import { canShareFiles, shareFile } from "@/lib/native/share";

/**
 * All requests as one zip (one letter per issue + index.csv). Where the system share sheet takes files
 * (phones, Safari), it hands the zip to Mail, Drive, WhatsApp…; elsewhere it downloads.
 * `label` is the whole button text ("Download all 30 letters"); while working it says so.
 */
export function ShareZip({ territory, label, variant = "text" }: { territory?: string; label: string; variant?: "text" | "main" }) {
  const t = useTranslations("share");
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const href = `/api/corrections${territory ? `?territory=${territory}` : ""}`;

  async function run() {
    if (state === "busy") return;
    haptic("tap");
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
  const text =
    state === "busy" ? t("preparing") : state === "done" ? t("done") : state === "error" ? t("failed") : mobileShare ? t("share", { what: label }) : label;
  return (
    <button type="button" onClick={run} aria-busy={state === "busy" || undefined} className={variant === "main" ? "btn-main btn-lg" : "btn-text"}>
      {state === "busy" && variant === "main" && <span className="scan-dot" aria-hidden />}
      {text}
    </button>
  );
}
