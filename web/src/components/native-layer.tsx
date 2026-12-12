"use client";

import { useTranslations } from "next-intl";
import { useOffline } from "next/offline";
import { useEffect } from "react";

import { buttonClass } from "@/components/ui";

/** Registers the service worker (production only: in dev it would cache stale bundles). */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
  }, []);
  return null;
}

/** A thin bar under the nav while the network is gone; navigations and actions wait and retry. */
export function OfflineBar() {
  const offline = useOffline();
  const t = useTranslations("pwa");
  if (!offline) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-0 top-[calc(48px+var(--safe-top))] z-30 border-b border-line bg-step-2 px-5 py-2 text-center text-[13px] text-bone md:top-[88px] md:mx-auto md:max-w-[480px] md:rounded-full md:border"
    >
      {t("offlineBar")}
    </div>
  );
}

type BadgeNavigator = Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };

/** The installed app's icon shows how many problems are open, like a mail count. */
export function AppBadge({ count }: { count: number }) {
  useEffect(() => {
    const nav = navigator as BadgeNavigator;
    if (!nav.setAppBadge) return;
    (count > 0 ? nav.setAppBadge(count) : nav.clearAppBadge?.())?.catch(() => {});
  }, [count]);
  return null;
}

/** "Try again" on the offline page; it also reloads by itself when the network returns. */
export function OfflineRetry({ label }: { label: string }) {
  useEffect(() => {
    const reload = () => location.reload();
    window.addEventListener("online", reload);
    return () => window.removeEventListener("online", reload);
  }, []);
  return (
    <button type="button" onClick={() => location.reload()} className={buttonClass("primary", "md", "mt-8")}>
      {label}
    </button>
  );
}
