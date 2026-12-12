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

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      className="grid shrink-0 place-items-center rounded-full bg-step-3 font-bold text-bone ring-1 ring-bone/20"
    >
      {initials(name)}
    </span>
  );
}

/** The account in the nav: avatar, name and label; opens a small card with the details. */
export function AccountMenu({ publisher, songs, compact = false }: { publisher: Publisher | null; songs: number | null; compact?: boolean }) {
  const t = useTranslations("account");
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    current = publisher;
    listeners.forEach((l) => l());
  }, [publisher]);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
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
          setOpen((o) => !o);
        }}
        className={`press flex items-center gap-2.5 rounded-full text-left hover:bg-bone/8 ${compact ? "p-0.5" : "py-1 pr-4 pl-1"}`}
      >
        <Avatar name={publisher.contact} size={compact ? 32 : 36} />
        {!compact && (
          <span className="flex flex-col leading-tight">
            <span className="text-[13px] font-semibold whitespace-nowrap text-bone">{publisher.contact}</span>
            <span className="text-[12px] whitespace-nowrap text-gray">{publisher.name}</span>
          </span>
        )}
      </button>

      {open && (
        <div
          id={id}
          role="dialog"
          aria-label={publisher.contact}
          className="absolute top-[calc(100%+10px)] right-0 z-50 w-[300px] rounded-doc border border-line-strong bg-step-2 p-5 text-left"
        >
          <div className="flex items-center gap-3.5">
            <Avatar name={publisher.contact} size={44} />
            <div className="min-w-0">
              <p className="m-0 truncate text-[15px] font-bold">{publisher.contact}</p>
              <p className="m-0 truncate text-[13px] text-gray">{publisher.role}</p>
            </div>
          </div>
          <dl className="m-0 mt-4 grid gap-1.5 border-t border-line pt-4 text-[13px]">
            <div className="flex justify-between gap-4">
              <dt className="text-gray">{publisher.name}</dt>
              <dd className="m-0 text-bone">{publisher.city}</dd>
            </div>
            {songs !== null && <dd className="m-0 text-gray">{t("catalog", { count: songs })}</dd>}
          </dl>
          <p className="m-0 mt-4 flex items-center gap-2 text-[12px] text-gray">
            <span className="size-1.5 rounded-full bg-[#53c556]" aria-hidden />
            {t("signedIn")}
          </p>
          <p className="m-0 mt-2 text-[12px] leading-snug text-gray-dim">{t("signs")}</p>
        </div>
      )}
    </div>
  );
}
