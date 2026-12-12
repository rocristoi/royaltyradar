"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { GlobeEngine, MARKS, TIMELINE, VIEWS, type DenseGlobe, type GlobeAsk, type GlobeFill, type GlobeMode, type GlobePose, type GlobeView, type Mood, type Share } from "./globe-engine";
import "./globe.css";

import { HANDOFF } from "@/lib/navigation";

const cache = new Map<string, Promise<unknown>>();
const load = <T,>(url: string): Promise<T> => {
  if (!cache.has(url)) cache.set(url, fetch(url).then((r) => r.json()));
  return cache.get(url) as Promise<T>;
};
/** spin (toate paginile): setul dens + țările marcate. sequence (harta plată): țările marcate + completarea. */
const loadData = (mode: GlobeMode) =>
  Promise.all([
    mode === "spin" ? load<DenseGlobe>("/globe-dense.json") : load<number[]>("/globe-data.json"),
    mode === "sequence" ? load<GlobeFill>("/globe-fill.json") : undefined,
    mode === "spin" ? load<number[]>("/globe-data.json") : undefined,
  ]);

/** The data once loaded, per mode: a globe that comes back (a page shown again) starts in the same frame. */
type GlobeData = Awaited<ReturnType<typeof loadData>>;
const loaded = new Map<GlobeMode, GlobeData>();
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

// Un singur glob în toată aplicația. Pagina care pleacă notează cum stă globul, cealaltă îl continuă de acolo.
type Handoff = GlobePose & { share: Share; mood?: Mood; t: number };
/** Pe astea nu se prinde globul. */
const NOT_GLOBE = "a,button,input,select,label,p,table,.glass-card,.upa,.glass-nav";
const ease = (t: number) => { // cubic-bezier(0.65, 0, 0.35, 1), aceeași curbă ca paginile
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  let lo = 0, hi = 1, u = t;
  for (let i = 0; i < 24; i++) {
    u = (lo + hi) / 2;
    if (3 * (1 - u) * (1 - u) * u * 0.65 + 3 * (1 - u) * u * u * 0.35 + u * u * u < t) lo = u; else hi = u;
  }
  return 3 * (1 - u) * u * u + u * u * u;
};

export interface GlobeProps extends GlobeAsk {
  /** spin = globul mare, pe toate paginile; sequence = harta plată, la starea finală cu at={TIMELINE.end}; compact = 32 px în bara de navigare */
  mode: GlobeMode;
  /** Moment fix din cronologie (ms). Lipsă = animat. Folosit pentru cadrele-cheie și pentru slide-uri. */
  at?: number;
  fitLeft?: number;
  fitRight?: number;
  /** Doar spin, când pagina nu are un element .globe-spot: centrul (fracție din lățime) și raza (fracție din înălțime). */
  spinX?: number;
  spinR?: number;
  /** Pagina pe care stă: culorile și încotro privește. „issues” și pentru Song și Registration. */
  view?: GlobeView;
  /** Doar pe Potriviri: ce parte din puncte e aprinsă, de ex. [0.97, 1] = 3%. */
  share?: readonly [number, number] | null;
  labels?: boolean;
  className?: string;
  ariaLabel?: string;
}

