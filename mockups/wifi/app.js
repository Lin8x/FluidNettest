"use strict";
// FluidNettest Wi-Fi mockup: nearby networks, site survey heatmaps, predictive planning, issues,
// reports and the AR ruler. It only simulates the app: the clinic, its floor plan, the networks,
// the access point models and every measurement are made up. Not app code, never shipped.
// See mockups/README.md.

const ICONS = {
  wifi: "M4 9.5a11 11 0 0 1 16 0M7 12.8a6.5 6.5 0 0 1 10 0M10 16a2.5 2.5 0 0 1 4 0M12 19v.2",
  layers: "M12 4l8.5 4.5L12 13 3.5 8.5zM3.5 12.5L12 17l8.5-4.5M3.5 16.5L12 21l8.5-4.5",
  radar: "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 7.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM12 12l5.5-5.5",
  packet: "M4 7l8-3.5L20 7v10l-8 3.5L4 17zM4 7l8 3.5L20 7M12 10.5v10",
  grid: "M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z",
  graph: "M6 6.5a2 2 0 1 1 0 .1zM18 5a2 2 0 1 1 0 .1zM12 13a2.5 2.5 0 1 1 0 .1zM5.5 19a2 2 0 1 1 0 .1zM18.5 18.5a2 2 0 1 1 0 .1zM7.5 7.5l3 4M16.5 6.5l-3 5M10 14.5l-3 3.2M14 14.5l3 2.8",
  warning: "M12 4l9 16H3zM12 10v4.5M12 17.3v.2",
  gear: "M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM12 3l1.4 2.3 2.6-.6.6 2.6L19 8.6l-1 2.4 1 2.4-2.4 1.3-.6 2.6-2.6-.6L12 21l-1.4-2.3-2.6.6-.6-2.6L5 15.4l1-2.4-1-2.4 2.4-1.3.6-2.6 2.6.6z",
  heat: "M4 4h16v16H4zM4 12c3-3 5 3 8 0s5 3 8 0M8 4v16M16 4v16",
  plan: "M4 4h16v16H4zM4 11h7M11 4v10M15 20v-6h5",
  list: "M8.5 6.5h11M8.5 12h11M8.5 17.5h11M4.5 6.5h.2M4.5 12h.2M4.5 17.5h.2",
  doc: "M6 3.5h8l4 4v13H6zM14 3.5v4h4M9 12h6M9 15.5h6",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  close: "M6 6l12 12M18 6L6 18",
  check: "M5 12.5l4.5 4.5L19 7.5",
  undo: "M9 6L4.5 10.5 9 15M5 10.5h9a5 5 0 0 1 0 10h-3",
  trash: "M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5",
  cursor: "M6 3.5l12 7.2-5.3 1.3 3.2 5.6-2.2 1.3-3.2-5.6L6.8 17z",
  wall: "M3.5 6h17v12h-17zM3.5 10h17M3.5 14h17M9 6v4M15 6v4M6 10v4M12 10v4M18 10v4M9 14v4M15 14v4",
  ap: "M12 13.5a1.5 1.5 0 1 1 0 .1zM8.5 10a5 5 0 0 1 7 0M6 7.5a8.5 8.5 0 0 1 12 0M12 15v5",
  ruler: "M3.5 15.5l12-12 5 5-12 12zM7 12l2 2M10 9l2 2M13 6l2 2",
  camera: "M4 7.5h3.5L9 5h6l1.5 2.5H20v11H4zM12 10a3 3 0 1 1 0 6 3 3 0 0 1 0-6z",
  image: "M4 5h16v14H4zM4 15l4.5-4.5 4 4 2.5-2.5L20 17M15 9.5a1 1 0 1 1 0 .1z",
  pencil: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  walk: "M13 4.5a1.5 1.5 0 1 1 0 .1zM10 21l2-6 3 3v3M7.5 11l3-3.5 3 1 2 3.5h3M12 15l-1.5-6.5",
  tap: "M9 11V5.5a1.5 1.5 0 0 1 3 0V11M12 10.5a1.5 1.5 0 0 1 3 0V12M15 11.5a1.5 1.5 0 0 1 3 0V16a5 5 0 0 1-5 5h-1.5a5 5 0 0 1-4-2l-2.8-3.7a1.5 1.5 0 0 1 2.3-1.9L9 15",
  speed: "M4.5 17a8.5 8.5 0 1 1 15 0M12 13.5l4-5M12 12.5a1.5 1.5 0 1 1 0 3",
  chart: "M4 20V10M10 20V4M16 20v-7M21.5 20h-19",
  pulse: "M3 12h4l2.5-6 4 12 2.5-6H21",
  share: "M12 15V4M7.5 8.5L12 4l4.5 4.5M5 13v6.5h14V13",
  download: "M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14",
  info: "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 11v5.5M12 7.6v.2",
  shield: "M12 3.5l7.5 3v5.5c0 4.5-3.2 7.6-7.5 8.5-4.3-.9-7.5-4-7.5-8.5V6.5z",
  lock: "M6.5 11h11v9h-11zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  unlock: "M6.5 11h11v9h-11zM8.5 11V8a3.5 3.5 0 0 1 6.8-1.2",
  sparkle: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z",
  search: "M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5L20 20",
  chevronRight: "M9.5 6l6 6-6 6",
  chevronLeft: "M14.5 6l-6 6 6 6",
  compare: "M12 3.5v17M4 6h5v12H4zM15 6h5v12h-5z",
  eye: "M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z",
  pin: "M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11zM12 7.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z",
  stairs: "M4 20h4v-4h4v-4h4V8h4V4",
  area: "M5 5h14v14H5zM5 5l14 14M9 5l10 10M5 9l10 10",
  height: "M12 3.5v17M8.5 7L12 3.5 15.5 7M8.5 17l3.5 3.5 3.5-3.5",
  path: "M5 19l4-8 5 4 5-10",
  folder: "M3.5 7V18a1 1 0 0 0 1 1h15a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1h-8L9.5 5.5H4.5a1 1 0 0 0-1 1z",
  upload: "M12 15V4M7.5 8.5L12 4l4.5 4.5M5 19.5h14",
  refresh: "M19 12a7 7 0 1 1-2.1-5M19 4.5v4h-4",
  terminal: "M3.5 5h17v14h-17zM7 9.5l3 2.5-3 2.5M12.5 15h4.5",
  globe: "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM3.5 12h17M12 3.5c2.6 2.3 3.6 5.3 3.6 8.5s-1 6.2-3.6 8.5c-2.6-2.3-3.6-5.3-3.6-8.5s1-6.2 3.6-8.5z",
  server: "M4 4.5h16v6H4zM4 13.5h16v6H4zM7.5 7.5h.2M7.5 16.5h.2M11 7.5h6M11 16.5h6",
  sliders: "M5 6h9M18 6h1M5 12h3M12 12h7M5 18h11M20 18h-1M14 4v4M8 10v4M16 16v4",
};
const ic = (n, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n] || ICONS.info}"/></svg>`;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = (v, d = 0) => (Math.round(v * 10 ** d) / 10 ** d).toLocaleString("en-US");

/* ------------------------------------------------------------------ Adaptive layout */
/* A copy of src/ui/breakpoints.json and classify() in src/ui/layout.svelte.ts, as in
   mockups/app-overview: the layout follows the window's width and height, never the device. */
const BP = { width: { medium: 600, expanded: 840, large: 1600 }, height: { short: 560, veryShort: 380 }, phoneAspect: 0.6, sidebar: 1000, sidebarWhenShort: 1200, paneMin: 680, threePaneMin: 1360, railWidth: 76, sidebarWidth: 236 };
function classify(w, h) {
  const tall = h > 0 && w / h <= BP.phoneAspect;
  const width = w < BP.width.medium || (tall && w < BP.width.expanded) ? "compact" : w < BP.width.expanded ? "medium" : w < BP.width.large ? "expanded" : "large";
  const height = h < BP.height.veryShort ? "very-short" : h < BP.height.short ? "short" : "regular";
  const nav = width === "compact" ? "bottom" : w < BP.sidebar || (height !== "regular" && w < BP.sidebarWhenShort) ? "rail" : "sidebar";
  const content = w - (nav === "bottom" ? 0 : nav === "rail" ? BP.railWidth : BP.sidebarWidth);
  const panes = content >= BP.threePaneMin ? 3 : content >= BP.paneMin ? 2 : 1;
  return { width, height, nav, panes };
}
const SIZES = [
  ["narrow-tall", "Narrow and tall", 390, 844],
  ["medium", "Medium", 768, 1024],
  ["wide", "Wide", 1280, 800],
  ["very-wide", "Very wide", 2560, 1080],
  ["short-wide", "Short and wide", 844, 390],
  ["very-short", "Very short", 1280, 340],
];
const wide = () => window.innerWidth >= 760;
const frameSize = () => (wide() ? [S.fw, S.fh] : [window.innerWidth, window.innerHeight]);
const cls = () => classify(...frameSize());
const isPhone = () => cls().nav === "bottom";
const panes = () => cls().panes;

/* ------------------------------------------------------------------ Made-up site */
// Lakeview Family Clinic, ground floor, 30 m × 18 m. Coordinates in meters.
const W = 30, H = 18;
const MAT = {
  drywall: { name: "Drywall", loss: [2, 3] }, glass: { name: "Glass", loss: [2, 3] }, wood: { name: "Wood door", loss: [3, 4] },
  brick: { name: "Brick", loss: [7, 10] }, outer: { name: "Outer wall (brick)", loss: [8, 11] }, concrete: { name: "Concrete", loss: [11, 15] },
  metal: { name: "Metal", loss: [20, 26] }, lead: { name: "Lead-lined", loss: [30, 36] },
};
const wallsFrom = (list) => list.map(([x1, y1, x2, y2, m]) => ({ x1, y1, x2, y2, m }));
const OUTER = [[0, 0, 30, 0, "outer"], [30, 0, 30, 18, "outer"], [30, 18, 0, 18, "outer"], [0, 18, 0, 0, "outer"]];
const FLOORS = {
  g: {
    name: "Ground floor",
    rooms: [["Reception", 4, 1.1], ["Waiting room", 12, 1.1], ["Exam 1", 18.5, 1.1], ["Exam 2", 23.5, 1.1], ["Office", 28, 1.1], ["Hallway", 24.5, 8.7], ["Staff room", 3.5, 11.1], ["Exam 3", 9.5, 11.1], ["Exam 4", 14.5, 11.1], ["Records", 20, 11.1], ["X-ray", 26.5, 11.1]],
    walls: wallsFrom([...OUTER,
      [0, 7, 3, 7, "drywall"], [4.2, 7, 10, 7, "drywall"], [11.2, 7, 17, 7, "drywall"], [18.2, 7, 22, 7, "drywall"], [23.2, 7, 27.5, 7, "drywall"], [28.7, 7, 30, 7, "drywall"],
      [8, 0, 8, 7, "glass"], [16, 0, 16, 7, "drywall"], [21, 0, 21, 7, "drywall"], [26, 0, 26, 7, "drywall"],
      [0, 10, 2, 10, "drywall"], [3.2, 10, 8, 10, "drywall"], [9.2, 10, 13, 10, "drywall"], [14.2, 10, 17, 10, "drywall"],
      [17, 10, 19, 10, "concrete"], [20.2, 10, 23, 10, "concrete"], [23, 10, 25, 10, "lead"], [26.2, 10, 30, 10, "lead"],
      [25, 10, 26.2, 10, "wood"], [19, 10, 20.2, 10, "wood"],
      [7, 10, 7, 18, "drywall"], [12, 10, 12, 18, "drywall"], [17, 10, 17, 18, "concrete"], [23, 10, 23, 18, "lead"]]),
  },
  f1: {
    name: "First floor (fit-out)",
    rooms: [["Meeting room", 4, 1.1], ["Open office", 15, 1.1], ["Kitchen", 26, 13.1], ["Server closet", 28, 1.1]],
    walls: wallsFrom([...OUTER, [8, 0, 8, 6, "glass"], [0, 6, 8, 6, "glass"], [22, 12, 22, 18, "drywall"], [22, 12, 30, 12, "drywall"], [26, 0, 26, 4, "brick"], [26, 4, 30, 4, "metal"]]),
  },
};

// Access point models. Made-up vendors; the real app ships a catalog of real models and lets you add your own.
const MODELS = [
  { id: "nim-ax36", name: "Nimbus AX3600 Ceiling", vendor: "Nimbus Networks", std: "Wi‑Fi 6", bands: ["2.4", "5"], tx: { "2.4": 20, 5: 23 }, gain: 4, streams: "2×2 · 4×4", mount: "Ceiling", poe: "PoE+" },
  { id: "nim-be93", name: "Nimbus BE9300 Ceiling", vendor: "Nimbus Networks", std: "Wi‑Fi 7", bands: ["2.4", "5", "6"], tx: { "2.4": 20, 5: 23, 6: 22 }, gain: 5, streams: "2×2 · 2×2 · 2×2", mount: "Ceiling", poe: "PoE+" },
  { id: "lum-6e", name: "Lumen L-AP 6E", vendor: "Lumen Systems", std: "Wi‑Fi 6E", bands: ["2.4", "5", "6"], tx: { "2.4": 19, 5: 22, 6: 21 }, gain: 4, streams: "2×2", mount: "Ceiling", poe: "PoE+" },
  { id: "har-620", name: "Harbor HW-620 Wall plate", vendor: "Harbor Wireless", std: "Wi‑Fi 6", bands: ["2.4", "5"], tx: { "2.4": 18, 5: 20 }, gain: 3, streams: "2×2", mount: "Wall", poe: "PoE" },
  { id: "har-1200", name: "Harbor HW-1200 Outdoor", vendor: "Harbor Wireless", std: "Wi‑Fi 6", bands: ["2.4", "5"], tx: { "2.4": 23, 5: 26 }, gain: 6, streams: "4×4", mount: "Outdoor pole", poe: "PoE++" },
  { id: "pico-x2", name: "Pico Home Mesh X2", vendor: "Pico Home", std: "Wi‑Fi 6", bands: ["2.4", "5"], tx: { "2.4": 20, 5: 22 }, gain: 3, streams: "2×2", mount: "Desk", poe: "Power adapter" },
  { id: "pico-r5", name: "Pico Home Router R5", vendor: "Pico Home", std: "Wi‑Fi 5", bands: ["2.4", "5"], tx: { "2.4": 20, 5: 21 }, gain: 3, streams: "3×3", mount: "Desk", poe: "Power adapter" },
  { id: "bw-ac12", name: "Brightwave BW-AC1200", vendor: "Brightwave", std: "Wi‑Fi 5", bands: ["2.4", "5"], tx: { "2.4": 20, 5: 20 }, gain: 2, streams: "2×2", mount: "Desk (ISP router)", poe: "Power adapter" },
  { id: "ink-pr", name: "Inkjet printer (Wi‑Fi Direct)", vendor: "Sample Printers", std: "Wi‑Fi 4", bands: ["2.4"], tx: { "2.4": 12 }, gain: 0, streams: "1×1", mount: "Device", poe: "—" },
];
const model = (id) => MODELS.find((m) => m.id === id);

// Radios heard on site. kind: mine, neighbor, rogue. added: snapshot it first appears in.
const APS = [
  { id: "ap1", label: "Front desk", x: 4, y: 3.2, model: "nim-ax36", kind: "mine", ch: { "2.4": 6, 5: 36 }, width: { "2.4": 20, 5: 80 }, since: "before", wps: true },
  { id: "ap2", label: "Hallway", x: 15, y: 8.5, model: "nim-ax36", kind: "mine", ch: { "2.4": 1, 5: 149 }, width: { "2.4": 20, 5: 80 }, since: "before" },
  { id: "ap3", label: "Office", x: 28, y: 3.2, model: "nim-ax36", kind: "mine", ch: { "2.4": 6, 5: 100 }, width: { "2.4": 20, 5: 80 }, since: "after" },
  { id: "nb1", label: "Harbor Bakery (next door)", x: -6, y: 12, model: "bw-ac12", kind: "neighbor", ch: { "2.4": 6, 5: 36 }, width: { "2.4": 20, 5: 80 }, since: "before", extra: 4 },
  { id: "nb2", label: "Upstairs tenant", x: 21, y: 9, model: "pico-x2", kind: "neighbor", ch: { "2.4": 11, 5: 149 }, width: { "2.4": 20, 5: 80 }, since: "before", extra: 14 },
  { id: "pr1", label: "Printer", x: 10.5, y: 1, model: "ink-pr", kind: "neighbor", ch: { "2.4": 6 }, width: { "2.4": 20 }, since: "before" },
  { id: "rg1", label: "Unknown device", x: 12.5, y: 5.5, model: null, kind: "rogue", ch: { "2.4": 11 }, width: { "2.4": 20 }, since: "after", tx: 15 },
];
const ap = (id) => APS.find((a) => a.id === id);
// One row per network (SSID) a radio broadcasts on a band.
const SSIDS = { ap1: ["Lakeview-Staff", "Lakeview-Guest"], ap2: ["Lakeview-Staff", "Lakeview-Guest"], ap3: ["Lakeview-Staff", "Lakeview-Guest"], nb1: ["HarborBakery"], nb2: ["Upstairs-5"], pr1: ["DIRECT-7Q-Inkjet"], rg1: ["Lakeview-Staff"] };
const SEC = { "Lakeview-Staff": "WPA3 / WPA2 Personal (PMF)", "Lakeview-Guest": "WPA2 Personal (TKIP allowed)", HarborBakery: "WPA2 Personal", "Upstairs-5": "WPA3 Personal", "DIRECT-7Q-Inkjet": "WPA2 Personal" };
let BSS = [];
APS.forEach((a, ai) => Object.keys(a.ch).forEach((band) => SSIDS[a.id].forEach((ssid, si) => {
  const rogue = a.kind === "rogue";
  BSS.push({
    id: `${a.id}-${band}-${si}`, ap: a.id, band, ssid, ch: a.ch[band], width: a.width[band],
    sec: rogue ? "Open (no password)" : SEC[ssid], std: a.model ? model(a.model).std : "Wi‑Fi 4",
    bssid: rogue ? `9e:21:4b:0c:7d:${(10 + si).toString(16)}` : `${["a4:3f:68", "a4:3f:68", "a4:3f:68", "3c:84:6a", "70:1b:fb", "f4:39:09"][ai]}:${(16 + ai).toString(16)}:${band === "5" ? "8" : "2"}${si}:${(40 + ai * 7).toString(16)}`,
  });
})));

