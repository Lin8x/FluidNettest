// Wi-Fi site surveys and planning: the data saved in a project, and the maths behind heatmaps.
//
// A site has floors. Each floor has a plan image with a scale (metres), walls with materials,
// planned access points, and survey snapshots: points where readings were taken (every network
// heard, and an optional speed test). Survey heatmaps interpolate the measured points; planning
// heatmaps predict signal from the planned access points and walls with a log-distance model.
// Everything here is plain functions over plain data, so it is easy to test.

export type Band = "2.4" | "5" | "6";
export const BANDS: Band[] = ["2.4", "5", "6"];

/** One access point as a scanner saw it (fnt-core wifi::WifiNet). */
export interface WifiNet {
  ssid: string;
  bssid: string;
  signal: number;
  noise?: number;
  channel: number;
  freq: number;
  band: string;
  width?: number;
  security: string;
  standard?: string;
  connected?: boolean;
  vendor?: string;
  wps?: boolean;
}

export interface SpeedReading {
  down: number;
  up: number;
  ping: number;
  jitter: number;
  loss: number;
}

export interface SurveyPoint {
  id: string;
  /** Metres from the plan's top-left corner. */
  x: number;
  y: number;
  time: number;
  nets: WifiNet[];
  speed?: SpeedReading;
}

export interface Snapshot {
  id: string;
  name: string;
  time: number;
  points: SurveyPoint[];
}

export type Material = "drywall" | "glass" | "wood" | "brick" | "concrete" | "metal" | "lead" | "outer";

export const MATERIALS: Record<Material, { name: string; loss: [number, number] }> = {
  drywall: { name: "Drywall", loss: [3, 4] },
  glass: { name: "Glass", loss: [2, 3] },
  wood: { name: "Wood or door", loss: [3, 5] },
  brick: { name: "Brick", loss: [7, 10] },
  outer: { name: "Outside wall", loss: [10, 13] },
  concrete: { name: "Concrete", loss: [12, 16] },
  metal: { name: "Metal or elevator", loss: [20, 26] },
  lead: { name: "Lead-lined (X-ray)", loss: [30, 36] },
};

export interface Wall {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  m: Material;
}

export interface PlanAp {
  id: string;
  label: string;
  x: number;
  y: number;
  model: string;
  /** Channel and width per band. */
  ch: Partial<Record<Band, number>>;
  width: Partial<Record<Band, number>>;
  /** Transmit power override per band, dBm. */
  tx?: Partial<Record<Band, number>>;
}

export interface WifiFloor {
  id: string;
  name: string;
  /** The plan as a data: URL, scaled down to at most 1600 px. Optional: a blank grid works too. */
  image?: string;
  /** Size of the plan in metres. */
  w: number;
  h: number;
  walls: Wall[];
  aps: PlanAp[];
  snapshots: Snapshot[];
}

/** A surveyed place: a home, an office, a clinic. Saved in the project (and synced). */
export interface WifiSite {
  id: string;
  name: string;
  /** The networks that are yours, by name: issues and "your network" views use them. */
  mine: string[];
  floors: WifiFloor[];
  created: number;
  updated: number;
}

/** A saved ruler measurement (Tools > Ruler). */
export interface MeasureRec {
  id: string;
  name: string;
  kind: "distance" | "path" | "area" | "height";
  /** Metres, or square metres for an area. */
  value: number;
  note?: string;
  time: number;
}

// ---------------------------------------------------------------- access point models

export interface ApModel {
  id: string;
  name: string;
  std: string;
  bands: Band[];
  /** Typical transmit power per band, dBm, and antenna gain, dBi. */
  tx: Partial<Record<Band, number>>;
  gain: number;
}

/**
 * Generic access point classes with typical power. Close enough for planning; pick "custom" and
 * set the power from the data sheet for a specific model.
 */
export const AP_MODELS: ApModel[] = [
  { id: "ceil-6", name: "Ceiling AP, Wi‑Fi 6 (2×2)", std: "Wi‑Fi 6", bands: ["2.4", "5"], tx: { "2.4": 20, "5": 23 }, gain: 4 },
  { id: "ceil-6e", name: "Ceiling AP, Wi‑Fi 6E", std: "Wi‑Fi 6E", bands: ["2.4", "5", "6"], tx: { "2.4": 20, "5": 23, "6": 22 }, gain: 4 },
  { id: "ceil-7", name: "Ceiling AP, Wi‑Fi 7", std: "Wi‑Fi 7", bands: ["2.4", "5", "6"], tx: { "2.4": 21, "5": 24, "6": 23 }, gain: 5 },
  { id: "wall-6", name: "Wall-plate AP, Wi‑Fi 6", std: "Wi‑Fi 6", bands: ["2.4", "5"], tx: { "2.4": 18, "5": 20 }, gain: 3 },
  { id: "out-6", name: "Outdoor AP, Wi‑Fi 6", std: "Wi‑Fi 6", bands: ["2.4", "5"], tx: { "2.4": 23, "5": 26 }, gain: 6 },
  { id: "mesh-6", name: "Home mesh node, Wi‑Fi 6", std: "Wi‑Fi 6", bands: ["2.4", "5"], tx: { "2.4": 20, "5": 22 }, gain: 3 },
  { id: "router-5", name: "Home or ISP router, Wi‑Fi 5", std: "Wi‑Fi 5", bands: ["2.4", "5"], tx: { "2.4": 20, "5": 20 }, gain: 2 },
  { id: "router-7", name: "Home router, Wi‑Fi 7", std: "Wi‑Fi 7", bands: ["2.4", "5", "6"], tx: { "2.4": 21, "5": 23, "6": 22 }, gain: 3 },
];
export const apModel = (id: string) => AP_MODELS.find((m) => m.id === id) ?? AP_MODELS[0];

