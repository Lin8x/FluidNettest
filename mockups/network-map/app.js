"use strict";
// FluidNettest clickable mockup: everything the tools found on one page, and a network map made
// from it. It only simulates the app; the data is in data.js. Not app code, never shipped.

const root = document.getElementById("mockup");
const ic = (n, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n] || ICONS.info}"/></svg>`;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/* ------------------------------------------------------------------ Adaptive layout (copy of src/ui/breakpoints.json and classify()) */
const BP = { width: { medium: 600, expanded: 840, large: 1600 }, height: { short: 560, veryShort: 380 }, phoneAspect: 0.6, sidebar: 1000, sidebarWhenShort: 1200, paneMin: 680, threePaneMin: 1360, railWidth: 76, sidebarWidth: 236 };
function classify(w, h) {
  const tall = h > 0 && w / h <= BP.phoneAspect;
  const width = w < BP.width.medium || (tall && w < BP.width.expanded) ? "compact" : w < BP.width.expanded ? "medium" : w < BP.width.large ? "expanded" : "large";
  const height = h < BP.height.veryShort ? "very-short" : h < BP.height.short ? "short" : "regular";
  const nav = width === "compact" ? "bottom" : w < BP.sidebar || (height !== "regular" && w < BP.sidebarWhenShort) ? "rail" : "sidebar";
  const content = w - (nav === "bottom" ? 0 : nav === "rail" ? BP.railWidth : BP.sidebarWidth);
  return { width, height, nav, panes: content >= BP.threePaneMin ? 3 : content >= BP.paneMin ? 2 : 1 };
}
const SIZES = [["narrow-tall", "Phone", 390, 844], ["medium", "Medium", 768, 1024], ["wide", "Wide", 1280, 800], ["very-wide", "Very wide", 2560, 1080], ["short-wide", "Short and wide", 844, 390], ["very-short", "Very short", 1280, 340]];

/* ------------------------------------------------------------------ State */
const TABS = [["overview", "layers", "Overview"], ["scan", "radar", "Scan"], ["tools", "grid", "Tools"], ["intel", "graph", "Intel"], ["findings", "warning", "Findings"]];
const SUBS = [["all", "list", "Everything"], ["map", "network", "Map"], ["collect", "radar", "Collect"], ["timeline", "clock", "Timeline"], ["analysis", "bulb", "Analysis"]];
const S = {
  theme: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light", size: "wide", fw: 1280, fh: 800, force: "live", net: true,
  tab: "intel", sub: "map", sel: null, locked: true, grid: true, pop: false, rename: false, web: true, people: true, social: true, company: true, problems: true, allLinks: false, run: null, more: false, consent: [], cats: { infrastructure: true, organization: true, staffWork: true, staffPersonal: false, finance: true, vehicles: true }, log: [["Today, 21:12", "Work addresses in known breaches", "1 address in 2 breaches", true], ["Today, 21:10", "Links on birchwood-dental.example", "4 company pages linked", true], ["Today, 21:10", "Personal accounts", "Off in the rules", false], ["Today, 21:02", "Pages of www.birchwood-dental.example", "14 pages, 3 addresses, 1 file", true], ["Today, 20:39", "birchwood-ortho.example", "Outside the scope. Saved as a lead, not touched", false]],
  group: "kind", q: "", mq: "", filter: "home", by: "", sort: "kind", sheet: null, toasts: [], view: null, updating: false, updated: "20:31", mkOpen: false, lastSize: "",
};
let D = SEED();
let past = [], future = [], redoWas = [];
/** Nothing changed after all: forget the step, and keep what could be redone. */
const noChange = () => { past.pop(); future = redoWas; };
const wide = () => innerWidth >= 760;
const frame = () => (wide() ? [S.fw, S.fh] : [innerWidth, innerHeight]);
const cls = () => classify(...frame());
const phone = () => cls().nav === "bottom";
const sidePane = () => cls().panes >= 2;
const node = (id) => D.nodes.find((n) => n.id === id);
const linkOf = (id) => D.links.find((l) => l.id === id);
const isEmpty = () => S.force === "empty";
const kindName = (n) => KINDS[n.kind][0];
const title = (n) => n.full || n.name || kindName(n);
const mine = (n) => n.from[0]?.[0] === "you";
const worst = (n) => ["critical", "high", "medium", "low"].find((s) => probs(n).some((p) => p[0] === s));

/** Every change to the map or its items goes through here, so it can be undone. */
function change(fn, text) {
  past.push(JSON.stringify(D));
  if (past.length > STEPS) past.shift();
  redoWas = future; future = [];
  fn();
  if (text) toast(text, true);
}
function undo() { if (!past.length) return; future.push(JSON.stringify(D)); D = JSON.parse(past.pop()); tidySel(); render(); }
function redo() { if (!future.length) return; past.push(JSON.stringify(D)); D = JSON.parse(future.pop()); tidySel(); render(); }
const tidySel = () => { M = computeMap(S.view?.tall ?? phone()); if (S.sel && !node(S.sel) && !conn(S.sel) && !M.boxes.some((b) => b.key === S.sel)) S.sel = null; };
function toast(text, withUndo = false) {
  const t = { text, undo: withUndo };
  S.toasts = [t];
  render();
  setTimeout(() => { S.toasts = S.toasts.filter((x) => x !== t); drawToasts(); }, withUndo ? 5000 : 3000);
}

/* ------------------------------------------------------------------ Map layout */
// Everything sits on an 18 px grid, so what the app places and what you place line up.
const GRID = 18, CW = 108, CH = 90, PAD = 18, HEAD = 26;
const snap = (v, off = false) => (S.grid && !off ? Math.round(v / GRID) * GRID : Math.round(v));
const shown = (n) => !D.hidden.includes(n.id) && S[layerOf(n)] !== false;
/** The nearest thing above it that's on the map. */
function parentOf(n) {
  let p = node(n.via);
  for (let i = 0; p && !shown(p) && i < 20; i++) p = node(p.via);
  return p && shown(p) ? p : null;
}
const groupTitle = (n) => (S.group === "room" ? n.room || "No room yet" : KINDS[n.kind][4] || "Other");
const boxKey = (n, via = parentOf(n)?.id) => `g:${via || "-"}|${groupTitle(n)}`;
/** Your own arrangement, once you've moved something: items (n) and groups (b). One per shape and grouping. */
const arrKey = (tall) => `${tall ? "tall" : "wide"}-${S.group}`;
const arr = () => D.pos[arrKey(S.view?.tall ?? phone())];
const rectOf = (n, p) => (n.kind === "note" ? { x: p.x - 66, y: p.y - 22, w: 132, h: 44 } : { x: p.x - 26, y: p.y - 26, w: 52, h: 26 + (n.ip || n.sub ? 59 : 46), cx: p.x, cy: p.y });
const hits = (a, b, gap = 10) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;

/** A line from its corner points, with its two ends and the middle of its longest part. */
const out = (pts) => {
  let best = 0, m = pts[0];
  for (let i = 1; i < pts.length; i++) { const len = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (len > best) { best = len; m = [(pts[i][0] + pts[i - 1][0]) / 2, (pts[i][1] + pts[i - 1][1]) / 2]; } }
  return { pts, d: "M" + pts.map((p) => p.join(" ")).join("L"), s: pts[0], e: pts.at(-1), m };
};
/** A right-angled line from a parent to what's under it, whichever way round they were put. */
function route(P, C, outline) {
  const px = P.cx ?? P.x + P.w / 2, py = P.cy ?? P.y + P.h / 2, mid = C.cx ?? C.x + C.w / 2, cx = C.cx === undefined && Math.abs(mid - px) <= GRID ? px : mid, cy = C.cy ?? C.y + Math.min(30, C.h / 2);
  const pb = P.y + P.h, cb = C.y + C.h;
  if (outline && C.x > px + 8 && cy > pb + 4) return out([[px, pb], [px, cy], [C.x, cy]]);
  if (C.y >= pb + 8) { if (Math.abs(px - cx) < 2) return out([[px, pb], [px, C.y]]); const my = Math.max(pb + 4, Math.min(py + 78, C.y - 6)); return out([[px, pb], [px, my], [cx, my], [cx, C.y]]); }
  if (C.x > P.x + P.w + 4 || C.x + C.w < P.x - 4) {
    const right = C.x > P.x, sx = right ? P.x + P.w : P.x, ex = right ? C.x : C.x + C.w;
    if (py > C.y + 6 && py < cb - 6) return out([[sx, py], [ex, py]]);
    return out([[sx, py], [(sx + ex) / 2, py], [(sx + ex) / 2, cy], [ex, cy]]);
  }
  if (cb <= P.y - 4) { const my = (cb + P.y) / 2; return out([[px, P.y], [px, my], [cx, my], [cx, cb]]); }
  return out([[px, py], [cx, cy]]);
}

/** Does the stretch from p to q run over r? */
const over = (p, q, r, pad) => Math.max(p[0], q[0]) > r.x - pad && Math.min(p[0], q[0]) < r.x + r.w + pad && Math.max(p[1], q[1]) > r.y - pad && Math.min(p[1], q[1]) < r.y + r.h + pad;
/** How far two level or upright stretches run on top of each other. */
const along = (p, q, u, v) => { for (const k of [0, 1]) { const o = 1 - k; if (Math.abs(p[k] - q[k]) < 1 && Math.abs(u[k] - v[k]) < 1 && Math.abs(p[k] - u[k]) < 5) return Math.max(0, Math.min(Math.max(p[o], q[o]), Math.max(u[o], v[o])) - Math.max(Math.min(p[o], q[o]), Math.min(u[o], v[o]))); } return 0; };
/** The plain line if nothing is in its way, else the shortest way around: walks the gaps between items, with few corners, and not on top of other lines. */
function wire(P, C, outline, obs, others) {
  const plain = route(P, C, outline), L = plain.pts;
  const free = (p, q) => !obs.some((r) => over(p, q, r, 4)) && !over(p, q, P, -1) && !over(p, q, C, -1);
  if (L.every((q, i) => !i || ((Math.abs(q[0] - L[i - 1][0]) < 1 || Math.abs(q[1] - L[i - 1][1]) < 1) && free(L[i - 1], q) && !others.some(([u, v]) => along(L[i - 1], q, u, v) > 12)))) return plain;
  // Where a line may leave an item: below its name, above it, or level with its picture. [x, y, direction it goes in]
  const doors = (r) => { const x = r.cx ?? r.x + r.w / 2, y = r.cy ?? r.y + Math.min(30, r.h / 2); return [[x, r.y + r.h, 0, 1], [x, r.y, 0, -1], [r.x + r.w, y, 1, 0], [r.x, y, -1, 0]]; };
  const from = doors(P), to = doors(C), all = [P, C, ...obs], num = (a, b) => a - b;
  const X = [...new Set([...from, ...to].map((d) => d[0]).concat(all.flatMap((r) => [r.x - 9, r.x + r.w + 9])))].sort(num), Y = [...new Set([...from, ...to].map((d) => d[1]).concat(all.flatMap((r) => [r.y - 9, r.y + r.h + 9])))].sort(num);
  const W = X.length, best = new Map(), queue = [], DIR = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const push = (xi, yi, d, cost, prev) => { const k = (yi * W + xi) * 4 + d; if (cost >= (best.get(k)?.cost ?? Infinity)) return; best.set(k, { cost, prev }); let lo = 0, hi = queue.length; while (lo < hi) { const m = (lo + hi) >> 1; if (queue[m][0] > cost) lo = m + 1; else hi = m; } queue.splice(lo, 0, [cost, k]); };
  from.forEach(([x, y, dx, dy], i) => push(X.indexOf(x), Y.indexOf(y), DIR.findIndex((d) => d[0] === dx && d[1] === dy), i ? 30 : 0, null));
  while (queue.length) {
    const [cost, k] = queue.pop();
    if (cost > best.get(k).cost) continue;
    const d = k % 4, c = k >> 2, xi = c % W, yi = (c - xi) / W, p = [X[xi], Y[yi]];
    if (best.get(k).prev !== null && to.some((t) => t[0] === p[0] && t[1] === p[1] && t[2] === -DIR[d][0] && t[3] === -DIR[d][1])) {
      const pts = [];
      for (let q = k; q !== null; q = best.get(q).prev) { const z = q >> 2, x = z % W, n = [X[x], Y[(z - x) / W]], a = pts.at(-1), b = pts.at(-2); if (a && b && ((a[0] === b[0] && a[0] === n[0]) || (a[1] === b[1] && a[1] === n[1]))) pts.pop(); pts.push(n); }
      return out(pts.reverse());
    }
    for (let e = 0; e < 4; e++) {
      if (DIR[e][0] === -DIR[d][0] && DIR[e][1] === -DIR[d][1]) continue;
      if (best.get(k).prev === null && e !== d) continue;
      const nx = xi + DIR[e][0], ny = yi + DIR[e][1];
      if (nx < 0 || ny < 0 || nx >= W || ny >= Y.length) continue;
      const q = [X[nx], Y[ny]];
      if (!free(p, q)) continue;
      let c2 = cost + Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) + (e === d ? 0 : 40);
      for (const [u, v] of others) { const a = along(p, q, u, v); if (a) c2 += a * 4; else if (over(p, q, { x: Math.min(u[0], v[0]), y: Math.min(u[1], v[1]), w: Math.abs(u[0] - v[0]), h: Math.abs(u[1] - v[1]) }, 0)) c2 += 25; }
      push(nx, ny, e, c2, k);
    }
  }
  return plain;
}