const BUILD = { name: "Lakeview Family Clinic", client: "Lakeview Family Clinic", address: "4 Sample Lane" };

/* ------------------------------------------------------------------ Radio model */
// Log-distance path loss plus wall losses. The real app uses measured data for surveys and this
// kind of model (with each model's antenna pattern) for planning.
function crosses(ax, ay, bx, by, w) {
  const d = (bx - ax) * (w.y2 - w.y1) - (by - ay) * (w.x2 - w.x1);
  if (Math.abs(d) < 1e-9) return false;
  const t = ((w.x1 - ax) * (w.y2 - w.y1) - (w.y1 - ay) * (w.x2 - w.x1)) / d;
  const u = ((w.x1 - ax) * (by - ay) - (w.y1 - ay) * (bx - ax)) / d;
  return t > 0 && t < 1 && u >= 0 && u <= 1;
}
function rssiFrom(a, band, x, y, walls) {
  const m = a.model ? model(a.model) : null;
  const tx = (a.tx ?? m?.tx[band] ?? 18) + (m?.gain ?? 2);
  const d = Math.max(1, Math.hypot(x - a.x, y - a.y, 2));
  const pl = (band === "2.4" ? 40 : band === "5" ? 46.4 : 47.5) + 30 * Math.log10(d);
  let wl = a.extra || 0;
  const bi = band === "2.4" ? 0 : 1;
  for (const w of walls) if (crosses(a.x, a.y, x, y, w)) wl += MAT[w.m].loss[bi];
  return tx - pl - wl - 8; // 8 dB for the phone's small antenna and the body holding it
}
function noiseAt(x, y, band) {
  const base = band === "2.4" ? -93 : -96;
  if (band !== "2.4") return base;
  return base + 16 * Math.exp(-((x - 3) ** 2 + (y - 15.5) ** 2) / 10); // microwave in the staff room
}
const overlap = (a, b) => (a.band !== b.band ? false : a.band === "2.4" ? Math.abs(a.ch - b.ch) < 5 : Math.abs(a.ch - b.ch) < (a.width >= 80 ? 16 : 8));
const hash = (x, y, k = 0) => { const s = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };

// Everything a measurement holds at one spot: one RSSI per radio and band.
function sample(x, y, aps, walls, jitter) {
  const r = {};
  for (const b of BSS) {
    const a = aps.find((q) => q.id === b.ap);
    if (!a) continue;
    let v = rssiFrom(a, b.band, x, y, walls) - (b.ssid.endsWith("Guest") ? 0.5 : 0);
    if (jitter) v += (hash(x, y, b.id.length + b.band.length) - 0.5) * 4;
    r[b.id] = v;
  }
  return r;
}
const RATE5 = [[35, 1201], [31, 961], [28, 721], [25, 576], [22, 432], [18, 288], [14, 173], [10, 86], [6, 29], [3, 8]];
function metrics(rs, x, y, net, band, platformLimit) {
  const pick = BSS.filter((b) => rs[b.id] != null && (net === "*" || b.ssid === net) && (band === "all" || b.band === band));
  // Band steering: devices prefer 5 and 6 GHz unless 2.4 GHz is much stronger.
  const pref = (b) => rs[b.id] + (b.band === "2.4" ? 0 : 10);
  pick.sort((a, b) => pref(b) - pref(a));
  const best = pick[0];
  const signal = best ? rs[best.id] : -100;
  const secondB = pick.find((b) => best && b.ap !== best.ap);
  const second = secondB ? rs[secondB.id] : -100;
  const noise = noiseAt(x, y, best ? best.band : "5");
  const snr = signal - noise;
  let ip = 0;
  if (best) BSS.forEach((b) => { if (rs[b.id] != null && b.ap !== best.ap && overlap(b, best) && !b.ssid.endsWith("Guest")) ip += 10 ** (rs[b.id] / 10); });
  const sir = ip ? clamp(signal - 10 * Math.log10(ip), -10, 45) : 45;
  const heard = new Set(BSS.filter((b) => rs[b.id] != null && rs[b.id] >= -80).map((b) => b.ap)).size;
  const bset = ["2.4", "5", "6"].filter((bd) => BSS.some((b) => rs[b.id] != null && (net === "*" || b.ssid === net) && b.band === bd && rs[b.id] >= -72));
  const bands = bset.length === 0 ? "None" : bset.join(" + ") + " GHz";
  const std = signal < -82 || !best ? "None" : best.std;
  let rate = 6;
  for (const [s, r] of RATE5) if (Math.min(snr, sir + 8) >= s) { rate = r; break; }
  if (best && best.band === "2.4") rate = Math.round(rate * 0.24);
  const dead = signal < -86;
  const down = dead ? 0 : Math.min(rate * 0.62, 940) * (sir < 8 ? 0.55 : 1);
  return {
    best, signal, second, noise, snr, sir, heard, bands, std, rate: dead ? 0 : rate,
    down, up: down * 0.78, latency: dead ? 50 : 2.5 + Math.max(0, 22 - snr) * 1.4 + (sir < 8 ? 9 : 0),
    jitter: dead ? 15 : 0.8 + Math.max(0, 22 - snr) * 0.45, loss: dead ? 20 : Math.max(0, 12 - snr) * 0.9 + (sir < 5 ? 2 : 0),
  };
}

/* ------------------------------------------------------------------ Visualizations */
const VIZ = [
  { id: "signal", g: "Coverage", name: "Signal strength", unit: "dBm", lo: -90, hi: -30, good: -67, help: "Strongest access point of the network at each spot. −67 dBm or better is good for calls and video." },
  { id: "second", g: "Coverage", name: "Backup signal (roaming)", unit: "dBm", lo: -90, hi: -40, good: -75, help: "Second-strongest access point. Good backup signal means devices can move without dropping." },
  { id: "snr", g: "Coverage", name: "Signal to noise", unit: "dB", lo: 0, hi: 50, good: 25, help: "How far the signal stands above background noise. 25 dB or more is good." },
  { id: "noise", g: "Coverage", name: "Noise", unit: "dBm", lo: -100, hi: -70, good: -85, lower: true, help: "Background radio noise. Microwaves, cameras and old cordless phones raise it on 2.4 GHz." },
  { id: "sir", g: "Coverage", name: "Interference", unit: "dB", lo: -5, hi: 40, good: 15, help: "Signal against other radios on the same channel (yours and neighbors'). Low means devices wait their turn." },
  { id: "heard", g: "Coverage", name: "Access points heard", unit: "", lo: 0, hi: 8, neutral: true, help: "How many access points (any network) are above −80 dBm. Many means a crowded channel plan." },
  { id: "bands", g: "Coverage", name: "Bands", cat: ["2.4 + 5 GHz", "5 GHz", "2.4 GHz", "None"], help: "Which bands of the network reach each spot at −72 dBm or better." },
  { id: "std", g: "Coverage", name: "Wi‑Fi standard", cat: ["Wi‑Fi 7", "Wi‑Fi 6E", "Wi‑Fi 6", "Wi‑Fi 5", "Wi‑Fi 4", "None"], help: "Standard of the access point you'd connect to at each spot." },
  { id: "rate", g: "Speed", name: "Link rate", unit: "Mbps", lo: 0, hi: 1200, good: 300, active: false, help: "The rate the Wi‑Fi link would run at, from the signal and noise." },
  { id: "down", g: "Speed", name: "Download", unit: "Mbps", lo: 0, hi: 700, good: 150, active: true, help: "Measured download to your Agent (iperf3) or a speed test server." },
  { id: "up", g: "Speed", name: "Upload", unit: "Mbps", lo: 0, hi: 550, good: 100, active: true, help: "Measured upload." },
  { id: "latency", g: "Speed", name: "Latency", unit: "ms", lo: 0, hi: 50, good: 20, lower: true, active: true, help: "Round trip to the gateway or Agent." },
  { id: "jitter", g: "Speed", name: "Jitter", unit: "ms", lo: 0, hi: 15, good: 5, lower: true, active: true, help: "How much latency varies. Over 5 ms hurts calls." },
  { id: "loss", g: "Speed", name: "Packet loss", unit: "%", lo: 0, hi: 15, good: 1, lower: true, active: true, help: "Share of test packets lost." },
];
const viz = (id) => VIZ.find((v) => v.id === id);
const PLAN_VIZ = ["signal", "second", "sir", "heard", "bands", "std", "rate"];
const IOS_OK = ["down", "up", "latency", "jitter", "loss"];
const CAT_COL = { "2.4 + 5 GHz": "#1b998b", "2.4 + 5 + 6 GHz": "#1b998b", "5 + 6 GHz": "#2e86de", "5 GHz": "#2e86de", "2.4 GHz": "#f7a541", "Wi‑Fi 7": "#5b3cc4", "Wi‑Fi 6E": "#2e86de", "Wi‑Fi 6": "#1b998b", "Wi‑Fi 5": "#f7a541", "Wi‑Fi 4": "#d7263d", None: "#d7263d" };
const RAMP = [[215, 38, 61], [244, 96, 54], [247, 197, 72], [123, 201, 111], [27, 153, 139]];
const RAMP_CB = [[68, 1, 84], [59, 82, 139], [33, 145, 140], [94, 201, 98], [253, 231, 37]];
const RAMP_N = [[222, 235, 247], [158, 202, 225], [66, 146, 198], [33, 113, 181], [8, 48, 107]];
const DIV = [[215, 38, 61], [244, 165, 130], [240, 240, 240], [146, 197, 222], [33, 102, 172]];
function rampAt(stops, t) {
  t = (Number.isFinite(t) ? clamp(t, 0, 1) : 0) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(t)), f = t - i;
  return stops[i].map((c, k) => Math.round(c + (stops[i + 1][k] - c) * f));
}
const hex2 = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function colorFor(v, value) {
  if (v.cat) return hex2(CAT_COL[value] || "#8e8e93");
  let t = (value - v.lo) / (v.hi - v.lo);
  if (v.lower) t = 1 - t;
  return rampAt(v.neutral ? RAMP_N : S.cb ? RAMP_CB : RAMP, t);
}
const meets = (v, val) => (v.cat ? val !== "None" : v.neutral ? true : v.lower ? val <= S.thr[v.id] : val >= S.thr[v.id]);
const rampCss = (v) => `linear-gradient(90deg, ${[0, .25, .5, .75, 1].map((t) => `rgb(${rampAt(v.neutral ? RAMP_N : S.cb ? RAMP_CB : RAMP, v.lower ? 1 - t : t).join(",")})`).join(",")})`;
const fmtV = (v, val) => (v.cat ? val : `${fmt(val, v.unit === "Mbps" && val < 10 ? 1 : v.unit === "%" || v.unit === "ms" ? 1 : 0)}${v.unit ? " " + v.unit : ""}`);

/* ------------------------------------------------------------------ Survey data */
// Points walked on 12 Dec (before the Office AP) and today. Today's walk skipped Exam 2 and the Office.
function walkPoints() {
  const pts = [];
  const addRoom = (x0, y0, x1, y1, nx, ny) => { for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) pts.push({ x: x0 + (x1 - x0) * (i + .5) / nx + (hash(i, j, x0) - .5) * .8, y: y0 + (y1 - y0) * (j + .5) / ny + (hash(j, i, y0) - .5) * .8 }); };
  addRoom(0, 0, 8, 7, 2, 2); addRoom(8, 0, 16, 7, 2, 2); addRoom(16, 0, 21, 7, 1, 2); addRoom(21, 0, 26, 7, 1, 2); addRoom(26, 0, 30, 7, 1, 2);
  for (let x = 1.5; x < 30; x += 2.6) pts.push({ x, y: 8.5 + (hash(x, 1) - .5) * .6 });
  addRoom(0, 10, 7, 18, 2, 2); addRoom(7, 10, 12, 18, 1, 2); addRoom(12, 10, 17, 18, 1, 2); addRoom(17, 10, 23, 18, 2, 2); addRoom(23, 10, 30, 18, 2, 2);
  return pts;
}
const ALL_PTS = walkPoints();
const mkSnap = (id, name, date, pts) => ({ id, name, date, pts: pts.map((p, i) => ({ ...p, n: i + 1, t: id })) });
const SNAPS0 = () => ({
  before: mkSnap("before", "Before", "12 Dec", ALL_PTS),
  after: mkSnap("after", "Today", "21 Dec", ALL_PTS.filter((p) => !(p.y < 7 && p.x > 21))),
});
const apsFor = (snap) => APS.filter((a) => snap === "after" || a.since === "before");
const ptCache = new Map();
function ptSample(p) {
  const k = `${p.t}:${p.x.toFixed(2)}:${p.y.toFixed(2)}`;
  if (!ptCache.has(k)) ptCache.set(k, sample(p.x, p.y, apsFor(p.t), FLOORS.g.walls, true));
  return ptCache.get(k);
}
const ptMetrics = (p) => metrics(ptSample(p), p.x, p.y, S.net, S.band);

/* ------------------------------------------------------------------ Issues */
const ISSUES = [
  { id: "rogue", sev: "high", title: "A device is copying the staff network's name, with no password", where: "Waiting room", x: 12.5, y: 5.5, r: 2.2, viz: "signal", fix: "Find it with Nearby (signal rises as you get closer) and remove it. Turn on rogue detection on your access points.", what: "“Lakeview-Staff” on 2.4 GHz channel 11 from an unknown vendor with a randomized MAC. Phones that saved the network may join it automatically." },
  { id: "dead", sev: "low", title: "No usable Wi‑Fi in the X-ray room", where: "X-ray", x: 26.5, y: 14, r: 3, viz: "signal", fix: "The walls are lead-lined. Put an access point inside the room (see Plan), or run a cable to the imaging PC.", what: "Signal drops to about −88 dBm behind the lead-lined walls. 0% of the room meets −67 dBm." },
  { id: "cochan", sev: "low", title: "Two of your access points share 2.4 GHz channel 6", where: "Hallway and Reception", x: 15, y: 5, r: 3.5, viz: "sir", fix: "Move Office to channel 11 (the bakery next door is on 6 too). Use only 1, 6 and 11 on 2.4 GHz.", what: "Front desk and Office both use channel 6 and hear each other in the hallway, so they take turns to talk." },
  { id: "noise", sev: "info", title: "High 2.4 GHz noise in the staff room", where: "Staff room", x: 3, y: 15.5, r: 2.4, viz: "noise", fix: "Probably the microwave. Devices there should use 5 GHz; nothing to change if they already do.", what: "Noise rises to about −78 dBm near the kitchen counter, around 15 dB above the rest of the floor." },
  { id: "tkip", sev: "medium", title: "Guest network still allows WPA2 with TKIP", where: "Every access point", x: null, viz: null, fix: "Set the guest network to WPA2/WPA3 with AES (CCMP) only.", what: "TKIP is deprecated and slows every device on the network to old Wi‑Fi speeds." },
  { id: "wps", sev: "low", title: "WPS is on at the Front desk access point", where: "Reception", x: 4, y: 3.2, r: 1.2, viz: null, fix: "Turn off WPS. It's rarely needed and PIN mode can be brute-forced.", what: "The beacon advertises WPS (push button and PIN)." },
];
const SEV_ORDER = { high: 0, medium: 1, low: 2, info: 3 };

/* ------------------------------------------------------------------ State */
const S = {
  theme: "light", platform: "android", force: "live", size: "wide", fw: 1280, fh: 800, mkOpen: false, cb: false,
  tab: "wifi", seg: "survey", floor: null, snap: "after", compare: false, viz: "signal", net: "Lakeview-Staff", band: "all",
  thr: Object.fromEntries(VIZ.filter((v) => !v.cat).map((v) => [v.id, v.good ?? 0])), onlyBad: false, showAps: true, showPts: true,
  mode: "tap", walk: null, measuring: null, selPt: null, pane: "spot", sheet: null, wiz: null, issueSel: null, dismissed: [], findings: [],
  snaps: SNAPS0(), nsel: "ap1-5-0", nview: "list", nband: "all", nmine: false, nq: "", hist: {}, here: { x: 6, y: 8.5 }, speed: null,
  plan: null, pfloor: "g", tool: "select", mat: "drywall", pviz: "signal", pband: "5", target: -67, psel: null, libSel: "nim-ax36", planVer: 0, people: 40,
  ar: null, measures: [{ id: 1, label: "Hallway width", v: 3.02, kind: "Distance", when: "Today 10:14" }, { id: 2, label: "Waiting room door to window", v: 7.86, kind: "Distance", when: "Today 10:16" }],
  units: "m", report: { fmt: "pdf", vizs: ["signal", "snr", "sir", "down"], bands: true, issues: true, aps: true, plan: true, raw: false, project: true }, reportState: null,
  toasts: [], newSurvey: false, scaleSet: true, zoom: 1,
};
function initPlan() {
  S.plan = {
    g: { aps: APS.filter((a) => a.kind === "mine").map((a) => ({ id: a.id, label: a.label, x: a.x, y: a.y, model: a.model, ch: { ...a.ch }, width: { ...a.width } })), walls: FLOORS.g.walls.map((w) => ({ ...w })) },
    f1: { aps: [], walls: FLOORS.f1.walls.map((w) => ({ ...w })) },
  };
}
initPlan();

function toast(text, kind = "success") {
  const t = { id: Math.random(), text, kind };
  S.toasts.push(t); render();
  setTimeout(() => { S.toasts = S.toasts.filter((x) => x !== t); render(); }, 2600);
}

