"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { Loader } from "@/components/ui";
import { haptic } from "@/lib/native/haptics";
import { useStandalone } from "@/lib/native/use-standalone";

const THRESHOLD = 72;
const MAX = 110;

/**
 * Pull down at the top of a screen to re-read the analysis. Only in the installed app: browsers
 * have their own, and an installed iOS app has none. A haptic tick marks the point of no return.
 */
export function PullToRefresh() {
  const standalone = useStandalone();
  const t = useTranslations("pwa");
  const router = useRouter();
  const [pull, setPull] = useState(0);
  const [pending, start] = useTransition();
  const s = useRef({ y0: null as number | null, armed: false });

  useEffect(() => {
    if (!standalone) return;
    const st = s.current;
    const down = (e: TouchEvent) => {
      st.y0 = window.scrollY <= 0 && e.touches.length === 1 ? e.touches[0].clientY : null;
      st.armed = false;
    };
    const move = (e: TouchEvent) => {
      if (st.y0 === null) return;
      const dy = e.touches[0].clientY - st.y0;
      if (dy <= 0 || window.scrollY > 0) return setPull(0);
      const eased = Math.min(MAX, dy * 0.5);
      setPull(eased);
      if (eased >= THRESHOLD && !st.armed) {
        st.armed = true;
        haptic("select");
      } else if (eased < THRESHOLD) st.armed = false;
    };
    const up = () => {
      if (st.y0 === null) return;
      st.y0 = null;
      setPull(0);
      if (st.armed) start(() => router.refresh());
    };
    window.addEventListener("touchstart", down, { passive: true });
    window.addEventListener("touchmove", move, { passive: true });
    window.addEventListener("touchend", up);
    window.addEventListener("touchcancel", up);
    return () => {
      window.removeEventListener("touchstart", down);
      window.removeEventListener("touchmove", move);
      window.removeEventListener("touchend", up);
      window.removeEventListener("touchcancel", up);
    };
  }, [standalone, router]);

  if (!standalone || (pull === 0 && !pending)) return null;
  const shown = pending ? THRESHOLD : pull;
  return (
    <div
      aria-hidden={!pending}
      className="pointer-events-none fixed inset-x-0 top-[calc(48px+var(--safe-top))] z-30 flex justify-center md:top-24"
      style={{ transform: `translateY(${shown - 40}px)`, opacity: Math.min(1, shown / THRESHOLD) }}
    >
      <Loader size="sm" label={t("refreshing")} />
    </div>
  );
}
