// Unusual traffic: what a packet capture shows that deserves a look, in plain words. Every rule
// gives a sign, not proof, so each one also says what could be innocent about it.

import type { Packet } from "./pcap";
import { parseIp, type Severity } from "./project";

export type SignKind = "two" | "beat" | "clear" | "knock" | "names" | "big" | "new";
export interface TrafficRec {
  /** Kind, device and other side: the same sign in a later capture is the same record. */
  id: string;
  kind: SignKind;
  /** The device's address, or its MAC when it has none. */
  who: string;
  peer?: string;
  sev: Severity;
  title: string;
  why: string;
  /** What could be innocent about it. */
  maybe: string;
  fix: string;
  at: number;
  first: number;
  /** A few packets behind it: when, protocol, what. Passwords are never kept. */
  packets: [number, string, string][];
  state: "open" | "normal" | "finding";
}
export type Sign = Omit<TrafficRec, "state" | "first">;

export const LOOKS_FOR = ["Two devices with one address", "Steady check-ins with an outside address", "Passwords sent without protection", "One device trying many ports", "Unexpected DNS servers", "Unusually large uploads", "Devices never seen before"];

export interface TrafficContext {
  gateway?: string;
  /** The DNS servers this network is meant to use. */
  dns?: string[];
  /** This device's own addresses: its scans are left out. */
  own?: string[];
  /** Addresses and MACs already in the project. Empty when no scan was done yet. */
  known?: string[];
}

const isMac = (s: string) => /^[0-9a-f]{2}(:[0-9a-f]{2}){5}$/i.test(s);
export function isInside(ip: string): boolean {
  return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|127\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|fe[89ab]|f[cd]|::1$)/i.test(ip);
}
const isGroup = (ip: string) => /^(2(2[4-9]|3\d)\.|255\.|ff)|\.255$/i.test(ip) || ip === "0.0.0.0" || ip === "::";
const isOutside = (ip: string) => !!parseIp(ip) && !isInside(ip) && !isGroup(ip);
const median = (l: number[]) => [...l].sort((a, b) => a - b)[l.length >> 1];
const push = <K, V>(m: Map<K, V[]>, k: K, v: V) => {
  const l = m.get(k);
  if (l) l.push(v);
  else m.set(k, [v]);
};
export function bytes(n: number): string {
  return n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n >= 1e6 ? `${Math.round(n / 1e6)} MB` : `${Math.round(n / 1e3)} KB`;
}
const span = (ms: number) => (ms >= 90_000 ? `${Math.round(ms / 60_000)} minutes` : `${Math.max(1, Math.round(ms / 1000))} seconds`);
const every = (ms: number) => (ms >= 119_000 ? `${Math.round(ms / 60_000)} minutes` : `${Math.round(ms / 1000)} seconds`);

const SWEEP_PORTS = 25, SWEEP_HOSTS = 25, SWEEP_MS = 5 * 60_000, UPLOAD = 500e6, BEATS = 6;