/* ------------------------------------------------------------------ Heatmaps */
const GW = 120, GH = 72;
const heatCache = new Map();
// Survey: interpolate measured points (inverse distance), fading out far from any point.
function surveyGrid(snapId) {
  const pts = S.snaps[snapId].pts;
  const v = viz(S.viz);
  const vals = pts.map((p) => ptMetrics(p)[S.viz]);
  if (!pts.length) return Array.from({ length: GW * GH }, () => ({ val: v.cat ? "None" : v.lo, conf: 0 }));
  const out = new Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const x = (i + .5) * W / GW, y = (j + .5) * H / GH;
    let sw = 0, sv = 0, dmin = 1e9, near = null;
    for (let k = 0; k < pts.length; k++) {
      const d2 = (pts[k].x - x) ** 2 + (pts[k].y - y) ** 2 + .05;
      if (d2 < dmin) { dmin = d2; near = vals[k]; }
      if (!v.cat) { const w = 1 / (d2 * d2); sw += w; sv += w * vals[k]; }
    }
    out[j * GW + i] = { val: v.cat ? near : sv / sw, conf: clamp(1 - (Math.sqrt(dmin) - 3) / 2.5, 0, 1) };
  }
  return out;
}
// Planning: predict from the plan's access points and walls.
function planGrid(fl, vid, band) {
  const P = S.plan[fl];
  const aps = P.aps.map((a) => ({ ...a, kind: "mine" }));
  const out = new Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const x = (i + .5) * W / GW, y = (j + .5) * H / GH;
    const rs = {};
    aps.forEach((a) => Object.keys(a.ch).forEach((bd) => { if (band === "all" || bd === band) rs[`${a.id}|${bd}`] = rssiFrom(a, bd, x, y, P.walls); }));
    out[j * GW + i] = { val: planMetric(rs, aps, vid, x, y), conf: 1 };
  }
  return out;
}
function planMetric(rs, aps, vid, x, y) {
  const ent = Object.entries(rs).sort((a, b) => b[1] + (b[0].endsWith("|2.4") ? 0 : 10) - a[1] - (a[0].endsWith("|2.4") ? 0 : 10));
  if (!ent.length) return vid === "bands" || vid === "std" ? "None" : vid === "heard" ? 0 : vid === "rate" ? 0 : -100;
  const [bk, sig] = ent[0];
  const [bid, bband] = bk.split("|");
  const bap = aps.find((a) => a.id === bid);
  if (vid === "signal") return sig;
  if (vid === "second") { const s = ent.find(([k]) => k.split("|")[0] !== bid); return s ? s[1] : -100; }
  if (vid === "heard") return new Set(ent.filter(([, v]) => v >= -80).map(([k]) => k.split("|")[0])).size;
  if (vid === "bands") { const b = ["2.4", "5", "6"].filter((bd) => ent.some(([k, v]) => k.endsWith("|" + bd) && v >= -72)); return b.length ? b.join(" + ") + " GHz" : "None"; }
  if (vid === "std") return sig < -82 ? "None" : model(bap.model).std;
  let ip = 0;
  ent.forEach(([k, v]) => { const [id, bd] = k.split("|"); const o = aps.find((a) => a.id === id); if (id !== bid && bd === bband && overlap({ band: bd, ch: o.ch[bd], width: o.width[bd] }, { band: bband, ch: bap.ch[bband], width: bap.width[bband] })) ip += 10 ** (v / 10); });
  const sir = ip ? clamp(sig - 10 * Math.log10(ip), -10, 45) : 45;
  if (vid === "sir") return sir;
  const snr = sig - noiseAt(x, y, bband);
  let rate = 6;
  for (const [s, r] of RATE5) if (Math.min(snr, sir + 8) >= s) { rate = r; break; }
  return bband === "2.4" ? Math.round(rate * .24) : sig < -86 ? 0 : rate;
}
function heatKey(kind) {
  if (kind === "plan") return `plan|${S.pfloor}|${S.pviz}|${S.pband}|${S.planVer}|${S.cb}|${S.onlyBad}|${S.thr[S.pviz]}`;
  return `survey|${S.snap}|${S.compare}|${S.viz}|${S.net}|${S.band}|${S.cb}|${S.onlyBad}|${S.thr[S.viz]}|${S.snaps.after.pts.length}|${S.snaps.before.pts.length}`;
}
function heatImage(kind) {
  const key = heatKey(kind);
  if (heatCache.has(key)) return heatCache.get(key);
  const c = document.createElement("canvas"); c.width = GW; c.height = GH;
  const ctx = c.getContext("2d"), img = ctx.createImageData(GW, GH);
  let ok = 0, tot = 0;
  if (kind === "plan") {
    const v = viz(S.pviz), g = planGrid(S.pfloor, S.pviz, S.pband);
    g.forEach((c2, k) => { const m = meets(v, c2.val); tot++; if (m) ok++; const col = colorFor(v, c2.val); const a = S.onlyBad && m ? 0 : 160; img.data.set([...col, a], k * 4); });
  } else if (S.compare) {
    const v = viz(S.viz), a = surveyGrid("after"), b = surveyGrid("before");
    a.forEach((c2, k) => { const d = v.cat ? 0 : (c2.val - b[k].val) * (v.lower ? -1 : 1); const col = rampAt(DIV, .5 + d / 30); img.data.set([...col, 175 * Math.min(c2.conf, b[k].conf)], k * 4); });
  } else {
    const v = viz(S.viz), g = surveyGrid(S.snap);
    g.forEach((c2, k) => { if (c2.conf > .3) { tot++; if (meets(v, c2.val)) ok++; } const m = meets(v, c2.val); const col = colorFor(v, c2.val); img.data.set([...col, (S.onlyBad && m ? 0 : 165) * c2.conf], k * 4); });
  }
  ctx.putImageData(img, 0, 0);
  const res = { canvas: c, pct: tot ? Math.round(100 * ok / tot) : 0 };
  if (heatCache.size > 60) heatCache.clear();
  heatCache.set(key, res);
  return res;
}
function drawCanvases() {
  document.querySelectorAll("canvas[data-heat]").forEach((cv) => {
    const kind = cv.dataset.heat;
    const r = cv.getBoundingClientRect();
    cv.width = Math.max(60, Math.round(r.width / (r.width > 400 ? 1.5 : 1)));
    cv.height = Math.round(cv.width * H / W);
    const ctx = cv.getContext("2d");
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    if (kind === "thumb-plan") { const saved = [S.pviz, S.pband]; ctx.drawImage(heatImage("plan").canvas, 0, 0, cv.width, cv.height); [S.pviz, S.pband] = saved; }
    else if (kind.startsWith("thumb-")) {
      const saved = [S.viz, S.compare, S.snap]; S.viz = kind.slice(6); S.compare = false; S.snap = "after";
      ctx.drawImage(heatImage("survey").canvas, 0, 0, cv.width, cv.height);
      [S.viz, S.compare, S.snap] = saved;
    } else ctx.drawImage(heatImage(kind).canvas, 0, 0, cv.width, cv.height);
    if (cv.dataset.outline) { ctx.strokeStyle = "rgba(60,60,67,.5)"; ctx.lineWidth = 1; const sx = cv.width / W, sy = cv.height / H; FLOORS.g.walls.forEach((w) => { ctx.beginPath(); ctx.moveTo(w.x1 * sx, w.y1 * sy); ctx.lineTo(w.x2 * sx, w.y2 * sy); ctx.stroke(); }); }
  });
}

