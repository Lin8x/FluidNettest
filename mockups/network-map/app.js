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
  tab: "intel", sub: "map", sel: null, edit: false, connect: null, web: true, people: true, problems: true, allLinks: false,
  group: "kind", q: "", mq: "", filter: "all", by: "", sort: "kind", sheet: null, toasts: [], view: null, updating: false, updated: "20:31", mkOpen: false, lastSize: "",
};
let D = SEED();
let past = [], future = [];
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
const worst = (n) => ["critical", "high", "medium", "low"].find((s) => (n.problems || []).some((p) => p[0] === s));

/** Every change to the map or its items goes through here, so it can be undone. */
function change(fn, text) {
  past.push(JSON.stringify(D));
  if (past.length > 60) past.shift();
  future = [];
  fn();
  if (text) toast(text, true);
}
function undo() { if (!past.length) return; future.push(JSON.stringify(D)); D = JSON.parse(past.pop()); tidySel(); render(); }
function redo() { if (!future.length) return; past.push(JSON.stringify(D)); D = JSON.parse(future.pop()); tidySel(); render(); }
const tidySel = () => { if (S.sel && !node(S.sel) && !linkOf(S.sel) && !S.sel.startsWith("g:")) S.sel = null; };
function toast(text, withUndo = false) {
  const t = { text, undo: withUndo };
  S.toasts = [t];
  render();
  setTimeout(() => { S.toasts = S.toasts.filter((x) => x !== t); drawToasts(); }, withUndo ? 5000 : 3000);
}

/* ------------------------------------------------------------------ Map layout */
const CW = 108, CH = 96, PAD = 12, HEAD = 28;
const shown = (n) => !D.hidden.includes(n.id) && (layerOf(n) === "web" ? S.web : layerOf(n) === "people" ? S.people : layerOf(n) === "net" ? S.net : true);
/** The nearest thing above it that's on the map. */
function parentOf(n) {
  let p = node(n.via);
  for (let i = 0; p && !shown(p) && i < 20; i++) p = node(p.via);
  return p && shown(p) ? p : null;
}
const groupTitle = (n) => (S.group === "room" ? n.room || "No room yet" : KINDS[n.kind][4] || "Other");

