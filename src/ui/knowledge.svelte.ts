// Keeps what every tool finds: when a run ends, its answer becomes facts in the project, so
// Everything and the Map have it long after the run is gone from History.

import { addressesOf } from "../core/devices";
import { GATEWAY } from "../core/atlas";
import { readAround, readFacts, saveFacts, type ToolFacts } from "../core/facts";
import type { Packet } from "../core/pcap";
import type { ProjectFile } from "../core/project";
import { checkTraffic, saveSigns, type TrafficRec } from "../core/traffic";
import { openRun } from "./history.svelte";
import { find, listRuns, loadResult, onRunEnd, type RunRecord } from "./runs.svelte";
import { app, type NetworkInfo } from "./state.svelte";
import { logger } from "./log";
import { atlas } from "./atlas.svelte";
import type { View } from "./nav";

const home = (project: string) => app.projects.find((p) => app.idOf(p) === project);

async function learn(run: RunRecord) {
  if (run.status !== "ok") return;
  const { id, project, tool, ended, started } = run;
  try {
    if (tool === "devices") return void (await learnNetwork(project));
    const result = await loadResult(id);
    if (AROUND.includes(tool)) {
      if (!app.net) await app.refreshNetwork(false);
      // Old runs may be from another place, so only what was just done is about this network.
      if (!result || !app.net || Date.now() - (ended ?? started) > 600_000 || !home(project) || !onProjectNetwork(home(project)!)) return;
      const facts = readAround(tool, app.net.gateway, result);
      return app.edit(project, (p) => (p.toolFacts = saveFacts(p.toolFacts ?? [], tool, facts, ended ?? started, id)));
    }
    const found = readFacts(tool, $state.snapshot(run.args), result);
    if (found.length) app.edit(project, (p) => (p.toolFacts = saveFacts(p.toolFacts ?? [], tool, found, ended ?? started, id)));
  } catch (e) {
    logger.error("facts not saved", { tool, message: String(e) });
  }
}
/** Tools that look around this device. */
const AROUND = ["wifi", "chan", "bt", "speed", "leak"];
let pending: Promise<unknown> = Promise.resolve();
onRunEnd((run) => void (pending = pending.then(() => learn(run))));
/** Waits until everything that ended is saved in its project. */
export const settled = () => pending;

/** Projects from before this existed: reads the results still in History, once. */
const read = new Set<string>();
export async function learnOld(project: string) {
  if (read.has(project) || home(project)?.toolFacts) return;
  read.add(project);
  for (const run of [...listRuns(project)].reverse()) await learn(run);
}

const same = (a = "", b = "") => a.toLowerCase() === b.toLowerCase();
const said = (f: ToolFacts, k: string) => f.list.find(([x]) => x === k)?.[1] ?? "";

/** After a scan of this device's own network: which router leads out of it, and through whom. */
async function learnNetwork(project: string) {
  if (!app.net) await app.refreshNetwork(false);
  const n = app.net, p = home(project);
  if (!n?.gateway || !p) return;
  const router = (p.devices ?? []).find((d) => addressesOf(d).includes(n.gateway));
  if (!router || (router.mac && n.gateway_mac && !same(router.mac, n.gateway_mac))) return;
  const pub = app.publicIp;
  app.edit(project, (x) => {
    const found = [{ target: n.gateway, list: ([["Role", GATEWAY], ["Range", n.cidr], ["Wi‑Fi name", n.ssid], ["Router's MAC", n.gateway_mac ?? ""]] as [string, string][]).filter(([, v]) => v) }];
    if (pub?.ip) found.push({ target: pub.ip, list: ([["Public address", "Yes"], ["Provider", pub.owner ?? ""]] as [string, string][]).filter(([, v]) => v) });
    x.toolFacts = saveFacts(x.toolFacts ?? [], "net", found);
  });
}

/**
 * Whether this device is on a network the project knows. Two networks often share addresses, so
 * the router's MAC decides when it's known, then the Wi‑Fi name.
 */
export function onProjectNetwork(p: ProjectFile, n: NetworkInfo | null = app.net): boolean {
  if (!n?.gateway) return false;
  return (p.toolFacts ?? []).some((f) => {
    if (f.tool !== "net" || f.target !== n.gateway || !said(f, "Role")) return false;
    const mac = said(f, "Router's MAC"), wifi = said(f, "Wi‑Fi name");
    if (mac && n.gateway_mac) return same(mac, n.gateway_mac);
    if (wifi || n.ssid) return !!wifi && wifi === n.ssid;
    return said(f, "Range") === n.cidr;
  });
}

/** Checks a capture and keeps what stands out. Returns only what wasn't seen before. */
export function learnTraffic(project: string, packets: Packet[], live: boolean, net = app.net): TrafficRec[] {
  const p = home(project), n = net;
  if (!p || !packets.length) return [];
  // A capture file can be from another network, so it is judged on its own.
  const here = live || onProjectNetwork(p);
  const signs = checkTraffic(packets, {
    gateway: here ? n?.gateway : undefined,
    dns: here ? n?.dns : undefined,
    own: live ? n?.interfaces.flatMap((i) => [...i.ipv4, ...i.ipv6, i.mac]) : undefined,
    known: (p.devices ?? []).flatMap((d) => [...addressesOf(d), d.mac ?? ""]).filter(Boolean),
  });
  let fresh: TrafficRec[] = [];
  app.edit(project, (x) => {
    const r = saveSigns(x.traffic ?? [], signs);
    x.traffic = r.list;
    fresh = r.fresh;
  });
  return fresh;
}

/** The screen of each source, for when its run isn't in History anymore. */
const SCREEN: Record<string, [View, string?]> = { devices: ["devices"], net: ["devices"], scan: ["scan"], wifi: ["wifi"], capture: ["capture"], audit: ["audit"], collect: ["intel"], docs: ["intel"], leaked: ["intel"] };
/** Opens the run something came from, or its tool when History no longer has it. */
export async function openHistoryRun(run: string | undefined, tool: string, target?: string) {
  const r = run ? find(run) : undefined;
  atlas.closePages();
  if (r) return openRun(r);
  const [view, id] = SCREEN[tool] ?? ["tools", tool];
  if (view === "intel") app.intelSub = "collect";
  app.go(view, { tool: id, target: view === "scan" || view === "tools" ? target : undefined });
  if (run) app.toast("That run isn't in this device's History anymore. What it found is kept here.");
}
