// Packet captures, read and decoded inside the app: .pcap and .pcapng files, Ethernet, Linux
// cooked and raw IP links, ARP, IPv4, IPv6, TCP, UDP, ICMP, DNS, HTTP, TLS (SNI), and clear-text
// protocols worth flagging. Runs the same everywhere (desktop, Android, iPhone, browser).

export interface Layer {
  title: string;
  lines: string[];
}

export interface Packet {
  no: number;
  /** Seconds since the first packet. */
  t: number;
  /** Unix time in ms. */
  time: number;
  len: number;
  src: string;
  dst: string;
  sport?: number;
  dport?: number;
  /** The top protocol, like DNS, TLS, HTTP, TCP. */
  proto: string;
  /** Every protocol in the packet, lower case, for filters. */
  protos: string[];
  info: string;
  layers: Layer[];
  bytes: Uint8Array;
  /** Something worth a look, like a password sent in clear text. */
  warn?: string;
}

export class PcapError extends Error {}

const hex2 = (b: number) => b.toString(16).padStart(2, "0");
const mac = (d: Uint8Array, o: number) => Array.from(d.subarray(o, o + 6), hex2).join(":");
const ip4 = (d: Uint8Array, o: number) => `${d[o]}.${d[o + 1]}.${d[o + 2]}.${d[o + 3]}`;
function ip6(d: Uint8Array, o: number): string {
  const g: string[] = [];
  for (let i = 0; i < 16; i += 2) g.push(((d[o + i] << 8) | d[o + i + 1]).toString(16));
  // Shorten the longest run of zero groups.
  const s = g.join(":");
  const runs = s.match(/(^|:)0(:0)+(:|$)/g);
  if (!runs) return s;
  const longest = runs.reduce((a, b) => (b.length > a.length ? b : a));
  return s.replace(longest, "::");
}
const u16 = (d: Uint8Array, o: number) => (d[o] << 8) | d[o + 1];
const u32 = (d: Uint8Array, o: number) => ((d[o] << 24) >>> 0) + ((d[o + 1] << 16) | (d[o + 2] << 8) | d[o + 3]);
const ascii = (d: Uint8Array, o = 0, n = d.length - o) => Array.from(d.subarray(o, o + n), (c) => (c >= 32 && c < 127 ? String.fromCharCode(c) : c === 10 ? "\n" : c === 13 ? "" : ".")).join("");

// ---------------------------------------------------------------- file formats

export interface Raw {
  time: number;
  link: number;
  data: Uint8Array;
  len: number;
}

/** Reads the packets of a .pcap or .pcapng file. */
export function readCapture(buf: ArrayBuffer | Uint8Array): Raw[] {
  const d = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (d.length < 24) throw new PcapError("This file is too short to be a capture.");
  const v = new DataView(d.buffer, d.byteOffset, d.byteLength);
  const magic = v.getUint32(0, true);
  if (magic === 0x0a0d0d0a) return readPcapng(d, v);
  const le = magic === 0xa1b2c3d4 || magic === 0xa1b23c4d;
  const be = magic === 0xd4c3b2a1 || magic === 0x4d3cb2a1;
  if (!le && !be) throw new PcapError("This isn't a .pcap or .pcapng file.");
  const nano = magic === 0xa1b23c4d || magic === 0x4d3cb2a1;
  const link = v.getUint32(20, le);
  const out: Raw[] = [];
  let o = 24;
  while (o + 16 <= d.length) {
    const sec = v.getUint32(o, le);
    const frac = v.getUint32(o + 4, le);
    const incl = v.getUint32(o + 8, le);
    const orig = v.getUint32(o + 12, le);
    o += 16;
    if (o + incl > d.length) break; // cut off at the end
    out.push({ time: sec * 1000 + (nano ? frac / 1e6 : frac / 1000), link, data: d.subarray(o, o + incl), len: orig });
    o += incl;
  }
  return out;
}

