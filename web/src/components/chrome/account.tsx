"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";

import { haptic } from "@/lib/native/haptics";
import { useInstallPrompt } from "@/lib/native/install";
import type { Publisher } from "@/lib/types";

/* The signed-in publisher, shared with the request panel (it signs the emails). */
let current: Publisher | null = null;
const listeners = new Set<() => void>();
export function usePublisher() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => null,
  );
}

/** Profile picture of the signed-in contact (a generated face: the label and person are hypothetical). */
function Avatar({ size = 32 }: { size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a 22 kB local avatar, nothing to optimise
    <img
      src="/avatar-andreea-popescu-6d8403a7.jpg"
      alt=""
      width={size}
      height={size}
      draggable={false}
      className="shrink-0 rounded-full bg-step-3 object-cover ring-1 ring-ink/15"
      style={{ width: size, height: size }}
    />
  );
}

/** The account at the end of the nav pill: name, role and label beside the avatar (avatar only on phones); it opens a card with the details. */
export function AccountMenu({ publisher, songs }: { publisher: Publisher | null; songs: number | null }) {
  const t = useTranslations("account");
  const tn = useTranslations("nav");
  const { available: installable, install } = useInstallPrompt();
  // closed → open (animates in) → closing (animates out) → closed
  const [phase, setPhase] = useState<"closed" | "open" | "closing">("closed");
  const open = phase === "open";
  const box = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    current = publisher;
    listeners.forEach((l) => l());
  }, [publisher]);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setPhase("closing");
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setPhase("closing");
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  if (!publisher) {
    // Space held while the account loads (name lines + avatar), so the bar does not jump.
    return (
      <span aria-hidden className="ml-1 flex h-10 shrink-0 items-center gap-2.5 pr-[3px] sm:pl-3">
        <span className="hidden flex-col items-end gap-1.5 sm:flex">
          <span className="block h-2.5 w-24 rounded-full bg-step-2" />
          <span className="block h-2 w-32 rounded-full bg-step-2" />
        </span>
        <span className="block size-[34px] rounded-full bg-step-2" />
      </span>
    );
  }

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={t("menu", { contact: publisher.contact, label: publisher.name })}
        onClick={() => {
          haptic("select");
          setPhase((p) => (p === "open" ? "closing" : "open"));
        }}
        className={`press ml-1 flex h-10 shrink-0 items-center gap-2.5 rounded-full pr-[3px] pl-[3px] text-right transition-colors sm:pl-3.5 [@media(hover:hover)]:hover:bg-step-2 ${open ? "bg-step-2" : ""}`}
      >
        {/* Who is operating the app, left of the picture. Phones keep only the avatar: the pill has no room. */}
        <span className="hidden flex-col items-end leading-tight sm:flex">
          <span className="text-[13px] font-semibold whitespace-nowrap text-ink">{publisher.contact}</span>
          <span className="text-[11.5px] whitespace-nowrap text-gray">
            {publisher.role}
            <span className="hidden lg:inline"> · {publisher.name}</span>
          </span>
        </span>
        <Avatar size={34} />
      </button>

      {phase !== "closed" && (
        <div
          id={id}
          role="dialog"
          aria-label={publisher.contact}
          data-state={phase}
          onAnimationEnd={(e) => e.target === e.currentTarget && phase === "closing" && setPhase("closed")}
          className="acct-card absolute top-[calc(100%+14px)] right-0 z-50 w-[300px] rounded-[24px] border border-line bg-white p-5 text-left shadow-[0_18px_40px_-24px_rgba(17,17,16,0.45)]"
        >
          <div className="acct-row flex items-center gap-3.5" style={{ ["--i" as string]: 0 }}>
            <Avatar size={44} />
            <div className="min-w-0">
              <p className="m-0 truncate text-[15px] font-bold">{publisher.contact}</p>
              <p className="m-0 truncate text-[13px] text-gray">{publisher.role}</p>
            </div>
          </div>
          <dl className="acct-row m-0 mt-4 grid gap-1.5 border-t border-line pt-4 text-[13px]" style={{ ["--i" as string]: 1 }}>
            <div className="flex justify-between gap-4">
              <dt className="text-gray">{publisher.name}</dt>
              <dd className="m-0 text-ink">{publisher.city}</dd>
            </div>
            {songs !== null && <dd className="m-0 text-gray">{t("catalog", { count: songs })}</dd>}
          </dl>
          <p className="acct-row m-0 mt-4 flex items-center gap-2 text-[12px] text-gray" style={{ ["--i" as string]: 2 }}>
            <span className="size-1.5 rounded-full bg-[#2f9e44]" aria-hidden />
            {t("signedIn")}
          </p>
          <p className="acct-row m-0 mt-2 text-[12px] leading-snug text-gray" style={{ ["--i" as string]: 3 }}>
            {t("signs")}
          </p>
          {installable && (
            <button
              type="button"
              onClick={() => {
                haptic("tap");
                void install();
              }}
              className="btn-ghost acct-row mt-4 w-full"
              style={{ ["--i" as string]: 4 }}
            >
              {tn("install")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
