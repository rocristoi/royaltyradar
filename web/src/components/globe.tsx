"use client";

import { geoContains, geoDistance, geoOrthographic, geoPath } from "d3-geo";
import type { Feature, Geometry } from "geojson";
import { useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import world from "world-atlas/countries-110m.json";

import { Flag } from "@/components/flag";
import { formatEur, TERRITORY_NAMES } from "@/lib/labels";
import type { TerritoryTotal } from "@/lib/types";

/** ISO 3166 numeric id -> territory code. */
const TERRITORY_IDS: Record<string, string> = { "642": "RO", "276": "DE", "792": "TR", "250": "FR" };
/** Where to look at each territory, and where its label sits (mainland centres, lon/lat). */
export const TERRITORY_CENTER: Record<string, [number, number]> = {
  RO: [25.0, 45.9],
  DE: [10.4, 51.0],
  TR: [34.5, 39.0],
  FR: [2.4, 46.6],
};
/** Sequential blue (dataviz steps 650 -> 250): on the dark sphere, more € reads brighter. */
export const RAMP = ["#0f4a96", "#1b64be", "#257de0", "#519ced", "#84b9f3"];

const HOME: [number, number] = [16, 46]; // Europe, between France and Turkey
const ZOOM_MIN = 0.85;
const ZOOM_MAX = 6;
const ZOOM_FOCUS = 2.4;
const LAND = "#262a31";
const TRACKED = "#3a3f48"; // one of our territories, nothing blocked there
const GAP = "#0b0d10"; // the border stroke: the visible gap between countries
const OCEAN_LIGHT = "#1a1e26";
const OCEAN_DARK = "#0a0b0e";

export function fillFor(value: number, max: number) {
  if (value <= 0 || max <= 0) return null;
  return RAMP[Math.min(RAMP.length - 1, Math.floor((value / max) * RAMP.length))];
}

type Country = { territory: string | null; feature: Feature<Geometry> };
let countriesCache: { land: Country[]; tracked: Country[] } | null = null;
function countries() {
  if (countriesCache) return countriesCache;
  const topo = world as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
  const all = (feature(topo, topo.objects.countries).features as Feature<Geometry, { name: string }>[])
    .filter((f) => f.properties.name !== "Antarctica")
    .map((f) => ({ territory: TERRITORY_IDS[String(f.id)] ?? null, feature: f as Feature<Geometry> }));
  countriesCache = { land: all.filter((c) => !c.territory), tracked: all.filter((c) => c.territory) };
  return countriesCache;
}

/** Shortest way around for longitudes. */
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

type View = { lon: number; lat: number; k: number };

/**
 * A minimal 3D globe on canvas: separated countries, blocked € on our four territories.
 * Drag to turn, wheel / pinch / buttons to zoom; `focus` turns and zooms to a territory.
 * One canvas, one fill for all land and one stroke for all borders per frame; the loop
 * only redraws while something moves, and stops when the globe is off screen or the tab hidden.
 */
export function Globe({
  rows,
  focus,
  onHover,
  onOpen,
}: {
  rows: TerritoryTotal[];
  focus: string | null;
  onHover: (territory: string | null) => void;
  onOpen: (territory: string) => void;
}) {
  const reduce = useReducedMotion() ?? false;
  const data = useMemo(() => countries(), []);
  const fills = useMemo(() => {
    const m = Math.max(0, ...rows.map((r) => r.blocked_eur));
    return Object.fromEntries(rows.map((r) => [r.territory, fillFor(r.blocked_eur, m) ?? TRACKED]));
  }, [rows]);
  const byTerritory = useMemo(() => Object.fromEntries(rows.map((r) => [r.territory, r])), [rows]);
  const top = useMemo(() => {
    const row = [...rows].sort((a, b) => b.blocked_eur - a.blocked_eur)[0];
    return row && row.blocked_eur > 0 ? row.territory : null;
  }, [rows]);

  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labels = useRef(new Map<string, HTMLDivElement>());
  const [hovered, setHovered] = useState<string | null>(null);
  const [grabbing, setGrabbing] = useState(false);
  const callbacks = useRef({ onHover, onOpen });

  // Everything the frame loop reads lives in one ref: no React render per frame.
  const s = useRef({
    view: { lon: -HOME[0], lat: -HOME[1], k: 1 } as View,
    target: { lon: -HOME[0], lat: -HOME[1], k: 1 } as View,
    velocity: { lon: 0, lat: 0 },
    pointers: new Map<number, { x: number; y: number }>(),
    pinch: 0,
    moved: 0,
    lastInput: 0,
    lastMove: 0,
    size: { w: 0, h: 0, dpr: 1 },
    dirty: true,
    focus: null as string | null,
    hovered: null as string | null,
    fills,
    top,
    reduce,
  });

  useEffect(() => {
    callbacks.current = { onHover, onOpen };
    const st = s.current;
    Object.assign(st, { fills, top, reduce, hovered, dirty: true });
  });

  // Turn and zoom to the focused territory, or back home.
  useEffect(() => {
    const st = s.current;
    st.focus = focus;
    const [lon, lat] = focus ? TERRITORY_CENTER[focus] : HOME;
    st.target = { lon: st.view.lon + wrap(-lon - st.view.lon), lat: -lat, k: focus ? ZOOM_FOCUS : 1 };
    st.velocity = { lon: 0, lat: 0 };
    st.lastInput = performance.now();
    if (st.reduce) st.view = { ...st.target };
    st.dirty = true;
  }, [focus]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const box = boxRef.current!;
    const ctx = canvas.getContext("2d")!;
    const st = s.current;
    const projection = geoOrthographic().clipAngle(90).precision(0.5);
    const path = geoPath(projection, ctx);
    const radius = () => Math.min(st.size.w, st.size.h) * 0.4;

    const resize = () => {
      const r = box.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      st.size = { w: r.width, h: r.height, dpr };
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      st.dirty = true;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(box);

    function draw(now: number) {
      const { w, h, dpr } = st.size;
      const R = radius() * st.view.k;
      const cx = w / 2;
      const cy = h / 2;
      projection.scale(R).translate([cx, cy]).rotate([st.view.lon, st.view.lat, 0]);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Atmosphere
      const glow = ctx.createRadialGradient(cx, cy, R * 0.96, cx, cy, R * 1.14);
      glow.addColorStop(0, "rgba(51,140,237,0.20)");
      glow.addColorStop(0.45, "rgba(51,140,237,0.06)");
      glow.addColorStop(1, "rgba(51,140,237,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.14, 0, Math.PI * 2);
      ctx.fill();

      // Ocean
      const ocean = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R);
      ocean.addColorStop(0, OCEAN_LIGHT);
      ocean.addColorStop(1, OCEAN_DARK);
      ctx.fillStyle = ocean;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();

      // Land: every other country in one fill, our territories one by one.
      ctx.beginPath();
      for (const c of data.land) path(c.feature);
      ctx.fillStyle = LAND;
      ctx.fill();
      for (const c of data.tracked) {
        ctx.beginPath();
        path(c.feature);
        ctx.globalAlpha = st.focus && c.territory !== st.focus ? 0.55 : 1;
        ctx.fillStyle = st.fills[c.territory!] ?? TRACKED;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Borders: one stroke for all, in the ocean's darkest tone, so countries read as separate pieces.
      ctx.beginPath();
      for (const c of data.land) path(c.feature);
      for (const c of data.tracked) path(c.feature);
      ctx.strokeStyle = GAP;
      ctx.lineWidth = clamp(0.8 * Math.sqrt(st.view.k), 0.8, 1.8);
      ctx.lineJoin = "round";
      ctx.stroke();

      // Outline the hovered or focused territory.
      const active = st.hovered ?? st.focus;
      const activeCountry = active ? data.tracked.find((x) => x.territory === active) : undefined;
      if (activeCountry) {
        ctx.beginPath();
        path(activeCountry.feature);
        ctx.strokeStyle = "rgba(239,239,239,0.9)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // Light from the top left, darker limb: depth without texture.
      const light = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.45, 0, cx - R * 0.35, cy - R * 0.45, R * 1.1);
      light.addColorStop(0, "rgba(255,255,255,0.07)");
      light.addColorStop(0.6, "rgba(255,255,255,0)");
      const shade = ctx.createRadialGradient(cx, cy, R * 0.72, cx, cy, R);
      shade.addColorStop(0, "rgba(0,0,0,0)");
      shade.addColorStop(1, "rgba(0,0,0,0.5)");
      for (const g of [light, shade]) {
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "rgba(255,255,255,0.07)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();

      // Radar ping on the country with the most money.
      const center: [number, number] = [-st.view.lon, -st.view.lat];
      if (st.top && !st.reduce) {
        const at = TERRITORY_CENTER[st.top];
        if (geoDistance(at, center) < Math.PI / 2 - 0.2) {
          const [x, y] = projection(at)!;
          for (const offset of [0, 0.5]) {
            const t = (now / 2600 + offset) % 1;
            ctx.beginPath();
            ctx.arc(x, y, 5 + t * 34, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(229,72,77,${0.75 * (1 - t)})`;
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.arc(x, y, 2.5, 0, Math.PI * 2);
          ctx.fillStyle = "#e5484d";
          ctx.fill();
        }
      }

      // HTML labels follow their country; hidden on the far side.
      for (const [t, el] of labels.current) {
        const at = TERRITORY_CENTER[t];
        const [x, y] = projection(at)!;
        el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
        el.style.opacity = geoDistance(at, center) < Math.PI / 2 - 0.2 ? "1" : "0";
      }
    }

    let last = performance.now();
    function step(now: number): boolean {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { view: v, target: t } = st;
      const dragging = st.pointers.size > 0;

      if (!dragging && (st.velocity.lon || st.velocity.lat)) {
        // Momentum after a drag, decaying smoothly.
        t.lon += st.velocity.lon * dt;
        t.lat = clamp(t.lat + st.velocity.lat * dt, -80, 80);
        const decay = Math.exp(-dt * 3.5);
        st.velocity.lon *= decay;
        st.velocity.lat *= decay;
        if (Math.abs(st.velocity.lon) + Math.abs(st.velocity.lat) < 0.3) st.velocity = { lon: 0, lat: 0 };
      } else if (!dragging && !st.focus && !st.reduce && now - st.lastInput > 5000) {
        t.lon += 2 * dt; // idle: a slow drift, so the globe never sits dead still
      }

      // Ease the view toward the target, frame-rate independent.
      const a = st.reduce ? 1 : 1 - Math.exp(-dt * (dragging ? 24 : 6));
      const dLon = t.lon - v.lon;
      const dLat = t.lat - v.lat;
      const dK = t.k - v.k;
      v.lon += dLon * a;
      v.lat += dLat * a;
      // Zoom eases in log space, so zooming in and out feel the same.
      v.k = Math.exp(Math.log(v.k) + (Math.log(t.k) - Math.log(v.k)) * a);
      return Math.abs(dLon) + Math.abs(dLat) > 0.002 || Math.abs(dK) > 0.0005;
    }

    let raf = 0;
    let visible = true;
    function loop(now: number) {
      raf = 0;
      if (!visible || document.hidden) return;
      const moving = step(now);
      if (moving || st.dirty || (st.top && !st.reduce)) {
        draw(now);
        st.dirty = false;
      }
      raf = requestAnimationFrame(loop);
    }
    const start = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) start();
    });
    io.observe(box);
    const onVisibility = () => !document.hidden && start();
    document.addEventListener("visibilitychange", onVisibility);
    start();

    // ----- input -----
    const local = (e: { clientX: number; clientY: number }) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const hitTest = (x: number, y: number): string | null => {
      const R = radius() * st.view.k;
      if (Math.hypot(x - st.size.w / 2, y - st.size.h / 2) > R) return null;
      const ll = projection.invert?.([x, y]);
      if (!ll) return null;
      for (const c of data.tracked) if (geoContains(c.feature, ll)) return c.territory;
      return null;
    };
    const setHover = (hit: string | null) => {
      if (hit === st.hovered) return;
      st.hovered = hit;
      st.dirty = true;
      setHovered(hit);
      callbacks.current.onHover(hit);
    };
    const zoomBy = (factor: number) => {
      st.target.k = clamp(st.target.k * factor, ZOOM_MIN, ZOOM_MAX);
      st.lastInput = performance.now();
    };

    const onDown = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      st.pointers.set(e.pointerId, local(e));
      st.velocity = { lon: 0, lat: 0 };
      st.moved = 0;
      st.lastInput = st.lastMove = performance.now();
      if (st.pointers.size === 2) {
        const [p, q] = [...st.pointers.values()];
        st.pinch = Math.hypot(p.x - q.x, p.y - q.y);
      }
      setGrabbing(true);
    };
    const onMove = (e: PointerEvent) => {
      const p = local(e);
      const prev = st.pointers.get(e.pointerId);
      if (!prev) {
        const hit = hitTest(p.x, p.y);
        setHover(hit);
        canvas.style.cursor = hit ? "pointer" : "";
        return;
      }
      st.pointers.set(e.pointerId, p);
      if (st.pointers.size === 2) {
        const [a, b] = [...st.pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (st.pinch) zoomBy(d / st.pinch);
        st.pinch = d;
        return;
      }
      const dx = p.x - prev.x;
      const dy = p.y - prev.y;
      st.moved += Math.abs(dx) + Math.abs(dy);
      // Degrees per pixel shrink as you zoom in, so the map follows the pointer.
      const deg = 180 / (Math.PI * radius() * st.view.k);
      st.target.lon += dx * deg;
      st.target.lat = clamp(st.target.lat - dy * deg, -80, 80);
      const now = performance.now();
      const dt = Math.max(0.008, (now - st.lastMove) / 1000);
      st.velocity = { lon: (dx * deg) / dt, lat: (-dy * deg) / dt };
      st.lastInput = st.lastMove = now;
    };
    const onUp = (e: PointerEvent) => {
      const p = local(e);
      st.pointers.delete(e.pointerId);
      if (st.pointers.size < 2) st.pinch = 0;
      if (st.pointers.size > 0) return;
      setGrabbing(false);
      if (performance.now() - st.lastMove > 80) st.velocity = { lon: 0, lat: 0 }; // released while still
      if (st.moved < 4) {
        st.velocity = { lon: 0, lat: 0 };
        const hit = hitTest(p.x, p.y);
        if (hit) callbacks.current.onOpen(hit);
      }
    };
    const onLeave = () => setHover(null);
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomBy(Math.exp(-e.deltaY * 0.0015));
    };

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("wheel", onWheel, { passive: false });

    const controls = box.parentElement!;
    const onControl = (e: Event) => {
      const z = (e.target as HTMLElement).closest<HTMLElement>("[data-zoom]")?.dataset.zoom;
      if (z === "in") zoomBy(1.5);
      else if (z === "out") zoomBy(1 / 1.5);
      else if (z === "home") {
        st.target = { lon: st.view.lon + wrap(-HOME[0] - st.view.lon), lat: -HOME[1], k: 1 };
        st.velocity = { lon: 0, lat: 0 };
        st.lastInput = performance.now();
      }
    };
    controls.addEventListener("click", onControl);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("wheel", onWheel);
      controls.removeEventListener("click", onControl);
    };
  }, [data]);

  const labelled = focus ?? hovered ?? top;

  return (
    <div className="relative">
      {/* Soft edges: when zoomed in, the globe fades out instead of being cut by the box. */}
      <div
        ref={boxRef}
        className="relative h-[min(620px,80vw)] w-full overflow-hidden"
        style={{
          maskImage:
            "linear-gradient(to bottom, transparent, #000 9%, #000 91%, transparent), linear-gradient(to right, transparent, #000 7%, #000 93%, transparent)",
          maskComposite: "intersect",
          WebkitMaskComposite: "source-in",
        }}
      >
        <canvas
          ref={canvasRef}
          className={`absolute inset-0 h-full w-full touch-none select-none ${grabbing ? "cursor-grabbing" : "cursor-grab"}`}
          role="img"
          aria-label={`Glob: bani blocați pe țări. ${rows
            .filter((r) => r.blocked_eur > 0)
            .map((r) => `${TERRITORY_NAMES[r.territory] ?? r.territory} ${formatEur(r.blocked_eur)}`)
            .join(", ")}. Trage pentru a roti; rotița, ciupitul sau butoanele pentru zoom.`}
        />
        {/* Labels: HTML over the canvas, crisp text and real flags. A small flag marks each territory;
            the full label (name and €) only for the one in focus, hovered, or with the most money. */}
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          {Object.keys(TERRITORY_CENTER).map((t) => {
            const value = byTerritory[t]?.blocked_eur ?? 0;
            const shown = t === labelled;
            return (
              <div
                key={t}
                ref={(el) => {
                  if (el) labels.current.set(t, el);
                  else labels.current.delete(t);
                }}
                className="absolute top-0 left-0 transition-opacity duration-300 will-change-transform"
                style={{ opacity: 0, zIndex: shown ? 2 : 1 }}
              >
                {shown ? (
                  <div className="flex -translate-y-[calc(50%+16px)] items-center gap-2 rounded-full border border-white/20 bg-black/70 py-1 pr-3 pl-1.5 text-xs whitespace-nowrap shadow-lg backdrop-blur-sm">
                    <Flag code={t} size="sm" decorative />
                    <span className="text-text/80">{TERRITORY_NAMES[t] ?? t}</span>
                    <span className="tabular font-semibold text-text">{value > 0 ? formatEur(value) : "—"}</span>
                  </div>
                ) : (
                  <Flag code={t} size="xs" decorative className="shadow-md ring-black/60" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="absolute right-3 bottom-3 flex flex-col overflow-hidden rounded-lg border border-border bg-surface/80 backdrop-blur-sm">
        {(
          [
            ["in", "Mărește", "M12 5v14M5 12h14"],
            ["out", "Micșorează", "M5 12h14"],
            ["home", "Înapoi la Europa", "M4 11.5 12 5l8 6.5M6.5 10v9h11v-9"],
          ] as const
        ).map(([z, label, d]) => (
          <button
            key={z}
            type="button"
            data-zoom={z}
            aria-label={label}
            title={label}
            className="grid size-8 place-items-center border-b border-border text-muted transition-colors last:border-b-0 hover:bg-surface-2 hover:text-text"
          >
            <svg viewBox="0 0 24 24" className="pointer-events-none size-3.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d={d} />
            </svg>
          </button>
        ))}
      </div>
    </div>
  );
}
