/**
 * Royalty Radar — globul din puncte.
 * Port 1:1 din design/screens/Glob.dc.html (canvas 2D, fără dependențe).
 *
 * Date: public/globe-data.json = listă plată de numere, câte 4 pe punct:
 *   [lat*10, lon*10, tag, delay]
 *   tag: 0 = uscat (gri), 1 = România (negru, „catalog home”),
 *        2 = Germania, 3 = Turcia, 4 = Franța (se aprind portocaliu)
 *   delay: 0–100, ordinea în care se aprinde punctul în țara lui
 *          (0–35 = conturul, 40–100 = interiorul, spre centru)
 *
 * Harta plată (modul sequence, nefolosită acum pe nicio pagină) primește în plus public/globe-fill.json = { step, lat0, rows, land }:
 *   completează aceeași grilă de 0,42° în afara Europei, câte un bit pe celulă (base64).
 *   Europa rămâne exact cea din globe-data.json, deci harta plată nu se schimbă.
 *
 * Globul de pe Import (modul spin) folosește alt set: public/globe-dense.json = { n, land }.
 *   n puncte așezate uniform pe sferă (spirală Fibonacci), câte un bit pe punct în `land`
 *   (base64): 1 = uscat, 0 = ocean. Oceanul desenează un punct din cinci, mai mic și mai pal.
 *
 *   Același glob stă pe toate paginile; VIEWS spune cum arată pe fiecare. Țara fiecărui punct se află din grila
 *   marcată din globe-data.json. Locul lui îl dă elementul .globe-spot al paginii.
 *
 * Cronologia modului sequence (ms de la pornire):
 *   0–1400      globul se rotește spre Europa
 *   1400        DE începe să se aprindă, 1900 TR, 2400 FR (650 ms de întârziere în țară + 320 ms fade)
 *   1400–3400   contorul de € urcă 0 → 42,341 (îl animă pagina, nu globul)
 *   3500–5000   proiecția ortografică se desface în proiecție plată (Mercator, decupaj Europa)
 *   5000–5600   apar etichetele țărilor
 */

export type GlobeMode = "sequence" | "spin" | "compact";

/** Pagina pe care stă globul; „issues” e și pentru Song și Registration. */
export type GlobeView = "import" | "map" | "issues" | "matches";
interface ViewSpec { warm: number; focus: number; pc: number; lon?: number; marks?: boolean }
/** warm: cât e de portocaliu tot globul. focus: cât ies în evidență țările cu bani blocați. lon: se oprește acolo; fără el, se rotește. */
export const VIEWS: Record<GlobeView, ViewSpec> = {
  import: { warm: 1, focus: 1, pc: 18 },
  map: { warm: 0, focus: 1, lon: 13, pc: 41, marks: true },
  issues: { warm: 0, focus: 1, lon: -16, pc: 21 }, // puțin mai rotit, ca țările să se vadă deasupra sumei
  matches: { warm: 0, focus: 0, pc: 18 }, // gri; se aprind punctele procentului ales (setShare)
};
/** Țările cu bani blocați, în ordinea grupelor de puncte și a lui MARKS. */
export const OWING = ["DE", "TR", "FR"] as const;
export type OwingCode = (typeof OWING)[number];
/** Încotro privește globul pe Issues când e aleasă o țară: ea apare între titlu și total. */
const LANDS: Record<OwingCode, { lon: number; pc: number }> = { DE: { lon: -31.5, pc: 23.7 }, TR: { lon: 1.8, pc: 8.6 }, FR: { lon: -35.3, pc: 18 } };
/** Raza de radar de pe Import, cât se citesc fișierele: două ture (ms). */
export const SCAN_MS = 2300;
/** Ce cere pagina de la glob. */
export interface GlobeAsk {
  /** Se întoarce spre țara asta; celelalte două devin gri (filtrul de pe Issues, țara documentului). */
  country?: OwingCode | null;
  /** Țara arătată cu mouse-ul: se aprinde, fără să se întoarcă globul. */
  hint?: OwingCode | null;
  /** Cât din banii fiecărei țări e gata de încasat (0–1), ca OWING: partea aceea din puncte devine gri. */
  done?: readonly number[] | null;
  /** Raza de radar. */
  scan?: boolean;
}
/** lit: aprinsă sau gri; big: arătată sau aleasă; done: partea rezolvată. */
export type Mood = { lit: number; big: number; done: number }[];
/** [de la, până la, cu cât cresc punctele aprinse]; NONE = nimic aprins. */
export type Share = [number, number, number];
const NONE: Share = [2, 2, 0];

export interface GlobeOptions {
  mode: GlobeMode;
  /** Unde începe/se termină zona hărții plate, ca fracție din lățime (0–1). */
  fitLeft?: number;
  fitRight?: number;
  /** Doar în modul spin, când pagina nu are .globe-spot: centrul (fracție din lățime) și raza (fracție din înălțime). */
  spinX?: number;
  spinR?: number;
  /** Doar spin. */
  view?: GlobeView;
  /** Etichetele țărilor la finalul secvenței. */
  labels?: boolean;
}

