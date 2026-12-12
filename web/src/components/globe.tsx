"use client";

import { geoCentroid, geoContains, geoDistance, geoOrthographic, geoPath } from "d3-geo";
import type { Feature, Geometry, Position } from "geojson";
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
const ZOOM_FOCUS = 2.2;
const LAND = "#262a31";
const TRACKED = "#3a3f48"; // one of our territories, nothing blocked there
const GAP = "#0b0d10"; // the border stroke: the visible gap between countries
const HALF_PI = Math.PI / 2;

export function fillFor(value: number, max: number) {
  if (value <= 0 || max <= 0) return null;
  return RAMP[Math.min(RAMP.length - 1, Math.floor((value / max) * RAMP.length))];
}

/**
 * A country, a bounding circle on the sphere (to cull what cannot be seen), and its rings as unit
 * vectors (x, y, z triplets) precomputed once, so a frame only rotates points: no trig per point.
 */
type Country = {
  territory: string | null;
  feature: Feature<Geometry>;
  center: [number, number];
  radius: number;
  rings: Float32Array[];
};

const RAD = Math.PI / 180;

function unitRings(f: Feature<Geometry>): Float32Array[] {
  const g = f.geometry;
  const polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
  const out: Float32Array[] = [];
  for (const poly of polys)
    for (const ring of poly) {
      const a = new Float32Array(ring.length * 3);
      ring.forEach(([lon, lat], i) => {
        const cl = Math.cos(lat * RAD);
        a[i * 3] = cl * Math.cos(lon * RAD);
        a[i * 3 + 1] = cl * Math.sin(lon * RAD);
        a[i * 3 + 2] = Math.sin(lat * RAD);
      });
      out.push(a);
    }
  return out;
}

function boundingRadius(f: Feature<Geometry>, center: [number, number]): number {
  let r = 0;
  const visit = (p: Position) => {
    const d = geoDistance(center, p as [number, number]);
    if (d > r) r = d;
  };
  const g = f.geometry;
  if (g.type === "Polygon") g.coordinates.forEach((ring) => ring.forEach(visit));
  else if (g.type === "MultiPolygon") g.coordinates.forEach((poly) => poly.forEach((ring) => ring.forEach(visit)));
  return r;
}

let countriesCache: { land: Country[]; tracked: Country[] } | null = null;
function countries() {
  if (countriesCache) return countriesCache;
  const topo = world as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
  const all = (feature(topo, topo.objects.countries).features as Feature<Geometry, { name: string }>[])
    .filter((f) => f.properties.name !== "Antarctica")
    .map((f) => {
      const center = geoCentroid(f) as [number, number];
      return {
        territory: TERRITORY_IDS[String(f.id)] ?? null,
        feature: f as Feature<Geometry>,
        center,
        radius: boundingRadius(f, center),
        rings: unitRings(f),
      };
    });
  countriesCache = { land: all.filter((c) => !c.territory), tracked: all.filter((c) => c.territory) };
  return countriesCache;
}

/** Shortest way around for longitudes. */
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

type View = { lon: number; lat: number; k: number };

/**
 * A minimal 3D globe: separated countries, blocked € on our four territories.
 * Drag to turn, wheel / pinch / buttons to zoom; `focus` turns and zooms to a territory.
 *
 * Performance: the canvas draws only land and borders, each country projected once per frame
 * into a Path2D, skipping countries on the far side or outside the zoomed view. Sphere shading,
 * glow and the ping are CSS layers moved by the compositor. The frame loop runs only while the
 * view moves and stops completely when idle.
 */