function computeMap(tall) {
  const pos = {}, boxes = [], lines = [];
  const saved = D.pos[arrKey(tall)], own = saved?.n || {};
  const vis = D.nodes.filter(shown);
  // Taken out of its group and put somewhere by hand.
  const loose = (n) => own[n.id] && !INFRA.includes(n.kind);
  const net = vis.filter((n) => layerOf(n) === "net");
  const box = (key, label, items, x, y, cols, parent) => {
    const c = Math.min(cols, items.length), w = Math.max(c * CW, 126) + PAD * 2, h = HEAD + Math.ceil(items.length / c) * CH + 10;
    const b = { key, label, x, y, w, h, parent, ids: items.map((n) => n.id) };
    boxes.push(b);
    const inset = (w - c * CW) / 2;
    items.forEach((n, i) => (pos[n.id] = { x: x + inset + (i % c) * CW + CW / 2, y: y + HEAD + Math.floor(i / c) * CH + 28 }));
    return b;
  };
  const grouped = (items) => { const g = new Map(); for (const n of items) { const t = groupTitle(n); g.set(t, [...(g.get(t) || []), n]); } return [...g]; };
  const kids = (p) => {
    const ch = net.filter((n) => parentOf(n)?.id === p.id);
    return { infra: ch.filter((x) => INFRA.includes(x.kind)), groups: grouped(ch.filter((x) => !INFRA.includes(x.kind) && !loose(x))) };
  };
  // Wide: a tree from the internet down, each parent centered over its children.
  const GAP = 18;
  const measure = (p) => {
    const k = kids(p);
    const parts = [
      ...k.groups.map(([t, items]) => ({ w: Math.max(Math.min(2, items.length) * CW, 126) + PAD * 2, put: (x, y) => { const b = box(`g:${p.id}|${t}`, t, items, x, y - 36, 2, p.id); return b.x + b.w / 2; } })),
      ...k.infra.map((c) => { const m = measure(c); return { w: m.w, put: (x, y) => m.put(x, y) }; }),
    ];
    const total = parts.reduce((a, c) => a + c.w, 0) + GAP * Math.max(0, parts.length - 1), w = Math.max(CW + 18, total);
    return { w, put(x, y) {
      let cx = x + (w - total) / 2;
      const mids = parts.map((c) => { const m = c.put(cx, y + 144); cx += c.w + GAP; return m; });
      const mid = mids.length ? (mids[0] + mids.at(-1)) / 2 : x + w / 2;
      pos[p.id] = { x: mid, y };
      return mid;
    } };
  };
  const main = net.filter((n) => !parentOf(n) && INFRA.includes(n.kind)), free = grouped(net.filter((n) => !parentOf(n) && !INFRA.includes(n.kind) && !loose(n)));
  const web = vis.filter((n) => layerOf(n) === "web" && !loose(n)), docs = vis.filter((n) => ["doc", "photo", "message"].includes(n.kind) && !loose(n)), accounts = vis.filter((n) => n.kind === "account" && !loose(n)), emails = vis.filter((n) => n.kind === "email" && !loose(n)), company = vis.filter((n) => layerOf(n) === "company" && !loose(n)), people = vis.filter((n) => n.kind === "person" && !loose(n));
  // People are drawn as an org chart: whoever others report to sits above them.
  const orgBox = (x, y) => {
    const RH = 108, below = (p) => people.filter((n) => parentOf(n)?.id === p.id), top = people.filter((n) => !people.includes(parentOf(n)));
    const span = (p) => Math.max(1, below(p).reduce((a, n) => a + span(n), 0)), deep = (p) => 1 + Math.max(0, ...below(p).map(deep));
    const cols = top.reduce((a, n) => a + span(n), 0), w = Math.max(cols * CW, 126) + PAD * 2, h = HEAD + Math.max(...top.map(deep)) * RH - 8;
    const put = (n, left, lvl) => { pos[n.id] = { x: left + (span(n) * CW) / 2, y: y + HEAD + 28 + lvl * RH }; let l = left; for (const k of below(n)) { put(k, l, lvl + 1); l += span(k) * CW; } };
    let l = x + (w - cols * CW) / 2;
    for (const n of top) { put(n, l, 0); l += span(n) * CW; }
    const b = { key: "g:people", label: "People", x, y, w, h, parent: null, ids: people.map((n) => n.id) };
    boxes.push(b);
    return b;
  };
  if (!tall) {
    let x = 0;
    for (const r of main) { const m = measure(r); m.put(x, 0); x += m.w + 36; }
    const cx = snap(pos.inet?.x ?? pos[main[0]?.id]?.x ?? 0);
    // Beside the line to the internet: what's public on the left, people on the right.
    const wd = (cols, items) => Math.max(Math.min(cols, items.length) * CW, 126) + PAD * 2;
    let ly = -108, ry = -234, rw = 0;
    for (const [key, label, items, parent] of [["g:web", "Websites and technology", web, "inet"], ["g:company", "Company", company, null]]) if (items.length) ly += box(key, label, items, cx - 126 - wd(3, items), ly, 3, parent).h + 18;
    const rx = cx + 126;
    if (people.length) { const b = orgBox(rx, ry); ry += b.h + 18; rw = b.w; }
    if (accounts.length) { const b = box("g:social", "Social and online accounts", accounts, rx, ry, 3, null); rw = Math.max(rw, b.w); }
    const lift = (bs) => { const over = Math.max(0, ...bs.map((b) => b.y + b.h - 342)); if (over) for (const b of bs) { b.y -= over; for (const id of b.ids) pos[id].y -= over; } };
    let ey = -234; const ex = rx + rw + (rw ? 18 : 0);
    for (const [key, label, items] of [["g:email", "Email addresses", emails], ["g:docs", "Files", docs]]) if (items.length) ey += box(key, label, items, ex, ey, items.length > 3 ? 2 : 1, null).h + 18;
    // A column that grows gets taller upwards, never down into the network.
    const side = boxes.filter((b) => ["g:web", "g:company", "g:people", "g:social", "g:email", "g:docs"].includes(b.key));
    lift(side.filter((b) => b.x < cx)); lift(side.filter((b) => b.x > cx && b.x < ex)); lift(side.filter((b) => b.x >= ex));
    let fx = 0; const fy = 18 * Math.ceil(Math.max(0, ...boxes.map((b) => b.y + b.h), ...Object.values(pos).map((p) => p.y + 60)) / 18) + 36;
    for (const [t, items] of free) fx += box(`g:-|${t}`, t, items, fx, fy, 2, null).w + GAP;
  } else {
    // Narrow: the same tree as an outline, so names stay readable on a phone.
    let y = 0;
    const walk = (p, x) => {
      pos[p.id] = { x, y };
      y += 72;
      const k = kids(p), chain = p.id === "inet" || p.id === "isp";
      for (const [t, items] of k.groups) { const b = box(`g:${p.id}|${t}`, t, items, x + 36, y + 18, 2, p.id); y += b.h + 18; }
      for (const c of k.infra) { y += 36; walk(c, chain ? x : x + 72); }
    };
    for (const r of main) { walk(r, 36); y += 36; }
    for (const [t, items] of free) y += box(`g:-|${t}`, t, items, 0, y, 2, null).h + 18;
    if (web.length) y += box("g:web", "Websites and technology", web, 0, y, 3, null).h + 18;
    if (company.length) y += box("g:company", "Company", company, 0, y, 3, null).h + 18;
    if (people.length) y += orgBox(0, y).h + 18;
    for (const [key, label, items] of [["g:social", "Social and online accounts", accounts], ["g:email", "Email addresses", emails], ["g:docs", "Files", docs]]) if (items.length) y += box(key, label, items, 0, y, 3, null).h + 18;
  }
  const moveBox = (b, x, y) => { for (const id of b.ids) { pos[id].x += x - b.x; pos[id].y += y - b.y; } b.x = x; b.y = y; };
  const inBox = new Map(boxes.flatMap((b) => b.ids.map((id) => [id, b])));
  if (!saved) {
    for (const b of boxes) moveBox(b, snap(b.x), snap(b.y));
    for (const n of net) if (!inBox.has(n.id)) pos[n.id] = { x: snap(pos[n.id].x), y: snap(pos[n.id].y) };
  } else {
    // Your arrangement: things stay where they are. Anything new goes to a free spot near what it hangs off.
    const taken = [];
    for (const b of boxes) if (saved.b[b.key]) { moveBox(b, saved.b[b.key].x, saved.b[b.key].y); taken.push(b); }
    for (const n of vis) if (own[n.id]) { pos[n.id] = { ...own[n.id] }; taken.push(rectOf(n, pos[n.id])); }
    const spot = (r, at, set) => {
      const x0 = at ? at.x - r.w / 2 : r.x, y0 = at ? at.y + 100 : r.y;
      for (let ring = 0; ring < 40; ring++) for (const dx of ring ? [0, 1, -1, 2, -2, 3, -3] : [0]) { const t = { ...r, x: snap(x0 + dx * 72), y: snap(y0 + ring * GRID * 2) }; if (!taken.some((o) => hits(t, o))) { set(t.x, t.y); taken.push(t); return; } }
    };
    for (const n of net) if (!inBox.has(n.id) && !own[n.id]) { const r = rectOf(n, pos[n.id]); spot(r, pos[parentOf(n)?.id], (x, y) => (pos[n.id] = { x: snap(x + 26), y: snap(y + 26) })); }
    for (const b of boxes) if (!saved.b[b.key]) spot(b, b.parent && b.key !== "g:web" ? pos[b.parent] : null, (x, y) => moveBox(b, x, y));
  }
  vis.filter((n) => !pos[n.id]).forEach((n, i) => (pos[n.id] = { x: 36 + i * 90, y: -162 }));

  // Lines go around whatever isn't one of their own two ends.
  const solid = vis.filter((n) => n.kind !== "note").map((n) => ({ ...rectOf(n, pos[n.id]), id: n.id }));
  const draw = (line, P, C, outline, ends, own) => {
    const obs = [...boxes.filter((b) => b !== own && !ends.some((id) => inBox.get(id) === b)), ...solid.filter((r) => !ends.includes(r.id) && (!inBox.has(r.id) || inBox.get(r.id) !== own && ends.some((id) => inBox.get(id) === inBox.get(r.id))))];
    const others = lines.filter((l) => l.a !== line.a).flatMap((l) => l.pts.slice(1).map((q, i) => [l.pts[i], q]));
    lines.push({ ...line, ...wire(P, C, outline, obs, others) });
  };
  for (const b of boxes) {
    if (!b.parent || !pos[b.parent]) continue;
    const ns = b.ids.map(node), isWeb = b.key === "g:web";
    draw({ sel: isWeb ? b.key : `l:${b.key}`, how: isWeb || ns.every((n) => n.how === "sure") ? "sure" : "guess", own: !isWeb && ns.every((n) => n.own), a: b.parent, ids: b.ids }, rectOf(node(b.parent), pos[b.parent]), b, tall, [b.parent], b);
  }
  for (const n of vis.filter((x) => (layerOf(x) === "net" && !inBox.has(x.id)) || x.kind === "person")) {
    const p = parentOf(n);
    if (p && pos[p.id]) draw({ sel: `t:${n.id}`, how: n.how, own: n.own, a: p.id, ids: [n.id] }, rectOf(p, pos[p.id]), rectOf(n, pos[n.id]), tall && n.kind !== "person", [p.id, n.id]);
  }
  const pts = [...Object.values(pos).flatMap((p) => [[p.x - 54, p.y - 32], [p.x + 54, p.y + 62]]), ...boxes.flatMap((b) => [[b.x, b.y], [b.x + b.w, b.y + b.h]])];
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return { pos, boxes, lines, inBox, x0: Math.min(0, ...xs), y0: Math.min(...ys, 0), x1: Math.max(...xs, 200), y1: Math.max(...ys, 100) };
}
/** From the first thing you move, the rest holds still instead of rearranging itself around it. */
function freeze() {
  const k = arrKey(S.view?.tall ?? phone());
  if (D.pos[k]) return D.pos[k];
  const a = { n: {}, b: {} };
  for (const b of M.boxes) a.b[b.key] = { x: b.x, y: b.y };
  for (const n of D.nodes) if (M.pos[n.id] && !M.inBox.has(n.id)) a.n[n.id] = { ...M.pos[n.id] };
  return (D.pos[k] = a);
}

/** Straightens your own arrangement: nearly level things become level, overlaps move apart with room for a line in between, all of it on the grid. */
function tidyUp() {
  const a = arr(), g = (v) => Math.round(v / GRID) * GRID;
  const items = [
    ...M.boxes.map((b) => ({ r: { x: b.x, y: b.y, w: b.w, h: b.h }, ax: Math.floor(b.w / 2 / GRID) * GRID, ay: HEAD + 28, m: a.b[b.key]?.m, put: (x, y) => (a.b[b.key] = { ...a.b[b.key], x, y }) })),
    ...D.nodes.filter((n) => M.pos[n.id] && !M.inBox.has(n.id)).map((n) => { const p = M.pos[n.id], r = rectOf(n, p); const ax = p.x - r.x, ay = p.y - r.y; return { r: { x: r.x, y: r.y, w: r.w, h: r.h }, node: true, ax, ay, m: a.n[n.id]?.m, put: (x, y) => (a.n[n.id] = { ...a.n[n.id], x: x + ax, y: y + ay }) }; }),
  ];
  // Rows, then columns: whatever is about a dot apart joins the line most of them are on already, unless that makes it cover something.
  const clash = (t, r) => items.some((o) => o !== t && hits(r, o.r, GRID));
  for (const t of items) { t.r.x = g(t.r.x + t.ax) - t.ax; t.r.y = g(t.r.y + t.ay) - t.ay; }
  for (const [k, o] of [["y", "ay"], ["x", "ax"]]) {
    const at = (t) => t.r[k] + t[o], s = [...items].sort((p, q) => at(p) - at(q));
    for (let i = 0; i < s.length;) {
      let j = i;
      while (j < s.length && at(s[j]) - at(s[i]) <= GRID) j++;
      const row = s.slice(i, j), n = (v) => row.filter((t) => at(t) === v).length;
      const line = row.map(at).reduce((v, w) => (n(w) > n(v) ? w : v));
      for (const t of row) { const c = { ...t.r, [k]: line - t[o] }; if (!clash(t, c) || clash(t, t.r)) t.r = c; }
      i = j;
    }
  }
  // What you moved keeps its place, then whatever is covered least. Only what is in the way looks for the nearest free spot.
  const shared = (p, q) => Math.max(0, Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x)) * Math.max(0, Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y));
  for (const t of items) t.rank = t.m ? -1 : items.reduce((v, o) => v + (o === t ? 0 : shared(t.r, o.r)), 0);
  const done = [], spots = [];
  for (let dx = -40; dx <= 40; dx++) for (let dy = -40; dy <= 40; dy++) spots.push([dx * GRID, dy * GRID]);
  spots.sort((p, q) => Math.hypot(...p) - Math.hypot(...q));
  for (const t of items.sort((p, q) => p.rank - q.rank || p.r.y - q.r.y || p.r.x - q.r.x)) {
    const [dx, dy] = spots.find(([x, y]) => { const c = { ...t.r, x: t.r.x + x, y: t.r.y + y }; return !done.some((d) => hits(c, d, GRID)); }) || [0, 0];
    t.r.x += dx; t.r.y += dy;
    done.push(t.r);
    t.put(t.r.x, t.r.y);
  }
}