/** public/globe-dense.json */
export interface DenseGlobe { n: number; land: string }
/** public/globe-fill.json */
export interface GlobeFill { step: number; lat0: number; rows: number; land: string }
const OCEAN_STRIDE = 5;

/** Cum stă globul dens: centrul și raza (px, față de canvas), longitudinea și latitudinea din față, culorile (0–1). */
export interface GlobePose { x: number; y: number; R: number; lc: number; pc: number; warm: number; focus: number }
/** Întoarcerea spre Europa, scurgerea portocaliului, etichetele, legănatul (grade, ms). */
export const EUROPE = { turn: 1700, drainFrom: 250, drain: 1350, labels: 1450, step: 160, sway: 3, swayMs: 26000 };
export const MARKS = [
  { name: "Germany", note: "", lat: 51.1, lon: 10.4, side: "right", dy: -10 },
  { name: "Turkey", note: "", lat: 39.0, lon: 34.5, side: "right", dy: 8 },
  { name: "France", note: "", lat: 46.6, lon: 2.4, side: "left", dy: 0 },
  { name: "Romania", note: "catalog home", lat: 45.9, lon: 25.0, side: "right", dy: 0 },
];
const GRID = { step: 0.42, lat0: -55.06 }; // grila din globe-data.json

export const TIMELINE = {
  rot: 1400,
  light: { 2: 1400, 3: 1900, 4: 2400 } as Record<number, number>,
  lightDur: 650,
  fade: 320,
  unfold: 3500,
  unfoldDur: 1500,
  labels: 5000,
  labelsDur: 600,
  end: 5700,
};

const RAD = Math.PI / 180;
const BOX = { l: -11, r: 44, b: 34, t: 62 }; // decupajul Europei pe harta plată
const BASE: [number, number, number] = [102, 100, 94]; // --rr-gray
const RO: [number, number, number] = [17, 17, 16]; // --rr-ink
const DIM = 0.5;
const ORANGE: [number, number, number] = [240, 78, 0];
const MONEY = "rgb(240,78,0)"; // --rr-money, doar bani
const INTENSITY: Record<number, number> = { 2: 1, 3: 0.7, 4: 0.52 }; // urmează suma blocată
const LABELS = [
  { t: 2, lat: 51.1, lon: 10.4, n: "Germany / GEMA", a: "€26,268", side: 1, muted: false },
  { t: 3, lat: 39.0, lon: 34.5, n: "Turkey / MESAM", a: "€10,479", side: 1, muted: false },
  { t: 4, lat: 46.6, lon: 2.4, n: "France / SACEM", a: "€5,594", side: -1, muted: false },
  { t: 1, lat: 45.9, lon: 25.0, n: "Romania", a: "catalog home", side: 1, muted: true },
];

const merc = (p: number) => Math.log(Math.tan(Math.PI / 4 + (p * RAD) / 2));
const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const eio = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: number[], b: number[], t: number) => a.map((v, i) => lerp(v, b[i], t));
const rgba = (c: number[], a: number) => `rgba(${c.map(Math.round).join(",")},${a.toFixed(3)})`;
/** Aceeași direcție, pe drumul cel mai scurt. */
const near = (from: number, to: number) => from + ((((to - from) % 360) + 540) % 360) - 180;
const rgb = (c: number[]) => `rgb(${c[0]},${c[1]},${c[2]})`;

/** [lat, lon, lat, lon, …] ale punctelor care completează grila. */
function fillPoints(f: GlobeFill): number[] {
  const bits = atob(f.land), out: number[] = [];
  for (let r = 0, b = 0; r < f.rows; r++) {
    const la = f.lat0 + r * f.step, m = Math.max(1, Math.round((360 * Math.cos(la * RAD)) / f.step));
    for (let i = 0; i < m; i++, b++) if ((bits.charCodeAt(b >> 3) >> (b & 7)) & 1) out.push(la, -180 + ((i + 0.5) * 360) / m);
  }
  return out;
}

// p.w = un număr fix pe punct. Punctul e aprins dacă pică între shA.x și shA.y (înainte) sau shB (acum); shT: 0 → 1, din mijlocul globului spre margini.
const VERT = `attribute vec4 p; uniform vec4 rot; uniform vec4 view; uniform vec4 dot; uniform vec3 shA; uniform vec3 shB; uniform float shT; uniform vec2 beam; varying float a; varying float s; varying float lit;
float inside(vec3 r) { return step(r.x, p.w) * (1.0 - step(r.y, p.w)); }
void main() {
  float f = p.x * rot.y + p.y * rot.x, z = rot.z * p.z + rot.w * f;
  vec2 q = vec2(p.y * rot.y - p.x * rot.x, rot.z * f - rot.w * p.z) * dot.x;
  float k = smoothstep(0.0, 1.0, clamp(shT * 1.8 - 0.8 * (1.0 - z), 0.0, 1.0)), was = inside(shA), now = inside(shB);
  lit = mix(was, now, k);
  a = mix(dot.z + dot.w * floor(min(3.0, z * 4.0)), 0.8 + 0.2 * z, lit); s = dot.y * (1.0 + mix(was * shA.z, now * shB.z, k));
  float glow = exp(-7.0 * fract((atan(q.y, q.x) - beam.x) / 6.2831853)); // raza de radar: beam = unghi, tărie
  a *= mix(1.0, 0.22 + 1.3 * glow, beam.y); s *= 1.0 + 0.9 * glow * beam.y;
  gl_Position = z > 0.0 ? vec4((view.xy + q) / view.zw * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = s + 1.0;
}`;
const FRAG = `precision mediump float; uniform vec3 col; varying float a; varying float s; varying float lit;
void main() {
  vec2 d = clamp(0.5 * s + 0.5 - abs(gl_PointCoord - 0.5) * (s + 1.0), 0.0, 1.0);
  gl_FragColor = vec4(mix(col, vec3(0.941, 0.306, 0.0), lit), 1.0) * (a * d.x * d.y);
}`;

