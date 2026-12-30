// An engagement ("project"): its scope, saved hosts, findings and notes.
//
// The file format is plain JSON (format "fluidnettest", version 1). The sync layer splits it into
// fields per record (see src/sync/ops.ts), and backups store it as is, compressed and encrypted.

export type Severity = "critical" | "high" | "medium" | "low" | "info" | "pass";
export const SEVERITIES: Severity[] = ["critical", "high", "medium", "low", "info"];
export type FindingStatus = "open" | "fixed" | "accepted" | "false-positive";

export interface Scope {
  include: string[];
  exclude: string[];
}

export interface Authorization {
  /** Who authorized the testing (a person, a ticket or a contract). */
  by: string;
  note: string;
  at: number;
}

export interface HostRec {
  id: string;
  name: string;
  address: string;
  port: number;
  user: string;
  /** How to sign in. The password or key itself is in the encrypted credentials vault. */
  auth: "password" | "key" | "none";
  fingerprint?: string;
  mac?: string;
  tags?: string[];
  notes?: string;
}

export interface Evidence {
  tool: string;
  time: number;
  text: string;
  /** SHA-256 of the text when it was recorded, so later changes are visible. */
  sha256: string;
}

export interface FindingRec {
  id: string;
  title: string;
  severity: Severity;
  status: FindingStatus;
  target: string;
  detail: string;
  fix: string;
  /** CVSS 3.1 vector, for example CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H */
  cvss?: string;
  cwe?: string;
  references?: string[];
  /** The check that produced it (tls.expired), or "manual". */
  source: string;
  evidence: Evidence[];
  created: number;
  updated: number;
  /** The person who fixes it (an item on the map). */
  fixer?: string;
  /** The item on the map it's about, when the target alone doesn't say. */
  item?: string;
  /** A later check didn't see it anymore: when. Someone still has to confirm it's fixed. */
  gone?: number;
}

export interface NoteRec {
  id: string;
  title: string;
  text: string;
  time: number;
}

/** An address linked to a device, so it's recognized by any of them. */
export interface DeviceLink {
  t: "IP" | "MAC" | "Hostname";
  v: string;
  note?: string;
}

/**
 * A device in a project: what scans found (IP, MAC, hostname, ports) plus what you said about it
 * (your name for it, notes, whether it's yours, linked addresses).
 */
export interface DeviceRec {
  id: string;
  /** Its address now: an IP, or a hostname for a device added by name. */
  ip: string;
  mac?: string;
  hostname?: string;
  vendor?: string;
  kind?: string;
  ports?: number[];
  services?: string[];
  /** Your name for it, used everywhere instead of the hostname. */
  label?: string;
  note?: string;
  /** You marked it as yours. */
  known?: boolean;
  /** Follow it by MAC, hostname and linked addresses when its IP changes. On unless false. */
  follow?: boolean;
  links?: DeviceLink[];
  /** Watched by monitoring. */
  watch?: boolean;
  firstSeen: number;
  lastSeen: number;
  /** Appeared on a network that had been scanned before, and not looked at yet. */
  isNew?: boolean;
}

import type { IntelEntity, IntelLink, IntelLog, IntelRoe, IntelSource } from "./intel";
import type { MeasureRec, WifiSite } from "./wifi";
import type { MapArr, MapItem, MapLink, MapSet } from "./atlas";
import type { ToolFacts } from "./facts";
import type { UndoLog } from "./undo";
import type { TrafficRec } from "./traffic";
import type { JobRec } from "./jobs";
import type { FileRec } from "./files";

export type ProjectKind = "home" | "client" | "servers" | "blank";