/* ------------------------------------------------------------------ Connections: lines in the tree (via) and free lines (links) work the same */
function conn(sel) {
  if (!sel) return null;
  const l = linkOf(sel);
  if (l) return { link: l, xs: [l], a: l.a, b: l.b };
  if (sel.startsWith("t:")) { const n = node(sel.slice(2)); return n?.via ? { xs: [n], a: parentOf(n)?.id || n.via, b: n.id } : null; }
  if (sel.startsWith("l:")) { const b = M?.boxes.find((x) => x.key === sel.slice(2)); return b?.parent ? { xs: b.ids.map(node), a: b.parent, box: b } : null; }
  return null;
}
const RANK = { internet: 0, isp: 1, firewall: 2, router: 3, switch: 4, ap: 5 };
const isBelow = (id, top) => { for (let p = node(id), i = 0; p && i < 30; p = node(p.via), i++) if (p.id === top) return true; return false; };
/** Can `child` hang off `p` in the tree (a device on network equipment, a person under a person)? */
const fits = (child, p) => child.id !== p.id && !isBelow(p.id, child.id) && (child.kind === "person" ? p.kind === "person" : layerOf(child) === "net" && INFRA.includes(p.kind));
function setVia(ids, via, how = "sure") {
  // A whole group that changes parent stays where it is.
  const a = arr(), whole = a ? M.boxes.filter((b) => a.b[b.key] && b.ids.every((x) => ids.includes(x))) : [];
  for (const id of ids) { const n = node(id); if (!n || (via && isBelow(via, id))) continue; keepAuto(n); n.via = via || undefined; n.how = how; }
  for (const b of whole) if (layerOf(node(b.ids[0])) === "net") a.b[boxKey(node(b.ids[0]))] ??= { ...a.b[b.key] };
}
/** Cuts a line. What was on its lower end stays put on the map. */
function cut(c) {
  if (c.link) { D.links = D.links.filter((l) => l !== c.link); return; }
  const a = freeze();
  if (!c.box && c.xs[0].kind !== "person") a.n[c.b] = { ...M.pos[c.b] };
  setVia(c.xs.map((x) => x.id), null);
}
/** Joins two items the way that makes sense for them: into the tree if one can hang off the other, else with a free line. */
function join(a, b) {
  const A = node(a), B = node(b);
  let child = null, top = null;
  if (A.kind === "person" && B.kind === "person") [child, top] = [A, B];
  else if (INFRA.includes(A.kind) && INFRA.includes(B.kind)) [child, top] = (RANK[A.kind] === RANK[B.kind] ? !B.via && A.via : RANK[A.kind] < RANK[B.kind]) ? [B, A] : [A, B];
  else if (INFRA.includes(B.kind)) [child, top] = [A, B];
  else if (INFRA.includes(A.kind)) [child, top] = [B, A];
  if (child && fits(child, top)) {
    const was = child.via && child.via !== top.id;
    setVia([child.id], top.id);
    S.sel = child.id;
    return `${title(child)} ${was ? "now " : ""}${child.kind === "person" ? "reports to" : "connects through"} ${title(top)}`;
  }
  const l = { id: "u" + Date.now() + D.links.length, a, b, label: "Connected", how: "sure", own: true };
  D.links.push(l);
  S.sel = l.id;
  return `${title(A)} connected to ${title(B)}`;
}
/** Moves one end of a line to another item: "s" is the upper or first end, "e" the other. */
function moveEnd(c, end, id) {
  if (c.link) {
    if ((end === "s" ? c.b : c.a) === id) return null;
    keepAuto(c.link); c.link[end === "s" ? "a" : "b"] = id; delete c.link.why;
    return `Line moved to ${title(node(id))}`;
  }
  if (end === "e") { if (id === c.a || id === c.b) return null; const top = c.a; cut(c); return join(id, top); }
  const p = node(id), xs = c.xs.filter((x) => x.id !== id);
  if (!xs.length || id === c.a) return null;
  if (xs.every((x) => fits(x, p))) { setVia(xs.map((x) => x.id), id); return `${c.box ? c.box.label : title(xs[0])} now ${xs[0].kind === "person" ? "reports to" : "connects through"} ${title(p)}`; }
  cut(c);
  for (const x of xs) join(x.id, id);
  return `Connected to ${title(p)}`;
}

/* ------------------------------------------------------------------ Map drawing */
let M = null;
const clip = (s, n = 16) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
function avatarSvg(n, x, y, r = 24) {
  const k = KINDS[n.kind];
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#g-${n.kind})"/>` + (k[1] ? `<image href="art/${k[1]}.svg" x="${x - r * .9}" y="${y - r * .9}" width="${r * 1.8}" height="${r * 1.8}"/>`
    : `<path class="glyph" transform="translate(${x - r * .54} ${y - r * .54}) scale(${r * .045})" d="${ICONS[k[2]] || ICONS.info}"/>`);
}
/** What the selection touches, so everything else can step back. */
function focusSet() {
  if (drag?.wire || drag?.end) return null;
  if (S.mq.trim()) { const q = S.mq.toLowerCase(); return new Set(D.nodes.filter((n) => searchText(n).includes(q)).map((n) => n.id)); }
  const s = S.sel;
  if (!s) return null;
  const c = conn(s);
  if (c) return new Set([c.a, ...(c.box ? c.box.ids : [c.b])]);
  if (s.startsWith("g:")) { const b = M.boxes.find((x) => x.key === s); return b ? new Set([...b.ids, b.parent].filter(Boolean)) : null; }
  const out = new Set([s]);
  for (const k of D.links) if (k.a === s || k.b === s) out.add(k.a).add(k.b);
  const p = node(s) && parentOf(node(s));
  if (p) out.add(p.id);
  if (node(s) && (INFRA.includes(node(s).kind) || node(s).kind === "person")) D.nodes.filter((n) => parentOf(n)?.id === s).forEach((n) => out.add(n.id));
  return out.size > 1 ? out : null;
}
const searchText = (n) => [title(n), n.name, n.ip, n.sub, n.room, kindName(n), ...n.from.flatMap((f) => [TOOLS[f[0]][0], ...f[2].flat()])].join(" ").toLowerCase();

function mapSvgInner(tall, still = false) {
  M = computeMap(tall);
  const F = still ? null : focusSet();
  const dim = (ids) => (F && !ids.every((i) => F.has(i)) ? " dim" : "");
  let o = `<defs>${Object.entries(KINDS).map(([k, v]) => `<linearGradient id="g-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${v[3][0]}"/><stop offset="1" stop-color="${v[3][1]}"/></linearGradient>`).join("")}</defs>`;
  if (S.grid && !S.locked && !still) o += `<defs><pattern id="dots" width="${GRID}" height="${GRID}" patternUnits="userSpaceOnUse" x="${-GRID / 2}" y="${-GRID / 2}"><circle cx="${GRID / 2}" cy="${GRID / 2}" r="1.1"/></pattern></defs><rect class="dots" x="-6003" y="-6003" width="12006" height="12006" fill="url(#dots)"/>`;
  for (const b of M.boxes) o += `<g class="gbox${S.sel === b.key ? " on" : ""}${F && !b.ids.some((i) => F.has(i)) ? " dim" : ""}" data-g="${esc(b.key)}"><rect class="bg" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="16"/><rect class="grip" data-grip="1" x="${b.x}" y="${b.y}" width="${b.w}" height="28" rx="14"/><text x="${b.x + 14}" y="${b.y + 19}">${esc(b.label)}</text></g>`;
  for (const l of M.lines) o += `<g class="ln ${l.how}${l.own ? " own" : ""}${S.sel === l.sel ? " on" : ""}${F && !(F.has(l.a) && l.ids.some((i) => F.has(i))) ? " dim" : ""}" data-l="${esc(l.sel)}"><path class="hit" d="${l.d}"/><path d="${l.d}"/></g>`;
  const cross = still ? [] : D.links.filter((l) => M.pos[l.a] && M.pos[l.b] && (S.allLinks || S.sel === l.id || S.sel === l.a || S.sel === l.b));
  const tags = [];
  for (const l of cross) {
    const { d, m: [tx, ty] } = curve(l);
    o += `<g class="ln cross ${l.how}${l.own ? " own" : ""}${S.sel === l.id ? " on" : ""}" data-l="${l.id}"><path class="hit" d="${d}"/><path d="${d}"/></g>`;
    // With many lines the labels would cover each other; the details panel lists them.
    if (S.sel === l.id || (cross.length <= 5 && (!S.allLinks || S.sel === l.a || S.sel === l.b))) { const w = l.label.length * 6.4 + 16; tags.push(`<g class="tag" data-l="${l.id}"><rect x="${tx - w / 2}" y="${ty - 11}" width="${w}" height="22" rx="11"/><text x="${tx}" y="${ty + 4}">${esc(l.label)}</text></g>`); }
  }
  for (const n of D.nodes) {
    const p = M.pos[n.id];
    if (!p) continue;
    const w = S.problems && worst(n), on = S.sel === n.id;
    if (n.kind === "note") {
      const lines = (n.name || "Note").match(/.{1,20}(\s|$)|\S{1,20}/g) || ["Note"];
      o += `<g class="nd note${on ? " on" : ""}${dim([n.id])}" data-n="${n.id}" tabindex="0" role="button" aria-label="Note: ${esc(n.name)}"><rect x="${p.x - 66}" y="${p.y - 22}" width="132" height="${lines.length * 16 + 18}" rx="8"/>${lines.map((t, i) => `<text x="${p.x}" y="${p.y - 2 + i * 16}">${esc(t.trim())}</text>`).join("")}</g>`;
      continue;
    }
    // An account is known by where it is, so that comes first.
    const acc = n.kind === "account" && n.sub, sub = acc ? n.name : n.ip || n.sub || "", name = acc ? n.sub.split(",")[0] : title(n).length > 15 ? n.name : title(n);
    o += `<g class="nd${on ? " on" : ""}${n.lead ? " lead" : ""}${dim([n.id])}" data-n="${n.id}" tabindex="${still ? -1 : 0}" role="button" aria-label="${esc(title(n))}, ${kindName(n)}${probs(n).length ? `, ${probs(n).length} problem${n.problems.length > 1 ? "s" : ""}` : ""}">
      <circle class="ring" cx="${p.x}" cy="${p.y}" r="28"/>${avatarSvg(n, p.x, p.y)}
      <text x="${p.x}" y="${p.y + 39}">${esc(clip(name, 15))}</text><text class="s" x="${p.x}" y="${p.y + 53}">${esc(clip(sub, 18))}</text>
      ${w ? `<g class="bad ${w}"><circle cx="${p.x + 19}" cy="${p.y - 18}" r="9.5"/><text x="${p.x + 19}" y="${p.y - 14}">${probs(n).length}</text></g>` : ""}
      ${mine(n) ? `<g class="mine"><circle cx="${p.x - 19}" cy="${p.y - 18}" r="8.5"/><path transform="translate(${p.x - 24.5} ${p.y - 23.5}) scale(.46)" d="${ICONS.edit}"/></g>` : ""}
      ${n.isNew ? `<g class="new"><rect x="${p.x - 16}" y="${p.y - 36}" width="32" height="15" rx="7.5"/><text x="${p.x}" y="${p.y - 25}">New</text></g>` : ""}</g>`;
  }
  return o + tags.join("") + (still || S.locked ? "" : handles());
}
/** A free line, from the edge of one picture to the edge of the other. */
function curve(l) {
  const a = M.pos[l.a], b = M.pos[l.b], len = Math.hypot(a.x - b.x, a.y - b.y) || 1, bow = Math.min(60, len / 5);
  const x0 = (a.x + b.x) / 2 + (Math.abs(a.x - b.x) < 20 ? bow : 0), y0 = (a.y + b.y) / 2 - (Math.abs(a.y - b.y) < 20 ? bow : 0);
  const items = D.nodes.filter((n) => M.pos[n.id] && n.id !== l.a && n.id !== l.b).map((n) => rectOf(n, M.pos[n.id]));
  const at = (qx, qy, t) => [(1 - t) ** 2 * a.x + 2 * t * (1 - t) * qx + t * t * b.x, (1 - t) ** 2 * a.y + 2 * t * (1 - t) * qy + t * t * b.y];
  let best = null;
  for (const k of [0, 60, -60, 120, -120, 190, -190, 270, -270]) {
    const qx = x0 + ((b.y - a.y) / len) * k, qy = y0 - ((b.x - a.x) / len) * k, pts = Array.from({ length: 23 }, (_, i) => at(qx, qy, (i + 1) / 24));
    const n = items.filter((r) => pts.some((p) => over(p, p, r, 3))).length;
    if (!best || n < best.n) best = { n, qx, qy };
    if (!n) break;
  }
  const { qx, qy } = best;
  const edge = (p) => { const k = Math.min(.45, 28 / (Math.hypot(qx - p.x, qy - p.y) || 1)); return [p.x + (qx - p.x) * k, p.y + (qy - p.y) * k]; };
  const s = edge(a), e = edge(b);
  return { d: `M${s.join(" ")}Q${qx} ${qy} ${e.join(" ")}`, s, e, m: [(s[0] + 2 * qx + e[0]) / 4, (s[1] + 2 * qy + e[1]) / 4] };
}
const lineAt = (sel) => (linkOf(sel) ? (M.pos[linkOf(sel).a] && M.pos[linkOf(sel).b] ? curve(linkOf(sel)) : null) : M.lines.find((l) => l.sel === sel));
/** On the selected item: dots to pull a new line from. On the selected line: its two ends, and a bin. */
function handles() {
  const n = node(S.sel), c = conn(S.sel);
  if (n && M.pos[n.id] && n.kind !== "note") {
    const p = M.pos[n.id];
    return [[0, -36], [37, 0], [-37, 0]].map(([x, y]) => `<g class="hd pull" data-pull="${n.id}"><circle class="hit" cx="${p.x + x}" cy="${p.y + y}" r="15"/><circle cx="${p.x + x}" cy="${p.y + y}" r="7.5"/><path d="M${p.x + x - 3.5} ${p.y + y}h7M${p.x + x} ${p.y + y - 3.5}v7"/></g>`).join("");
  }
  const l = c && lineAt(S.sel);
  if (!l) return "";
  const dot = ([x, y], k) => `<g class="hd end" data-end="${k}"><circle class="hit" cx="${x}" cy="${y}" r="16"/><circle cx="${x}" cy="${y}" r="7.5"/></g>`;
  const by = l.m[1] + (c.link ? 27 : 0);
  return dot(l.s, "s") + (c.box ? "" : dot(l.e, "e")) + `<g class="hd bin" data-bin="1" role="button" aria-label="Delete this line"><title>Delete this line</title><circle class="hit" cx="${l.m[0]}" cy="${by}" r="18"/><circle cx="${l.m[0]}" cy="${by}" r="13"/><path transform="translate(${l.m[0] - 8.4} ${by - 8.4}) scale(.7)" d="${ICONS.trash}"/></g>`;
}
const tallMap = () => { const el = document.getElementById("map"); return (el?.clientWidth || frame()[0]) < 560; };
function applyView() {
  const g = document.getElementById("world");
  if (g && S.view) g.setAttribute("transform", `translate(${S.view.x} ${S.view.y}) scale(${S.view.k})`);
  const z = document.getElementById("zoomv");
  if (z && S.view) z.textContent = `${Math.round(S.view.k * 100)}%`;
}
function drawMap() {
  const el = document.getElementById("map");
  if (!el) return;
  const tall = tallMap();
  document.getElementById("world").innerHTML = mapSvgInner(tall);
  if (!S.view || S.view.tall !== tall) fit(tall);
  applyView();
}
function fit(tall = tallMap()) {
  const el = document.getElementById("map");
  if (!el || !M) return;
  const w = el.clientWidth, h = el.clientHeight, W = M.x1 - M.x0, H = M.y1 - M.y0;
  // On a phone the outline fills the width and scrolls down, rather than shrinking until it can't be read.
  const top = cls().height === "regular" ? 14 : 6;
  const k = tall ? Math.min(1.1, (w - 20) / W) : Math.max(.42, Math.min(1.25, (w - 32) / W, (h - top * 2) / H));
  S.view = { k, tall, x: (w - W * k) / 2 - M.x0 * k, y: tall || H * k > h ? top - M.y0 * k : (h - H * k) / 2 - M.y0 * k };
  applyView();
}
function zoomBy(f, cx, cy) {
  const el = document.getElementById("map");
  cx ??= el.clientWidth / 2; cy ??= el.clientHeight / 2;
  const k = Math.max(.25, Math.min(2.5, S.view.k * f)), r = k / S.view.k;
  S.view = { ...S.view, k, x: cx - (cx - S.view.x) * r, y: cy - (cy - S.view.y) * r };
  applyView();
}
/** Moves the map just enough to show the selected item. */
function reveal(id) {
  const el = document.getElementById("map"), l = M && conn(id) && lineAt(id);
  const p = l ? { x: l.m[0], y: l.m[1] } : M?.pos[id];
  if (!el || !p) return;
  const v = S.view, x = p.x * v.k + v.x, y = p.y * v.k + v.y, w = el.clientWidth, h = el.clientHeight * (document.querySelector(".msheet") ? .45 : 1);
  if (x < 60) v.x += 60 - x; else if (x > w - 60) v.x -= x - (w - 60);
  if (y < 50) v.y += 50 - y; else if (y > h - 60) v.y -= y - (h - 60);
  applyView();
}

