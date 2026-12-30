// What each tool's answer says about a device, a website or a domain, as short facts that stay in
// the project. Runs drop off History after a while and stay on one device; these don't.

import { hostOf, parseIp, type Severity } from "./project";
import { bestChannel, tracker, type BtDevice, type ChanNet } from "./radio";
import { RISKY } from "./risky";

/** Something a tool found that isn't right. It becomes a finding when someone adds it. */
export interface FactCheck {
  id: string;
  title: string;
  severity: Severity;
  detail: string;
  fix: string;
}

/** The newest answer of one tool about one thing. */
export interface ToolFacts {
  /** `tool|target`. */
  id: string;
  tool: string;
  /** An address, a name or an email address, lower case. */
  target: string;
  at: number;
  /** The run in History, while it's still there. */
  run?: string;
  list: [string, string][];
  /** What earlier answers said: fact, value, when it was last true. */
  was?: [string, string, number][];
  checks?: FactCheck[];
}

/** Tools whose answers become facts, with how they are named and drawn as a source. */
export const SOURCES: Record<string, { label: string; icon: string }> = {
  devices: { label: "Find devices", icon: "network" },
  scan: { label: "Port scan", icon: "radar" },
  wifi: { label: "Wi‑Fi survey", icon: "wifi" },
  chan: { label: "Channel advisor", icon: "chart" },
  bt: { label: "Bluetooth scanner", icon: "bluetooth" },
  speed: { label: "Speed test", icon: "speed" },
  leak: { label: "VPN and DNS leak test", icon: "shield" },
  trace: { label: "Traceroute", icon: "route" },
  ping: { label: "Ping", icon: "bolt" },
  tls: { label: "TLS and certificate", icon: "lock" },
  dns: { label: "DNS lookup", icon: "search" },
  rdap: { label: "Whois / RDAP", icon: "info" },
  recon: { label: "Passive recon", icon: "eye" },
  web: { label: "Website security", icon: "globe" },
  domain: { label: "Domain and email", icon: "envelope" },
  defcreds: { label: "Default credentials", icon: "user" },
  audit: { label: "Server audit", icon: "terminal" },
  cve: { label: "Vulnerability check", icon: "bug" },
  capture: { label: "Packet capture", icon: "packet" },
  collect: { label: "Collect: website and staff", icon: "person" },
  docs: { label: "Collect: what's in a file", icon: "doc" },
  leaked: { label: "Collect: known breaches", icon: "shield" },
  net: { label: "This network", icon: "wifi" },
  you: { label: "You", icon: "pencil" },
};
export const sourceOf = (t: string) => SOURCES[t] ?? { label: t, icon: "info" };

