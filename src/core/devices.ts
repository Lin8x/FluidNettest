// Devices in a project: merging what scans find with what you said about each device.
//
// A device is recognized by its MAC, its hostname or any address you linked to it, so when the
// router hands it a new IP your name, notes and history move with it (unless you turned "follow"
// off, then only the IP counts).

import { uid, type DeviceLink, type DeviceRec, type HostRec } from "./project";

/** One device as the engine's discover tool reports it. */
export interface Seen {
  ip: string;
  hostname?: string;
  mac?: string;
  vendor?: string;
  kind?: string;
  ports?: number[];
  services?: string[];
}

const norm = (s: string | undefined) => (s ?? "").trim().toLowerCase();
const normMac = (s: string | undefined) => norm(s).replace(/-/g, ":");

/** The name shown everywhere: yours first, then the hostname, then what kind of device it is. */
export function displayName(d: Pick<DeviceRec, "label" | "hostname" | "kind" | "ip">): string {
  return d.label?.trim() || d.hostname?.trim() || d.kind?.trim() || "Unknown device";
}

/** Every address a device answers to: its IP, MAC, hostname and linked addresses. */
export function addressesOf(d: DeviceRec): string[] {
  return [d.ip, d.mac, d.hostname, ...(d.links ?? []).map((l) => l.v)].filter((x): x is string => !!x).map(norm);
}

/** The device that has this IP, MAC or hostname, directly or through a link. */
export function findDevice(list: DeviceRec[], address: string): DeviceRec | undefined {
  const a = norm(address);
  if (!a) return undefined;
  return list.find((d) => norm(d.ip) === a) ?? list.find((d) => addressesOf(d).includes(a) || (normMac(d.mac) && normMac(d.mac) === normMac(address)));
}

/** Which saved login belongs to a device. */
export function loginOf(d: DeviceRec, hosts: HostRec[]): HostRec | undefined {
  const all = addressesOf(d);
  return hosts.find((h) => all.includes(norm(h.address)) || (h.mac && normMac(h.mac) === normMac(d.mac)));
}

function match(list: DeviceRec[], s: Seen): DeviceRec | undefined {
  const mac = normMac(s.mac);
  const following = list.filter((d) => d.follow !== false);
  if (mac) {
    const m = following.find((d) => normMac(d.mac) === mac || (d.links ?? []).some((l) => l.t === "MAC" && normMac(l.v) === mac));
    if (m) return m;
  }
  const byIp = list.find((d) => norm(d.ip) === norm(s.ip));
  // Same IP but a different MAC is a different device (the old one moved away).
  if (byIp && !(mac && byIp.mac && normMac(byIp.mac) !== mac)) return byIp;
  const host = norm(s.hostname);
  if (host) {
    const m = following.find((d) => norm(d.hostname) === host || (d.links ?? []).some((l) => l.t === "Hostname" && norm(l.v) === host));
    if (m) return m;
  }
  return following.find((d) => (d.links ?? []).some((l) => l.t === "IP" && norm(l.v) === norm(s.ip)));
}

const day = (t: number) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/**
 * Merges a discovery result into a project's devices and returns the new list. Devices that
 * weren't seen this time stay as they are. New devices on a network that had been scanned
 * before are flagged as new.
 */