function readPcapng(d: Uint8Array, v: DataView): Raw[] {
  const out: Raw[] = [];
  let le = true;
  const ifaces: { link: number; res: number }[] = [];
  let o = 0;
  while (o + 12 <= d.length) {
    let type = v.getUint32(o, le);
    if (type === 0x0a0d0d0a) {
      // Section header: its byte-order magic decides the byte order of the section.
      le = v.getUint32(o + 8, true) === 0x1a2b3c4d;
      type = 0x0a0d0d0a;
      ifaces.length = 0;
    }
    const len = v.getUint32(o + 4, le);
    if (len < 12 || o + len > d.length) break;
    if (type === 1) {
      // Interface description: link type, and the timestamp resolution option (if_tsresol).
      let res = 1e-6;
      let p = o + 16;
      while (p + 4 <= o + len - 4) {
        const code = v.getUint16(p, le);
        const olen = v.getUint16(p + 2, le);
        if (code === 0) break;
        if (code === 9 && olen >= 1) {
          const r = d[p + 4];
          res = r & 0x80 ? 2 ** -(r & 0x7f) : 10 ** -r;
        }
        p += 4 + Math.ceil(olen / 4) * 4;
      }
      ifaces.push({ link: v.getUint16(o + 8, le), res });
    } else if (type === 6) {
      const iface = ifaces[v.getUint32(o + 8, le)] ?? { link: 1, res: 1e-6 };
      const ts = v.getUint32(o + 12, le) * 2 ** 32 + v.getUint32(o + 16, le);
      const cap = v.getUint32(o + 20, le);
      const orig = v.getUint32(o + 24, le);
      out.push({ time: ts * iface.res * 1000, link: iface.link, data: d.subarray(o + 28, o + 28 + Math.min(cap, len - 32)), len: orig });
    } else if (type === 3) {
      const iface = ifaces[0] ?? { link: 1, res: 1e-6 };
      const orig = v.getUint32(o + 8, le);
      out.push({ time: 0, link: iface.link, data: d.subarray(o + 12, o + 12 + Math.min(orig, len - 16)), len: orig });
    }
    o += len;
  }
  return out;
}

// ---------------------------------------------------------------- decoding

const PORTS: Record<number, string> = { 20: "FTP-DATA", 21: "FTP", 22: "SSH", 23: "Telnet", 25: "SMTP", 53: "DNS", 67: "DHCP", 68: "DHCP", 80: "HTTP", 110: "POP3", 123: "NTP", 137: "NetBIOS", 143: "IMAP", 161: "SNMP", 443: "TLS", 445: "SMB", 853: "TLS", 993: "TLS", 995: "TLS", 1883: "MQTT", 1900: "SSDP", 3389: "RDP", 5353: "mDNS", 5900: "VNC", 8080: "HTTP", 8443: "TLS" };
/** Protocols that send what you type, passwords included, in clear text. */
const CLEAR = new Set(["Telnet", "FTP", "POP3", "IMAP", "SMTP", "HTTP", "MQTT"]);
const DNS_TYPES: Record<number, string> = { 1: "A", 2: "NS", 5: "CNAME", 6: "SOA", 12: "PTR", 15: "MX", 16: "TXT", 28: "AAAA", 33: "SRV", 65: "HTTPS", 255: "ANY" };

function dnsName(d: Uint8Array, o: number, base: number, depth = 0): [string, number] {
  const parts: string[] = [];
  let end = -1;
  while (o < d.length && depth < 20) {
    const n = d[o];
    if (n === 0) {
      o++;
      break;
    }
    if ((n & 0xc0) === 0xc0) {
      if (end < 0) end = o + 2;
      o = base + (((n & 0x3f) << 8) | d[o + 1]);
      depth++;
      continue;
    }
    parts.push(ascii(d, o + 1, n));
    o += n + 1;
  }
  return [parts.join(".") || "<root>", end >= 0 ? end : o];
}

