// Everything a project knows, as one record per thing: devices, what each tool said about them,
// what Collect found, what you added, and how it all connects. Everything, the Map, Timeline and
// Analysis all read this. It is worked out from the project each time and never saved.
//
// What you change is kept apart from what the tools found (mapSet, mapLinks, mapItems), so a new
// scan can't overwrite it and "go back to what the tools found" is always possible.

import { addressesOf, displayName } from "./devices";
import { cleanTarget, day, type FactCheck, type ToolFacts } from "./facts";
import * as I from "./intel";
import { areaOf, deviceKind, isInfra, KINDS, layerOf, type Area, type Kind } from "./kinds";
import type { Arrangement, Node } from "./maplayout";
import { parseIp, type FindingRec, type ProjectFile, type Severity } from "./project";

export type How = "sure" | "guess";

/** Something you added by hand. */
export interface MapItem {
  id: string;
  kind: Kind;
  name: string;
  /** With an address, later scans fill in the rest instead of adding it again. */
  ip?: string;
  sub?: string;
  created: number;
}
/** What you changed about one item, by its id. Only the fields you touched are here. */
export interface MapSet {
  id: string;
  name?: string;
  kind?: Kind;
  room?: string;
  sub?: string;
  /** What it connects through, or who a person reports to. "" for nothing. */
  via?: string;
  how?: How;
  hidden?: boolean;
  /** Left the company. */
  gone?: boolean;
  /** Ticked off on the list for someone leaving. */
  off?: string[];
  /** The answer you chose where two tools disagree. */
  use?: Record<string, string>;
}
/** A line you made, or your changes to one a tool made (same id). */
export interface MapLink {
  id: string;
  a: string;
  b: string;
  label: string;
  how: How;
  /** You deleted it. */
  cut?: boolean;
  created: number;
}
export interface MapArr extends Arrangement {
  /** wide-kind, tall-kind, wide-room or tall-room. */
  id: string;
}

export interface Src {
  tool: string;
  at: number;
  list: [string, string][];
  run?: string;
  /** Where it was found, for something Collect saved. */
  source?: string;
}
export interface Problem {
  /** The finding. */
  id: string;
  sev: Severity;
  title: string;
}
export interface Item extends Node {
  /** Every id it is known by: the device, the entity and what you added can be one thing. */
  refs: string[];
  name: string;
  ip?: string;
  sub?: string;
  /** What the tools said about its connection, when you changed it. */
  auto?: { via?: string; how: How };
  /** How the connection is known. */
  why?: string;
  problems: Problem[];
  from: Src[];
  /** You added it. */
  mine?: boolean;
  isNew?: boolean;
  /** Outside the project's scope: noted, never touched. */
  lead?: boolean;
  hidden?: boolean;
  gone?: boolean;
  off?: string[];
  /** Its device in the project, or its entity in Intel. */
  device?: string;
  entity?: string;
  area: Area | null;
  /** YYYY-MM or a time it is from, for the timeline. */
  first?: string;
}
export interface Rel {
  id: string;
  a: string;
  b: string;
  label: string;
  how: How;
  own?: boolean;
  /** The tools' own version, when you changed it. */
  auto?: { a: string; b: string; label: string; how: How };
  why?: string;
  tool?: string;
}
export interface Atlas {
  items: Item[];
  links: Rel[];
  get: (id: string | null | undefined) => Item | undefined;
}