/* ------------------------------------------------------------------ Floor plan drawing */
function planSvg(o) {
  const fl = FLOORS[o.floor];
  const walls = o.walls || fl.walls;
  const rooms = fl.rooms.map(([n, x, y]) => `<text class="rlbl" x="${x}" y="${y}">${esc(n)}</text>`).join("");
  const ws = walls.map((w, i) => `<line class="wall m-${w.m} ${o.wsel === i ? "sel" : ""}" data-wall="${i}" x1="${w.x1}" y1="${w.y1}" x2="${w.x2}" y2="${w.y2}"/>`).join("");
  let extra = "";
  if (o.path && o.pts?.length > 1) extra += `<polyline class="path" points="${o.pts.map((p) => `${p.x},${p.y}`).join(" ")}"/>`;
  if (o.issues) extra += o.issues.map((s) => `<g class="issue" data-act="issue" data-i="${s.id}"><circle cx="${s.x}" cy="${s.y}" r="${s.r}"/><text x="${s.x}" y="${s.y - s.r - .2}">${esc(s.where)}</text></g>`).join("");
  if (o.pts && o.showPts) extra += o.pts.map((p) => `<circle class="pt ${o.sel === p.n ? "sel" : ""} ${p.fresh ? "new" : ""}" data-pt="${p.n}" cx="${p.x}" cy="${p.y}" r="${o.sel === p.n ? .32 : .2}"/>`).join("");
  if (o.aps) extra += o.aps.map((a) => `<g class="ap ${a.kind || "mine"} ${o.asel === a.id ? "sel" : ""}" data-ap="${a.id}" transform="translate(${a.x},${a.y})"><circle r=".55"/><path d="M-.25 .05a.36 .36 0 0 1 .5 0M-.42-.15a.6 .6 0 0 1 .84 0M0 .25v.01"/><text y="1.15">${esc(a.label)}</text></g>`).join("");
  if (o.walkLine) extra += `<polyline class="path" style="stroke:var(--accent);opacity:1;stroke-width:.09" points="${o.walkLine.map((p) => `${p.x},${p.y}`).join(" ")}"/>`;
  if (o.me) extra += `<circle class="me-ring" cx="${o.me.x}" cy="${o.me.y}" r=".7"/><circle class="me" cx="${o.me.x}" cy="${o.me.y}" r=".3"/>`;
  if (o.ruler) { const r = o.ruler, d = Math.hypot(r.x2 - r.x1, r.y2 - r.y1); extra += `<g class="ruler"><line x1="${r.x1}" y1="${r.y1}" x2="${r.x2}" y2="${r.y2}"/><circle cx="${r.x1}" cy="${r.y1}" r=".12" fill="var(--accent)"/><circle cx="${r.x2}" cy="${r.y2}" r=".12" fill="var(--accent)"/><text x="${(r.x1 + r.x2) / 2}" y="${(r.y1 + r.y2) / 2 - .3}">${lenTxt(d)}</text></g>`; }
  if (o.draft) extra += `<line class="wall m-${S.mat} new" x1="${o.draft.x1}" y1="${o.draft.y1}" x2="${o.draft.x2}" y2="${o.draft.y2}"/>`;
  const scale = `<g class="scalebar" transform="translate(${W - 5.6},${H - .6})"><line x1="0" y1="0" x2="5" y2="0"/><line x1="0" y1="-.15" x2="0" y2=".15"/><line x1="5" y1="-.15" x2="5" y2=".15"/><text x="2.5" y="-.25" text-anchor="middle">${S.units === "m" ? "5 m" : "16 ft"}</text></g>`;
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${rooms}${ws}${extra}${scale}</svg>`;
}
const lenTxt = (m) => (S.units === "m" ? `${fmt(m, 2)} m` : `${fmt(m * 3.28084, 1)} ft`);

/* ------------------------------------------------------------------ Shell */
const TABS = [["overview", "layers", "Overview"], ["scan", "radar", "Scan"], ["wifi", "wifi", "Wi‑Fi"], ["capture", "packet", "Capture"], ["tools", "grid", "Tools"], ["intel", "graph", "Intel"], ["findings", "warning", "Findings"]];
const openIssues = () => ISSUES.filter((i) => !S.dismissed.includes(i.id) && !S.findings.includes(i.id));
function appHtml() {
  const c = cls();
  const navItems = TABS.map(([id, icon, label]) => `<button class="nav-item ${S.tab === id ? "on" : ""}" data-act="tab" data-t="${id}" title="${label}">${ic(icon)}<span>${label}</span>${id === "findings" && S.findings.length ? `<span class="count">${S.findings.length + 3}</span>` : ""}</button>`).join("");
  const side = c.nav === "bottom" ? "" : `<nav class="side ${c.nav === "rail" ? "rail" : ""}"><div class="brand"><span class="logo">${ic("wifi")}</span><span>FluidNettest</span></div>
    <div class="proj-pick"><span>Project</span><strong style="color:var(--label);font-size:13px">${esc(BUILD.name)}</strong></div>
    <div class="side-group">${navItems}</div><div class="side-foot"><button class="nav-item" data-act="toast" data-t="Settings aren't part of this mockup">${ic("gear")}<span>Settings</span></button></div></nav>`;
  const title = TABS.find((t) => t[0] === S.tab)[2];
  const appbar = c.nav === "bottom" ? `<div class="appbar"><span class="icon-btn ghost"></span><div class="ttl">${title === "Wi‑Fi" ? "Wi‑Fi" : title}</div><button class="icon-btn" data-act="toast" data-t="Settings aren't part of this mockup" aria-label="Settings">${ic("gear")}</button></div>` : "";
  const tabbar = c.nav === "bottom" ? `<nav class="tabbar">${TABS.map(([id, icon, label]) => `<button class="tab ${S.tab === id ? "on" : ""}" data-act="tab" data-t="${id}"><span class="pill">${ic(icon)}</span><span>${label}</span></button>`).join("")}</nav>` : "";
  return `<div class="app" data-width="${c.width}" data-height="${c.height}" data-nav="${c.nav}" data-panes="${c.panes}">${side}<div class="main">${appbar}${body()}${tabbar}</div>${sheetHtml()}<div class="toasts">${S.toasts.map((t) => `<div class="toast ${t.kind}">${ic(t.kind === "error" ? "warning" : "check")}${esc(t.text)}</div>`).join("")}</div></div>`;
}
function body() {
  if (S.tab === "wifi") return wifiHtml();
  if (S.tab === "tools") return toolsHtml();
  if (S.tab === "overview") return overviewHtml();
  if (S.tab === "findings") return findingsHtml();
  return `<div class="content"><div class="page"><div class="empty"><div class="big">${ic(TABS.find((t) => t[0] === S.tab)[1])}</div><strong>${TABS.find((t) => t[0] === S.tab)[2]}</strong>This tab is covered by the app-overview mockup. This mockup is about the new Wi‑Fi tab and the AR ruler in Tools.<button class="btn primary" data-act="tab" data-t="wifi">${ic("wifi")} Go to Wi‑Fi</button></div></div></div>`;
}

/* ------------------------------------------------------------------ Wi-Fi tab */
const SEGS = [["nearby", "list", "Nearby"], ["survey", "heat", "Survey"], ["plan", "plan", "Plan"], ["report", "doc", "Report"]];
function wifiHtml() {
  const segs = `<div class="wseg"><div class="seg-tabs" role="tablist">${SEGS.map(([id, icon, l], i) => `<button class="${S.seg === id ? "on" : ""}" data-act="seg" data-s="${id}" title="${l} (${i + 1})">${ic(icon)}${l}</button>`).join("")}</div>
    ${isPhone() ? "" : `<span class="muted small hide-phone">${S.seg === "nearby" ? "Networks around you, live" : S.seg === "survey" ? "Walk the site and measure" : S.seg === "plan" ? "Design coverage before installing" : "Share what you found"}</span>`}</div>`;
  if (S.force === "loading") return segs + `<div class="content"><div class="page">${[1, 2, 3, 4, 5].map(() => `<div class="card" style="display:flex;flex-direction:column;gap:8px"><div class="skel" style="width:40%"></div><div class="skel" style="width:75%"></div></div>`).join("")}</div></div>`;
  if (S.force === "error" && (S.seg === "nearby" || S.seg === "survey")) return segs + errorHtml();
  return segs + ({ nearby: nearbyHtml, survey: surveyHtml, plan: planHtml, report: reportHtml })[S.seg]();
}
function errorHtml() {
  const p = S.platform;
  const msg = p === "android" ? ["Wi‑Fi scanning needs Location", "Android only shares nearby networks with apps that have the Location permission while the app is open. FluidNettest doesn't record where you are.", "Allow Location"]
    : p === "desktop" ? ["Wi‑Fi is turned off", "Turn Wi‑Fi on to see networks and measure. On a Mac, FluidNettest also needs Location Services to read network names.", "Turn on Wi‑Fi"]
    : p === "ios" ? ["Speed tests need your Agent or the internet", "FluidNettest couldn't reach agent.lakeview.example or a speed test server.", "Try again"]
    : ["Couldn't reach your Agent", "The browser can't scan Wi‑Fi itself, so it uses your Agent. It didn't answer.", "Try again"];
  return `<div class="content"><div class="page"><div class="empty"><div class="big" style="color:var(--red)">${ic("warning")}</div><strong>${msg[0]}</strong>${msg[1]}<div class="row-btns" style="justify-content:center"><button class="btn primary" data-act="mk" data-k="force" data-t="live">${msg[2]}</button><button class="btn" data-act="seg" data-s="plan">Plan without measuring</button></div></div></div></div>`;
}

/* ---------- Nearby */
function liveRssi(b) {
  const h = S.hist[b.id];
  return h ? h[h.length - 1] : null;
}
function tickNearby() {
  const rs = sample(S.here.x, S.here.y, APS, FLOORS.g.walls, false);
  BSS.forEach((b) => { const v = rs[b.id] + (Math.random() - .5) * 5; const h = (S.hist[b.id] ||= []); h.push(Math.round(v)); if (h.length > 40) h.shift(); });
}
for (let i = 0; i < 40; i++) tickNearby();
const sigCol = (v) => (v >= -60 ? "var(--green)" : v >= -70 ? "#b8a40b" : v >= -80 ? "var(--orange)" : "var(--red)");
function nearbyList() {
  const q = S.nq.toLowerCase();
  return BSS.filter((b) => (S.nband === "all" || b.band === S.nband) && (!S.nmine || ap(b.ap).kind === "mine") && (!q || b.ssid.toLowerCase().includes(q) || b.bssid.includes(q) || (ap(b.ap).model && model(ap(b.ap).model).name.toLowerCase().includes(q))))
    .filter((b) => liveRssi(b) > -92).sort((a, b) => liveRssi(b) - liveRssi(a));
}
function kindTag(a) { return a.kind === "mine" ? `<span class="tag mine">Yours</span>` : a.kind === "rogue" ? `<span class="tag bad">Rogue?</span>` : `<span class="tag">Neighbor</span>`; }
function nearbyHtml() {
  if (S.platform === "ios") return `<div class="content"><div class="page"><div class="card note warn">${ic("info")}<div class="small"><b>iPhone and iPad don't let apps list nearby Wi‑Fi networks or read their signal.</b> Here you get the network you're on and speed tests. To see every network, use Nearby on an Android phone, a Mac, Windows or Linux, or <button class="link" data-act="mk" data-k="platform" data-t="browser">scan from your Agent</button>.</div></div>
    <div class="card flush"><div class="kv"><span class="k">Connected to</span><span class="v">Lakeview-Staff<span class="sub">Signal isn't available on iPhone</span></span></div><div class="kv"><span class="k">Security</span><span class="v">WPA3 Personal</span></div><div class="kv"><span class="k">Router</span><span class="v mono">192.168.20.1</span></div></div>${speedCard()}</div></div>`;
  if (S.force === "empty") return `<div class="content"><div class="page"><div class="empty"><div class="big">${ic("wifi")}</div><strong>No networks found</strong>Nothing is broadcasting nearby, or Wi‑Fi scanning is paused. FluidNettest scans again every few seconds.</div></div></div>`;
  const list = nearbyList();
  const agentNote = S.platform === "browser" ? `<div class="hint" style="position:static;max-width:none;box-shadow:none;background:var(--accent-soft)">${ic("server")}<span>Scanning from your Agent <b>agent.lakeview.example</b> (its Wi‑Fi adapter, in the server room). Signal is what the Agent hears, not where you are.</span></div>` : "";
  const andNote = S.platform === "android" ? `<span class="muted small hide-phone" title="Android limits apps to 4 full scans every 2 minutes; the network you're on updates every second">Full scan every 30 s · Android limit</span>` : "";
  const tools = `<div class="wtool"><div class="searchbox" style="min-height:34px;flex:0 1 220px"><svg class="i" viewBox="0 0 24 24"><path d="${ICONS.search}"/></svg><input id="nq" placeholder="Name, BSSID or model" value="${esc(S.nq)}" aria-label="Search networks"></div>
    ${["all", "2.4", "5", "6"].map((b) => `<button class="chip ${S.nband === b ? "on" : ""}" data-act="nband" data-b="${b}">${b === "all" ? "All bands" : b + " GHz"}</button>`).join("")}
    <button class="chip ${S.nmine ? "on" : ""}" data-act="nmine">${S.nmine ? ic("check") : ""}Yours only</button><span class="sep"></span>
    <div class="tabs-mini" style="flex:none">${[["list", "List"], ["channels", "Channels"], ["time", "Over time"]].map(([id, l]) => `<button class="${S.nview === id ? "on" : ""}" data-act="nview" data-v="${id}">${l}</button>`).join("")}</div>
    <button class="btn sm" data-act="toast" data-t="Saved nearby-networks.csv with every reading since you opened Nearby">${ic("download")}<span class="hide-phone">CSV</span></button>${andNote}</div>`;
  const rows = list.map((b) => { const a = ap(b.ap), v = liveRssi(b), h = S.hist[b.id]; const pts = h.map((y, i) => `${i * 100 / 39},${30 - (y + 95) / 65 * 30}`).join(" ");
    return `<button class="netrow ${S.nsel === b.id && panes() >= 2 ? "on" : ""}" data-act="nsel" data-b="${b.id}"><span class="sbar"><span style="width:${clamp((v + 95) / 60 * 100, 4, 100)}%;background:${sigCol(v)}"></span></span>
      <span class="txt"><strong>${esc(b.ssid)} ${kindTag(a)}${b.sec.startsWith("Open") ? `<span class="tag bad">Open</span>` : ""}</strong><span class="sub">${a.model ? esc(model(a.model).name) : "Unknown vendor · randomized MAC"} · ${b.band} GHz ch ${b.ch}${b.width > 20 ? ` (${b.width} MHz)` : ""} · ${b.std}</span></span>
      ${isPhone() ? "" : `<svg class="spark" viewBox="0 0 100 30" preserveAspectRatio="none"><polyline points="${pts}" stroke="${sigCol(v)}"/></svg>`}<span class="dbm">${v} dBm</span></button>`; }).join("");
  let main;
  if (S.nview === "channels") main = `<div class="page">${chanSvg("2.4")}${chanSvg("5")}${chanAdvice()}</div>`;
  else if (S.nview === "time") main = `<div class="page">${timeSvg()}<p class="muted small" style="margin:0">Last 80 seconds at your spot. Walk around to watch it change; tap a line's network in the list to follow just that one.</p></div>`;
  else main = `<div class="page" style="gap:10px">${agentNote}<div class="card flush">${rows}</div>${isPhone() ? speedCard() : ""}</div>`;
  const detail = panes() >= 2 ? `<aside class="inspector">${bssDetail(BSS.find((b) => b.id === S.nsel))}</aside>` : "";
  return tools + `<div class="split"><div class="mainpane"><div class="content">${main}</div></div>${detail}</div>`;
}
function bssDetail(b) {
  if (!b) return `<div class="empty">Pick a network</div>`;
  const a = ap(b.ap), m = a.model ? model(a.model) : null, v = liveRssi(b);
  const how = a.kind === "rogue" ? "Couldn't recognize it: no vendor data and a randomized MAC address" : a.id === "pr1" ? "Wi‑Fi Direct name and the vendor's MAC prefix" : "Model name in the beacon (WPS information), confirmed by the vendor's MAC prefix";
  const siblings = BSS.filter((o) => o.ap === b.ap && o.id !== b.id);
  return `<div class="ent-head" style="display:flex;gap:12px;align-items:center"><span class="apicon" style="${a.kind === "rogue" ? "background:color-mix(in srgb,var(--red) 15%,transparent);color:var(--red)" : ""}">${ic("ap")}</span><div class="grow"><h2 style="margin:0;font-size:18px">${esc(b.ssid)}</h2><div class="muted small">${esc(a.label)} · ${b.band} GHz</div></div></div>
    <div class="chips">${kindTag(a)}${b.sec.startsWith("Open") ? `<span class="tag bad">No password</span>` : b.sec.includes("TKIP") ? `<span class="tag warn">TKIP allowed</span>` : `<span class="tag ok">${b.sec.includes("WPA3") ? "WPA3" : "WPA2"}</span>`}${a.wps ? `<span class="tag warn">WPS on</span>` : ""}</div>
    <div class="card" style="padding:10px 12px"><div class="inline" style="justify-content:space-between"><strong style="font-size:22px;color:${sigCol(v)}">${v} dBm</strong><span class="muted small">${v >= -67 ? "Good here" : v >= -75 ? "Usable" : "Weak here"}</span></div>
      <svg class="spark" viewBox="0 0 100 30" preserveAspectRatio="none" style="width:100%;height:46px"><polyline fill="none" stroke-width="1.6" vector-effect="non-scaling-stroke" stroke="${sigCol(v)}" points="${S.hist[b.id].map((y, i) => `${i * 100 / 39},${30 - (y + 95) / 65 * 30}`).join(" ")}"/></svg></div>
    <div class="card flush"><div class="kv"><span class="k">Recognized</span><span class="v">${m ? esc(m.name) : "Unknown"}<span class="sub">${how}</span></span></div>
      <div class="kv"><span class="k">BSSID</span><span class="v mono" style="font-size:13px">${b.bssid}<span class="sub">${m ? esc(m.vendor) : "Locally administered (randomized)"}</span></span></div>
      <div class="kv"><span class="k">Channel</span><span class="v">${b.ch} · ${b.width} MHz · ${b.band} GHz</span></div>
      <div class="kv"><span class="k">Standard</span><span class="v">${b.std}${m ? `<span class="sub">${m.streams} streams · up to ${m.std === "Wi‑Fi 7" ? "5,765" : m.std.includes("6") ? "2,402" : m.std === "Wi‑Fi 5" ? "867" : "150"} Mbps</span>` : ""}</span></div>
      <div class="kv"><span class="k">Security</span><span class="v">${esc(b.sec)}</span></div>
      <div class="kv"><span class="k">Same radio</span><span class="v">${siblings.map((o) => `${esc(o.ssid)} (${o.band} GHz)`).join(", ") || "None"}</span></div></div>
    <div class="row-btns">${a.kind !== "mine" ? `<button class="btn sm" data-act="toast" data-t="Marked as yours: it now counts in coverage and issues">${ic("check")} Mark as yours</button>` : ""}
      ${a.kind === "rogue" ? `<button class="btn sm" data-act="issueFinding" data-i="rogue">${ic("warning")} Create finding</button><button class="btn sm" data-act="toast" data-t="Locate: the signal reading gets a big gauge and beeps faster as you get closer">${ic("radar")} Locate it</button>` : ""}
      ${m ? `<button class="btn sm" data-act="planModel" data-m="${m.id}">${ic("plan")} Use this model in Plan</button>` : ""}
      <button class="btn sm" data-act="toast" data-t="Saved ${b.ssid}-${b.band}GHz.csv">${ic("download")} CSV</button></div>`;
}
function speedCard() {
  const s = S.speed;
  return `<div class="card" style="display:flex;flex-direction:column;gap:10px"><div class="inline" style="justify-content:space-between"><div><strong>Test this spot</strong><div class="muted small">Download, upload and latency to your Agent (iperf3), or the internet</div></div><button class="btn sm primary" data-act="speed" ${s && s.p < 1 ? "disabled" : ""}>${s && s.p < 1 ? `<span class="spinner"></span> Testing` : ic("speed") + " Test"}</button></div>
    ${s ? `<div class="metric-grid" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="metric"><strong>${s.p >= .4 ? "412" : "…"}</strong><span>Download Mbps</span></div><div class="metric"><strong>${s.p >= .8 ? "318" : "…"}</strong><span>Upload Mbps</span></div><div class="metric"><strong>${s.p >= .2 ? "4.1" : "…"}</strong><span>Latency ms</span></div></div>` : ""}</div>`;
}
function chanSvg(band) {
  const is24 = band === "2.4";
  const chans = is24 ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] : [36, 44, 52, 60, 100, 108, 116, 124, 132, 140, 149, 157, 165];
  const X = (ch) => is24 ? 30 + (ch - 1) / 12 * 540 : 30 + (ch - 36) / 129 * 540;
  const Y = (db) => 160 - (db + 95) / 65 * 140;
  const list = BSS.filter((b) => b.band === band && !b.ssid.endsWith("Guest"));
  const curves = list.map((b) => { const v = liveRssi(b); const half = is24 ? 2 * 540 / 12 : (b.width / 5 / 2) * 540 / 129; const cx = X(b.ch), col = ap(b.ap).kind === "mine" ? "#007aff" : ap(b.ap).kind === "rogue" ? "#ff3b30" : "#8e8e93";
    return `<path d="M${cx - half},160 C${cx - half * .6},${Y(v)} ${cx + half * .6},${Y(v)} ${cx + half},160" stroke="${col}" fill="${col}"/><text class="lbl" x="${cx}" y="${Y(v) + 8}" text-anchor="middle" fill="${col}">${esc(b.ssid.length > 14 ? b.ssid.slice(0, 13) + "…" : b.ssid)}</text>`; }).join("");
  return `<div><div class="sec-head"><h3 style="margin:0 0 6px">${band} GHz channels</h3></div><svg class="chan" viewBox="0 0 600 190" preserveAspectRatio="xMidYMid meet"><line class="ax" x1="30" y1="160" x2="570" y2="160"/>${[-90, -70, -50].map((d) => `<line class="ax" x1="30" x2="570" y1="${Y(d)}" y2="${Y(d)}" stroke-dasharray="3 3"/><text x="2" y="${Y(d) + 3}">${d}</text>`).join("")}${chans.map((c) => `<text x="${X(c)}" y="178" text-anchor="middle">${c}</text>`).join("")}${curves}</svg></div>`;
}
function chanAdvice() {
  return `<div class="card note info">${ic("sparkle")}<div class="small"><b>Channel advice.</b> On 2.4 GHz, Front desk and Office share channel 6 with the bakery next door: move <b>Office to 11</b>. On 5 GHz, Hallway and the upstairs tenant overlap on 149: move <b>Hallway to 52</b> (DFS, clear here). <button class="link" data-act="issue" data-i="cochan">See the issue</button></div></div>`;
}
function timeSvg() {
  const list = BSS.filter((b) => !b.ssid.endsWith("Guest") && b.band === (S.nband === "2.4" ? "2.4" : "5") && liveRssi(b) > -90);
  const lines = list.map((b) => { const col = ap(b.ap).kind === "mine" ? ["#007aff", "#34c759", "#af52de"][["ap1", "ap2", "ap3"].indexOf(b.ap)] : "#8e8e93";
    return `<polyline fill="none" stroke="${col}" stroke-width="2" points="${S.hist[b.id].map((y, i) => `${30 + i * 540 / 39},${10 + (-30 - y) / 65 * 150}`).join(" ")}"/><text x="574" y="${10 + (-30 - liveRssi(b)) / 65 * 150 + 3}" fill="${col}" font-size="10">${esc(ap(b.ap).label)}</text>`; }).join("");
  return `<h3 style="margin:0">Signal over time · ${S.nband === "2.4" ? "2.4" : "5"} GHz</h3><svg class="chan" viewBox="0 0 660 180" style="height:220px">${[-40, -60, -80].map((d) => `<line class="ax" x1="30" x2="570" y1="${10 + (-30 - d) / 65 * 150}" y2="${10 + (-30 - d) / 65 * 150}" stroke-dasharray="3 3"/><text x="2" y="${13 + (-30 - d) / 65 * 150}">${d}</text>`).join("")}${lines}</svg>`;
}