export function Globe({ mode, at, fitLeft, fitRight, spinX, spinR, view = "import", share = null, country = null, hint = null, done = null, scan = false, labels = true, className, ariaLabel }: GlobeProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const marks = useRef<HTMLDivElement>(null);
  const live = useRef<GlobeEngine | null>(null);
  const redraw = useRef<() => void>(() => {});
  const shareRef = useRef(share);
  const ask = useRef<GlobeAsk>({ country, hint, done, scan });
  const V = VIEWS[view];

  // schimbarea procentului nu repornește globul
  useEffect(() => {
    shareRef.current = share;
    live.current?.setShare(share);
    if (live.current?.still) redraw.current();
  }, [share?.[0], share?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  // nici țara aleasă, nici cât e rezolvat: globul le citește la fiecare cadru
  useEffect(() => {
    ask.current = { country, hint, done, scan }; // read by the engine once it has loaded, and at every frame
    if (!live.current) return;
    live.current.ask = ask.current;
    if (live.current.still) redraw.current();
  }, [country, hint, scan, done?.join()]); // eslint-disable-line react-hooks/exhaustive-deps

  // A layout effect, and no wait for data already loaded: the globe draws its first frame (where the page
  // before left it) before the browser takes its picture of the new page. A page that Next kept hidden still
  // holds its old picture in the canvas, which would flash for a frame otherwise.
  useIsoLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let engine: GlobeEngine | null = null;
    let raf = 0;
    let cur = 0;
    let alive = true;
    const place = () => {
      if (!engine || !marks.current) return;
      engine.marks(cur).forEach((m, i) => {
        const el = marks.current?.children[i] as HTMLElement | undefined;
        if (el) { el.style.transform = `translate(${m.x.toFixed(1)}px,${m.y.toFixed(1)}px)`; el.style.opacity = String(m.opacity); }
      });
    };
    // 'rr:navigate' { from, to } se trimite pe window înainte de document.startViewTransition (vezi CLAUDE.md, „Mișcare” 8)
    const save = () => {
      if (engine?.pose) sessionStorage.setItem(HANDOFF, JSON.stringify({ ...engine.pose, share: engine.share, mood: engine.mood, t: Date.now() } satisfies Handoff));
    };
    if (mode === "spin") window.addEventListener("rr:navigate", save);
    // locul globului: elementul gol .globe-spot al paginii
    // Its own page's spot: Next keeps a few earlier pages mounted but hidden (Activity), each with its own spot.
    const spot = mode === "spin" ? (canvas.closest("main")?.querySelector(".globe-spot") ?? document.querySelector(".globe-spot")) : null;
    let away = false; // derulat în afara ecranului: nu mai desenează
    const io = new IntersectionObserver((l) => { away = !l[l.length - 1].isIntersecting; });
    const ro = new ResizeObserver(() => {
      if (!engine) return;
      engine.resize(spot);
      engine.draw(cur);
      place();
    });

    // rotit cu mâna; pe touch, pagina se derulează în continuare pe verticală (touch-action în globe.css)
    const root = document.documentElement;
    let pid = -1;
    const on = (e: PointerEvent) => !(e.target as Element).closest?.(NOT_GLOBE) && !!engine?.over(e.clientX, e.clientY);
    const still = () => { if (engine?.still) { engine.draw(cur); place(); } };
    const down = (e: PointerEvent) => { if (e.button || !on(e)) return; pid = e.pointerId; engine!.grab(e.clientX, e.clientY); root.classList.add("rr-grabbing"); };
    const move = (e: PointerEvent) => {
      if (!engine?.held) { if (e.pointerType === "mouse") root.classList.toggle("rr-grab", on(e)); return; }
      if (e.pointerId === pid) { engine.move(e.clientX, e.clientY); still(); }
    };
    const up = (e: PointerEvent) => { if (!engine?.held || e.pointerId !== pid) return; engine.release(); root.classList.remove("rr-grabbing"); still(); };
    if (mode === "spin" && at === undefined) {
      window.addEventListener("pointerdown", down);
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    }

    const start = ([data, fill, marked]: GlobeData) => {
      if (!alive) return;
      engine = new GlobeEngine(data, canvas, { mode, fitLeft, fitRight, spinX, spinR, view, labels }, fill, marked);
      live.current = engine;
      engine.ask = ask.current;
      engine.aim();
      redraw.current = () => engine!.draw(cur);
      engine.resize(spot);
      io.observe(canvas);
      if (spot) ro.observe(spot);
      if (canvas.parentElement) ro.observe(canvas.parentElement);
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (mode === "compact" || at !== undefined || reduce) {
        cur = at ?? (mode === "spin" ? 99999 : TIMELINE.end);
        engine.still = true;
        engine.setShare(shareRef.current);
        engine.draw(cur);
        place();
        return;
      }
      let hand: Handoff | null = null;
      if (mode === "spin") {
        // Kept until the slide ends (lib/navigation.tsx): a globe that starts again during the slide (React
        // can run this effect twice when a hidden page comes back) still sets off from the same place.
        hand = JSON.parse(sessionStorage.getItem(HANDOFF) ?? "null");
        if (hand && Date.now() - hand.t > 4000) hand = null;
        if (hand) { engine.from = hand; engine.cross = 0; engine.share = hand.share; if (hand.mood) { engine.mood = hand.mood; engine.moodSet = true; } }
      }
      engine.setShare(shareRef.current);
      engine.draw(0);
      const born = performance.now();
      let t0: number | null = hand ? null : born;
      let led = false;
      // cât a parcurs globul: citit din tranziția browserului, ca globul și paginile să meargă împreună; null = încă n-a pornit
      const travel = (now: number) => {
        const a = document.getAnimations().find((x) => (x.effect as KeyframeEffect | null)?.pseudoElement === "::view-transition-group(rr-globe)");
        if (a) { led = true; return ease(Number(a.effect?.getComputedTiming().progress ?? 1)); }
        if (led || document.getAnimations().some((x) => (x.effect as KeyframeEffect | null)?.pseudoElement === "::view-transition-new(rr-globe)")) return 1; // intră odată cu pagina
        return now - born < 250 ? null : ease((now - born - 250) / 900);
      };
      const loop = (now: number) => {
        if (mode === "spin" || cur < TIMELINE.end) raf = requestAnimationFrame(loop);
        if (away) return;
        if (hand && engine!.cross < 1) {
          const c = travel(now);
          if (c === null) return;
          engine!.cross = c;
        }
        t0 ??= now;
        if (engine!.cross >= 1 && engine!.aim()) t0 = now;
        engine!.drift(now);
        cur = Math.max(0, now - t0);
        engine!.draw(cur);
        place();
      };
      raf = requestAnimationFrame(loop);
    };
    const have = loaded.get(mode);
    if (have) start(have);
    else
      void loadData(mode).then((d) => {
        loaded.set(mode, d);
        start(d);
      });

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("rr:navigate", save);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      root.classList.remove("rr-grab", "rr-grabbing");
      ro.disconnect();
      io.disconnect();
      live.current = null;
    };
  }, [mode, at, fitLeft, fitRight, spinX, spinR, view, labels]);

  return (
    <div className={className} style={{ position: "relative", width: "100%", height: "100%" }}>
      <canvas
        ref={ref}
        role="img"
        aria-label={
          ariaLabel ??
          (mode === "spin" && view === "matches"
            ? "Globe made of dots. The orange dots are the share of rows in the chosen card"
            : mode === "spin" && V.lon !== undefined
            ? "Globe turned to Europe. Germany, Turkey and France are orange: that is where money is blocked. Romania, the home country of the catalog, is black."
            : mode === "spin"
            ? "Rotating globe made of orange dots"
            : mode === "compact"
            ? "Royalty Radar globe with Germany, Turkey and France marked"
            : "Map of Europe: €26,268 blocked in Germany, €10,479 in Turkey, €5,594 in France. Romania is the home country of the catalog.")
        }
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }}
      />
      {mode === "spin" && V.lon !== undefined && labels && (
        <div ref={marks} aria-hidden="true">
          {MARKS.map((m) => (
            <div key={m.name} className="gl" data-side={V.marks ? m.side : "right"}>
              <i />
              <b style={{ transform: `translateY(${m.dy}px)` }}>{m.name}{m.note && <span>{m.note}</span>}</b>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Contorul de € sincronizat cu globul: pornește la 0,35 s, durează 1,7 s, easeOutCubic. */
export function useMoneyCounter(target = 42341, delay = 350, duration = 1700) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setValue(target); // eslint-disable-line react-hooks/set-state-in-effect -- reduced motion: straight to the final value
      return;
    }
    let raf = 0;
    const timer = window.setTimeout(() => {
      const t0 = performance.now();
      const tick = (now: number) => {
        const p = Math.max(0, Math.min(1, (now - t0) / duration));
        setValue(p === 1 ? target : Math.round(target * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, delay);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [target, delay, duration]);
  return value;
}

/** 42341 → "€42,341" (format englezesc, simbolul în față). */
export const formatEUR = (n: number) => "€" + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