export function checkTraffic(list: Packet[], ctx: TrafficContext = {}): Sign[] {
  const out: Sign[] = [];
  const own = new Set((ctx.own ?? []).map((x) => x.toLowerCase()));
  const known = new Set((ctx.known ?? []).map((x) => x.toLowerCase()));
  const claims = new Map<string, Packet[]>(), macs = new Map<string, Packet>();
  const talks = new Map<string, Packet[]>(), knocks = new Map<string, Packet[]>(), logins = new Map<string, Packet[]>(), asks = new Map<string, Packet[]>();
  const sent = new Map<string, { up: number; down: number; first: number; last: number; p: Packet[] }>();
  const line = (p: Packet, text = `${p.src} → ${p.dst}, ${p.info}`): [number, string, string] => [p.time, p.proto, text.slice(0, 160)];

  for (const p of list) {
    if (p.proto === "ARP") {
      const m = /^(\S+) is at (\S+)$/.exec(p.info);
      if (m && m[1] !== "0.0.0.0") push(claims, m[1], p);
      const who = m ?? /^Who has \S+ Tell (\S+)$/.exec(p.info);
      if (who && isMac(p.src) && who[1] !== "0.0.0.0" && !macs.has(p.src)) macs.set(p.src, p);
      continue;
    }
    if (!p.src || !p.dst) continue;
    if (p.warn) push(logins, `${p.src}|${p.dst}|${p.proto}`, p);
    const start = p.protos.includes("tcp") && /\[SYN\]/.test(p.info);
    if (start && !own.has(p.src.toLowerCase())) push(knocks, p.src, p);
    if (p.dport === 53 && isInside(p.src) && !own.has(p.src.toLowerCase())) push(asks, `${p.src}|${p.dst}`, p);
    const up = isInside(p.src) && isOutside(p.dst), down = isInside(p.dst) && isOutside(p.src);
    if (up && p.dport !== 53 && p.dport !== 123 && !p.protos.includes("icmp")) push(talks, `${p.src}|${p.dst}`, p);
    if (up || down) {
      const k = up ? `${p.src}|${p.dst}` : `${p.dst}|${p.src}`;
      const s = sent.get(k) ?? { up: 0, down: 0, first: p.time, last: p.time, p: [] };
      if (up) s.up += p.len;
      else s.down += p.len;
      s.last = p.time;
      if (up && s.p.length < 3) s.p.push(p);
      sent.set(k, s);
    }
  }

  // Two devices answering for one address. Virtual router addresses are shared on purpose.
  for (const [ip, ps] of claims) {
    const by = new Map<string, Packet>();
    for (const p of ps) {
      const mac = p.info.split(" is at ")[1];
      if (!/^00:00:5e:00:0[12]/i.test(mac)) by.set(mac, p);
    }
    if (by.size < 2) continue;
    const times = [...by.values()].map((p) => p.time);
    if (Math.max(...times) - Math.min(...times) > 10 * 60_000) continue; // an address handed to another device later
    const gate = ip === ctx.gateway, macsOf = [...by.keys()];
    out.push({ id: `two:${ip}`, kind: "two", who: ip, sev: gate ? "high" : "medium", title: gate ? "Two devices say they are the router" : "Two devices use the same address", why: gate ? "Someone could be placing themselves between your devices and the internet to read traffic." : "One of them could be taking traffic meant for the other. It also makes both drop out.", maybe: gate ? "A backup router, or a router that was just replaced." : "The same fixed address was typed into two devices by mistake.", fix: `Find the devices with the MAC addresses ${macsOf.slice(0, 3).join(" and ")}. If nobody knows one of them, disconnect it.`, at: Math.max(...times), packets: [...by.values()].slice(0, 4).map((p) => line(p, p.info)) });
  }

  // Steady check-ins: conversations that start again and again at the same pace.
  for (const [k, ps] of talks) {
    const [who, peer] = k.split("|"), starts: Packet[] = [], size: number[] = [];
    for (const p of ps) {
      if (!starts.length || p.time - (starts.at(-1)!.time + 0) >= 8000) starts.push(p), size.push(p.len);
      else size[size.length - 1] += p.len;
    }
    if (starts.length < BEATS) continue;
    const gaps = starts.slice(1).map((p, i) => p.time - starts[i].time), g = median(gaps), s = median(size);
    if (g < 9000 || gaps.some((x) => Math.abs(x - g) > Math.max(1500, g * 0.08)) || size.filter((x) => Math.abs(x - s) <= s * 0.15).length < size.length * 0.8) continue;
    out.push({ id: `beat:${who}:${peer}`, kind: "beat", who, peer, sev: "medium", title: `Contacts the same outside address every ${every(g)}`, why: "Taken-over devices often check in like this, at a steady pace and with messages of the same size.", maybe: "The maker's own cloud service, or an app that keeps its connection open.", fix: `Look up who runs ${peer}. If it isn't a service you know, block it and reset the device.`, at: starts.at(-1)!.time, packets: starts.slice(-3).map((p) => line(p, `${who} → ${peer}, ${p.len} bytes`)) });
  }

  for (const [k, ps] of logins) {
    const [who, peer, proto] = k.split("|");
    out.push({ id: `clear:${who}:${peer}:${proto}`, kind: "clear", who: isInside(peer) ? peer : who, peer: isInside(peer) ? who : peer, sev: "high", title: "A password was sent without protection", why: `Anyone on the same network could read it. It went over ${proto}.`, maybe: "Rarely harmless, even if a colleague did it.", fix: `Turn ${proto} off or switch to an encrypted version, and change the password that was sent.`, at: ps.at(-1)!.time, packets: ps.slice(-3).map((p) => line(p, `${p.src} → ${p.dst}, login hidden`)) });
  }

  // One device trying many ports, or the same port on many devices.
  for (const [who, ps] of knocks) {
    if (!isInside(who)) continue;
    const byHost = new Map<string, Packet[]>(), byPort = new Map<number, Packet[]>();
    for (const p of ps) push(byHost, p.dst, p), push(byPort, p.dport ?? 0, p);
    const window = (l: Packet[], of: (p: Packet) => unknown, n: number) => {
      const count = new Map<unknown, number>();
      let from = 0;
      for (let i = 0; i < l.length; i++) {
        count.set(of(l[i]), (count.get(of(l[i])) ?? 0) + 1);
        while (l[i].time - l[from].time > SWEEP_MS) {
          const c = count.get(of(l[from]))! - 1;
          if (c) count.set(of(l[from]), c);
          else count.delete(of(l[from]));
          from++;
        }
        if (count.size >= n) return new Set(l.slice(from).filter((p) => p.time - l[from].time <= SWEEP_MS).map(of)).size;
      }
      return 0;
    };
    const why = "That's how someone looks for a way in.", maybe = "A network app or a monitoring tool that someone installed on it.", fix = "Ask who uses this device, and check its apps.";
    for (const [peer, l] of byHost) {
      const n = window(l, (p) => p.dport, SWEEP_PORTS);
      if (n) out.push({ id: `knock:${who}:${peer}`, kind: "knock", who, peer, sev: "medium", title: `Tried ${n} ports on ${peer} in ${span(Math.min(SWEEP_MS, l.at(-1)!.time - l[0].time))}`, why, maybe, fix, at: l.at(-1)!.time, packets: l.slice(0, 3).map((p) => line(p, `${who} → ${peer}, port ${p.dport}`)) });
    }
    for (const [port, l] of byPort) {
      if (port === 443 || port === 80) continue; // browsing opens many of these
      const n = window(l.filter((p) => isInside(p.dst)), (p) => p.dst, SWEEP_HOSTS);
      if (n) out.push({ id: `knock:${who}:*${port}`, kind: "knock", who, sev: "medium", title: `Tried port ${port} on ${n} devices`, why, maybe, fix, at: l.at(-1)!.time, packets: l.slice(0, 3).map((p) => line(p, `${who} → ${p.dst}, port ${port}`)) });
    }
  }

  // DNS servers nobody else here uses. Without a known server, the one most devices ask is it.
  const users = new Map<string, Set<string>>();
  for (const k of asks.keys()) {
    const [who, server] = k.split("|");
    if (!isGroup(server)) users.set(server, (users.get(server) ?? new Set()).add(who));
  }
  const usual = [...users].sort((a, b) => b[1].size - a[1].size)[0];
  const expected = new Set([...(ctx.dns ?? []), ...(ctx.gateway ? [ctx.gateway] : []), ...(!ctx.dns?.length && !ctx.gateway && usual?.[1].size > 1 ? [usual[0]] : [])]);
  if (expected.size)
    for (const [k, ps] of asks) {
      const [who, server] = k.split("|");
      // A resolver on the network asks outside servers for everyone else.
      if (expected.has(server) || expected.has(who) || isGroup(server) || users.has(who)) continue;
      out.push({ id: `names:${who}:${server}`, kind: "names", who, peer: server, sev: "low", title: "Asks a different server for website names", why: `It asks ${server}. Unwanted software sometimes changes this to send people to fake websites.`, maybe: "Someone chose another DNS service on purpose.", fix: "Check the DNS setting on this device.", at: ps.at(-1)!.time, packets: ps.slice(-3).map((p) => line(p)) });
    }

  const uploads = new Map<string, { up: number; down: number; first: number; last: number; top: [string, number]; p: Packet[] }>();
  for (const [k, s] of sent) {
    const [who, peer] = k.split("|"), u = uploads.get(who) ?? { up: 0, down: 0, first: s.first, last: s.last, top: ["", 0], p: [] };
    u.up += s.up;
    u.down += s.down;
    u.first = Math.min(u.first, s.first);
    u.last = Math.max(u.last, s.last);
    if (s.up > u.top[1]) (u.top = [peer, s.up]), (u.p = s.p);
    uploads.set(who, u);
  }
  for (const [who, u] of uploads) {
    if (u.up < UPLOAD || u.up < u.down * 3) continue;
    out.push({ id: `big:${who}`, kind: "big", who, peer: u.top[0], sev: "medium", title: `Sent ${bytes(u.up)} to the internet in ${span(u.last - u.first)}`, why: `Most of it went to ${u.top[0]}. A large upload that nobody expected can be someone copying files out.`, maybe: "A backup, a video call or a shared screen.", fix: "Ask who uses this device. If nobody started an upload, disconnect it and check what's installed.", at: u.last, packets: u.p.map((p) => line(p, `${who} → ${p.dst}, ${p.len} bytes`)) });
  }

  if (known.size)
    for (const [mac, p] of macs) {
      const ip = /^(\S+) is at/.exec(p.info)?.[1] ?? /Tell (\S+)$/.exec(p.info)?.[1] ?? "";
      if (known.has(mac.toLowerCase()) || known.has(ip) || own.has(ip) || /^00:00:5e:00:0[12]/i.test(mac)) continue;
      const own2 = parseInt(mac.slice(0, 2), 16) & 2;
      out.push({ id: `new:${mac}`, kind: "new", who: ip || mac, peer: mac, sev: "low", title: "A device that was never seen before", why: "It isn't in this project's devices yet, so nobody has said it belongs here.", maybe: own2 ? "A phone or laptop that uses a different MAC address on each network." : "A visitor, or something that was switched off during earlier scans.", fix: "Find out what it is, then mark it as yours in Devices or disconnect it.", at: p.time, packets: [line(p, p.info)] });
    }
  const order = ["critical", "high", "medium", "low"];
  return out.sort((a, b) => order.indexOf(a.sev) - order.indexOf(b.sev) || b.at - a.at);
}

/** Adds what a capture showed. Signs you called normal stay quiet, and known ones are only renewed. */
export function saveSigns(have: TrafficRec[], found: Sign[]): { list: TrafficRec[]; fresh: TrafficRec[] } {
  const list = [...have], fresh: TrafficRec[] = [];
  for (const s of found) {
    const i = list.findIndex((x) => x.id === s.id);
    if (i >= 0) {
      if (s.at >= list[i].at) list[i] = { ...s, first: list[i].first, state: list[i].state };
    } else {
      const r: TrafficRec = { ...s, first: s.at, state: "open" };
      list.push(r);
      fresh.push(r);
    }
  }
  return { list, fresh };
}
