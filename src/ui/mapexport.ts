// The map as a file: a picture, a drawing, an editable diagram or a table, and as part of the
// report. Always in light colors, since it ends up on paper or in a chat.

import { buildAtlas, factsOf, INTERNET, kindName, listed, title, type Atlas, type Item } from "../core/atlas";
import { sourceOf } from "../core/facts";
import { KINDS } from "../core/kinds";
import { arrKey, computeLayout, curve, type Arrangement, type Grouping, type MapLayout } from "../core/maplayout";
import type { ProjectFile } from "../core/project";
import { PATHS } from "./icon-paths";
import { b64 } from "../backup/archive";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const PERSONAL = ["person", "account", "email", "doc", "photo", "message", "org", "place", "vehicle", "interest", "note", "other"];

/** A copy without addresses or names: each thing becomes its kind and a number. */
export function anonymous(a: Atlas): Atlas {
  const count = new Map<string, number>();
  const items = a.items.map((n): Item => {
    if (n.id === INTERNET) return n;
    const c = (count.get(n.kind) ?? 0) + 1;
    count.set(n.kind, c);
    // A device's own name often has someone's name in it.
    return { ...n, name: `${kindName(n)} ${c}`, ip: undefined, sub: n.kind === "account" || PERSONAL.includes(n.kind) ? undefined : n.sub && !/[@.\d]/.test(n.sub) ? n.sub : undefined, room: n.room };
  });
  const by = new Map(items.map((n) => [n.id, n]));
  return { items, links: a.links, get: (id) => by.get(a.get(id)?.id ?? "") };
}

export interface MapOptions {
  tall?: boolean;
  group?: Grouping;
  hide?: boolean;
  /** Whether an item is on the map as shown now. */
  shown?: (n: Item) => boolean;
  allLinks?: boolean;
}
export function pictureOf(p: ProjectFile, o: MapOptions = {}): { a: Atlas; nodes: Item[]; L: MapLayout } {
  const full = buildAtlas(p), a = o.hide ? anonymous(full) : full, tall = o.tall ?? false, group = o.group ?? "kind";
  const nodes = a.items.filter((n) => !n.hidden && (o.shown?.(n) ?? true) && !(o.hide && n.kind === "note"));
  const arr = p.mapArr?.find((x) => x.id === arrKey(tall, group)) as Arrangement | undefined;
  return { a, nodes, L: computeLayout({ nodes, via: (id) => a.get(id)?.via, tall, group, arr }) };
}

const art = new Map<string, string>();
async function artOf(names: string[]) {
  for (const n of names) if (!art.has(n)) {
    const r = await fetch(`./art/${n}.svg`).catch(() => null);
    if (r?.ok) art.set(n, `data:image/svg+xml;base64,${b64(new Uint8Array(await r.arrayBuffer()))}`);
  }
}