export class GlobeEngine {
  private gl: WebGLRenderingContext | null | undefined;
  private loc: Record<"rot" | "view" | "dot" | "col" | "shA" | "shB" | "shT" | "beam", WebGLUniformLocation | null> = { rot: null, view: null, dot: null, col: null, shA: null, shB: null, shT: null, beam: null };
  private bg = "";
  private pts: Float32Array | null = null;
  private span: [number, number][] = [];
  /** De unde pornește globul dens. Componenta pune aici poziția de pe pagina anterioară. */
  from: Partial<Pick<GlobePose, "x" | "y" | "R">> & Pick<GlobePose, "lc" | "pc" | "warm" | "focus">;
  /** Locul globului pe pagină, în px față de canvas (din .globe-spot). */
  private spot = { x: 0, y: 0, R: 1 };
  private view: ViewSpec;
  private shA: Share = NONE;
  private shB: Share = NONE;
  private shAt = 0;
  /** Ce cere pagina acum; componenta îl actualizează. */
  ask: GlobeAsk = {};
  /** Se continuă de pe pagina anterioară. */
  mood: Mood = OWING.map(() => ({ lit: 1, big: 0, done: 0 }));
  moodSet = false;
  private goal: { lon?: number; pc: number };
  private seen = 0;
  private scanAt = 0;
  private hold = { lc: 0, pc: 0, vl: 0, vp: 0, on: false, let: 0, at: 0, x: 0, y: 0, t: 0 };
  /** Cât a parcurs globul între două pagini (0–1); 1 = e la locul lui. */
  cross = 1;
  /** Fără legănat și rotire (mișcare redusă, cadru fix). */
  still = false;
  /** Ultima poziție desenată. */
  pose: GlobePose | null = null;
  private n: number;
  private sLat: Float32Array;
  private cLat: Float32Array;
  private lon: Float32Array;
  private mY: Float32Array;
  private tag: Uint8Array;
  private dly: Uint8Array;
  private W = 0;
  private H = 0;
  private dpr = 1;

