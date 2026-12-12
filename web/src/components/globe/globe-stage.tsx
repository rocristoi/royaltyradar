"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { COARSE_IN_BOX, DETAIL, DETAIL_STEP_DEG, DOTS, STEP_DEG, TERRITORY_CODES } from "@/components/globe/dots";
import { globeStore, markPlayed, playedFor, SEQ, useGlobeState } from "@/components/globe/store";
import { territoryName } from "@/lib/i18n";
import { formatEur } from "@/lib/labels";
import { haptic } from "@/lib/native/haptics";
import { useReducedMotion } from "@/lib/native/use-standalone";

/*
 * The one globe (eidanu: "globul trebuie să fie o singură componentă, care rămâne pe ecran de la Import la Hartă").
 * Mounted once in the root layout, it never unmounts. The route only changes its mode:
 *   /import  spin      dark dots, turning 6°/s
 *   /        map       first visit per dataset: turn onto Europe, light DE/TR/FR by €, unfold into a flat map
 *   other    hidden    faded out, frame loop stopped, state kept
 * One canvas, dots only. The loop runs while something moves and stops when the picture is still.
 */

type Mode = "spin" | "map" | "hidden";

const RAD = Math.PI / 180;
const HOME = { lon: 16, lat: 42 }; // where the globe stops: Europe, between France and Turkey
const MAP = { lon: 17, lat: 47, spanLon: 56, spanLat: 30 }; // the flat map's window
const SPIN_DEG_PER_S = 6;
const SPIN_TILT = 22;
const BLEND_S = 0.8;

/** Label anchors (mainland centres), lon/lat. */
const CENTER: Record<string, [number, number]> = { RO: [25, 45.9], DE: [10.4, 51.1], TR: [34.5, 39.1], FR: [2.4, 46.6] };

const COLOR = { land: "#5b564c", tracked: "#8a8373", money: "#f3752b", hover: "#efe7d6" };

type Pose = { lon0: number; lat0: number; flat: number; light: number[]; labels: number };
type Frame = { ocx: number; ocy: number; R: number; mcx: number; mcy: number; S: number };

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const wrapDeg = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
const wrapRad = (r: number) => r - 2 * Math.PI * Math.floor((r + Math.PI) / (2 * Math.PI));

function modeFor(pathname: string | null): Mode {
  if (pathname === "/") return "map";
  if (pathname === "/import") return "spin";
  return "hidden";
}

function frameFor(mode: Mode, w: number, h: number): Frame {
  const desktop = w >= 768;
  // Map: on desktop the globe owns the left 56% (the glass panel covers the rest); on phones, all of it.
  const rw = desktop ? w * 0.56 : w;
  const S = Math.min((rw * 0.94) / (MAP.spanLon * RAD), (h * 0.9) / (MAP.spanLat * RAD));
  const map = { mcx: rw / 2, mcy: h / 2, S };
  if (mode === "spin") {
    return desktop
      ? { ocx: w * 0.68, ocy: h * 0.53, R: Math.min(w * 0.64, h) * 0.47, ...map }
      : { ocx: w * 0.7, ocy: h * 0.56, R: Math.min(w, h) * 0.62, ...map };
  }
  return { ocx: rw / 2, ocy: h / 2, R: Math.min(rw, h) * 0.42, ...map };
}