export function Globe({
  rows,
  focus,
  onOpen,
}: {
  rows: TerritoryTotal[];
  focus: string | null;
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
  const underRef = useRef<HTMLDivElement>(null);
  const overRef = useRef<HTMLDivElement>(null);
  const pingRef = useRef<HTMLDivElement>(null);
  const labels = useRef(new Map<string, HTMLDivElement>());
  const [hovered, setHovered] = useState<string | null>(null);
  const [grabbing, setGrabbing] = useState(false);
  const openRef = useRef(onOpen);

  // Everything the frame loop reads lives in one ref: no React render per frame.
  const s = useRef({
    view: { lon: -HOME[0], lat: -HOME[1], k: 1 } as View,
    target: { lon: -HOME[0], lat: -HOME[1], k: 1 } as View,
    velocity: { lon: 0, lat: 0 },
    pointers: new Map<number, { x: number; y: number }>(),
    pinch: 0,
    moved: 0,
    lastMove: 0,
    size: { w: 0, h: 0, dpr: 1, r0: 0 },
    dirty: true,
    sharp: false, // the last frame was drawn at full detail
    focus: null as string | null,
    hovered: null as string | null,
    fills,
    top,
    reduce,
    kick: () => {},
  });

  useEffect(() => {
    openRef.current = onOpen;
    const st = s.current;
    Object.assign(st, { fills, top, reduce, hovered, dirty: true });
    st.kick();
  });

  // Turn and zoom to the focused territory, or back home.
  useEffect(() => {
    const st = s.current;
    st.focus = focus;
    const [lon, lat] = focus ? TERRITORY_CENTER[focus] : HOME;
    st.target = { lon: st.view.lon + wrap(-lon - st.view.lon), lat: -lat, k: focus ? ZOOM_FOCUS : 1 };
    st.velocity = { lon: 0, lat: 0 };
    if (st.reduce) st.view = { ...st.target };
    st.dirty = true;
    st.kick();
  }, [focus]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const box = boxRef.current!;
    const ctx = canvas.getContext("2d", { desynchronized: true })!;
    const st = s.current;
    const projection = geoOrthographic().clipAngle(90);
    const path = geoPath(projection);

    const resize = () => {
      const r = box.getBoundingClientRect();
      // Sharp enough on retina, but never 3x: canvas fill cost grows with the square of this.
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      const r0 = Math.min(r.width, r.height) * 0.4;
      st.size = { w: r.width, h: r.height, dpr, r0 };
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      for (const el of [underRef.current, overRef.current]) {
        if (!el) continue;
        el.style.width = el.style.height = `${r0 * 2}px`;
      }
      st.dirty = true;
      kick();
    };

    function draw(sharp: boolean) {
      const { w, h, dpr, r0 } = st.size;
      const { lon, lat, k } = st.view;
      const R = r0 * k;
      const cx = w / 2;
      const cy = h / 2;
      // Coarse outlines while moving, full detail for the frame the view settles on.
      projection.scale(R).translate([cx, cy]).rotate([lon, lat, 0]).precision(sharp ? (k > 2 ? 0.5 : 1) : 3);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Cull: skip countries whose bounding circle is behind the globe or outside the view.
      const center: [number, number] = [-lon, -lat];
      const reach = Math.min(HALF_PI, Math.asin(Math.min(1, Math.hypot(cx, cy) / R)));

      // Fast path for countries entirely on the near side: rotate the precomputed unit vectors
      // (orthographic, same result as d3 to 1e-11 px). Only countries crossing the horizon go
      // through d3, which clips them along the limb.
      const cL = Math.cos(lon * RAD);
      const sL = Math.sin(lon * RAD);
      const cP = Math.cos(lat * RAD);
      const sP = Math.sin(lat * RAD);
      const trace = (c: Country, out: Path2D): boolean => {
        const d = geoDistance(c.center, center);
        if (d - c.radius >= reach) return false; // not visible at all
        if (d + c.radius < HALF_PI - 0.01) {
          for (const ring of c.rings) {
            for (let i = 0; i < ring.length; i += 3) {
              const x0 = ring[i];
              const y0 = ring[i + 1];
              const z = ring[i + 2];
              const x = x0 * cL - y0 * sL;
              const y = x0 * sL + y0 * cL;
              const px = cx + R * y;
              const py = cy - R * (z * cP + x * sP);
              if (i === 0) out.moveTo(px, py);
              else out.lineTo(px, py);
            }
            out.closePath();
          }
        } else {
          path.context(out as unknown as CanvasRenderingContext2D);
          path(c.feature);
        }
        return true;
      };

      const land = new Path2D();
      for (const c of data.land) trace(c, land);
      ctx.fillStyle = LAND;
      ctx.fill(land);

      const tracked: [Country, Path2D][] = [];
      for (const c of data.tracked) {
        const p = new Path2D();
        if (!trace(c, p)) continue;
        tracked.push([c, p]);
        ctx.globalAlpha = st.focus && c.territory !== st.focus ? 0.55 : 1;
        ctx.fillStyle = st.fills[c.territory!] ?? TRACKED;
        ctx.fill(p);
      }
      ctx.globalAlpha = 1;

      // Borders: the dark gap that separates countries, one style for all.
      ctx.strokeStyle = GAP;
      ctx.lineWidth = clamp(0.8 * Math.sqrt(k), 0.8, 1.8);
      ctx.lineJoin = "round";
      ctx.stroke(land);
      const active = st.hovered ?? st.focus;
      for (const [c, p] of tracked) {
        ctx.stroke(p);
        if (c.territory === active) {
          ctx.strokeStyle = "rgba(239,239,239,0.9)";
          ctx.lineWidth = 1.4;
          ctx.stroke(p);
          ctx.strokeStyle = GAP;
          ctx.lineWidth = clamp(0.8 * Math.sqrt(k), 0.8, 1.8);
        }
      }

      // CSS layers follow the zoom on the compositor.
      const scale = `translate(-50%, -50%) scale(${k})`;
      if (underRef.current) underRef.current.style.transform = scale;
      if (overRef.current) overRef.current.style.transform = scale;

      // HTML labels and the ping follow their country; hidden on the far side.
      const place = (el: HTMLElement | null | undefined, at: [number, number]) => {
        if (!el) return;
        const [x, y] = projection(at)!;
        el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        el.style.opacity = geoDistance(at, center) < HALF_PI - 0.2 ? "1" : "0";
      };
      for (const [t, el] of labels.current) place(el, TERRITORY_CENTER[t]);
      if (st.top) place(pingRef.current, TERRITORY_CENTER[st.top]);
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
        const decay = Math.exp(-dt * 5);
        st.velocity.lon *= decay;
        st.velocity.lat *= decay;
        if (Math.abs(st.velocity.lon) + Math.abs(st.velocity.lat) < 1.5) st.velocity = { lon: 0, lat: 0 };
      }
      // Ease toward the target, frame-rate independent; zoom eases in log space.
      const a = st.reduce ? 1 : 1 - Math.exp(-dt * (dragging ? 24 : 8));
      const dLon = t.lon - v.lon;
      const dLat = t.lat - v.lat;
      const dLogK = Math.log(t.k) - Math.log(v.k);
      v.lon += dLon * a;
      v.lat += dLat * a;
      v.k = Math.exp(Math.log(v.k) + dLogK * a);
      // Sub-pixel differences are not worth a frame: stop as soon as the view is visually there.
      const moving =
        Math.abs(dLon) + Math.abs(dLat) > 0.03 || Math.abs(dLogK) > 0.002 || (!dragging && !!(st.velocity.lon || st.velocity.lat));
      if (!moving) {
        // Snap the last hair, so the settled frame is exact.
        v.lon = t.lon;
        v.lat = t.lat;
        v.k = t.k;
      }
      return moving;
    }

    let raf = 0;
    let onScreen = true;
    function frame(now: number) {
      raf = 0;
      const moving = step(now);
      if (moving) {
        draw(false);
        st.sharp = false;
      } else if (st.dirty || !st.sharp) {
        draw(true);
        st.sharp = true;
      }
      st.dirty = false;
      if (moving) kick(); // otherwise the loop stops: zero work while idle
    }
    function kick() {
      if (raf || !onScreen || document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
    st.kick = kick;

    const ro = new ResizeObserver(resize);
    ro.observe(box);
    resize();
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      if (onScreen) kick();
    });
    io.observe(box);
    const onVisibility = () => kick();
    document.addEventListener("visibilitychange", onVisibility);

    // ----- input -----
    const local = (e: { clientX: number; clientY: number }) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const hitTest = (x: number, y: number): string | null => {
      const R = st.size.r0 * st.view.k;
      if (Math.hypot(x - st.size.w / 2, y - st.size.h / 2) > R) return null;
      const ll = projection.invert?.([x, y]);
      if (!ll) return null;
      for (const c of data.tracked) if (geoContains(c.feature, ll)) return c.territory;
      return null;
    };
    const setHover = (hit: string | null) => {
      if (hit === st.hovered) return;
      st.hovered = hit;
      setHovered(hit); // re-renders the labels; the effect above marks the canvas dirty
    };
    const zoomBy = (factor: number) => {
      st.target.k = clamp(st.target.k * factor, ZOOM_MIN, ZOOM_MAX);
      kick();
    };

    const onDown = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      st.pointers.set(e.pointerId, local(e));
      st.velocity = { lon: 0, lat: 0 };
      st.moved = 0;
      st.lastMove = performance.now();
      if (st.pointers.size === 2) {
        const [p, q] = [...st.pointers.values()];
        st.pinch = Math.hypot(p.x - q.x, p.y - q.y);
      }
      setGrabbing(true);
      kick();
    };
    let hoverQueued = false;
    const onMove = (e: PointerEvent) => {
      const p = local(e);
      const prev = st.pointers.get(e.pointerId);
      if (!prev) {
        // Hover hit-test at most once per frame.
        if (hoverQueued) return;
        hoverQueued = true;
        requestAnimationFrame(() => {
          hoverQueued = false;
          const hit = hitTest(p.x, p.y);
          setHover(hit);
          canvas.style.cursor = hit ? "pointer" : "";
        });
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
      const deg = 180 / (Math.PI * st.size.r0 * st.view.k);
      st.target.lon += dx * deg;
      st.target.lat = clamp(st.target.lat - dy * deg, -80, 80);
      const now = performance.now();
      const dt = Math.max(0.008, (now - st.lastMove) / 1000);
      st.velocity = { lon: (dx * deg) / dt, lat: (-dy * deg) / dt };
      st.lastMove = now;
      kick();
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
        if (hit) openRef.current(hit);
      }
      kick();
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
        kick();
      }
    };
    controls.addEventListener("click", onControl);

    return () => {
      cancelAnimationFrame(raf);
      st.kick = () => {};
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
  const layer = "pointer-events-none absolute top-1/2 left-1/2 rounded-full will-change-transform";

  return (
    <div className="relative">
      <div ref={boxRef} className="relative h-[min(620px,80vw)] w-full overflow-hidden">
        {/* Under the land: atmosphere glow and the ocean, as one GPU-scaled CSS layer. */}
        <div
          ref={underRef}
          className={layer}
          style={{
            transform: "translate(-50%, -50%)",
            background: "radial-gradient(circle at 34% 30%, #1a1e26 0%, #0a0b0e 100%)",
            boxShadow: "0 0 0 1px rgba(255,255,255,0.06), 0 0 46px 6px rgba(51,140,237,0.18), 0 0 120px 20px rgba(51,140,237,0.06)",
          }}
        />
        <canvas
          ref={canvasRef}
          className={`absolute inset-0 h-full w-full touch-none select-none ${grabbing ? "cursor-grabbing" : "cursor-grab"}`}
          role="img"
          aria-label={`Glob: bani blocați pe țări. ${rows
            .filter((r) => r.blocked_eur > 0)
            .map((r) => `${TERRITORY_NAMES[r.territory] ?? r.territory} ${formatEur(r.blocked_eur)}`)
            .join(", ")}. Trage pentru a roti; rotița, ciupitul sau butoanele pentru zoom.`}
        />
        {/* Over the land: light from the top left and a darker limb, for depth. */}
        <div
          ref={overRef}
          className={layer}
          style={{
            transform: "translate(-50%, -50%)",
            background:
              "radial-gradient(circle at 32% 24%, rgba(255,255,255,0.07), rgba(255,255,255,0) 55%), radial-gradient(circle, rgba(0,0,0,0) 70%, rgba(0,0,0,0.5) 100%)",
          }}
        />

        {/* Radar ping on the country with the most money: a CSS animation, no canvas redraws. */}
        {top && !reduce && (
          <div ref={pingRef} className="pointer-events-none absolute top-0 left-0 transition-opacity duration-300" style={{ opacity: 0 }}>
            <span className="globe-ping" />
            <span className="globe-ping [animation-delay:1.3s]" />
            <span className="absolute -top-[2.5px] -left-[2.5px] size-[5px] rounded-full bg-accent" />
          </div>
        )}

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
                className="absolute top-0 left-0 transition-opacity duration-300"
                style={{ opacity: 0, zIndex: shown ? 2 : 1 }}
              >
                {shown ? (
                  <div className="flex -translate-x-1/2 -translate-y-[calc(100%+10px)] items-center gap-2 rounded-full border border-white/20 bg-[#0b0d10]/90 py-1 pr-3 pl-1.5 text-xs whitespace-nowrap shadow-lg">
                    <Flag code={t} size="sm" decorative />
                    <span className="text-text/80">{TERRITORY_NAMES[t] ?? t}</span>
                    <span className="tabular font-semibold text-text">{value > 0 ? formatEur(value) : "—"}</span>
                  </div>
                ) : (
                  <Flag code={t} size="xs" decorative className="-translate-x-1/2 -translate-y-1/2 shadow-md ring-black/60" />
                )}
              </div>
            );
          })}
        </div>

        {/* Soft edges when zoomed in: plain gradients in the page colour (cheaper than a CSS mask). */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-bg to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-bg to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-bg to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-bg to-transparent" />
      </div>

      <div className="absolute right-3 bottom-3 flex flex-col overflow-hidden rounded-lg border border-border bg-surface">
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