export const INTERNET = "inet";
const COLLECTOR_TOOL: Record<string, string> = { DNS: "dns", "Certificate transparency": "recon", RDAP: "rdap", "Website crawl": "collect", "Document metadata": "docs", "Email pattern": "collect", "Breach exposure": "leaked", "Manual capture": "you", Project: "you" };
const ENTITY_KIND: Record<I.EntityType, Kind> = { org: "org", person: "person", account: "account", email: "email", domain: "site", ip: "site", cert: "cert", vehicle: "vehicle", interest: "interest", doc: "doc", place: "place", tech: "tech", exposure: "other", note: "other" };
/** Collect's own words for a connection, as people read them. */
const LINK_WORDS: Record<string, string> = { owns: "Owns", "resolves to": "Points to", subdomain: "Name in", "also names": "Same certificate", website: "Website", runs: "Built with", address: "Contact address", hosts: "Has the file", author: "Written by", "probably uses": "Probably uses", "company page": "Company page", "work profile": "Work profile", "personal account": "Personal account", "sent to": "Sent to", "sent from": "Sent from", "taken at": "Taken at", "found by you": "Connected", mail: "Mail goes to", "verified for": "Uses", "same person?": "Might be the same as" };
export const linkWord = (l: string) => LINK_WORDS[l.toLowerCase()] ?? (l ? l[0].toUpperCase() + l.slice(1) : "Connected");
/** The same line, read from its other end. */
const BACK: Record<string, string> = { "Written by": "Wrote", "Made on": "Made here", "Probably uses": "Probably used by", Uses: "Used by", Owns: "Owned by", "Owner of": "Owner", "Director of": "Director", Office: "Office of", Website: "Website of", "Company page": "Company page of", "Work profile": "Work profile of", "Personal account": "Personal account of", "Contact address": "Contact address of", "Uses the name of": "Name used by", "Posts on": "Posted on by", "Points to": "Pointed to by", "Served by": "Serves", "Name in": "Part of", "Has the file": "Found on", "Mail goes to": "Handles mail for", "Built with": "Used by", "Same certificate": "Same certificate as", "Taken at": "Photo taken here", "Sent to": "Received", "Sent from": "Sent", "Account of": "Account", Connected: "Connected", "Looks after": "Looked after by", "Can sign in to": "Can sign in", "Admin of": "Admin", "Can post on": "Can post here", "Might be the same as": "Might be the same as" };
export const backWord = (l: string) => BACK[l] ?? `${l} (from there)`;
const PHOTO = /\.(jpe?g|png|heic|webp|gif|tiff?|mp4|mov|m4a|mp3|wav)$/i, MAIL = /\.(eml|msg)$/i;

const low = (s: string | undefined) => (s ?? "").trim().toLowerCase();
const isName = (s: string) => /^[a-z0-9_-]+(\.[a-z0-9_-]+)+$/i.test(s) && /[a-z]/i.test(s.split(".").pop()!);
const isPrivate = (ip: string) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|f[cde])/i.test(ip);
const monthName = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleDateString("en-GB", { month: "short", year: "numeric" });

/** Who usually answers to whom, from a job title: 0 runs the place, 1 leads a team, 2 is on one. */
function titleRank(role: string): number {
  if (!role) return -1;
  if (/\b(owner|founder|ceo|president|managing director|chief executive)\b/i.test(role)) return 0;
  if (/\b(director|head|chief|manager|lead|supervisor|c[tifo]o)\b/i.test(role)) return 1;
  return 2;
}
const roleOf = (it: Item) => it.sub || it.from.flatMap((f) => f.list).find(([k]) => /^(role|job|title)$/i.test(k))?.[1] || "";

