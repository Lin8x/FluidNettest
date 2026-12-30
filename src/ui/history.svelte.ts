// History in the interface: what a run is called, opening one in the screen of its tool, and
// telling you when one ends while you're somewhere else. The runs themselves: runs.svelte.ts.

import { onDestroy } from "svelte";
import type { TileColor } from "./icons";
import { TOOL_COLOR } from "./icons";
import { intel, type Run as IntelRun } from "./intel.svelte";
import { session } from "./kept.svelte";
import { lockUi } from "./lock.svelte";
import { SECTION_OF, toolById, type Section, type View } from "./nav";
import { find, isUnattended, listRuns, loadResult, onRunEnd, shown, type Log, type RunRecord } from "./runs.svelte";
import { app } from "./state.svelte";

const OTHER: Record<string, { title: string; icon: string; color: TileColor; view: View }> = {
  scan: { title: "Port scan", icon: "radar", color: TOOL_COLOR.Reachability, view: "scan" },
  devices: { title: "Find devices", icon: "network", color: "blue", view: "devices" },
  audit: { title: "Server audit", icon: "server", color: "indigo", view: "audit" },
  intel: { title: "Intel", icon: "graph", color: "purple", view: "intel" },
  wifi: { title: "Wi‑Fi survey", icon: "wifi", color: "blue", view: "wifi" },
  ssh: { title: "SSH command", icon: "terminal", color: "gray", view: "hosts" },
  capture: { title: "Packet capture", icon: "packet", color: TOOL_COLOR.Traffic, view: "capture" },
};
/** Runs that are listed without their results, and why. */
const NOT_KEPT: Record<string, string> = {
  capture: "Captured packets aren't kept in History. Export a capture to keep it.",
  ssh: "Commands and their output aren't kept in History, because they can hold passwords.",
  wifi: "What this check found is in Intel, with the router. A full survey is made here.",
  breach: "Passwords you check are never saved.",
};
export function runInfo(tool: string): { title: string; icon: string; color: TileColor; view: View } {
  const t = toolById(tool);
  return OTHER[tool] ?? { title: t?.title ?? tool, icon: t?.icon ?? "grid", color: (t && TOOL_COLOR[t.group]) || "gray", view: "tools" };
}
export const kindOf = (r: RunRecord): Kind => (r.tool === "scan" ? "scan" : r.tool === "devices" ? "devices" : "tools");
export const running = (project: string) => listRuns(project).filter((r) => r.status === "running");
export const busyIn = (project: string, section: Section) => running(project).some((r) => SECTION_OF[runInfo(r.tool).view] === section);