function decodeDns(d: Uint8Array, o: number): { info: string; layer: Layer } {
  const id = u16(d, o);
  const flags = u16(d, o + 2);
  const qd = u16(d, o + 4);
  const an = u16(d, o + 6);
  const resp = !!(flags & 0x8000);
  let p = o + 12;
  const qs: string[] = [];
  for (let i = 0; i < qd && p < d.length; i++) {
    const [name, next] = dnsName(d, p, o);
    qs.push(`${DNS_TYPES[u16(d, next)] ?? u16(d, next)} ${name}`);
    p = next + 4;
  }
  const answers: string[] = [];
  for (let i = 0; i < an && p + 10 < d.length; i++) {
    const [name, next] = dnsName(d, p, o);
    const type = u16(d, next);
    const rdlen = u16(d, next + 8);
    const r = next + 10;
    let val = `${rdlen} bytes`;
    if (type === 1 && rdlen === 4) val = ip4(d, r);
    else if (type === 28 && rdlen === 16) val = ip6(d, r);
    else if (type === 5 || type === 12 || type === 2) val = dnsName(d, r, o)[0];
    answers.push(`${name} ${DNS_TYPES[type] ?? type} ${val}`);
    p = r + rdlen;
  }
  const rcode = flags & 0xf;
  const info = resp ? `Answer ${id.toString(16)}: ${answers.length ? answers.map((a) => a.split(" ").slice(-1)[0]).join(", ") : rcode === 3 ? "no such name" : "no answers"} (${qs.join(", ")})` : `Query ${id.toString(16)}: ${qs.join(", ")}`;
  return { info, layer: { title: `DNS ${resp ? "response" : "query"}`, lines: [`ID 0x${id.toString(16)}`, ...qs.map((q) => `Question: ${q}`), ...answers.map((a) => `Answer: ${a}`), ...(resp && rcode ? [`Result: ${rcode === 3 ? "NXDOMAIN (no such name)" : `code ${rcode}`}`] : [])] } };
}

function tlsSni(d: Uint8Array, o: number): string | null {
  // Record header (5) + handshake header (4) + version (2) + random (32).
  if (d[o] !== 22 || d[o + 5] !== 1) return null;
  let p = o + 9 + 2 + 32;
  if (p >= d.length) return null;
  p += 1 + d[p]; // session id
  if (p + 2 > d.length) return null;
  p += 2 + u16(d, p); // cipher suites
  if (p >= d.length) return null;
  p += 1 + d[p]; // compression
  if (p + 2 > d.length) return null;
  const end = p + 2 + u16(d, p);
  p += 2;
  while (p + 4 <= Math.min(end, d.length)) {
    const type = u16(d, p);
    const len = u16(d, p + 2);
    if (type === 0 && p + 9 <= d.length) return ascii(d, p + 9, u16(d, p + 7));
    p += 4 + len;
  }
  return null;
}