export function buildAtlas(p: ProjectFile): Atlas {
  const items: Item[] = [], alias = new Map<string, Item>(), byAddress = new Map<string, Item>();
  const make = (id: string, kind: Kind, name: string, x: Partial<Item> = {}): Item => {
    const it: Item = { id, refs: [id], kind, name, how: "sure", problems: [], from: [], area: null, ...x };
    items.push(it);
    alias.set(id, it);
    return it;
  };
  const known = (it: Item, ...names: (string | undefined)[]) => {
    for (const n of names) if (low(n) && !byAddress.has(low(n))) byAddress.set(low(n), it);
  };
  const also = (it: Item, ref: string) => {
    it.refs.push(ref);
    alias.set(ref, it);
  };
  const join = new Map<string, Item>(); // hand-made items that aren't devices, by kind and name

  // 1. What you added. Later finds of the same thing join these records, so your places stay.
  for (const m of p.mapItems ?? []) {
    const it = make(m.id, m.kind, m.name, { ip: m.ip || undefined, sub: m.sub || undefined, mine: true, from: [{ tool: "you", at: m.created, list: [] }] });
    known(it, m.ip);
    if (layerOf(m.kind) !== "note" && m.name) {
      join.set(`${m.kind}:${low(m.name)}`, it);
      if (["domain", "site", "email"].includes(m.kind)) known(it, m.name);
    }
  }

  // 2. Devices.
  const gateways = new Set((p.toolFacts ?? []).filter((f) => f.list.some(([k, v]) => k === "Role" && v === GATEWAY)).map((f) => f.target));
  for (const d of p.devices ?? []) {
    const addresses = addressesOf(d), ref = `d:${d.id}`;
    const have = addresses.map((a) => byAddress.get(a)).find((x) => x?.mine && !x.device);
    const isIp = !!parseIp(d.ip);
    const kind = addresses.some((a) => gateways.has(a)) && deviceKind(d.kind) !== "firewall" ? "router" : !isIp && !isPrivate(d.ip) && deviceKind(d.kind) === "device" && isName(d.ip) && !/\.(local|lan|home|internal|arpa)$/i.test(d.ip) ? "site" : deviceKind(d.kind);
    const it = have ?? make(ref, kind, displayName(d) === "Unknown device" ? (d.vendor ?? "") : displayName(d));
    if (have) also(have, ref);
    if (have && !have.name) have.name = displayName(d);
    if (have && have.kind === "device") have.kind = kind;
    it.device = d.id;
    it.ip = isIp ? d.ip : it.ip;
    it.isNew = d.isNew;
    it.two = true;
    known(it, ...addresses);
    const list: [string, string][] = ([["Address", d.ip], ["MAC", d.mac], ["Maker", d.vendor], ["Network name", d.hostname], ["Looks like", d.kind], ["Open ports", (d.ports ?? []).join(", ")], ["Announces", (d.services ?? []).slice(0, 4).join(", ")], ["First seen", day(d.firstSeen)], ["Last seen", day(d.lastSeen)]] as [string, string | undefined][]).filter((x): x is [string, string] => !!x[1]);
    it.from.push({ tool: "devices", at: d.lastSeen, list });
    const said: [string, string][] = [];
    if (d.label) said.push(["Your name for it", d.label]);
    if (d.note) said.push(["Your note", d.note]);
    if (d.known) said.push(["Yours", "Yes"]);
    if (said.length) it.from.unshift({ tool: "you", at: d.firstSeen, list: said });
  }

  // 3. What Collect found.
  const sources = new Map((p.intelSources ?? []).map((s) => [s.id, s]));
  const root = I.rootDomain(p).toLowerCase(), rootOf = (n: string) => !!root && low(n) === root;
  for (const e of p.intelEntities ?? []) {
    if (e.type === "exposure") continue; // shown on the address it is about
    const ref = `e:${e.id}`;
    let kind = ENTITY_KIND[e.type];
    if (e.type === "domain" && (rootOf(e.label) || e.label.split(".").length === 2)) kind = "domain";
    if (e.type === "doc" && (PHOTO.test(e.label) || e.sub === "Photo")) kind = "photo";
    if (e.type === "doc" && MAIL.test(e.label)) kind = "message";
    const net = e.type === "ip" || e.type === "domain" || e.type === "email";
    const have = (e.device && alias.get(`d:${e.device}`)) || (net ? byAddress.get(low(e.label)) : undefined) || join.get(`${kind}:${low(e.label)}`);
    const web = e.type === "account" && /^(https?:\/\/|[\w-]+(\.[\w-]+)+\/)/i.test(e.label);
    const it = have ?? make(ref, kind, web ? I.handleOf(e.label) : e.label, { sub: web ? I.platformOf(e.label) : e.sub });
    if (have) also(have, ref);
    if (have && !have.sub) have.sub = e.sub;
    it.entity ??= e.id;
    it.first = e.first;
    if (e.type === "ip") it.ip ??= e.label;
    if (e.scope === "out" && !it.device) it.lead = true;
    if (net) known(it, e.label);
    const by = new Map<string, [string, string][]>();
    for (const f of e.facts) by.set(f.source, [...(by.get(f.source) ?? []), [f.key, f.value]]);
    if (!by.size) by.set("", []);
    for (const [id, list] of by) {
      const s = sources.get(id);
      it.from.push({ tool: s ? COLLECTOR_TOOL[s.collector] ?? "collect" : "you", at: s?.at ?? e.created, list, source: s?.id });
    }
    if (e.note) it.from.unshift({ tool: "you", at: e.created, list: [["Your note", e.note]] });
  }
  for (const e of p.intelEntities ?? []) if (e.type === "exposure") {
    const about = e.facts.find((f) => f.key === "Address")?.value;
    const it = about ? byAddress.get(low(about)) : undefined;
    if (it) alias.set(`e:${e.id}`, it);
  }

  // 4. What each tool answered. Something only a tool knows gets a record of its own.
  for (const f of p.toolFacts ?? []) {
    let it = byAddress.get(f.target);
    if (!it) {
      const ip = !!parseIp(f.target);
      if (!ip && !isName(f.target) && !f.target.includes("@")) continue;
      it = make(`t:${f.target}`, f.target.includes("@") ? "email" : ip ? (isPrivate(f.target) ? "device" : "site") : rootOf(f.target) || f.target.split(".").length === 2 ? "domain" : "site", f.target, { ip: ip ? f.target : undefined });
      known(it, f.target);
    }
    it.from.push({ tool: f.tool, at: f.at, list: f.list, run: f.run });
  }

  // 5. The way out: internet, the connection, the router, then everything that answers behind it.
  const at = (i: string) => byAddress.get(i);
  const routers = items.filter((i) => i.kind === "router" || i.kind === "firewall");
  const gw = [...gateways].map(at).find(Boolean) ?? routers.find((i) => /\.1$/.test(i.ip ?? "")) ?? routers[0];
  const line = (p.toolFacts ?? []).find((f) => f.tool === "net" && f.list.some(([k]) => k === "Public address"));
  const isp = items.find((i) => i.kind === "isp") ?? (line ? at(line.target) : undefined);
  if (isp && line && !isp.mine) {
    isp.kind = "isp";
    isp.name = line.list.find(([k]) => k === "Provider")?.[1] || KINDS.isp.label;
    isp.ip = line.target;
  }
  if (items.some((i) => layerOf(i.kind) === "net") || line) make(INTERNET, "internet", "Internet");
  if (isp) Object.assign(isp, { via: INTERNET, how: "sure", why: "This network's public address." });
  if (gw) Object.assign(gw, { via: isp && isp !== gw ? isp.id : INTERNET, how: gateways.size ? "sure" : "guess", why: gateways.size ? "Your device sends everything for the internet through it." : "It looks like the router of this network." });
  for (const it of items) {
    if (it.via || it === gw || it.kind === "internet" || layerOf(it.kind) !== "net" || !gw) continue;
    if (it.mine && !it.device) continue; // you say where your own things go
    it.via = gw.id;
    it.how = "guess";
    it.why = "It answers on the same network, but a scan can't see the cable or Wi‑Fi in between.";
  }
  // People, when exactly one title is above the others.
  const staff = items.filter((i) => i.kind === "person").map((i) => ({ i, r: titleRank(roleOf(i)) }));
  for (const { i, r } of staff) {
    if (r < 1) continue;
    const above = [...new Set(staff.map((s) => s.r).filter((x) => x >= 0 && x < r))].sort((a, b) => b - a)[0];
    const boss = staff.filter((s) => s.r === above);
    if (above !== undefined && boss.length === 1) Object.assign(i, { via: boss[0].i.id, how: "guess", why: "Guessed from their job titles." });
  }

  // 6. How things connect.
  const links: Rel[] = [];
  const rel = (id: string, a: Item | undefined, b: Item | undefined, label: string, how: How, why: string, tool?: string) => {
    if (a && b && a !== b && !links.some((l) => l.label === label && l.a === a.id && l.b === b.id)) links.push({ id, a: a.id, b: b.id, label, how, why, tool });
  };
  for (const l of p.intelLinks ?? []) {
    if (l.label === "found in") continue;
    const s = sources.get(l.source), tool = s ? COLLECTOR_TOOL[s.collector] ?? "collect" : "you";
    rel(l.id, alias.get(`e:${l.a}`), alias.get(`e:${l.b}`), linkWord(l.label), l.verified ? "sure" : "guess", `${s ? `${s.collector}: ${s.name}.` : "Noted by you."}${l.until ? ` It ended in ${monthName(l.until)}.` : ""}`, tool);
  }
  const prints = new Map<string, Item[]>();
  for (const f of p.toolFacts ?? []) {
    const me = at(f.target);
    if (!me) continue;
    for (const [k, v] of f.list) {
      if (k === "Points to") for (const ip of v.split(", ")) rel(`x:${f.target}>${ip}`, me, at(ip), "Points to", "sure", "The name's public DNS record.", f.tool);
      if (k === "Mail goes to") for (const m of v.split(", ")) { const host = low(m.split(/\s+/).pop()).replace(/\.$/, ""); rel(`x:${f.target}>m:${host}`, me, at(host), "Mail goes to", "sure", "The domain's mail record.", f.tool); }
      if (k === "Certificate fingerprint" && v) prints.set(v, [...(prints.get(v) ?? []), me]);
    }
  }
  for (const [print, list] of prints) {
    const inside = list.filter((i) => layerOf(i.kind) === "net");
    for (const site of list.filter((i) => layerOf(i.kind) === "web")) for (const d of inside) rel(`x:cert:${print.slice(0, 8)}:${site.id}:${d.id}`, site, d, "Served by", "sure", "The same certificate answers outside and on this device.", "tls");
  }

  // 7. What you changed, on top.
  // Something only a tool knew ("t:address") can have become a device since.
  const find = (id: string | null | undefined) => (id ? alias.get(id) ?? (id.startsWith("t:") ? byAddress.get(id.slice(2)) : undefined) : undefined);
  const real = (id: string | undefined) => find(id)?.id;
  const chosen = new Map<Item, Record<string, string>>();
  for (const s of p.mapSet ?? []) {
    const it = find(s.id);
    if (!it) continue;
    if (s.name !== undefined) it.name = s.name || it.name;
    if (s.kind) it.kind = s.kind;
    if (s.room !== undefined) it.room = s.room || undefined;
    if (s.sub !== undefined) it.sub = s.sub || undefined;
    if (s.hidden) it.hidden = true;
    if (s.gone) it.gone = true;
    if (s.off?.length) it.off = s.off;
    if (s.use) chosen.set(it, s.use);
    if (s.via !== undefined || s.how) {
      // Nothing to go back to for what only you know.
      if (!it.mine || it.device || it.via) it.auto = { via: it.via, how: it.how };
      it.own = true;
      if (s.via !== undefined) it.via = s.via ? real(s.via) ?? it.via : undefined;
      if (s.how) it.how = s.how;
    }
  }
  // A loop can only come from edits on two devices at once: the later one lets go.
  for (const it of items) for (let q: string | undefined = it.via, i = 0; q; q = alias.get(q)?.via, i++) if (q === it.id || i > items.length) {
    it.via = undefined;
    break;
  }
  for (const m of p.mapLinks ?? []) {
    const i = links.findIndex((l) => l.id === m.id), a = real(m.a), b = real(m.b);
    if (m.cut) {
      if (i >= 0) links.splice(i, 1);
      continue;
    }
    if (!a || !b || a === b) continue;
    const next: Rel = { id: m.id, a, b, label: m.label, how: m.how, own: true };
    if (i >= 0) links[i] = { ...next, tool: links[i].tool, auto: { a: links[i].a, b: links[i].b, label: links[i].label, how: links[i].how } };
    else links.push(next);
  }

  // 8. Open findings, on the things they are about.
  for (const f of p.findings) {
    if (f.status !== "open" || f.severity === "info" || f.severity === "pass") continue;
    for (const it of aboutWhat(f, (x) => byAddress.get(x), (x) => alias.get(x), items)) it.problems.push({ id: f.id, sev: f.severity, title: f.title });
  }
  const order = ["critical", "high", "medium", "low"];
  for (const it of items) {
    it.problems.sort((x, y) => order.indexOf(x.sev) - order.indexOf(y.sev));
    it.from.sort((x, y) => y.at - x.at);
    // A port scan says the same ports with their names.
    const named = it.from.find((x) => x.tool === "scan")?.list.find(([k]) => k === "Open ports")?.[1].match(/\d+(?= |,|$)/g);
    if (named) for (const x of it.from) if (x.tool === "devices") x.list = x.list.filter(([k, v]) => k !== "Open ports" || v.split(", ").some((n) => !named.includes(n)));
    const use = chosen.get(it);
    if (use) it.from.unshift({ tool: "you", at: it.from[0]?.at ?? 0, list: Object.entries(use) });
    it.area = areaOf(it.kind);
    it.two = !!(it.ip || it.sub);
  }
  return { items, links, get: find };
}