/* ---------- Survey */
function surveyHtml() {
  if (S.floor === null) return surveyHome();
  const c = cls(), P = panes();
  const snap = S.snaps[S.snap];
  const pts = S.compare ? S.snaps.after.pts : snap.pts;
  const v = viz(S.viz);
  const issues = openIssues().filter((i) => i.x != null && i.id === S.issueSel);
  const apsShown = S.showAps ? apsFor(S.compare ? "after" : S.snap).filter((a) => a.kind !== "neighbor") : null;
  const iosLimited = S.platform === "ios" && !IOS_OK.includes(S.viz);
  const tools = `<div class="wtool">${P < 3 ? `<button class="btn sm plain" data-act="floor" data-f="">${ic("chevronLeft")}${isPhone() ? "" : "Surveys"}</button>` : ""}
    <strong class="hide-phone" style="font-size:13px;white-space:nowrap">${FLOORS.g.name}</strong>
    <div class="tabs-mini" style="flex:none">${[["before", "12 Dec"], ["after", "Today"]].map(([id, l]) => `<button class="${!S.compare && S.snap === id ? "on" : ""}" data-act="snap" data-s="${id}">${l}</button>`).join("")}<button class="${S.compare ? "on" : ""}" data-act="compare" title="Difference between the two walks">${ic("compare")}</button></div>
    <button class="chip on" data-act="sheet" data-s="viz">${esc(v.name)} ▾</button>
    <select class="chip" data-act="net" aria-label="Network">${["Lakeview-Staff", "Lakeview-Guest", "*"].map((n) => `<option value="${n}" ${S.net === n ? "selected" : ""}>${n === "*" ? "All networks" : n}</option>`).join("")}</select>
    <select class="chip" data-act="band" aria-label="Band">${["all", "2.4", "5"].map((b) => `<option value="${b}" ${S.band === b ? "selected" : ""}>${b === "all" ? "Both bands" : b + " GHz"}</option>`).join("")}</select>
    <span class="sep"></span>
    <button class="tool-btn ${S.mode === "tap" ? "on" : ""}" data-act="mode" data-m="tap" title="Tap where you stand to measure">${ic("tap")}</button>
    <button class="tool-btn ${S.mode === "walk" ? "on" : ""}" data-act="mode" data-m="walk" title="Walk: tap each turn, it measures along the way">${ic("walk")}</button>
    <button class="tool-btn" data-act="undo" title="Undo last point (Z)">${ic("undo")}</button>
    <button class="tool-btn ${S.showAps ? "on" : ""}" data-act="showAps" title="Show access points and issues">${ic("eye")}</button>
    ${P < 2 ? `<button class="btn sm" data-act="sheet" data-s="details">${ic("info")} ${openIssues().length ? `Issues ${openIssues().length}` : "Details"}</button>` : ""}</div>`;
  let hint = "";
  if (S.platform === "browser") hint = `<div class="hint">${ic("info")}<span>Measuring needs the app on a phone or laptop. In the browser you can view, compare, plan and make reports.</span></div>`;
  else if (iosLimited) hint = `<div class="hint">${ic("info")}<span>iPhone can't read Wi‑Fi signal, so new points only add speed, latency and loss. This map shows points measured with an Android phone.</span></div>`;
  else if (!pts.length) hint = `<div class="hint">${ic("tap")}<span><b>Tap where you're standing</b> and hold still for 3 seconds. Then move a few steps and tap again. ${S.mode === "walk" ? "" : "Or switch to walk mode and just tap each turn."}</span></div>`;
  else if (S.walk) hint = `<div class="hint">${ic("walk")}<span>Walking: tap each turn as you reach it, at a steady pace. ${S.walk.length} turn${S.walk.length === 1 ? "" : "s"} so far.</span></div>`;
  else if (S.snap === "after" && !S.compare && !pts.some((p) => p.y < 7 && p.x > 21)) hint = `<div class="hint">${ic("sparkle")}<span><b>Exam 2 and the Office</b> have no points yet, so they're faded. Tap there to fill them in.</span></div>`;
  const meas = S.measuring ? `<div class="measuring"><div class="inline"><span class="spinner"></span><strong>${esc(S.measuring.stage)}</strong><span class="muted small" style="margin-left:auto">Hold still</span></div><div class="progress"><span style="width:${S.measuring.p * 100}%"></span></div>${S.platform === "android" ? `<span class="muted small">Android allows a full scan every 30 seconds; in between FluidNettest measures the network you're on.</span>` : ""}</div>` : "";
  const fab = isPhone() ? `<div class="fab">${S.walk ? `<button class="btn lg primary" data-act="endWalk">${ic("check")} Finish walk</button>` : `<button class="btn" data-act="sheet" data-s="details">${ic("info")} Details</button><button class="btn primary" data-act="seg" data-s="report">${ic("share")} Report</button>`}</div>` : S.walk ? `<div class="fab"><button class="btn lg primary" data-act="endWalk">${ic("check")} Finish walk</button></div>` : "";
  const svg = planSvg({ floor: "g", pts, showPts: S.showPts, sel: S.selPt, path: false, aps: apsShown, issues, walkLine: S.walk, me: S.measuring ? S.measuring : null });
  const legend = legendBar(v, S.compare, heatImage("survey").pct, false);
  const map = `<div class="mapbox"><div class="planwrap ${S.zoom > 1 ? "zoomed" : ""}" style="--z:${S.zoom}"><div class="plan cross" id="plan" data-kind="survey"><canvas data-heat="survey"></canvas>${svg}</div></div>${zoomBtns()}${hint}${meas}${fab}</div>`;
  const left = P >= 3 ? `<div class="listpane">${floorList()}</div>` : "";
  const right = P >= 2 ? `<aside class="inspector">${surveyInspector()}</aside>` : "";
  return tools + `<div class="split">${left}<div class="mainpane">${map}${legend}</div>${right}</div>`;
}
const zoomBtns = () => `<div class="pzoom"><button data-act="zoom" data-z="1" aria-label="Zoom in">${ic("plus")}</button><button data-act="zoom" data-z="-1" aria-label="Zoom out" ${S.zoom <= 1 ? "disabled" : ""}>${ic("minus")}</button></div>`;
function legendBar(v, compare, pct, plan) {
  if (compare) return `<div class="legend-bar"><span>Worse</span><span class="ramp" style="background:linear-gradient(90deg,${DIV.map((c) => `rgb(${c})`).join(",")})"></span><span>Better</span><span class="muted">Today against 12 Dec · the Office access point fixed the east side</span></div>`;
  if (v.cat) return `<div class="legend-bar">${v.cat.filter((x) => !["2.4 + 5 + 6 GHz", "5 + 6 GHz"].includes(x)).map((x) => `<span class="cat"><i style="background:${CAT_COL[x]}"></i>${x}</span>`).join("")}</div>`;
  const thrKey = plan ? "target" : "thr";
  const thrVal = plan ? S.target : S.thr[v.id];
  return `<div class="legend-bar"><span>${fmtV(v, v.lower ? v.hi : v.lo)}</span><span class="ramp" style="background:${rampCss(v)}"></span><span>${fmtV(v, v.lower ? v.lo : v.hi)}</span>
    ${v.neutral ? "" : `<span class="tl-row"><span class="hide-phone">${plan ? "Target" : "Good from"}</span><input type="range" id="${thrKey}" min="${v.lo}" max="${v.hi}" step="${(v.hi - v.lo) / 60}" value="${thrVal}" aria-label="Threshold"><strong>${fmtV(v, thrVal)}</strong></span>
    <strong style="color:var(--label)">${pct}%</strong><span>${plan ? "of the floor" : "of surveyed area"}</span>
    <label class="inline" style="gap:4px"><input type="checkbox" data-act="onlyBad" ${S.onlyBad ? "checked" : ""}>Only problems</label>`}</div>`;
}
function floorList() {
  return `<div class="sec-head"><h3 style="margin:0">${esc(BUILD.name)}</h3></div><div class="card flush site">
    <button class="floor-row ${S.floor === "g" ? "on" : ""}" data-act="floor" data-f="g"><span class="thumb"><canvas data-heat="thumb-signal" data-outline="1"></canvas></span><span class="txt"><strong>Ground floor</strong><span class="sub">2 walks · ${S.snaps.after.pts.length} points today</span></span></button>
    <button class="floor-row" data-act="planFloor" data-f="f1"><span class="thumb" style="display:grid;place-items:center;color:var(--secondary)">${ic("plan")}</span><span class="txt"><strong>First floor</strong><span class="sub">Plan only · not surveyed</span></span></button></div>
    <button class="btn" data-act="newSurvey">${ic("plus")} New survey</button>`;
}
function surveyHome() {
  if (S.force === "empty") return `<div class="content"><div class="page">${ctaCard()}<div class="card note info">${ic("info")}<div class="small">No floor plan? Use a grid, or snap a photo of the fire escape plan by the door. You can add the real plan later and your points move with it.</div></div></div></div>`;
  return `<div class="content"><div class="page">${ctaCard(true)}
    <div class="sec-head"><h2>${esc(BUILD.name)}</h2><button class="btn sm plain" data-act="toast" data-t="Import a survey file (.fntsurvey) or a CSV of measurements">${ic("upload")} Import</button></div>
    <div class="card flush site"><button class="floor-row" data-act="floor" data-f="g"><span class="thumb"><canvas data-heat="thumb-signal" data-outline="1"></canvas></span><span class="txt"><strong>Ground floor</strong><span class="sub">Walked 12 Dec and today · ${S.snaps.after.pts.length} points · ${openIssues().length} issues</span></span>${ic("chevronRight")}</button>
    <button class="floor-row" data-act="planFloor" data-f="f1"><span class="thumb" style="display:grid;place-items:center;color:var(--secondary)">${ic("plan")}</span><span class="txt"><strong>First floor (fit-out)</strong><span class="sub">Plan only · 0 access points placed</span></span>${ic("chevronRight")}</button></div>
    <p class="muted small" style="margin:0">Surveys sync to your other devices: walk with your phone, then open the same survey on your laptop to plan and write the report.</p></div></div>`;
}
const ctaCard = (compact) => `<div class="bigcta"><h2>${compact ? "Make a Wi‑Fi heatmap" : "Make your first Wi‑Fi heatmap"}</h2><div class="steps3"><span><b>1 · Floor plan</b>Snap a photo, pick a file, trace it with the camera or use a grid</span><span><b>2 · Walk</b>Tap where you stand, or tap each turn and keep walking</span><span><b>3 · Share</b>See problems on the map and send a report</span></div><button class="btn primary lg" data-act="newSurvey">${ic("plus")} New survey</button></div>`;
function surveyInspector() {
  const tabs = `<div class="tabs-mini">${[["spot", "Spot"], ["issues", `Issues ${openIssues().length}`], ["aps", "Access points"]].map(([id, l]) => `<button class="${S.pane === id ? "on" : ""}" data-act="pane" data-p="${id}">${l}</button>`).join("")}</div>`;
  return tabs + (S.pane === "issues" ? issuesList() : S.pane === "aps" ? apsList() : spotPane());
}
function spotPane() {
  const pts = S.snaps[S.compare ? "after" : S.snap].pts;
  const p = pts.find((q) => q.n === S.selPt);
  if (!p) {
    const v = viz(S.viz);
    return `<div class="card" style="display:flex;flex-direction:column;gap:6px"><strong>${esc(v.name)}</strong><span class="muted small">${esc(v.help)}</span></div>
      <div class="card coverage"><div class="inline" style="justify-content:space-between"><strong>${heatImage("survey").pct}% good</strong><span class="muted small">${pts.length} points</span></div><div class="progress"><span style="width:${heatImage("survey").pct}%"></span></div><span class="muted small">${v.cat || v.neutral ? "" : `${fmtV(v, S.thr[v.id])} or better across the surveyed area`}</span></div>
      <p class="muted small" style="margin:0">Click a dot to see everything measured there. Click the map where you're standing to add a point.</p>`;
  }
  const m = ptMetrics(p);
  const iosPt = false;
  const cell = (id) => { const vv = viz(id); const val = m[id]; const good = vv.cat ? val !== "None" : vv.neutral ? null : meets(vv, val); return `<button class="metric ${S.viz === id ? "on" : ""} ${good === false ? "bad" : good ? "good" : ""}" data-act="setViz" data-v="${id}"><strong>${vv.cat ? esc(val) : fmtV(vv, val)}</strong><span>${vv.name}</span></button>`; };
  return `<div class="inline" style="justify-content:space-between"><strong>Point ${p.n}</strong><span class="muted small">${p.t === "after" ? "Today" : "12 Dec"} · ${p.fresh ? "just now" : "Android phone"}</span></div>
    <div class="card flush"><div class="kv"><span class="k">Connected</span><span class="v">${m.best ? `${esc(ap(m.best.ap).label)} · ${m.best.band} GHz ch ${m.best.ch}` : "Nothing in range"}</span></div></div>
    <div class="metric-grid">${VIZ.map((v) => cell(v.id)).join("")}</div>
    <div class="row-btns"><button class="btn sm" data-act="remeasure">${ic("refresh")} Measure again</button><button class="btn sm danger" data-act="delPt">${ic("trash")} Delete point</button></div>${iosPt ? "" : ""}`;
}
function issuesList() {
  const list = openIssues().sort((a, b) => SEV_ORDER[a.sev] - SEV_ORDER[b.sev]);
  if (!list.length) return `<div class="empty"><div class="big">${ic("check")}</div><strong>No open issues</strong>Everything found is a finding now or marked as not an issue.</div>`;
  return `<div class="card flush">${list.map((i) => `<div class="issue-row" style="${S.issueSel === i.id ? "background:var(--accent-soft)" : ""}"><span class="badge sev-${i.sev}">${i.sev}</span><div class="txt"><strong>${esc(i.title)}</strong><span class="sub">${esc(i.where)} · ${esc(i.what)}</span><span><b>Fix:</b> ${esc(i.fix)}</span>
    <div class="row-btns">${i.x != null ? `<button class="btn sm" data-act="issue" data-i="${i.id}">${ic("pin")} Show</button>` : ""}<button class="btn sm" data-act="issueFinding" data-i="${i.id}">${ic("warning")} Create finding</button><button class="btn sm plain" data-act="dismiss" data-i="${i.id}">Not an issue</button></div></div></div>`).join("")}</div>
    <p class="muted small" style="margin:0">FluidNettest looks for dead zones, weak roaming, low signal to noise, noise sources, channel overlap, rogue and open networks, old security and WPS.</p>`;
}
function apsList() {
  const list = apsFor(S.compare ? "after" : S.snap);
  return `<div class="card flush">${list.map((a) => `<div class="lib-row"><span class="apicon" style="${a.kind === "rogue" ? "color:var(--red)" : a.kind !== "mine" ? "color:var(--secondary);background:var(--fill)" : ""}">${ic("ap")}</span><div class="txt"><strong>${esc(a.label)} ${kindTag(a)}</strong><span class="sub">${a.model ? esc(model(a.model).name) : "Unknown vendor"} · ${Object.entries(a.ch).map(([b, c]) => `${b} GHz ch ${c}`).join(" · ")}</span><span class="sub">${a.x < 0 ? "Outside the building (estimated)" : "Position estimated from your points"}</span></div></div>`).join("")}</div>
    <button class="btn sm" data-act="sheet" data-s="lib">${ic("list")} Access point models</button>`;
}

/* ---------- Plan */
function planHtml() {
  const P = S.plan[S.pfloor], v = viz(S.pviz);
  if (S.force === "empty") return `<div class="content"><div class="page"><div class="empty"><div class="big">${ic("plan")}</div><strong>Plan Wi‑Fi before you install it</strong>Add a floor plan, draw the walls and pick where access points go. FluidNettest predicts coverage, speed and interference, and how many access points you need.<button class="btn primary" data-act="mk" data-k="force" data-t="live">${ic("plus")} New plan</button></div></div></div>`;
  const tb = (t, icon, title) => `<button class="tool-btn ${S.tool === t ? "on" : ""}" data-act="tool" data-t="${t}" title="${title}">${ic(icon)}</button>`;
  const tools = `<div class="wtool"><select class="chip" data-act="pfloor" aria-label="Floor">${Object.entries(FLOORS).map(([id, f]) => `<option value="${id}" ${S.pfloor === id ? "selected" : ""}>${f.name}</option>`).join("")}</select><span class="sep"></span>
    ${tb("select", "cursor", "Select and move (S)")}${tb("ap", "ap", "Place an access point (A)")}${tb("wall", "wall", "Draw walls (W)")}${tb("ruler", "ruler", "Measure (R)")}
    ${S.tool === "wall" ? `<select class="chip" data-act="mat" aria-label="Wall material">${Object.entries(MAT).filter(([k]) => k !== "outer").map(([k, m]) => `<option value="${k}" ${S.mat === k ? "selected" : ""}>${m.name} · ${m.loss[1]} dB</option>`).join("")}</select>` : ""}
    ${S.tool === "ap" ? `<button class="chip" data-act="sheet" data-s="lib">${esc(model(S.libSel).name)} ▾</button>` : ""}
    <span class="sep"></span><select class="chip" data-act="pviz" aria-label="Show">${PLAN_VIZ.map((id) => `<option value="${id}" ${S.pviz === id ? "selected" : ""}>${viz(id).name}</option>`).join("")}</select>
    <select class="chip" data-act="pband" aria-label="Band">${["5", "2.4", "6", "all"].map((b) => `<option value="${b}" ${S.pband === b ? "selected" : ""}>${b === "all" ? "All bands" : b + " GHz"}</option>`).join("")}</select>
    <button class="btn sm primary" data-act="suggest">${ic("sparkle")} Suggest access points</button>
    ${panes() < 2 ? `<button class="btn sm" data-act="sheet" data-s="planinfo">${ic("info")} Details</button>` : ""}</div>`;
  const pct = heatImage("plan").pct;
  const svg = planSvg({ floor: S.pfloor, walls: P.walls, aps: P.aps.map((a) => ({ ...a, kind: "mine" })), asel: S.psel?.t === "ap" ? S.psel.id : null, wsel: S.psel?.t === "wall" ? S.psel.i : null, ruler: S.ruler, draft: S.draft });
  const hint = !P.aps.length ? `<div class="hint">${ic("ap")}<span><b>No access points yet.</b> Pick the access point tool and click where one would go, or let FluidNettest suggest places.</span></div>`
    : S.tool === "wall" ? `<div class="hint">${ic("wall")}<span>Drag to draw a ${MAT[S.mat].name.toLowerCase()} wall. It blocks about ${MAT[S.mat].loss[1]} dB on 5 GHz.</span></div>` : S.tool === "ruler" ? `<div class="hint">${ic("ruler")}<span>Drag to measure on the plan. On a phone, the AR ruler in Tools measures the real room.</span></div>` : "";
  const map = `<div class="mapbox"><div class="planwrap ${S.zoom > 1 ? "zoomed" : ""}" style="--z:${S.zoom}"><div class="plan ${S.tool === "select" ? "" : "cross"}" id="plan" data-kind="plan"><canvas data-heat="plan"></canvas>${svg}</div></div>${zoomBtns()}${hint}</div>`;
  const legend = legendBar(v.id === "signal" ? { ...v, good: S.target } : v, false, pct, true);
  return tools + `<div class="split"><div class="mainpane">${map}${legend}</div>${panes() >= 2 ? `<aside class="inspector">${planInspector(pct)}</aside>` : ""}</div>`;
}
function planInspector(pct) {
  const P = S.plan[S.pfloor];
  let sel = "";
  if (S.psel?.t === "ap") {
    const a = P.aps.find((q) => q.id === S.psel.id);
    if (a) { const m = model(a.model);
      sel = `<div class="card flush"><div class="kv"><span class="k">Name</span><span class="v"><input class="field" style="min-height:34px" value="${esc(a.label)}" data-act="apname" aria-label="Name"></span></div>
        <div class="kv"><span class="k">Model</span><span class="v"><select class="field" style="min-height:34px" data-act="apmodel">${MODELS.filter((q) => q.mount !== "Device").map((q) => `<option value="${q.id}" ${q.id === a.model ? "selected" : ""}>${q.name}</option>`).join("")}</select><span class="sub">${m.std} · ${m.bands.join(" / ")} GHz · ${m.mount}</span></span></div>
        ${m.bands.map((b) => `<div class="kv"><span class="k">${b} GHz</span><span class="v"><select class="field" style="min-height:34px" data-act="apch" data-b="${b}">${(b === "2.4" ? [1, 6, 11] : b === "5" ? [36, 52, 100, 116, 149] : [5, 37, 69]).map((c) => `<option ${a.ch[b] === c ? "selected" : ""}>${c}</option>`).join("")}</select></span></div>`).join("")}</div>
        <button class="btn sm danger" data-act="delSel">${ic("trash")} Remove access point</button>`; }
  } else if (S.psel?.t === "wall") {
    const w = P.walls[S.psel.i];
    if (w) sel = `<div class="card flush"><div class="kv"><span class="k">Wall</span><span class="v"><select class="field" style="min-height:34px" data-act="wallmat">${Object.entries(MAT).map(([k, m]) => `<option value="${k}" ${w.m === k ? "selected" : ""}>${m.name} · ${m.loss[1]} dB</option>`).join("")}</select><span class="sub">${lenTxt(Math.hypot(w.x2 - w.x1, w.y2 - w.y1))} long</span></span></div></div><button class="btn sm danger" data-act="delSel">${ic("trash")} Delete wall</button>`;
  }
  const counts = {};
  P.aps.forEach((a) => (counts[a.model] = (counts[a.model] || 0) + 1));
  const cap = P.aps.length * 2 * 35;
  return `<div class="card coverage"><div class="inline" style="justify-content:space-between"><strong>${pct}% covered</strong><span class="muted small">${S.target} dBm · ${S.pband === "all" ? "any band" : S.pband + " GHz"}</span></div><div class="progress"><span style="width:${pct}%"></span></div><span class="muted small">${pct >= 95 ? "Meets the target. Good for calls and video everywhere." : "Below 95%. Try Suggest access points."}</span></div>
    <div class="card" style="display:flex;flex-direction:column;gap:6px"><div class="inline" style="justify-content:space-between"><strong>People on this floor</strong><input class="field" type="number" min="1" max="500" value="${S.people}" data-act="people" style="width:80px;min-height:32px" aria-label="People"></div><span class="muted small">About ${S.people * 2} devices. ${P.aps.length} access points handle about ${cap} busy devices: ${cap >= S.people * 2 ? "enough" : `<b style="color:var(--red-text)">add ${Math.ceil((S.people * 2 - cap) / 70)} more</b>`}.</span></div>
    ${sel || `<p class="muted small" style="margin:0">Select an access point or wall to change it. Walls show their material by color and thickness.</p>`}
    <h3 style="margin:4px 0 0">Parts list</h3><div class="card flush">${Object.entries(counts).map(([id, n]) => `<div class="lib-row"><span class="apicon">${ic("ap")}</span><div class="txt"><strong>${n} × ${esc(model(id).name)}</strong><span class="sub">${model(id).poe} · ${model(id).mount}</span></div></div>`).join("") || `<div class="lib-row muted small">Nothing placed yet</div>`}</div>
    <div class="row-btns"><button class="btn sm" data-act="sheet" data-s="lib">${ic("list")} Access point models</button>${S.pfloor === "g" ? `<button class="btn sm" data-act="vsSurvey">${ic("compare")} Check against the survey</button>` : ""}</div>`;
}
function suggestAps() {
  const P = S.plan[S.pfloor];
  const band = S.pband === "all" ? "5" : S.pband;
  const G = [];
  for (let y = .5; y < H; y += .9) for (let x = .5; x < W; x += .9) G.push([x, y]);
  const best = G.map(([x, y]) => Math.max(-120, ...P.aps.map((a) => rssiFrom(a, band, x, y, P.walls))));
  const m = model(S.libSel);
  let added = 0;
  const cover = () => best.filter((v) => v >= S.target).length / best.length;
  while (cover() < .95 && added < 4) {
    let pick = null, gain = -1;
    for (let cy = 1.5; cy < H; cy += 2) for (let cx = 1.5; cx < W; cx += 2) {
      const cand = { x: cx, y: cy, model: m.id };
      let g = 0;
      G.forEach(([x, y], k) => { if (best[k] < S.target && rssiFrom(cand, band, x, y, P.walls) >= S.target) g++; });
      if (g > gain) { gain = g; pick = cand; }
    }
    if (!pick || gain <= 0) break;
    added++;
    const n = P.aps.length;
    const a = { id: "new" + Date.now() + added, label: `New ${n + 1}`, x: pick.x, y: pick.y, model: m.id, ch: {}, width: {} };
    m.bands.forEach((b) => { a.ch[b] = (b === "2.4" ? [1, 6, 11] : b === "5" ? [36, 52, 100, 149, 116] : [5, 37, 69])[n % (b === "2.4" ? 3 : b === "5" ? 5 : 3)]; a.width[b] = b === "2.4" ? 20 : 80; });
    P.aps.push(a);
    G.forEach(([x, y], k) => (best[k] = Math.max(best[k], rssiFrom(a, band, x, y, P.walls))));
  }
  S.planVer++;
  toast(added ? `Added ${added} access point${added > 1 ? "s" : ""} (${m.name}) with channels that don't overlap` : "Coverage already meets the target");
}

