// Where everything goes on the network map, and how the lines run. Pure: the same items and the
// same arrangement always give the same map. Approved as mockups/network-map (Draft 19).
//
// Wide windows get a tree from the internet down, with websites and people beside it; narrow ones
// get the same tree as an outline. Once something is moved, the arrangement is kept: things stay
// where they are, and anything new goes to a free spot near what it hangs off.

import { isFile, isInfra, KINDS, layerOf, type Kind } from "./kinds";

export const GRID = 18;
const CW = 108, CH = 90, PAD = 18, HEAD = 26;

/** What the layout needs to know about an item. */
export interface Node {
  id: string;
  kind: Kind;
  room?: string;
  /** What it connects through, or who a person reports to. */
  via?: string;
  how: "sure" | "guess";
  own?: boolean;
  /** Has a second line under its name. */
  two?: boolean;
}
export interface Pos {
  x: number;
  y: number;
  /** Put there by hand: Tidy up leaves it about here. */
  m?: 1;
}
/** Your own arrangement: single items (n), groups (b), and the order inside groups (o). */
export interface Arrangement {
  n: Record<string, Pos>;
  b: Record<string, Pos>;
  o?: string[];
}
export type Grouping = "kind" | "room";
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  /** The middle of an item's picture. */
  cx?: number;
  cy?: number;
}
export interface Box extends Rect {
  key: string;
  label: string;
  parent: string | null;
  ids: string[];
}
type Pt = [number, number];
export interface Path {
  pts: Pt[];
  d: string;
  /** Its two ends, and the middle of its longest part. */
  s: Pt;
  e: Pt;
  m: Pt;
}
export interface Line extends Path {
  /** What selecting it selects: "t:item", "l:group" or a group's key. */
  sel: string;
  how: "sure" | "guess";
  own: boolean;
  a: string;
  ids: string[];
}
export interface MapLayout {
  pos: Record<string, Pos>;
  boxes: Box[];
  lines: Line[];
  inBox: Map<string, Box>;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
export interface LayoutInput {
  /** Only what is shown. */
  nodes: Node[];
  /** Finds any item, shown or not, to skip over hidden parents. */
  via: (id: string) => string | undefined;
  tall: boolean;
  group: Grouping;
  arr?: Arrangement;
}

export const arrKey = (tall: boolean, group: Grouping) => `${tall ? "tall" : "wide"}-${group}`;
export const snap = (v: number, grid = true) => (grid ? Math.round(v / GRID) * GRID : Math.round(v));
export const rectOf = (n: Node, p: Pos): Rect => (n.kind === "note" ? { x: p.x - 66, y: p.y - 22, w: 132, h: 44 } : { x: p.x - 26, y: p.y - 26, w: 52, h: 26 + (n.two ? 59 : 46), cx: p.x, cy: p.y });
const hits = (a: Rect, b: Rect, gap = 10) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
const last = <T>(l: T[]) => l[l.length - 1];

/** The nearest thing above an item that is on the map. */
export function parentIn(shown: Map<string, Node>, via: (id: string) => string | undefined, n: Node): Node | null {
  let p = n.via;
  for (let i = 0; p && !shown.has(p) && i < 20; i++) p = via(p);
  return (p && shown.get(p)) || null;
}
export const groupTitle = (n: Pick<Node, "kind" | "room">, group: Grouping) => (group === "room" ? n.room || "No room yet" : KINDS[n.kind].group || "Other");
export const boxKey = (parent: string | null | undefined, title: string) => `g:${parent || "-"}|${title}`;

// ------------------------------------------------------------------ lines

const path = (pts: Pt[]): Path => {
  let best = 0, m = pts[0];
  for (let i = 1; i < pts.length; i++) {
    const len = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (len > best) (best = len), (m = [(pts[i][0] + pts[i - 1][0]) / 2, (pts[i][1] + pts[i - 1][1]) / 2]);
  }
  return { pts, d: "M" + pts.map((p) => p.join(" ")).join("L"), s: pts[0], e: last(pts), m };
};

/** A right-angled line from a parent to what's under it, whichever way round they were put. */
function route(P: Rect, C: Rect, outline: boolean): Path {
  const px = P.cx ?? P.x + P.w / 2, py = P.cy ?? P.y + P.h / 2, mid = C.cx ?? C.x + C.w / 2;
  const cx = C.cx === undefined && Math.abs(mid - px) <= GRID ? px : mid, cy = C.cy ?? C.y + Math.min(30, C.h / 2);
  const pb = P.y + P.h, cb = C.y + C.h;
  if (outline && C.x > px + 8 && cy > pb + 4) return path([[px, pb], [px, cy], [C.x, cy]]);
  if (C.y >= pb + 8) {
    if (Math.abs(px - cx) < 2) return path([[px, pb], [px, C.y]]);
    const my = Math.max(pb + 4, Math.min(py + 78, C.y - 6));
    return path([[px, pb], [px, my], [cx, my], [cx, C.y]]);
  }
  if (C.x > P.x + P.w + 4 || C.x + C.w < P.x - 4) {
    const right = C.x > P.x, sx = right ? P.x + P.w : P.x, ex = right ? C.x : C.x + C.w;
    if (py > C.y + 6 && py < cb - 6) return path([[sx, py], [ex, py]]);
    return path([[sx, py], [(sx + ex) / 2, py], [(sx + ex) / 2, cy], [ex, cy]]);
  }
  if (cb <= P.y - 4) {
    const my = (cb + P.y) / 2;
    return path([[px, P.y], [px, my], [cx, my], [cx, cb]]);
  }
  return path([[px, py], [cx, cy]]);
}

/** Does the stretch from p to q run over r? */
const over = (p: Pt, q: Pt, r: Rect, pad: number) => Math.max(p[0], q[0]) > r.x - pad && Math.min(p[0], q[0]) < r.x + r.w + pad && Math.max(p[1], q[1]) > r.y - pad && Math.min(p[1], q[1]) < r.y + r.h + pad;
/** How far two level or upright stretches run on top of each other. */
function along(p: Pt, q: Pt, u: Pt, v: Pt): number {
  for (const k of [0, 1] as const) {
    const o = (1 - k) as 0 | 1;
    if (Math.abs(p[k] - q[k]) < 1 && Math.abs(u[k] - v[k]) < 1 && Math.abs(p[k] - u[k]) < 5) return Math.max(0, Math.min(Math.max(p[o], q[o]), Math.max(u[o], v[o])) - Math.max(Math.min(p[o], q[o]), Math.min(u[o], v[o])));
  }
  return 0;
}

const DIR: Pt[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/**
 * The plain line if nothing is in its way, else the shortest way around: it walks the gaps
 * between items, with few corners, and not on top of other lines.
 */
function wire(P: Rect, C: Rect, outline: boolean, obs: Rect[], others: [Pt, Pt][]): Path {
  const plain = route(P, C, outline), L = plain.pts;
  const free = (p: Pt, q: Pt) => !obs.some((r) => over(p, q, r, 4)) && !over(p, q, P, -1) && !over(p, q, C, -1);
  if (L.every((q, i) => !i || ((Math.abs(q[0] - L[i - 1][0]) < 1 || Math.abs(q[1] - L[i - 1][1]) < 1) && free(L[i - 1], q) && !others.some(([u, v]) => along(L[i - 1], q, u, v) > 12)))) return plain;
  // Where a line may leave an item: below its name, above it, or level with its picture.
  const doors = (r: Rect): [number, number, number, number][] => {
    const x = r.cx ?? r.x + r.w / 2, y = r.cy ?? r.y + Math.min(30, r.h / 2);
    return [[x, r.y + r.h, 0, 1], [x, r.y, 0, -1], [r.x + r.w, y, 1, 0], [r.x, y, -1, 0]];
  };
  const from = doors(P), to = doors(C), all = [P, C, ...obs], num = (a: number, b: number) => a - b;
  const X = [...new Set([...from, ...to].map((d) => d[0]).concat(all.flatMap((r) => [r.x - 9, r.x + r.w + 9])))].sort(num);
  const Y = [...new Set([...from, ...to].map((d) => d[1]).concat(all.flatMap((r) => [r.y - 9, r.y + r.h + 9])))].sort(num);
  const W = X.length, best = new Map<number, { cost: number; prev: number | null }>(), queue: [number, number][] = [];
  const push = (xi: number, yi: number, d: number, cost: number, prev: number | null) => {
    const k = (yi * W + xi) * 4 + d;
    if (cost >= (best.get(k)?.cost ?? Infinity)) return;
    best.set(k, { cost, prev });
    let lo = 0, hi = queue.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (queue[m][0] > cost) lo = m + 1;
      else hi = m;
    }
    queue.splice(lo, 0, [cost, k]);
  };
  from.forEach(([x, y, dx, dy], i) => push(X.indexOf(x), Y.indexOf(y), DIR.findIndex((d) => d[0] === dx && d[1] === dy), i ? 30 : 0, null));
  while (queue.length) {
    const [cost, k] = queue.pop()!;
    const at = best.get(k)!;
    if (cost > at.cost) continue;
    const d = k % 4, c = k >> 2, xi = c % W, yi = (c - xi) / W, p: Pt = [X[xi], Y[yi]];
    if (at.prev !== null && to.some((t) => t[0] === p[0] && t[1] === p[1] && t[2] === -DIR[d][0] && t[3] === -DIR[d][1])) {
      const pts: Pt[] = [];
      for (let q: number | null = k; q !== null; q = best.get(q)!.prev) {
        const z: number = q >> 2, x = z % W, n: Pt = [X[x], Y[(z - x) / W]], a = pts[pts.length - 1], b = pts[pts.length - 2];
        if (a && b && ((a[0] === b[0] && a[0] === n[0]) || (a[1] === b[1] && a[1] === n[1]))) pts.pop();
        pts.push(n);
      }
      return path(pts.reverse());
    }
    for (let e = 0; e < 4; e++) {
      if (DIR[e][0] === -DIR[d][0] && DIR[e][1] === -DIR[d][1]) continue;
      if (at.prev === null && e !== d) continue;
      const nx = xi + DIR[e][0], ny = yi + DIR[e][1];
      if (nx < 0 || ny < 0 || nx >= W || ny >= Y.length) continue;
      const q: Pt = [X[nx], Y[ny]];
      if (!free(p, q)) continue;
      let c2 = cost + Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) + (e === d ? 0 : 40);
      for (const [u, v] of others) {
        const a = along(p, q, u, v);
        if (a) c2 += a * 4;
        else if (over(p, q, { x: Math.min(u[0], v[0]), y: Math.min(u[1], v[1]), w: Math.abs(u[0] - v[0]), h: Math.abs(u[1] - v[1]) }, 0)) c2 += 25;
      }
      push(nx, ny, e, c2, k);
    }
  }
  return plain;
}