function decodePayload(d: Uint8Array, o: number, sport: number, dport: number, udp: boolean): { proto: string; info: string; layers: Layer[]; warn?: string } | null {
  const n = d.length - o;
  if (n <= 0) return null;
  const port = [dport, sport].find((x) => PORTS[x]) ?? 0;
  const svc = PORTS[port];
  if (udp && (port === 53 || port === 5353)) {
    const r = decodeDns(d, o);
    return { proto: port === 5353 ? "mDNS" : "DNS", info: r.info, layers: [r.layer] };
  }
  if (udp && (dport === 443 || sport === 443)) return { proto: "QUIC", info: "Encrypted QUIC (HTTP/3)", layers: [{ title: "QUIC", lines: ["Encrypted"] }] };
  if (!udp && d[o] >= 20 && d[o] <= 23 && d[o + 1] === 3) {
    const kinds: Record<number, string> = { 20: "Change cipher spec", 21: "Alert", 22: "Handshake", 23: "Application data" };
    const sni = tlsSni(d, o);
    const ver = { 1: "1.0", 2: "1.1", 3: "1.2", 4: "1.3" }[d[o + 2]] ?? "?";
    const info = sni ? `Client hello, server name ${sni}` : d[o] === 22 && d[o + 5] === 2 ? "Server hello" : kinds[d[o]];
    return { proto: "TLS", info, layers: [{ title: `TLS record (${ver})`, lines: [`Type: ${kinds[d[o]]}`, `Length: ${u16(d, o + 3)}`, ...(sni ? [`Server name (SNI): ${sni}`] : [])] }] };
  }
  const text = ascii(d, o, Math.min(n, 2000));
  const first = text.split("\n")[0];
  if (!udp && /^(GET|POST|PUT|DELETE|HEAD|OPTIONS|PATCH|CONNECT) \S+ HTTP\/1\.[01]/.test(first)) {
    const lines = text.split("\n").filter(Boolean).slice(0, 30);
    const auth = lines.find((l) => /^authorization:/i.test(l));
    const host = lines.find((l) => /^host:/i.test(l))?.slice(5).trim();
    return { proto: "HTTP", info: `${first.split(" ").slice(0, 2).join(" ")}${host ? ` (${host})` : ""}`, layers: [{ title: "HTTP request", lines }], warn: auth ? `HTTP sent a login (${auth.split(" ").slice(1, 2).join("")} authorization) without encryption.` : undefined };
  }
  if (!udp && /^HTTP\/1\.[01] \d{3}/.test(first)) return { proto: "HTTP", info: first, layers: [{ title: "HTTP response", lines: text.split("\n").filter(Boolean).slice(0, 30) }] };
  if (svc && !udp && CLEAR.has(svc)) {
    const shown = text.trim().slice(0, 120);
    const login = /(^|\n)(user|pass|login|password)\b/i.test(text) || (svc === "Telnet" && /login:|password:/i.test(text));
    return { proto: svc, info: shown ? `${svc}: ${shown.replace(/\n/g, " ⏎ ")}` : svc, layers: [{ title: svc, lines: text.split("\n").slice(0, 20) }], warn: login ? `${svc} sent a login in clear text.` : undefined };
  }
  if (svc) return { proto: svc, info: `${svc} · ${n} bytes`, layers: [{ title: svc, lines: [`${n} bytes`] }] };
  return null;
}