/* ---------- Report */
function reportHtml() {
  const R = S.report;
  const vizChips = VIZ.map((v) => `<button class="chip ${R.vizs.includes(v.id) ? "on" : ""}" data-act="repViz" data-v="${v.id}">${R.vizs.includes(v.id) ? ic("check") : ""}${v.name}</button>`).join("");
  const sw = (k, l, sub) => `<div class="opt"><div class="txt"><strong>${l}</strong>${sub ? `<span class="sub">${sub}</span>` : ""}</div><input type="checkbox" class="switch" data-act="rep" data-k="${k}" ${R[k] ? "checked" : ""}></div>`;
  const state = S.reportState === "making" ? `<button class="btn primary lg" disabled><span class="spinner"></span> Making the report</button>`
    : S.reportState === "ready" ? `<div class="card note info">${ic("check")}<div class="grow"><strong>Lakeview Wi‑Fi survey.${R.fmt === "markdown" ? "md" : R.fmt}</strong><div class="muted small">${7 + R.vizs.length} pages · ${R.project ? "also added to the project report" : "stand-alone"}</div><div class="row-btns" style="margin-top:8px">${isPhone() ? `<button class="btn sm primary" data-act="toast" data-t="Opens the share sheet: Mail, Messages, Drive…">${ic("share")} Share</button>` : `<button class="btn sm primary" data-act="toast" data-t="Saved to Downloads">${ic("download")} Save</button>`}<button class="btn sm" data-act="toast" data-t="Opens the report">${ic("eye")} Open</button></div></div></div>`
    : `<button class="btn primary lg" data-act="makeReport">${ic("doc")} Make report</button>`;
  const opts = `<div class="card flush"><div class="kv"><span class="k">Title</span><span class="v"><input class="field" style="min-height:36px" value="Lakeview Family Clinic · Wi‑Fi survey"></span></div><div class="kv"><span class="k">Floors</span><span class="v">Ground floor (survey, 12 Dec and today)<span class="sub">First floor (plan)</span></span></div></div>
    <h3>Heatmaps</h3><div class="chips">${vizChips}</div>
    <h3>Sections</h3><div class="card flush">${sw("bands", "Coverage by band", "2.4 and 5 GHz side by side")}${sw("issues", "Issues and how to fix them", `${openIssues().length} open, ${S.findings.length} findings`)}${sw("aps", "Access points", "Recognized models, channels, security")}${sw("plan", "Plan and parts list", "Predicted coverage with the suggested access points")}${sw("raw", "Every measurement", "Table of points, as an appendix")}${sw("project", "Add to the project report", "Shows up in Findings → Report too")}</div>
    <h3>Format</h3><div class="seg-tabs">${[["pdf", "PDF"], ["html", "HTML"], ["markdown", "Markdown"], ["csv", "CSV data"]].map(([id, l]) => `<button class="${R.fmt === id ? "on" : ""}" data-act="repFmt" data-f="${id}">${l}</button>`).join("")}</div>${state}
    <button class="btn" data-act="toast" data-t="Saved lakeview-ground-floor.fntsurvey: open it on another device or send it to a colleague">${ic("folder")} Share the survey file instead</button>`;
  const page = (title, inner) => `<div class="pthumb"><b>${title}</b>${inner}</div>`;
  const ln = `<div class="ln"></div><div class="ln s"></div><div class="ln"></div>`;
  const pages = [page("Lakeview Family Clinic", `<span>Wi‑Fi survey · 21 Dec 2026</span><canvas data-heat="thumb-signal" data-outline="1"></canvas>${ln}`),
    page("Summary", `<span>${heatImage("survey").pct}% of the floor meets −67 dBm · ${openIssues().length + S.findings.length} issues</span>${ln}${ln}`),
    ...R.vizs.map((id) => page(viz(id).name, `<canvas data-heat="thumb-${id}" data-outline="1"></canvas>${ln}`)),
    R.issues ? page("Issues and fixes", ln + ln + ln) : "", R.aps ? page("Access points", ln + ln) : "", R.plan ? page("Plan", `<canvas data-heat="thumb-plan" data-outline="1"></canvas>${ln}`) : ""].join("");
  const preview = `<h3>Preview</h3><div class="page-thumbs">${pages}</div>`;
  if (panes() >= 2) return `<div class="content"><div class="page" style="max-width:1200px;display:grid;grid-template-columns:minmax(300px,420px) 1fr;gap:20px;align-items:start"><div style="display:flex;flex-direction:column;gap:12px">${opts}</div><div style="display:flex;flex-direction:column;gap:12px">${preview}</div></div></div>`;
  return `<div class="content"><div class="page">${opts}${preview}</div></div>`;
}

/* ---------- Tools tab: AR ruler as its own tool */
function toolsHtml() {
  const row = (icon, t, s, act, isNew) => `<button class="list-row" data-act="${act}" ${act === "toast" ? `data-t="Not part of this mockup"` : ""}><span class="ticon ${isNew ? "" : "planned"}">${ic(icon)}</span><span class="txt"><strong>${t} ${isNew ? `<span class="soon" style="color:var(--green-text);background:color-mix(in srgb,var(--green) 16%,transparent)">New</span>` : ""}</strong><span class="sub">${s}</span></span>${ic("chevronRight")}</button>`;
  return `<div class="content"><div class="page"><div class="head"><div class="titles"><h1>Tools</h1><p class="lead">Quick checks that don't need a scan.</p></div></div>
    <div class="card flush">${row("ruler", "AR ruler", "Measure distances, heights, paths and rooms with the camera", "openAr", true)}${row("speed", "Wi‑Fi speed test", "Download, upload, latency and jitter where you stand", "speedTool", true)}${row("chart", "Channel advisor", "Which channels are crowded and what to change", "chanTool", true)}
    ${row("pulse", "Ping", "TCP ping with min, average and max", "toast")}${row("globe", "DNS lookup", "Any record, any resolver", "toast")}${row("lock", "TLS check", "Certificates, protocols and ciphers", "toast")}</div>
    <div class="sec-head"><h2>Measurements</h2><div class="tabs-mini" style="width:110px">${["m", "ft"].map((u) => `<button class="${S.units === u ? "on" : ""}" data-act="units" data-u="${u}">${u}</button>`).join("")}</div></div>
    <div class="card flush measure-list">${S.measures.map((m) => `<div class="list-row"><span class="ticon">${ic(m.kind === "Area" ? "area" : m.kind === "Height" ? "height" : m.kind === "Path" ? "path" : "ruler")}</span><span class="txt"><strong>${esc(m.label)}</strong><span class="sub">${m.kind} · ${m.when} · saved with a photo</span></span><strong class="mono">${m.kind === "Area" ? (S.units === "m" ? `${fmt(m.v, 1)} m²` : `${fmt(m.v * 10.764, 0)} ft²`) : lenTxt(m.v)}</strong></div>`).join("") || `<div class="empty">No measurements yet</div>`}</div>
    <p class="muted small" style="margin:0">Measurements are saved in the project. Use one as a floor plan's scale, attach it to a finding as evidence, or copy it.</p></div></div>`;
}

/* ---------- Overview and Findings (just enough to show the links) */
function overviewHtml() {
  return `<div class="content"><div class="page"><div class="head"><div class="titles"><h1>${esc(BUILD.name)}</h1><p class="lead">Wi‑Fi assessment · 3 days in</p></div></div>
    <div class="card" style="display:flex;flex-direction:column;gap:10px"><div class="sec-head"><h2>${ic("wifi")} Wi‑Fi</h2><button class="btn sm plain" data-act="tab" data-t="wifi">Open</button></div>
    <div style="display:grid;grid-template-columns:${isPhone() ? "1fr" : "220px 1fr"};gap:12px;align-items:center"><canvas data-heat="thumb-signal" data-outline="1" style="width:100%;aspect-ratio:30/18;border-radius:8px;background:var(--fill)"></canvas>
    <div class="metric-grid"><div class="metric"><strong>${heatImage("survey").pct}%</strong><span>Ground floor at −67 dBm</span></div><div class="metric"><strong>3</strong><span>Your access points</span></div><div class="metric ${openIssues().some((i) => i.sev === "high") ? "bad" : ""}"><strong>${openIssues().length}</strong><span>Open Wi‑Fi issues</span></div><div class="metric"><strong>1</strong><span>Rogue network</span></div></div></div></div>
    <p class="muted small">Other Overview cards are in the app-overview mockup.</p></div></div>`;
}
function findingsHtml() {
  const base = [["high", "Router admin page served over plain HTTP", "192.168.20.1"], ["medium", "Printer allows anonymous SNMP", "192.168.20.31"], ["low", "Self-signed certificate on the NAS", "192.168.20.12"]];
  const wf = S.findings.map((id) => ISSUES.find((i) => i.id === id));
  const all = [...wf.map((i) => [i.sev, i.title, `Wi‑Fi survey · ${i.where}`, true]), ...base];
  return `<div class="content"><div class="page"><div class="head"><div class="titles"><h1>Findings</h1><p class="lead">${all.length} findings</p></div></div>
    <div class="card flush">${all.map(([s, t, w, wifi]) => `<div class="list-row"><span class="badge sev-${s}">${s}</span><span class="txt"><strong>${esc(t)}</strong><span class="sub">${esc(w)}${wifi ? " · evidence: heatmap and measurements" : ""}</span></span>${wifi ? `<canvas data-heat="thumb-signal" data-outline="1" style="width:72px;height:44px;border-radius:6px"></canvas>` : ""}</div>`).join("")}</div>
    ${wf.length ? "" : `<p class="muted small">Create a finding from a Wi‑Fi issue (Survey → Issues) and it shows up here with the heatmap as evidence.</p>`}</div></div>`;
}

/* ------------------------------------------------------------------ Sheets */
function sheetHtml() {
  if (!S.sheet) return "";
  const s = S.sheet;
  let b = "", wideSheet = false;
  if (s === "viz") {
    const list = S.seg === "plan" ? VIZ.filter((v) => PLAN_VIZ.includes(v.id)) : VIZ;
    const groups = [...new Set(list.map((v) => v.g))];
    b = `<h2>Show on the map</h2><div class="vizlist">${groups.map((g) => `<div class="grp">${g}</div>${list.filter((v) => v.g === g).map((v) => { const off = S.platform === "ios" && !IOS_OK.includes(v.id) && S.snaps.after.pts.every((p) => p.fresh); return `<button class="vizopt ${S.viz === v.id ? "on" : ""}" data-act="setViz" data-v="${v.id}" ${off ? "disabled" : ""}><span class="sw" style="background:${v.cat ? `linear-gradient(90deg,${v.cat.slice(0, 4).map((c) => CAT_COL[c]).join(",")})` : rampCss(v)}"></span><span class="txt"><strong>${v.name}</strong><span>${esc(v.help)}</span></span>${S.viz === v.id ? ic("check") : ""}</button>`; }).join("")}`).join("")}</div>
      <div class="opt"><div class="txt"><strong>Colorblind-safe colors</strong><span class="sub">Blue to yellow instead of red to green</span></div><input type="checkbox" class="switch" data-act="cb" ${S.cb ? "checked" : ""}></div>`;
    wideSheet = true;
  } else if (s === "details") b = `<h2>${FLOORS.g.name}</h2>${surveyInspector()}`;
  else if (s === "planinfo") b = `<h2>Plan</h2>${planInspector(heatImage("plan").pct)}`;
  else if (s === "finding") {
    const i = ISSUES.find((q) => q.id === S.sheetIssue);
    b = `<h2>New finding</h2><div class="card flush"><div class="kv"><span class="k">Title</span><span class="v">${esc(i.title)}</span></div><div class="kv"><span class="k">Severity</span><span class="v"><span class="badge sev-${i.sev}" style="align-self:flex-start">${i.sev}</span></span></div><div class="kv"><span class="k">Where</span><span class="v">${esc(i.where)} · ${FLOORS.g.name}</span></div><div class="kv"><span class="k">Evidence</span><span class="v">Heatmap (${i.viz ? viz(i.viz).name : "Signal strength"}) with the spot marked, the measurements there, and the network's details</span></div><div class="kv"><span class="k">Fix</span><span class="v">${esc(i.fix)}</span></div></div>
      ${i.x != null ? `<canvas data-heat="thumb-${i.viz || "signal"}" data-outline="1" style="width:100%;aspect-ratio:30/18;border-radius:10px;background:var(--fill)"></canvas>` : ""}
      <div class="actions"><button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="saveFinding" data-i="${i.id}">Create finding</button></div>`;
  } else if (s === "lib") {
    const seen = new Set(APS.map((a) => a.model));
    b = `<h2>Access point models</h2><p>Recognized from beacons and MAC prefixes, and used to plan. ${S.seg === "plan" ? "Pick one to place." : ""}</p><div class="searchbox"><svg class="i" viewBox="0 0 24 24"><path d="${ICONS.search}"/></svg><input placeholder="Search 1,400 models" aria-label="Search models"></div>
      <div class="card flush">${MODELS.filter((m) => m.mount !== "Device").map((m) => `<div class="lib-row"><span class="apicon">${ic("ap")}</span><div class="txt"><strong>${esc(m.name)} ${seen.has(m.id) ? `<span class="tag mine">On this site</span>` : ""}</strong><span class="sub">${m.std} · ${m.bands.join(" / ")} GHz · ${m.streams} · up to ${Math.max(...Object.values(m.tx))} dBm · ${m.mount}</span></div><button class="btn sm ${S.libSel === m.id ? "primary" : ""}" data-act="libPick" data-m="${m.id}">${S.libSel === m.id ? "Selected" : "Use"}</button></div>`).join("")}</div>
      <div class="actions"><button class="btn" data-act="toast" data-t="Add your own: name, bands, power per band and antenna gain, or import the vendor's antenna file">${ic("plus")} Add a model</button><button class="btn primary" data-act="close">Done</button></div>`;
    wideSheet = true;
  } else if (s === "new") b = wizardHtml();
  else if (s === "ar") { b = arHtml(); wideSheet = true; }
  else if (s === "issue") { b = `<h2>Issue</h2>${issuesList()}`; }
  else if (s === "bss") { b = bssDetail(BSS.find((q) => q.id === S.nsel)); }
  return `<div class="scrim" data-act="scrim"><div class="sheet ${wideSheet ? "wide" : ""}" role="dialog"><div class="grab"></div>${b}${["viz", "details", "planinfo", "issue", "bss"].includes(s) ? `<div class="actions"><button class="btn primary" data-act="close">Done</button></div>` : ""}</div></div>`;
}
function wizardHtml() {
  const z = S.wiz;
  const steps = `<div class="wiz-steps">${[1, 2, 3].map((n) => `<span class="${n <= z.step ? "on" : ""}"></span>`).join("")}</div>`;
  const choice = (k, v, icon, t, sub, dis) => `<button class="choice ${z[k] === v ? "on" : ""}" data-act="wiz" data-k="${k}" data-v="${v}" ${dis ? "disabled" : ""}><span class="ticon">${ic(icon)}</span><span class="txt"><strong>${t}</strong><span>${sub}</span></span></button>`;
  const noAr = S.platform === "desktop" || S.platform === "browser";
  if (z.step === 1) return `${steps}<h2>Floor plan</h2><p>Any picture of the layout works. You can swap in a better one later.</p>
    ${choice("src", "photo", "camera", "Take a photo", "Of a printed plan or the fire escape plan by the door", noAr)}
    ${choice("src", "file", "image", "Choose a file", "Image or PDF, or a plan from another survey tool")}
    ${choice("src", "trace", "ruler", "Trace it with the camera", S.platform === "ios" ? "Walk around: iPhone with LiDAR draws the walls for you" : "Tap each corner of the room with the AR ruler", noAr)}
    ${choice("src", "grid", "grid", "No plan: use a grid", "Measure on a blank grid; add the plan later")}
    <div class="actions"><button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="wizNext">Next</button></div>`;
  if (z.step === 2) return `${steps}<h2>Set the scale</h2><p>Tell FluidNettest how long one thing on the plan is, so distances and the AR ruler line up.</p>
    <div class="plan" style="width:100%;position:relative">${planSvg({ floor: "g", ruler: { x1: 3, y1: 7, x2: 3, y2: 10 } })}</div>
    <div class="inline"><span class="lbl" style="flex:none">Hallway width</span><input class="field" style="min-height:40px" value="${z.scale ? lenTxt(z.scale) : ""}" placeholder="e.g. 3 m" aria-label="Length of the line"></div>
    <div class="row-btns">${noAr ? "" : `<button class="btn" data-act="openAr" data-ret="wiz">${ic("ruler")} Measure it with the AR ruler</button>`}<button class="btn" data-act="wiz" data-k="scale" data-v="0.9">Use a door (0.9 m)</button></div>
    <div class="actions"><button class="btn" data-act="wizBack">Back</button><button class="btn primary" data-act="wizNext">${z.scale ? "Next" : "Skip"}</button></div>`;
  return `${steps}<h2>What to measure</h2>
    <div class="card flush"><div class="kv"><span class="k">Name</span><span class="v"><input class="field" style="min-height:36px" value="Ground floor"></span></div><div class="kv"><span class="k">Network</span><span class="v">Lakeview-Staff<span class="sub">The one you're on. Every network nearby is recorded too.</span></span></div></div>
    <div class="card flush"><div class="opt"><div class="txt"><strong>Signal and networks</strong><span class="sub">${S.platform === "ios" ? "Not available on iPhone and iPad" : "Passive: every network, band and channel"}</span></div><input type="checkbox" class="switch" ${S.platform === "ios" ? "disabled" : "checked"}></div>
    <div class="opt"><div class="txt"><strong>Speed at each point</strong><span class="sub">Active: download, upload, latency, jitter and loss to your Agent (iperf3) or the internet. Adds 5 s a point.</span></div><input type="checkbox" class="switch" data-act="wiz" data-k="active" ${z.active ? "checked" : ""}></div></div>
    <div class="actions"><button class="btn" data-act="wizBack">Back</button><button class="btn primary" data-act="wizDone">${ic("walk")} Start walking</button></div>`;
}

