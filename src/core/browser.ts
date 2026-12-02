// The few tools a browser can run by itself, with no app and no Agent.

import { subnet } from "./subnet";

export const BROWSER_TOOLS = new Set(["subnet", "dns", "rdap", "oui_none"]);

const DOH: Record<string, string> = {
  "cloudflare-https": "https://cloudflare-dns.com/dns-query",
  "google-https": "https://dns.google/resolve",
  "quad9-https": "https://dns.quad9.net:5053/dns-query",
};

const TYPE_NAMES: Record<number, string> = { 1: "A", 2: "NS", 5: "CNAME", 6: "SOA", 12: "PTR", 15: "MX", 16: "TXT", 28: "AAAA", 33: "SRV", 43: "DS", 48: "DNSKEY", 65: "HTTPS", 257: "CAA" };

function reverseName(ip: string): string | null {
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(ip);
  return m ? `${m[4]}.${m[3]}.${m[2]}.${m[1]}.in-addr.arpa` : null;
}

async function doh(name: string, types: string[], server: string) {
  const base = DOH[server] ?? DOH["cloudflare-https"];
  const out = [];
  for (const t of types.length ? types : ["A", "AAAA"]) {
    const q = t === "PTR" ? reverseName(name) ?? name : name;
    const start = performance.now();
    const res = await fetch(`${base}?name=${encodeURIComponent(q)}&type=${encodeURIComponent(t)}`, { headers: { accept: "application/dns-json" } });
    const j = (await res.json()) as { Status: number; Answer?: { name: string; type: number; TTL: number; data: string }[] };
    out.push({
      name,
      type: t,
      ms: Math.round(performance.now() - start),
      error: j.Status === 0 || j.Status === 3 ? undefined : `DNS error ${j.Status}`,
      records: (j.Answer ?? []).map((a) => ({ name: a.name.replace(/\.$/, ""), type: TYPE_NAMES[a.type] ?? String(a.type), ttl: a.TTL, data: a.data })),
    });
  }
  return out;
}

export async function browserTool(tool: string, a: Record<string, unknown>): Promise<unknown> {
  switch (tool) {
    case "subnet":
      return subnet(String(a.input ?? a.q ?? ""));
    case "dns": {
      const server = typeof a.server === "string" && a.server !== "system" ? a.server : "cloudflare-https";
      return doh(String(a.name), (a.types as string[]) ?? [], server);
    }
    case "rdap": {
      const q = String(a.query ?? a.q ?? "").trim();
      const kind = /^\d+\.\d+\.\d+\.\d+$|:/.test(q) ? "ip" : /^(as)?\d+$/i.test(q) ? "autnum" : "domain";
      const res = await fetch(`https://rdap.org/${kind}/${encodeURIComponent(kind === "autnum" ? q.replace(/^as/i, "") : q)}`, { headers: { accept: "application/rdap+json" } });
      if (!res.ok) throw new Error(res.status === 404 ? `No registration data for ${q}.` : `The registry answered ${res.status}.`);
      const raw = await res.json();
      return summarizeRdap(q, kind, raw);
    }
  }
  throw new Error("Not available in the browser.");
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function summarizeRdap(query: string, kind: string, v: any) {
  const vcardName = (e: any) => (e?.vcardArray?.[1] ?? []).find((f: any[]) => f[0] === "fn")?.[3] ?? "";
  return {
    query,
    kind,
    name: v.ldhName ?? v.name ?? "",
    handle: v.handle ?? "",
    status: v.status ?? [],
    events: (v.events ?? []).map((e: any) => [e.eventAction ?? "", e.eventDate ?? ""]),
    entities: (v.entities ?? []).map((e: any) => [(e.roles ?? []).join(", "), vcardName(e) || e.handle || ""]),
    nameservers: (v.nameservers ?? []).map((n: any) => String(n.ldhName ?? "").toLowerCase()),
    country: v.country ?? "",
    range: v.startAddress && v.endAddress ? `${v.startAddress} – ${v.endAddress}` : "",
    raw: v,
  };
}