// ---------------------------------------------------------------- radio model

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Whether the line from a to b crosses a wall. */
export function crosses(ax: number, ay: number, bx: number, by: number, w: { x1: number; y1: number; x2: number; y2: number }): boolean {
  const d = (bx - ax) * (w.y2 - w.y1) - (by - ay) * (w.x2 - w.x1);
  if (Math.abs(d) < 1e-9) return false;
  const t = ((w.x1 - ax) * (w.y2 - w.y1) - (w.y1 - ay) * (w.x2 - w.x1)) / d;
  const u = ((w.x1 - ax) * (by - ay) - (w.y1 - ay) * (bx - ax)) / d;
  return t > 0 && t < 1 && u >= 0 && u <= 1;
}

/**
 * Predicted signal (dBm) from a planned access point at (x, y): log-distance path loss with an
 * exponent of 3 (indoors), plus each wall crossed, minus 8 dB for a phone's small antenna and the
 * hand holding it. Height difference is taken as 2 m (ceiling to hand).
 */
export function predict(a: PlanAp, band: Band, x: number, y: number, walls: Wall[]): number {
  const m = apModel(a.model);
  const tx = (a.tx?.[band] ?? m.tx[band] ?? 18) + m.gain;
  const d = Math.max(1, Math.hypot(x - a.x, y - a.y, 2));
  const pl = (band === "2.4" ? 40 : band === "5" ? 46.4 : 47.5) + 30 * Math.log10(d);
  let wl = 0;
  const bi = band === "2.4" ? 0 : 1;
  for (const w of walls) if (crosses(a.x, a.y, x, y, w)) wl += MATERIALS[w.m]?.loss[bi] ?? 4;
  return tx - pl - wl - 8;
}

/** Usual noise floor when the scanner doesn't report one. */
export const defaultNoise = (band: string) => (band === "2.4" ? -92 : -95);

/** Link rate (Mbit/s) a 2×2 80 MHz link reaches at an SNR; 2.4 GHz at 20 MHz gets about a quarter. */
const RATES: [number, number][] = [[35, 1201], [31, 961], [28, 721], [25, 576], [22, 432], [18, 288], [14, 173], [10, 86], [6, 29], [3, 8]];
export function linkRate(snr: number, band: string): number {
  let r = 0;
  for (const [s, v] of RATES)
    if (snr >= s) {
      r = v;
      break;
    }
  return band === "2.4" ? Math.round(r * 0.24) : r;
}

/** Whether two networks' channels overlap. */
export function overlaps(a: { band: string; channel: number; width?: number }, b: { band: string; channel: number; width?: number }): boolean {
  if (a.band !== b.band) return false;
  if (a.band === "2.4") return Math.abs(a.channel - b.channel) < 5;
  const span = (n: { channel: number; width?: number }) => Math.max(1, (n.width ?? 20) / 5);
  return Math.abs(a.channel - b.channel) < Math.max(span(a), span(b));
}

export function standardName(std: string | undefined, band: string): string {
  const s = (std ?? "").toLowerCase();
  if (s.includes("be")) return "Wi‑Fi 7";
  if (s.includes("ax")) return band === "6" ? "Wi‑Fi 6E" : "Wi‑Fi 6";
  if (s.includes("ac")) return "Wi‑Fi 5";
  if (s.includes("n")) return "Wi‑Fi 4";
  if (band === "6") return "Wi‑Fi 6E";
  return std ? "Older" : "Unknown";
}

/** Same access point, other radio: BSSIDs that differ only in the last few bits. */
export const apKey = (bssid: string) => (bssid ? bssid.toLowerCase().slice(0, 15) : "");

// ---------------------------------------------------------------- what a spot measures

export interface SpotMetrics {
  best: WifiNet | null;
  signal: number;
  second: number;
  noise: number;
  snr: number;
  sir: number;
  heard: number;
  bands: string;
  std: string;
  rate: number;
  down: number | null;
  up: number | null;
  latency: number | null;
  jitter: number | null;
  loss: number | null;
}

/** What one survey point says, for one network name ("*" for any) and band ("all" for any). */
export function spot(p: Pick<SurveyPoint, "nets" | "speed">, net: string, band: string): SpotMetrics {
  const pick = p.nets.filter((n) => (net === "*" || n.ssid === net) && (band === "all" || n.band === band));
  // Band steering: devices prefer 5 and 6 GHz unless 2.4 GHz is much stronger.
  const pref = (n: WifiNet) => n.signal + (n.band === "2.4" ? 0 : 10);
  pick.sort((a, b) => pref(b) - pref(a));
  const best = pick[0] ?? null;
  const signal = best ? best.signal : -100;
  const secondN = pick.find((n) => best && apKey(n.bssid) !== apKey(best.bssid));
  const second = secondN ? secondN.signal : -100;
  const noise = best?.noise ?? defaultNoise(best?.band ?? "5");
  const snr = signal - noise;
  let ip = 0;
  if (best) for (const n of p.nets) if (apKey(n.bssid) !== apKey(best.bssid) && overlaps(n, best)) ip += 10 ** (n.signal / 10);
  const sir = ip ? clamp(signal - 10 * Math.log10(ip), -10, 45) : 45;
  const heard = new Set(p.nets.filter((n) => n.signal >= -80).map((n) => apKey(n.bssid) || n.ssid + n.channel)).size;
  const bset = BANDS.filter((b) => pick.some((n) => n.band === b && n.signal >= -72));
  const rate = best && signal > -86 ? linkRate(Math.min(snr, sir + 8), best.band) : 0;
  return {
    best,
    signal,
    second,
    noise,
    snr,
    sir,
    heard,
    bands: bset.length ? `${bset.join(" + ")} GHz` : "None",
    std: !best || signal < -82 ? "None" : standardName(best.standard, best.band),
    rate,
    down: p.speed?.down ?? null,
    up: p.speed?.up ?? null,
    latency: p.speed?.ping ?? null,
    jitter: p.speed?.jitter ?? null,
    loss: p.speed ? p.speed.loss * 100 : null,
  };
}

