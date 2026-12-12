"use client";

import type { ReactNode } from "react";

import { haptic } from "@/lib/native/haptics";

/** A small segmented control (the language of a request). */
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
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-full border border-line-strong p-0.5">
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
              on ? "bg-ink text-white" : "text-gray hover:text-ink"
            }`}
          >
            {item.content}
          </button>
        );
      })}
    </div>
  );
}