export function mergeSeen(list: DeviceRec[], seen: Seen[], now = Date.now()): { devices: DeviceRec[]; added: DeviceRec[]; moved: DeviceRec[] } {
  const out: DeviceRec[] = list.map((d) => ({ ...d, links: d.links ? [...d.links] : undefined }));
  const hadAny = out.length > 0;
  const added: DeviceRec[] = [];
  const moved: DeviceRec[] = [];
  for (const s of seen) {
    const d = match(out, s);
    if (d) {
      if (norm(d.ip) !== norm(s.ip)) {
        // It moved: keep the old IP as a link so it's still recognized there.
        const old: DeviceLink = { t: "IP", v: d.ip, note: `Its old IP, until ${day(now)}` };
        d.links = [...(d.links ?? []).filter((l) => !(l.t === "IP" && norm(l.v) === norm(s.ip)) && !(l.t === "IP" && norm(l.v) === norm(d.ip))), old];
        d.ip = s.ip;
        moved.push(d);
      }
      if (s.mac) d.mac = s.mac;
      if (s.hostname) d.hostname = s.hostname;
      if (s.vendor) d.vendor = s.vendor;
      if (s.kind) d.kind = s.kind;
      if (s.ports) d.ports = [...s.ports];
      if (s.services) d.services = [...s.services];
      d.lastSeen = now;
    } else {
      const rec: DeviceRec = {
        id: uid(),
        ip: s.ip,
        mac: s.mac || undefined,
        hostname: s.hostname || undefined,
        vendor: s.vendor || undefined,
        kind: s.kind || undefined,
        ports: s.ports ? [...s.ports] : [],
        services: s.services ? [...s.services] : [],
        firstSeen: now,
        lastSeen: now,
        isNew: hadAny || undefined,
      };
      out.push(rec);
      added.push(rec);
    }
  }
  return { devices: out, added, moved };
}

/** Adds a device by address (an IP or a hostname), or returns the one that already has it. */
export function addDevice(list: DeviceRec[], address: string, now = Date.now()): { devices: DeviceRec[]; device: DeviceRec; existed: boolean } {
  const have = findDevice(list, address);
  if (have) return { devices: list, device: have, existed: true };
  const a = address.trim();
  const isIp = /^[\d.]+$/.test(a) || a.includes(":");
  const device: DeviceRec = { id: uid(), ip: a, hostname: isIp ? undefined : a, ports: [], services: [], known: true, firstSeen: now, lastSeen: now };
  return { devices: [...list, device], device, existed: false };
}

export type LinkCheck = { ok: true; link: DeviceLink } | { ok: false; error: string };

/** Checks an address before linking it to `d`: what kind it is, and that no other device has it. */
export function checkLink(list: DeviceRec[], d: DeviceRec, value: string, note = ""): LinkCheck {
  const v = value.trim();
  if (!v) return { ok: false, error: "Enter an IP, a MAC or a hostname." };
  let t: DeviceLink["t"] | null = null;
  if (/^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i.test(v)) t = "MAC";
  else if (/^\d{1,3}(\.\d{1,3}){3}$/.test(v) || (v.includes(":") && /^[0-9a-f:]+$/i.test(v))) t = "IP";
  else if (/^[a-z0-9]([a-z0-9-.]*[a-z0-9])?$/i.test(v)) t = "Hostname";
  if (!t) return { ok: false, error: `"${v}" isn't an IP, a MAC or a hostname.` };
  if (addressesOf(d).includes(norm(v))) return { ok: false, error: `${v} is already linked to this device.` };
  const other = list.find((x) => x.id !== d.id && addressesOf(x).includes(norm(v)));
  if (other) return { ok: false, error: `${v} belongs to ${displayName(other)}. Forget that device first, or unlink it there.` };
  return { ok: true, link: { t, v: t === "MAC" ? v.toUpperCase().replace(/-/g, ":") : v, note: note.trim() || undefined } };
}

/**
 * Forgets a device: its record goes, and with it your name, notes, linked addresses, login and
 * monitoring history. Findings about it stay. A later scan finds it again as an unknown device.
 */
export function forget(list: DeviceRec[], hosts: HostRec[], id: string): { devices: DeviceRec[]; hosts: HostRec[] } {
  const d = list.find((x) => x.id === id);
  if (!d) return { devices: list, hosts };
  const login = loginOf(d, hosts);
  return { devices: list.filter((x) => x.id !== id), hosts: login ? hosts.filter((h) => h !== login) : hosts };
}

/** Sorts by IP, with names (hostnames, domains) after the addresses. */
export function sortDevices<T extends { ip: string }>(list: T[]): T[] {
  const key = (ip: string) => (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip) ? ip.split(".").reduce((n, p) => n * 256 + Number(p), 0) : Number.MAX_SAFE_INTEGER);
  return [...list].sort((a, b) => key(a.ip) - key(b.ip) || a.ip.localeCompare(b.ip));
}