// ---------------------------------------------------------------- visualizations

export interface Viz {
  id: keyof SpotMetrics;
  group: "Coverage" | "Speed";
  name: string;
  unit: string;
  lo: number;
  hi: number;
  /** The default "good enough" line. */
  good: number;
  lower?: boolean;
  neutral?: boolean;
  /** Categories instead of numbers. */
  cats?: string[];
  /** Needs a speed test at each point. */
  active?: boolean;
  /** Can be predicted when planning. */
  plan?: boolean;
  help: string;
}

export const VIZ: Viz[] = [
  { id: "signal", group: "Coverage", name: "Signal strength", unit: "dBm", lo: -90, hi: -30, good: -67, plan: true, help: "The strongest access point of the network at each spot. −67 dBm or better is good for calls and video." },
  { id: "second", group: "Coverage", name: "Backup signal (roaming)", unit: "dBm", lo: -90, hi: -40, good: -75, plan: true, help: "The second-strongest access point. Good backup signal lets devices move without dropping." },
  { id: "snr", group: "Coverage", name: "Signal to noise", unit: "dB", lo: 0, hi: 50, good: 25, plan: true, help: "How far the signal stands above background noise. 25 dB or more is good." },
  { id: "noise", group: "Coverage", name: "Noise", unit: "dBm", lo: -100, hi: -70, good: -85, lower: true, help: "Background radio noise. Microwaves, cameras and old cordless phones raise it on 2.4 GHz." },
  { id: "sir", group: "Coverage", name: "Interference", unit: "dB", lo: -5, hi: 40, good: 15, plan: true, help: "Signal against other radios on the same channel. Low means devices wait their turn." },
  { id: "heard", group: "Coverage", name: "Access points heard", unit: "", lo: 0, hi: 8, good: 0, neutral: true, plan: true, help: "How many access points (any network) are above −80 dBm. Many means a crowded channel plan." },
  { id: "bands", group: "Coverage", name: "Bands", unit: "", lo: 0, hi: 0, good: 0, cats: ["2.4 + 5 + 6 GHz", "5 + 6 GHz", "2.4 + 5 GHz", "5 GHz", "2.4 GHz", "None"], plan: true, help: "Which bands of the network reach each spot at −72 dBm or better." },
  { id: "std", group: "Coverage", name: "Wi‑Fi standard", unit: "", lo: 0, hi: 0, good: 0, cats: ["Wi‑Fi 7", "Wi‑Fi 6E", "Wi‑Fi 6", "Wi‑Fi 5", "Wi‑Fi 4", "Older", "Unknown", "None"], plan: true, help: "The standard of the access point you'd connect to at each spot." },
  { id: "rate", group: "Speed", name: "Link rate", unit: "Mbps", lo: 0, hi: 1200, good: 300, plan: true, help: "The rate the Wi‑Fi link would run at, from the signal, noise and interference." },
  { id: "down", group: "Speed", name: "Download", unit: "Mbps", lo: 0, hi: 700, good: 150, active: true, help: "Measured download to your Agent." },
  { id: "up", group: "Speed", name: "Upload", unit: "Mbps", lo: 0, hi: 550, good: 100, active: true, help: "Measured upload to your Agent." },
  { id: "latency", group: "Speed", name: "Latency", unit: "ms", lo: 0, hi: 50, good: 20, lower: true, active: true, help: "Round trip to your Agent." },
  { id: "jitter", group: "Speed", name: "Jitter", unit: "ms", lo: 0, hi: 15, good: 5, lower: true, active: true, help: "How much latency varies. Over 5 ms hurts calls." },
  { id: "loss", group: "Speed", name: "Packet loss", unit: "%", lo: 0, hi: 15, good: 1, lower: true, active: true, help: "Share of test requests that got no answer." },
];
export const vizById = (id: string) => VIZ.find((v) => v.id === id) ?? VIZ[0];

export const CAT_COLOR: Record<string, string> = {
  "2.4 + 5 + 6 GHz": "#1b998b", "5 + 6 GHz": "#2e86de", "2.4 + 5 GHz": "#1b998b", "5 GHz": "#2e86de", "2.4 GHz": "#f7a541",
  "Wi‑Fi 7": "#5b3cc4", "Wi‑Fi 6E": "#2e86de", "Wi‑Fi 6": "#1b998b", "Wi‑Fi 5": "#f7a541", "Wi‑Fi 4": "#d7263d", Older: "#d7263d", Unknown: "#8e8e93", None: "#d7263d",
};
export const RAMP: number[][] = [[215, 38, 61], [244, 96, 54], [247, 197, 72], [123, 201, 111], [27, 153, 139]];
/** Colour-blind safe (viridis). */
export const RAMP_CB: number[][] = [[68, 1, 84], [59, 82, 139], [33, 145, 140], [94, 201, 98], [253, 231, 37]];
export const RAMP_NEUTRAL: number[][] = [[222, 235, 247], [158, 202, 225], [66, 146, 198], [33, 113, 181], [8, 48, 107]];
/** Diverging, for comparing two surveys: red worse, blue better. */
export const RAMP_DIFF: number[][] = [[215, 38, 61], [244, 165, 130], [240, 240, 240], [146, 197, 222], [33, 102, 172]];

