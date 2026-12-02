// Subnet calculator in TypeScript, for the browser (the app and Agent use fnt-core's).

import { parseIp } from "./project";

function fmt4(n: bigint) {
  return [24n, 16n, 8n, 0n].map((s) => ((n >> s) & 255n).toString()).join(".");
}

function fmt6(n: bigint) {
  const g = Array.from({ length: 8 }, (_, i) => ((n >> BigInt((7 - i) * 16)) & 0xffffn).toString(16));
  // Compress the longest run of zero groups.
  let best = [-1, 0];
  for (let i = 0; i < 8; ) {
    if (g[i] !== "0") { i++; continue; }
    let j = i;
    while (j < 8 && g[j] === "0") j++;
    if (j - i > best[1] && j - i > 1) best = [i, j - i];
    i = j;
  }
  if (best[0] < 0) return g.join(":");
  const head = g.slice(0, best[0]).join(":");
  const tail = g.slice(best[0] + best[1]).join(":");
  return `${head}::${tail}`;
}

function kind(v: 4 | 6, n: bigint): string {
  if (v === 4) {
    const o = Number(n >> 24n), o2 = Number((n >> 16n) & 255n);
    if (o === 127) return "Loopback";
    if (o === 10 || (o === 172 && o2 >= 16 && o2 < 32) || (o === 192 && o2 === 168)) return "Private (RFC 1918)";
    if (o === 169 && o2 === 254) return "Link-local";
    if (o === 100 && o2 >= 64 && o2 < 128) return "Carrier-grade NAT (RFC 6598)";
    if (o >= 224 && o < 240) return "Multicast";
    if ((o === 192 && o2 === 0 && Number((n >> 8n) & 255n) === 2) || (o === 198 && o2 === 51) || (o === 203 && o2 === 0)) return "Documentation";
    return "Public";
  }
  const top = Number(n >> 112n);
  if (n === 1n) return "Loopback";
  if ((top & 0xfe00) === 0xfc00) return "Unique local (private)";
  if ((top & 0xffc0) === 0xfe80) return "Link-local";
  if (top === 0x2001 && Number((n >> 96n) & 0xffffn) === 0x0db8) return "Documentation";
  if ((top & 0xff00) === 0xff00) return "Multicast";
  return "Global unicast";
}

export function subnet(input: string) {
  const s = input.trim();
  let addr: string, prefix: number | null = null;
  const sp = s.split(/\s+/);
  if (sp.length === 2) {
    addr = sp[0];
    const m = parseIp(sp[1]);
    if (!m || m.v !== 4) throw new Error(`${sp[1]} isn't a netmask`);
    const bits = m.bits.toString(2).padStart(32, "0");
    if (!/^1*0*$/.test(bits)) throw new Error(`${sp[1]} isn't a valid netmask`);
    prefix = bits.indexOf("0") < 0 ? 32 : bits.indexOf("0");
  } else {
    [addr] = s.split("/");
    if (s.includes("/")) prefix = Number(s.split("/")[1]);
  }
  const ip = parseIp(addr);
  if (!ip) throw new Error(`${addr} isn't an IP address`);
  const max = ip.v === 4 ? 32 : 128;
  prefix ??= max;
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > max) throw new Error(`${s} isn't a valid CIDR range`);
  const all = (1n << BigInt(max)) - 1n;
  const host = (1n << BigInt(max - prefix)) - 1n;
  const mask = all ^ host;
  const net = ip.bits & mask;
  const bc = net | host;
  const f = ip.v === 4 ? fmt4 : fmt6;
  const total = host + 1n;
  let first = net, last = bc, hosts = total;
  if (ip.v === 4 && prefix < 31) { first = net + 1n; last = bc - 1n; hosts = total - 2n; }
  return {
    input: s, version: ip.v, network: f(net), prefix, netmask: f(mask), wildcard: f(host),
    broadcast: ip.v === 4 ? f(bc) : null, first_host: f(first), last_host: f(last), hosts: hosts.toString(), kind: kind(ip.v, ip.bits),
  };
}