/** A free line, bowed around other items, from the edge of one picture to the edge of the other. */
export function curve(L: MapLayout, nodes: Node[], ai: string, bi: string): Omit<Path, "pts"> | null {
  const a = L.pos[ai], b = L.pos[bi];
  if (!a || !b) return null;
  const len = Math.hypot(a.x - b.x, a.y - b.y) || 1, bow = Math.min(60, len / 5);
  const x0 = (a.x + b.x) / 2 + (Math.abs(a.x - b.x) < 20 ? bow : 0), y0 = (a.y + b.y) / 2 - (Math.abs(a.y - b.y) < 20 ? bow : 0);
  const items = nodes.filter((n) => L.pos[n.id] && n.id !== ai && n.id !== bi).map((n) => rectOf(n, L.pos[n.id]));
  const at = (qx: number, qy: number, t: number): Pt => [(1 - t) ** 2 * a.x + 2 * t * (1 - t) * qx + t * t * b.x, (1 - t) ** 2 * a.y + 2 * t * (1 - t) * qy + t * t * b.y];
  let best: { n: number; qx: number; qy: number } | null = null;
  for (const k of [0, 60, -60, 120, -120, 190, -190, 270, -270]) {
    const qx = x0 + ((b.y - a.y) / len) * k, qy = y0 - ((b.x - a.x) / len) * k;
    const pts = Array.from({ length: 23 }, (_, i) => at(qx, qy, (i + 1) / 24));
    const n = items.filter((r) => pts.some((p) => over(p, p, r, 3))).length;
    if (!best || n < best.n) best = { n, qx, qy };
    if (!n) break;
  }
  const { qx, qy } = best!;
  const edge = (p: Pos): Pt => {
    const k = Math.min(0.45, 28 / (Math.hypot(qx - p.x, qy - p.y) || 1));
    return [p.x + (qx - p.x) * k, p.y + (qy - p.y) * k];
  };
  const s = edge(a), e = edge(b);
  return { d: `M${s.join(" ")}Q${qx} ${qy} ${e.join(" ")}`, s, e, m: [(s[0] + 2 * qx + e[0]) / 4, (s[1] + 2 * qy + e[1]) / 4] };
}