export function rampAt(stops: number[][], t: number): number[] {
  t = (Number.isFinite(t) ? clamp(t, 0, 1) : 0) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(t));
  const f = t - i;
  return stops[i].map((c, k) => Math.round(c + (stops[i + 1][k] - c) * f));
}

const hexRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

export function colorFor(v: Viz, value: number | string | null, colorBlind = false): number[] {
  if (v.cats) return hexRgb(CAT_COLOR[String(value)] ?? "#8e8e93");
  let t = (Number(value) - v.lo) / (v.hi - v.lo);
  if (v.lower) t = 1 - t;
  return rampAt(v.neutral ? RAMP_NEUTRAL : colorBlind ? RAMP_CB : RAMP, t);
}

/** Whether a value meets the threshold the user set (or the default). */
export function meets(v: Viz, value: number | string | null, threshold = v.good): boolean {
  if (value === null) return false;
  if (v.cats) return value !== "None";
  if (v.neutral) return true;
  return v.lower ? Number(value) <= threshold : Number(value) >= threshold;
}

export function fmtValue(v: Viz, value: number | string | null): string {
  if (value === null) return "–";
  if (v.cats) return String(value);
  const n = Number(value);
  const d = (v.unit === "Mbps" && n < 10) || v.unit === "%" || v.unit === "ms" ? 1 : 0;
  return `${n.toFixed(d)}${v.unit ? ` ${v.unit}` : ""}`;
}

// ---------------------------------------------------------------- heatmap grids

export interface Cell {
  val: number | string | null;
  /** 0 to 1: how sure, from the distance to the nearest measured point. */
  conf: number;
}

export const GRID_W = 120;

export function gridSize(f: Pick<WifiFloor, "w" | "h">): [number, number] {
  return [GRID_W, Math.max(8, Math.round((GRID_W * f.h) / Math.max(0.1, f.w)))];
}

/**
 * A survey heatmap: inverse-distance interpolation (weights 1/d⁴) of the measured points, fading
 * out further than about 3 m from the nearest point so nothing is made up where nobody walked.
 */
export function surveyGrid(f: Pick<WifiFloor, "w" | "h">, pts: SurveyPoint[], v: Viz, net: string, band: string): Cell[] {
  const [gw, gh] = gridSize(f);
  const vals = pts.map((p) => spot(p, net, band)[v.id] as number | string | null);
  const usable = pts.map((_, i) => i).filter((i) => vals[i] !== null);
  if (!usable.length) return Array.from({ length: gw * gh }, () => ({ val: null, conf: 0 }));
  const out: Cell[] = new Array(gw * gh);
  for (let j = 0; j < gh; j++)
    for (let i = 0; i < gw; i++) {
      const x = ((i + 0.5) * f.w) / gw;
      const y = ((j + 0.5) * f.h) / gh;
      let sw = 0;
      let sv = 0;
      let dmin = 1e9;
      let near: number | string | null = null;
      for (const k of usable) {
        const d2 = (pts[k].x - x) ** 2 + (pts[k].y - y) ** 2 + 0.05;
        if (d2 < dmin) {
          dmin = d2;
          near = vals[k];
        }
        if (!v.cats) {
          const w = 1 / (d2 * d2);
          sw += w;
          sv += w * Number(vals[k]);
        }
      }
      out[j * gw + i] = { val: v.cats ? near : sv / sw, conf: clamp(1 - (Math.sqrt(dmin) - 3) / 2.5, 0, 1) };
    }
  return out;
}

/** The networks a planned layout would put at (x, y), as a scanner would see them. */
export function planNets(floor: Pick<WifiFloor, "aps" | "walls">, band: string, x: number, y: number): WifiNet[] {
  const nets: WifiNet[] = [];
  for (const a of floor.aps) {
    const m = apModel(a.model);
    for (const b of m.bands) {
      if (band !== "all" && b !== band) continue;
      // apKey() groups a BSSID's first 15 characters: one per planned access point.
      nets.push({ ssid: a.label, bssid: `${a.id.padEnd(15, "_").slice(0, 15)}${b}`, signal: predict(a, b, x, y, floor.walls), channel: a.ch[b] ?? channelFor(b, 0), freq: 0, band: b, width: a.width[b] ?? (b === "2.4" ? 20 : 80), security: "WPA3", standard: m.std === "Wi‑Fi 7" ? "802.11be" : m.std.startsWith("Wi‑Fi 6") ? "802.11ax" : m.std === "Wi‑Fi 5" ? "802.11ac" : "802.11n" });
    }
  }
  return nets;
}

/** What a planned layout predicts at (x, y), for one visualization. */
export function planValue(floor: Pick<WifiFloor, "aps" | "walls">, v: Viz, band: string, x: number, y: number): number | string {
  const val = spot({ nets: planNets(floor, band, x, y) }, "*", band)[v.id];
  return val === null ? 0 : (val as number | string);
}

export function planGrid(floor: WifiFloor, v: Viz, band: string): Cell[] {
  const [gw, gh] = gridSize(floor);
  const out: Cell[] = new Array(gw * gh);
  for (let j = 0; j < gh; j++)
    for (let i = 0; i < gw; i++) out[j * gw + i] = { val: planValue(floor, v, band, ((i + 0.5) * floor.w) / gw, ((j + 0.5) * floor.h) / gh), conf: floor.aps.length ? 1 : 0 };
  return out;
}

