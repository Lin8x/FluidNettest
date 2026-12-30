// Schedules: one rule keeps everything up to date, and any tool can have its own times or be left
// out. This decides what is due; src/ui/jobs.svelte.ts and the Agent run it.

import { lastSlot, nextRun as nextSlot } from "../backup/schedule";
import type { Schedule } from "../backup/types";
import type { ProjectFile } from "./project";

export interface JobRec {
  /** A job below, or "*" for the rule everything shares. */
  id: string;
  /** "*" only. */
  on?: boolean;
  use?: "all" | "own" | "off";
  mode?: "always" | "hourly" | "daily" | "weekly" | "monthly";
  at?: string;
  days?: number[];
  /** Unusual traffic: how long to capture. */
  mins?: number;
  where?: "agent" | "here";
  tell?: "all" | "high" | "none";
  /** The device that "this device" means. */
  device?: string;
  /** When it was switched on: nothing from before counts as missed. */
  since?: number;
  last?: number;
}
export interface Job {
  id: string;
  label: string;
  icon: string;
  text: string;
  /** Its id in nav.ts, for the tool's own page. */
  tool?: string;
}
export const JOB_GROUPS: [string, Job[]][] = [
  ["Network", [
    { id: "devices", label: "Find devices", icon: "network", text: "New, changed and missing devices" },
    { id: "scan", label: "Port scan", icon: "radar", text: "What each device leaves open" },
    { id: "wifi", label: "Wi‑Fi survey", icon: "wifi", text: "Networks, access points and channels" },
    { id: "trace", label: "Traceroute", icon: "route", text: "The path out to the internet", tool: "trace" },
    { id: "ping", label: "Ping", icon: "bolt", text: "Which devices and sites are up, and how fast", tool: "ping" },
    { id: "chan", label: "Channel advisor", icon: "chart", text: "Crowded Wi‑Fi channels and what to change", tool: "chan" },
    { id: "bt", label: "Bluetooth scanner", icon: "bluetooth", text: "Nearby devices and unknown trackers", tool: "bt" },
    { id: "speed", label: "Speed test", icon: "speed", text: "Speed between this device and your Agent", tool: "speed" },
    { id: "traffic", label: "Unusual traffic", icon: "packet", text: "Captures and checks traffic", tool: "capture" },
  ]],
  ["Problems", [
    { id: "recheck", label: "Check findings again", icon: "warning", text: "Tests open findings, and asks you to confirm the ones that look fixed" },
    { id: "cve", label: "Vulnerability check", icon: "bug", text: "Compares versions with newly known weaknesses", tool: "cve" },
    { id: "web", label: "Websites and certificates", icon: "lock", text: "Security settings and expiry dates", tool: "web" },
    { id: "domain", label: "Domain and email", icon: "envelope", text: "DNS records and email protection", tool: "domain" },
    { id: "leak", label: "VPN and DNS leak test", icon: "shield", text: "Whether traffic gets around the VPN", tool: "leak" },
    { id: "signin", label: "Default passwords and server audit", icon: "terminal", text: "Signs in to devices", tool: "defcreds" },
  ]],
  ["Public information", [
    { id: "social", label: "Social and online accounts", icon: "account", text: "New pages, profiles and look-alikes" },
    { id: "people", label: "Staff and roles", icon: "person", text: "Team pages, work email and documents" },
    { id: "footprint", label: "Domain footprint", icon: "globe", text: "New names, certificates and registrations", tool: "recon" },
    { id: "exposure", label: "Known breaches", icon: "shield", text: "Work addresses in new breaches", tool: "breach" },
  ]],
  ["Report", [{ id: "report", label: "Make a new report", icon: "doc", text: "Saves a fresh report in this project" }]],
];
export const JOBS: Job[] = JOB_GROUPS.flatMap(([, j]) => j);
export const jobOf = (id: string) => JOBS.find((j) => j.id === id);
/** The job that runs a tool, by the tool's id in nav.ts. */
const BY_TOOL: Record<string, string> = { tls: "web", web: "web", dns: "domain", domain: "domain", rdap: "footprint", recon: "footprint", breach: "exposure", capture: "traffic", audit: "signin", defcreds: "signin", scan: "scan", devices: "devices", wifi: "wifi", trace: "trace", ping: "ping", chan: "chan", bt: "bt", speed: "speed", cve: "cve", leak: "leak", findings: "recheck" };
export const jobForTool = (tool: string) => BY_TOOL[tool];

/** These never start just because everything else does. */
export const SOLO: Record<string, string> = { signin: "Not included in Everything, because it signs in to devices", report: "Not included in Everything" };
/** These look at what is around this device, or at its own connection, so they always run on it. */
export const NEAR = ["wifi", "chan", "bt", "speed", "leak"];
/** Work that needs the project itself, which the Agent can't read. */
export const HERE_ONLY = [...NEAR, "recheck", "social", "people", "footprint", "exposure", "report", "signin"];
/** What signs you in to other machines or reads the network: never on a network that isn't the project's. */
export const LOCAL = ["devices", "scan", "wifi", "chan", "trace", "ping", "traffic", "signin", "recheck"];

export interface Rule {
  mode: NonNullable<JobRec["mode"]>;
  at: string;
  days: number[];
  mins: number;
  where: "agent" | "here";
  tell: "all" | "high" | "none";
  device?: string;
  since?: number;
}
const BASE: Rule = { mode: "daily", at: "02:00", days: [1, 2, 3, 4, 5], mins: 10, where: "here", tell: "all" };
const OWN: Record<string, Partial<Rule>> = { traffic: { mode: "hourly", at: "09:00" }, report: { mode: "monthly", at: "08:00" } };