/** The map as one SVG that needs nothing else. */
export async function mapSvg(p: ProjectFile, o: MapOptions = {}): Promise<{ svg: string; w: number; h: number }> {
  const { a, nodes, L } = pictureOf(p, o), M = 20, x = L.x0 - M, y = L.y0 - M, w = Math.ceil(L.x1 - L.x0 + M * 2), h = Math.ceil(L.y1 - L.y0 + M * 2);
  await artOf([...new Set(nodes.map((n) => KINDS[n.kind].art).filter((v): v is string => !!v))]);
  const F = `font-family="-apple-system, 'Segoe UI', Roboto, sans-serif"`;
  const line = (d: string, how: string, own?: boolean, free?: boolean) => `<path d="${d}" fill="none" stroke="${own ? "#8f3bc0" : free ? "#007aff" : "#8e8e93"}" stroke-width="2" stroke-linejoin="round"${how === "guess" ? ' stroke-dasharray="6 5"' : ""}/>`;
  const text = (s: string, tx: number, ty: number, size: number, color: string, weight = 400) => `<text x="${tx}" y="${ty}" ${F} font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="middle">${esc(s)}</text>`;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${w}" height="${h}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#f2f2f7"/><defs>${[...new Set(nodes.map((n) => n.kind))].map((k) => `<linearGradient id="m-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${KINDS[k].colors[0]}"/><stop offset="1" stop-color="${KINDS[k].colors[1]}"/></linearGradient>`).join("")}</defs>`;
  for (const b of L.boxes) s += `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="16" fill="#fff" stroke="#d1d1d6"/><text x="${b.x + 14}" y="${b.y + 19}" ${F} font-size="12" font-weight="600" fill="#6c6c70">${esc(clip(b.label, Math.floor((b.w - 20) / 7)))}</text>`;
  for (const l of L.lines) s += line(l.d, l.how, l.own);
  const tags: string[] = [];
  if (o.allLinks) for (const l of a.links) {
    const c = L.pos[l.a] && L.pos[l.b] ? curve(L, nodes, l.a, l.b) : null;
    if (c) s += line(c.d, l.how, l.own, true);
  }
  for (const n of nodes) {
    const q = L.pos[n.id], k = KINDS[n.kind];
    if (!q) continue;
    if (n.kind === "note") {
      const rows = (n.name.match(/.{1,20}(\s|$)|\S{1,20}/g) ?? ["Note"]).map((r) => r.trim());
      s += `<rect x="${q.x - 66}" y="${q.y - 22}" width="132" height="${rows.length * 16 + 18}" rx="8" fill="#fff3b8" stroke="#e5c94f"/>${rows.map((r, i) => text(r, q.x, q.y - 2 + i * 16, 12, "#3a3000", 500)).join("")}`;
      continue;
    }
    const pic = k.art && art.get(k.art), acc = n.kind === "account" && n.sub, name = acc ? n.sub!.split(",")[0] : title(n), sub = acc ? n.name : n.ip && n.ip !== name ? n.ip : (n.sub ?? "");
    s += `<g${n.lead || n.gone ? ' opacity="0.6"' : ""}><circle cx="${q.x}" cy="${q.y}" r="24" fill="url(#m-${n.kind})"/>${pic ? `<image href="${pic}" x="${q.x - 21.6}" y="${q.y - 21.6}" width="43.2" height="43.2"/>` : `<path transform="translate(${q.x - 12.96} ${q.y - 12.96}) scale(1.08)" d="${PATHS[k.icon] ?? PATHS.info}" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`}${text(clip(name, 15), q.x, q.y + 39, 12, "#1c1c1e", 600)}${text(clip(sub, 18), q.x, q.y + 53, 11, "#6c6c70")}${n.problems.length ? `<circle cx="${q.x + 19}" cy="${q.y - 18}" r="9.5" fill="#d92c20" stroke="#fff" stroke-width="2"/>${text(String(n.problems.length), q.x + 19, q.y - 14, 11, "#fff", 700)}` : ""}</g>`;
  }
  return { svg: `${s}${tags.join("")}</svg>`, w, h };
}

export async function mapPng(p: ProjectFile, o: MapOptions = {}): Promise<Uint8Array> {
  const { svg, w, h } = await mapSvg(p, o);
  const img = new Image();
  img.src = `data:image/svg+xml;base64,${b64(new TextEncoder().encode(svg))}`;
  await img.decode();
  // Twice the size for sharp print, within what browsers can draw.
  const k = Math.min(2, 12_000 / Math.max(w, h)), c = document.createElement("canvas");
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/png"));
  if (!blob) throw new Error("The picture is too large to make here. Try the drawing (SVG) instead.");
  return new Uint8Array(await blob.arrayBuffer());
}