  constructor(source: number[] | DenseGlobe, private canvas: HTMLCanvasElement, private opts: GlobeOptions, fill?: GlobeFill, marked: number[] = []) {
    const view = opts.view ?? "import", V = (this.view = VIEWS[view]);
    this.goal = V;
    // deschisă direct: Map își joacă întoarcerea spre Europa, celelalte sunt deja la locul lor
    this.from = view === "map" ? { lc: -50, pc: 18, warm: 1, focus: 1 } : { lc: V.lon ?? 30, pc: V.pc, warm: V.warm, focus: V.focus };
    const data = Array.isArray(source) ? source : [];
    if (!Array.isArray(source)) this.buildDense(source, marked);
    const base = data.length / 4, extra = fill ? fillPoints(fill) : [], n = base + extra.length / 2;
    this.n = n;
    this.sLat = new Float32Array(n);
    this.cLat = new Float32Array(n);
    this.lon = new Float32Array(n);
    this.mY = new Float32Array(n);
    this.tag = new Uint8Array(n);
    this.dly = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const own = i < base, j = (i - base) * 2;
      const la = own ? data[i * 4] / 10 : extra[j];
      const lo = own ? data[i * 4 + 1] / 10 : extra[j + 1];
      this.sLat[i] = Math.sin(la * RAD);
      this.cLat[i] = Math.cos(la * RAD);
      this.lon[i] = lo;
      this.mY[i] = merc(la);
      if (own) {
        this.tag[i] = data[i * 4 + 2];
        this.dly[i] = data[i * 4 + 3];
      }
    }
  }

  /** Punctele ca vectori unitate, pe grupe: uscat, România, Germania, Turcia, Franța, ocean. */
  private buildDense({ n, land }: DenseGlobe, marked: number[]) {
    const bits = atob(land), ga = Math.PI * (3 - Math.sqrt(5)), groups: number[][] = [[], [], [], [], [], []];
    const cell = (la: number, lo: number) => {
      const r = Math.round((la - GRID.lat0) / GRID.step), m = Math.max(1, Math.round((360 * Math.cos((GRID.lat0 + r * GRID.step) * RAD)) / GRID.step));
      return r * 1000 + Math.round(((lo + 180) * m) / 360 - 0.5);
    };
    const tags = new Map<number, number>();
    for (let i = 0; i < marked.length; i += 4) if (marked[i + 2]) tags.set(cell(marked[i] / 10, marked[i + 1] / 10), marked[i + 2]);
    let seed = 20261212;
    for (let i = 0; i < n; i++) {
      const isLand = (bits.charCodeAt(i >> 3) >> (i & 7)) & 1;
      if (!isLand && i % OCEAN_STRIDE) continue;
      const z = 1 - (2 * i + 1) / n, c = Math.sqrt(1 - z * z), lo = ga * i;
      let t = 5;
      if (isLand) {
        const la = Math.asin(z) / RAD;
        t = la > 34 && la < 56 ? tags.get(cell(la, ((((lo / RAD + 180) % 360) + 360) % 360) - 180)) ?? 0 : 0;
      }
      seed = (seed * 16807) % 2147483647;
      groups[t].push(c * Math.cos(lo), c * Math.sin(lo), z, seed / 2147483647);
    }
    // țările cu bani blocați: în ordinea numărului fix, ca „primele 40%” să fie împrăștiate în toată țara
    for (const g of [2, 3, 4]) {
      const q: number[][] = [];
      for (let i = 0; i < groups[g].length; i += 4) q.push(groups[g].slice(i, i + 4));
      groups[g] = q.sort((a, b) => a[3] - b[3]).flat();
    }
    let at = 0;
    this.span = groups.map((g) => { const start = at; at += g.length / 4; return [start, at]; });
    this.pts = new Float32Array(groups.flat());
  }

  private poseAt(ms: number): GlobePose {
    const f = this.from, V = { ...this.view, ...this.goal }, by = this.hold, E = EUROPE, to = this.spot, c = this.cross;
    const at = f.R && c < 1 ? { x: lerp(f.x!, to.x, c), y: lerp(f.y!, to.y, c), R: lerp(f.R, to.R, c) } : to;
    const stops = V.lon !== undefined;
    const e = eio(clamp(ms / (stops ? E.turn : 1100))), w = V.warm ? e : eio(clamp((ms - E.drainFrom) / E.drain));
    const sway = ms > E.turn && !this.still ? E.sway * Math.sin(((ms - E.turn) / E.swayMs) * 2 * Math.PI) : 0;
    return {
      ...at,
      lc: (stops ? lerp(f.lc, near(f.lc, V.lon!), e) + sway : f.lc + (this.still ? 0 : (ms * 0.006) % 360)) + by.lc,
      pc: Math.max(-70, Math.min(70, lerp(f.pc, V.pc, e) + by.pc)),
      warm: lerp(f.warm, V.warm, w),
      focus: lerp(f.focus, V.focus, w),
    };
  }

  /** Duce culorile țărilor spre ce cere pagina; se apelează înainte de draw, la fiecare cadru. */
  private wish(now: number) {
    const { country, hint, done, scan } = this.ask, hot = hint || country, dt = this.seen && !this.still ? Math.min(100, now - this.seen) : 1e6;
    this.seen = now;
    const go = (from: number, to: number, ms: number) => (Math.abs(to - from) < 0.001 ? to : from + (to - from) * (1 - Math.exp(-dt / ms)));
    this.mood.forEach((m, i) => {
      const me = OWING[i] === hot;
      m.lit = go(m.lit, hot && !me ? 0 : 1, 160);
      m.big = go(m.big, me ? 1 : 0, 160);
      if (done) m.done = this.moodSet || this.still ? go(m.done, done[i] ?? 0, 650) : done[i] ?? 0;
    });
    if (done) this.moodSet = true;
    if (scan && !this.scanAt) this.scanAt = now;
    if (!scan) this.scanAt = 0;
  }

  private beam(now: number): [number, number] {
    const t = this.scanAt ? (now - this.scanAt) / SCAN_MS : 1;
    return t >= 1 || this.still ? [0, 0] : [Math.PI / 2 - t * 4 * Math.PI, Math.min(1, t * 7, (1 - t) * 6)];
  }

  /** A fost aleasă altă țară: întoarce globul spre ea din poziția de acum. true = cronologia o ia de la 0. */
  aim(): boolean {
    const cc = this.opts.view === "issues" ? this.ask.country : null, goal = cc ? LANDS[cc] : this.view;
    if (goal === this.goal) return false;
    this.goal = goal;
    if (this.pose) this.from = { ...this.pose };
    Object.assign(this.hold, { lc: 0, pc: 0, vl: 0, vp: 0 });
    return true;
  }

  // ---- Globul se poate roti cu mâna. Lăsat liber, mai merge puțin, apoi revine unde îl vrea pagina.
  private get stops() { return this.view.lon !== undefined; }
  get held() { return this.hold.on; }
  /** Punctul (px în fereastră) e pe glob? */
  over(x: number, y: number) {
    const r = this.canvas.getBoundingClientRect(), st = this.pose;
    return !!st && Math.hypot(x - r.left - st.x, y - r.top - st.y) < st.R;
  }
  grab(x: number, y: number) { Object.assign(this.hold, { on: true, x, y, t: performance.now(), vl: 0, vp: 0 }); }
  move(x: number, y: number) {
    const by = this.hold, k = 1 / RAD / (this.pose?.R ?? 1), dl = (by.x - x) * k, dp = (y - by.y) * k, now = performance.now(), dt = Math.max(8, now - by.t) / 1000;
    by.lc += dl;
    by.pc = Math.max(-90, Math.min(90, by.pc + dp));
    by.vl = lerp(by.vl, dl / dt, 0.4);
    by.vp = lerp(by.vp, dp / dt, 0.4);
    Object.assign(by, { x, y, t: now });
  }
  release() {
    const by = this.hold;
    by.on = false;
    by.let = performance.now();
    if (by.let - by.t > 80) by.vl = by.vp = 0;
    if (this.stops) by.lc = near(0, by.lc);
    if (this.still) Object.assign(by, { lc: 0, pc: 0, vl: 0, vp: 0 });
  }
  /** Un cadru din drumul înapoi. */
  drift(now: number) {
    const by = this.hold, dt = Math.min(0.05, (now - (by.at || now)) / 1000);
    by.at = now;
    if (by.on || !(by.lc || by.pc || by.vl || by.vp)) return;
    const slow = Math.exp(-dt * 2.6), back = Math.exp(-dt * 1.9 * clamp((now - by.let - 500) / 900));
    by.lc += by.vl * dt;
    by.pc += by.vp * dt;
    by.vl *= slow;
    by.vp *= slow;
    by.pc *= back;
    if (this.stops) by.lc *= back;
    if (Math.abs(by.vl) + Math.abs(by.vp) < 0.05 && Math.abs(by.pc) + (this.stops ? Math.abs(by.lc) : 0) < 0.02) {
      by.vl = by.vp = by.pc = 0;
      if (this.stops) by.lc = 0;
    }
  }

  /** Potriviri: aprinde o parte din toate punctele, de ex. [0.97, 1] = 3%. null = nimic. */
  setShare(range: readonly [number, number] | null) {
    const next: Share = range ? [range[0], range[1], range[1] - range[0] < 0.2 ? 1.2 : 0.12] : NONE; // puține puncte: mai mari, ca să se vadă
    if (next.join() === this.shB.join()) return;
    this.shA = this.shB;
    this.shB = next;
    this.shAt = performance.now();
  }
  get share() { return this.shB; }
  /** Ce era aprins pe pagina anterioară; se apelează înainte de setShare. */
  set share(s: Share) { this.shA = this.shB = s; }

  /** [puncte, mărime, opacitate la margine, treaptă, culoare], din spate în față. Pe Import totul e portocaliu. */
  private layers(st: GlobePose): [[number, number], number, number, number, number[]][] {
    const s = this.span, w = st.warm, f = st.focus, land = 0.0062;
    const c = (to: number[]) => lerp3(to, ORANGE, w), a = (to: number, o: number) => lerp(to, o, w), up = (to: number, from: number) => lerp(from, to, f);
    // o țară cu bani blocați: întâi punctele deja rezolvate (gri), apoi restul (portocalii)
    type Layer = [[number, number], number, number, number, number[]];
    const owes = (i: number, edge: number, step: number): Layer[] => {
      const m = this.mood[i], [from, to] = s[2 + i], cut = from + Math.round((to - from) * m.done), k = f * m.lit;
      return [
        [[from, cut], land, a(0.34, 0.7), a(0.06, 0.1), c(BASE)],
        [[cut, to], land * a(lerp(1, 1.14 + 0.3 * m.big, k), 1), a(lerp(0.34, lerp(edge, 0.97, m.big), k), 0.7), a(lerp(0.06, step, k), 0.1), lerp3(BASE, ORANGE, Math.max(w, k))],
      ];
    };
    return [
      [s[5], 0.0042, a(0.2, 0.3), 0.05, c(BASE)],
      [s[0], land, a(0.34, 0.7), a(0.06, 0.1), c(BASE)],
      [s[1], land * a(up(1.08, 1), 1), a(up(0.75, 0.34), 0.7), a(0.08, 0.1), c(lerp3(BASE, RO, f))],
      ...owes(0, 0.97, 0.01),
      ...owes(1, 0.8, 0.04),
      ...owes(2, 0.66, 0.05),
    ];
  }

  /** Locul fiecărei etichete din MARKS, în px față de canvas, cu opacitatea ei la momentul ms. */
  marks(ms: number) {
    const st = this.pose;
    if (!st) return [];
    const sp = Math.sin(st.pc * RAD), cp = Math.cos(st.pc * RAD);
    return MARKS.map((m, i) => {
      const la = m.lat * RAD, dl = (m.lon - st.lc) * RAD;
      return {
        x: st.x + st.R * Math.cos(la) * Math.sin(dl),
        y: st.y - st.R * (cp * Math.sin(la) - sp * Math.cos(la) * Math.cos(dl)),
        // pe partea din spate dispar; pe Issues apare doar țara aleasă sau arătată
        opacity: clamp((sp * Math.sin(la) + cp * Math.cos(la) * Math.cos(dl)) * 5) * (this.view.marks ? eio(clamp((ms - EUROPE.labels - i * EUROPE.step) / 400)) : this.mood[i]?.big ?? 0),
      };
    });
  }

  /** WebGL pentru globul mare: circa 60.000 de puncte pe cadru. Fără WebGL rămâne desenul 2D de mai jos. */
  private initGL(pts: Float32Array) {
    const gl = this.canvas.getContext("webgl", { alpha: true, antialias: false });
    this.gl = gl;
    if (!gl) return;
    const prog = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      gl.attachShader(prog, sh);
    }
    gl.bindAttribLocation(prog, 0, "p");
    gl.linkProgram(prog);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, pts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.loc = { rot: gl.getUniformLocation(prog, "rot"), view: gl.getUniformLocation(prog, "view"), dot: gl.getUniformLocation(prog, "dot"), col: gl.getUniformLocation(prog, "col"), shA: gl.getUniformLocation(prog, "shA"), shB: gl.getUniformLocation(prog, "shB"), shT: gl.getUniformLocation(prog, "shT"), beam: gl.getUniformLocation(prog, "beam") };
    this.canvas.addEventListener("webglcontextlost", (e) => e.preventDefault(), { once: true });
    this.canvas.addEventListener("webglcontextrestored", () => this.initGL(pts), { once: true });
  }

  private drawGL(gl: WebGLRenderingContext, st: GlobePose) {
    const { R, x: gx, y: gy } = st;
    const lc = st.lc * RAD, pc = st.pc * RAD, c = lerp3(RO, ORANGE, st.warm), line = rgba(c, lerp(0.16, 0.35, st.warm));
    // Discul și conturul lui sunt un gradient CSS sub puncte.
    const bg = `radial-gradient(circle at ${gx.toFixed(1)}px ${gy.toFixed(1)}px, ${rgba(c, lerp(0.02, 0.07, st.warm))} ${(R - 1).toFixed(1)}px, ${line} ${(R - 0.5).toFixed(1)}px, ${line} ${R.toFixed(1)}px, transparent ${(R + 0.5).toFixed(1)}px)`;
    if (bg !== this.bg) this.canvas.style.background = this.bg = bg;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4f(this.loc.rot, Math.sin(lc), Math.cos(lc), Math.sin(pc), Math.cos(pc));
    gl.uniform4f(this.loc.view, gx, gy, this.W, this.H);
    gl.uniform1f(this.loc.shT, this.still ? 1 : clamp((performance.now() - this.shAt) / 900));
    gl.uniform3fv(this.loc.shA, this.shA);
    gl.uniform3fv(this.loc.shB, this.shB);
    gl.uniform2fv(this.loc.beam, this.beam(performance.now()));
    for (const [span, size, a, da, col] of this.layers(st)) {
      gl.uniform4f(this.loc.dot, R, R * size * this.dpr, a, da);
      gl.uniform3f(this.loc.col, col[0] / 255, col[1] / 255, col[2] / 255);
      gl.drawArrays(gl.POINTS, span[0], span[1] - span[0]);
    }
  }

  /** Varianta 2D a globului dens, când nu există WebGL. */
  private drawDense(ctx: CanvasRenderingContext2D, st: GlobePose, P: Float32Array) {
    const { R, x: gx, y: gy } = st;
    const lc = st.lc * RAD, pc = st.pc * RAD, disc = lerp3(RO, ORANGE, st.warm);
    const sl = Math.sin(lc), cl = Math.cos(lc), sp = Math.sin(pc), cp = Math.cos(pc);
    ctx.beginPath();
    ctx.arc(gx, gy, R, 0, Math.PI * 2);
    ctx.fillStyle = rgba(disc, lerp(0.02, 0.07, st.warm));
    ctx.fill();
    ctx.strokeStyle = rgba(disc, lerp(0.16, 0.35, st.warm));
    ctx.lineWidth = 1;
    ctx.stroke();
    const W = this.W + 4, H = this.H + 4;
    for (const [span, size, al, da, col] of this.layers(st)) {
      const s = R * size, h = s / 2, bins: number[][] = [[], [], [], []], lit: number[] = [], big = s * (1 + this.shB[2]);
      for (let i = span[0] * 4; i < span[1] * 4; i += 4) {
        const a = P[i] * cl + P[i + 1] * sl, z = sp * P[i + 2] + cp * a;
        if (z <= 0) continue;
        const x = gx + R * (P[i + 1] * cl - P[i] * sl), y = gy - R * (cp * P[i + 2] - sp * a);
        if (x < -4 || y < -4 || x > W || y > H) continue;
        (P[i + 3] >= this.shB[0] && P[i + 3] < this.shB[1] ? lit : bins[Math.min(3, (z * 4) | 0)]).push(x, y);
      }
      ctx.fillStyle = rgba(col, 1);
      for (let b = 0; b < 4; b++) {
        ctx.globalAlpha = Math.min(1, al + b * da);
        const q = bins[b];
        for (let j = 0; j < q.length; j += 2) ctx.fillRect(q[j] - h, q[j + 1] - h, s, s);
      }
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = MONEY;
      for (let j = 0; j < lit.length; j += 2) ctx.fillRect(lit[j] - big / 2, lit[j + 1] - big / 2, big, big);
    }
    ctx.globalAlpha = 1;
  }

  setOptions(opts: GlobeOptions) {
    this.opts = opts;
  }

  /** Recitește dimensiunea părintelui și locul globului; apelează la resize. */
  resize(spot?: Element | null) {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const r = parent.getBoundingClientRect();
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.W = Math.max(1, r.width);
    this.H = Math.max(1, r.height);
    this.canvas.width = Math.round(this.W * this.dpr);
    this.canvas.height = Math.round(this.H * this.dpr);
    if (spot) {
      const s = spot.getBoundingClientRect();
      this.spot = { x: s.left - r.left + s.width / 2, y: s.top - r.top + s.height / 2, R: Math.min(s.width, s.height) / 2 };
    } else this.spot = { x: this.W * (this.opts.spinX ?? 0.84), y: this.H / 2, R: this.H * (this.opts.spinR ?? 0.6) };
  }

  private geom() {
    const { W, H } = this;
    if (this.opts.mode === "compact") {
      return { R: Math.min(W, H) / 2 - 1, gx: W / 2, gy: H / 2, k: 0, cx: 0, cy: 0, lm: 0, pm: 0 };
    }
    const fl = this.opts.fitLeft ?? 0;
    const fr = this.opts.fitRight ?? 1;
    const pad = Math.min(56, H * 0.08);
    const x0 = W * fl + pad, x1 = W * fr - pad, y0 = pad, y1 = H - pad;
    const k = Math.min((x1 - x0) / ((BOX.r - BOX.l) * RAD), (y1 - y0) / (merc(BOX.t) - merc(BOX.b)));
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    return {
      k, cx, cy,
      lm: (BOX.l + BOX.r) / 2,
      pm: (merc(BOX.t) + merc(BOX.b)) / 2,
      R: Math.min(x1 - x0, y1 - y0) * 0.5,
      gx: cx, gy: cy,
    };
  }

  /** Desenează globul la momentul `ms` din cronologie (sau din rotire, în modul spin). */
  draw(ms: number) {
    if (this.pts) {
      if (this.gl === undefined) this.initGL(this.pts);
      if (this.W < 2 || this.H < 2) return; // încă nu are dimensiuni
      this.wish(performance.now());
      if (this.still) this.aim();
      this.pose = this.poseAt(ms);
      if (this.gl) { this.drawGL(this.gl, this.pose); return; }
    }
    const ctx = this.canvas.getContext("2d");
    if (!ctx || !this.W) return;
    const compact = this.opts.mode === "compact";
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.W, this.H);
    if (this.W < 2 || this.H < 2) return; // încă nu are dimensiuni
    if (this.pts && this.pose) { this.drawDense(ctx, this.pose, this.pts); return; }
    const g = this.geom();

    const er = eio(clamp(ms / TIMELINE.rot));
    const lc = -55 + 70 * er;
    const pc = 18 + 29 * er;
    const u = compact ? 0 : eio(clamp((ms - TIMELINE.unfold) / TIMELINE.unfoldDur));
    const lightMs = compact ? 1e9 : ms;

    const sp = Math.sin(pc * RAD), cp = Math.cos(pc * RAD);
    const rG = compact ? 0.5 : Math.max(0.6, g.R * 0.0029);
    const rF = compact ? 0.5 : Math.max(1, g.k * 0.0073 * 0.3);
    const r = rG + (rF - rG) * u;

    if (u < 1) {
      ctx.globalAlpha = 1 - u;
      ctx.beginPath();
      ctx.arc(g.gx, g.gy, g.R, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(17,17,16,0.015)";
      ctx.fill();
      ctx.strokeStyle = "rgba(17,17,16,0.10)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    const bins: number[][] = [[], [], [], [], [], []];
    const ro: number[] = [];
    const lit: number[] = [];
    const stride = compact ? 3 : 1;
    for (let i = 0; i < this.n; i++) {
      const t = this.tag[i];
      if (t === 0 && i % stride) continue;
      const dl = (this.lon[i] - lc) * RAD, cd = Math.cos(dl), cl = this.cLat[i], sl = this.sLat[i];
      const z = sp * sl + cp * cl * cd;
      if (z <= 0) continue; // fața din spate
      let x = g.gx + g.R * cl * Math.sin(dl);
      let y = g.gy - g.R * (cp * sl - sp * cl * cd);
      if (u > 0) {
        const xf = g.cx + (this.lon[i] - g.lm) * RAD * g.k;
        const yf = g.cy - (this.mY[i] - g.pm) * g.k;
        x += (xf - x) * u;
        y += (yf - y) * u;
      }
      if (x < -6 || y < -6 || x > this.W + 6 || y > this.H + 6) continue;
      let fa = 1;
      if (u > 0) {
        const la = Math.asin(sl) / RAD, lo = this.lon[i];
        const ex = Math.max(0, BOX.l - 4 - lo, lo - BOX.r - 4);
        const ey = Math.max(0, BOX.b - 3 - la, la - BOX.t - 3);
        fa = clamp(1 - Math.hypot(ex, ey) / 9); // estompare în afara Europei pe harta plată
      }
      const a = (0.22 + 0.78 * Math.pow(z, 0.7)) * (1 - u) + fa * u;
      if (a < 0.03) continue;
      if (t >= 2) {
        const p = clamp((lightMs - TIMELINE.light[t] - (this.dly[i] / 100) * TIMELINE.lightDur) / TIMELINE.fade);
        if (p > 0) { lit.push(x, y, a, t, p); continue; }
      }
      if (t === 1) { ro.push(x, y, a); continue; }
      bins[Math.min(5, Math.floor(a * 6))].push(x, y);
    }

    ctx.fillStyle = rgb(BASE);
    for (let b = 0; b < 6; b++) {
      const arr = bins[b];
      if (!arr.length) continue;
      ctx.globalAlpha = ((b + 0.5) / 6) * DIM;
      if (u < 1 && !compact) {
        // globul în mișcare: pătrate cu aceeași arie, mult mai ieftine decât arcele
        const q = r * 1.772, h = q / 2;
        for (let j = 0; j < arr.length; j += 2) ctx.fillRect(arr[j] - h, arr[j + 1] - h, q, q);
        continue;
      }
      ctx.beginPath();
      for (let j = 0; j < arr.length; j += 2) {
        ctx.moveTo(arr[j] + r, arr[j + 1]);
        ctx.arc(arr[j], arr[j + 1], r, 0, 6.2832);
      }
      ctx.fill();
    }
    ctx.fillStyle = rgb(RO);
    for (let j = 0; j < ro.length; j += 3) {
      ctx.globalAlpha = ro[j + 2] * 0.75;
      ctx.beginPath();
      ctx.arc(ro[j], ro[j + 1], r, 0, 6.2832);
      ctx.fill();
    }
    for (let j = 0; j < lit.length; j += 5) {
      const a = lit[j + 2], p = lit[j + 4];
      if (p < 1) {
        ctx.globalAlpha = a * (1 - p) * DIM;
        ctx.fillStyle = rgb(BASE);
        ctx.beginPath();
        ctx.arc(lit[j], lit[j + 1], r, 0, 6.2832);
        ctx.fill();
      }
      ctx.globalAlpha = a * p * INTENSITY[lit[j + 3]];
      ctx.fillStyle = MONEY;
      ctx.beginPath();
      ctx.arc(lit[j], lit[j + 1], r * (1 + 0.12 * p), 0, 6.2832);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (compact || !(this.opts.labels ?? true)) return;
    const la = clamp((ms - TIMELINE.labels) / TIMELINE.labelsDur) * u;
    if (la <= 0) return;
    this.drawLabels(ctx, g, la);
  }

  private drawLabels(ctx: CanvasRenderingContext2D, g: ReturnType<GlobeEngine["geom"]>, alpha: number) {
    const c = ctx as CanvasRenderingContext2D & { fontStretch?: string; letterSpacing?: string };
    ctx.globalAlpha = alpha;
    for (const L of LABELS) {
      const x = g.cx + (L.lon - g.lm) * RAD * g.k;
      const y = g.cy - (merc(L.lat) - g.pm) * g.k;
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, 6.2832);
      ctx.strokeStyle = "rgba(17,17,16,0.9)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      const name = L.n.toUpperCase();
      c.fontStretch = "semi-condensed";
      ctx.font = "600 11px Archivo, system-ui, sans-serif";
      const w1 = ctx.measureText(name).width + 6;
      c.fontStretch = "extra-condensed";
      ctx.font = (L.muted ? "700 16px " : "900 30px ") + "Archivo, system-ui, sans-serif";
      const w2 = ctx.measureText(L.a).width;
      const w = Math.max(w1, w2) + 22, h = L.muted ? 46 : 58;
      const bx = L.side > 0 ? x + 12 : x - 12 - w, by = y - h / 2;
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.fillRect(bx, by, w, h);
      ctx.strokeStyle = "rgba(17,17,16,0.22)";
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, w - 1, h - 1);
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      c.fontStretch = "semi-condensed";
      ctx.fillStyle = "#66645E";
      ctx.font = "600 11px Archivo, system-ui, sans-serif";
      c.letterSpacing = "0.6px";
      ctx.fillText(name, bx + 11, by + 18);
      c.letterSpacing = "0px";
      c.fontStretch = "extra-condensed";
      ctx.fillStyle = L.muted ? "#111110" : "#F04E00";
      ctx.font = (L.muted ? "700 16px " : "900 30px ") + "Archivo, system-ui, sans-serif";
      ctx.fillText(L.a, bx + 11, by + (L.muted ? 37 : 49));
      c.fontStretch = "normal";
    }
    ctx.globalAlpha = 1;
  }
}