/** Share (0 to 100) of the surveyed area that meets the threshold. */
export function coverage(cells: Cell[], v: Viz, threshold = v.good): number {
  let ok = 0;
  let tot = 0;
  for (const c of cells) {
    if (c.conf < 0.3 || c.val === null) continue;
    tot++;
    if (meets(v, c.val, threshold)) ok++;
  }
  return tot ? Math.round((100 * ok) / tot) : 0;
}

/** Places access points one by one where they add the most coverage, until 95% meets the target. */
export function suggestAps(floor: WifiFloor, modelId: string, target: number, band: Band = "5", max = 6): PlanAp[] {
  const step = Math.max(0.5, Math.min(floor.w, floor.h) / 25);
  const G: [number, number][] = [];
  for (let y = step / 2; y < floor.h; y += step) for (let x = step / 2; x < floor.w; x += step) G.push([x, y]);
  const best = G.map(([x, y]) => Math.max(-120, ...floor.aps.map((a) => predict(a, band, x, y, floor.walls))));
  const added: PlanAp[] = [];
  const m = apModel(modelId);
  const cover = () => best.filter((v) => v >= target).length / best.length;
  const cstep = Math.max(1, Math.min(floor.w, floor.h) / 10);
  const n0 = floor.aps.length;
  while (cover() < 0.95 && added.length < max) {
    let pick: PlanAp | null = null;
    let gain = 0;
    // Among equally good spots, the one nearest the middle of what's still uncovered.
    const miss = G.filter((_, k) => best[k] < target);
    const mx = miss.reduce((a, [x]) => a + x / miss.length, 0);
    const my = miss.reduce((a, [, y]) => a + y / miss.length, 0);
    for (let cy = cstep / 2; cy < floor.h; cy += cstep)
      for (let cx = cstep / 2; cx < floor.w; cx += cstep) {
        const cand: PlanAp = { id: "", label: "", x: cx, y: cy, model: m.id, ch: {}, width: {} };
        let g = 0;
        G.forEach(([x, y], k) => {
          if (best[k] < target && predict(cand, band, x, y, floor.walls) >= target) g++;
        });
        g -= Math.hypot(cx - mx, cy - my) / 1000;
        if (g > gain) {
          gain = g;
          pick = cand;
        }
      }
    if (!pick) break;
    const n = n0 + added.length;
    const a: PlanAp = { ...pick, id: `ap${Date.now().toString(36)}${n}`, label: `AP ${n + 1}`, ch: {}, width: {} };
    for (const b of m.bands) {
      a.ch[b] = channelFor(b, n);
      a.width[b] = b === "2.4" ? 20 : 80;
    }
    added.push(a);
    G.forEach(([x, y], k) => (best[k] = Math.max(best[k], predict(a, band, x, y, floor.walls))));
  }
  return added;
}

/** Channels that don't overlap, handed out in turn. */
export function channelFor(b: Band, n: number): number {
  const list = b === "2.4" ? [1, 6, 11] : b === "5" ? [36, 149, 52, 100, 116, 132] : [5, 37, 69, 101, 133, 165];
  return list[n % list.length];
}

// ---------------------------------------------------------------- recognizing networks

export interface Recognized {
  kind: "router" | "mesh" | "isp" | "hotspot" | "printer" | "tv" | "camera" | "public" | "car" | "unknown";
  /** For example "eero mesh", "Xfinity router", "HP printer (Wi‑Fi Direct)". */
  label: string;
}