/* ------------------------------------------------------------------ Details (the same panel on both pages) */
let avN = 0;
// Every picture has its own color ids: a shared one goes blank when the first picture using it is hidden.
const avatar = (n, size = 40) => { const u = `v${++avN}-`; return `<svg class="av" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="${u}${n.kind}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${KINDS[n.kind][3][0]}"/><stop offset="1" stop-color="${KINDS[n.kind][3][1]}"/></linearGradient></defs>${avatarSvg(n, 24, 24).replaceAll("#g-", `#${u}`)}</svg>`; };
const howText = { sure: "Confirmed", guess: "Assumed" };
const howChip = (x) => `<span class="how ${x.how}${x.own ? " own" : ""}">${howText[x.how]}${x.own ? " by you" : ""}</span>`;
/** Change how sure a connection is. Works on one line or on a whole group; what the tools said can be restored. */
function surePicker(xs, why) {
  const how = xs.every((x) => x.how === xs[0].how) ? xs[0].how : "", own = xs.every((x) => x.own);
  return `<div class="surebox"><span class="lbl" id="surel">How sure is this?</span><div class="seg-tabs" role="group" aria-labelledby="surel">${[["guess", "Assumed"], ["sure", "Confirmed"]].map(([v, l]) => `<button class="${how === v ? "on" : ""}" aria-pressed="${how === v}" data-act="how" data-v="${v}">${l}</button>`).join("")}</div>
    <span class="small muted">${own ? "You set this, so new scans won't change it." : why}</span>${xs.some((x) => x.auto) ? `<button class="link small" data-act="auto">Go back to what the tools found</button>` : ""}</div>`;
}
const keepAuto = (x) => { if (!x.own) { x.auto = { via: x.via, how: x.how, label: x.label, a: x.a, b: x.b, why: x.why }; x.own = true; } };
/** The connections the open panel is about: a line, one item, or everything in a group. */
const selected = () => (conn(S.sel) ? conn(S.sel).xs : S.sel?.startsWith("g:") ? M.boxes.find((b) => b.key === S.sel).ids.map(node) : [node(S.sel)]).filter(Boolean);
/** Facts from every tool, one line per fact, with who said it. The newest answer wins; others stay listed. */
function factsOf(n) {
  const m = new Map();
  for (const [t, when, list] of n.from) for (const [k, v] of list) { if (!m.has(k)) m.set(k, []); m.get(k).push({ v, t, when }); }
  return [...m];
}
function detail() {
  computeIfNeeded();
  const c = conn(S.sel), n = node(S.sel);
  if (c) {
    const l = c.link, person = !l && c.xs[0].kind === "person", low = l ? "" : c.box ? c.box.label : title(node(c.b));
    if (S.locked) return `<div class="d-head"><span class="ticon">${ic("link")}</span><div class="grow"><strong>${l ? esc(l.label) : `${esc(low)} ${person ? "reports to" : "to"} ${esc(title(node(c.a)))}`}</strong>${howChip({ how: c.xs.every((x) => x.how === "sure") ? "sure" : "guess", own: c.xs.every((x) => x.own) })}</div>${closeBtn()}</div>
      ${l ? `<div class="ends">${[l.a, l.b].map((id) => `<button class="btn sm" data-act="sel" data-id="${id}">${esc(title(node(id)))}</button>`).join(ic("chevronDown"))}</div>` : ""}${l?.why ? `<div class="card note info">${ic(TOOLS[l.tool]?.[1] || "info")}<div>${esc(l.why)}</div></div>` : ""}${unlockBtn()}`;
    const pick = (id, label, cur) => `<label class="lbl" for="${id}">${label}</label><select class="field" id="${id}" data-bind="${id}">${D.nodes.filter((x) => x.kind !== "note").map((x) => `<option value="${x.id}" ${x.id === cur ? "selected" : ""}>${esc(title(x))}</option>`).join("")}</select>`;
    return `<div class="d-head"><span class="ticon">${ic("link")}</span><div class="grow"><strong>${l ? esc(l.label) : `${esc(low)} ${person ? "reports to" : "to"} ${esc(title(node(c.a)))}`}</strong>${howChip({ how: c.xs.every((x) => x.how === "sure") ? "sure" : "guess", own: c.xs.every((x) => x.own) })}</div>${closeBtn()}</div>
      ${l?.why ? `<div class="card note info">${ic(TOOLS[l.tool]?.[1] || "info")}<div>${esc(l.why)}</div></div>` : ""}
      ${l ? pick("la", "From", l.a) + pick("lb", "To", l.b) + `<label class="lbl" for="llabel">What the line means</label><input class="field" id="llabel" data-bind="llabel" value="${esc(l.label)}">${surePicker([l], l.how === "sure" ? "A tool confirmed this." : "Worked out from other facts, not proven.")}` : viaPicker(c.xs, c.xs.length > 1)}
      <button class="btn danger" data-act="cut">${ic("trash")} Delete this line</button><span class="small muted">You can also drag either end of the line to another item.</span>`;
  }
  if (S.sel?.startsWith("g:")) {
    const b = M?.boxes.find((x) => x.key === S.sel);
    if (!b) return "";
    const ns = b.ids.map(node), net = b.parent && b.key !== "g:web";
    return `<div class="d-head"><span class="ticon">${ic("grid")}</span><div class="grow"><strong>${esc(b.label)}</strong><span class="muted small">${ns.length} item${ns.length === 1 ? "" : "s"}</span></div>${closeBtn()}</div>
      ${net ? viaPicker(ns, true) : ""}
      <div class="card flush">${ns.map((x) => rowHtml(x, true)).join("")}</div>`;
  }
  if (!n) return "";
  const net = layerOf(n) === "net";
  const kids = D.nodes.filter((x) => x.via === n.id);
  const runs = n.from.filter((f) => f[0] !== "you");
  let o = `<div class="d-head">${avatar(n, 46)}<div class="grow"><strong>${esc(title(n))}</strong><span class="muted small">${kindName(n)}${n.sub ? ` · ${esc(n.sub)}` : ""}${mine(n) ? " · added by you" : ""}</span></div>${S.locked || mine(n) || n.id === "inet" ? "" : `<button class="icon-btn" aria-label="Rename or change type" title="Rename or change type" aria-pressed="${S.rename}" data-act="rename">${ic("edit")}</button>`}${S.sheet?.k === "item" ? "" : `<button class="icon-btn" aria-label="Open full page" title="Open full page" data-act="bigger">${ic("expand")}</button>`}${closeBtn()}</div>`;
  if (S.rename || (mine(n) && !S.locked)) {
    o += `<label class="lbl" for="nname">${n.kind === "note" ? "Text" : "Name"}</label><input class="field" id="nname" data-bind="nname" value="${esc(n.name)}" placeholder="${kindName(n)}">`;
    if (n.kind === "person") o += `<label class="lbl" for="nrole">Role</label><input class="field" id="nrole" data-bind="nrole" value="${esc(n.sub)}" placeholder="Not set">`;
    if (net) o += `<label class="lbl" for="nkind">Type</label><select class="field" id="nkind" data-bind="nkind">${Object.keys(KINDS).filter((k) => !LAYER[k] && k !== "internet").map((k) => `<option value="${k}" ${k === n.kind ? "selected" : ""}>${KINDS[k][0]}</option>`).join("")}</select>`;
    if (net && mine(n)) o += `<label class="lbl" for="nip">Address (optional)</label><input class="field mono" id="nip" data-bind="nip" value="${esc(n.ip)}" placeholder="10.20.0.x"><span class="muted small">With an address, later scans fill in the rest and won't add it twice.</span>`;
  }
  if (n.lead) o += `<div class="card note info">${ic("info")}<div class="grow">A lead outside this project's scope. Nothing on it was checked.</div></div><button class="btn sm" data-act="stub" data-t="Asks who approved it, then adds it to the scope">Add to the scope</button>`;
  for (const t of openTraffic().filter((x) => x.sel === n.id)) o += `<button class="card tochk" data-act="traffic" data-id="${t.id}">${ic("packet")}<span class="grow"><strong>${t.title}</strong><span class="muted small">Unusual traffic, ${esc(t.when.toLowerCase())}</span></span>${ic("chevronRight")}</button>`;
  if (probs(n).length) o += `<div class="card flush">${probs(n).map((p) => `<button class="list-row" data-act="toFinding" data-id="${probKey(n, n.problems.indexOf(p))}"><span class="badge sev-${p[0]}">${p[0]}</span><span class="txt"><strong>${esc(p[1])}</strong><span class="sub">${p[2]}</span></span>${ic("chevronRight")}</button>`).join("")}</div>`;
  const open = claimsFor(n.id).length;
  if (open) o += `<button class="card tochk" data-act="check" data-id="${n.id}">${ic("info")}<span class="grow"><strong>${open} thing${open > 1 ? "s" : ""} assumed here</strong><span class="muted small">Check with a yes or no</span></span>${ic("chevronRight")}</button>`;
  if ((net && n.id !== "inet") || (n.kind === "person" && !S.locked)) o += viaPicker([n]);
  if (S.locked && net && n.room) o += `<div class="card flush facts"><div class="fact"><span class="k">Room</span><div class="v"><span>${esc(n.room)}</span></div></div></div>`;
  if (!S.locked && net && n.id !== "inet") o += `<label class="lbl" for="nroom">Room</label><input class="field" id="nroom" data-bind="nroom" list="rooms" value="${esc(n.room)}" placeholder="Not set"><datalist id="rooms">${[...new Set(D.nodes.map((x) => x.room).filter(Boolean))].map((r) => `<option value="${esc(r)}">`).join("")}</datalist>`;
  const F = factsOf(n);
  if (F.length) o += `<section class="ds"><h3>What we know</h3><div class="card flush facts">${F.map(([k, v]) => `<div class="fact"><span class="k">${esc(k)}</span><div class="v"><span>${esc(v[0].v)}</span>${v.slice(1).filter((x) => x.v !== v[0].v).map((x) => `<span class="old">${esc(x.v)} · ${TOOLS[x.t][0]}, older</span>`).join("")}<span class="who">${[...new Set(v.map((x) => TOOLS[x.t][0]))].join(", ")}</span></div></div>`).join("")}</div></section>`;
  o += relHtml(n);
  if (kids.length && n.kind !== "person") o += `<section class="ds"><h3>Behind it</h3><div class="card flush">${kids.map((x) => rowHtml(x, true)).join("")}</div></section>`;
  if (n.files?.length) o += `<section class="ds"><h3>Attached files</h3><div class="card flush">${n.files.map((x) => fileRow(x)).join("")}</div></section>`;
  if (runs.length) o += `<section class="ds"><h3>Where this came from</h3><div class="card flush">${runs.map((f) => `<button class="list-row slim" data-act="run" data-t="${f[0]}" data-w="${f[1]}"><span class="ticon sm">${ic(TOOLS[f[0]][1])}</span><span class="txt"><strong>${TOOLS[f[0]][0]}</strong><span class="sub">${f[1]}</span></span>${ic("chevronRight")}</button>`).join("")}</div></section>`;
  if (!S.locked && n.kind !== "note") o += `<label class="lbl" for="njoin">Connect to</label><select class="field" id="njoin" data-bind="njoin"><option value="">Choose an item, or drag from a + on the map</option>${D.nodes.filter((x) => x.id !== n.id && x.kind !== "note").map((x) => `<option value="${x.id}">${esc(title(x))}</option>`).join("")}</select>`;
  if (n.kind === "person" || n.id === "co") o += `<button class="btn" data-act="findSheet" data-id="${n.id}">${ic("search")} Find accounts</button>`;
  o += `<div class="row-btns">${S.sub !== "map" ? `<button class="btn" data-act="onMap" data-id="${n.id}">${ic("network")} Show on map</button>` : ""}${n.ip && net ? `<button class="btn" data-act="stub" data-t="Starts a port scan of ${esc(n.ip)}">${ic("radar")} Scan</button>` : ""}${net && !INFRA.includes(n.kind) ? `<button class="btn" data-act="stub" data-t="Opens the full device page">Open device</button>` : ""}
    ${S.locked ? (n.id === "inet" ? "" : unlockBtn()) : mine(n) ? `<button class="btn danger" data-act="delNode">${ic("trash")} Delete</button>` : n.id !== "inet" && S.sub === "map" ? `<button class="btn" data-act="hide">${ic("eye")} Hide from map</button>` : ""}</div>`;
  return o;
}
const unlockBtn = () => `<button class="btn" data-act="lock">${ic("unlock")} Unlock to edit</button>`;
const closeBtn = () => `<button class="icon-btn" aria-label="Close details" data-act="sel" data-id="">${ic("close")}</button>`;
function computeIfNeeded() { if (!M) M = computeMap(phone()); }
function viaPicker(ns, many) {
  const via = ns.every((n) => n.via === ns[0].via) ? ns[0].via : "", how = ns.every((n) => n.how === "sure") ? "sure" : "guess";
  const person = ns[0].kind === "person";
  if (S.locked) return `<div class="card flush facts"><div class="fact"><span class="k">${person ? "Reports to" : "Through"}</span><div class="v"><span>${via ? esc(title(node(via))) : person ? "Nobody" : "Nothing yet"}</span>${via ? `<span class="who">${howText[how]}${ns.every((n) => n.own) ? " by you" : ""}</span>` : ""}</div></div></div>`;
  const opts = D.nodes.filter((x) => (person ? x.kind === "person" : INFRA.includes(x.kind)) && !ns.some((n) => isBelow(x.id, n.id)));
  const why = how === "sure" ? ns[0].why || (ns[0].id === "me" ? "Seen by the Wi‑Fi survey." : "Seen in the path to the internet.") : person ? "Guessed from job titles. Correct it if you know better." : "It answers on the same network, but a scan can't see the exact path.";
  return `<label class="lbl" for="nvia">${person ? "Reports to" : "Connects through"}${many ? " (all of them)" : ""}</label><select class="field" id="nvia" data-bind="nvia"><option value="">${person ? "Nobody" : "Nothing yet"}</option>${opts.map((x) => `<option value="${x.id}" ${x.id === via ? "selected" : ""}>${esc(x.name || kindName(x))}</option>`).join("")}</select>${via || ns.some((n) => n.auto) ? surePicker(ns, why) : ""}`;
}

/* ------------------------------------------------------------------ Everything */
const FILTERS = [["all", "All"], ...AREAS.map(([id, , l]) => [id, l]), ["bad", "With problems"], ["mine", "Added by you"]];
const listed = () => D.nodes.filter((n) => n.id !== "inet" && n.kind !== "note");
const inFilter = (n, f) => f.startsWith("f:") ? ofFind(FINDS[+f.slice(2)][0])(n) : f === "all" || f === "home" || (f === "bad" ? probs(n).length > 0 : f === "mine" ? mine(n) : areaOf(n) === f);
function rowHtml(n, slim) {
  const w = worst(n), tools = [...new Set(n.from.map((f) => f[0]))];
  const f = Object.fromEntries(factsOf(n).map(([k, v]) => [k, v[0].v]));
  const info = [n.ip, f.Maker || n.sub, slim ? "" : f["Open ports"] && f["Open ports"] !== "None" ? f["Open ports"] : f.Role && layerOf(n) === "net" ? f.Role : f["Email protection"] || f.Grade || f["Made on"] && `Made on ${f["Made on"]}`].filter(Boolean).join(" · ");
  return `<button class="list-row ${S.sel === n.id ? "sel" : ""}" data-act="sel" data-id="${n.id}">${avatar(n, slim ? 32 : 40)}<span class="txt"><strong>${esc(title(n))}</strong><span class="sub">${esc(info || kindName(n))}</span></span>
    ${slim ? "" : `<span class="srcs" title="Found by ${esc(tools.map((t) => TOOLS[t][0]).join(", "))}">${tools.slice(0, 4).map((t) => `<i>${ic(TOOLS[t][1])}</i>`).join("")}${tools.length > 4 ? `<b>+${tools.length - 4}</b>` : ""}</span>`}
    ${w ? `<span class="badge sev-${w}">${probs(n).length} ${w}</span>` : ""}${n.isNew ? `<span class="badge newb">New</span>` : ""}${ic("chevronRight")}</button>`;
}
function scrAll() {
  const q = S.q.trim().toLowerCase(), home = S.filter === "home" && !q && !S.by;
  const all = listed(), rows = all.filter((n) => inFilter(n, S.filter) && (!q || searchText(n).includes(q)) && (!S.by || n.from.some((f) => f[0] === S.by)));
  const groups = new Map();
  const gname = (n) => (S.group === "room" && layerOf(n) === "net" ? n.room || "No room yet" : layerOf(n) === "web" ? "Websites and technology" : n.kind === "account" ? "Social and online accounts" : n.kind === "email" ? "Email addresses" : layerOf(n) === "company" ? "Company" : isFile(n) ? "Files" : layerOf(n) === "people" ? "People" : INFRA.includes(n.kind) ? "Network equipment" : KINDS[n.kind][4]);
  for (const n of rows) { const g = gname(n); groups.set(g, [...(groups.get(g) || []), n]); }
  const po = groups.get("People"), depth = new Map();
  if (po) {
    const out = [], add = (n, lvl) => { out.push(n); depth.set(n.id, lvl); po.filter((x) => x.kind === "person" && x.via === n.id).forEach((x) => add(x, lvl + 1)); };
    po.filter((n) => !(n.kind === "person" && po.some((x) => x.id === n.via))).forEach((n) => add(n, 0));
    groups.set("People", out);
  }
  const used = [...new Set(all.flatMap((n) => n.from.map((f) => f[0])))];
  return `<div class="page">${home ? "" : `<button class="btn plain backbtn" data-act="clearFilters">${ic("chevronLeft")} The full picture</button>`}<div class="head"><div class="titles"><h1>${home || S.filter === "all" ? "Everything" : AREAS.some((a) => a[0] === S.filter) ? areaName(S.filter) : "Everything"}</h1><span class="muted">${home || S.filter === "all" ? `${all.length} items from ${used.filter((t) => t !== "you").length} tools, joined into one record each.` : AREAS.some((x) => x[0] === S.filter) ? AREAS.find((x) => x[0] === S.filter)[3] : `${rows.length} of ${all.length} items`}</span></div><button class="btn" data-act="addSheet">${ic("plus")} Add</button><button class="btn" data-act="share">${ic("share")}${phone() ? "" : " Export"}</button></div>
    <label class="searchbox">${ic("search")}<input id="q" data-bind="q" value="${esc(S.q)}" placeholder="Search names, addresses, ports, people…" aria-label="Search everything"></label>
    ${home ? homeHtml() + manageHtml() : ""}
    ${home ? `<button class="btn" data-act="set" data-k="filter" data-v="all">${ic("list")} See all ${all.length} as one list</button></div>` : `<div class="filters"><div class="chips scroll-x">${(S.filter.startsWith("f:") ? [[S.filter, FINDS[+S.filter.slice(2)][1]], ...FILTERS] : FILTERS).map(([id, l]) => { const c = all.filter((n) => inFilter(n, id)).length; return `<button class="chip ${S.filter === id ? "on" : ""}" data-act="set" data-k="filter" data-v="${id}">${l} <span class="muted">${c}</span></button>`; }).join("")}</div>
      <div class="inline"><select class="sort" id="by" data-bind="by" aria-label="Found by"><option value="">Found by any tool</option>${used.map((t) => `<option value="${t}" ${S.by === t ? "selected" : ""}>${TOOLS[t][0]}</option>`).join("")}</select><select class="sort" id="group" data-bind="group" aria-label="Group by"><option value="kind" ${S.group === "kind" ? "selected" : ""}>Group by type</option><option value="room" ${S.group === "room" ? "selected" : ""}>Group by room</option></select></div></div>
    ${rows.length ? [...groups].map(([g, ns]) => `<div class="sec-head"><h3>${esc(g)}</h3><span class="muted small">${ns.length}</span></div><div class="card flush">${ns.map((n) => (depth.get(n.id) ? `<div class="under" style="--l:${depth.get(n.id)}">${rowHtml(n)}</div>` : rowHtml(n))).join("")}</div>`).join("") : `<div class="empty"><strong>Nothing matches</strong><span>Try fewer words, or clear the filters.</span><button class="btn" data-act="clearFilters">Clear filters</button></div>`}</div>`}`;
}

/* ------------------------------------------------------------------ Map screen */
function scrMap() {
  const small = phone() || cls().height !== "regular" || cls().nav === "rail" || (S.sel && sidePane());
  const guess = D.nodes.filter((n) => n.via === "rt" && n.how === "guess" && !n.own && !INFRA.includes(n.kind) && n.kind !== "phone").length;
  const tip = !S.locked && S.net && !arr() && !S.sel && !S.pop && guess >= 4 && !D.dismissed.includes("sw") && !D.nodes.some((n) => n.kind === "switch");
  const off = ["net", "web", "people", "social", "company"].filter((k) => !S[k]).length + (D.hidden.length ? 1 : 0);
  const sw = (k, l, d) => `<label class="opt"><span class="txt"><strong>${l}</strong>${d ? `<span class="sub">${d}</span>` : ""}</span><input class="switch" type="checkbox" data-sw="${k}" id="sw-${k}" ${S[k] ? "checked" : ""}></label>`;
  const b = (act, icon, label, x = "") => `<button class="btn sm" data-act="${act}" aria-label="${label}" title="${label}" ${x}>${ic(icon)}</button>`;
  return `<div class="mapwrap${S.locked ? " locked" : ""}">
    <div class="mtool"><div class="mt-s"><button class="btn sm ${S.locked ? "primary" : "tog on"}" data-act="lock" title="${S.locked ? "The map is locked. Unlock it to move and change things (E)" : "Lock the map again (E)"}">${S.locked ? `${ic("lock")} Edit map` : `${ic("unlock")} Lock map`}</button>${S.locked ? "" : `<button class="btn sm" data-act="addSheet">${ic("plus")} Add</button>${b("undo", "undo", `Undo (Ctrl+Z). ${past.length} step${past.length === 1 ? "" : "s"} kept, also after you close the app`, past.length ? "" : "disabled")}${b("redo", "redo", `Redo (Ctrl+Shift+Z). ${future.length} step${future.length === 1 ? "" : "s"} kept`, future.length ? "" : "disabled")}
        <button class="btn sm tog ${S.grid ? "on" : ""}" aria-pressed="${S.grid}" data-act="grid" title="Snap to grid (G). Hold Alt to place freely once.">${ic("grid")} Grid ${S.grid ? "on" : "off"}</button>
        <button class="btn sm" data-act="tidy" title="Straighten what you moved, close to where you put it" ${arr() ? "" : "disabled"}>${ic("sparkle")}${small ? " Tidy" : " Tidy up"}</button>
        <button class="btn sm" data-act="startOver" title="Forget where you put things and use the layout the app would choose. Your items and lines stay." ${arr() ? "" : "disabled"}>${ic("reset")}${small ? " Auto" : " Auto layout"}</button>`}
        <span class="grow"></span>
        <label class="searchbox sm">${ic("search")}<input id="mq" data-bind="mq" value="${esc(S.mq)}" placeholder="Find on map" aria-label="Find on map"></label>
        ${small ? b("update", S.updating ? "clock" : "refresh", `Update. Last updated ${S.updated}`, S.updating ? "disabled" : "") : `<button class="btn sm" data-act="update" ${S.updating ? "disabled" : ""} title="Last updated ${S.updated}">${S.updating ? `<span class="spinner"></span> Updating` : ic("refresh") + " Update"}</button>`}${b("share", "share", "Export")}</div>
        <button class="btn sm tog ${S.pop ? "on" : ""}" aria-expanded="${S.pop}" data-act="pop">${ic("layers")} Show${off ? ` <span class="offn">${off} off</span>` : ""}</button></div>
    <div class="mcanvas"><svg id="map" role="group" aria-label="Network map"><g id="world"></g></svg>
      ${S.pop ? `<div class="mpop card" role="group" aria-label="What to show">${sw("net", "Network")}${sw("web", "Websites")}${sw("people", "People and files")}${sw("social", "Accounts and email")}${sw("company", "Company")}${sw("problems", "Problems")}${sw("allLinks", "All connections", "Not only those of the selected item")}<label class="opt"><span class="txt"><strong>Group devices</strong></span><select class="sort" id="group" data-bind="group"><option value="kind" ${S.group === "kind" ? "selected" : ""}>By type</option><option value="room" ${S.group === "room" ? "selected" : ""}>By room</option></select></label>${D.hidden.length ? `<button class="btn sm" data-act="unhide">${ic("eye")} Show ${D.hidden.length} hidden item${D.hidden.length > 1 ? "s" : ""}</button>` : ""}</div>` : ""}
      ${tip ? `<div class="mtip card">${ic("ethernet")}<span class="grow"><strong>Is there a switch here?</strong> ${guess} devices may share one.</span><button class="btn sm primary" data-act="addSwitch">Add it</button><button class="icon-btn" aria-label="No switch" data-act="dismiss" data-id="sw">${ic("close")}</button></div>` : ""}
      <div class="mzoom"><button aria-label="Zoom out" data-act="zoom" data-f="0.8">${ic("minus")}</button><button id="zoomv" data-act="fit" title="Fit everything (F)">100%</button><button aria-label="Zoom in" data-act="zoom" data-f="1.25">${ic("plus")}</button></div>
      <button class="mkey" data-act="check" title="What these mean, and what to check"><span class="how sure">Confirmed</span><span class="how guess">Assumed</span><span class="how sure own">Set by you</span></button>
      ${S.sel && !sidePane() ? `<aside class="msheet" aria-label="Details">${detail()}</aside>` : ""}</div></div>`;
}

/* ------------------------------------------------------------------ Shell */
function intelHtml() {
  const nav = `<nav class="subnav" aria-label="Intel">${SUBS.map(([id, i, l]) => `<button class="${S.sub === id ? "on" : ""}" ${S.sub === id ? 'aria-current="page"' : ""} data-act="sub" data-v="${id}">${ic(i)}${l}</button>`).join("")}</nav>`;
  let body;
  const two = S.sel && sidePane() && ["all", "map"].includes(S.sub) && S.force === "live";
  if (S.force === "loading") body = `<div class="page"><h1>${SUBS.find((x) => x[0] === S.sub)[2]}</h1>${"<div class='card'><div class='skel' style='width:40%;margin-bottom:10px'></div><div class='skel'></div></div>".repeat(4)}</div>`;
  else if (S.force === "error") body = `<div class="page"><div class="card note err">${ic("warning")}<div class="grow"><strong>Couldn't read this project's saved results</strong><div class="muted small">Nothing was changed. Try again, or restore a backup in Settings.</div></div><button class="btn sm" data-act="live">Try again</button></div></div>`;
  else if (S.sub === "collect") body = scrCollect();
  else if (isEmpty()) body = `<div class="page"><div class="empty tallbox"><span class="big">${ic("network")}</span><strong>${S.sub === "map" ? "Your map draws itself" : "Nothing found yet"}</strong><span>Find devices once and this fills in. Every other tool you run adds to it.</span><div class="row-btns" style="justify-content:center"><button class="btn primary" data-act="live">${ic("radar")} Find devices</button><button class="btn" data-act="live">${ic("plus")} Add something myself</button></div></div></div>`;
  else body = { map: scrMap, all: scrAll, timeline: scrTimeline, analysis: scrAnalysis }[S.sub]();
  return `${nav}<div class="ws"><div class="wsmain ${S.sub === "map" && S.force === "live" ? "mapmain" : "content"}" id="content">${body}</div>${two ? `<aside class="inspector" id="insp" aria-label="Details">${detail()}</aside>` : ""}</div>`;
}
function otherTab() {
  if (S.tab === "findings") return `<div class="content" id="content"><div class="page${sidePane() ? " wide" : ""}">${S.force === "loading" ? `<h1>Findings</h1>${"<div class='card'><div class='skel' style='width:40%;margin-bottom:10px'></div><div class='skel'></div></div>".repeat(4)}` : S.force === "error" ? `<div class="card note err">${ic("warning")}<div class="grow"><strong>Couldn't read this project's findings</strong><div class="muted small">Nothing was changed.</div></div><button class="btn sm" data-act="live">Try again</button></div>` : isEmpty() ? `<h1>Findings</h1><div class="empty tallbox"><span class="big">${ic("shield")}</span><strong>No findings yet</strong><span>Problems from any tool show up here.</span></div>` : scrFindings()}</div></div>`;
  if (S.tab === "overview") {
    const n = listed();
    M = computeMap(false);
    const inner = mapSvgInner(false, true);
    return `<div class="content"><div class="page"><h1>Overview</h1><button class="card mapcard" data-act="openMap"><span class="mc-t"><strong>Network map</strong><span class="muted small">${n.length} items · ${n.filter((x) => probs(x).length).length} with problems · updated ${S.updated}</span></span><svg class="mini" viewBox="${M.x0} ${M.y0} ${M.x1 - M.x0} ${M.y1 - M.y0}" aria-hidden="true">${inner}</svg></button><div class="card note info">${ic("info")}<div>The only new thing on Overview is this card. The rest of the page stays as it is.</div></div></div></div>`;
  }
  if (S.tab === "tools") return `<div class="content"><div class="page"><h1>Tools</h1><button class="card pb" data-act="traffic"><span class="ticon">${ic("packet")}</span><span class="txt"><strong>Capture: unusual traffic</strong><span class="muted small">${openTraffic().length} things to look at</span></span>${ic("chevronRight")}</button><button class="card pb" data-act="schedules"><span class="ticon">${ic("clock")}</span><span class="txt"><strong>Schedules</strong><span class="muted small">${schedSum()}</span></span>${ic("chevronRight")}</button><div class="card note info">${ic("info")}<div>Every tool page also gets its own Schedule button. Unusual traffic is a new part of the Capture tool, next to Packets, Conversations and Protocols. The other tools stay as they are.</div></div></div></div>`;
  return `<div class="content"><div class="page"><h1>${TABS.find((t) => t[0] === S.tab)[2]}</h1><div class="card note info">${ic("info")}<div>Not part of this mockup. Open <strong>Intel</strong> for the new page and map.</div></div></div></div>`;
}
function appHtml() {
  const C = cls(), bad = findings().filter((f) => f.status === "open").length;
  const body = S.tab === "intel" ? intelHtml() : otherTab();
  // Details open over the page where there's no room beside it, and always over Collect, so closing them leaves you where you were.
  const pop = !S.sheet && S.tab === "intel" && S.force === "live" && S.sel && (["collect", "timeline", "analysis"].includes(S.sub) || (S.sub === "all" && !sidePane()));
  const over = `${pop ? `<div class="scrim${render.sel === S.sel ? " still" : ""}" data-act="closeSel"><div class="sheet" id="selsheet" role="dialog" aria-label="Details"><div class="grab"></div>${detail()}</div></div>` : ""}${sheetHtml()}<div class="toasts" id="toasts" aria-live="polite">${toastsHtml()}</div>`;
  const ds = `data-width="${C.width}" data-height="${C.height}" data-nav="${C.nav}" data-panes="${C.panes}"`;
  if (C.nav === "bottom") return `<div class="app" ${ds}><div class="main"><header class="appbar"><span class="icon-btn">${ic("chevronLeft")}</span><span class="ttl">Birchwood Dental</span><span class="icon-btn">${ic("gear")}</span></header>${body}<nav class="tabbar" aria-label="Project">${TABS.map(([v, i, l]) => `<button class="tab ${S.tab === v ? "on" : ""}" data-act="tab" data-v="${v}"><span class="pill">${ic(i)}${v === "findings" ? `<span class="dot-count">${bad}</span>` : ""}</span><span>${l}</span></button>`).join("")}</nav></div>${over}</div>`;
  return `<div class="app" ${ds}><aside class="side ${C.nav === "rail" ? "rail" : ""}"><button class="proj-switch" data-act="stub" data-t="Switches project"><span class="logo">${ic("layers")}</span><span class="txt grow"><strong>Birchwood Dental</strong><span class="sub">Client</span></span></button><nav class="side-group" aria-label="Project">${TABS.map(([v, i, l]) => `<button class="nav-item ${S.tab === v ? "on" : ""}" title="${l}" data-act="tab" data-v="${v}">${ic(i)}<span>${l}</span>${v === "findings" ? `<span class="count">${bad}</span>` : ""}</button>`).join("")}</nav></aside><div class="main">${body}</div>${over}</div>`;
}
const toastsHtml = () => S.toasts.map((t) => `<div class="toast">${ic("check")}${esc(t.text)}${t.undo ? `<button class="link" data-act="undo">Undo</button>` : ""}</div>`).join("");
const drawToasts = () => { const t = document.getElementById("toasts"); if (t) t.innerHTML = toastsHtml(); };

function sheetHtml() {
  const s = S.sheet;
  if (!s) return "";
  const wrap = (t, b) => `<div class="scrim${document.querySelector(".scrim") ? " still" : ""}" data-act="closeSheet"><div class="sheet" role="dialog" aria-label="${t}"><div class="grab"></div><div class="d-head"><h2 class="grow">${t}</h2><button class="icon-btn" aria-label="Close" data-act="closeSheet">${ic("close")}</button></div>${b}</div></div>`;
  if (s.k === "read") return readPage(s);
  if (s.k === "find") return findPage(s);
  if (s.k === "traffic") return trafficPage(s);
  if (s.k === "schedules") return schedPage();
  if (s.k === "who") return whoPage(s);
  if (s.k === "leaks") return leaksPage();
  if (s.k === "leave") return leavePage(s);
  if (s.k === "check") return checkPage(s);
  if (s.k === "item") return fullPage("Details", `<div class="bigitem">${detail()}</div>`);
  if (s.k === "rules" || s.k === "save") return collectSheet(s, wrap);
  if (s.k === "add") return wrap("Add to the map", `<p>${s.from ? `It will be connected to <strong>${esc(title(node(s.from)))}</strong>.` : "For things scans can't see, or that aren't there yet."}</p><div class="addgrid">${ADDABLE.filter((k) => !s.from || k !== "note").map((k) => `<button data-act="add" data-v="${k}">${avatar({ kind: k }, 44)}<span>${KINDS[k][0]}</span></button>`).join("")}</div>`);
  if (s.k === "run") return wrap(TOOLS[s.t][0], `<p>${s.w}</p><p>Opens the saved run in History with its full results. If that run has been cleared from History, the facts stay here.</p><div class="actions">${s.t === "you" ? "" : `<button class="btn" data-act="schedules" data-t="${s.t}">${ic("clock")} Schedule it</button>`}<button class="btn" data-act="closeSheet">Done</button></div>`);
  return wrap("Export", `<div class="card flush inner">${[["image", "Picture (PNG)", "For a report or a chat"], ["pencil", "Editable diagram (draw.io)", "Opens in diagrams.net and Lucidchart"], ["path", "Drawing (SVG)", "Sharp at any size"], ["list", "Everything as a table (CSV)", "One row per item, with its sources"]].map(([i, t, d]) => `<button class="list-row" data-act="export" data-t="${t}"><span class="ticon">${ic(i)}</span><span class="txt"><strong>${t}</strong><span class="sub">${d}</span></span></button>`).join("")}</div>
    <label class="opt"><span class="txt"><strong>Put the map in the project's report</strong><span class="sub">As it looks now</span></span><input class="switch" type="checkbox" checked></label><label class="opt"><span class="txt"><strong>Hide addresses and people's names</strong><span class="sub">For sharing outside the team</span></span><input class="switch" type="checkbox"></label>`);
}
function barHtml() {
  const seg = (k, cur, o) => `<div class="seg" role="group">${o.map(([v, l]) => `<button class="${cur === v ? "on" : ""}" data-act="mk" data-k="${k}" data-v="${v}">${l}</button>`).join("")}</div>`;
  const tag = `<strong>FluidNettest</strong><span class="mk-tag">Mockup · draft 18</span>`;
  if (!wide() && !S.mkOpen) return `<div class="mk-bar">${tag}<button class="btn sm" style="margin-left:auto" data-act="mkToggle">Options</button></div>`;
  return `<div class="mk-bar">${tag}${wide() ? `<span class="mk-group">Screen ${seg("size", S.size, SIZES)}</span>` : `<button class="btn sm" style="margin-left:auto" data-act="mkToggle">Done</button>`}<span class="mk-group">State ${seg("force", S.force, [["live", "Live"], ["loading", "Loading"], ["empty", "Empty"], ["error", "Error"]])}</span><span class="mk-group">Theme ${seg("theme", S.theme, [["light", "Light"], ["dark", "Dark"]])}</span><button class="btn sm" data-act="mk" data-k="reset">Reset</button></div>`;
}
const helpHtml = () => `<aside class="mk-help"><h3>New in draft 18</h3><ol><li><b>More tools on Schedules</b>: Ping, Channel advisor, Bluetooth scanner, Speed test and the VPN and DNS leak test.</li><li><b>Schedules</b>, in Everything under Keep it in order, keeps everything up to date with one switch. Any tool can have its own times or stay off. You also get there from Tools, Collect, Findings and any result.</li><li><b>Unusual traffic</b>, in Everything under Keep it in order and in Tools, shows signs of trouble from packet capture. Tap <b>Watch</b> to see a new one arrive.</li><li><b>Lines go around things</b>, also while you drag, and <b>Tidy up</b> leaves room for them.</li><li><b>Auto layout</b>, next to Tidy up, puts everything where the app would. Your items and lines stay, and you can undo it.</li><li><b>Undo and redo</b> are kept after you close the page, up to 1,000 steps.</li><li><b>Timeline</b> shows what was found, what changed and what went wrong, day by day.</li><li><b>Analysis</b> has what's worth knowing, possible findings, tools that disagree and what's not looked at yet.</li><li><b>Findings</b> lists every problem with its fix, its proof and who fixes it.</li></ol><details><summary>Earlier drafts</summary><ol><li><b>Keep it in order</b> in Everything has <b>Who has what</b>, <b>What's leaking</b> and <b>Someone leaving</b>.</li><li><b>Everything</b> opens on the full picture: six areas, what to fix first and what to check. Tap an area to see only that.</li><li><b>To check</b> turns every assumption into a yes or no question. People and files are never assumed, only how they connect.</li><li><b>Details</b> are grouped, and each connection says how we know. The corner arrows open them full page.</li><li><b>Save something you found</b> now takes notes and any files: photos, video, sound, emails or documents.</li><li><b>Find accounts by name</b> in Collect searches a person or username on social networks. It's also in a person's details.</li><li><b>Read a file</b> in Collect is a full-screen page, and takes photos, emails and other files as well as documents.</li><li><b>The map starts locked.</b> Dragging only moves your view, and a tap shows details. <b>Edit map</b> lets you move, connect and delete. <b>Lock map</b> locks it again.</li><li><b>Save something you found</b> can belong to anything, also something not listed. It opens its details over Collect. Close them and you're back where you were.</li><li><b>Tidy up</b> keeps your arrangement. It only straightens rows and moves overlapping things apart. To start over, use <b>Auto layout</b>.</li></ol></details><h3 style="margin-top:12px">Also new</h3><ol><li><b>Social accounts</b>, email addresses, the company, its offices, vehicles and technology are on the map and in Everything.</li><li><b>Collect</b> is clickable: tap <b>Collect all</b>, or one thing to look for.</li><li>Under <b>What it can find</b>, tap a card to see what's there.</li><li><b>Save something you found</b> adds an account or anything else by hand.</li><li>Tap <b>Birchwood Dental</b> on the map to see everything tied to the company.</li></ol><h3 style="margin-top:12px">While editing the map</h3><ol><li><b>Drag anything</b>, any time. <b>Grid</b> turns snapping on or off.</li><li>Tap an item, then drag from a blue <b>+</b> to connect it.</li><li>Tap a line to move its ends or delete it.</li><li><b>Show</b> picks what's on the map.</li></ol></aside>`;

function scale() { return Math.min(1, Math.max(320, innerWidth - 48 - (innerWidth > 1500 ? 330 : 0)) / S.fw, Math.max(420, innerHeight - 130) / S.fh); }
function render() {
  keepSoon();
  avN = 0;
  const ae = document.activeElement, foc = ae?.id ? [ae.id, ae.selectionStart, ae.selectionEnd] : ae?.dataset?.n ? ["n:" + ae.dataset.n] : null;
  const keep = ["content", "insp", "fpbody"].map((id) => [id, document.getElementById(id)?.scrollTop || 0]), key = S.tab + S.sub + S.filter + (S.tkind || "") + (S.sheet?.k || ""), selKey = S.sel;
  const oldSheet = document.querySelector(".msheet, #selsheet")?.scrollTop || 0;
  document.documentElement.dataset.theme = S.theme;
  document.body.classList.toggle("narrow", !wide());
  const inner = phone() ? `<div class="full"><div class="screen">${appHtml()}</div></div>` : `<div class="window">${appHtml()}</div>`;
  if (!wide()) root.innerHTML = barHtml() + `<div class="full"><div class="screen">${appHtml()}</div></div>`;
  else { const k = scale(); root.innerHTML = barHtml() + `<div class="mk-stage"><div class="mk-framebox"><div class="mk-frame-wrap" style="width:${Math.round(S.fw * k)}px;height:${Math.round(S.fh * k)}px"><div class="mk-frame" style="width:${S.fw}px;height:${S.fh}px;transform:scale(${k})">${inner}</div><span class="mk-handle" title="Drag to resize"></span></div><div class="mk-size"><strong>${S.fw} × ${S.fh}</strong>${k < 1 ? ` · shown at ${Math.round(k * 100)}%` : ""}</div></div>${helpHtml()}</div>`; }
  if (render.key === key) for (const [id, t] of keep) { const el = document.getElementById(id); if (el && (id !== "insp" || render.sel === selKey)) el.scrollTop = t; }
  const ms = document.querySelector(".msheet, #selsheet"); if (ms && render.sel === selKey) ms.scrollTop = oldSheet;
  const on = document.querySelector(".subnav .on"), bar = on?.parentElement; if (bar && bar.scrollWidth > bar.clientWidth) bar.scrollLeft = on.offsetLeft - bar.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2;
  drawMap();
  if (foc) { const el = foc[0].startsWith("n:") ? document.querySelector(`[data-n="${foc[0].slice(2)}"]`) : document.getElementById(foc[0]); el?.focus?.({ preventScroll: true }); if (foc[1] != null) try { el.setSelectionRange(foc[1], foc[2]); } catch {} }
  render.key = key; render.sel = selKey;
}

/* ------------------------------------------------------------------ Actions */
function select(id) { if (id !== S.sel) S.rename = false; S.sel = id || null; S.mq = ""; S.pop = false; render(); if (id && S.sub === "map") reveal(id); }
const ACT = {
  ...COLLECT_ACT,
  ...FACT_ACT,
  ...MANAGE_ACT,
  ...INSIGHT_ACT,
  ...TRAFFIC_ACT,
  ...SCHED_ACT,
  mk(d) {
    if (d.k === "reset") { D = SEED(); S.fst = S.fq = S.tkind = ""; S.fsel = S.ans = null; S.watching = false; past = []; future = []; Object.assign(S, { sel: null, locked: true, grid: true, pop: false, rename: false, force: "live", q: "", mq: "", filter: "home", by: "", group: "kind", net: true, web: true, people: true, social: true, company: true, problems: true, allLinks: false, run: null, more: false, consent: [], cats: { infrastructure: true, organization: true, staffWork: true, staffPersonal: false, finance: true, vehicles: true }, log: [["Today, 21:12", "Work addresses in known breaches", "1 address in 2 breaches", true], ["Today, 21:10", "Links on birchwood-dental.example", "4 company pages linked", true], ["Today, 21:10", "Personal accounts", "Off in the rules", false], ["Today, 21:02", "Pages of www.birchwood-dental.example", "14 pages, 3 addresses, 1 file", true], ["Today, 20:39", "birchwood-ortho.example", "Outside the scope. Saved as a lead, not touched", false]], view: null, sheet: null, toasts: [], tab: "intel", sub: "map", updated: "20:31" }); }
    else if (d.k === "size") { const z = SIZES.find((x) => x[0] === d.v); S.size = d.v; S.fw = z[2]; S.fh = z[3]; S.view = null; }
    else { S[d.k] = d.v; S.sel = null; S.view = null; }
    render();
  },
  mkToggle() { S.mkOpen = !S.mkOpen; render(); },
  tab(d) { S.tab = d.v; S.fsel = null; S.sel = null; S.view = null; render(); },
  closeSel() { select(null); },
  sub(d) { if (["collect", "timeline", "analysis"].includes(d.v) || !sidePane()) S.sel = d.v === "map" && S.sub === "all" ? S.sel : null; S.sub = d.v; S.pop = false; S.view = null; render(); if (d.v === "map" && S.sel) reveal(S.sel); },
  openMap() { S.tab = "intel"; S.sub = "map"; S.view = null; render(); },
  sel(d) { select(d.id); },
  set(d) { S[d.k] = d.v; render(); },
  toggle(d) { S[d.k] = !S[d.k]; S.sel = null; if (["net", "web", "people"].includes(d.k)) S.view = null; render(); },
  onMap(d) { S.sheet = null; S.tab = "intel"; S.sub = "map"; S.view = null; S.sel = null; S.net = S.web = S.people = S.social = S.company = true; D.hidden = D.hidden.filter((x) => x !== d.id); render(); select(d.id); },
  dismiss(d) { change(() => D.dismissed.push(d.id)); render(); },
  clearFilters() { S.q = ""; S.filter = "home"; S.by = ""; render(); },
  live() { S.force = "live"; S.view = null; render(); },
  lock() { S.locked = !S.locked; S.rename = false; render(); if (S.sel && S.sub === "map") reveal(S.sel); },
  grid() { S.grid = !S.grid; render(); },
  pop() { S.pop = !S.pop; render(); },
  rename() { S.rename = !S.rename; render(); if (S.rename) document.getElementById("nname")?.select(); },
  cut() { const c = conn(S.sel); if (!c) return; const t = c.link ? "Line deleted" : c.xs[0].kind === "person" ? `${title(c.xs[0])} reports to nobody now` : `${c.box ? c.box.label : title(c.xs[0])} disconnected`; S.sel = null; change(() => cut(c), t); },
  undo, redo,
  tidy() {
    const was = JSON.stringify(arr());
    if (!arr()) return;
    // One pass can bring new neighbors together, so repeat until nothing moves.
    change(() => { for (let i = 0, last = ""; i < 6 && last !== JSON.stringify(arr()); i++) { last = JSON.stringify(arr()); tidyUp(); M = computeMap(S.view?.tall ?? phone()); } });
    if (JSON.stringify(arr()) === was) { noChange(); return toast("Already lined up"); }
    toast("Lined up, close to where you put things", true);
  },
  startOver() { S.pop = false; change(() => { delete D.pos[arrKey(S.view?.tall ?? phone())]; S.view = null; }, "The app's own layout. Your items and lines stayed."); },
  zoom(d) { zoomBy(+d.f); }, fit() { fit(); },
  addSheet() { S.sheet = { k: "add" }; render(); },
  share() { S.sheet = { k: "share" }; render(); },
  run(d) { S.sheet = { k: "run", t: d.t, w: d.w, back: backHere() }; render(); },
  closeSheet() { popSheet(); render(); },
  export(d) { S.sheet = null; toast(`Mockup only: this would save “${d.t}”`); },
  stub(d) { toast(d.t); },
  add(d) {
    const from = S.sheet?.from, at = S.sheet?.at;
    const n = { id: "n" + Date.now(), kind: d.v, name: "", room: "", how: "sure", own: true, from: [["you", "Just now", []]] };
    if (from) n.via = undefined;
    else if (layerOf(n) === "net") { const s = node(S.sel); n.via = s && INFRA.includes(s.kind) && s.id !== "inet" ? s.id : "rt"; }
    if (!from && d.v === "person" && node(S.sel)?.kind === "person") n.via = S.sel;
    Object.assign(S, { sheet: null, rename: true, sel: n.id, tab: "intel", net: true, web: true, people: true, social: true, company: true });
    const el = document.getElementById("map"), v = S.view;
    change(() => {
      D.nodes.push(n);
      if (n.kind === "note") n.name = "New note";
      // Dropped on an empty spot, or a note: it goes exactly there. Anything else finds its place in the tree.
      if (el && v && (at || n.kind === "note")) freeze().n[n.id] = at || { x: snap((el.clientWidth / 2 - v.x) / v.k), y: snap((el.clientHeight / 3 - v.y) / v.k) };
      if (from) { join(n.id, from); S.sel = n.id; }
    }, `${KINDS[d.v][0]} added`);
    if (S.sub === "map") reveal(n.id);
    document.getElementById("nname")?.select();
  },
  addSwitch() {
    const id = "sw" + Date.now();
    change(() => {
      // In your own arrangement, everything below the router moves down to make room for it.
      for (const m of Object.values(D.pos)) { const r = m.n.rt; if (!r) continue; for (const p of [...Object.values(m.n), ...Object.values(m.b)]) if (p !== r && p.y > r.y + 36) p.y += 126; m.n[id] = { x: r.x, y: r.y + 126 }; }
      D.nodes.push({ id, kind: "switch", name: "Switch", via: "rt", how: "sure", own: true, room: "", from: [["you", "Just now", []]] }); setVia(D.nodes.filter((n) => n.via === "rt" && n.how === "guess" && !n.own && n.kind !== "phone" && n.id !== id).map((n) => n.id), id, "guess"); S.sel = null; if (!arr()) S.view = null; }, "Switch added between the router and its cabled devices");
  },
  unhide() { change(() => (D.hidden = [])); render(); },
  hide() { S.sheet = null; const id = S.sel, n = node(id); S.sel = null; change(() => D.hidden.push(id), `${title(n)} hidden from the map`); },
  delNode() { S.sheet = null; const id = S.sel, n = node(id); S.sel = null; change(() => { for (const c of D.nodes) if (c.via === id) c.via = n.via; D.nodes = D.nodes.filter((x) => x.id !== id); D.links = D.links.filter((l) => l.a !== id && l.b !== id); for (const a of Object.values(D.pos)) delete a.n[id]; }, `${title(n)} deleted`); },
  how(d) { const xs = selected(); if (xs.every((x) => x.how === d.v)) return; change(() => xs.forEach((x) => { keepAuto(x); x.how = d.v; }), `Marked as ${howText[d.v].toLowerCase()} by you`); },
  auto() { const xs = selected(), group = S.sel.startsWith("g:"); change(() => xs.forEach((x) => { if (!x.auto) return; const a = x.auto; x.how = a.how; if (x.a) Object.assign(x, { label: a.label, a: a.a, b: a.b, why: a.why }); else { x.via = a.via; const m = arr(); if (m && !INFRA.includes(x.kind)) delete m.n[x.id]; } delete x.auto; delete x.own; }), "Back to what the tools found"); if (group) { S.sel = null; render(); } },
  update() {
    S.updating = true; render();
    setTimeout(() => {
      S.updating = false; S.updated = "just now";
      if (node("new1")) return toast("Nothing new. Your changes stayed.");
      D.nodes.push(structuredClone(NEW_DEVICE)); if (!arr()) S.view = null;
      toast("1 new device added. Your changes stayed.");
    }, 1400);
  },
};
root.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el || el.disabled) return;
  if (el.classList.contains("scrim") && e.target !== el) return;
  ACT[el.dataset.act]?.(el.dataset, el);
});
let typing = null;
function bind(e) {
  if (e.target.dataset.ts) return schedBind(e);
  const el = e.target, k = el.dataset?.bind, w = el.dataset?.sw;
  if (w && e.type === "change") { S[w] = el.checked; S.sel = null; if (w !== "problems" && w !== "allLinks" && !arr()) S.view = null; return render(); }
  if (el.dataset?.mg) return e.type === "change" ? manageBind(el) : undefined;
  if (el.dataset?.cat && e.type === "change") { S.cats[el.dataset.cat] = el.checked; return render(); }
  if (el.dataset?.consent && e.type === "change") { S.consent = S.consent.filter((x) => x !== el.dataset.consent); if (el.checked) S.consent.push(el.dataset.consent); return render(); }
  if (el.dataset?.f && S.sheet?.f) { S.sheet.f[el.dataset.f] = el.type === "checkbox" ? el.checked : el.value; if (e.type === "change" && (el.tagName === "SELECT" || el.type === "checkbox")) { S.sheet.err = ""; if (S.sheet.k === "find" && el.dataset.f === "of") Object.assign(S.sheet, { ran: "", rows: {}, f: { of: el.value, q: node(el.value).name } }); render(); } return; }
  if (!k) return;
  const v = el.value;
  if (["q", "mq", "by", "group", "fq"].includes(k)) { S[k] = v; if (k === "mq") { S.sel = null; if (e.type === "input") drawMap(); return; } if (k === "group" && S.sub === "map") S.view = null; return render(); }
  if (k === "nvia") {
    if (e.type !== "change") return;
    const g = selected().map((x) => x.id);
    if (g.length > 1 || S.sel.startsWith("t:")) S.sel = null;
    const boss = node(g[0]).kind === "person";
    return change(() => setVia(g, v), v ? `${boss ? "Now reports to" : "Now connected through"} ${title(node(v))}` : boss ? "Reports to nobody" : "Not connected to anything");
  }
  if (["la", "lb", "njoin"].includes(k)) {
    if (e.type !== "change" || !v) return;
    let t = "";
    change(() => (t = k === "njoin" ? join(S.sel, v) : moveEnd(conn(S.sel), k === "la" ? "s" : "e", v)));
    return t ? toast(t, true) : (noChange(), render());
  }
  // One undo step for a whole edit of a field, not one per letter.
  const n = node(S.sel), l = linkOf(S.sel), put = () => { if (k === "llabel") { keepAuto(l); l.label = v; } else if (n) n[{ nname: "name", nkind: "kind", nip: "ip", nroom: "room", nrole: "sub" }[k]] = v; };
  if (typing !== S.sel + k) { typing = S.sel + k; change(put); } else put();
  if (e.type === "change") { typing = null; renderAfterPress(); } else drawMap();
}
// Leaving a field by pressing a button must not redraw that button before its click arrives.
let pressed = false;
addEventListener("pointerdown", () => (pressed = true), true);
for (const t of ["pointerup", "pointercancel"]) addEventListener(t, () => setTimeout(() => (pressed = false)), true);
function renderAfterPress() { if (pressed) setTimeout(renderAfterPress, 30); else render(); }
root.addEventListener("input", bind);
root.addEventListener("change", bind);