export function dayOf(time: number): string {
  const d = new Date(time);
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(time).setHours(0, 0, 0, 0)) / 86_400_000);
  return days === 0 ? "Today" : days === 1 ? "Yesterday" : d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
}
export const clock = (time: number) => new Date(time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** Names of headers and address parts that usually hold a password or key. */
export const SECRET = /auth|cookie|token|key|secret|passw|pwd|session|credential|signature/i;
/** An address without the sign-in details some carry (user:password@, ?token=…). */
export function safeUrl(url: string): string {
  return url.trim().replace(/^([a-z]+:\/\/)[^/@?#]*@/i, "$1").replace(/([?&])([^=&#]+)=[^&#]*/g, (all, sep, name) => (SECRET.test(name) ? `${sep}${name}=` : all));
}

export type Kind = "all" | "scan" | "devices" | "tools";
export const historyFilter = (project: string) => session(project, "history", () => ({ q: "", kind: "all" as Kind }));
/** Opens History, filtered to the kind of run a screen makes. */
export function openHistory(tool: string) {
  const kind: Kind = tool === "scan" || tool === "devices" ? tool : tool === "all" ? "all" : "tools";
  Object.assign(historyFilter(app.projectId), { kind, q: toolById(tool)?.title ?? (kind === "tools" ? (OTHER[tool]?.title ?? "") : "") });
  app.go("history");
}

// ------------------------------------------------------------------ a tool's screen

interface Options<K> {
  /** What you fill in: saved with each run and put back when it's opened. */
  inputs: (keyof K & string)[];
  /** The fields that hold results, and what they are without any. */
  empty: Partial<K>;
  /** Turns a saved result back into those fields. */
  show: (result: never, run: RunRecord) => Partial<K>;
  /** Runs it again with what's filled in. */
  go: (run: RunRecord) => unknown;
  busy?: () => boolean;
}
interface Screen {
  tool: string;
  project: string;
  open: (run: RunRecord) => Promise<void>;
  close: () => void;
  again: ((run: RunRecord) => unknown) | null;
  inputs: number;
}
let screen: Screen | null = null;
let wanted: RunRecord | null = null;

/** Connects a tool's screen to its history. Returns what to pass to app.run and app.record. */
export function remember<K extends object>(tool: string, kept: K, o: Options<K>): { log: (target?: string, leave?: Record<string, unknown>) => Log } {
  const project = app.projectId;
  const fields = [...o.inputs, ...(Object.keys(o.empty) as (keyof K & string)[])];
  const busy = o.busy ?? (() => !!(kept as { busy?: boolean }).busy);
  const me: Screen = {
    tool,
    project,
    inputs: o.inputs.length,
    again: o.go,
    async open(run) {
      const s = shown(project, tool);
      const inTheWay = () => busy() && (app.toast(`${runInfo(tool).title} is running. Wait for it to end to open an earlier run.`, "error"), true);
      if (inTheWay()) return;
      let result: unknown = null;
      try {
        result = run.status === "ok" ? await loadResult(run.id) : null;
      } catch (e) {
        app.toast(`Those results couldn't be read: ${e instanceof Error ? e.message : e}`, "error");
        return;
      }
      if (inTheWay()) return;
      s.before ??= Object.fromEntries(fields.map((f) => [f, kept[f]]));
      for (const f of o.inputs) if (f in run.args) kept[f] = run.args[f] as K[typeof f];
      Object.assign(kept, o.empty, result === null ? {} : o.show(result as never, run));
      s.past = run.id;
    },
    close() {
      const s = shown(project, tool);
      Object.assign(kept, s.before ?? {});
      s.past = s.before = null;
    },
  };
  screen = me;
  onDestroy(() => {
    if (screen === me) screen = null;
  });
  if (wanted?.tool === tool && wanted.project === project) void me.open(wanted);
  wanted = null;
  return {
    log: (target = "", leave = {}) => ({ tool, target, args: { ...Object.fromEntries(o.inputs.map((f) => [f, kept[f]])), ...leave } }),
  };
}

export const closePast = () => screen?.close();
export function runAgain(run: RunRecord) {
  void screen?.again?.(run);
}
/** Runs from before History existed don't say what was filled in, so they can't be repeated. */
export const canRepeat = (run: RunRecord) => !run.args.unsaved && (!screen?.inputs || Object.keys(run.args).length > 0);

const goTo = (run: RunRecord) => app.go(runInfo(run.tool).view, { tool: toolById(run.tool) ? run.tool : undefined });

/** Opens a run with its results, in the screen of its tool. */
export async function openRun(run: RunRecord) {
  if (run.project !== app.projectId) await app.openProject(run.project);
  if (run.project !== app.projectId) return; // you chose to stay
  const s = shown(run.project, run.tool);
  if (run.status === "running" || (s.current === run.id && !s.past)) return goTo(run);
  if (NOT_KEPT[run.tool]) {
    app.toast(NOT_KEPT[run.tool]);
    return goTo(run);
  }
  if (run.tool === "intel") {
    const r = (await loadResult(run.id).catch(() => null)) as Pick<IntelRun, "title" | "steps"> | null;
    goTo(run);
    return intel.showPast(run, r);
  }
  if (screen?.tool === run.tool && screen.project === run.project) return screen.open(run);
  wanted = run;
  goTo(run);
}

// ------------------------------------------------------------------ when a run ends

function onScreen(run: RunRecord) {
  if (run.project !== app.projectId) return false;
  if (run.tool === "devices") return app.view === "overview" || app.view === "devices";
  const { view } = runInfo(run.tool);
  return app.view === view && (view !== "tools" || app.tool === run.tool);
}

onRunEnd((run) => {
  if (lockUi.locked || isUnattended(run.project, run.tool)) return; // the lock screen gives nothing away
  const here = onScreen(run);
  if (here && run.status === "fail") return app.toast(run.summary, "error");
  if (here) return;
  const what = `${runInfo(run.tool).title}${run.target ? ` of ${run.target}` : ""}`;
  const id = run.id;
  const show = { label: "Show", run: () => void (find(id) && openRun(find(id)!)) };
  if (run.status === "fail") app.toast(`${what} failed. ${run.summary}`, "error", show);
  else app.toast(`${what} finished${run.summary ? `: ${run.summary}` : ""}`, "success", show);
});