type Jobs = Pick<ProjectFile, "jobs">;
export const jobRec = (p: Jobs, id: string): JobRec => p.jobs?.find((j) => j.id === id) ?? { id };
export const allOn = (p: Jobs) => !!jobRec(p, "*").on;
/** How a job runs: off, with everything, or at its own times. */
export function useOf(p: Jobs, id: string): "off" | "all" | "own" {
  if (id === "*") return allOn(p) ? "own" : "off";
  const u = jobRec(p, id).use;
  if (u === "own" || u === "off") return u;
  return allOn(p) && (u === "all" || !SOLO[id]) ? "all" : "off";
}
const clean = (j: JobRec): Partial<Rule> => Object.fromEntries((["mode", "at", "days", "mins", "where", "tell", "device", "since"] as const).filter((k) => j[k] !== undefined).map((k) => [k, j[k]]));
export function ruleOf(p: Jobs, id: string): Rule {
  const all = useOf(p, id) === "all";
  const c: Rule = all ? { ...BASE, ...clean(jobRec(p, "*")) } : { ...BASE, ...OWN[id], ...clean(jobRec(p, id)) };
  if (all && id === "traffic") c.mins = jobRec(p, id).mins ?? BASE.mins;
  if (HERE_ONLY.includes(id)) c.where = "here";
  if (c.mode === "always" && id !== "traffic") c.mode = "hourly";
  if (c.mode === "hourly") c.mins = Math.min(c.mins, 30);
  return c;
}

export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export function ruleText(c: Rule, id: string): string {
  const f = id === "traffic" ? `, for ${c.mins === 60 ? "1 hour" : `${c.mins} minutes`}` : "";
  if (c.mode === "always") return "All the time";
  if (c.mode === "hourly") return `Every hour${f}`;
  if (c.mode === "monthly") return `On the 1st of every month at ${c.at}${f}`;
  const days = [...c.days].sort();
  return `${c.mode === "daily" ? "Every day" : days.join() === "1,2,3,4,5" ? "Monday to Friday" : days.map((d) => DAY_NAMES[d].slice(0, 3)).join(", ")} at ${c.at}${f}`;
}
const asSchedule = (c: Rule): Schedule => (c.mode === "hourly" ? { mode: "cron", cron: "0 * * * *" } : c.mode === "monthly" ? { mode: "monthly", at: c.at, day: 1 } : c.mode === "weekly" ? { mode: "weekly", at: c.at, days: c.days } : { mode: "daily", at: c.at });
/** When a job runs next: a time, now for one that never stops, or null when it's off. */
export function nextRun(p: Jobs, id: string, now = Date.now()): number | null {
  if (useOf(p, id) === "off") return null;
  const c = ruleOf(p, id);
  if (c.mode === "always") return now;
  // Only one missed run is made up for, and nothing from before it was switched on.
  const last = Math.max(jobRec(p, id).last ?? 0, c.since ?? now);
  return nextSlot(asSchedule(c), last, now);
}
export function nextText(p: Jobs, id: string, now = Date.now()): string {
  const t = nextRun(p, id, now);
  if (t === null) return "";
  if (ruleOf(p, id).mode === "always") return "Running now";
  if (t <= now) return "Next: as soon as it can";
  const d = new Date(t), at = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const start = (x: number) => new Date(x).setHours(0, 0, 0, 0), days = Math.round((start(t) - start(now)) / 86_400_000);
  return `Next: ${days === 0 ? "today" : days === 1 ? "tomorrow" : days < 7 ? DAY_NAMES[d.getDay()] : d.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}, ${at}`;
}
export const jobText = (p: Jobs, id: string, now = Date.now()) => (useOf(p, id) === "off" ? "" : `${ruleText(ruleOf(p, id), id)}. ${nextText(p, id, now)}.`);
export const runningJobs = (p: Jobs) => JOBS.filter((j) => useOf(p, j.id) !== "off");

/** The jobs this device should start now. */
export function dueJobs(p: Jobs, device: string, now = Date.now()): string[] {
  return runningJobs(p)
    .filter(({ id }) => {
      const c = ruleOf(p, id);
      return c.where === "here" && (!c.device || c.device === device) && c.mode !== "always" && (nextRun(p, id, now) ?? Infinity) <= now;
    })
    .map((j) => j.id);
}

/** Why nothing may run now, or "". The client's permission ends on a date. */
export function heldBack(p: ProjectFile, now = Date.now()): string {
  const end = p.intelRoe?.to;
  if (p.archived) return "This project is archived.";
  if (end && now > Date.parse(`${end.slice(0, 10)}T23:59:59`)) return `The client's permission ended on ${new Date(`${end.slice(0, 10)}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.`;
  return "";
}

/** Changes a rule. Switching something on starts counting from now. */
export function setRule(p: ProjectFile, id: string, c: Partial<JobRec>, device: string, now = Date.now()) {
  const was = useOf(p, id), old = jobRec(p, id);
  const next: JobRec = { ...old, ...c, id };
  if (c.where === "here" || (!next.device && next.where !== "agent")) next.device = device;
  const list = (p.jobs ?? []).filter((j) => j.id !== id);
  p.jobs = [...list, next];
  if ((was === "off" && useOf(p, id) !== "off") || c.at || c.mode || c.days || c.use === "own") p.jobs = [...list, { ...next, since: now }];
}
export { lastSlot };