const NAME_RULES: [RegExp, Recognized][] = [
  [/^DIRECT-.*(HP|Officejet|LaserJet|DeskJet|ENVY)/i, { kind: "printer", label: "HP printer (Wi‑Fi Direct)" }],
  [/^(HP-Print|HP-Setup)/i, { kind: "printer", label: "HP printer" }],
  [/^DIRECT-.*(Brother|BRW)/i, { kind: "printer", label: "Brother printer (Wi‑Fi Direct)" }],
  [/^DIRECT-.*(EPSON|ET-|XP-)/i, { kind: "printer", label: "Epson printer (Wi‑Fi Direct)" }],
  [/^(Canon_|DIRECT-.*Canon)/i, { kind: "printer", label: "Canon printer" }],
  [/^DIRECT-.*(Samsung|\[TV\]|BRAVIA|LG)/i, { kind: "tv", label: "TV (Wi‑Fi Direct)" }],
  [/^DIRECT-/i, { kind: "printer", label: "Wi‑Fi Direct device" }],
  [/^(xfinitywifi|XFINITY)$/i, { kind: "public", label: "Xfinity public hotspot" }],
  [/^(XFSETUP|Xfinity)/i, { kind: "isp", label: "Xfinity router" }],
  [/^(ATT|ATTWiFi|2WIRE)/i, { kind: "isp", label: "AT&T router" }],
  [/^(Verizon_|Fios-|MySpectrumWiFi|SpectrumSetup|CenturyLink|Frontier)/i, { kind: "isp", label: "ISP router" }],
  [/^(BT-|BTHub|BTWifi|BTWi-fi)/i, { kind: "isp", label: "BT Hub" }],
  [/^(SKY[A-Z0-9]{5}|VM[0-9]{6,}|Virgin Media|TALKTALK|PLUSNET|EE-)/i, { kind: "isp", label: "ISP router" }],
  [/^(Livebox-|Freebox-|SFR_|Bbox-|FRITZ!Box|Vodafone|o2-WLAN|Telekom|MagentaWLAN|TELUS|BELL[0-9]|Rogers|Optus|Telstra)/i, { kind: "isp", label: "ISP router" }],
  [/^(STARLINK)/i, { kind: "isp", label: "Starlink router" }],
  [/^(eero)/i, { kind: "mesh", label: "eero mesh" }],
  [/^(Google ?Nest|Google ?Wifi|GoogleWifi)/i, { kind: "mesh", label: "Google Nest Wifi" }],
  [/^(ORBI|Orbi)/i, { kind: "mesh", label: "NETGEAR Orbi" }],
  [/^(Deco|TP-Link_Deco)/i, { kind: "mesh", label: "TP-Link Deco" }],
  [/^(NETGEAR|NTGR)/i, { kind: "router", label: "NETGEAR router" }],
  [/^(TP-Link|TP-LINK|TPLink)/i, { kind: "router", label: "TP-Link router" }],
  [/^(Linksys)/i, { kind: "router", label: "Linksys router" }],
  [/^(ASUS|RT-)/i, { kind: "router", label: "ASUS router" }],
  [/^(dlink|D-Link)/i, { kind: "router", label: "D-Link router" }],
  [/^(Tenda)/i, { kind: "router", label: "Tenda router" }],
  [/^(HUAWEI|Huawei)/i, { kind: "router", label: "Huawei router" }],
  [/^(MikroTik)/i, { kind: "router", label: "MikroTik router" }],
  [/^(UBNT|Ubiquiti)/i, { kind: "router", label: "Ubiquiti device" }],
  [/(iPhone|iPad)/i, { kind: "hotspot", label: "iPhone hotspot" }],
  [/^(AndroidAP|Android_|Galaxy|Pixel|OnePlus|Redmi|moto)/i, { kind: "hotspot", label: "Phone hotspot" }],
  [/^(Chromecast|Roku|FireTV|AppleTV)/i, { kind: "tv", label: "Streaming device" }],
  [/^(Ring|Wyze|Arlo|Blink|Nest Cam|YI-|Reolink|EZVIZ)/i, { kind: "camera", label: "Camera (setup network)" }],
  [/^(Tesla|FordPass|MyChevrolet|Audi|BMW|VW_|Toyota)/i, { kind: "car", label: "Car hotspot" }],
  [/(Guest|Free|Public|WiFi$|_Free)/i, { kind: "public", label: "Guest or public network" }],
];

const VENDOR_ROUTERS = /(ubiquiti|cisco|meraki|aruba|ruckus|netgear|tp-?link|asus|linksys|d-?link|eero|google|mikrotik|juniper|fortinet|huawei|zte|arris|technicolor|sagemcom|sercomm|askey|zyxel|avm|tenda|cambium|extreme|engenius|fritz|commscope|calix|nokia|vantiva|plume|tplink|belkin)/i;

/** What a network probably is, from its name and its maker. */
export function recognize(n: Pick<WifiNet, "ssid" | "vendor">): Recognized {
  for (const [re, r] of NAME_RULES) if (re.test(n.ssid)) return r;
  if (n.vendor && VENDOR_ROUTERS.test(n.vendor)) return { kind: "router", label: `${n.vendor.split(/[ ,]/)[0]} access point` };
  if (n.vendor && /(apple|samsung|xiaomi|oneplus|motorola|oppo|vivo)/i.test(n.vendor)) return { kind: "hotspot", label: `${n.vendor.split(/[ ,]/)[0]} phone hotspot` };
  if (n.vendor && /(hewlett|epson|brother|canon|lexmark|xerox|ricoh|kyocera)/i.test(n.vendor)) return { kind: "printer", label: `${n.vendor.split(/[ ,]/)[0]} printer` };
  return { kind: "unknown", label: n.vendor ? `${n.vendor.split(/[ ,]/)[0]} device` : "Unknown device" };
}

// ---------------------------------------------------------------- issues

export interface WifiIssue {
  id: string;
  severity: "high" | "medium" | "low" | "info";
  title: string;
  detail: string;
  fix: string;
  /** Where on the plan, when it's a place (metres). */
  at?: { x: number; y: number };
  /** The visualization that shows it best. */
  viz?: string;
}

const weakSec = (s: string) => /wep/i.test(s) || /\bTKIP\b/i.test(s) || (/\bWPA\b/.test(s) && !/WPA2|WPA3/.test(s));

