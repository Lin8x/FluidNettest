// The Projects screen's list: search, filter chips and sort, built for 40+ projects.

import { inScope, type ProjectFile, type ProjectKind } from "./project";

export type ProjectFilter = "all" | "pinned" | "client" | "home" | "servers" | "archived";
export type ProjectSort = "recent" | "name" | "findings";

export const FILTERS: [ProjectFilter, string][] = [
  ["all", "All"],
  ["pinned", "Pinned"],
  ["client", "Clients"],
  ["home", "Home"],
  ["servers", "Servers"],
  ["archived", "Archived"],
];

export const KIND_LABEL: Record<ProjectKind, string> = {
  home: "Home network",
  client: "Client engagement",
  servers: "Servers",
  blank: "Project",
};

export const KIND_ICON: Record<ProjectKind, string> = { home: "wifi", client: "doc", servers: "server", blank: "layers" };

export const openFindings = (p: ProjectFile) => p.findings.filter((f) => f.status === "open").length;

/**
 * Whether a project matches a search: its name, client, kind, scope rules or saved devices
 * contain the text, or the text is an IP or hostname inside its scope.
 */
export function matches(p: ProjectFile, q: string): boolean {
  const t = q.trim().toLowerCase();
  if (!t) return true;
  const hay = [p.name, p.client, p.description, KIND_LABEL[p.kind ?? "blank"], ...(p.scope?.include ?? []), ...(p.scope?.exclude ?? []), ...(p.devices ?? []).flatMap((d) => [d.ip, d.label, d.hostname])]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return hay.includes(t) || (/^[\d.:a-z-]+$/.test(t) && inScope(p.scope, t));
}

/** The list to show: filtered (or searched, which looks through everything but archived), then sorted. */
export function listProjects(all: ProjectFile[], q: string, filter: ProjectFilter, sort: ProjectSort): ProjectFile[] {
  const searching = q.trim().length > 0;
  const list = all.filter((p) => {
    if (searching) return matches(p, q) && (!p.archived || filter === "archived");
    if (filter === "archived") return !!p.archived;
    if (p.archived) return false;
    if (filter === "all") return true;
    if (filter === "pinned") return !!p.pinned;
    return (p.kind ?? "blank") === filter;
  });
  const by: Record<ProjectSort, (a: ProjectFile, b: ProjectFile) => number> = {
    recent: (a, b) => b.modified.localeCompare(a.modified),
    name: (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
    findings: (a, b) => openFindings(b) - openFindings(a) || b.modified.localeCompare(a.modified),
  };
  return list.sort(by[sort]);
}

/** The project this device's network belongs to: the first one whose scope has this IP. */
export function projectForNetwork(all: ProjectFile[], localIp: string | undefined): ProjectFile | undefined {
  if (!localIp) return undefined;
  return all.find((p) => !p.archived && inScope(p.scope, localIp));
}

/** "4 min ago", "yesterday", "3 weeks ago". */
export function ago(iso: string, now = Date.now()): string {
  const ms = now - new Date(iso).getTime();
  const min = Math.round(ms / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d === 1) return "yesterday";
  if (d < 14) return `${d} days ago`;
  if (d < 60) return `${Math.round(d / 7)} weeks ago`;
  return `${Math.round(d / 30)} months ago`;
}