/** The fact that marks the router this device goes out through. */
export const GATEWAY = "Way out to the internet";

function aboutWhat(f: FindingRec, address: (s: string) => Item | undefined, ref: (s: string) => Item | undefined, items: Item[]): Item[] {
  const byRef = f.item ? ref(f.item) : undefined;
  if (byRef) return [byRef];
  const ent = /^intel\.[\w-]+:(\w+)/.exec(f.source)?.[1], byEnt = ent && ref(`e:${ent}`);
  if (byEnt) return [byEnt];
  if (f.source.startsWith("port.")) {
    const it = address(cleanTarget(f.detail.split(" ")[0]));
    if (it) return [it];
  }
  const out = f.target.split(/[\s,]+/).filter(Boolean).map((t) => address(cleanTarget(t)) ?? address(low(t))).filter((x): x is Item => !!x);
  if (out.length) return [...new Set(out)].slice(0, 5);
  const named = items.find((i) => low(i.name) === low(f.target) && f.target);
  return named ? [named] : [];
}
/** The items a finding is about. */
export function itemsOf(a: Atlas, f: FindingRec): Item[] {
  return aboutWhat(f, (s) => a.items.find((i) => low(i.ip) === s || low(i.name) === s || i.from.some((x) => x.list.some(([k, v]) => (k === "Address" || k === "MAC" || k === "Network name") && low(v) === s))), a.get, a.items);
}