/** Problems in a list of networks heard (Nearby, or every point of a survey). */
export function networkIssues(nets: WifiNet[], mine: string[]): WifiIssue[] {
  const out: WifiIssue[] = [];
  const own = (n: WifiNet) => mine.includes(n.ssid) || !!n.connected;
  const ours = nets.filter(own);
  const mineNames = [...new Set([...mine, ...ours.map((n) => n.ssid)])].filter(Boolean);
  const seen = new Set<string>();
  const once = (id: string, i: WifiIssue) => {
    if (seen.has(id)) return;
    seen.add(id);
    out.push(i);
  };
  for (const n of ours) {
    if (/^open$/i.test(n.security.trim()) || n.security === "")
      once(`open:${n.ssid}`, { id: `wifi.open`, severity: "high", title: `${n.ssid} has no password`, detail: `Anyone nearby can join ${n.ssid} and see unencrypted traffic.`, fix: "Turn on WPA3 (or WPA2/WPA3 mixed) with a strong password. For guests, use a separate guest network." });
    else if (/wep/i.test(n.security))
      once(`wep:${n.ssid}`, { id: "wifi.wep", severity: "high", title: `${n.ssid} uses WEP`, detail: "WEP can be cracked in minutes.", fix: "Switch to WPA3 or WPA2 with AES (CCMP)." });
    else if (weakSec(n.security))
      once(`tkip:${n.ssid}`, { id: "wifi.tkip", severity: "medium", title: `${n.ssid} allows old WPA or TKIP`, detail: `Its security is "${n.security}". TKIP is weak and limits every device to 54 Mbit/s.`, fix: "Use WPA2 with AES only, or WPA3." });
    if (n.wps) once(`wps:${n.ssid}`, { id: "wifi.wps", severity: "medium", title: `WPS is on for ${n.ssid}`, detail: "WPS PIN sign-in can be guessed, which gives away the Wi‑Fi password.", fix: "Turn WPS off in the router's settings." });
    if (n.band === "2.4" && ![1, 6, 11].includes(n.channel)) once(`ch:${n.bssid}`, { id: "wifi.channel24", severity: "low", title: `${n.ssid} uses channel ${n.channel} on 2.4 GHz`, detail: "Channels other than 1, 6 and 11 overlap two of them, so they get interference from both.", fix: "Set it to 1, 6 or 11, whichever is quietest (see the channel advisor)." });
    if (n.band === "2.4" && (n.width ?? 20) >= 40) once(`w:${n.bssid}`, { id: "wifi.width24", severity: "low", title: `${n.ssid} uses 40 MHz on 2.4 GHz`, detail: "A 40 MHz channel takes up most of the 2.4 GHz band and collides with neighbours.", fix: "Set the 2.4 GHz width to 20 MHz." });
    const cochan = nets.filter((o) => !own(o) && overlaps(o, n) && o.signal >= -75);
    if (cochan.length >= 3) once(`co:${n.band}:${n.channel}`, { id: "wifi.cochannel", severity: "medium", title: `Crowded channel ${n.channel} (${n.band} GHz)`, detail: `${cochan.length} other networks above −75 dBm share it: ${[...new Set(cochan.map((c) => c.ssid || "hidden"))].slice(0, 4).join(", ")}.`, fix: "Move to a quieter channel (see the channel advisor), or prefer 5 or 6 GHz.", viz: "sir" });
  }
  // A network with one of your names that doesn't look like yours.
  for (const name of mineNames) {
    const same = nets.filter((n) => n.ssid === name);
    const secs = new Set(same.map((n) => (n.security || "Open").replace(/\s+/g, " ")));
    const vendors = new Set(same.map((n) => n.vendor).filter(Boolean));
    const openTwin = same.some((n) => /^open$/i.test(n.security)) && same.some((n) => !/^open$/i.test(n.security));
    if (openTwin || secs.size > 1)
      once(`rogue:${name}`, { id: "wifi.rogue", severity: "high", title: `Possible rogue copy of ${name}`, detail: `Access points named ${name} use different security (${[...secs].join(" / ")}). An "evil twin" copies a network's name to catch devices.`, fix: "Find the odd one (its address is in Nearby) and check it's yours. If not, find and remove it." });
    else if (vendors.size > 1 && same.length > 1)
      once(`vend:${name}`, { id: "wifi.mixed", severity: "info", title: `${name} is broadcast by more than one maker's hardware`, detail: `Makers: ${[...vendors].join(", ")}. Fine for a mixed set-up; otherwise check each access point is yours.`, fix: "" });
  }
  return out;
}

/** Problems a survey shows: places with weak signal, high noise or poor roaming. */
export function surveyIssues(floor: WifiFloor, snap: Snapshot, net: string, threshold = -70): WifiIssue[] {
  const out: WifiIssue[] = [];
  const pts = snap.points.map((p) => ({ p, m: spot(p, net, "all") }));
  if (!pts.length) return out;
  const dead = pts.filter((x) => x.m.signal < threshold);
  if (dead.length) {
    const c = dead.reduce((a, x) => ({ x: a.x + x.p.x / dead.length, y: a.y + x.p.y / dead.length }), { x: 0, y: 0 });
    out.push({ id: "wifi.dead", severity: dead.some((x) => x.m.signal < -80) ? "high" : "medium", title: `Weak signal at ${dead.length} of ${pts.length} points`, detail: `The weakest reads ${Math.round(Math.min(...dead.map((x) => x.m.signal)))} dBm. Below ${threshold} dBm, calls break up and speed drops.`, fix: "Move an access point closer, add one (see Plan > Suggest), or avoid thick walls between them.", at: c, viz: "signal" });
  }
  const noisy = pts.filter((x) => x.m.noise > -80);
  if (noisy.length) out.push({ id: "wifi.noise", severity: "info", title: `High noise at ${noisy.length} points`, detail: `Noise up to ${Math.round(Math.max(...noisy.map((x) => x.m.noise)))} dBm. Microwaves, cameras and cordless phones cause this on 2.4 GHz.`, fix: "Use 5 or 6 GHz there, or move the source of the noise.", at: { x: noisy[0].p.x, y: noisy[0].p.y }, viz: "noise" });
  const roam = pts.filter((x) => x.m.signal >= threshold && x.m.second < -80);
  if (roam.length > pts.length / 3 && floor.aps.length + new Set(pts.map((x) => apKey(x.m.best?.bssid ?? ""))).size > 1) out.push({ id: "wifi.roam", severity: "low", title: "Little overlap between access points", detail: `At ${roam.length} points only one access point is usable, so moving devices may drop when they switch.`, fix: "Aim for about 15–20% overlap: a second access point at −75 dBm or better.", viz: "second" });
  const slow = pts.filter((x) => x.m.down !== null && x.m.down < 25);
  if (slow.length) out.push({ id: "wifi.slow", severity: "medium", title: `Slow speed at ${slow.length} points`, detail: `Download under 25 Mbit/s, the slowest ${slow.reduce((a, x) => Math.min(a, x.m.down ?? 0), 1e9).toFixed(1)} Mbit/s.`, fix: "Check the signal and interference there; if both are fine, the bottleneck is the internet line or the router.", at: { x: slow[0].p.x, y: slow[0].p.y }, viz: "down" });
  return out;
}