function decodeIp(d: Uint8Array, o: number, p: Partial<Packet> & { layers: Layer[]; protos: string[] }) {
  const ver = d[o] >> 4;
  let proto: number;
  let next: number;
  if (ver === 4) {
    const ihl = (d[o] & 0xf) * 4;
    proto = d[o + 9];
    p.src = ip4(d, o + 12);
    p.dst = ip4(d, o + 16);
    p.layers.push({ title: `IPv4, ${p.src} → ${p.dst}`, lines: [`TTL ${d[o + 8]}`, `Total length ${u16(d, o + 2)}`, `Protocol ${proto}`] });
    p.protos.push("ip");
    next = o + ihl;
  } else if (ver === 6) {
    proto = d[o + 6];
    p.src = ip6(d, o + 8);
    p.dst = ip6(d, o + 24);
    p.layers.push({ title: `IPv6, ${p.src} → ${p.dst}`, lines: [`Hop limit ${d[o + 7]}`, `Next header ${proto}`] });
    p.protos.push("ipv6");
    next = o + 40;
    // Skip extension headers: hop-by-hop (MLD uses it), routing, fragment, destination options.
    for (let i = 0; i < 8 && [0, 43, 44, 60].includes(proto) && next + 8 <= d.length; i++) {
      const len = proto === 44 ? 8 : (d[next + 1] + 1) * 8;
      proto = d[next];
      next += len;
    }
  } else return;
  p.proto = ver === 4 ? "IPv4" : "IPv6";
  p.info = `Protocol ${proto}`;
  if (proto === 6 && next + 20 <= d.length) {
    const sport = u16(d, next);
    const dport = u16(d, next + 2);
    const flags = d[next + 13];
    const names = ["FIN", "SYN", "RST", "PSH", "ACK", "URG"].filter((_, i) => flags & (1 << i));
    const off = (d[next + 12] >> 4) * 4;
    p.sport = sport;
    p.dport = dport;
    p.proto = "TCP";
    p.protos.push("tcp");
    p.info = `${sport} → ${dport} [${names.join(", ")}] seq ${u32(d, next + 4)}`;
    p.layers.push({ title: `TCP, port ${sport} → ${dport}`, lines: [`Flags: ${names.join(", ") || "none"}`, `Sequence ${u32(d, next + 4)}`, `Ack ${u32(d, next + 8)}`, `Window ${u16(d, next + 14)}`, `Payload ${d.length - next - off} bytes`] });
    const app = decodePayload(d, next + off, sport, dport, false);
    if (app) Object.assign(p, { proto: app.proto, info: app.info, warn: app.warn }), p.layers.push(...app.layers), p.protos.push(app.proto.toLowerCase());
  } else if (proto === 17 && next + 8 <= d.length) {
    const sport = u16(d, next);
    const dport = u16(d, next + 2);
    p.sport = sport;
    p.dport = dport;
    p.proto = "UDP";
    p.protos.push("udp");
    p.info = `${sport} → ${dport} · ${u16(d, next + 4) - 8} bytes`;
    p.layers.push({ title: `UDP, port ${sport} → ${dport}`, lines: [`Length ${u16(d, next + 4)}`] });
    const app = decodePayload(d, next + 8, sport, dport, true);
    if (app) Object.assign(p, { proto: app.proto, info: app.info, warn: app.warn }), p.layers.push(...app.layers), p.protos.push(app.proto.toLowerCase());
  } else if (proto === 1 || proto === 58) {
    const types: Record<number, string> = proto === 1 ? { 0: "Echo reply", 3: "Destination unreachable", 8: "Echo request", 11: "Time exceeded" } : { 128: "Echo request", 129: "Echo reply", 131: "Multicast listener report", 133: "Router solicitation", 134: "Router advertisement", 135: "Neighbor solicitation", 136: "Neighbor advertisement", 143: "Multicast listener report (v2)" };
    p.proto = proto === 1 ? "ICMP" : "ICMPv6";
    p.protos.push(p.proto.toLowerCase());
    p.info = types[d[next]] ?? `Type ${d[next]}`;
    p.layers.push({ title: p.proto, lines: [p.info, `Code ${d[next + 1]}`] });
  }
}

/** Decodes one packet. */
export function decode(raw: Raw, no: number, start: number): Packet {
  const d = raw.data;
  const p: Packet = { no, t: (raw.time - start) / 1000, time: raw.time, len: raw.len, src: "", dst: "", proto: "Unknown", protos: [], info: "", layers: [], bytes: d };
  p.layers.push({ title: `Frame ${no}: ${raw.len} bytes on the wire, ${d.length} captured`, lines: [`Arrived ${new Date(raw.time).toISOString()}`] });
  let o = 0;
  let type = 0;
  if (raw.link === 1 && d.length >= 14) {
    p.src = mac(d, 6);
    p.dst = mac(d, 0);
    type = u16(d, 12);
    o = 14;
    while ((type === 0x8100 || type === 0x88a8) && o + 4 <= d.length) {
      type = u16(d, o + 2);
      o += 4;
    }
    p.layers.push({ title: `Ethernet, ${p.src} → ${p.dst}`, lines: [`Type 0x${type.toString(16).padStart(4, "0")}`] });
    p.protos.push("eth");
  } else if (raw.link === 113 && d.length >= 16) {
    type = u16(d, 14);
    o = 16;
    p.layers.push({ title: "Linux cooked capture", lines: [`Type 0x${type.toString(16)}`] });
  } else if (raw.link === 101 || raw.link === 228 || raw.link === 229 || raw.link === 12) {
    type = d[0] >> 4 === 6 ? 0x86dd : 0x0800;
  } else if (raw.link === 0 && d.length >= 4) {
    // BSD loopback: a 4-byte address family.
    o = 4;
    type = d[4] >> 4 === 6 ? 0x86dd : 0x0800;
  }
  if (type === 0x0800 || type === 0x86dd) decodeIp(d, o, p);
  else if (type === 0x0806 && o + 28 <= d.length) {
    const op = u16(d, o + 6);
    const sip = ip4(d, o + 14);
    const tip = ip4(d, o + 24);
    p.proto = "ARP";
    p.protos.push("arp");
    p.info = op === 1 ? `Who has ${tip}? Tell ${sip}` : `${sip} is at ${mac(d, o + 8)}`;
    p.layers.push({ title: "ARP", lines: [p.info] });
  } else if (!p.info) p.info = type ? `Ethernet type 0x${type.toString(16)}` : `Link type ${raw.link}`;
  return p;
}