export const title = (it: Pick<Item, "name" | "kind">) => it.name || KINDS[it.kind].label;
export const kindName = (it: Pick<Item, "kind">) => KINDS[it.kind].label;
export const worst = (it: Item): Severity | undefined => it.problems[0]?.sev;
export const listed = (a: Atlas) => a.items.filter((i) => i.id !== INTERNET && i.kind !== "note");

/** Facts from every tool, one line per fact with who said it. The newest answer wins; others stay listed. */
export function factsOf(it: Item): [string, { v: string; tool: string; at: number }[]][] {
  const m = new Map<string, { v: string; tool: string; at: number }[]>();
  for (const s of it.from) for (const [k, v] of s.list) m.set(k, [...(m.get(k) ?? []), { v, tool: s.tool, at: s.at }]);
  return [...m];
}
export const searchText = (it: Item) => [it.name, it.ip, it.sub, it.room, kindName(it), ...it.from.flatMap((f) => f.list.flat())].join(" ").toLowerCase();

/** The way `child` could hang off `top` in the tree: a device on network gear, a person under a person. */
export function isBelow(a: Atlas, id: string, top: string): boolean {
  for (let p = a.get(id), i = 0; p && i < 60; p = a.get(p.via), i++) if (p.id === top) return true;
  return false;
}
export const fits = (a: Atlas, child: Item, top: Item) => child.id !== top.id && !isBelow(a, top.id, child.id) && (child.kind === "person" ? top.kind === "person" : layerOf(child.kind) === "net" && child.kind !== "internet" && isInfra(top.kind));