// ------------------------------------------------------------------ layout

const SIDE = { web: "g:web", company: "g:company", people: "g:people", social: "g:social", email: "g:email", docs: "g:docs" };

export function computeLayout({ nodes: given, via, tall, group, arr: saved }: LayoutInput): MapLayout {
  const pos: Record<string, Pos> = {}, boxes: Box[] = [], lines: Line[] = [];
  const own = saved?.n ?? {};
  const rank = new Map((saved?.o ?? []).map((id, i) => [id, i]));
  const vis = rank.size ? [...given].sort((a, b) => (rank.get(a.id) ?? 1e9) - (rank.get(b.id) ?? 1e9)) : given;
  const shown = new Map(vis.map((n) => [n.id, n]));
  const parents = new Map(vis.map((n) => [n.id, parentIn(shown, via, n)]));
  const parentOf = (n: Node) => parents.get(n.id) ?? null;
  const under = new Map<string, Node[]>();
  for (const n of vis) {
    const p = parentOf(n);
    if (p) under.set(p.id, [...(under.get(p.id) ?? []), n]);
  }
  // Taken out of its group and put somewhere by hand.
  const loose = (n: Node) => !!own[n.id] && !isInfra(n.kind);
  const net = vis.filter((n) => layerOf(n.kind) === "net");
  const box = (key: string, label: string, items: Node[], x: number, y: number, cols: number, parent: string | null) => {
    const c = Math.min(cols, items.length), w = Math.max(c * CW, 126) + PAD * 2, h = HEAD + Math.ceil(items.length / c) * CH + 10;
    const b: Box = { key, label, x, y, w, h, parent, ids: items.map((n) => n.id) };
    boxes.push(b);
    const inset = (w - c * CW) / 2;
    items.forEach((n, i) => (pos[n.id] = { x: x + inset + (i % c) * CW + CW / 2, y: y + HEAD + Math.floor(i / c) * CH + 28 }));
    return b;
  };
  const grouped = (items: Node[]) => {
    const g = new Map<string, Node[]>();
    for (const n of items) {
      const t = groupTitle(n, group);
      g.set(t, [...(g.get(t) ?? []), n]);
    }
    return [...g];
  };
  // A big group gets more columns, so it doesn't become a tower.
  const wideCols = (n: number) => (n <= 8 ? 2 : Math.min(6, Math.ceil(Math.sqrt(n * 1.2))));
  const seen = new Set<string>();
  const kids = (p: Node) => {
    seen.add(p.id);
    const ch = (under.get(p.id) ?? []).filter((n) => layerOf(n.kind) === "net" && !seen.has(n.id));
    return { infra: ch.filter((x) => isInfra(x.kind)), groups: grouped(ch.filter((x) => !isInfra(x.kind) && !loose(x))) };
  };
  // Wide: a tree from the internet down, each parent centered over its children.
  const GAP = 18;
  interface Part {
    w: number;
    put: (x: number, y: number) => number;
  }
  const measure = (p: Node): Part => {
    const k = kids(p);
    const parts: Part[] = [
      ...k.groups.map(([t, items]): Part => ({
        w: Math.max(Math.min(wideCols(items.length), items.length) * CW, 126) + PAD * 2,
        put: (x, y) => {
          const b = box(boxKey(p.id, t), t, items, x, y - 36, wideCols(items.length), p.id);
          return b.x + b.w / 2;
        },
      })),
      ...k.infra.map(measure),
    ];
    const total = parts.reduce((a, c) => a + c.w, 0) + GAP * Math.max(0, parts.length - 1), w = Math.max(CW + 18, total);
    return {
      w,
      put(x, y) {
        let cx = x + (w - total) / 2;
        const mids = parts.map((c) => {
          const m = c.put(cx, y + 144);
          cx += c.w + GAP;
          return m;
        });
        const mid = mids.length ? (mids[0] + last(mids)) / 2 : x + w / 2;
        pos[p.id] = { x: mid, y };
        return mid;
      },
    };
  };
  const main = net.filter((n) => !parentOf(n) && isInfra(n.kind)), free = grouped(net.filter((n) => !parentOf(n) && !isInfra(n.kind) && !loose(n)));
  const pick = (f: (n: Node) => boolean) => vis.filter((n) => f(n) && !loose(n));
  const web = pick((n) => layerOf(n.kind) === "web"), docs = pick((n) => isFile(n.kind)), accounts = pick((n) => n.kind === "account"), emails = pick((n) => n.kind === "email"), company = pick((n) => layerOf(n.kind) === "company"), people = pick((n) => n.kind === "person");
  // People are drawn as an org chart: whoever others report to sits above them. People nobody
  // is linked to go in rows below it, so a long staff list doesn't become one endless row.
  const inPeople = new Set(people.map((n) => n.id));
  const orgBox = (x: number, y: number) => {
    const RH = 108;
    const boss = (n: Node) => {
      const p = parentOf(n);
      return p && inPeople.has(p.id) ? p : null;
    };
    const below = new Map<string, Node[]>();
    for (const n of people) {
      const b = boss(n);
      if (b) below.set(b.id, [...(below.get(b.id) ?? []), n]);
    }
    const of = (n: Node) => below.get(n.id) ?? [];
    const top = people.filter((n) => !boss(n)), trees = top.filter((n) => of(n).length), alone = top.filter((n) => !of(n).length);
    const span = (p: Node): number => Math.max(1, of(p).reduce((a, n) => a + span(n), 0)), deep = (p: Node): number => 1 + Math.max(0, ...of(p).map(deep));
    const tcols = trees.reduce((a, n) => a + span(n), 0), cols = Math.max(tcols, Math.min(alone.length, tall ? 3 : Math.max(4, tcols)));
    const rows = Math.max(0, ...trees.map(deep)), extra = Math.ceil(alone.length / Math.max(1, cols));
    const w = Math.max(cols * CW, 126) + PAD * 2, h = HEAD + (rows + extra) * RH - 8, left0 = x + (w - cols * CW) / 2;
    const put = (n: Node, left: number, lvl: number) => {
      pos[n.id] = { x: left + (span(n) * CW) / 2, y: y + HEAD + 28 + lvl * RH };
      let l = left;
      for (const k of of(n)) {
        put(k, l, lvl + 1);
        l += span(k) * CW;
      }
    };
    let l = left0;
    for (const n of trees) {
      put(n, l, 0);
      l += span(n) * CW;
    }
    alone.forEach((n, i) => (pos[n.id] = { x: left0 + (i % cols) * CW + CW / 2, y: y + HEAD + 28 + (rows + Math.floor(i / cols)) * RH }));
    const b: Box = { key: SIDE.people, label: "People", x, y, w, h, parent: null, ids: people.map((n) => n.id) };
    boxes.push(b);
    return b;
  };
  const inet = main.find((n) => n.kind === "internet")?.id ?? null;
  if (!tall) {
    let x = 0;
    for (const r of main) {
      const m = measure(r);
      m.put(x, 0);
      x += m.w + 36;
    }
    const cx = snap((inet && pos[inet]?.x) || pos[main[0]?.id]?.x || 0);
    // Beside the line to the internet: what's public on the left, people on the right.
    const cols = (n: number) => (n <= 9 ? 3 : Math.min(8, Math.ceil(Math.sqrt(n * 1.4))));
    const wd = (n: number) => Math.max(Math.min(cols(n), n) * CW, 126) + PAD * 2;
    let ly = -108, ry = -234, rw = 0;
    for (const [key, label, items, parent] of [[SIDE.web, "Websites and technology", web, inet], [SIDE.company, "Company", company, null]] as [string, string, Node[], string | null][]) if (items.length) ly += box(key, label, items, cx - 126 - wd(items.length), ly, cols(items.length), parent).h + 18;
    const rx = cx + 126;
    if (people.length) {
      const b = orgBox(rx, ry);
      ry += b.h + 18;
      rw = b.w;
    }
    if (accounts.length) rw = Math.max(rw, box(SIDE.social, "Social and online accounts", accounts, rx, ry, cols(accounts.length), null).w);
    const lift = (bs: Box[]) => {
      const low = Math.max(0, ...bs.map((b) => b.y + b.h - 342));
      if (low) for (const b of bs) {
        b.y -= low;
        for (const id of b.ids) pos[id].y -= low;
      }
    };
    let ey = -234;
    const ex = rx + rw + (rw ? 18 : 0);
    for (const [key, label, items] of [[SIDE.email, "Email addresses", emails], [SIDE.docs, "Files", docs]] as [string, string, Node[]][]) if (items.length) ey += box(key, label, items, ex, ey, items.length > 9 ? cols(items.length) : items.length > 3 ? 2 : 1, null).h + 18;
    // A column that grows gets taller upwards, never down into the network.
    const side = boxes.filter((b) => (Object.values(SIDE) as string[]).includes(b.key));
    lift(side.filter((b) => b.x < cx));
    lift(side.filter((b) => b.x > cx && b.x < ex));
    lift(side.filter((b) => b.x >= ex));
    let fx = 0;
    const fy = GRID * Math.ceil(Math.max(0, ...boxes.map((b) => b.y + b.h), ...Object.values(pos).map((p) => p.y + 60)) / GRID) + 36;
    for (const [t, items] of free) fx += box(boxKey(null, t), t, items, fx, fy, wideCols(items.length), null).w + GAP;
  } else {
    // Narrow: the same tree as an outline, so names stay readable on a phone.
    let y = 0;
    const walk = (p: Node, x: number) => {
      pos[p.id] = { x, y };
      y += 72;
      const k = kids(p), chain = p.kind === "internet" || p.kind === "isp";
      for (const [t, items] of k.groups) y += box(boxKey(p.id, t), t, items, x + 36, y + 18, 2, p.id).h + 18;
      for (const c of k.infra) {
        y += 36;
        walk(c, chain ? x : x + 72);
      }
    };
    for (const r of main) {
      walk(r, 36);
      y += 36;
    }
    for (const [t, items] of free) y += box(boxKey(null, t), t, items, 0, y, 2, null).h + 18;
    if (web.length) y += box(SIDE.web, "Websites and technology", web, 0, y, 3, null).h + 18;
    if (company.length) y += box(SIDE.company, "Company", company, 0, y, 3, null).h + 18;
    if (people.length) y += orgBox(0, y).h + 18;
    for (const [key, label, items] of [[SIDE.social, "Social and online accounts", accounts], [SIDE.email, "Email addresses", emails], [SIDE.docs, "Files", docs]] as [string, string, Node[]][]) if (items.length) y += box(key, label, items, 0, y, 3, null).h + 18;
  }
  const moveBox = (b: Box, x: number, y: number) => {
    for (const id of b.ids) pos[id] = { x: pos[id].x + x - b.x, y: pos[id].y + y - b.y };
    b.x = x;
    b.y = y;
  };
  const inBox = new Map(boxes.flatMap((b) => b.ids.map((id) => [id, b] as const)));
  // Anything a loop kept out of the tree still gets a place.
  let stray = 0;
  for (const n of vis) if (!pos[n.id]) pos[n.id] = { x: 36 + stray++ * 90, y: -162 };
  if (!saved) {
    for (const b of boxes) moveBox(b, snap(b.x), snap(b.y));
    for (const n of vis) if (!inBox.has(n.id)) pos[n.id] = { x: snap(pos[n.id].x), y: snap(pos[n.id].y) };
  } else {
    // Your arrangement: things stay where they are. Anything new goes to a free spot near what it hangs off.
    const taken: Rect[] = [];
    for (const b of boxes) if (saved.b[b.key]) {
      moveBox(b, saved.b[b.key].x, saved.b[b.key].y);
      taken.push(b);
    }
    for (const n of vis) if (own[n.id]) {
      pos[n.id] = { x: own[n.id].x, y: own[n.id].y };
      taken.push(rectOf(n, pos[n.id]));
    }
    const spot = (r: Rect, at: Pos | null, set: (x: number, y: number) => void) => {
      const x0 = at ? at.x - r.w / 2 : r.x, y0 = at ? at.y + 100 : r.y;
      for (let ring = 0; ring < 60; ring++) for (const dx of ring ? [0, 1, -1, 2, -2, 3, -3] : [0]) {
        const t = { ...r, x: snap(x0 + dx * 72), y: snap(y0 + ring * GRID * 2) };
        if (taken.some((o) => hits(t, o))) continue;
        set(t.x, t.y);
        taken.push(t);
        return;
      }
    };
    for (const n of vis) if (!inBox.has(n.id) && !own[n.id]) spot(rectOf(n, pos[n.id]), pos[parentOf(n)?.id ?? ""] ?? null, (x, y) => (pos[n.id] = n.kind === "note" ? { x: snap(x + 66), y: snap(y + 22) } : { x: snap(x + 26), y: snap(y + 26) }));
    for (const b of boxes) if (!saved.b[b.key]) spot(b, b.parent && b.key !== SIDE.web ? pos[b.parent] : null, (x, y) => moveBox(b, x, y));
  }

  // Lines go around whatever isn't one of their own two ends.
  const solid = vis.filter((n) => n.kind !== "note").map((n) => ({ ...rectOf(n, pos[n.id]), id: n.id }));
  const draw = (line: Omit<Line, keyof Path>, P: Rect, C: Rect, outline: boolean, ends: string[], ownBox?: Box) => {
    const obs: Rect[] = [
      ...boxes.filter((b) => b !== ownBox && !ends.some((id) => inBox.get(id) === b)),
      ...solid.filter((r) => !ends.includes(r.id) && (!inBox.has(r.id) || (inBox.get(r.id) !== ownBox && ends.some((id) => inBox.get(id) === inBox.get(r.id))))),
    ];
    const others = lines.filter((l) => l.a !== line.a).flatMap((l) => l.pts.slice(1).map((q, i): [Pt, Pt] => [l.pts[i], q]));
    lines.push({ ...line, ...wire(P, C, outline, obs, others) });
  };
  for (const b of boxes) {
    if (!b.parent || !pos[b.parent]) continue;
    const ns = b.ids.map((id) => shown.get(id)!), isWeb = b.key === SIDE.web, parent = shown.get(b.parent)!;
    draw({ sel: isWeb ? b.key : `l:${b.key}`, how: isWeb || ns.every((n) => n.how === "sure") ? "sure" : "guess", own: !isWeb && ns.every((n) => n.own), a: b.parent, ids: b.ids }, rectOf(parent, pos[b.parent]), b, tall, [b.parent], b);
  }
  for (const n of vis) {
    if (!((layerOf(n.kind) === "net" && !inBox.has(n.id)) || n.kind === "person")) continue;
    const p = parentOf(n);
    if (p && pos[p.id]) draw({ sel: `t:${n.id}`, how: n.how, own: !!n.own, a: p.id, ids: [n.id] }, rectOf(p, pos[p.id]), rectOf(n, pos[n.id]), tall && n.kind !== "person", [p.id, n.id]);
  }
  const pts: Pt[] = [...Object.values(pos).flatMap((p): Pt[] => [[p.x - 54, p.y - 32], [p.x + 54, p.y + 62]]), ...boxes.flatMap((b): Pt[] => [[b.x, b.y], [b.x + b.w, b.y + b.h]])];
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const min = (l: number[], z: number) => l.reduce((a, b) => Math.min(a, b), z), max = (l: number[], z: number) => l.reduce((a, b) => Math.max(a, b), z);
  return { pos, boxes, lines, inBox, x0: min(xs, 0), y0: min(ys, 0), x1: max(xs, 200), y1: max(ys, 100) };
}