export const cleanTarget = (t: string) => hostOf(t).replace(/\.$/, "").toLowerCase();
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const cut = (s: string, n = 160) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
/** A date as people read it, from an ISO time. */
export const day = (iso: string | number) => {
  const d = new Date(iso);
  return Number.isNaN(+d) ? String(iso) : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

type Raw = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");
const arr = <T = Raw>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const bad = (list: unknown): FactCheck[] =>
  arr(list)
    .filter((c) => c.severity !== "pass" && c.severity !== "info")
    .map((c) => ({ id: str(c.id), title: str(c.title), severity: c.severity as Severity, detail: str(c.detail), fix: str(c.fix) }));

type Out = Pick<ToolFacts, "target" | "list" | "checks">;
const one = (target: string, list: [string, string][], checks?: FactCheck[]): Out[] => (target ? [{ target: cleanTarget(target), list: list.filter(([, v]) => v).map(([k, v]) => [k, cut(v)]), checks }] : []);

/** The facts in a tool's answer. `tool` is its id in History; `args` is what was filled in. */
export function readFacts(tool: string, args: Raw, result: unknown): Out[] {
  if (!result || typeof result !== "object") return [];
  const r = result as Raw;
  switch (tool) {
    case "scan": {
      const by = new Map<string, Raw[]>();
      for (const x of arr(result)) if (str(x.ip) && x.open !== false) by.set(str(x.ip), [...(by.get(str(x.ip)) ?? []), x]);
      return [...by].flatMap(([ip, rows]) => {
        const name = rows.map((x) => str(x.host)).find((h) => h && h !== ip && !parseIp(h));
        const software = [...new Set(rows.map((x) => str(x.banner).split("\n")[0]).filter((b) => /\d/.test(b) && !/^HTTP\/\S+ \d{3}/.test(b)))];
        const checks = rows.filter((x) => RISKY[Number(x.port)]).map((x): FactCheck => ({ id: `port.${x.port}`, title: `${str(x.service) || `Port ${x.port}`} open on ${name ?? ip}`, severity: RISKY[Number(x.port)][1], detail: `${ip}:${x.port}${str(x.banner) ? ` · ${str(x.banner)}` : ""}`, fix: `${RISKY[Number(x.port)][0]} Close it, or limit it to trusted addresses.` }));
        return one(ip, [["Open ports", rows.map((x) => `${x.port}${str(x.service) ? ` ${str(x.service)}` : ""}`).join(", ")], ["Software", software.slice(0, 4).join(", ")], ["Name", name ?? ""]], checks);
      });
    }
    case "tls": {
      const c = arr(r.chain)[0] ?? {};
      return one(str(r.host), [
        ["Address", str(r.ip)],
        ["Certificate for", arr<string>(c.names).slice(0, 6).join(", ")],
        ["Certificate expires", c.not_after ? day(str(c.not_after)) : ""],
        ["Issued by", str(c.issuer)],
        ["Protocol", str(r.protocol)],
        ["Certificate fingerprint", str(c.sha256).slice(0, 32)],
      ], bad(r.checks));
    }
    case "web":
      return one(str(r.final_url) || str(r.url) || str(args.url), [["Grade", str(r.grade)], ["Built with", arr<string>(r.tech).join(", ")]], bad(r.checks));
    case "dns": {
      const by = new Map<string, string[]>();
      for (const a of arr(result)) for (const x of arr(a.records)) by.set(str(x.type), [...(by.get(str(x.type)) ?? []), str(x.data)]);
      const get = (t: string) => (by.get(t) ?? []).slice(0, 4).join(", ");
      return one(str(args.name) || str(arr(result)[0]?.name), [["Points to", [get("A"), get("AAAA")].filter(Boolean).join(", ")], ["Another name for", get("CNAME")], ["Mail goes to", get("MX")], ["Name servers", get("NS")]]);
    }
    case "domain": {
      const dmarc = /p=(\w+)/i.exec(str(r.dmarc))?.[1]?.toLowerCase();
      const mail = [r.spf ? "SPF" : "", arr(r.dkim).length ? "DKIM" : "", dmarc ? `DMARC (${dmarc})` : ""].filter(Boolean).join(", ");
      return one(str(r.domain), [["Email protection", mail || "None"], ["Mail goes to", arr<string>(r.mx).slice(0, 3).join(", ")], ["Name servers", arr<string>(r.ns).slice(0, 4).join(", ")], ["DNSSEC", r.dnssec ? "On" : "Off"]], bad(r.checks));
    }
    case "rdap": {
      const ent = arr<[string, string]>(r.entities), who = (re: RegExp) => ent.find(([role]) => re.test(role))?.[1] ?? "", ev = arr<[string, string]>(r.events);
      const when = (re: RegExp) => ev.find(([k]) => re.test(k))?.[1];
      return one(str(args.q) || str(args.query) || str(r.query), [["Owner", who(/registrant/i) || (parseIp(cleanTarget(str(r.query))) ? str(r.name) : "")], ["Registrar", who(/registrar/i)], ["Registered", when(/registration/i) ? day(when(/registration/i)!) : ""], ["Registration ends", when(/expiration/i) ? day(when(/expiration/i)!) : ""], ["Network", str(r.range)], ["Country", str(r.country)]]);
    }
    case "recon": {
      const nets = arr(r.nets);
      return arr(r.rows).flatMap((x) => {
        const ips = arr<string>(x.ips), n = nets.find((y) => ips.includes(str(y.ip)));
        return one(str(x.name), [["Seen on", "Public certificate logs"], ["Points to", ips.slice(0, 4).join(", ")], ["Run by", str(n?.owner)]]);
      });
    }
    case "trace": {
      const rows = arr(r.rows), hops = rows.map((x) => str(x.ip)).filter(Boolean);
      return one(str(r.host) || str(args.host), [["Path", `${plural(rows.length, "hop")}${r.reached === false ? ", didn't reach it" : ""}`], ["First stop", hops[0] ?? ""]]);
    }
    case "ping":
      return one(str(r.host), [["Answers", `${r.received} of ${r.sent}${r.avg != null ? `, in ${r.avg} ms` : ""}`]]);
    case "defcreds": {
      const hits = arr(r.hits), by = new Map<string, Raw[]>();
      for (const h of hits) by.set(cleanTarget(str(h.target)), [...(by.get(cleanTarget(str(h.target))) ?? []), h]);
      return [
        ...[...by].flatMap(([t, hs]) => one(t, [["Factory password", "Still works"]], hs.map((h): FactCheck => ({ id: "defcreds.works", title: `${str(h.service)} accepts a factory login`, severity: "high", detail: `${str(h.target)} lets anyone sign in as "${str(h.user)}" with the factory password.`, fix: "Change the password, and turn the sign-in off if it isn't needed." })))),
        ...arr<string>(r.safe).filter((t) => !by.has(cleanTarget(t))).flatMap((t) => one(t, [["Factory password", "Doesn't work"]], [])),
      ];
    }
    case "cve": {
      const by = new Map<string, Raw[]>();
      for (const m of arr(r.matches)) if (str(m.host) && str(m.host) !== "typed") by.set(cleanTarget(str(m.host)), [...(by.get(cleanTarget(str(m.host))) ?? []), m]);
      return [...by].flatMap(([t, ms]) => one(t, [["Known weaknesses", plural(ms.length, "match").replace("matchs", "matches")]], ms.map((m): FactCheck => ({ id: `cve.${str(m.cve)}`, title: `${str(m.cve)}: ${str(m.title)}`, severity: str(m.severity) as Severity, detail: `${str(m.product)} ${str(m.version)}. CVSS ${m.cvss}${m.kev ? ", known to be exploited (CISA KEV)" : ""}. ${str(m.note)}`, fix: `Update ${str(m.product)}.` }))));
    }
    case "audit":
      if ("containers" in r) return one(str(r.host), [["Docker", `${str(r.version)}, ${plural(arr(r.containers).length, "container")}`], ["Docker grade", str(r.grade)]], [...bad(r.checks), ...arr(r.containers).flatMap((c) => bad(c.checks))]);
      return one(str(r.host), [["System", str(r.os)], ["Kernel", str(r.kernel)], ["Updates waiting", r.updates ? `${r.updates}, ${r.security_updates} for security` : "None"], ["Audit grade", str(r.grade)], ["Runs", arr<string>(r.services).slice(0, 6).join(", ")]], bad(r.checks));
    default:
      return [];
  }
}

/** What a look around this device says about the network it is on: saved with the network's router. */
export function readAround(tool: string, router: string, result: unknown): Out[] {
  const list = arr(result), r = (result ?? {}) as Raw;
  if (tool === "wifi" || tool === "chan") {
    const mine = list.filter((n) => n.connected);
    const here = mine[0], name = str(here?.ssid), same = name ? list.filter((n) => str(n.ssid) === name) : [];
    const weak = here && /^(open|none|wep|wpa)$/i.test(str(here.security));
    if (tool === "chan") {
      const others = list.filter((n) => str(n.ssid) !== name) as unknown as ChanNet[], best = here ? bestChannel(others, str(here.band))?.channel : undefined;
      return one(router, [["Best Wi‑Fi channel", best ? `${best}${Number(here.channel) === best ? ", already used" : `, now ${here.channel}`} (${str(here.band)} GHz)` : ""]]);
    }
    return one(router, [["Wi‑Fi security", str(here?.security)], ["Access points", same.length ? `${same.length} for ${name}` : ""], ["Channel", here ? `${here.channel} (${str(here.band)} GHz)` : ""], ["Networks nearby", String(new Set(list.map((n) => str(n.ssid)).filter(Boolean)).size)]],
      weak ? [{ id: "wifi.weak", title: "The Wi‑Fi is badly protected", severity: "high", detail: `${name || "This network"} uses ${str(here.security)}, so others nearby can read its traffic or join it.`, fix: "Turn on WPA2 or WPA3 in the router, with a long password." }] : []);
  }
  if (tool === "bt") return one(router, [["Bluetooth nearby", plural(list.length, "device")], ["Trackers nearby", String(list.filter((d) => tracker(d as unknown as BtDevice)).length)]]);
  if (tool === "speed") return one(router, [["Speed to your Agent", `${Math.round(Number(r.down))} down, ${Math.round(Number(r.up))} up Mbit/s, ${Math.round(Number(r.ping))} ms`]]);
  if (tool === "leak") return one(router, [["VPN and DNS", str(arr(r.checks)[0]?.title)]], bad(r.checks));
  return [];
}

export const MAX_WAS = 20;
/** Saves new answers: the newest wins, and what changed is kept with when it was last true. */
export function saveFacts(have: ToolFacts[], tool: string, found: Out[], at = Date.now(), run?: string): ToolFacts[] {
  const out = [...have];
  for (const f of found) {
    const id = `${tool}|${f.target}`, i = out.findIndex((x) => x.id === id), old = out[i];
    if (old && old.at > at) continue;
    // Server and Docker audits answer different questions about the same machine.
    const names = new Set(f.list.map(([k]) => k));
    const stays = tool === "audit" && old ? old.list.filter(([k]) => !names.has(k)) : [];
    const changed = (old?.list ?? []).filter(([k, v]) => f.list.some(([a, b]) => a === k && b !== v)).map(([k, v]): [string, string, number] => [k, v, old.at]);
    const was = [...changed, ...(old?.was ?? [])].slice(0, MAX_WAS);
    const next: ToolFacts = { id, tool, target: f.target, at, list: [...f.list, ...stays] };
    if (run) next.run = run;
    if (was.length) next.was = was;
    if (f.checks?.length) next.checks = f.checks;
    if (i >= 0) out[i] = next;
    else out.push(next);
  }
  return out;
}