// ---------------------------------------------------------------- what is only assumed

export interface Claim {
  id: string;
  area: Area;
  q: string;
  why: string;
  /** What it is about: tree lines by item, or one free line. */
  items: Item[];
  link?: Rel;
  ids: string[];
  /** Several devices with the same guess are one question. */
  names?: string;
}
const ASK: Record<string, (a: string, b: string) => string> = {
  "Written by": (a, b) => `Did ${b} write ${a}?`,
  "Probably uses": (a, b) => `Does ${a} use ${b}?`,
  Uses: (a, b) => `Does ${a} use ${b}?`,
  Owns: (a, b) => `Does ${a} own ${b}?`,
  "Uses the name of": (a, b) => `Is “${a}” posing as ${b}?`,
  "Work profile": (a, b) => `Is ${b} ${a}'s work profile?`,
  "Company page": (a, b) => `Is ${b} a page of ${a}?`,
  "Posts on": (a, b) => `Does ${a} post as ${b}?`,
  "Same certificate": (_a, b) => `Does ${b} also belong to the client?`,
  "Might be the same as": (a, b) => `Are ${a} and ${b} the same person?`,
};
/** Every assumption still open, as a yes or no question. */
export function openClaims(a: Atlas, dismissed: string[] = []): Claim[] {
  const out: Claim[] = [], nets = new Map<string, Item[]>();
  for (const n of a.items) {
    const top = a.get(n.via);
    if (n.how !== "guess" || !top) continue;
    if (n.kind === "person") out.push({ id: `t:${n.id}`, area: "people", q: `Does ${title(n)} report to ${title(top)}?`, why: n.own ? "You marked this as assumed." : n.why ?? "", items: [n], ids: [n.id, top.id] });
    else nets.set(top.id, [...(nets.get(top.id) ?? []), n]);
  }
  for (const l of a.links) {
    if (l.how !== "guess") continue;
    const x = a.get(l.a), y = a.get(l.b);
    if (!x || !y) continue;
    const any = (r: Area) => x.area === r || y.area === r;
    const area = (["files", "social", "people", "company", "web"] as Area[]).find(any) ?? "net";
    out.push({ id: `l:${l.id}`, area, q: ASK[l.label]?.(title(x), title(y)) ?? `Is ${title(x)} connected to ${title(y)}? (${l.label})`, why: l.why || "You marked this as assumed.", items: [], link: l, ids: [x.id, y.id] });
  }
  for (const [via, xs] of nets) {
    const top = title(a.get(via)!);
    out.push({ id: `n:${via}`, area: "net", q: xs.length > 1 ? `Do these ${xs.length} devices connect straight to ${top}?` : `Does ${title(xs[0])} connect straight to ${top}?`, why: "They answer on the same network, but a scan can't see the cable or Wi‑Fi in between.", names: xs.length > 1 ? xs.map(title).join(", ") : undefined, items: xs, ids: [...xs.map((x) => x.id), via] });
  }
  return out.filter((c) => !dismissed.includes(`q:${c.id}`));
}
export const claimsFor = (list: Claim[], id: string) => list.filter((c) => c.ids.includes(id) && c.id !== `n:${id}`);