/** From the first thing you move, the rest holds still instead of rearranging itself around it. */
export function freeze(L: MapLayout, have?: Arrangement): Arrangement {
  if (have) return have;
  const a: Arrangement = { n: {}, b: {} };
  for (const b of L.boxes) a.b[b.key] = { x: b.x, y: b.y };
  for (const id of Object.keys(L.pos)) if (!L.inBox.has(id)) a.n[id] = { x: L.pos[id].x, y: L.pos[id].y };
  return a;
}

/**
 * Straightens your own arrangement: nearly level things become level, and overlaps move apart
 * with room for a line in between, all of it on the grid.
 */
function straighten(L: MapLayout, nodes: Node[], arr: Arrangement): Arrangement {
  const a: Arrangement = { n: { ...arr.n }, b: { ...arr.b }, o: arr.o }, g = (v: number) => Math.round(v / GRID) * GRID;
  interface T {
    r: Rect;
    ax: number;
    ay: number;
    m?: 1;
    rank: number;
    put: (x: number, y: number) => void;
  }
  const items: T[] = [
    ...L.boxes.map((b): T => ({ r: { x: b.x, y: b.y, w: b.w, h: b.h }, ax: Math.floor(b.w / 2 / GRID) * GRID, ay: HEAD + 28, m: a.b[b.key]?.m, rank: 0, put: (x, y) => (a.b[b.key] = { ...a.b[b.key], x, y }) })),
    ...nodes.filter((n) => L.pos[n.id] && !L.inBox.has(n.id)).map((n): T => {
      const p = L.pos[n.id], r = rectOf(n, p), ax = p.x - r.x, ay = p.y - r.y;
      return { r: { x: r.x, y: r.y, w: r.w, h: r.h }, ax, ay, m: a.n[n.id]?.m, rank: 0, put: (x, y) => (a.n[n.id] = { ...a.n[n.id], x: x + ax, y: y + ay }) };
    }),
  ];
  // Rows, then columns: whatever is about a dot apart joins the line most of them are on already,
  // unless that makes it cover something.
  const clash = (t: T, r: Rect) => items.some((o) => o !== t && hits(r, o.r, GRID));
  for (const t of items) {
    t.r.x = g(t.r.x + t.ax) - t.ax;
    t.r.y = g(t.r.y + t.ay) - t.ay;
  }
  for (const [k, o] of [["y", "ay"], ["x", "ax"]] as ["x" | "y", "ax" | "ay"][]) {
    const at = (t: T) => t.r[k] + t[o], s = [...items].sort((p, q) => at(p) - at(q));
    for (let i = 0; i < s.length; ) {
      let j = i;
      while (j < s.length && at(s[j]) - at(s[i]) <= GRID) j++;
      const row = s.slice(i, j), n = (v: number) => row.filter((t) => at(t) === v).length;
      const line = row.map(at).reduce((v, w) => (n(w) > n(v) ? w : v));
      for (const t of row) {
        const c = { ...t.r, [k]: line - t[o] };
        if (!clash(t, c) || clash(t, t.r)) t.r = c;
      }
      i = j;
    }
  }
  // What you moved keeps its place, then whatever is covered least. Only what is in the way looks
  // for the nearest free spot.
  const shared = (p: Rect, q: Rect) => Math.max(0, Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x)) * Math.max(0, Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y));
  for (const t of items) t.rank = t.m ? -1 : items.reduce((v, o) => v + (o === t ? 0 : shared(t.r, o.r)), 0);
  const done: Rect[] = [];
  for (const t of items.sort((p, q) => p.rank - q.rank || p.r.y - q.r.y || p.r.x - q.r.x)) {
    const [dx, dy] = SPOTS.find(([x, y]) => {
      const c = { ...t.r, x: t.r.x + x, y: t.r.y + y };
      return !done.some((d) => hits(c, d, GRID));
    }) ?? [0, 0];
    t.r.x += dx;
    t.r.y += dy;
    done.push(t.r);
    t.put(t.r.x, t.r.y);
  }
  return a;
}
const SPOTS: Pt[] = [];
for (let dx = -40; dx <= 40; dx++) for (let dy = -40; dy <= 40; dy++) SPOTS.push([dx * GRID, dy * GRID]);
SPOTS.sort((p, q) => Math.hypot(...p) - Math.hypot(...q));

