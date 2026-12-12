"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";

import { haptic } from "@/lib/native/haptics";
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
      src="/avatar-andreea-popescu.jpg"
      alt=""
      width={size}
      height={size}
      draggable={false}
      className="shrink-0 rounded-full bg-step-3 object-cover ring-1 ring-bone/20"
      style={{ width: size, height: size }}
    />
  );
}

/** The account in the nav: avatar, name and label; opens a small card with the details. */
export function AccountMenu({ publisher, songs, compact = false }: { publisher: Publisher | null; songs: number | null; compact?: boolean }) {
  const t = useTranslations("account");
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
    // Space held while the account loads, so the bar does not jump.
    return <span aria-hidden className={`block rounded-full bg-step-3 ${compact ? "size-8" : "h-11 w-44"}`} />;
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
        className={`press flex items-center gap-2.5 rounded-full text-right transition-colors hover:bg-bone/8 ${open ? "bg-bone/8" : ""} ${compact ? "p-0.5" : "py-1 pr-1 pl-4"}`}
      >
        {!compact && (
          <span className="flex flex-col items-end leading-tight">
            <span className="text-[13px] font-semibold whitespace-nowrap text-bone">{publisher.contact}</span>
            <span className="text-[12px] whitespace-nowrap text-gray">{publisher.name}</span>
          </span>
        )}
        <Avatar size={compact ? 32 : 36} />
      </button>

      {phase !== "closed" && (
        <div
          id={id}
          role="dialog"
          aria-label={publisher.contact}
          data-state={phase}
          onAnimationEnd={(e) => e.target === e.currentTarget && phase === "closing" && setPhase("closed")}
          className="acct-card absolute top-[calc(100%+10px)] right-0 z-50 w-[300px] rounded-doc border border-line-strong bg-step-2 p-5 text-left"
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
              <dd className="m-0 text-bone">{publisher.city}</dd>
            </div>
            {songs !== null && <dd className="m-0 text-gray">{t("catalog", { count: songs })}</dd>}
          </dl>
          <p className="acct-row m-0 mt-4 flex items-center gap-2 text-[12px] text-gray" style={{ ["--i" as string]: 2 }}>
            <span className="size-1.5 rounded-full bg-[#53c556]" aria-hidden />
            {t("signedIn")}
          </p>
          <p className="acct-row m-0 mt-2 text-[12px] leading-snug text-gray-dim" style={{ ["--i" as string]: 3 }}>
            {t("signs")}
          </p>
        </div>
      )}
    </div>
  );
}