/* ---------- AR ruler */
const AR_MODES = [["distance", "Distance", "ruler"], ["height", "Height", "height"], ["path", "Path", "path"], ["area", "Room", "area"]];
function arWorld(u, v) { v = Math.max(v, .5); const z = 1.4 * .9 / (v - .46); return { x: (u - .5) * 1.6 * z / .9, z }; }
function arResult() {
  const a = S.ar, pts = [...a.pts];
  if (a.mode === "height") { if (pts.length < 1) return null; const p0 = pts[0], p1 = pts[1] || a.cur; if (!p1) return null; const w = arWorld(p0.u, p0.v); return { v: Math.max(0, (p0.v - p1.v) * w.z * 1.15), kind: "Height" }; }
  const all = a.done ? pts : a.cur ? [...pts, a.cur] : pts;
  if (all.length < 2) return null;
  const W3 = all.map((p) => arWorld(p.u, p.v));
  let len = 0; for (let i = 1; i < W3.length; i++) len += Math.hypot(W3[i].x - W3[i - 1].x, W3[i].z - W3[i - 1].z);
  if (a.mode === "area") { if (W3.length < 3) return { v: len, kind: "Path" }; let ar = 0; W3.forEach((p, i) => { const q = W3[(i + 1) % W3.length]; ar += p.x * q.z - q.x * p.z; }); return { v: Math.abs(ar) / 2, kind: "Area", per: len + Math.hypot(W3[0].x - W3.at(-1).x, W3[0].z - W3.at(-1).z) }; }
  return { v: len, kind: a.mode === "path" ? "Path" : "Distance" };
}
function arHtml() {
  const a = S.ar;
  if (S.platform === "desktop" || S.platform === "browser") return `<h2>AR ruler</h2><div class="empty"><div class="big">${ic("camera")}</div><strong>The AR ruler needs a phone or tablet camera</strong>It uses ARCore on Android and ARKit on iPhone and iPad (most accurate with LiDAR). Measurements you take there sync to this project.</div>
    <div class="actions"><button class="btn" data-act="planRuler">${ic("ruler")} Measure on a floor plan</button><button class="btn primary" data-act="toast" data-t="Sent: open FluidNettest on your phone, it opens the AR ruler in this project">${ic("share")} Open on my phone</button></div>`;
  const r = arResult();
  const dims = { w: 600, h: 420 };
  const P = (p) => [p.u * dims.w, p.v * dims.h];
  const all = a.cur && !a.done && !(a.mode === "distance" && a.pts.length >= 2) && !(a.mode === "height" && a.pts.length >= 2) ? [...a.pts, a.cur] : a.pts;
  let svg = "";
  if (all.length > 1) svg += `<polyline class="ar-line" fill="none" points="${all.map((p) => P(p).join(",")).join(" ")}${a.mode === "area" && a.done ? " " + P(all[0]).join(",") : ""}"/>`;
  if (a.mode === "area" && all.length > 2) svg += `<polygon fill="rgba(10,132,255,.25)" points="${all.map((p) => P(p).join(",")).join(" ")}"/>`;
  svg += a.pts.map((p) => `<circle class="ar-dot" cx="${P(p)[0]}" cy="${P(p)[1]}" r="8"/>`).join("");
  if (r && all.length > 1) { const m = all[Math.floor((all.length - 1) / 2)], n = all[Math.ceil((all.length - 1) / 2) === Math.floor((all.length - 1) / 2) ? all.length - 1 : Math.ceil((all.length - 1) / 2)]; svg += `<text class="ar-lbl" x="${(P(m)[0] + P(n)[0]) / 2}" y="${(P(m)[1] + P(n)[1]) / 2 - 14}">${r.kind === "Area" ? (S.units === "m" ? fmt(r.v, 2) + " m²" : fmt(r.v * 10.764, 1) + " ft²") : lenTxt(r.v)}</text>`; }
  const msg = !a.ready ? "Move your phone slowly to find the floor" : a.pts.length === 0 ? "Point at the start and tap +" : a.done || (a.mode === "distance" && a.pts.length >= 2) || (a.mode === "height" && a.pts.length >= 2) ? "Saved below, or measure again" : a.mode === "height" ? "Tilt up to the top and tap +" : a.mode === "distance" ? "Move to the end and tap +" : "Tap + at each corner, ✓ to finish";
  const finished = a.done || (a.mode === "distance" && a.pts.length >= 2) || (a.mode === "height" && a.pts.length >= 2);
  return `<div class="inline" style="justify-content:space-between"><h2>AR ruler</h2><div class="tabs-mini" style="width:100px">${["m", "ft"].map((u) => `<button class="${S.units === u ? "on" : ""}" data-act="units" data-u="${u}">${u}</button>`).join("")}</div></div>
    <div class="tabs-mini">${AR_MODES.map(([id, l]) => `<button class="${a.mode === id ? "on" : ""}" data-act="arMode" data-m="${id}">${l}</button>`).join("")}</div>
    <div class="ar" id="ar"><div class="door"></div><div class="plug"></div>${a.ready ? "" : `<div class="scanning"><span class="spinner" style="border-color:rgba(255,255,255,.3);border-top-color:#fff;width:28px;height:28px"></span></div>`}
      <svg viewBox="0 0 600 420" preserveAspectRatio="none">${svg}</svg>${a.ready && !finished ? `<div class="reticle" style="left:${(a.cur?.u ?? .5) * 100}%;top:${(a.cur?.v ?? .66) * 100}%"></div>` : ""}
      <div class="ar-msg">${msg}</div>
      <div class="ar-ctl"><button class="ar-sm" data-act="arUndo" aria-label="Undo">${ic("undo")}</button><button class="shutter" data-act="arAdd" aria-label="Add point" ${a.ready ? "" : "disabled"}>${ic(finished ? "refresh" : "plus")}</button><button class="ar-sm" data-act="arDone" aria-label="Finish">${ic("check")}</button></div></div>
    <div class="card" style="display:flex;align-items:center;gap:12px;padding:10px 14px"><div class="grow"><strong style="font-size:20px">${r ? (r.kind === "Area" ? (S.units === "m" ? fmt(r.v, 2) + " m²" : fmt(r.v * 10.764, 1) + " ft²") : lenTxt(r.v)) : "—"}</strong><div class="muted small">${r?.kind === "Area" ? `Perimeter ${lenTxt(r.per)} · ` : ""}${S.platform === "ios" ? "LiDAR: about ±1 cm" : "About ±1 cm per meter. Move slowly for the best result."}</div></div></div>
    <div class="actions"><button class="btn" data-act="close">Close</button>${a.ret === "wiz" ? `<button class="btn primary" data-act="arUse" ${r ? "" : "disabled"}>Use as the plan's scale</button>` : `<button class="btn" data-act="arPlan" ${r ? "" : "disabled"}>${ic("wall")} Add to a plan as a wall</button><button class="btn primary" data-act="arSave" ${r ? "" : "disabled"}>${ic("check")} Save</button>`}</div>`;
}

/* ------------------------------------------------------------------ Mockup chrome */
const root = document.getElementById("mockup");
function barHtml() {
  const seg = (name, cur, opts) => `<div class="seg" role="group" aria-label="${name}">${opts.map(([v, l]) => `<button class="${cur === v ? "on" : ""}" data-act="mk" data-k="${name}" data-t="${v}">${l}</button>`).join("")}</div>`;
  if (!wide() && !S.mkOpen) return `<div class="mk-bar"><strong>FluidNettest · Wi‑Fi</strong><span class="mk-tag">Mockup · draft 1</span><button class="btn sm" style="margin-left:auto" data-act="mkToggle">Mockup controls</button></div>`;
  return `<div class="mk-bar"><strong>FluidNettest · Wi‑Fi</strong><span class="mk-tag">Mockup · draft 1</span>${wide() ? "" : `<button class="btn sm" style="margin-left:auto" data-act="mkToggle">Done</button>`}
  ${wide() ? `<span class="mk-group">Screen size ${seg("size", S.size, SIZES.map(([id, l]) => [id, l]))}</span>` : ""}
  <span class="mk-group">Platform ${seg("platform", S.platform, [["android", "Android"], ["ios", "iPhone"], ["desktop", "Desktop"], ["browser", "Browser"]])}</span>
  <span class="mk-group">State ${seg("force", S.force, [["live", "Live"], ["loading", "Loading"], ["empty", "Empty"], ["error", "Error"]])}</span>
  <span class="mk-group">Theme ${seg("theme", S.theme, [["light", "Light"], ["dark", "Dark"]])}</span>
  <button class="btn sm" data-act="mk" data-k="reset">Reset</button></div>`;
}
function helpHtml() {
  return `<div class="mk-help"><h3>What to try</h3><ol>
    <li><b>Survey</b> → Ground floor. Click the faded <b>Exam 2</b> and <b>Office</b> to measure there; the heatmap fills in. Try walk mode (${ic("walk")}): click a few turns.</li>
    <li>Change what the map shows (<b>Signal strength ▾</b>): 14 views from signal and noise to download and jitter. Drag the <b>Good from</b> slider, tick <b>Only problems</b>.</li>
    <li>Pick <b>12 Dec</b>, then ${ic("compare")} <b>compare</b>: the new Office access point fixed the east side.</li>
    <li><b>Issues</b>: a rogue copy of the staff network, a dead zone behind lead walls, channel overlap. <b>Create finding</b>.</li>
    <li><b>Nearby</b>: live networks with recognized router models, <b>Channels</b> and <b>Over time</b>.</li>
    <li><b>Plan</b>: drag access points, draw walls, then <b>Suggest access points</b>. Try the First floor.</li>
    <li><b>Report</b>: one tap to PDF. <b>Tools → AR ruler</b> works on its own too.</li>
    <li>Switch <b>Screen size</b> to <b>Narrow and tall</b> for the phone flow, and <b>Platform</b> to iPhone or Browser for their limits.</li></ol>
    <p class="small muted">Keys: <span class="kbd">1</span>–<span class="kbd">4</span> Nearby, Survey, Plan, Report · <span class="kbd">V</span> next view · <span class="kbd">Z</span> undo · in Plan <span class="kbd">S</span> <span class="kbd">A</span> <span class="kbd">W</span> <span class="kbd">R</span> tools, <span class="kbd">Delete</span> removes · <span class="kbd">Esc</span> close. The clinic, networks, router models and readings are made up.</p></div>`;
}
function frameScale() {
  const availW = Math.max(320, window.innerWidth - 48 - (window.innerWidth > 1500 ? 340 : 0));
  const availH = Math.max(420, window.innerHeight - 170);
  return Math.min(1, availW / S.fw, availH / S.fh);
}
function render() {
  const ae = document.activeElement;
  const focus = ae && ae.id ? { id: ae.id, s: ae.selectionStart, e: ae.selectionEnd } : null;
  const sc0 = document.querySelector(".main .content")?.scrollTop || 0;
  const scSheet = document.querySelector(".sheet")?.scrollTop || 0;
  document.documentElement.dataset.theme = S.theme;
  document.body.classList.toggle("narrow", !wide());
  let frame;
  if (!wide()) frame = `<div class="full"><div class="screen">${appHtml()}</div></div>`;
  else {
    const c = cls(), sc = frameScale(), z = SIZES.find(([id]) => id === S.size);
    const inner = c.nav === "bottom" ? `<div class="full"><div class="screen">${appHtml()}</div></div>` : `<div class="window">${appHtml()}</div>`;
    frame = `<div class="mk-framebox"><div class="mk-frame-wrap" style="width:${Math.round(S.fw * sc)}px;height:${Math.round(S.fh * sc)}px"><div class="mk-frame" style="width:${S.fw}px;height:${S.fh}px;transform:scale(${sc})">${inner}</div><span class="mk-handle" title="Drag to resize the window" aria-hidden="true"></span></div>
    <div class="mk-size"><strong>${S.fw} × ${S.fh}</strong> · ${z ? z[1] : "Custom"} · ${{ compact: "narrow", medium: "medium", expanded: "wide", large: "very wide" }[c.width]} width, ${c.height.replace("-", " ")} height · ${{ bottom: "bottom navigation", rail: "side rail", sidebar: "sidebar" }[c.nav]} · ${c.panes} pane${c.panes > 1 ? "s" : ""}${sc < 1 ? ` · shown at ${Math.round(sc * 100)}%` : ""}</div></div>`;
  }
  root.innerHTML = barHtml() + (wide() ? `<div class="mk-stage">${frame}${helpHtml()}</div>` : frame);
  const ct = document.querySelector(".main .content"); if (ct) ct.scrollTop = sc0;
  const sh = document.querySelector(".sheet"); if (sh) sh.scrollTop = scSheet;
  if (focus) { const el = document.getElementById(focus.id); if (el) { el.focus(); try { el.setSelectionRange(focus.s, focus.e); } catch (e) { /* not a text field */ } } }
  drawCanvases();
}

