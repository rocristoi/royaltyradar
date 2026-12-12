"use client";
// Chip-urile din bara de navigare: secțiunea aleasă se umflă și își împinge vecinele.
// Adaptat după JellyRadio (React Bits, reactbits.dev). Diferențe față de original:
// linkuri reale în loc de butoane radio, contur vizibil la tastatură, culorile din globals.css.
import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import Link from "next/link";
import { animate, motion, motionValue, useReducedMotion, useTransform, type MotionValue } from "motion/react";
import { useGo } from "@/lib/navigation";
import { haptic } from "@/lib/native/haptics";

import "./jelly-nav.css";

export interface NavItem { key: string; label: string; href: string }
interface ChipValues { x: MotionValue<number>; sx: MotionValue<number>; sy: MotionValue<number> }

// Reglajele mișcării, mai reținute decât în original (swell 0.2, barge 6). Aceleași sunt în design/screens/Nav.dc.html.
const SWELL = 0.12, BARGE = 4, SHRINK = 0.04, JELLY = 1, BOUNCE = 0.25, STAGGER = 0.022, STIFFNESS = 580;

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const MotionLink = motion.create(Link);
const spring = (k: number, m: number, bounce: number) =>
  ({ type: "spring", stiffness: k, damping: 2 * Math.sqrt(k * m) * (1 - bounce), mass: m }) as const;

function Chip({ mv, ...rest }: { mv: ChipValues } & Omit<ComponentProps<typeof MotionLink>, "style">) {
  const transform = useTransform(() => `translateX(${mv.x.get()}px) scale(${mv.sx.get()}, ${mv.sy.get()})`);
  return <MotionLink style={{ transform }} {...rest} />;
}

export function JellyNav({
  items,
  active,
  label,
  sectionOf,
}: {
  items: NavItem[];
  active?: string;
  label: string;
  /** Which item a path belongs to (a song belongs to Issues). */
  sectionOf: (path: string) => string | undefined;
}) {
  const go = useGo();
  const routeAt = items.findIndex((it) => it.key === active);
  // The dark chip: the route's, or, from the moment a page starts sliding in, the one it is going to.
  const [at, setAt] = useState(routeAt);

  const reduce = useReducedMotion();
  const root = useRef<HTMLElement>(null);
  const links = useRef<(HTMLAnchorElement | null)[]>([]);
  const widths = useRef<number[]>([]);
  const applied = useRef(at);
  const [mvs] = useState<ChipValues[]>(() =>
    items.map((_, i) => {
      const s = i === at ? 1 + SWELL : at < 0 ? 1 : 1 - SHRINK;
      return { x: motionValue(0), sx: motionValue(s), sy: motionValue(s) };
    }),
  );

  const apply = (sel: number, instant: boolean) => {
    applied.current = sel;
    setAt(sel);
    const push = ((widths.current[sel] ?? 0) * SWELL) / 2 + BARGE;
    mvs.forEach((mv, i) => {
      const far = sel < 0 ? 0 : Math.abs(i - sel);
      const x = sel < 0 ? 0 : Math.sign(i - sel) * push;
      const s = sel < 0 ? 1 : i === sel ? 1 + SWELL : 1 - SHRINK;
      if (instant || reduce) {
        mv.x.jump(x);
        mv.sx.jump(s);
        mv.sy.jump(s);
        return;
      }
      const k = STIFFNESS * (1 - 0.12 * Math.min(far, 3));
      const moving = mv.x.isAnimating() || mv.sx.isAnimating() || mv.sy.isAnimating();
      const delay = moving ? 0 : far * STAGGER;
      animate(mv.x, x, { ...spring(k, 0.9, BOUNCE), delay });
      // Întâi pe lățime, apoi pe înălțime: de aici vine senzația de jeleu.
      animate(mv.sx, s, { ...spring(k * (1 + 0.24 * JELLY), 0.9 - 0.1 * JELLY, BOUNCE + 0.3 * JELLY), delay });
      animate(mv.sy, s, { ...spring(k * (1 - 0.14 * JELLY), 0.9 + 0.05 * JELLY, BOUNCE), delay: delay + 0.05 * JELLY });
    });
  };

  useIsoLayoutEffect(() => {
    const settle = () => {
      widths.current = links.current.map((el) => el?.offsetWidth ?? 0);
      const max = Math.max(0, ...widths.current);
      root.current?.style.setProperty("--jn-pad-x", `${Math.ceil((max * SWELL * 1.3) / 2 + BARGE) + 2}px`);
      apply(applied.current, true);
    };
    settle();
    const ro = new ResizeObserver(() => {
      // Doar când se schimbă lățimea chip-urilor (font încărcat, ecran îngust), ca să nu taie animația.
      if (links.current.some((el, i) => el && el.offsetWidth !== widths.current[i])) settle();
    });
    links.current.forEach((el) => el && ro.observe(el));
    return () => ro.disconnect();
  }, []);

  // Every page change (a chip, a link in a page): the chip moves when the new page starts to slide in. Until
  // then the screen is frozen (the browser waits for the new page), and a spring started on click would jump.
  const flying = useRef(false);
  const keyboard = useRef(false);
  useEffect(() => {
    const navigate = () => {
      flying.current = true;
    };
    const slide = (e: Event) => {
      flying.current = false;
      const key = sectionOf((e as CustomEvent<{ href: string }>).detail.href);
      const sel = items.findIndex((it) => it.key === key);
      if (applied.current !== sel) apply(sel, keyboard.current);
      keyboard.current = false;
    };
    window.addEventListener("rr:navigate", navigate);
    window.addEventListener("rr:slide", slide);
    return () => {
      window.removeEventListener("rr:navigate", navigate);
      window.removeEventListener("rr:slide", slide);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, sectionOf]);
  // A change that did not come through a slide (browser back, a reload of the route): straight to the end state.
  useEffect(() => {
    if (!flying.current && applied.current !== routeAt) apply(routeAt, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeAt]);

  return (
    <nav ref={root} aria-label={label} className="jelly-nav">
      {items.map((it, i) => (
        <Chip
          key={it.href}
          mv={mvs[i]}
          ref={(el: HTMLAnchorElement | null) => { links.current[i] = el; }}
          href={it.href}
          className="jelly-nav__link"
          aria-current={i === routeAt ? "page" : undefined}
          data-on={i === at}
          draggable={false}
          onClick={(e) => {
            // Tab nou sau fereastră nouă: pagina de aici nu se schimbă.
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            if (i === at && i === routeAt) return;
            haptic("select");
            keyboard.current = e.detail === 0; // de la tastatură: fără animație, ca în original
            go(it.href);
          }}
        >
          <span className="jelly-nav__skin">{it.label}</span>
        </Chip>
      ))}
    </nav>
  );
}