export interface ProjectFile {
  format: "fluidnettest";
  version: 1;
  name: string;
  description?: string;
  client?: string;
  kind?: ProjectKind;
  pinned?: boolean;
  archived?: boolean;
  scope?: Scope;
  authorization?: Authorization | null;
  /** Free-form view state (open tabs), synced like any other field. */
  view?: unknown;
  /** ISO 8601 times. */
  created: string;
  modified: string;
  hosts: HostRec[];
  /** Older files have none. */
  devices?: DeviceRec[];
  findings: FindingRec[];
  notes: NoteRec[];
  /** Intel (see intel.ts): rules of engagement for OSINT, the graph and its sources. Older files have none. */
  intelRoe?: IntelRoe | null;
  intelEntities?: IntelEntity[];
  intelLinks?: IntelLink[];
  intelSources?: IntelSource[];
  intelLog?: IntelLog[];
  /** Suggestions and duplicate pairs someone said aren't an issue. */
  intelDismissed?: string[];
  /** Wi-Fi surveys and plans (see wifi.ts). Older files have none. */
  wifiSites?: WifiSite[];
  /** Saved ruler measurements. */
  measurements?: MeasureRec[];
  /** The network map (see atlas.ts): what tools said, and what you added, changed and arranged. Older files have none. */
  toolFacts?: ToolFacts[];
  mapItems?: MapItem[];
  mapSet?: MapSet[];
  mapLinks?: MapLink[];
  mapArr?: MapArr[];
  /** The map in the report: left out, as it is, or without addresses and names. */
  mapReport?: "" | "full" | "hidden";
  /** Steps that can be undone and redone. Stays on this device and in backups; not synced. */
  mapUndo?: UndoLog;
  /** Signs of trouble seen in captures (see traffic.ts). */
  traffic?: TrafficRec[];
  /** What runs by itself (see jobs.ts). */
  jobs?: JobRec[];
  /** Files saved with something you found (see files.ts). */
  files?: FileRec[];
}