export function GlobeStage() {
  const t = useTranslations("globe");
  const tn = useTranslations("territories");
  const pathname = usePathname();
  const mode = modeFor(pathname);
  const router = useRouter();
  const reduce = useReducedMotion();
  const { data, done } = useGlobeState();

  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRefs = useRef(new Map<string, HTMLAnchorElement>());
  const [hovered, setHovered] = useState<string | null>(null);

  // Territory intensity: orange opacity follows the money (most money = full).
  const intensity = useMemo(() => {
    const out = [0, 0, 0, 0, 0];
    const max = Math.max(0, ...(data?.rows ?? []).map((r) => r.blocked_eur));
    for (const r of data?.rows ?? []) {
      const k = TERRITORY_CODES.indexOf(r.territory as (typeof TERRITORY_CODES)[number]);
      if (k > 0 && r.blocked_eur > 0 && max > 0) out[k] = 0.4 + 0.6 * (r.blocked_eur / max);
    }
    return out;
  }, [data]);

  // Lighting order: most money first.
  const order = useMemo(() => {
    const ranked = [...(data?.rows ?? [])].filter((r) => r.blocked_eur > 0).sort((a, b) => b.blocked_eur - a.blocked_eur);
    const out = [-1, -1, -1, -1, -1];
    ranked.forEach((r, i) => {
      const k = TERRITORY_CODES.indexOf(r.territory as (typeof TERRITORY_CODES)[number]);
      if (k > 0) out[k] = Math.min(i, SEQ.lights.length - 1);
    });
    return out;
  }, [data]);

  // Everything the frame loop reads lives in one ref: no React render per frame.
  const s = useRef({
    mode: "hidden" as Mode,
    modeStart: 0,
    from: { lon0: HOME.lon, lat0: SPIN_TILT, flat: 0, light: [0, 0, 0, 0, 0], labels: 0 } as Pose,
    fromFrame: null as Frame | null,
    pose: { lon0: HOME.lon + 40, lat0: SPIN_TILT, flat: 0, light: [0, 0, 0, 0, 0], labels: 0 } as Pose,
    frame: null as Frame | null,
    seqStart: null as number | null,
    size: { w: 0, h: 0, dpr: 1 },
    intensity,
    order,
    hovered: null as string | null,
    reduce,
    kick: () => {},
  });

  // Precomputed per dot: latitude, longitude (radians), their sines/cosines, territory.
  const dots = useMemo(() => {
    const n = DOTS.length / 3;
    const lat = new Float32Array(n);
    const lon = new Float32Array(n);
    const sinLat = new Float32Array(n);
    const cosLat = new Float32Array(n);
    const terr = new Uint8Array(n);
    const layer = new Uint8Array(n); // 0 globe, 1 globe dot inside the Europe box, 2 dense Europe dot (the flat map)
    for (let i = 0; i < n; i++) {
      lat[i] = (DOTS[i * 3] / 10) * RAD;
      lon[i] = (DOTS[i * 3 + 1] / 10) * RAD;
      sinLat[i] = Math.sin(lat[i]);
      cosLat[i] = Math.cos(lat[i]);
      const flags = DOTS[i * 3 + 2];
      terr[i] = flags & 7;
      layer[i] = flags & DETAIL ? 2 : flags & COARSE_IN_BOX ? 1 : 0;
    }
    return { n, lat, lon, sinLat, cosLat, terr, layer };
  }, []);

  useEffect(() => {
    Object.assign(s.current, { intensity, order, reduce, hovered });
    s.current.kick();
  }, [intensity, order, reduce, hovered]);

  // Route → mode. The map sequence starts when the map is shown and this dataset has not played yet.
  useEffect(() => {
    const st = s.current;
    if (st.mode === mode) return;
    st.from = { ...st.pose, light: [...st.pose.light] };
    st.fromFrame = st.frame;
    st.mode = mode;
    st.modeStart = performance.now();
    st.seqStart = null;
    st.kick();
  }, [mode]);

  useEffect(() => {
    const st = s.current;
    if (mode !== "map" || !data) return;
    if (reduce || playedFor(data.key)) {
      markPlayed(data.key);
      if (!globeStore.get().done || globeStore.get().start !== null) globeStore.set({ done: true, start: null });
      st.seqStart = null;
    } else if (st.seqStart === null) {
      st.from = { ...st.pose, light: [...st.pose.light] };
      st.fromFrame = st.frame;
      st.seqStart = performance.now();
      globeStore.set({ start: st.seqStart, done: false });
    }
    st.kick();
  }, [mode, data, reduce]);

  // A new dataset (after an upload) re-arms the sequence.
  useEffect(() => {
    if (!data) return;
    if (!playedFor(data.key) && done) globeStore.set({ done: false });
  }, [data, done]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const box = boxRef.current!;
    const ctx = canvas.getContext("2d", { alpha: true })!;
    const st = s.current;

    const resize = () => {
      const r = box.getBoundingClientRect();
      // Sharp on retina, never 3x: fill cost grows with the square of the ratio.
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      st.size = { w: r.width, h: r.height, dpr };
      canvas.width = Math.max(1, Math.round(r.width * dpr));
      canvas.height = Math.max(1, Math.round(r.height * dpr));
      kick();
    };

    /** Where the pose should be now, and whether anything is still moving. */
    function step(now: number): boolean {
      const { w, h } = st.size;
      const target = frameFor(st.mode === "hidden" ? "map" : st.mode, w, h);
      const sinceMode = (now - st.modeStart) / 1000;
      let moving = false;
      let pose: Pose;
      let blend: number;

      if (st.mode === "spin") {
        blend = st.reduce ? 1 : easeInOut(clamp01(sinceMode / BLEND_S));
        const spinLon = st.reduce ? st.from.lon0 : st.from.lon0 - SPIN_DEG_PER_S * sinceMode;
        pose = {
          lon0: spinLon,
          lat0: lerp(st.from.lat0, SPIN_TILT, blend),
          flat: lerp(st.from.flat, 0, blend),
          light: st.from.light.map((l) => lerp(l, 0, blend)),
          labels: 0,
        };
        moving = !st.reduce;
      } else if (st.mode === "map" && st.seqStart !== null) {
        const e = (now - st.seqStart) / 1000;
        const turn = easeInOut(clamp01(e / SEQ.turn));
        blend = turn;
        const homeLon = st.from.lon0 + wrapDeg(HOME.lon - st.from.lon0);
        pose = {
          lon0: lerp(st.from.lon0, homeLon, turn),
          lat0: lerp(st.from.lat0, HOME.lat, turn),
          flat: easeInOut(clamp01((e - SEQ.unfold[0]) / (SEQ.unfold[1] - SEQ.unfold[0]))),
          light: st.order.map((rank) => (rank < 0 ? 0 : easeOut(clamp01((e - SEQ.lights[rank]) / SEQ.light)))),
          labels: clamp01((e - SEQ.labels) / 0.5),
        };
        if (e >= SEQ.done) {
          st.seqStart = null;
          const key = globeStore.get().data?.key;
          if (key) markPlayed(key);
          globeStore.set({ done: true, start: null });
          st.from = pose;
          st.fromFrame = target;
          st.modeStart = now - BLEND_S * 1000;
        }
        moving = true;
      } else if (st.mode === "map") {
        blend = st.reduce ? 1 : easeInOut(clamp01(sinceMode / BLEND_S));
        const homeLon = st.from.lon0 + wrapDeg(HOME.lon - st.from.lon0);
        pose = {
          lon0: lerp(st.from.lon0, homeLon, blend),
          lat0: lerp(st.from.lat0, HOME.lat, blend),
          flat: lerp(st.from.flat, 1, blend),
          light: st.order.map((rank, k) => lerp(st.from.light[k], rank < 0 ? 0 : 1, blend)),
          labels: blend,
        };
        moving = blend < 1;
      } else {
        pose = st.pose;
        blend = 1;
      }

      const f0 = st.fromFrame ?? target;
      st.frame = {
        ocx: lerp(f0.ocx, target.ocx, blend),
        ocy: lerp(f0.ocy, target.ocy, blend),
        R: lerp(f0.R, target.R, blend),
        mcx: lerp(f0.mcx, target.mcx, blend),
        mcy: lerp(f0.mcy, target.mcy, blend),
        S: lerp(f0.S, target.S, blend),
      };
      st.pose = pose;
      return moving;
    }

    /** Orthographic and flat positions of one lon/lat, mixed by pose.flat. */
    function project(lonR: number, latR: number, sinLat: number, cosLat: number, out: { x: number; y: number; a: number }) {
      const { pose, frame } = st;
      const f = frame!;
      const l0 = pose.lon0 * RAD;
      const p0 = pose.lat0 * RAD;
      const dl = lonR - l0;
      const cosDl = Math.cos(dl);
      const cosc = Math.sin(p0) * sinLat + Math.cos(p0) * cosLat * cosDl;
      const ox = f.ocx + f.R * cosLat * Math.sin(dl);
      const oy = f.ocy - f.R * (Math.cos(p0) * sinLat - Math.sin(p0) * cosLat * cosDl);
      const fx = f.mcx + f.S * wrapRad(lonR - MAP.lon * RAD);
      const fy = f.mcy - f.S * (latR - MAP.lat * RAD);
      const t = pose.flat;
      out.x = ox + (fx - ox) * t;
      out.y = oy + (fy - oy) * t;
      const front = cosc > 0 ? 0.3 + 0.7 * cosc : 0;
      out.a = front + (1 - front) * (cosc > 0 ? t : t * t * t);
    }

    const p = { x: 0, y: 0, a: 0 };
    function draw() {
      const { w, h, dpr } = st.size;
      const f = st.frame!;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const t = st.pose.flat;
      // The globe's dots grow into the flat map; on the map, Europe switches to its dense layer.
      const coarse = lerp(Math.max(1.1, Math.min(2.6, f.R / 150)), Math.max(1.2, f.S * STEP_DEG * RAD * 0.5), t);
      const fine = Math.max(1, Math.min(3.2, f.S * DETAIL_STEP_DEG * RAD * 0.58));
      const detailIn = t * t;
      const fade = (i: number) => (dots.layer[i] === 2 ? detailIn : 1 - detailIn);

      // Land first, in one colour; the four territories on top.
      ctx.fillStyle = COLOR.land;
      for (let i = 0; i < dots.n; i++) {
        if (dots.terr[i]) continue;
        const k = fade(i);
        if (k < 0.02) continue;
        project(dots.lon[i], dots.lat[i], dots.sinLat[i], dots.cosLat[i], p);
        if (p.a < 0.03 || p.x < -4 || p.y < -4 || p.x > w + 4 || p.y > h + 4) continue;
        const size = dots.layer[i] === 2 ? fine : coarse;
        ctx.globalAlpha = p.a * 0.85 * k;
        ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
      }
      for (let i = 0; i < dots.n; i++) {
        const k = dots.terr[i];
        if (!k) continue;
        const v = fade(i);
        if (v < 0.02) continue;
        project(dots.lon[i], dots.lat[i], dots.sinLat[i], dots.cosLat[i], p);
        if (p.a < 0.03) continue;
        const r = (dots.layer[i] === 2 ? fine : coarse) * 0.65;
        const code = TERRITORY_CODES[k];
        ctx.globalAlpha = p.a * v;
        ctx.fillStyle = st.hovered === code ? COLOR.hover : COLOR.tracked;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
        const lit = st.pose.light[k] * st.intensity[k];
        if (lit > 0.01 && st.hovered !== code) {
          ctx.globalAlpha = p.a * v * lit;
          ctx.fillStyle = COLOR.money;
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      // Labels follow their country; only on the flat map.
      for (const [code, el] of labelRefs.current) {
        const [lon, lat] = CENTER[code];
        const lr = lon * RAD;
        const la = lat * RAD;
        project(lr, la, Math.sin(la), Math.cos(la), p);
        el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
        el.style.opacity = String(st.mode === "map" ? st.pose.labels : 0);
      }
    }

    let raf = 0;
    let onScreen = true;
    function frame(now: number) {
      raf = 0;
      if (st.size.w === 0) return;
      const moving = step(now);
      draw();
      if (moving) kick();
    }
    function kick() {
      if (raf || !onScreen || document.hidden || st.mode === "hidden") return;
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

    // Hover and click on the lit countries (flat map only): nearest territory dot within reach.
    const hitTest = (x: number, y: number): string | null => {
      if (st.mode !== "map" || st.pose.flat < 0.9) return null;
      let best: string | null = null;
      let bestD = 14 * 14;
      for (let i = 0; i < dots.n; i++) {
        const k = dots.terr[i];
        if (!k || st.intensity[k] === 0 || dots.layer[i] !== 2) continue;
        project(dots.lon[i], dots.lat[i], dots.sinLat[i], dots.cosLat[i], p);
        const d = (p.x - x) ** 2 + (p.y - y) ** 2;
        if (d < bestD) {
          bestD = d;
          best = TERRITORY_CODES[k];
        }
      }
      return best;
    };
    const local = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top] as const;
    };
    let queued = false;
    const onMove = (e: PointerEvent) => {
      if (queued || e.pointerType === "touch") return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        const hit = hitTest(...local(e));
        canvas.style.cursor = hit ? "pointer" : "";
        setHovered(hit);
      });
    };
    const onLeave = () => setHovered(null);
    const onUp = (e: PointerEvent) => {
      const hit = hitTest(...local(e));
      if (!hit) return;
      haptic("select");
      router.push(`/issues?territory=${hit}`);
    };
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("pointerup", onUp);

    return () => {
      cancelAnimationFrame(raf);
      st.kick = () => {};
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("pointerup", onUp);
    };
  }, [dots, router]);

  const rows = data?.rows ?? [];
  const byCode = Object.fromEntries(rows.map((r) => [r.territory, r]));
  const lit = rows.filter((r) => r.blocked_eur > 0);
  const label =
    mode === "map"
      ? t("mapLabel", { countries: lit.map((r) => `${territoryName(tn, r.territory)} ${formatEur(r.blocked_eur)}`).join(", ") })
      : t("spinLabel");

  return (
    <div
      ref={boxRef}
      aria-hidden={mode === "hidden" || undefined}
      data-mode={mode}
      className={[
        "absolute inset-x-0 top-0 z-0 transition-[opacity,visibility] duration-300",
        "data-[mode=spin]:h-(--globe-h-import) data-[mode=map]:h-(--globe-h-map) data-[mode=hidden]:h-(--globe-h-map)",
        mode === "hidden" ? "invisible opacity-0" : "visible opacity-100",
        mode === "spin" ? "max-md:opacity-60" : "",
      ].join(" ")}
    >
      <canvas ref={canvasRef} role="img" aria-label={label} className="absolute inset-0 h-full w-full touch-pan-y select-none" />
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {Object.keys(CENTER).map((code) => {
          const row = byCode[code];
          const money = row && row.blocked_eur > 0;
          return (
            <Link
              key={code}
              href={money ? `/issues?territory=${code}` : "/issues"}
              tabIndex={mode === "map" ? 0 : -1}
              ref={(el) => {
                if (el) labelRefs.current.set(code, el);
                else labelRefs.current.delete(code);
              }}
              onClick={() => haptic("select")}
              onPointerEnter={() => money && setHovered(code)}
              onPointerLeave={() => setHovered(null)}
              className={`absolute top-0 left-0 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center leading-none opacity-0 transition-opacity duration-300 [paint-order:stroke_fill] [-webkit-text-stroke:5px_#000] ${
                mode === "map" && money ? "pointer-events-auto" : "pointer-events-none"
              }`}
              style={{ willChange: "transform" }}
            >
              <span className={`font-display text-[15px] md:text-[20px] ${money ? "text-bone" : "text-gray"}`}>{territoryName(tn, code)}</span>
              {money ? (
                <span className="font-display num mt-1 text-[13px] text-money md:text-[16px]">{formatEur(row.blocked_eur)}</span>
              ) : (
                <span className="readout mt-1 text-[10px]">{t("home")}</span>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
