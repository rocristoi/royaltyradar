"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ComponentProps, ReactNode } from "react";

import { buttonClass, Loader, type ButtonSize, type ButtonVariant } from "@/components/ui";
import { haptic } from "@/lib/native/haptics";

/** A button with a press state, a haptic tick, and the loader while its action runs. */
export function Button({
  variant = "secondary",
  size = "md",
  pending = false,
  pendingLabel,
  className = "",
  children,
  onClick,
  disabled,
  ...rest
}: ComponentProps<"button"> & { variant?: ButtonVariant; size?: ButtonSize; pending?: boolean; pendingLabel?: string }) {
  const t = useTranslations("common");
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      onClick={(e) => {
        haptic(variant === "primary" ? "tap" : "select");
        onClick?.(e);
      }}
      className={buttonClass(variant, size, className)}
    >
      {pending ? (
        <>
          <Loader size="sm" label={pendingLabel ?? t("working")} />
          {pendingLabel ?? children}
        </>
      ) : (
        children
      )}
    </button>
  );
}

/** next/link with a haptic tick: tabs, rows, chips. */
export function TapLink({ onClick, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      {...props}
      onClick={(e) => {
        haptic("select");
        onClick?.(e);
      }}
    />
  );
}

export function ButtonLink({
  variant = "secondary",
  size = "md",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <TapLink {...props} className={buttonClass(variant, size, className)} />;
}

const chip = (active: boolean) =>
  `press inline-flex h-9 shrink-0 snap-start items-center gap-2 rounded-full border px-3.5 text-[13px] font-bold ${
    active ? "border-bone bg-bone text-black" : "border-line-strong/80 text-gray hover:text-bone"
  }`;

/** A horizontally scrolling row of filter chips (links, so filters live in the URL). */
export function ChipLinks({
  label,
  items,
}: {
  label: string;
  items: { href: string; active: boolean; content: ReactNode; count?: number }[];
}) {
  return (
    <nav aria-label={label} className="-mx-5 flex snap-x gap-2 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
      {items.map((item) => (
        <TapLink key={item.href} href={item.href} scroll={false} aria-current={item.active ? "true" : undefined} className={chip(item.active)}>
          {item.content}
          {item.count !== undefined && <span className="num opacity-60">{item.count}</span>}
        </TapLink>
      ))}
    </nav>
  );
}

/** Chips that filter in place (client state). */
export function ChipButtons<T extends string>({
  label,
  value,
  onChange,
  items,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  items: { value: T; content: ReactNode; count?: number }[];
}) {
  return (
    <div role="toolbar" aria-label={label} className="-mx-5 flex snap-x gap-2 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          aria-pressed={value === item.value}
          onClick={() => {
            haptic("select");
            onChange(item.value);
          }}
          className={chip(value === item.value)}
        >
          {item.content}
          {item.count !== undefined && <span className="num opacity-60">{item.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** iOS-style segmented control. */
export function Segmented<T extends string>({
  label,
  value,
  onChange,
  items,
  disabled = false,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  items: { value: T; content: ReactNode }[];
  disabled?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-full border border-line-strong/80 p-0.5">
      {items.map((item) => {
        const on = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            onClick={() => {
              if (on) return;
              haptic("select");
              onChange(item.value);
            }}
            className={`press inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold disabled:opacity-60 ${
              on ? "bg-bone text-black" : "text-gray hover:text-bone"
            }`}
          >
            {item.content}
          </button>
        );
      })}
    </div>
  );
}