export const uid = () =>
  (crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`).replace(/-/g, "").slice(0, 16);

export function newProject(name = "My network", kind: ProjectKind = "blank"): ProjectFile {
  const now = new Date().toISOString();
  return { format: "fluidnettest", version: 1, name, description: "", client: "", kind, scope: { include: [], exclude: [] }, authorization: null, created: now, modified: now, hosts: [], devices: [], findings: [], notes: [] };
}

/** Checks a file someone opened or restored, filling in fields older files may lack. */
export function validateProject(raw: unknown): ProjectFile {
  const p = raw as Partial<ProjectFile> | null;
  if (!p || typeof p !== "object" || p.format !== "fluidnettest") throw new Error("This isn't a FluidNettest project file.");
  if ((p.version ?? 1) > 1) throw new Error("This project was saved by a newer version of FluidNettest. Update the app to open it.");
  const now = new Date().toISOString();
  const iso = (v: unknown) => (typeof v === "number" ? new Date(v).toISOString() : typeof v === "string" && v ? v : now);
  return {
    ...newProject(String(p.name ?? "Untitled")),
    ...p,
    version: 1,
    created: iso(p.created),
    modified: iso(p.modified),
    scope: { include: [...(p.scope?.include ?? [])], exclude: [...(p.scope?.exclude ?? [])] },
    hosts: Array.isArray(p.hosts) ? p.hosts : [],
    devices: Array.isArray(p.devices) ? p.devices : [],
    findings: Array.isArray(p.findings) ? p.findings.map((f) => Object.assign({ evidence: [], status: "open", fix: "", detail: "", target: "", source: "manual" }, f)) : [],
    notes: Array.isArray(p.notes) ? p.notes : [],
    intelEntities: Array.isArray(p.intelEntities) ? p.intelEntities : [],
    intelLinks: Array.isArray(p.intelLinks) ? p.intelLinks : [],
    intelSources: Array.isArray(p.intelSources) ? p.intelSources : [],
    intelLog: Array.isArray(p.intelLog) ? p.intelLog : [],
    intelDismissed: Array.isArray(p.intelDismissed) ? p.intelDismissed : [],
    wifiSites: Array.isArray(p.wifiSites) ? p.wifiSites : [],
    measurements: Array.isArray(p.measurements) ? p.measurements : [],
    toolFacts: Array.isArray(p.toolFacts) ? p.toolFacts : [],
    mapItems: Array.isArray(p.mapItems) ? p.mapItems : [],
    mapSet: Array.isArray(p.mapSet) ? p.mapSet : [],
    mapLinks: Array.isArray(p.mapLinks) ? p.mapLinks : [],
    mapArr: Array.isArray(p.mapArr) ? p.mapArr : [],
    traffic: Array.isArray(p.traffic) ? p.traffic : [],
    jobs: Array.isArray(p.jobs) ? p.jobs : [],
    files: Array.isArray(p.files) ? p.files : [],
  } as ProjectFile;
}

export async function sha256(text: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// ---------------------------------------------------------------- scope (same rules as fnt-core)

function parseCidr(s: string): { v: 6 | 4; bits: bigint; prefix: number } | null {
  const [a, p] = s.split("/");
  const ip = parseIp(a);
  if (!ip) return null;
  const max = ip.v === 4 ? 32 : 128;
  const prefix = p === undefined ? max : Number(p);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > max) return null;
  return { ...ip, prefix };
}

export function parseIp(s: string): { v: 4 | 6; bits: bigint } | null {
  s = s.trim().replace(/^\[|\]$/g, "");
  const m4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(s);
  if (m4) {
    const o = m4.slice(1).map(Number);
    if (o.some((x) => x > 255)) return null;
    return { v: 4, bits: o.reduce((acc, x) => (acc << 8n) | BigInt(x), 0n) };
  }
  if (!s.includes(":") || !/^[0-9a-fA-F:.]+$/.test(s)) return null;
  const halves = s.split("::");
  if (halves.length > 2) return null;
  const part = (h: string) => (h ? h.split(":") : []);
  const head = part(halves[0]);
  const tail = halves.length === 2 ? part(halves[1]) : [];
  const fill = 8 - head.length - tail.length;
  if (fill < 0 || (halves.length === 1 && fill !== 0)) return null;
  const groups = [...head, ...Array(halves.length === 2 ? fill : 0).fill("0"), ...tail];
  if (groups.length !== 8 || groups.some((g) => !/^[0-9a-fA-F]{1,4}$/.test(g))) return null;
  return { v: 6, bits: groups.reduce((acc, g) => (acc << 16n) | BigInt(parseInt(g, 16)), 0n) };
}

export function hostOf(target: string): string {
  let t = target.trim();
  t = t.includes("://") ? t.split("://")[1] : t;
  t = t.split(/[/?#]/)[0];
  t = t.includes("@") ? t.slice(t.lastIndexOf("@") + 1) : t;
  if (t.startsWith("[")) return t.slice(1).split("]")[0];
  if ((t.match(/:/g) ?? []).length === 1) return t.split(":")[0];
  return t;
}

function ruleMatches(rule: string, target: string): boolean {
  rule = rule.trim().toLowerCase();
  target = target.trim().replace(/\.$/, "").toLowerCase();
  if (!rule) return false;
  const ip = parseIp(target);
  if (ip) {
    const net = parseCidr(rule);
    if (!net || net.v !== ip.v) return false;
    const max = ip.v === 4 ? 32 : 128;
    const shift = BigInt(max - net.prefix);
    return net.prefix === 0 || ip.bits >> shift === net.bits >> shift;
  }
  if (rule.startsWith("*.")) {
    const base = rule.slice(2);
    return target === base || target.endsWith("." + base);
  }
  return rule.replace(/\.$/, "") === target;
}

export function inScope(scope: Scope | undefined, target: string): boolean {
  if (!scope) return false;
  const h = hostOf(target);
  return !scope.exclude.some((r) => ruleMatches(r, h)) && scope.include.some((r) => ruleMatches(r, h));
}

/** Splits a text box of rules (commas or new lines) into a clean list. */
export function rules(text: string): string[] {
  return text.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
}