// ---------------------------------------------------------------- reports

export function pointsCsv(floor: WifiFloor, snap: Snapshot): string {
  const q = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const rows = ["point,x_m,y_m,time,ssid,bssid,band,channel,signal_dbm,noise_dbm,security,standard,down_mbps,up_mbps,ping_ms"];
  snap.points.forEach((p, i) => {
    for (const n of p.nets)
      rows.push([i + 1, p.x.toFixed(2), p.y.toFixed(2), new Date(p.time).toISOString(), q(n.ssid), n.bssid, n.band, n.channel, n.signal, n.noise ?? "", q(n.security), q(n.standard ?? ""), p.speed?.down.toFixed(1) ?? "", p.speed?.up.toFixed(1) ?? "", p.speed?.ping.toFixed(1) ?? ""].join(","));
  });
  return rows.join("\n") + "\n";
}

export interface ReportPart {
  title: string;
  /** A rendered heatmap as a data: URL. */
  image?: string;
  text?: string;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function reportMarkdown(site: WifiSite, floor: WifiFloor, snap: Snapshot | null, issues: WifiIssue[], parts: ReportPart[], by: string): string {
  const L = [`# Wi‑Fi survey: ${site.name}`, "", `${floor.name}${snap ? ` · ${snap.name} · ${new Date(snap.time).toLocaleDateString()}` : ""}${by ? ` · ${by}` : ""}`, ""];
  if (snap) L.push(`${snap.points.length} measured points on a ${floor.w.toFixed(1)} × ${floor.h.toFixed(1)} m floor.`, "");
  for (const p of parts) L.push(`## ${p.title}`, "", p.text ?? "", "");
  L.push("## Issues", "");
  if (!issues.length) L.push("No issues found.", "");
  for (const i of issues) L.push(`- **${i.severity.toUpperCase()}** ${i.title}. ${i.detail}${i.fix ? ` *Fix:* ${i.fix}` : ""}`);
  L.push("", "_Made with FluidNettest._");
  return L.join("\n") + "\n";
}

export function reportHtml(site: WifiSite, floor: WifiFloor, snap: Snapshot | null, issues: WifiIssue[], parts: ReportPart[], by: string): string {
  const sev: Record<string, string> = { high: "#d7263d", medium: "#f46036", low: "#c99a06", info: "#2e86de" };
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Wi‑Fi survey: ${esc(site.name)}</title>
<style>body{font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;max-width:900px;margin:32px auto;padding:0 20px;color:#1c1c1e}h1{font-size:28px;margin:0 0 4px}h2{font-size:19px;margin:28px 0 8px}.sub{color:#6e6e73}img{max-width:100%;border:1px solid #e5e5ea;border-radius:8px}.issue{border-left:4px solid;padding:6px 12px;margin:8px 0;background:#f9f9fb;border-radius:4px}.sev{font-size:11px;font-weight:700;text-transform:uppercase}@media print{body{margin:0}h2{break-after:avoid}img{break-inside:avoid}}</style></head><body>
<h1>Wi‑Fi survey: ${esc(site.name)}</h1><div class="sub">${esc(floor.name)}${snap ? ` · ${esc(snap.name)} · ${new Date(snap.time).toLocaleDateString()}` : ""}${by ? ` · ${esc(by)}` : ""}${snap ? ` · ${snap.points.length} points` : ""}</div>
${parts.map((p) => `<h2>${esc(p.title)}</h2>${p.text ? `<p>${esc(p.text)}</p>` : ""}${p.image ? `<img src="${p.image}" alt="${esc(p.title)}">` : ""}`).join("\n")}
<h2>Issues</h2>${issues.length ? issues.map((i) => `<div class="issue" style="border-color:${sev[i.severity]}"><span class="sev" style="color:${sev[i.severity]}">${i.severity}</span> <strong>${esc(i.title)}</strong><br>${esc(i.detail)}${i.fix ? `<br><em>Fix:</em> ${esc(i.fix)}` : ""}</div>`).join("") : "<p>No issues found.</p>"}
<p class="sub" style="margin-top:32px">Made with FluidNettest.</p></body></html>`;
}

// ---------------------------------------------------------------- new things

export const newId = () => (crypto.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`).replace(/-/g, "").slice(0, 16);

export function newFloor(name = "Ground floor", w = 20, h = 12): WifiFloor {
  return { id: newId(), name, w, h, walls: [], aps: [], snapshots: [] };
}

export function newSite(name: string): WifiSite {
  const now = Date.now();
  return { id: newId(), name, mine: [], floors: [newFloor()], created: now, updated: now };
}

/** The outside walls of a floor, as a starting point for planning. */
export function outerWalls(f: Pick<WifiFloor, "w" | "h">): Wall[] {
  const { w, h } = f;
  return [
    [0, 0, w, 0],
    [w, 0, w, h],
    [w, h, 0, h],
    [0, h, 0, 0],
  ].map(([x1, y1, x2, y2]) => ({ id: newId(), x1, y1, x2, y2, m: "outer" as Material }));
}