/** Tidy up. One pass can bring new neighbors together, so it repeats until nothing moves. */
export function tidy(input: LayoutInput & { arr: Arrangement }): Arrangement {
  let arr = input.arr;
  for (let i = 0; i < 6; i++) {
    const next = straighten(computeLayout({ ...input, arr }), input.nodes, arr);
    if (JSON.stringify(next) === JSON.stringify(arr)) return next;
    arr = next;
  }
  return arr;
}

/** Puts an item that was dropped inside its own group at the nearest place in it. */
export function reorder(input: LayoutInput & { arr: Arrangement }, id: string, p: Pos): Arrangement {
  const n = { ...input.arr.n };
  delete n[id];
  const arr = { ...input.arr, n };
  const L = computeLayout({ ...input, arr });
  const box = L.inBox.get(id);
  if (!box) return arr;
  const near = box.ids.map((x) => [x, Math.hypot(L.pos[x].x - p.x, L.pos[x].y - p.y)] as const).sort((a, b) => a[1] - b[1])[0][0];
  if (near === id) return arr;
  const o = [...(arr.o ?? []), ...input.nodes.map((x) => x.id).filter((x) => !arr.o?.includes(x))];
  const after = o.indexOf(id) < o.indexOf(near);
  o.splice(o.indexOf(id), 1);
  o.splice(o.indexOf(near) + (after ? 1 : 0), 0, id);
  return { ...arr, o };
}
