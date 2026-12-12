"use client";

import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";

import { useStandalone } from "@/lib/native/use-standalone";

const isIOSSafari = () =>
  /iP(hone|ad|od)/.test(navigator.userAgent) && /Safari/.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent);

/** iOS has no install prompt: one quiet line, only in Safari, only when not installed. */
export function IosInstallHint() {
  const standalone = useStandalone();
  const t = useTranslations("pwa");
  const ios = useSyncExternalStore(
    () => () => {},
    isIOSSafari,
    () => false,
  );
  if (!ios || standalone) return null;
  return (
    <p className="mt-10 border-t border-line pt-4 text-[13px] text-gray">
      {t("iosInstall")}
    </p>
  );
}