/* Pointer: drag an item, a group, a line's end or a new line; drag the background to pan; pinch or wheel to zoom. */
const pts = new Map();
let drag = null;
const k0 = () => { const el = document.getElementById("map"), r = el.getBoundingClientRect(); return { r, f: r.width / el.clientWidth }; };
const world = (e) => { const { r, f } = k0(); return { x: ((e.clientX - r.left) / f - S.view.x) / S.view.k, y: ((e.clientY - r.top) / f - S.view.y) / S.view.k }; };
/** The item under a point; anywhere on its picture or name counts. */
const under = (p, not) => D.nodes.filter((n) => n.id !== not && n.kind !== "note" && M.pos[n.id]).map((n) => [n.id, Math.hypot(M.pos[n.id].x - p.x, M.pos[n.id].y + 12 - p.y)]).filter((x) => x[1] < 48).sort((a, b) => a[1] - b[1])[0]?.[0];
root.addEventListener("pointerdown", (e) => {
  if (e.target.classList.contains("mk-handle")) { drag = { frame: true, x: e.clientX, y: e.clientY, w: S.fw, h: S.fh, s: scale() }; return; }
  const svg = e.target.closest?.("#map");
  if (!svg || e.button) return;
  try { svg.setPointerCapture(e.pointerId); } catch {}
  pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 2) { if (drag?.before) { D = JSON.parse(drag.before); drawMap(); } const [a, b] = [...pts.values()]; drag = { pinch: Math.hypot(a[0] - b[0], a[1] - b[1]) }; return; }
  const at = (k) => e.target.closest(`[data-${k}]`)?.dataset[k];
  const n = at("n"), g = at("g"), touch = e.pointerType === "touch";
  drag = { x: e.clientX, y: e.clientY, touch, f: k0().f, v: { ...S.view }, n, line: at("l"), g, pull: at("pull"), end: at("end"), bin: at("bin"), p0: world(e),
    // With a finger, a group moves by its title bar, so you can still slide the map from inside a group.
    hold: S.locked ? null : n || (g && (!touch || at("grip")) ? g : null), moved: false };
});
addEventListener("pointermove", (e) => {
  if (!drag) return;
  if (drag.frame) { S.size = ""; S.fw = Math.round(Math.max(320, drag.w + (e.clientX - drag.x) / drag.s)); S.fh = Math.round(Math.max(300, drag.h + (e.clientY - drag.y) / drag.s)); S.view = null; return render(); }
  if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (drag.pinch) { if (pts.size < 2) return; const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), { r, f } = k0(); zoomBy(d / drag.pinch, ((a[0] + b[0]) / 2 - r.left) / f, ((a[1] + b[1]) / 2 - r.top) / f); drag.pinch = d; return; }
  const dx = (e.clientX - drag.x) / drag.f, dy = (e.clientY - drag.y) / drag.f;
  if (!drag.moved && Math.hypot(dx, dy) < (drag.touch ? 9 : 4)) return;
  if (drag.bin) return;
  if (drag.pull || drag.end) {
    drag.moved = true;
    const p = world(e), c = drag.end && conn(S.sel), l = c && lineAt(S.sel), from = drag.pull ? [M.pos[drag.pull].x, M.pos[drag.pull].y] : drag.end === "s" ? l.e : l.s;
    drag.over = under(p, drag.pull || (c.link ? (drag.end === "s" ? c.b : c.a) : drag.end === "s" ? c.b : c.a));
    drag.at = p;
    const w = document.getElementById("world"), q = drag.over ? M.pos[drag.over] : p;
    w.querySelectorAll(".drop").forEach((x) => x.classList.remove("drop"));
    w.querySelectorAll(".dim").forEach((x) => x.classList.remove("dim"));
    if (drag.over) w.querySelector(`[data-n="${drag.over}"]`)?.classList.add("drop");
    let t = document.getElementById("wire");
    if (!t) { t = document.createElementNS("http://www.w3.org/2000/svg", "path"); t.id = "wire"; w.prepend(t); w.append(t); }
    t.setAttribute("d", `M${from.join(" ")}L${q.x} ${q.y}`);
    return;
  }
  if (!drag.hold) { drag.moved = true; S.view.x = drag.v.x + dx; S.view.y = drag.v.y + dy; return applyView(); }
  if (!drag.moved) {
    drag.moved = true;
    drag.before = JSON.stringify(D);
    const b = M.boxes.find((x) => x.key === drag.hold);
    drag.from = b ? { x: b.x, y: b.y } : { ...M.pos[drag.hold] };
    // Where its group is, to be able to put it back in.
    const home = !b && M.inBox.get(drag.hold);
    drag.home = home ? { x: home.x, y: home.y, w: home.w, h: home.h } : null;
    freeze();
    document.getElementById("map").classList.add("moving");
  }
  const a = arr(), q = { x: snap(drag.from.x + dx / S.view.k, e.altKey), y: snap(drag.from.y + dy / S.view.k, e.altKey) };
  q.m = 1; // put there by hand: Tidy up leaves it about here
  if (drag.n) a.n[drag.n] = q; else a.b[drag.hold] = q;
  drawMap();
});
function reorder(id, p) {
  delete arr().n[id];
  M = computeMap(S.view.tall);
  const near = M.inBox.get(id).ids.map((x) => [x, Math.hypot(M.pos[x].x - p.x, M.pos[x].y - p.y)]).sort((a, b) => a[1] - b[1])[0][0];
  if (near === id) return;
  const i = D.nodes.findIndex((n) => n.id === id), after = i < D.nodes.findIndex((n) => n.id === near), [n] = D.nodes.splice(i, 1);
  D.nodes.splice(D.nodes.findIndex((x) => x.id === near) + (after ? 1 : 0), 0, n);
}
function up(e) {
  pts.delete(e.pointerId);
  const d = drag;
  drag = null;
  document.getElementById("map")?.classList.remove("moving");
  if (!d || d.frame || d.pinch || e.type === "pointercancel") { if (d?.before) D = JSON.parse(d.before); if (d && !d.frame && !d.pinch) drawMap(); return; }
  if (!d.moved) {
    if (d.bin) return ACT.cut();
    if (d.pull || d.end || (e.type === "pointerup" && !d.n && !d.line && !d.g && !e.target.closest?.("#map"))) return;
    if (d.n) return select(S.sel === d.n ? null : d.n);
    return select(d.line || d.g || null);
  }
  if (d.pull) {
    if (d.over) { let t = ""; change(() => (t = join(d.pull, d.over))); return toast(t, true); }
    S.sheet = { k: "add", from: d.pull, at: { x: snap(d.at.x), y: snap(d.at.y) } };
    return render();
  }
  if (d.end) {
    if (!d.over) { drawMap(); return toast("Drop the end on an item to move the line there"); }
    let t = "";
    change(() => (t = moveEnd(conn(S.sel), d.end, d.over)));
    if (!t) { noChange(); return drawMap(); }
    tidySel();
    return toast(t, true);
  }
  if (d.before) {
    // Dropped back inside its own group: it takes the nearest place in it.
    if (d.n && d.home && !INFRA.includes(node(d.n).kind)) { const p = arr().n[d.n]; if (p.x > d.home.x && p.x < d.home.x + d.home.w && p.y > d.home.y && p.y < d.home.y + d.home.h) reorder(d.n, p); }
    past.push(d.before); future = [];
    render();
  }
}
addEventListener("pointerup", up);
addEventListener("pointercancel", up);
root.addEventListener("wheel", (e) => { if (!e.target.closest("#map")) return; e.preventDefault(); const { r, f } = k0(); zoomBy(Math.exp(-e.deltaY * .0015), (e.clientX - r.left) / f, (e.clientY - r.top) / f); }, { passive: false });