function computeMap(tall) {
  const pos = {}, boxes = [], lines = [];
  const placed = D.pos[tall ? "tall" : "wide"];
  const vis = D.nodes.filter(shown);
  const net = vis.filter((n) => layerOf(n) === "net"), docs = vis.filter((n) => n.kind === "doc" && !placed[n.id]);
  const box = (key, label, items, x, y, cols, parent) => {
    const c = Math.min(cols, items.length), w = Math.max(c * CW, 128) + PAD * 2, h = HEAD + Math.ceil(items.length / c) * CH + 8;
    const b = { key, label, x, y, w, h, parent, ids: items.map((n) => n.id) };
    boxes.push(b);
    const inset = (w - c * CW) / 2;
    items.forEach((n, i) => (pos[n.id] = { x: x + inset + (i % c) * CW + CW / 2, y: y + HEAD + Math.floor(i / c) * CH + 28 }));
    return b;
  };
  const kids = (p) => {
    const ch = net.filter((n) => parentOf(n)?.id === p.id && !placed[n.id]);
    const groups = new Map();
    for (const n of ch.filter((x) => !INFRA.includes(x.kind))) { const t = groupTitle(n); groups.set(t, [...(groups.get(t) || []), n]); }
    return { infra: ch.filter((x) => INFRA.includes(x.kind)), groups: [...groups] };
  };
  // Wide: a tree from the internet down, each parent centered over its children.
  const GAP = 22;
  const measure = (p) => {
    const k = kids(p);
    const parts = [
      ...k.groups.map(([t, items]) => ({ w: Math.max(Math.min(2, items.length) * CW, 128) + PAD * 2, put: (x, y) => { const b = box(`g:${p.id}|${t}`, t, items, x, y - 34, 2, p.id); return b.x + b.w / 2; } })),
      ...k.infra.map((c) => { const m = measure(c); return { w: m.w, put: (x, y) => m.put(x, y) }; }),
    ];
    const total = parts.reduce((a, c) => a + c.w, 0) + GAP * Math.max(0, parts.length - 1);
    const w = Math.max(CW + 12, total);
    return { w, put(x, y) {
      let cx = x + (w - total) / 2;
      const mids = parts.map((c) => { const m = c.put(cx, y + 136); cx += c.w + GAP; return m; });
      const mid = mids.length ? (mids[0] + mids.at(-1)) / 2 : x + w / 2;
      pos[p.id] = { x: mid, y };
      return mid;
    } };
  };
  const roots = net.filter((n) => !parentOf(n) && !placed[n.id]);
  const main = roots.filter((n) => INFRA.includes(n.kind)), loose = roots.filter((n) => !INFRA.includes(n.kind));
  const web = vis.filter((n) => layerOf(n) === "web" && !placed[n.id]), people = vis.filter((n) => n.kind === "person" && !placed[n.id]);
  // People are drawn as an org chart: whoever others report to sits above them.
  const orgBox = (x, y) => {
    const RH = 114, under = (p) => people.filter((n) => parentOf(n)?.id === p.id), top = people.filter((n) => !people.includes(parentOf(n)));
    const wide = (p) => Math.max(1, under(p).reduce((a, n) => a + wide(n), 0)), deep = (p) => 1 + Math.max(0, ...under(p).map(deep));
    const cols = top.reduce((a, n) => a + wide(n), 0), w = Math.max(cols * CW, 128) + PAD * 2, h = HEAD + Math.max(...top.map(deep)) * RH - 8;
    const put = (n, left, lvl) => { const c = wide(n); pos[n.id] = { x: left + (c * CW) / 2, y: y + HEAD + 28 + lvl * RH }; let l = left; for (const k of under(n)) { put(k, l, lvl + 1); l += wide(k) * CW; } };
    let l = x + (w - cols * CW) / 2;
    for (const n of top) { put(n, l, 0); l += wide(n) * CW; }
    const b = { key: "g:people", label: "People", x, y, w, h, parent: null, ids: people.map((n) => n.id) };
    boxes.push(b);
    return b;
  };
  if (!tall) {
    let x = 0;
    for (const r of main) { const m = measure(r); const at = pos.inet?.x; m.put(at === undefined ? 0 : x, 0); x += m.w + 40; }
    const cx = pos.inet?.x ?? 0;
    const side = (items) => Math.max(Math.min(3, items.length) * CW, 128) + PAD * 2;
    if (web.length) box("g:web", "Websites and services", web, cx - 120 - side(web), -46, 3, "inet");
    let rx = cx + 120;
    if (people.length) rx += orgBox(rx, -46).w + 22;
    if (docs.length) box("g:docs", "Documents", docs, rx, -46, 1, null);
    if (loose.length) box("g:loose", "Not connected yet", loose, 0, 640, 4, null);
  } else {
    // Narrow: the same tree as an outline, so names stay readable on a phone.
    let y = 0;
    const walk = (p, x) => {
      pos[p.id] = { x, y };
      y += 74;
      const k = kids(p);
      const chain = p.id === "inet" || p.id === "isp";
      for (const [t, items] of k.groups) { y += 8; const b = box(`g:${p.id}|${t}`, t, items, x + 34, y, 2, p.id); y += b.h + 8; }
      for (const c of k.infra) { y += 34; walk(c, chain ? x : x + 66); }
    };
    for (const r of main) { walk(r, 40); y += 40; }
    if (loose.length) y += box("g:loose", "Not connected yet", loose, 0, y, 3, null).h + 24;
    if (web.length) y += box("g:web", "Websites and services", web, 0, y, 3, null).h + 18;
    if (people.length) y += orgBox(0, y).h + 18;
    if (docs.length) box("g:docs", "Documents", docs, 0, y, 3, null);
  }
  // Things you moved by hand stay where you put them.
  for (const [id, p] of Object.entries(placed)) if (node(id) && shown(node(id))) pos[id] = p;
  vis.filter((n) => !pos[n.id]).forEach((n, i) => (pos[n.id] = { x: 40 + i * 90, y: tall ? -150 : -160 }));

  const inBox = new Map(boxes.flatMap((b) => b.ids.map((id) => [id, b])));
  // Lines start under the name, so they never cross it.
  const under = (n) => (node(n).ip || node(n).sub ? 59 : 46);
  const elbow = (p, bx, by) => { const a = pos[p], y0 = a.y + under(p); return tall ? `M${a.x} ${y0}V${by}H${bx}` : `M${a.x} ${y0}V${a.y + 80}H${bx}V${by}`; };
  for (const b of boxes) {
    if (!b.parent || !pos[b.parent]) continue;
    const a = pos[b.parent], ns = b.ids.map(node);
    const how = b.key === "g:web" || ns.every((n) => n.how === "sure") ? "sure" : "guess", own = b.key !== "g:web" && ns.every((n) => n.own);
    const d = b.key === "g:web" ? `M${a.x - 24} ${a.y}H${b.x + b.w}` : tall ? elbow(b.parent, b.x, b.y + 30) : elbow(b.parent, b.x + b.w / 2, b.y);
    lines.push({ sel: b.key, d, how, own, a: b.parent, ids: b.ids });
  }
  for (const n of net) {
    const p = parentOf(n);
    if (!p || inBox.has(n.id)) continue;
    const a = pos[p.id], b = pos[n.id];
    const free = placed[n.id] || placed[p.id];
    const d = free ? `M${a.x} ${a.y}L${b.x} ${b.y}` : tall && a.x !== b.x ? elbow(p.id, b.x - 24, b.y) : elbow(p.id, b.x, b.y - 24);
    lines.push({ sel: `t:${n.id}`, d, how: n.how, own: n.own, a: p.id, ids: [n.id] });
  }
  for (const n of vis.filter((x) => x.kind === "person")) {
    const p = parentOf(n);
    if (!p) continue;
    const a = pos[p.id], b = pos[n.id], y0 = a.y + under(p.id);
    lines.push({ sel: `t:${n.id}`, how: n.how, own: n.own, a: p.id, ids: [n.id], d: placed[n.id] || placed[p.id] ? `M${a.x} ${a.y}L${b.x} ${b.y}` : `M${a.x} ${y0}V${y0 + 14}H${b.x}V${b.y - 24}` });
  }
  const pts = [...Object.values(pos).flatMap((p) => [[p.x - 56, p.y - 32], [p.x + 56, p.y + 62]]), ...boxes.flatMap((b) => [[b.x, b.y], [b.x + b.w, b.y + b.h]])];
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return { pos, boxes, lines, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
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
  if (S.connect) return null;
  if (S.mq.trim()) { const q = S.mq.toLowerCase(); return new Set(D.nodes.filter((n) => searchText(n).includes(q)).map((n) => n.id)); }
  const s = S.sel;
  if (!s) return null;
  const l = linkOf(s);
  if (l) return new Set([l.a, l.b]);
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
  for (const b of M.boxes) o += `<g class="gbox${S.sel === b.key ? " on" : ""}${F && !b.ids.some((i) => F.has(i)) ? " dim" : ""}" data-g="${esc(b.key)}"><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="16"/><text x="${b.x + 14}" y="${b.y + 19}">${esc(b.label)}</text></g>`;
  for (const l of M.lines) o += `<g class="ln ${l.how}${l.own ? " own" : ""}${S.sel === l.sel ? " on" : ""}${F && !(F.has(l.a) && l.ids.some((i) => F.has(i))) ? " dim" : ""}" data-l="${esc(l.sel)}"><path class="hit" d="${l.d}"/><path d="${l.d}"/></g>`;
  const cross = still ? [] : D.links.filter((l) => M.pos[l.a] && M.pos[l.b] && (S.allLinks || S.sel === l.id || S.sel === l.a || S.sel === l.b));
  const tags = [];
  for (const l of cross) {
    const a = M.pos[l.a], b = M.pos[l.b], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const bow = Math.min(60, Math.hypot(a.x - b.x, a.y - b.y) / 5), qx = mx + (Math.abs(a.x - b.x) < 20 ? bow : 0), qy = my - (Math.abs(a.y - b.y) < 20 ? bow : 0);
    const d = `M${a.x} ${a.y}Q${qx} ${qy} ${b.x} ${b.y}`;
    o += `<g class="ln cross ${l.how}${l.own ? " own" : ""}${S.sel === l.id ? " on" : ""}" data-l="${l.id}"><path class="hit" d="${d}"/><path d="${d}"/></g>`;
    if (!S.allLinks || S.sel === l.id || S.sel === l.a || S.sel === l.b) { const w = l.label.length * 6.4 + 16, tx = (a.x + 2 * qx + b.x) / 4, ty = (a.y + 2 * qy + b.y) / 4; tags.push(`<g class="tag" data-l="${l.id}"><rect x="${tx - w / 2}" y="${ty - 11}" width="${w}" height="22" rx="11"/><text x="${tx}" y="${ty + 4}">${esc(l.label)}</text></g>`); }
  }
  for (const n of D.nodes) {
    const p = M.pos[n.id];
    if (!p) continue;
    const w = S.problems && worst(n), on = S.sel === n.id || S.connect === n.id;
    if (n.kind === "note") {
      const lines = (n.name || "Note").match(/.{1,20}(\s|$)|\S{1,20}/g) || ["Note"];
      o += `<g class="nd note${on ? " on" : ""}${dim([n.id])}" data-n="${n.id}" tabindex="0" role="button" aria-label="Note: ${esc(n.name)}"><rect x="${p.x - 66}" y="${p.y - 22}" width="132" height="${lines.length * 16 + 18}" rx="8"/>${lines.map((t, i) => `<text x="${p.x}" y="${p.y - 2 + i * 16}">${esc(t.trim())}</text>`).join("")}</g>`;
      continue;
    }
    const sub = n.ip || n.sub || "";
    o += `<g class="nd${on ? " on" : ""}${dim([n.id])}" data-n="${n.id}" tabindex="${still ? -1 : 0}" role="button" aria-label="${esc(title(n))}, ${kindName(n)}${n.problems ? `, ${n.problems.length} problem${n.problems.length > 1 ? "s" : ""}` : ""}">
      <circle class="ring" cx="${p.x}" cy="${p.y}" r="28"/>${avatarSvg(n, p.x, p.y)}
      <text x="${p.x}" y="${p.y + 39}">${esc(clip(title(n).length > 17 ? n.name : title(n)))}</text><text class="s" x="${p.x}" y="${p.y + 53}">${esc(clip(sub, 18))}</text>
      ${w ? `<g class="bad ${w}"><circle cx="${p.x + 19}" cy="${p.y - 18}" r="9.5"/><text x="${p.x + 19}" y="${p.y - 14}">${n.problems.length}</text></g>` : ""}
      ${mine(n) || D.pos[tall ? "tall" : "wide"][n.id] ? `<g class="mine"><circle cx="${p.x - 19}" cy="${p.y - 18}" r="8.5"/><path transform="translate(${p.x - 24.5} ${p.y - 23.5}) scale(.46)" d="${ICONS.edit}"/></g>` : ""}
      ${n.isNew ? `<g class="new"><rect x="${p.x - 16}" y="${p.y - 36}" width="32" height="15" rx="7.5"/><text x="${p.x}" y="${p.y - 25}">New</text></g>` : ""}</g>`;
  }
  return o + tags.join("");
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
  const el = document.getElementById("map"), l = linkOf(id);
  const p = l ? M?.pos[l.a] : M?.pos[id];
  if (!el || !p) return;
  const v = S.view, x = p.x * v.k + v.x, y = p.y * v.k + v.y, w = el.clientWidth, h = el.clientHeight * (document.querySelector(".msheet") ? .45 : 1);
  if (x < 60) v.x += 60 - x; else if (x > w - 60) v.x -= x - (w - 60);
  if (y < 50) v.y += 50 - y; else if (y > h - 60) v.y -= y - (h - 60);
  applyView();
}

/* ------------------------------------------------------------------ Details (the same panel on both pages) */
const avatar = (n, size = 40) => `<svg class="av" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="v-${n.kind}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${KINDS[n.kind][3][0]}"/><stop offset="1" stop-color="${KINDS[n.kind][3][1]}"/></linearGradient></defs>${avatarSvg(n, 24, 24).replaceAll("#g-", "#v-")}</svg>`;
const howText = { sure: "Confirmed", guess: "Assumed" };
const howChip = (x) => `<span class="how ${x.how}${x.own ? " own" : ""}">${howText[x.how]}${x.own ? " by you" : ""}</span>`;
/** Change how sure a connection is. Works on one line or on a whole group; what the tools said can be restored. */
function surePicker(xs, why) {
  const how = xs.every((x) => x.how === xs[0].how) ? xs[0].how : "", own = xs.every((x) => x.own);
  return `<div class="surebox"><span class="lbl" id="surel">How sure is this?</span><div class="seg-tabs" role="group" aria-labelledby="surel">${[["guess", "Assumed"], ["sure", "Confirmed"]].map(([v, l]) => `<button class="${how === v ? "on" : ""}" aria-pressed="${how === v}" data-act="how" data-v="${v}">${l}</button>`).join("")}</div>
    <span class="small muted">${own ? "You set this, so new scans won't change it." : why}</span>${xs.some((x) => x.auto) ? `<button class="link small" data-act="auto">Go back to what the tools found</button>` : ""}</div>`;
}
const keepAuto = (x) => { if (!x.own) { x.auto = { via: x.via, how: x.how, label: x.label }; x.own = true; } };
/** The connections the open panel is about: a line, one item, or everything in a group. */
const selected = () => (linkOf(S.sel) ? [linkOf(S.sel)] : S.sel?.startsWith("g:") ? M.boxes.find((b) => b.key === S.sel).ids.map(node) : [node(S.sel)]).filter((x) => x && (x.via || x.a));
/** Facts from every tool, one line per fact, with who said it. The newest answer wins; others stay listed. */
function factsOf(n) {
  const m = new Map();
  for (const [t, when, list] of n.from) for (const [k, v] of list) { if (!m.has(k)) m.set(k, []); m.get(k).push({ v, t, when }); }
  return [...m];
}
function detail() {
  const l = linkOf(S.sel), n = node(S.sel);
  if (l) {
    const a = node(l.a), b = node(l.b);
    return `<div class="d-head"><span class="ticon">${ic("link")}</span><div class="grow"><strong>${esc(l.label)}</strong>${howChip(l)}</div>${closeBtn()}</div>
      <div class="ends"><button class="btn sm" data-act="sel" data-id="${a.id}">${esc(title(a))}</button>${ic("chevronDown")}<button class="btn sm" data-act="sel" data-id="${b.id}">${esc(title(b))}</button></div>
      ${l.why ? `<div class="card note info">${ic(TOOLS[l.tool]?.[1] || "info")}<div>${esc(l.why)}</div></div>` : ""}
      ${surePicker([l], l.how === "sure" ? "A tool confirmed this." : "Worked out from other facts, not proven.")}
      ${l.own && !l.auto ? `<label class="lbl" for="llabel">What the line means</label><input class="field" id="llabel" data-bind="llabel" value="${esc(l.label)}">` : ""}
      <button class="btn danger" data-act="delLink">${ic("trash")} Remove this line</button>`;
  }
  if (S.sel?.startsWith("g:")) {
    computeIfNeeded();
    const b = M?.boxes.find((x) => x.key === S.sel);
    if (!b) return "";
    const ns = b.ids.map(node), net = b.parent && b.key !== "g:web";
    return `<div class="d-head"><span class="ticon">${ic("grid")}</span><div class="grow"><strong>${esc(b.label)}</strong><span class="muted small">${ns.length} item${ns.length === 1 ? "" : "s"}</span></div>${closeBtn()}</div>
      ${net ? viaPicker(ns, true) : ""}
      <div class="card flush">${ns.map((x) => rowHtml(x, true)).join("")}</div>`;
  }
  if (!n) return "";
  const net = layerOf(n) === "net", rel = D.links.filter((k) => k.a === n.id || k.b === n.id);
  const kids = D.nodes.filter((x) => x.via === n.id);
  const runs = n.from.filter((f) => f[0] !== "you");
  let o = `<div class="d-head">${avatar(n, 46)}<div class="grow"><strong>${esc(title(n))}</strong><span class="muted small">${kindName(n)}${n.sub ? ` · ${esc(n.sub)}` : ""}${mine(n) ? " · added by you" : ""}</span></div>${closeBtn()}</div>`;
  if (mine(n) || S.edit) {
    o += `<label class="lbl" for="nname">${n.kind === "note" ? "Text" : "Name"}</label><input class="field" id="nname" data-bind="nname" value="${esc(n.name)}" placeholder="${kindName(n)}">`;
    if (n.kind === "person") o += `<label class="lbl" for="nrole">Role</label><input class="field" id="nrole" data-bind="nrole" value="${esc(n.sub)}" placeholder="Not set">`;
    if (net) o += `<label class="lbl" for="nkind">Type</label><select class="field" id="nkind" data-bind="nkind">${Object.keys(KINDS).filter((k) => !LAYER[k] && k !== "internet").map((k) => `<option value="${k}" ${k === n.kind ? "selected" : ""}>${KINDS[k][0]}</option>`).join("")}</select>`;
    if (net && mine(n)) o += `<label class="lbl" for="nip">Address (optional)</label><input class="field mono" id="nip" data-bind="nip" value="${esc(n.ip)}" placeholder="10.20.0.x"><span class="muted small">With an address, later scans fill in the rest and won't add it twice.</span>`;
  }
  if (n.problems) o += `<div class="card flush">${n.problems.map((p) => `<button class="list-row" data-act="stub" data-t="Opens this problem in Findings"><span class="badge sev-${p[0]}">${p[0]}</span><span class="txt"><strong>${esc(p[1])}</strong><span class="sub">${p[2]}</span></span>${ic("chevronRight")}</button>`).join("")}</div>`;
  if ((net && n.id !== "inet") || n.kind === "person") o += viaPicker([n]);
  if (net && n.id !== "inet") o += `<label class="lbl" for="nroom">Room</label><input class="field" id="nroom" data-bind="nroom" list="rooms" value="${esc(n.room)}" placeholder="Not set"><datalist id="rooms">${[...new Set(D.nodes.map((x) => x.room).filter(Boolean))].map((r) => `<option value="${esc(r)}">`).join("")}</datalist>`;
  const F = factsOf(n);
  if (F.length) o += `<h3>What we know</h3><div class="card flush facts">${F.map(([k, v]) => `<div class="fact"><span class="k">${esc(k)}</span><div class="v"><span>${esc(v[0].v)}</span>${v.slice(1).filter((x) => x.v !== v[0].v).map((x) => `<span class="old">${esc(x.v)} · ${TOOLS[x.t][0]}, older</span>`).join("")}<span class="who">${[...new Set(v.map((x) => TOOLS[x.t][0]))].join(", ")}</span></div></div>`).join("")}</div>`;
  if (rel.length || kids.length) o += `<h3>Connected with</h3><div class="card flush">${rel.map((k) => { const x = node(k.a === n.id ? k.b : k.a); return `<button class="list-row slim" data-act="sel" data-id="${k.id}">${avatar(x, 30)}<span class="txt"><strong>${esc(title(x))}</strong><span class="sub">${k.a === n.id ? esc(k.label) : esc(k.label) + " (from there)"} · ${howText[k.how].toLowerCase()}${k.own ? " by you" : ""}</span></span>${ic("chevronRight")}</button>`; }).join("")}${kids.length ? `<div class="fact"><span class="k">${n.kind === "person" ? "Manages" : "Behind it"}</span><div class="v">${n.kind === "person" ? "" : `${kids.length} item${kids.length === 1 ? "" : "s"}: `}${esc(kids.slice(0, 4).map((x) => x.name || kindName(x)).join(", "))}${kids.length > 4 ? "…" : ""}</div></div>` : ""}</div>`;
  if (runs.length) o += `<h3>Where this came from</h3><div class="card flush">${runs.map((f) => `<button class="list-row slim" data-act="run" data-t="${f[0]}" data-w="${f[1]}"><span class="ticon sm">${ic(TOOLS[f[0]][1])}</span><span class="txt"><strong>${TOOLS[f[0]][0]}</strong><span class="sub">${f[1]}</span></span>${ic("chevronRight")}</button>`).join("")}</div>`;
  o += `<div class="row-btns">${S.sub === "all" ? `<button class="btn" data-act="onMap" data-id="${n.id}">${ic("network")} Show on map</button>` : ""}${n.ip && net ? `<button class="btn" data-act="stub" data-t="Starts a port scan of ${esc(n.ip)}">${ic("radar")} Scan</button>` : ""}${net && !INFRA.includes(n.kind) ? `<button class="btn" data-act="stub" data-t="Opens the full device page">Open device</button>` : ""}
    ${mine(n) ? `<button class="btn danger" data-act="delNode">${ic("trash")} Delete</button>` : n.id !== "inet" && S.sub === "map" ? `<button class="btn" data-act="hide">${ic("eye")} Hide from map</button>` : ""}</div>`;
  return o;
}
const closeBtn = () => `<button class="icon-btn" aria-label="Close details" data-act="sel" data-id="">${ic("close")}</button>`;
function computeIfNeeded() { if (!M) M = computeMap(phone()); }
const isBelow = (id, top) => { for (let p = node(id), i = 0; p && i < 30; p = node(p.via), i++) if (p.id === top) return true; return false; };
function viaPicker(ns, many) {
  const via = ns.every((n) => n.via === ns[0].via) ? ns[0].via : "", how = ns.every((n) => n.how === "sure") ? "sure" : "guess";
  const person = ns[0].kind === "person";
  const opts = D.nodes.filter((x) => (person ? x.kind === "person" : INFRA.includes(x.kind)) && !ns.some((n) => isBelow(x.id, n.id)));
  const why = how === "sure" ? ns[0].why || (ns[0].id === "me" ? "Seen by the Wi‑Fi survey." : "Seen in the path to the internet.") : person ? "Guessed from job titles. Correct it if you know better." : "It answers on the same network, but a scan can't see the exact path.";
  return `<label class="lbl" for="nvia">${person ? "Reports to" : "Connects through"}${many ? " (all of them)" : ""}</label><select class="field" id="nvia" data-bind="nvia"><option value="">${person ? "Nobody" : "Nothing yet"}</option>${opts.map((x) => `<option value="${x.id}" ${x.id === via ? "selected" : ""}>${esc(x.name || kindName(x))}</option>`).join("")}</select>${via ? surePicker(ns, why) : ""}`;
}

/* ------------------------------------------------------------------ Everything */
const FILTERS = [["all", "All"], ["net", "Devices"], ["web", "Websites"], ["people", "People and documents"], ["bad", "With problems"], ["mine", "Added by you"]];
const listed = () => D.nodes.filter((n) => n.id !== "inet" && n.kind !== "note");
const inFilter = (n, f) => f === "all" || (f === "bad" ? !!n.problems : f === "mine" ? mine(n) : layerOf(n) === f);
function rowHtml(n, slim) {
  const w = worst(n), tools = [...new Set(n.from.map((f) => f[0]))];
  const f = Object.fromEntries(factsOf(n).map(([k, v]) => [k, v[0].v]));
  const info = [n.ip, f.Maker || n.sub, slim ? "" : f["Open ports"] && f["Open ports"] !== "None" ? f["Open ports"] : f.Role && layerOf(n) === "net" ? f.Role : f["Email protection"] || f.Grade || f["Made on"] && `Made on ${f["Made on"]}`].filter(Boolean).join(" · ");
  return `<button class="list-row ${S.sel === n.id ? "sel" : ""}" data-act="sel" data-id="${n.id}">${avatar(n, slim ? 32 : 40)}<span class="txt"><strong>${esc(title(n))}</strong><span class="sub">${esc(info || kindName(n))}</span></span>
    ${slim ? "" : `<span class="srcs" title="Found by ${esc(tools.map((t) => TOOLS[t][0]).join(", "))}">${tools.slice(0, 4).map((t) => `<i>${ic(TOOLS[t][1])}</i>`).join("")}${tools.length > 4 ? `<b>+${tools.length - 4}</b>` : ""}</span>`}
    ${w ? `<span class="badge sev-${w}">${n.problems.length} ${w}</span>` : ""}${n.isNew ? `<span class="badge newb">New</span>` : ""}${ic("chevronRight")}</button>`;
}
function scrAll() {
  const q = S.q.trim().toLowerCase();
  const all = listed(), rows = all.filter((n) => inFilter(n, S.filter) && (!q || searchText(n).includes(q)) && (!S.by || n.from.some((f) => f[0] === S.by)));
  const groups = new Map();
  const gname = (n) => (S.group === "room" && layerOf(n) === "net" ? n.room || "No room yet" : layerOf(n) === "web" ? "Websites and services" : layerOf(n) === "people" ? "People and documents" : INFRA.includes(n.kind) ? "Network equipment" : KINDS[n.kind][4]);
  for (const n of rows) { const g = gname(n); groups.set(g, [...(groups.get(g) || []), n]); }
  const po = groups.get("People and documents"), depth = new Map();
  if (po) {
    const out = [], add = (n, lvl) => { out.push(n); depth.set(n.id, lvl); po.filter((x) => x.kind === "person" && x.via === n.id).forEach((x) => add(x, lvl + 1)); };
    po.filter((n) => !(n.kind === "person" && po.some((x) => x.id === n.via))).forEach((n) => add(n, 0));
    groups.set("People and documents", out);
  }
  const used = [...new Set(all.flatMap((n) => n.from.map((f) => f[0])))];
  const ins = INSIGHTS.filter((i) => !D.dismissed.includes(i.id));
  return `<div class="page"><div class="head"><div class="titles"><h1>Everything</h1><span class="muted">${all.length} items from ${used.filter((t) => t !== "you").length} tools, joined into one record each.</span></div><button class="btn" data-act="addSheet">${ic("plus")} Add</button><button class="btn" data-act="share">${ic("share")}${phone() ? "" : " Export"}</button></div>
    ${ins.length && !q && S.filter === "all" && !S.by ? `<div class="sec-head"><h2>Worth knowing</h2></div><div class="insights">${ins.map((i) => `<div class="card ins ${i.tone}"><div class="ins-t">${ic(i.icon)}<strong>${i.title}</strong></div><p>${i.text}</p><span class="who">From ${i.from}</span><div class="row-btns"><button class="btn sm" data-act="onMap" data-id="${i.sel}">Show on map</button><button class="btn sm plain" data-act="dismiss" data-id="${i.id}">Dismiss</button></div></div>`).join("")}</div>` : ""}
    <label class="searchbox">${ic("search")}<input id="q" data-bind="q" value="${esc(S.q)}" placeholder="Search names, addresses, ports, people…" aria-label="Search everything"></label>
    <div class="filters"><div class="chips scroll-x">${FILTERS.map(([id, l]) => { const c = all.filter((n) => inFilter(n, id)).length; return `<button class="chip ${S.filter === id ? "on" : ""}" data-act="set" data-k="filter" data-v="${id}">${l} <span class="muted">${c}</span></button>`; }).join("")}</div>
      <div class="inline"><select class="sort" id="by" data-bind="by" aria-label="Found by"><option value="">Found by any tool</option>${used.map((t) => `<option value="${t}" ${S.by === t ? "selected" : ""}>${TOOLS[t][0]}</option>`).join("")}</select><select class="sort" id="group" data-bind="group" aria-label="Group by"><option value="kind" ${S.group === "kind" ? "selected" : ""}>Group by type</option><option value="room" ${S.group === "room" ? "selected" : ""}>Group by room</option></select></div></div>
    ${rows.length ? [...groups].map(([g, ns]) => `<div class="sec-head"><h3>${esc(g)}</h3><span class="muted small">${ns.length}</span></div><div class="card flush">${ns.map((n) => (depth.get(n.id) ? `<div class="under" style="--l:${depth.get(n.id)}">${rowHtml(n)}</div>` : rowHtml(n))).join("")}</div>`).join("") : `<div class="empty"><strong>Nothing matches</strong><span>Try fewer words, or clear the filters.</span><button class="btn" data-act="clearFilters">Clear filters</button></div>`}</div>`;
}

/* ------------------------------------------------------------------ Map screen */
function scrMap() {
  const small = phone() || cls().height !== "regular" || cls().nav === "rail" || (S.sel && sidePane()), tgl = (k, l) => `<button class="chip ${S[k] ? "on" : ""}" aria-pressed="${S[k]}" data-act="toggle" data-k="${k}">${S[k] ? ic("check") : ""}${l}</button>`;
  const guess = D.nodes.filter((n) => n.via === "rt" && n.how === "guess" && !n.own && !INFRA.includes(n.kind) && n.kind !== "phone").length;
  const tip = S.net && !S.connect && !S.edit && !S.sel && guess >= 4 && !D.dismissed.includes("sw") && !D.nodes.some((n) => n.kind === "switch");
  return `<div class="mapwrap ${S.edit ? "editing" : ""}">
    <div class="mtool">${S.edit
      ? `<div class="mt-s"><button class="btn sm" data-act="addSheet">${ic("plus")} Add</button><button class="btn sm ${S.connect !== null ? "primary" : ""}" data-act="connect" aria-pressed="${S.connect !== null}">${ic("link")} Connect</button><button class="btn sm" data-act="undo" ${past.length ? "" : "disabled"} aria-label="Undo" title="Undo (Ctrl+Z)">${ic("undo")}</button><button class="btn sm" data-act="redo" ${future.length ? "" : "disabled"} aria-label="Redo" title="Redo (Ctrl+Shift+Z)">${ic("redo")}</button><button class="btn sm" data-act="tidy">${ic("sparkle")} Tidy up</button></div><button class="btn sm primary" data-act="edit">Done</button>`
      : `<div class="mt-s"><label class="searchbox sm">${ic("search")}<input id="mq" data-bind="mq" value="${esc(S.mq)}" placeholder="Find on map" aria-label="Find on map"></label>
        <div class="chips">${tgl("net", "Network")}${tgl("web", "Websites")}${tgl("people", "People")}${tgl("problems", "Problems")}${tgl("allLinks", "All links")}</div>
        <select class="sort" id="group" data-bind="group" aria-label="Group by"><option value="kind" ${S.group === "kind" ? "selected" : ""}>By type</option><option value="room" ${S.group === "room" ? "selected" : ""}>By room</option></select>
        ${D.hidden.length ? `<button class="btn sm" data-act="unhide">Show ${D.hidden.length} hidden</button>` : ""}<span class="grow"></span>
        <button class="btn sm" data-act="update" ${S.updating ? "disabled" : ""} title="Last updated ${S.updated}">${S.updating ? `<span class="spinner"></span>` : ic("refresh")}${small ? "" : S.updating ? " Updating" : " Update"}</button><button class="btn sm" data-act="share" aria-label="Export">${ic("share")}${small ? "" : " Export"}</button></div><button class="btn sm primary" data-act="edit">${ic("edit")} Edit</button>`}</div>
    <div class="mcanvas"><svg id="map" role="group" aria-label="Network map"><g id="world"></g></svg>
      ${S.connect !== null ? `<div class="mhint">${S.connect ? `Now tap what <strong>${esc(title(node(S.connect)))}</strong> connects to` : "Tap the first item"}<button class="link" data-act="connect">Cancel</button></div>` : S.edit && !S.sel ? `<div class="mhint">Drag things where you want them. Drop a device on a switch or access point to connect it there, or a person on their manager.</div>` : ""}
      ${tip ? `<div class="mtip card"><div class="ins-t">${ic("ethernet")}<strong>Is there a switch here?</strong></div><p>Scans can't see simple switches. ${guess} devices may be plugged into one.</p><div class="row-btns"><button class="btn sm primary" data-act="addSwitch">Add a switch</button><button class="btn sm" data-act="dismiss" data-id="sw">No</button></div></div>` : ""}
      <div class="mzoom"><button aria-label="Zoom out" data-act="zoom" data-f="0.8">${ic("minus")}</button><button id="zoomv" data-act="fit" title="Fit everything (F)">100%</button><button aria-label="Zoom in" data-act="zoom" data-f="1.25">${ic("plus")}</button></div>
      <div class="mkey"><span class="how sure">Confirmed</span><span class="how guess">Assumed</span><span class="how sure own">Set by you</span></div>
      ${S.sel && !sidePane() ? `<aside class="msheet" aria-label="Details">${detail()}</aside>` : ""}</div></div>`;
}

/* ------------------------------------------------------------------ Shell */
function intelHtml() {
  const nav = `<nav class="subnav" aria-label="Intel">${SUBS.map(([id, i, l]) => `<button class="${S.sub === id ? "on" : ""}" ${S.sub === id ? 'aria-current="page"' : ""} data-act="sub" data-v="${id}">${ic(i)}${l}</button>`).join("")}</nav>`;
  let body;
  const two = S.sel && sidePane() && ["all", "map"].includes(S.sub) && S.force === "live";
  if (["collect", "timeline", "analysis"].includes(S.sub)) body = `<div class="page"><h1>${SUBS.find((s) => s[0] === S.sub)[2]}</h1><div class="card note info">${ic("info")}<div>Stays as it is in the app today. What it finds shows up in Everything and on the Map.</div></div></div>`;
  else if (S.force === "loading") body = `<div class="page"><h1>${S.sub === "map" ? "Map" : "Everything"}</h1>${"<div class='card'><div class='skel' style='width:40%;margin-bottom:10px'></div><div class='skel'></div></div>".repeat(4)}</div>`;
  else if (S.force === "error") body = `<div class="page"><div class="card note err">${ic("warning")}<div class="grow"><strong>Couldn't read this project's saved results</strong><div class="muted small">Nothing was changed. Try again, or restore a backup in Settings.</div></div><button class="btn sm" data-act="live">Try again</button></div></div>`;
  else if (isEmpty()) body = `<div class="page"><div class="empty tallbox"><span class="big">${ic("network")}</span><strong>${S.sub === "map" ? "Your map draws itself" : "Nothing found yet"}</strong><span>Find devices once and this fills in. Every other tool you run adds to it.</span><div class="row-btns" style="justify-content:center"><button class="btn primary" data-act="live">${ic("radar")} Find devices</button><button class="btn" data-act="live">${ic("plus")} Add something myself</button></div></div></div>`;
  else body = S.sub === "map" ? scrMap() : scrAll();
  return `${nav}<div class="ws"><div class="wsmain ${S.sub === "map" && S.force === "live" ? "mapmain" : "content"}" id="content">${body}</div>${two ? `<aside class="inspector" id="insp" aria-label="Details">${detail()}</aside>` : ""}</div>`;
}
function otherTab() {
  if (S.tab === "overview") {
    const n = listed();
    M = computeMap(false);
    const inner = mapSvgInner(false, true);
    return `<div class="content"><div class="page"><h1>Overview</h1><button class="card mapcard" data-act="openMap"><span class="mc-t"><strong>Network map</strong><span class="muted small">${n.length} items · ${n.filter((x) => x.problems).length} with problems · updated ${S.updated}</span></span><svg class="mini" viewBox="${M.x0} ${M.y0} ${M.x1 - M.x0} ${M.y1 - M.y0}" aria-hidden="true">${inner}</svg></button><div class="card note info">${ic("info")}<div>The only new thing on Overview is this card. The rest of the page stays as it is.</div></div></div></div>`;
  }
  return `<div class="content"><div class="page"><h1>${TABS.find((t) => t[0] === S.tab)[2]}</h1><div class="card note info">${ic("info")}<div>Not part of this mockup. Open <strong>Intel</strong> for the new page and map.</div></div></div></div>`;
}
function appHtml() {
  const C = cls(), bad = listed().reduce((a, n) => a + (n.problems?.length || 0), 0);
  const body = S.tab === "intel" ? intelHtml() : otherTab();
  const over = `${sheetHtml()}<div class="toasts" id="toasts" aria-live="polite">${toastsHtml()}</div>`;
  const ds = `data-width="${C.width}" data-height="${C.height}" data-nav="${C.nav}" data-panes="${C.panes}"`;
  if (C.nav === "bottom") return `<div class="app" ${ds}><div class="main"><header class="appbar"><span class="icon-btn">${ic("chevronLeft")}</span><span class="ttl">Birchwood Dental</span><span class="icon-btn">${ic("gear")}</span></header>${body}<nav class="tabbar" aria-label="Project">${TABS.map(([v, i, l]) => `<button class="tab ${S.tab === v ? "on" : ""}" data-act="tab" data-v="${v}"><span class="pill">${ic(i)}${v === "findings" ? `<span class="dot-count">${bad}</span>` : ""}</span><span>${l}</span></button>`).join("")}</nav></div>${over}</div>`;
  return `<div class="app" ${ds}><aside class="side ${C.nav === "rail" ? "rail" : ""}"><button class="proj-switch" data-act="stub" data-t="Switches project"><span class="logo">${ic("layers")}</span><span class="txt grow"><strong>Birchwood Dental</strong><span class="sub">Client</span></span></button><nav class="side-group" aria-label="Project">${TABS.map(([v, i, l]) => `<button class="nav-item ${S.tab === v ? "on" : ""}" title="${l}" data-act="tab" data-v="${v}">${ic(i)}<span>${l}</span>${v === "findings" ? `<span class="count">${bad}</span>` : ""}</button>`).join("")}</nav></aside><div class="main">${body}</div>${over}</div>`;
}
const toastsHtml = () => S.toasts.map((t) => `<div class="toast">${ic("check")}${esc(t.text)}${t.undo ? `<button class="link" data-act="undo">Undo</button>` : ""}</div>`).join("");
const drawToasts = () => { const t = document.getElementById("toasts"); if (t) t.innerHTML = toastsHtml(); };

function sheetHtml() {
  const s = S.sheet;
  if (!s) return "";
  const wrap = (t, b) => `<div class="scrim" data-act="closeSheet"><div class="sheet" role="dialog" aria-label="${t}"><div class="grab"></div><div class="d-head"><h2 class="grow">${t}</h2><button class="icon-btn" aria-label="Close" data-act="closeSheet">${ic("close")}</button></div>${b}</div></div>`;
  if (s.k === "add") return wrap("Add to the map", `<p>For things scans can't see, or that aren't there yet.</p><div class="addgrid">${ADDABLE.map((k) => `<button data-act="add" data-v="${k}">${avatar({ kind: k }, 44)}<span>${KINDS[k][0]}</span></button>`).join("")}</div>`);
  if (s.k === "run") return wrap(TOOLS[s.t][0], `<p>${s.w}</p><p>Opens the saved run in History with its full results. If that run has been cleared from History, the facts stay here.</p><div class="actions"><button class="btn" data-act="closeSheet">Done</button></div>`);
  return wrap("Export", `<div class="card flush inner">${[["image", "Picture (PNG)", "For a report or a chat"], ["pencil", "Editable diagram (draw.io)", "Opens in diagrams.net and Lucidchart"], ["path", "Drawing (SVG)", "Sharp at any size"], ["list", "Everything as a table (CSV)", "One row per item, with its sources"]].map(([i, t, d]) => `<button class="list-row" data-act="export" data-t="${t}"><span class="ticon">${ic(i)}</span><span class="txt"><strong>${t}</strong><span class="sub">${d}</span></span></button>`).join("")}</div>
    <label class="opt"><span class="txt"><strong>Put the map in the project's report</strong><span class="sub">As it looks now</span></span><input class="switch" type="checkbox" checked></label><label class="opt"><span class="txt"><strong>Hide addresses and people's names</strong><span class="sub">For sharing outside the team</span></span><input class="switch" type="checkbox"></label>`);
}
function barHtml() {
  const seg = (k, cur, o) => `<div class="seg" role="group">${o.map(([v, l]) => `<button class="${cur === v ? "on" : ""}" data-act="mk" data-k="${k}" data-v="${v}">${l}</button>`).join("")}</div>`;
  const tag = `<strong>FluidNettest</strong><span class="mk-tag">Mockup · draft 2</span>`;
  if (!wide() && !S.mkOpen) return `<div class="mk-bar">${tag}<button class="btn sm" style="margin-left:auto" data-act="mkToggle">Options</button></div>`;
  return `<div class="mk-bar">${tag}${wide() ? `<span class="mk-group">Screen ${seg("size", S.size, SIZES)}</span>` : `<button class="btn sm" style="margin-left:auto" data-act="mkToggle">Done</button>`}<span class="mk-group">State ${seg("force", S.force, [["live", "Live"], ["loading", "Loading"], ["empty", "Empty"], ["error", "Error"]])}</span><span class="mk-group">Theme ${seg("theme", S.theme, [["light", "Light"], ["dark", "Dark"]])}</span><button class="btn sm" data-act="mk" data-k="reset">Reset</button></div>`;
}
const helpHtml = () => `<aside class="mk-help"><h3>New in draft 2</h3><ol><li><b>People</b> are an org chart. Tap <b>Lena Ortiz</b> to change the <b>Reports to</b> line.</li><li>Turn off <b>Network</b> and <b>Websites</b> to see only people.</li><li>Tap any line or item and use <b>How sure is this?</b> to switch between Assumed and Confirmed. Purple means you set it.</li><li><b>Go back to what the tools found</b> undoes your change to that line.</li></ol><h3 style="margin-top:12px">More to try</h3><ol><li>Tap <b>portal</b>. Its links show it runs on files-01.</li><li>Press <b>Edit</b> and drag a device onto <b>Treatment AP</b>, or a person onto their manager.</li><li><b>Add</b> a person, a switch or a note.</li><li>Press <b>Done</b>, then <b>Update</b>. Your changes stay.</li></ol></aside>`;

function scale() { return Math.min(1, Math.max(320, innerWidth - 48 - (innerWidth > 1500 ? 330 : 0)) / S.fw, Math.max(420, innerHeight - 130) / S.fh); }
function render() {
  const ae = document.activeElement, foc = ae?.id ? [ae.id, ae.selectionStart, ae.selectionEnd] : ae?.dataset?.n ? ["n:" + ae.dataset.n] : null;
  const keep = ["content", "insp"].map((id) => [id, document.getElementById(id)?.scrollTop || 0]), key = S.tab + S.sub, selKey = S.sel;
  const oldSheet = document.querySelector(".msheet")?.scrollTop || 0;
  document.documentElement.dataset.theme = S.theme;
  document.body.classList.toggle("narrow", !wide());
  const inner = phone() ? `<div class="full"><div class="screen">${appHtml()}</div></div>` : `<div class="window">${appHtml()}</div>`;
  if (!wide()) root.innerHTML = barHtml() + `<div class="full"><div class="screen">${appHtml()}</div></div>`;
  else { const k = scale(); root.innerHTML = barHtml() + `<div class="mk-stage"><div class="mk-framebox"><div class="mk-frame-wrap" style="width:${Math.round(S.fw * k)}px;height:${Math.round(S.fh * k)}px"><div class="mk-frame" style="width:${S.fw}px;height:${S.fh}px;transform:scale(${k})">${inner}</div><span class="mk-handle" title="Drag to resize"></span></div><div class="mk-size"><strong>${S.fw} × ${S.fh}</strong>${k < 1 ? ` · shown at ${Math.round(k * 100)}%` : ""}</div></div>${helpHtml()}</div>`; }
  if (render.key === key) for (const [id, t] of keep) { const el = document.getElementById(id); if (el && (id !== "insp" || render.sel === selKey)) el.scrollTop = t; }
  const ms = document.querySelector(".msheet"); if (ms && render.sel === selKey) ms.scrollTop = oldSheet;
  drawMap();
  if (foc) { const el = foc[0].startsWith("n:") ? document.querySelector(`[data-n="${foc[0].slice(2)}"]`) : document.getElementById(foc[0]); el?.focus?.({ preventScroll: true }); if (foc[1] != null) try { el.setSelectionRange(foc[1], foc[2]); } catch {} }
  render.key = key; render.sel = selKey;
}

/* ------------------------------------------------------------------ Actions */
function select(id) { S.sel = id || null; S.mq = ""; render(); if (id && S.sub === "map") reveal(id); }
function setVia(ids, via, how = "sure") { for (const id of ids) { const n = node(id); if (!n || (via && isBelow(via, id))) continue; keepAuto(n); n.via = via || undefined; n.how = how; delete D.pos.wide[id]; delete D.pos.tall[id]; } }
function tapConnect(id) {
  if (!S.connect) { S.connect = id; return render(); }
  if (S.connect === id) return;
  const a = node(S.connect), b = node(id);
  S.connect = null;
  if (a.kind === "person" && b.kind === "person" && !isBelow(b.id, a.id)) { S.sel = a.id; return change(() => setVia([a.id], b.id), `${title(a)} now reports to ${title(b)}`); }
  const [dev, hub] = INFRA.includes(b.kind) ? [a, b] : INFRA.includes(a.kind) ? [b, a] : [];
  if (hub && layerOf(dev) === "net" && !isBelow(hub.id, dev.id)) { S.sel = dev.id; return change(() => setVia([dev.id], hub.id), `${title(dev)} now connects through ${title(hub)}`); }
  const l = { id: "u" + Date.now(), a: a.id, b: b.id, label: "Connected", how: "sure", own: true };
  S.sel = l.id;
  change(() => D.links.push(l), "Line added");
  document.getElementById("llabel")?.select();
}
const ACT = {
  mk(d) {
    if (d.k === "reset") { D = SEED(); past = []; future = []; Object.assign(S, { sel: null, edit: false, connect: null, force: "live", q: "", mq: "", filter: "all", by: "", group: "kind", net: true, web: true, people: true, problems: true, allLinks: false, view: null, sheet: null, toasts: [], tab: "intel", sub: "map", updated: "20:31" }); }
    else if (d.k === "size") { const z = SIZES.find((x) => x[0] === d.v); S.size = d.v; S.fw = z[2]; S.fh = z[3]; S.view = null; }
    else { S[d.k] = d.v; S.sel = null; S.view = null; }
    render();
  },
  mkToggle() { S.mkOpen = !S.mkOpen; render(); },
  tab(d) { S.tab = d.v; S.sel = null; S.view = null; render(); },
  sub(d) { S.sub = d.v; S.connect = null; S.edit = false; S.view = null; render(); if (d.v === "map" && S.sel) reveal(S.sel); },
  openMap() { S.tab = "intel"; S.sub = "map"; S.view = null; render(); },
  sel(d) { select(d.id); },
  set(d) { S[d.k] = d.v; render(); },
  toggle(d) { S[d.k] = !S[d.k]; S.sel = null; if (["net", "web", "people"].includes(d.k)) S.view = null; render(); },
  onMap(d) { S.sub = "map"; S.view = null; S.sel = null; S.net = S.web = S.people = true; D.hidden = D.hidden.filter((x) => x !== d.id); render(); select(d.id); },
  dismiss(d) { change(() => D.dismissed.push(d.id)); render(); },
  clearFilters() { S.q = ""; S.filter = "all"; S.by = ""; render(); },
  live() { S.force = "live"; S.view = null; render(); },
  edit() { S.edit = !S.edit; S.connect = null; if (!S.edit) S.sel = null; render(); },
  connect() { S.connect = S.connect === null ? "" : null; S.sel = null; render(); },
  undo, redo,
  tidy() { change(() => { D.pos = { wide: {}, tall: {} }; S.view = null; }, "Everything lined up again"); },
  zoom(d) { zoomBy(+d.f); }, fit() { fit(); },
  addSheet() { S.sheet = { k: "add" }; render(); },
  share() { S.sheet = { k: "share" }; render(); },
  run(d) { S.sheet = { k: "run", t: d.t, w: d.w }; render(); },
  closeSheet() { S.sheet = null; render(); },
  export(d) { S.sheet = null; toast(`Mockup only: this would save “${d.t}”`); },
  stub(d) { toast(d.t); },
  add(d) {
    const n = { id: "n" + Date.now(), kind: d.v, name: "", room: "", how: "sure", own: true, from: [["you", "Just now", []]] };
    if (layerOf(n) === "net") { const s = node(S.sel); n.via = s && INFRA.includes(s.kind) && s.id !== "inet" ? s.id : "rt"; }
    if (d.v === "person" && node(S.sel)?.kind === "person") n.via = S.sel;
    Object.assign(S, { sheet: null, sel: n.id, tab: "intel", net: true, web: true, people: true });
    if (S.sub === "map") S.edit = true;
    change(() => { D.nodes.push(n); if (n.kind === "note") { n.name = "New note"; const el = document.getElementById("map"), v = S.view; if (el && v) D.pos[v.tall ? "tall" : "wide"][n.id] = { x: (el.clientWidth / 2 - v.x) / v.k, y: (el.clientHeight / 3 - v.y) / v.k }; } }, `${KINDS[d.v][0]} added`);
    if (S.sub === "map") reveal(n.id);
    document.getElementById("nname")?.select();
  },
  addSwitch() {
    const id = "sw" + Date.now();
    change(() => { D.nodes.push({ id, kind: "switch", name: "Switch", via: "rt", how: "sure", own: true, room: "", from: [["you", "Just now", []]] }); setVia(D.nodes.filter((n) => n.via === "rt" && n.how === "guess" && !n.own && n.kind !== "phone" && n.id !== id).map((n) => n.id), id, "guess"); S.sel = null; S.view = null; }, "Switch added between the router and its cabled devices");
  },
  unhide() { change(() => (D.hidden = [])); render(); },
  hide() { const id = S.sel, n = node(id); S.sel = null; change(() => D.hidden.push(id), `${title(n)} hidden from the map`); },
  delNode() { const id = S.sel, n = node(id); S.sel = null; change(() => { for (const c of D.nodes) if (c.via === id) c.via = n.via; D.nodes = D.nodes.filter((x) => x.id !== id); D.links = D.links.filter((l) => l.a !== id && l.b !== id); delete D.pos.wide[id]; delete D.pos.tall[id]; }, `${title(n)} deleted`); },
  delLink() { const id = S.sel; S.sel = null; change(() => (D.links = D.links.filter((l) => l.id !== id)), "Line removed"); },
  how(d) { const xs = selected(); if (xs.every((x) => x.how === d.v)) return; change(() => xs.forEach((x) => { keepAuto(x); x.how = d.v; }), `Marked as ${howText[d.v].toLowerCase()} by you`); },
  auto() { const xs = selected(), group = S.sel.startsWith("g:"); change(() => xs.forEach((x) => { if (!x.auto) return; const a = x.auto; x.how = a.how; if (x.a) x.label = a.label; else x.via = a.via; delete x.auto; delete x.own; }), "Back to what the tools found"); if (group) { S.sel = null; render(); } },
  update() {
    S.updating = true; render();
    setTimeout(() => {
      S.updating = false; S.updated = "just now";
      if (node("new1")) return toast("Nothing new. Your changes stayed.");
      D.nodes.push(structuredClone(NEW_DEVICE)); S.view = null;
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
  const el = e.target, k = el.dataset?.bind;
  if (!k) return;
  const v = el.value;
  if (["q", "mq", "by", "group"].includes(k)) { S[k] = v; if (k === "mq") { S.sel = null; if (e.type === "input") drawMap(); return; } if (k === "group" && S.sub === "map") S.view = null; return render(); }
  if (k === "nvia") {
    if (e.type !== "change") return;
    const g = S.sel.startsWith("g:") ? M.boxes.find((b) => b.key === S.sel).ids : [S.sel];
    if (g.length > 1) S.sel = null;
    const boss = node(g[0]).kind === "person";
    return change(() => setVia(g, v), v ? `${boss ? "Now reports to" : "Now connected through"} ${title(node(v))}` : boss ? "Reports to nobody" : "Not connected to anything");
  }
  // One undo step for a whole edit of a field, not one per letter.
  const n = node(S.sel), l = linkOf(S.sel), put = () => { if (k === "llabel") l.label = v; else if (n) n[{ nname: "name", nkind: "kind", nip: "ip", nroom: "room", nrole: "sub" }[k]] = v; };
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

/* Pointer: drag the background to pan, pinch or wheel to zoom, drag an item while editing. */
const pts = new Map();
let drag = null;
const k0 = () => { const r = document.getElementById("map").getBoundingClientRect(), el = document.getElementById("map"); return { r, f: r.width / el.clientWidth }; };
root.addEventListener("pointerdown", (e) => {
  if (e.target.classList.contains("mk-handle")) { const s = scale(); drag = { frame: true, x: e.clientX, y: e.clientY, w: S.fw, h: S.fh, s }; return; }
  const svg = e.target.closest?.("#map");
  if (!svg || e.button) return;
  pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 2) { const [a, b] = [...pts.values()]; drag = { pinch: Math.hypot(a[0] - b[0], a[1] - b[1]) }; return; }
  const n = e.target.closest("[data-n]")?.dataset.n, line = e.target.closest("[data-l]")?.dataset.l, g = e.target.closest("[data-g]")?.dataset.g;
  drag = { x: e.clientX, y: e.clientY, n, line, g, moved: false, v: { ...S.view }, p: n && { ...M.pos[n] }, f: k0().f };
});
addEventListener("pointermove", (e) => {
  if (!drag) return;
  if (drag.frame) { S.size = ""; S.fw = Math.round(Math.max(320, drag.w + (e.clientX - drag.x) / drag.s)); S.fh = Math.round(Math.max(300, drag.h + (e.clientY - drag.y) / drag.s)); S.view = null; return render(); }
  if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (drag.pinch) { if (pts.size < 2) return; const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), { r, f } = k0(); zoomBy(d / drag.pinch, ((a[0] + b[0]) / 2 - r.left) / f, ((a[1] + b[1]) / 2 - r.top) / f); drag.pinch = d; return; }
  const dx = (e.clientX - drag.x) / drag.f, dy = (e.clientY - drag.y) / drag.f;
  if (!drag.moved && Math.hypot(dx, dy) < 5) return;
  if (drag.n && S.edit && S.connect === null) {
    if (!drag.moved) { drag.before = JSON.stringify(D); drag.targets = { ...M.pos }; }
    drag.moved = true;
    const p = { x: drag.p.x + dx / S.view.k, y: drag.p.y + dy / S.view.k };
    D.pos[S.view.tall ? "tall" : "wide"][drag.n] = p;
    const me = node(drag.n);
    const fits = (id) => (me.kind === "person" ? node(id).kind === "person" : INFRA.includes(node(id).kind) && id !== "inet");
    drag.over = layerOf(me) === "net" || me.kind === "person" ? Object.entries(drag.targets).find(([id, q]) => id !== drag.n && fits(id) && Math.hypot(q.x - p.x, q.y - p.y) < 42 && !isBelow(id, drag.n))?.[0] : null;
    // Keep everything else still while dragging, so the drop target doesn't slide away.
    const w = document.getElementById("world"), el = w.querySelector(`[data-n="${drag.n}"]`);
    if (el) { el.setAttribute("transform", `translate(${p.x - drag.p.x} ${p.y - drag.p.y})`); el.classList.add("dragging"); w.querySelectorAll(".drop").forEach((x) => x.classList.remove("drop")); if (drag.over) w.querySelector(`[data-n="${drag.over}"]`)?.classList.add("drop"); }
  } else { drag.moved = true; S.view.x = drag.v.x + dx; S.view.y = drag.v.y + dy; applyView(); }
});
function up(e) {
  pts.delete(e.pointerId);
  const d = drag;
  drag = null;
  if (!d || d.frame || d.pinch || e.type === "pointercancel") { if (d?.before) { D = JSON.parse(d.before); drawMap(); } return; }
  if (!d.moved) {
    if (S.connect !== null) { if (d.n) tapConnect(d.n); return; }
    if (!e.target.closest?.("#map")) return;
    if (d.n) return select(S.sel === d.n ? null : d.n);
    if (d.line) return select(d.line.startsWith("t:") ? d.line.slice(2) : d.line);
    return select(d.g || null);
  }
  if (d.before) {
    past.push(d.before); future = [];
    if (d.over) { setVia([d.n], d.over); S.sel = null; return toast(`${title(node(d.n))} now ${node(d.n).kind === "person" ? "reports to" : "connects through"} ${title(node(d.over))}`, true); }
    render();
  }
}
addEventListener("pointerup", up);
addEventListener("pointercancel", up);
root.addEventListener("wheel", (e) => { if (!e.target.closest("#map")) return; e.preventDefault(); const { r, f } = k0(); zoomBy(Math.exp(-e.deltaY * .0015), (e.clientX - r.left) / f, (e.clientY - r.top) / f); }, { passive: false });

addEventListener("keydown", (e) => {
  const field = /INPUT|SELECT|TEXTAREA/.test(e.target.tagName), onMap = S.tab === "intel" && S.sub === "map";
  if (e.key === "Escape") { if (S.sheet) S.sheet = null; else if (S.connect !== null) S.connect = null; else if (S.mq) S.mq = ""; else S.sel = null; return render(); }
  if (field) return;
  const n = e.target.dataset?.n;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); return e.shiftKey ? redo() : undo(); }
  if (n && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); return S.connect !== null ? tapConnect(n) : select(n); }
  if (e.key === "/") { const q = document.getElementById("mq") || document.getElementById("q"); if (q) { e.preventDefault(); q.focus(); } return; }
  if (!onMap || e.ctrlKey || e.metaKey) return;
  if (e.key === "f") return fit();
  if (e.key === "+" || e.key === "=") return zoomBy(1.25);
  if (e.key === "-") return zoomBy(.8);
  if (S.edit && (e.key === "Delete" || e.key === "Backspace") && S.sel) { const l = linkOf(S.sel), x = node(S.sel); if (l) ACT.delLink(); else if (x && mine(x)) ACT.delNode(); else if (x && x.id !== "inet") ACT.hide(); return; }
  const step = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] }[e.key];
  if (step && n && S.edit) { e.preventDefault(); const p = M.pos[n]; change(() => (D.pos[S.view.tall ? "tall" : "wide"][n] = { x: p.x + step[0], y: p.y + step[1] })); render(); }
});
addEventListener("resize", () => { const s = frame().join() + innerWidth + innerHeight; if (s !== S.lastSize) { S.lastSize = s; S.view = null; render(); } });
render();
