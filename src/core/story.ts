// What Timeline and Analysis say: events in order, what stands out, and what nobody looked at yet.
// Like the atlas, all of it is worked out from the project and never saved.

import { clashes, title, type Atlas, type Item, type Possible } from "./atlas";
import { sourceOf } from "./facts";
import * as I from "./intel";
import { layerOf } from "./kinds";
import type { FindingRec, ProjectFile, Severity } from "./project";

export type EventKind = "found" | "changed" | "bad" | "traffic" | "you";
export interface Story {
  id: string;
  kind: EventKind;
  at: number;
  /** Written instead of a time, for dates that were inside what was found. */
  when?: string;
  icon: string;
  title: string;
  sub?: string;
  sev?: Severity;
  items: Item[];
  /** What to open: a run of a tool, a finding or a sign of unusual traffic. */
  run?: { tool: string; id?: string; target?: string };
  finding?: string;
  traffic?: string;
}

const STATUS: Record<FindingRec["status"], string> = { open: "", fixed: "Fixed now", accepted: "Risk accepted", "false-positive": "Not a problem" };
const minute = (t: number) => Math.floor(t / 60_000);
const dateOf = (v: string) => {
  const t = Date.parse(/^\d{4}-\d{2}$/.test(v) ? `${v}-01` : v);
  return Number.isNaN(t) ? 0 : t;
};
/** Facts that change with every look, so a new value isn't news. */
const RESTLESS = new Set(["Answers", "Speed to your Agent", "Last seen", "Speed", "Signal", "Networks nearby", "Expires in"]);
const DATED: Record<string, string> = { Taken: "was taken", Created: "was made", Changed: "was changed", Sent: "was sent" };

export function story(p: ProjectFile, a: Atlas, about: (f: FindingRec) => Item[], who: (t: { who: string; peer?: string }) => Item | undefined, maybe: Possible[]): Story[] {
  const out: Story[] = [];
  // Runs: everything one tool answered within the same minute.
  const runs = new Map<string, { tool: string; at: number; run?: string; items: Item[] }>();
  for (const n of a.items) for (const f of n.from) {
    if (!f.at || (f.tool === "you" && !n.mine && !n.entity)) continue;
    const k = f.run ?? `${f.tool} ${minute(f.at)}`, r = runs.get(k) ?? { tool: f.tool, at: f.at, run: f.run, items: [] };
    if (!r.items.includes(n)) r.items.push(n);
    runs.set(k, r);
  }
  for (const [k, r] of runs) {
    const n = r.items.length, items = `${n} item${n === 1 ? "" : "s"}`, you = r.tool === "you";
    out.push({ id: `r:${k}`, kind: you ? "you" : "found", at: r.at, icon: sourceOf(r.tool).icon, title: you ? `You added ${items}` : `${sourceOf(r.tool).label}: ${items}`, items: r.items, run: you ? undefined : { tool: r.tool, id: r.run, target: n === 1 ? (r.items[0].ip ?? r.items[0].name) : undefined } });
  }
  // Devices that turned up after the first look.
  const devices = p.devices ?? [], start = Math.min(...devices.map((d) => d.firstSeen));
  for (const d of devices) {
    const it = a.get(`d:${d.id}`);
    if (it && minute(d.firstSeen) > minute(start) && minute(d.firstSeen) !== minute(d.lastSeen)) out.push({ id: `n:${d.id}`, kind: "changed", at: d.firstSeen, icon: "network", title: `${title(it)} is new on the network`, items: [it] });
  }
  // Answers that changed.
  for (const f of p.toolFacts ?? []) {
    const it = a.items.find((n) => n.from.some((s) => s.tool === f.tool && s.at === f.at && (n.ip?.toLowerCase() === f.target || n.name.toLowerCase() === f.target))) ?? a.get(`t:${f.target}`);
    const next = new Map(f.list.map(([k, v]) => [k, { v, at: f.at }]));
    for (const [k, v, at] of f.was ?? []) {
      const now = next.get(k);
      // Newest first, so each older answer was replaced by the one read before it.
      next.set(k, { v, at });
      if (!it || !now || now.v === v || RESTLESS.has(k)) continue;
      out.push({ id: `c:${f.id}:${k}:${at}`, kind: "changed", at: now.at, icon: "compare", title: `${title(it)}: ${k.toLowerCase()} is now ${now.v}`, sub: `It was ${v}, from ${sourceOf(f.tool).label}`, items: [it] });
    }
  }
  for (const f of p.findings) if (f.severity !== "info" && f.severity !== "pass") out.push({ id: `f:${f.id}`, kind: "bad", at: f.created, icon: "warning", sev: f.severity, title: f.title, sub: STATUS[f.status], items: about(f), finding: f.id });
  for (const x of maybe) if (x.at && x.severity !== "info" && x.severity !== "pass") out.push({ id: `m:${x.id}`, kind: "bad", at: x.at, icon: "warning", sev: x.severity, title: x.title, sub: "Not in Findings yet", items: [a.get(x.item)].filter((i): i is Item => !!i) });
  for (const t of p.traffic ?? []) out.push({ id: `t:${t.id}`, kind: "traffic", at: t.at, icon: "packet", sev: t.sev, title: t.title, sub: { open: "", normal: "Marked as normal", finding: "In Findings" }[t.state], items: [who(t)].filter((i): i is Item => !!i), traffic: t.id });
  // Dates written inside what was found.
  for (const e of p.intelEntities ?? []) {
    const it = a.get(`e:${e.id}`);
    if (!it) continue;
    for (const f of e.facts) if (DATED[f.key] && dateOf(f.value)) out.push({ id: `d:${e.id}:${f.key}`, kind: "found", at: dateOf(f.value), when: f.value, icon: "doc", title: `${title(it)} ${DATED[f.key]}`, items: [it] });
    if (e.first && dateOf(e.first) < dateOf(I.month(new Date(e.created)))) out.push({ id: `e:${e.id}`, kind: "found", at: dateOf(e.first), when: e.first, icon: I.TYPE_INFO[e.type].icon, title: `${title(it)} was first seen`, items: [it] });
  }
  for (const l of p.intelLinks ?? []) {
    const x = a.get(`e:${l.a}`), y = a.get(`e:${l.b}`);
    if (l.until && x && y) out.push({ id: `l:${l.id}`, kind: "changed", at: dateOf(l.until), when: l.until, icon: "person", title: `${title(x)} and ${title(y)}: “${l.label}” ended`, items: [x, y] });
  }
  return out.sort((x, y) => Number(!!x.when) - Number(!!y.when) || y.at - x.at);
}