/* ------------------------------------------------------------------ Actions */
function planPoint(ev) {
  const el = document.getElementById("plan");
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: clamp((ev.clientX - r.left) / r.width * W, 0, W), y: clamp((ev.clientY - r.top) / r.height * H, 0, H) };
}
function measureAt(x, y) {
  if (S.platform === "browser") { toast("Measuring needs the app on a phone or laptop", "error"); return; }
  if (S.measuring) return;
  if (S.compare || S.snap !== "after") { S.compare = false; S.snap = "after"; }
  const stages = S.platform === "ios" ? ["Download test", "Upload test", "Latency and loss"] : ["Scanning 2.4 GHz", "Scanning 5 GHz", "Scanning 6 GHz", "Download test", "Upload test", "Latency and loss"];
  S.measuring = { x, y, p: 0, stage: stages[0] };
  let i = 0;
  const step = () => {
    i++;
    if (i >= stages.length) { addPoint(x, y); S.measuring = null; render(); return; }
    S.measuring.p = i / stages.length; S.measuring.stage = stages[i]; render(); setTimeout(step, 320);
  };
  render(); setTimeout(step, 320);
}
function addPoint(x, y) {
  const pts = S.snaps.after.pts;
  pts.forEach((p) => delete p.fresh);
  const n = Math.max(0, ...S.snaps.after.pts.map((p) => p.n), ...S.snaps.before.pts.map((p) => p.n)) + 1;
  pts.push({ x, y, n, t: "after", fresh: true });
  S.selPt = n;
}
function act(d, el, ev) {
  switch (d.act) {
    case "mk":
      if (d.k === "reset") { const keep = { theme: S.theme, size: S.size, fw: S.fw, fh: S.fh }; Object.assign(S, { tab: "wifi", seg: "survey", floor: null, snap: "after", compare: false, viz: "signal", selPt: null, sheet: null, findings: [], dismissed: [], snaps: SNAPS0(), force: "live", platform: "android", reportState: null, psel: null, tool: "select", issueSel: null, walk: null, newSurvey: false }, keep); initPlan(); S.planVer++; heatCache.clear(); }
      else if (d.k === "size") { S.size = d.t; const z = SIZES.find(([id]) => id === d.t); [S.fw, S.fh] = [z[2], z[3]]; }
      else S[d.k] = d.t;
      if (d.k === "platform" && d.t === "ios" && !IOS_OK.includes(S.viz)) { /* keep showing the Android points */ }
      break;
    case "mkToggle": S.mkOpen = !S.mkOpen; break;
    case "tab": S.tab = d.t; S.sheet = null; break;
    case "seg": S.seg = d.s; S.tab = "wifi"; S.sheet = null; break;
    case "floor": S.floor = d.f || null; S.selPt = null; break;
    case "planFloor": S.seg = "plan"; S.pfloor = d.f; S.psel = null; break;
    case "snap": S.snap = d.s; S.compare = false; S.selPt = null; break;
    case "compare": S.compare = !S.compare; break;
    case "net": S.net = el.value; break;
    case "band": S.band = el.value; break;
    case "mode": S.mode = d.m; if (d.m === "tap") S.walk = null; break;
    case "endWalk": S.walk = null; S.mode = "tap"; toast("Walk saved"); return;
    case "undo": { const pts = S.snaps.after.pts; const last = pts.filter((p) => p.fresh || p.n > ALL_PTS.length).pop() || pts[pts.length - 1]; if (last) { pts.splice(pts.indexOf(last), 1); toast(`Removed point ${last.n}`); } return; }
    case "showAps": S.showAps = !S.showAps; break;
    case "pane": S.pane = d.p; break;
    case "setViz": if (S.seg === "plan") S.pviz = d.v; else S.viz = d.v; if (S.sheet === "viz") S.sheet = null; break;
    case "cb": S.cb = el.checked; break;
    case "onlyBad": S.onlyBad = el.checked; break;
    case "sheet": S.sheet = d.s; break;
    case "close": S.sheet = null; if (S.ar?.ret === "wiz") { S.sheet = "new"; S.ar = null; } break;
    case "scrim": if (ev && ev.target === el) { S.sheet = null; break; } return;
    case "toast": toast(d.t); return;
    case "issue": { const i = ISSUES.find((q) => q.id === d.i); S.tab = "wifi"; S.seg = "survey"; S.floor = "g"; S.issueSel = S.issueSel === d.i && !isPhone() ? null : d.i; S.pane = "issues"; S.showAps = true; if (i.viz) S.viz = i.viz; if (i.id === "rogue") { S.net = "*"; S.band = "2.4"; } else if (i.id === "cochan" || i.id === "noise") S.band = "2.4"; else { S.band = "all"; S.net = "Lakeview-Staff"; } S.compare = false; S.snap = "after"; S.sheet = null; break; }
    case "issueFinding": S.sheetIssue = d.i; S.sheet = "finding"; break;
    case "saveFinding": S.findings.push(d.i); S.sheet = null; S.issueSel = null; toast("Finding created with the heatmap as evidence · see Findings"); return;
    case "dismiss": S.dismissed.push(d.i); S.issueSel = null; toast("Marked as not an issue · undo in the log"); return;
    case "delPt": { const pts = S.snaps[S.snap].pts; const i = pts.findIndex((p) => p.n === S.selPt); if (i >= 0) pts.splice(i, 1); S.selPt = null; toast("Point deleted"); return; }
    case "remeasure": { const p = S.snaps[S.snap].pts.find((q) => q.n === S.selPt); if (p) { S.snaps.after.pts = S.snaps.after.pts.filter((q) => q !== p); S.sheet = null; measureAt(p.x, p.y); } return; }
    case "newSurvey": S.wiz = { step: 1, src: S.platform === "desktop" || S.platform === "browser" ? "file" : "photo", scale: null, active: true }; S.sheet = "new"; break;
    case "wiz": S.wiz[d.k] = d.k === "scale" ? Number(d.v) : d.k === "active" ? el.checked : d.v; if (d.k === "active") return; break;
    case "wizNext": S.wiz.step++; break;
    case "wizBack": S.wiz.step--; break;
    case "wizDone": S.sheet = null; S.force = "live"; S.tab = "wifi"; S.seg = "survey"; S.floor = "g"; S.snaps.after.pts = []; S.snap = "after"; S.compare = false; S.selPt = null; S.newSurvey = true; toast("Survey started. Tap where you're standing."); return;
    case "speed": S.speed = { p: 0 }; { const t = () => { S.speed.p += .2; render(); if (S.speed.p < 1) setTimeout(t, 350); }; setTimeout(t, 350); } break;
    case "speedTool": S.tab = "wifi"; S.seg = "nearby"; S.nview = "list"; act({ act: "speed" }); return;
    case "chanTool": S.tab = "wifi"; S.seg = "nearby"; S.nview = "channels"; break;
    case "nsel": S.nsel = d.b; if (panes() < 2) { S.sheet = "bss"; } break;
    case "nband": S.nband = d.b; break;
    case "nmine": S.nmine = !S.nmine; break;
    case "nview": S.nview = d.v; break;
    case "planModel": S.libSel = d.m; S.seg = "plan"; S.tool = "ap"; S.sheet = null; toast(`${model(d.m).name} selected: click the plan to place it`); return;
    // Plan
    case "tool": S.tool = d.t; S.ruler = null; break;
    case "mat": S.mat = el.value; break;
    case "pfloor": S.pfloor = el.value; S.psel = null; break;
    case "pviz": S.pviz = el.value; break;
    case "pband": S.pband = el.value; break;
    case "suggest": suggestAps(); return;
    case "libPick": S.libSel = d.m; if (S.seg === "plan") { S.tool = "ap"; S.sheet = null; } break;
    case "delSel": deleteSel(); return;
    case "apmodel": { const a = S.plan[S.pfloor].aps.find((q) => q.id === S.psel.id); a.model = el.value; const m = model(a.model); m.bands.forEach((b) => { if (!a.ch[b]) { a.ch[b] = b === "6" ? 37 : b === "5" ? 36 : 1; a.width[b] = b === "2.4" ? 20 : 80; } }); Object.keys(a.ch).forEach((b) => { if (!m.bands.includes(b)) { delete a.ch[b]; delete a.width[b]; } }); S.planVer++; break; }
    case "apch": { const a = S.plan[S.pfloor].aps.find((q) => q.id === S.psel.id); a.ch[d.b] = Number(el.value); S.planVer++; break; }
    case "apname": { const a = S.plan[S.pfloor].aps.find((q) => q.id === S.psel.id); a.label = el.value; break; }
    case "wallmat": S.plan[S.pfloor].walls[S.psel.i].m = el.value; S.planVer++; break;
    case "people": S.people = clamp(Number(el.value) || 1, 1, 500); break;
    case "vsSurvey": S.seg = "survey"; S.floor = "g"; S.compare = false; S.snap = "after"; toast("Measured today vs the plan: within 3 dB at 36 of 41 points; the plan is a little optimistic in Records"); return;
    // Report
    case "repViz": { const L = S.report.vizs; const i = L.indexOf(d.v); if (i >= 0) L.splice(i, 1); else L.push(d.v); S.reportState = null; break; }
    case "rep": S.report[d.k] = el.checked; S.reportState = null; break;
    case "repFmt": S.report.fmt = d.f; S.reportState = null; break;
    case "makeReport": S.reportState = "making"; setTimeout(() => { S.reportState = "ready"; render(); }, 1300); break;
    // Tools and AR
    case "units": S.units = d.u; break;
    case "zoom": S.zoom = clamp(S.zoom + Number(d.z) * .75, 1, 4); break;
    case "openAr": S.ar = { mode: "distance", pts: [], cur: null, ready: false, done: false, ret: d.ret || null }; S.sheet = "ar"; setTimeout(() => { if (S.ar) { S.ar.ready = true; render(); } }, 900); break;
    case "arMode": S.ar.mode = d.m; S.ar.pts = []; S.ar.done = false; break;
    case "arAdd": { const a = S.ar; if (!a.ready) return; const fin = a.done || (a.mode === "distance" && a.pts.length >= 2) || (a.mode === "height" && a.pts.length >= 2); if (fin) { a.pts = []; a.done = false; } else a.pts.push(a.cur || { u: .5, v: .66 }); break; }
    case "arUndo": S.ar.pts.pop(); S.ar.done = false; break;
    case "arDone": if (S.ar.pts.length >= 2) S.ar.done = true; break;
    case "arSave": { const r = arResult(); S.measures.unshift({ id: Date.now(), label: `${r.kind} ${S.measures.length + 1}`, v: r.v, kind: r.kind, when: "Just now" }); S.ar.pts = []; S.ar.done = false; S.sheet = null; S.tab = "tools"; toast("Saved to Measurements, with a photo"); return; }
    case "arUse": { const r = arResult(); S.wiz.scale = r.v; S.ar = null; S.sheet = "new"; break; }
    case "arPlan": S.sheet = null; S.tab = "wifi"; S.seg = "plan"; S.tool = "wall"; toast("Draw the wall on the plan: it snaps to the length you measured"); return;
    case "planRuler": S.sheet = null; S.tab = "wifi"; S.seg = "plan"; S.tool = "ruler"; break;
    default: return;
  }
  render();
}
function deleteSel() {
  const P = S.plan[S.pfloor];
  if (!S.psel) return;
  if (S.psel.t === "ap") P.aps = P.aps.filter((a) => a.id !== S.psel.id); else if (MAT[P.walls[S.psel.i]?.m] && P.walls[S.psel.i].m !== "outer") P.walls.splice(S.psel.i, 1); else { toast("Outer walls stay; change their material instead", "error"); return; }
  S.psel = null; S.planVer++; render();
}

/* ------------------------------------------------------------------ Events */
document.addEventListener("click", (ev) => {
  const el = ev.target.closest("[data-act]");
  if (!el) return;
  if ((el.tagName === "INPUT" && el.type !== "button") || el.tagName === "SELECT") return;
  act(el.dataset, el, ev);
});
document.addEventListener("change", (ev) => { const el = ev.target; if (el.dataset?.act && (el.tagName === "SELECT" || el.tagName === "INPUT")) act(el.dataset, el, ev); });
document.addEventListener("input", (ev) => {
  const el = ev.target;
  if (el.id === "nq") { S.nq = el.value; render(); }
  if (el.id === "thr") { S.thr[S.viz] = Number(el.value); render(); }
  if (el.id === "target") { S.target = Math.round(Number(el.value)); render(); }
});
// Pointer on the plan: measure (survey), or select, drag, draw and measure (plan).
let pdrag = null;
document.addEventListener("pointerdown", (ev) => {
  if (ev.target.closest(".mk-handle")) return;
  const arEl = ev.target.closest("#ar");
  if (arEl && !ev.target.closest("button")) { const r = arEl.getBoundingClientRect(); S.ar.cur = { u: (ev.clientX - r.left) / r.width, v: (ev.clientY - r.top) / r.height }; act({ act: "arAdd" }); return; }
  const plan = ev.target.closest("#plan");
  if (!plan) return;
  const p = planPoint(ev);
  if (plan.dataset.kind === "survey") {
    const ptEl = ev.target.closest("[data-pt]");
    if (ptEl) { S.selPt = Number(ptEl.dataset.pt); if (panes() < 2) S.sheet = "details"; S.pane = "spot"; render(); return; }
    if (ev.target.closest("[data-act='issue']")) return;
    if (S.mode === "walk") {
      if (S.platform === "browser") { toast("Measuring needs the app on a phone or laptop", "error"); return; }
      S.walk ||= [];
      const last = S.walk[S.walk.length - 1];
      S.walk.push(p);
      if (last) { const d = Math.hypot(p.x - last.x, p.y - last.y), n = Math.max(1, Math.floor(d / 1.5)); for (let k = 1; k <= n; k++) addPoint(last.x + (p.x - last.x) * k / n, last.y + (p.y - last.y) * k / n); if (S.compare || S.snap !== "after") { S.compare = false; S.snap = "after"; } }
      render(); return;
    }
    measureAt(p.x, p.y); return;
  }
  // Plan editor
  const P = S.plan[S.pfloor];
  const apEl = ev.target.closest("[data-ap]"), wEl = ev.target.closest("[data-wall]");
  if (S.tool === "select") {
    if (apEl) { S.psel = { t: "ap", id: apEl.dataset.ap }; pdrag = { ap: P.aps.find((a) => a.id === apEl.dataset.ap), moved: false }; }
    else if (wEl) S.psel = { t: "wall", i: Number(wEl.dataset.wall) };
    else S.psel = null;
    if (S.psel && panes() < 2 && !pdrag) S.sheet = "planinfo";
    render(); return;
  }
  if (S.tool === "ap") {
    const n = P.aps.length, m = model(S.libSel);
    const a = { id: "u" + Date.now(), label: `AP ${n + 1}`, x: p.x, y: p.y, model: m.id, ch: {}, width: {} };
    m.bands.forEach((b) => { a.ch[b] = (b === "2.4" ? [1, 6, 11] : b === "5" ? [36, 52, 100, 149] : [5, 37, 69])[n % (b === "5" ? 4 : 3)]; a.width[b] = b === "2.4" ? 20 : 80; });
    P.aps.push(a); S.psel = { t: "ap", id: a.id }; S.planVer++; render(); return;
  }
  if (S.tool === "wall") { pdrag = { wall: true, x1: p.x, y1: p.y }; S.draft = { x1: p.x, y1: p.y, x2: p.x, y2: p.y }; render(); return; }
  if (S.tool === "ruler") { pdrag = { ruler: true }; S.ruler = { x1: p.x, y1: p.y, x2: p.x, y2: p.y }; render(); }
});
let raf = 0;
document.addEventListener("pointermove", (ev) => {
  const arEl = ev.target.closest?.("#ar");
  if (arEl && S.ar?.ready) { const r = arEl.getBoundingClientRect(); S.ar.cur = { u: (ev.clientX - r.left) / r.width, v: (ev.clientY - r.top) / r.height }; cancelAnimationFrame(raf); raf = requestAnimationFrame(render); return; }
  if (!pdrag) return;
  const p = planPoint(ev);
  if (!p) return;
  const snap = (v) => (ev.shiftKey ? v : Math.round(v * 4) / 4);
  if (pdrag.ap) { pdrag.ap.x = snap(p.x); pdrag.ap.y = snap(p.y); pdrag.moved = true; S.planVer++; }
  else if (pdrag.wall) { let x2 = snap(p.x), y2 = snap(p.y); if (Math.abs(x2 - pdrag.x1) < Math.abs(y2 - pdrag.y1) * .2) x2 = pdrag.x1; if (Math.abs(y2 - pdrag.y1) < Math.abs(x2 - pdrag.x1) * .2) y2 = pdrag.y1; S.draft = { x1: pdrag.x1, y1: pdrag.y1, x2, y2 }; }
  else if (pdrag.ruler) { S.ruler.x2 = p.x; S.ruler.y2 = p.y; }
  cancelAnimationFrame(raf); raf = requestAnimationFrame(render);
});
document.addEventListener("pointerup", () => {
  if (!pdrag) return;
  if (pdrag.ap && !pdrag.moved && panes() < 2) S.sheet = "planinfo";
  if (pdrag.wall && S.draft && Math.hypot(S.draft.x2 - S.draft.x1, S.draft.y2 - S.draft.y1) > .4) { S.plan[S.pfloor].walls.push({ ...S.draft, m: S.mat }); S.planVer++; toast(`${MAT[S.mat].name} wall, ${lenTxt(Math.hypot(S.draft.x2 - S.draft.x1, S.draft.y2 - S.draft.y1))}`); }
  S.draft = null; pdrag = null; render();
});
document.addEventListener("keydown", (ev) => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
  if (ev.key === "Escape") { if (S.sheet) act({ act: "close" }); else if (S.walk) act({ act: "endWalk" }); return; }
  if (typing || S.sheet) return;
  if (S.tab === "wifi" && /^[1-4]$/.test(ev.key)) { act({ act: "seg", s: SEGS[Number(ev.key) - 1][0] }); return; }
  if (S.tab !== "wifi") return;
  const k = ev.key.toLowerCase();
  if (S.seg === "survey" && S.floor) {
    if (k === "v") { const i = VIZ.findIndex((v) => v.id === S.viz); S.viz = VIZ[(i + 1) % VIZ.length].id; render(); }
    if (k === "z") act({ act: "undo" });
  }
  if (S.seg === "plan") {
    const t = { s: "select", a: "ap", w: "wall", r: "ruler" }[k];
    if (t) act({ act: "tool", t });
    if (k === "v") { const i = PLAN_VIZ.indexOf(S.pviz); S.pviz = PLAN_VIZ[(i + 1) % PLAN_VIZ.length]; render(); }
    if (ev.key === "Delete" || ev.key === "Backspace") deleteSel();
  }
});
// Nearby is live: new readings every 2 seconds.
setInterval(() => { tickNearby(); if (S.tab === "wifi" && S.seg === "nearby" && !S.sheet && document.activeElement?.id !== "nq") render(); }, 2000);
// The window: re-render when the layout changes; drag the frame's corner to resize it.
let lastCls = JSON.stringify(cls()), wasWide = wide();
window.addEventListener("resize", () => { const c = JSON.stringify(cls()); if (wide() !== wasWide || c !== lastCls || wide()) { wasWide = wide(); lastCls = c; render(); } });
let fdrag = null;
document.addEventListener("pointerdown", (e) => { if (e.target.closest(".mk-handle")) { e.preventDefault(); fdrag = { x: e.clientX, y: e.clientY, w: S.fw, h: S.fh, s: frameScale() }; } });
window.addEventListener("pointermove", (e) => {
  if (!fdrag) return;
  S.fw = Math.round(Math.min(3840, Math.max(320, fdrag.w + (e.clientX - fdrag.x) / fdrag.s)));
  S.fh = Math.round(Math.min(2160, Math.max(240, fdrag.h + (e.clientY - fdrag.y) / fdrag.s)));
  S.size = (SIZES.find(([, , w, h]) => w === S.fw && h === S.fh) || ["custom"])[0];
  cancelAnimationFrame(fdrag.raf); fdrag.raf = requestAnimationFrame(render);
});
window.addEventListener("pointerup", () => (fdrag = null));
render();