/** An editable diagram for diagrams.net and Lucidchart. */
export function mapDrawio(p: ProjectFile, o: MapOptions = {}): string {
  const { a, nodes, L } = pictureOf(p, o), ids = new Map<string, string>(), id = (k: string) => ids.get(k) ?? (ids.set(k, `c${ids.size + 2}`), ids.get(k)!);
  const cell = (k: string, value: string, style: string, x: number, y: number, w: number, h: number) => `<mxCell id="${id(k)}" value="${esc(value)}" style="${style}" vertex="1" parent="1"><mxGeometry x="${Math.round(x)}" y="${Math.round(y)}" width="${w}" height="${h}" as="geometry"/></mxCell>`;
  const edge = (from: string, to: string, label: string, how: string, i: number) => `<mxCell id="e${i}" value="${esc(label)}" style="edgeStyle=orthogonalEdgeStyle;rounded=1;endArrow=none;html=0;strokeWidth=2;strokeColor=#8E8E93;${how === "guess" ? "dashed=1;" : ""}" edge="1" parent="1" source="${id(from)}" target="${id(to)}"><mxGeometry relative="1" as="geometry"/></mxCell>`;
  let s = "", e = 0;
  for (const b of L.boxes) s += cell(b.key, b.label, "rounded=1;arcSize=6;html=0;verticalAlign=top;align=left;spacingLeft=10;fillColor=#FFFFFF;strokeColor=#D1D1D6;fontStyle=1;", b.x, b.y, Math.round(b.w), Math.round(b.h));
  for (const n of nodes) {
    const q = L.pos[n.id];
    if (!q) continue;
    if (n.kind === "note") s += cell(n.id, n.name, "shape=note;size=12;whiteSpace=wrap;html=0;fillColor=#FFF3B8;strokeColor=#E5C94F;", q.x - 66, q.y - 22, 132, 60);
    else s += cell(n.id, [title(n), n.ip && n.ip !== title(n) ? n.ip : n.sub].filter(Boolean).join("\n").replace(/\n/g, "\u2028"), `ellipse;html=0;verticalLabelPosition=bottom;verticalAlign=top;fillColor=${KINDS[n.kind].colors[1]};strokeColor=none;`, q.x - 24, q.y - 24, 48, 48).replaceAll("\u2028", "&#10;");
  }
  for (const l of L.lines) {
    const box = L.boxes.find((b) => l.sel === `l:${b.key}`);
    s += edge(l.a, box ? box.key : l.ids[0], "", l.how, e++);
  }
  if (o.allLinks) for (const l of a.links) if (L.pos[l.a] && L.pos[l.b]) s += edge(l.a, l.b, l.label, l.how, e++);
  return `<mxfile host="FluidNettest"><diagram name="Network map"><mxGraphModel grid="1" gridSize="18" page="0" background="#F2F2F7"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${s}</root></mxGraphModel></diagram></mxfile>`;
}

const cellOf = (v: string) => {
  // A value that starts like a formula would run in a spreadsheet.
  const t = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};
/** Everything as a table: one row per item, with its sources. */
export function everythingCsv(p: ProjectFile, hide = false): string {
  const full = buildAtlas(p), a = hide ? anonymous(full) : full;
  const rows = listed(a).map((n) => {
    const top = a.get(n.via), links = a.links.filter((l) => l.a === n.id).map((l) => `${l.label}: ${title(a.get(l.b)!)}`);
    return [title(n), kindName(n), n.ip ?? "", n.sub ?? "", n.room ?? "", top ? title(top) : "", top ? (n.how === "sure" ? "Confirmed" : "Assumed") : "", n.problems.length ? `${n.problems.length} (${n.problems[0].sev})` : "", links.join("; "), hide ? "" : factsOf(n).map(([k, v]) => `${k}: ${v[0].v}`).join("; "), [...new Set(n.from.map((f) => sourceOf(f.tool).label))].join("; ")];
  });
  return [["Name", "Type", "Address", "Role or detail", "Room", "Connects through or reports to", "How sure", "Problems", "Connections", "Facts", "Found by"], ...rows].map((r) => r.map(cellOf).join(",")).join("\r\n");
}

/** The map for the project's report, when it's turned on. */
export async function reportMap(p: ProjectFile): Promise<string> {
  if (!p.mapReport) return "";
  const { svg } = await mapSvg(p, { hide: p.mapReport === "hidden" });
  return svg.replace(/ width="\d+" height="\d+"/, ' style="width:100%;height:auto"');
}