export interface Insight {
  id: string;
  icon: string;
  tone: "bad" | "warn" | "info";
  title: string;
  text: string;
  from: string;
  item: string;
}
/** What several results say together. */
export function insights(p: ProjectFile, a: Atlas): Insight[] {
  const out: Insight[] = [], tools = (n: Item) => [...new Set(n.from.filter((f) => f.tool !== "you").map((f) => sourceOf(f.tool).label))].slice(0, 3).join(" and ") || "You";
  const order = ["critical", "high", "medium", "low"], weight = (n: Item) => n.problems.reduce((s, x) => s + 4 ** (3 - Math.max(0, order.indexOf(x.sev))), 0);
  const worst = a.items.filter((n) => n.problems.length > 1 || ["critical", "high"].includes(n.problems[0]?.sev)).sort((x, y) => weight(y) - weight(x))[0];
  if (worst) out.push({ id: `i:weak:${worst.id}:${worst.problems[0].id}`, icon: "warning", tone: "bad", item: worst.id, title: `${title(worst)} is the weakest spot`, text: `${worst.problems.slice(0, 3).map((x) => x.title).join(". ")}.`, from: "Findings" });
  for (const l of a.links) {
    const x = a.get(l.a), y = a.get(l.b);
    if (!x || !y) continue;
    if (l.label === "Served by" && layerOf(x.kind) === "web" && layerOf(y.kind) === "net") out.push({ id: `i:out:${l.id}`, icon: "link", tone: "warn", item: y.id, title: `The public site ${title(x)} runs on ${title(y)}`, text: `The same certificate answers outside and inside, so ${title(y)} can probably be reached from the internet.`, from: tools(x) });
    if (l.label === "Uses the name of") out.push({ id: `i:fake:${x.id}`, icon: "account", tone: "warn", item: x.id, title: `“${title(x)}” may be a fake page`, text: "It uses the client's name, but the client's website doesn't link to it.", from: tools(x) });
  }
  for (const c of I.contradictions(p)) {
    const it = a.get(`e:${c.entities[0]}`);
    if (it) out.push({ id: `i:${c.id}`, icon: "compare", tone: "warn", item: it.id, title: c.title, text: c.detail, from: "Collect" });
  }
  const hub = new Map<string, number>();
  for (const l of a.links) if (l.label === "Looks after") hub.set(l.a, (hub.get(l.a) ?? 0) + 1);
  const [who, n] = [...hub].sort((x, y) => y[1] - x[1])[0] ?? ["", 0];
  if (n >= 5 && a.get(who)) out.push({ id: `i:hub:${who}`, icon: "person", tone: "info", item: who, title: `A lot depends on ${title(a.get(who)!)}`, text: `They look after ${n} things. Consider naming a second person for the most important ones.`, from: "Who has what" });
  const gone = new Set(p.intelDismissed ?? []);
  return out.filter((x, i) => !gone.has(x.id) && out.findIndex((y) => y.id === x.id) === i).slice(0, 6);
}

export interface Look {
  ok: boolean;
  label: string;
  by: string;
  /** What fills it in: a tool's screen, Collect, or reading a file. */
  go: "devices" | "scan" | "collect" | "read" | "capture" | "wifi" | "tool";
  tool?: string;
}
/** What has been looked at, and what hasn't. */
export function looked(p: ProjectFile, a: Atlas): Look[] {
  const kind = (...k: string[]) => a.items.some((n) => k.includes(n.kind)), by = (...t: string[]) => a.items.some((n) => n.from.some((f) => t.includes(f.tool)));
  return [
    { ok: by("devices"), label: "Devices on the network", by: "Find devices", go: "devices" },
    { ok: by("scan"), label: "Open ports", by: "Port scan", go: "scan" },
    { ok: by("defcreds"), label: "Factory passwords", by: "Default credentials", go: "tool", tool: "defcreds" },
    { ok: by("wifi", "chan"), label: "Wi‑Fi around you", by: "Wi‑Fi survey", go: "wifi" },
    { ok: by("dns", "domain") && by("rdap", "recon", "domain"), label: "Domains and who runs them", by: "Collect: internet footprint", go: "collect" },
    { ok: kind("tech") || by("web"), label: "Websites and their software", by: "Collect: internet footprint", go: "collect" },
    { ok: kind("person"), label: "Names, roles and work email", by: "Collect: staff and roles", go: "collect" },
    { ok: kind("account"), label: "Company pages online", by: "Collect: online accounts", go: "collect" },
    { ok: by("leaked"), label: "Known breaches", by: "Collect: known breaches", go: "collect" },
    { ok: by("docs") || kind("photo", "doc"), label: "Files and photos the company shares", by: "Read a file", go: "read" },
    { ok: !!p.traffic || by("capture"), label: "Traffic that reaches this device", by: "Packet capture", go: "capture" },
  ];
}
export { clashes };