export function decodeAll(buf: ArrayBuffer | Uint8Array): Packet[] {
  const raws = readCapture(buf);
  const start = raws[0]?.time ?? 0;
  return raws.map((r, i) => decode(r, i + 1, start));
}

// ---------------------------------------------------------------- display filters

/**
 * Wireshark-style display filters: protocol names (dns, tls, http, tcp, arp), ip.addr / ip.src /
 * ip.dst == x, tcp.port / udp.port / port == n, combined with && (and), || (or), ! (not) and
 * parentheses. Throws a PcapError for a filter it can't read.
 */
export function compileFilter(text: string): (p: Packet) => boolean {
  const src = text.trim();
  if (!src) return () => true;
  const tokens = src.match(/\(|\)|&&|\|\||!=|==|!|[^\s()!=&|]+|"[^"]*"/g) ?? [];
  let i = 0;
  const peek = () => tokens[i];
  const take = () => tokens[i++];
  const word = (w: string | undefined) => (w ?? "").toLowerCase();
  type F = (p: Packet) => boolean;
  function or(): F {
    let a = and();
    while (peek() === "||" || word(peek()) === "or") {
      take();
      const b = and();
      const x = a;
      a = (p) => x(p) || b(p);
    }
    return a;
  }
  function and(): F {
    let a = not();
    while (peek() === "&&" || word(peek()) === "and") {
      take();
      const b = not();
      const x = a;
      a = (p) => x(p) && b(p);
    }
    return a;
  }
  function not(): F {
    if (peek() === "!" || word(peek()) === "not") {
      take();
      const a = not();
      return (p) => !a(p);
    }
    return atom();
  }
  function atom(): F {
    const t = take();
    if (t === undefined) throw new PcapError("The filter ends too early.");
    if (t === "(") {
      const a = or();
      if (take() !== ")") throw new PcapError("A ( has no matching ).");
      return a;
    }
    const field = t.toLowerCase();
    if (peek() === "==" || peek() === "!=") {
      const op = take();
      const raw = take();
      if (raw === undefined) throw new PcapError(`${t} ${op} needs a value.`);
      const v = raw.replace(/^"|"$/g, "").toLowerCase();
      const test = fieldTest(field, v);
      return op === "==" ? test : (p) => !test(p);
    }
    if (!/^[a-z][a-z0-9.-]*$/.test(field)) throw new PcapError(`"${t}" isn't a protocol or a field.`);
    return (p) => p.protos.includes(field);
  }
  function fieldTest(field: string, v: string): F {
    const n = Number(v);
    switch (field) {
      case "ip.addr":
      case "host":
        return (p) => p.src.toLowerCase() === v || p.dst.toLowerCase() === v;
      case "ip.src":
        return (p) => p.src.toLowerCase() === v;
      case "ip.dst":
        return (p) => p.dst.toLowerCase() === v;
      case "tcp.port":
        return (p) => p.protos.includes("tcp") && (p.sport === n || p.dport === n);
      case "udp.port":
        return (p) => p.protos.includes("udp") && (p.sport === n || p.dport === n);
      case "port":
        return (p) => p.sport === n || p.dport === n;
      case "proto":
        return (p) => p.protos.includes(v);
      default:
        throw new PcapError(`Unknown field ${field}. Try ip.addr, ip.src, ip.dst, tcp.port, udp.port or a protocol like dns.`);
    }
  }
  const f = or();
  if (i < tokens.length) throw new PcapError(`Didn't expect "${tokens[i]}" there.`);
  return f;
}