// ---------------------------------------------------------------- who has what

export const CARE = "Looks after";
export const GIVES = [CARE, "Uses", "Can sign in to", "Admin of", "Can post on"];
export const PARTS: [string, string[]][] = [[CARE, [CARE]], ["Uses", ["Uses", "Probably uses"]], ["Can get into", ["Can sign in to", "Admin of", "Can post on"]]];
export const staffOf = (a: Atlas) => a.items.filter((n) => n.kind === "person");
export const hasOf = (a: Atlas, id: string, labels: string[]) => a.links.filter((l) => l.a === id && labels.includes(l.label) && a.get(l.b));
/** Things that need somebody responsible: devices, websites and accounts of the client. */
export function careFor(a: Atlas): Item[] {
  const posing = new Set(a.links.filter((l) => l.label === "Uses the name of").map((l) => l.a)), personal = new Set(a.links.filter((l) => ["Personal account", "Work profile"].includes(l.label)).map((l) => l.b));
  return a.items.filter((n) => !n.lead && n.id !== INTERNET && !posing.has(n.id) && !personal.has(n.id) && n.kind !== "email" && n.kind !== "tech" && n.kind !== "cert" && (n.area === "net" || n.area === "web" || n.area === "social"));
}
export const carerOf = (a: Atlas, id: string) => a.links.find((l) => l.b === id && l.label === CARE);