addEventListener("keydown", (e) => {
  const field = /INPUT|SELECT|TEXTAREA/.test(e.target.tagName), onMap = S.tab === "intel" && S.sub === "map";
  if (e.key === "Escape") { if (S.sheet) popSheet(); else if (S.pop) S.pop = false; else if (S.mq) S.mq = ""; else S.sel = null; return render(); }
  if (e.key === "Enter" && e.target.id === "f-q") { e.preventDefault(); return ACT.findRun(); }
  if (field) return;
  const n = e.target.dataset?.n;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); return e.shiftKey ? redo() : undo(); }
  if (n && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); return select(n); }
  if (e.key === "/") { const q = document.getElementById("mq") || document.getElementById("q"); if (q) { e.preventDefault(); q.focus(); } return; }
  if (!onMap || e.ctrlKey || e.metaKey) return;
  if (e.key === "f") return fit();
  if (e.key === "e") return ACT.lock();
  if (e.key === "+" || e.key === "=") return zoomBy(1.25);
  if (e.key === "-") return zoomBy(.8);
  if (S.locked) return;
  if (e.key === "g") return ACT.grid();
  if ((e.key === "Delete" || e.key === "Backspace") && S.sel) { const x = node(S.sel); if (conn(S.sel)) ACT.cut(); else if (x && mine(x)) ACT.delNode(); else if (x && x.id !== "inet") ACT.hide(); return; }
  const step = { ArrowLeft: [-18, 0], ArrowRight: [18, 0], ArrowUp: [0, -18], ArrowDown: [0, 18] }[e.key];
  if (step && (n || node(S.sel))) { e.preventDefault(); const id = n || S.sel, p = M.pos[id]; if (!p) return; change(() => (freeze().n[id] = { x: snap(p.x + step[0]), y: snap(p.y + step[1]), m: 1 })); render(); }
});
addEventListener("resize", () => { const s = frame().join() + innerWidth + innerHeight; if (s !== S.lastSize) { S.lastSize = s; S.view = null; render(); } });

bringBack();
render();