// ---------------------------------------------------------------- summaries

export interface Conversation {
  a: string;
  b: string;
  packets: number;
  bytes: number;
  protos: string[];
  /** A filter that shows just this conversation. */
  filter: string;
}

export function conversations(list: Packet[]): Conversation[] {
  const m = new Map<string, Conversation>();
  for (const p of list) {
    if (!p.src || !p.dst || p.protos.includes("arp")) continue;
    const [a, b] = [p.src, p.dst].sort();
    const k = `${a}|${b}`;
    const c = m.get(k) ?? { a, b, packets: 0, bytes: 0, protos: [], filter: `ip.addr == ${a} && ip.addr == ${b}` };
    c.packets++;
    c.bytes += p.len;
    if (!c.protos.includes(p.proto)) c.protos.push(p.proto);
    m.set(k, c);
  }
  return [...m.values()].sort((x, y) => y.bytes - x.bytes);
}

export function protocolStats(list: Packet[]): [string, number][] {
  const m = new Map<string, number>();
  for (const p of list) m.set(p.proto, (m.get(p.proto) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

/** The packets of one TCP or UDP stream, in order, as text: "follow stream". */
export function followStream(list: Packet[], p: Packet): { packets: Packet[]; text: string } {
  if (p.sport === undefined) return { packets: [p], text: "" };
  const same = (x: Packet) => (x.src === p.src && x.dst === p.dst && x.sport === p.sport && x.dport === p.dport) || (x.src === p.dst && x.dst === p.src && x.sport === p.dport && x.dport === p.sport);
  const packets = list.filter(same);
  const text = packets
    .map((x) => {
      const top = x.layers[x.layers.length - 1];
      const payload = top && !/^(TCP|UDP)/.test(top.title) ? top.lines.join("\n") : "";
      return payload ? `${x.src}:${x.sport} → ${x.dst}:${x.dport}\n${payload}` : "";
    })
    .filter(Boolean)
    .join("\n\n");
  return { packets, text };
}

/** Classic hex dump: offset, 16 bytes in hex, and their ASCII. */
export function hexDump(b: Uint8Array, max = 4096): string {
  const rows: string[] = [];
  for (let o = 0; o < Math.min(b.length, max); o += 16) {
    const chunk = b.subarray(o, o + 16);
    const hex = Array.from(chunk, hex2).join(" ").padEnd(47);
    rows.push(`${o.toString(16).padStart(4, "0")}  ${hex}  ${ascii(chunk).replace(/\n/g, ".")}`);
  }
  if (b.length > max) rows.push(`… ${b.length - max} more bytes`);
  return rows.join("\n");
}

// ---------------------------------------------------------------- writing (tests, export)

/** Writes packets as a classic .pcap file (microseconds, little endian). */
export function writePcap(frames: { time: number; data: Uint8Array }[], link = 1): Uint8Array {
  const size = 24 + frames.reduce((n, f) => n + 16 + f.data.length, 0);
  const out = new Uint8Array(size);
  const v = new DataView(out.buffer);
  v.setUint32(0, 0xa1b2c3d4, true);
  v.setUint16(4, 2, true);
  v.setUint16(6, 4, true);
  v.setUint32(16, 262144, true);
  v.setUint32(20, link, true);
  let o = 24;
  for (const f of frames) {
    v.setUint32(o, Math.floor(f.time / 1000), true);
    v.setUint32(o + 4, Math.round((f.time % 1000) * 1000), true);
    v.setUint32(o + 8, f.data.length, true);
    v.setUint32(o + 12, f.data.length, true);
    out.set(f.data, o + 16);
    o += 16 + f.data.length;
  }
  return out;
}