export interface LeaveStep {
  id: string;
  item: Item;
  text: string;
  /** Choose who takes it over. */
  pick?: "boss" | "care";
  link?: Rel;
}
/** Everything to take back or hand over when one person leaves, worked out from what they have. */
export function leaveList(a: Atlas, id: string): LeaveStep[] {
  const out: LeaveStep[] = a.items.filter((n) => n.kind === "person" && n.via === id && !n.gone).map((k) => ({ id: `boss:${k.id}`, item: k, text: `Choose who ${title(k)} reports to`, pick: "boss" as const }));
  for (const l of a.links.filter((x) => x.a === id)) {
    const n = a.get(l.b);
    if (!n) continue;
    const t = title(n), add = (text: string, pick?: "care") => out.push({ id: l.id, item: n, text, pick, link: l });
    if (l.label === CARE) add(`Give ${t} to someone else`, "care");
    else if (n.kind === "email") add(`Close ${t}, or forward it`);
    else if (l.label === "Work profile") add(`Ask them to update their work profile (${t})`);
    else if (PARTS[2][1].includes(l.label)) add(`Remove their access to ${t}`);
    else if (n.area === "net") add(`Get back ${t}, or sign them out of it`);
    else if (l.label === "Posts on") add(`Change the password of ${t}`);
  }
  return out;
}

// ---------------------------------------------------------------- possible findings

export interface Possible {
  id: string;
  title: string;
  severity: Severity;
  detail: string;
  fix: string;
  cwe?: string;
  target: string;
  /** The item it is about. */
  item?: string;
  tool: string;
  at?: number;
  /** Something people outside can learn or misuse. */
  leak?: boolean;
}
const LEAKY = /^(intel\.(breach|doc-meta|doc-place|generator|stale-contact|look)|domain\.|dns\.|mail\.|web\.|http\.|tls\.)/;
/** What the tools saw that isn't right and isn't in Findings yet. */
export function possible(p: ProjectFile, a: Atlas): Possible[] {
  const dismissed = new Set(p.intelDismissed ?? []);
  const have = new Set(p.findings.flatMap((f) => [f.source, `${f.source}@${cleanTarget(f.target)}`, ...(f.item ? [`${f.source}@${a.get(f.item)?.id}`] : [])]));
  const out: Possible[] = I.suggestions(p).map((s) => ({ id: s.id, title: s.title, severity: s.severity, detail: s.detail, fix: s.fix, cwe: s.cwe, target: p.intelEntities?.find((e) => e.id === s.entity)?.label ?? "", item: a.get(`e:${s.entity}`)?.id, tool: "collect", leak: LEAKY.test(s.id) }));
  for (const f of p.toolFacts ?? []) for (const c of f.checks ?? []) {
    const it = a.items.find((i) => i.from.some((x) => x.tool === f.tool && x.at === f.at && low(i.ip ?? i.name) === f.target)) ?? a.get(`t:${f.target}`) ?? a.items.find((i) => i.from.some((x) => x.tool === f.tool && x.list === f.list));
    const id = `${c.id}@${f.target}`;
    if (dismissed.has(id) || have.has(id) || (it && have.has(`${c.id}@${it.id}`)) || (c.id.startsWith("port.") && p.findings.some((x) => x.source === c.id && x.detail.startsWith(`${f.target}:`)))) continue;
    out.push({ id, title: c.title, severity: c.severity, detail: c.detail, fix: c.fix, target: f.target, item: it?.id, tool: f.tool, at: f.at, leak: !!it && it.area !== "net" && LEAKY.test(c.id) });
  }
  const order = ["critical", "high", "medium", "low", "info", "pass"];
  return out.sort((x, y) => order.indexOf(x.severity) - order.indexOf(y.severity));
}
export const leakFinding = (a: Atlas, f: FindingRec) => LEAKY.test(f.source) && itemsOf(a, f).some((i) => i.area !== "net");

/** Two tools that say different things about the same item, where only one can be right. */
export function clashes(a: Atlas, dismissed: string[] = []): { item: Item; key: string; now: { v: string; tool: string; at: number }; old: { v: string; tool: string; at: number } }[] {
  return a.items.flatMap((item) =>
    factsOf(item).flatMap(([key, v]) => {
      if (!["System", "Owner", "Registrar", "Grade", "Role"].includes(key)) return [];
      const old = v.find((x) => x.tool !== v[0].tool && low(x.v) !== low(v[0].v));
      return old && !dismissed.includes(`c:${item.id}:${key}:${old.v}`) ? [{ item, key, now: v[0], old }] : [];
    }),
  );
}

export type { FactCheck, ToolFacts };
