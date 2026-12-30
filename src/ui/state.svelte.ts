// App state: the workspace of engagements, the open engagement, navigation, toasts and dialogs.
//
// The workspace is saved encrypted: in the desktop and mobile app through the OS keychain
// (src-tauri: workspace_save), in the browser with the device key (src/backup/vault.ts).

import { appLock, lockUi } from "./lock.svelte";
import { newProject, sha256, uid, validateProject, inScope, type FindingRec, type ProjectFile, type ProjectKind, type Severity } from "../core/project";
import { mergeSeen, sortDevices, type Seen } from "../core/devices";
import { ACTIVE_TOOLS, runTool } from "../core/api";
import { isTauri } from "./platform";
import { seal, open as openSealed, available as vaultAvailable } from "../backup/vault";
import { backups } from "./storage";
import { logger } from "./log";
import { forgetSessions } from "./kept.svelte";
import { addOldRuns, dropRun, endRun, forgetRuns, holdRuns, keepRuns, listRuns, newRunsKey, openRuns, resetShown, startRun, type Log, type RunRecord } from "./runs.svelte";

import type { View } from "./nav";
export type { View } from "./nav";

/** This device's network (the engine's network_info tool). */
export interface NetworkInfo {
  primary: string;
  local_ip: string;
  cidr: string;
  gateway: string;
  /** Where the system shares it. */
  gateway_mac?: string;
  dns: string[];
  private_dns: string;
  ssid: string;
  kind: string;
  hostname: string;
  interfaces: { name: string; kind: string; ipv4: string[]; cidr: string[]; ipv6: string[]; mac: string }[];
}

export interface PublicIp {
  ip: string;
  country: string;
  colo: string;
  /** The network's owner from RDAP, when looked up. */
  owner?: string;
}

export interface Device {
  ip: string;
  hostname: string;
  mac: string;
  vendor: string;
  ports: number[];
  services: string[];
  ms: number | null;
  via: string[];
  kind: string;
}

export interface PortResult {
  host: string;
  ip: string;
  port: number;
  open: boolean;
  service: string;
  ms: number;
  /** Left out by the engine when the port said nothing. */
  banner?: string;
}

/** What Find devices last found. */
export interface Discovery {
  range: string;
  scanned: number;
  time: number;
  list: Device[];
}

export interface ScanRun {
  targets: string[];
  preset: string;
  ports: string;
  started: number;
  ms: number;
  rows: PortResult[];
}

export interface Toast {
  id: number;
  text: string;
  kind: "info" | "success" | "error";
  action?: { label: string; run: () => void };
}

export interface Check {
  id: string;
  title: string;
  severity: Severity;
  detail: string;
  fix?: string;
}

/** A line of the activity log from before History (0.8 and older): no project, no results. */
interface OldRun {
  id: string;
  tool: string;
  target: string;
  time: number;
  ok: boolean;
  summary: string;
}
const OLD_TOOLS: Record<string, string> = { ssh_exec: "ssh", ports: "scan", discover: "devices", http_review: "web", traceroute: "trace", default_creds: "defcreds", vuln_match: "cve", leak_test: "leak", audit_server: "audit", audit_docker: "audit", oui: "wol", Capture: "capture" };

interface Workspace {
  format: "fluidnettest-workspace";
  version: 1;
  current: string;
  projects: ProjectFile[];
  /** Only from older versions, until it has moved to History. */
  history: OldRun[];
  /** Opens this device's saved runs (runs.svelte.ts). */
  runsKey?: string;
}

const LS_KEY = "fluidnettest.workspace";

let toastId = 0;

interface Confirm {
  title: string;
  text: string;
  ok: string;
  cancel?: string;
  danger?: boolean;
  resolve: (v: boolean) => void;
}

interface Prompt {
  title: string;
  text: string;
  password?: boolean;
  resolve: (v: string | null) => void;
}

const withId = (p: ProjectFile): ProjectFile => ({ ...p, view: { ...((p.view as object) ?? {}), id: uid() } });
/** A quick test: a scratch project that isn't saved until you keep it. */
export const isTemp = (p: ProjectFile | undefined) => !!(p?.view as { temp?: boolean } | undefined)?.temp;

class AppState {
  view = $state<View>("projects");
  /** The device open on the Device screen. */
  deviceId = $state<string | null>(null);
  /** The open settings category, or null for the list. */
  settingsCat = $state<string | null>(null);
  /** The screen Settings was opened from (it shows "This project" only from inside one). */
  settingsFrom = $state<View>("projects");
  /** The open tool on the Tools screen, or null for the list. */
  tool = $state<string | null>(null);
  /** How many full pages are open over the screen (atlas.svelte.ts has them). Part of the address, so the back button closes them. */
  depth = $state(0);
  /** The open part of Intel. */
  intelSub = $state<"all" | "map" | "collect" | "timeline" | "analysis">("all");
  /** Kept for this session so switching screens doesn't lose results. */
  net = $state<NetworkInfo | null>(null);
  publicIp = $state<PublicIp | null>(null);
  devicesBy = $state<Record<string, Discovery>>({});
  private scansBy = $state<Record<string, ScanRun[]>>({});
  projects = $state<ProjectFile[]>([]);
  currentId = $state("");
  private oldRuns: OldRun[] = [];
  private runsKey = "";
  /** Why the last run without a history entry of its own failed. */
  lastError = "";
  toasts = $state<Toast[]>([]);
  palette = $state(false);
  sheet = $state<string | null>(null);
  confirmBox = $state<Confirm | null>(null);
  promptBox = $state<Prompt | null>(null);
  loaded = $state(false);
  dirty = false;
  /** A one-off prefilled target when jumping between tools (Devices -> Port scan). */
  handoff = $state<{ tool: string; target: string } | null>(null);
  private ids = new Map<ProjectFile, string>();
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  get project(): ProjectFile {
    return this.projects.find((p) => this.idOf(p) === this.currentId) ?? this.projects[0] ?? this.placeholder;
  }
  /** Shown only while no project exists (the Projects screen offers to make one). */
  private placeholder = withId(newProject("No project"));
  /** The open project is a quick test that isn't saved. */
  get temp() {
    return isTemp(this.project);
  }
  /** Engagement IDs live beside the file (in `view`), so files stay portable. Pure: safe in templates. */
  idOf(p: ProjectFile): string {
    const v = (p.view ?? {}) as { id?: string };
    if (v.id) return v.id;
    let id = this.ids.get(p);
    if (!id) {
      id = uid();
      this.ids.set(p, id);
    }
    return id;
  }
  /** Writes IDs into the engagements that don't have one yet (outside rendering). */
  private ensureIds(list: ProjectFile[]) {
    return list.map((p) => ((p.view as { id?: string } | undefined)?.id ? p : { ...p, view: { ...((p.view as object) ?? {}), id: uid() } }));
  }
  get projectId() {
    return this.idOf(this.project);
  }
  get name() {
    return this.project.name;
  }
  /** The open project's last Find devices, and its port scans, newest first. */
  get devices(): Discovery | null {
    return this.devicesBy[this.projectId] ?? null;
  }
  get scans(): ScanRun[] {
    return this.scansBy[this.projectId] ?? [];
  }
  /** Results go to the project the run was started in, which may not be the open one anymore. */
  setDevices(project: string, d: Discovery) {
    this.devicesBy[project] = d;
  }
  addScan(project: string, run: ScanRun) {
    this.scansBy[project] = [run, ...(this.scansBy[project] ?? [])].slice(0, 20);
  }
  private forgetRuns(project: string) {
    forgetRuns(project);
    delete this.devicesBy[project];
    delete this.scansBy[project];
    forgetSessions(project);
  }

  /** Opens a screen; `tool` opens a tool, `target` prefills it. */
  go(view: View, opts: { tool?: string; target?: string; device?: string; settings?: string } = {}) {
    if (opts.target) this.handoff = { tool: opts.tool ?? view, target: opts.target };
    if (view === "tools") this.tool = opts.tool ?? null;
    if (view === "device" && opts.device) this.deviceId = opts.device;
    if (view === "settings") {
      if (this.view !== "settings") this.settingsFrom = this.view;
      this.settingsCat = opts.settings ?? null;
    }
    this.depth = 0;
    this.view = view;
  }

  // ------------------------------------------------------------ projects

  /** Opens a project on its Overview. Leaving a quick test asks first. */
  async openProject(id: string, view: View = "overview") {
    if (id !== this.currentId && !(await this.leaveTemp())) return;
    this.currentId = id;
    this.depth = 0;
    this.view = view;
    this.touch();
  }

  /** Back to the Projects screen. Leaving a quick test asks whether to keep it. */
  async toProjects() {
    if (!(await this.leaveTemp())) return;
    this.depth = 0;
    this.view = "projects";
  }

  /** Starts a quick test: an empty scratch project that isn't saved. */
  async quickTest() {
    if (!(await this.leaveTemp())) return;
    const p = newProject("Quick test", "blank");
    p.view = { id: uid(), temp: true };
    holdRuns(this.idOf(p));
    this.projects.push(p);
    this.currentId = this.idOf(p);
    this.view = "overview";
  }

  /**
   * When a quick test is open and has something in it, asks whether to keep it as a project or
   * discard it. Returns false to stay.
   */
  async leaveTemp(): Promise<boolean> {
    const p = this.projects.find((x) => this.idOf(x) === this.currentId);
    if (!p || !isTemp(p)) return true;
    const empty = !p.devices?.length && !p.findings.length && !p.hosts.length && !p.notes.length && !p.scope?.include.length && !listRuns(this.idOf(p)).length;
    if (!empty) {
      const keep = await this.confirm("Keep this quick test?", "It isn't saved yet. Keep it as a project to come back to it, or discard what you found.", "Keep as project", "Discard");
      if (keep) {
        const name = await this.ask("Name the project", "For example a client, a site or a network.");
        if (name === null) return false;
        p.name = name.trim() || "Quick test";
        p.view = { id: this.idOf(p) };
        keepRuns(this.idOf(p));
        this.touch();
        this.toast(`Saved ${p.name}`, "success");
        return true;
      }
    }
    this.forgetRuns(this.idOf(p));
    this.projects = this.projects.filter((x) => x !== p);
    this.currentId = this.projects[0] ? this.idOf(this.projects[0]) : "";
    return true;
  }

  /** Keeps the open quick test as a project. */
  async keepTemp() {
    const p = this.project;
    if (!isTemp(p)) return;
    const name = await this.ask("Name the project", "For example a client, a site or a network.");
    if (name === null) return;
    p.name = name.trim() || "Quick test";
    p.view = { id: this.idOf(p) };
    keepRuns(this.idOf(p));
    this.touch();
    this.toast(`Saved ${p.name}`, "success");
  }

  newProject(name: string, kind: ProjectKind = "blank") {
    const p = withId(newProject(name, kind));
    if (kind === "home" && this.net?.cidr) p.scope = { include: [this.net.cidr], exclude: [] };
    this.projects.push(p);
    this.currentId = this.idOf(p);
    this.view = kind === "client" ? "engagement" : "overview";
    this.touch();
  }

  /** Changes a project that may not be the open one, then saves. */
  edit(id: string, change: (p: ProjectFile) => void) {
    const p = this.projects.find((x) => this.idOf(x) === id);
    if (!p) return;
    change(p);
    p.modified = new Date().toISOString();
    this.dirty = true;
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => void this.save(), 600);
  }

  duplicate(id: string) {
    const p = this.projects.find((x) => this.idOf(x) === id);
    if (!p) return;
    const copy = validateProject(JSON.parse(JSON.stringify($state.snapshot(p))));
    copy.name = `${p.name} (copy)`;
    copy.pinned = false;
    copy.archived = false;
    copy.view = { id: uid() };
    copy.created = copy.modified = new Date().toISOString();
    this.projects.push(copy);
    this.touch();
    this.toast(`Made ${copy.name}`, "success");
  }

  /** Merges devices found by a scan into the project it was started in. */
  addSeen(project: string, seen: Seen[], at = Date.now()) {
    const p = this.projects.find((x) => this.idOf(x) === project);
    if (!p) return null; // deleted while the scan ran
    const r = mergeSeen(p.devices ?? [], seen, at);
    this.edit(project, (x) => (x.devices = sortDevices(r.devices)));
    if (r.moved.length) this.toast(`${r.moved.length} device${r.moved.length > 1 ? "s" : ""} got a new IP. Your names and notes moved with ${r.moved.length > 1 ? "them" : "it"}.`);
    return r;
  }

  /** A target handed over by another screen for `tool`, once. */
  take(tool: string): string {
    const h = this.handoff;
    if (h?.tool !== tool) return "";
    this.handoff = null;
    resetShown(this.projectId, OLD_TOOLS[tool] ?? tool);
    return h.target;
  }

  /** Shows a message. Returns its id. */
  toast(text: string, kind: Toast["kind"] = "info", action?: Toast["action"]): number {
    const id = ++toastId;
    this.toasts = [...this.toasts, { id, text, kind, action }];
    setTimeout(() => (this.toasts = this.toasts.filter((t) => t.id !== id)), kind === "error" || action ? 7000 : 3500);
    return id;
  }

  confirm(title: string, text: string, ok = "Continue", cancel?: string, danger = false): Promise<boolean> {
    return new Promise((resolve) => {
      const box = { title, text, ok, cancel, danger, resolve };
      // Something running in the background can ask while another question is open.
      if (this.confirmBox) this.nextConfirms.push(box);
      else this.confirmBox = box;
    });
  }
  private nextConfirms: Confirm[] = [];
  answer(v: boolean) {
    this.confirmBox?.resolve(v);
    this.confirmBox = this.nextConfirms.shift() ?? null;
  }

  askPassword(title: string, text: string): Promise<string | null> {
    return new Promise((resolve) => (this.promptBox = { title, text, password: true, resolve }));
  }

  ask(title: string, text: string): Promise<string | null> {
    return new Promise((resolve) => (this.promptBox = { title, text, resolve }));
  }

  // ------------------------------------------------------------ persistence

  async load() {
    if (lockUi.locked) return; // the lock screen calls load() again once unlocked
    let known: string[] | null = null;
    let failed = false;
    try {
      let text: string | null = null;
      if (isTauri) {
        const { invoke } = await import("@tauri-apps/api/core");
        text = await invoke<string | null>("workspace_load");
      } else {
        const stored = localStorage.getItem(LS_KEY);
        text = stored && vaultAvailable() ? await openSealed(stored) : stored;
      }
      if (text) text = appLock.open(text);
      if (text) {
        const w = JSON.parse(text) as Workspace;
        const projects = this.ensureIds((w.projects ?? []).map(validateProject));
        this.projects = projects;
        this.oldRuns = w.history ?? [];
        this.runsKey = w.runsKey ?? "";
        known = projects.map((p) => this.idOf(p));
        this.currentId = w.current;
      }
    } catch (e) {
      failed = true;
      logger.error("workspace load failed", { message: String(e) });
      this.toast(`Your workspace couldn't be opened: ${e instanceof Error ? e.message : e}`, "error");
    }
    if (!this.projects.some((p) => this.idOf(p) === this.currentId)) this.currentId = this.projects[0] ? this.idOf(this.projects[0]) : "";
    this.loaded = true;
    // Without its workspace the saved history can't be opened, and saving now would replace both.
    if (failed) return;
    if (!this.runsKey) {
      this.runsKey = newRunsKey();
      void this.save();
    }
    void openRuns(this.runsKey, known).then(() => this.moveOldRuns());
  }

  /** Moves the old activity log to History: to the only project, or the one with it in scope. */
  private async moveOldRuns() {
    if (!this.oldRuns.length) return;
    const saved = this.projects.filter((p) => !isTemp(p));
    const homeOf = (r: OldRun) => (saved.length === 1 ? saved[0] : saved.find((p) => p.scope?.include.length && r.target && inScope(p.scope, r.target.split(/[,…]/)[0].trim())));
    const list = this.oldRuns.flatMap((r): RunRecord[] => {
      const p = homeOf(r);
      const tool = OLD_TOOLS[r.tool] ?? (r.tool.startsWith("intel_") ? "intel" : r.tool);
      return p && tool !== "local_networks" ? [{ id: r.id, project: this.idOf(p), tool, target: r.target, args: {}, started: r.time, ended: r.time, status: r.ok ? "ok" : "fail", summary: r.summary }] : [];
    });
    try {
      await addOldRuns(list);
      this.oldRuns = [];
      await this.save();
    } catch (e) {
      logger.error("old activity not moved", { message: String(e) }); // tried again next time
    }
  }

  /** Saves soon (edits come in bursts). */
  touch() {
    this.dirty = true;
    if (this.projects.length) this.project.modified = new Date().toISOString();
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => void this.save(), 600);
  }

  async save() {
    if (!this.loaded || lockUi.locked) return; // stays dirty and saves after unlocking
    const w: Workspace = { format: "fluidnettest-workspace", version: 1, current: this.currentId, projects: ($state.snapshot(this.projects) as ProjectFile[]).filter((p) => !isTemp(p)), history: this.oldRuns, runsKey: this.runsKey };
    let text = JSON.stringify(w);
    try {
      text = appLock.seal(text);
      if (isTauri) {
        const { invoke } = await import("@tauri-apps/api/core");
        await invoke("workspace_save", { data: text });
      } else {
        localStorage.setItem(LS_KEY, vaultAvailable() ? await seal(text) : text);
      }
      this.dirty = false;
    } catch (e) {
      this.toast(`Saving failed: ${e instanceof Error ? e.message : e}`, "error");
    }
  }

  snapshot(): ProjectFile {
    return $state.snapshot(this.project) as ProjectFile;
  }

  /** Replaces the open engagement (sync and restores). */
  restore(p: ProjectFile, keepId = false) {
    const id = this.projectId;
    const next = validateProject(p);
    if (keepId) next.view = { ...(next.view as object), id };
    else if (!(next.view as { id?: string } | undefined)?.id) next.view = { ...(next.view as object), id: uid() };
    const i = this.projects.findIndex((x) => this.idOf(x) === id);
    // Undo steps belong to this device, so what another device sent never has them.
    if (keepId && i >= 0 && this.projects[i].mapUndo) next.mapUndo = $state.snapshot(this.projects[i].mapUndo) as ProjectFile["mapUndo"];
    if (i >= 0) this.projects[i] = next;
    else this.projects.push(next);
    this.currentId = this.idOf(next);
    this.touch();
  }

  async backupNow(label?: string) {
    await backups.save(this.projectId, this.name, JSON.stringify(this.snapshot()), label);
  }

  newEngagement(name: string) {
    this.newProject(name, "client");
  }

  /** Reads this device's network; the public address too unless that's turned off. */
  async refreshNetwork(publicLookup: boolean) {
    const { runTool, where } = await import("../core/api");
    if (where("network_info") === "none" || where("network_info") === "browser") return;
    try {
      this.net = await runTool<NetworkInfo>("network_info", {});
    } catch (e) {
      logger.error("network_info failed", { message: String(e) });
    }
    if (!publicLookup) return;
    try {
      const p = await runTool<PublicIp>("public_ip", {});
      this.publicIp = p;
      const r = await runTool<{ name?: string; handle?: string; entities?: [string, string][] }>("rdap", { q: p.ip }).catch(() => null);
      if (r && this.publicIp?.ip === p.ip) this.publicIp = { ...p, owner: rdapOwner(r) };
    } catch (e) {
      this.publicIp = null;
      logger.info("public ip lookup failed", { message: String(e) });
    }
  }

  /** Opens an engagement synced from another device, or switches to it when it's already here. */
  openSynced(id: string, p: ProjectFile) {
    const have = this.projects.find((x) => this.idOf(x) === id);
    if (!have) {
      const next = validateProject(p);
      next.view = { ...((next.view as object) ?? {}), id };
      this.projects.push(next);
    }
    this.currentId = id;
    this.view = "overview";
    this.touch();
  }

  /** Opens an engagement file (.fnt) as a new engagement. */
  importText(text: string) {
    try {
      const p = validateProject(JSON.parse(text));
      p.view = { ...((p.view as object) ?? {}), id: uid() };
      this.projects.push(p);
      this.currentId = this.idOf(p);
      this.view = "overview";
      this.touch();
      this.toast(`Opened ${p.name}`, "success");
    } catch (e) {
      this.toast(`That file couldn't be opened: ${e instanceof Error ? e.message : e}`, "error");
    }
  }

  async deleteEngagement(id: string) {
    const p = this.projects.find((x) => this.idOf(x) === id);
    if (!p) return;
    if (!(await this.confirm(`Delete ${p.name}?`, `Its devices, logins, findings, notes and history are removed from this device. A backup of all but the history is kept in Settings > Backups.`, "Delete", undefined, true))) return;
    await backups.save(id, p.name, JSON.stringify($state.snapshot(p)), "Before deleting");
    this.forgetRuns(id);
    this.projects = this.projects.filter((x) => x !== p);
    if (this.currentId === id) {
      this.currentId = this.projects[0] ? this.idOf(this.projects[0]) : "";
      this.view = "projects";
    }
    this.touch();
  }

  // ------------------------------------------------------------ running tools

  /**
   * Whether an active tool (one that sends traffic to other machines) may run: targets outside the
   * project's scope need an explicit yes.
   */
  async allow(tool: string, targets: string[], project = this.projectId): Promise<boolean> {
    const home = project === this.projectId ? this.project : this.projects.find((p) => this.idOf(p) === project);
    if (!home) return false; // deleted while it ran
    if (ACTIVE_TOOLS.has(tool) && targets.length) {
      const scope = home.scope;
      const outside = targets.filter((t) => !inScope(scope, t));
      if (outside.length) {
        const empty = !scope?.include.length;
        const list = `${outside.slice(0, 5).join(", ")}${outside.length > 5 ? ` and ${outside.length - 5} more` : ""}`;
        // With no scope yet, the first answer sets it, so scans of your own network ask once.
        const ok = empty
          ? await this.confirm(
              "Is this yours to test?",
              `Only scan networks and systems you own or have written permission to test. Saying yes adds ${this.net?.cidr && outside.every((t) => inScope({ include: [this.net!.cidr], exclude: [] }, t)) ? `your network (${this.net.cidr})` : list} to the scope of "${home.name}", so it won't ask again.`,
              "Yes, add to scope and run",
            )
          : await this.confirm(
              "Outside this project's scope",
              `${list} ${outside.length === 1 ? "isn't" : "aren't"} in the scope of "${home.name}". Only test networks and systems you own or have written permission to test.`,
              "I'm authorized, run it",
            );
        if (!ok) return false;
        if (empty && outside.length <= 20) {
          // A target on this device's own network adds the whole network.
          const own = this.net?.cidr;
          const add = [...new Set(outside.map((t) => (own && inScope({ include: [own], exclude: [] }, t) ? own : t)))];
          const next = { include: [...(scope?.include ?? []), ...add], exclude: scope?.exclude ?? [] };
          if (this.projects.includes(home)) this.edit(project, (p) => (p.scope = next));
        }
      }
    }
    return true;
  }

  /**
   * Runs a tool, after the scope check. With `log` it's listed in the project's History with its
   * results; without, it's a step of something bigger. A run that goes on after its screen is gone
   * passes the `project` it was started in.
   */
  async run<T>(tool: string, args: Record<string, unknown>, targets: string[], summary: (r: T) => string = () => "Done", opts: { project?: string; log?: Log; save?: (r: T) => unknown } = {}): Promise<T | null> {
    const project = opts.project ?? this.projectId;
    if (!(await this.allow(tool, targets, project))) return null;
    if (opts.log) return this.record<T>(opts.log, () => runTool<T>(tool, args), summary, { project, save: opts.save });
    try {
      return await runTool<T>(tool, args);
    } catch (e) {
      this.lastError = e instanceof Error ? e.message : String(e);
      this.toast(this.lastError, "error");
      return null;
    }
  }

  /**
   * Does some work as one run in the project's History. `save` picks what is kept of the result.
   * Null when it failed (history.svelte.ts says why) or you cancelled it.
   */
  async record<T>(log: Log, work: () => Promise<T>, summary: (r: T) => string = () => "Done", opts: { project?: string; save?: (r: T) => unknown; at?: number; ended?: number } = {}): Promise<T | null> {
    const id = startRun(opts.project ?? this.projectId, log, opts.at);
    try {
      const r = await work();
      endRun(id, "ok", summary(r), opts.save ? opts.save(r) : r, opts.ended);
      return r;
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      if (m === "Cancelled") dropRun(id);
      else endRun(id, "fail", m, undefined, opts.ended);
      return null;
    }
  }

  // ------------------------------------------------------------ findings

  async addFinding(c: Check, target: string, tool: string, evidence = "") {
    const p = this.project;
    const existing = p.findings.find((f) => f.source === c.id && f.target === target && f.status === "open");
    const now = Date.now();
    const ev = evidence ? [{ tool, time: now, text: evidence, sha256: await sha256(evidence) }] : [];
    if (existing) {
      existing.detail = c.detail;
      existing.evidence = [...existing.evidence, ...ev];
      existing.updated = now;
    } else {
      const f: FindingRec = { id: uid(), title: c.title, severity: c.severity === "pass" ? "info" : c.severity, status: "open", target, detail: c.detail, fix: c.fix ?? "", source: c.id, evidence: ev, created: now, updated: now };
      p.findings = [f, ...p.findings];
    }
    this.touch();
  }

  async addFindings(checks: Check[], target: string, tool: string, evidence = "") {
    const real = checks.filter((c) => c.severity !== "pass" && c.severity !== "info");
    for (const c of real) await this.addFinding(c, target, tool, evidence);
    this.toast(real.length ? `Added ${real.length} finding${real.length > 1 ? "s" : ""} to ${this.project.name}` : "Nothing to add: no issues were found", real.length ? "success" : "info");
  }
}

/** A short owner name from an RDAP answer for an IP network. */
function rdapOwner(r: { name?: string; handle?: string; entities?: [string, string][] }): string {
  const ent = r.entities ?? [];
  const reg = ent.find(([role]) => /registrant/i.test(role)) ?? ent.find(([role]) => !/abuse|tech|noc/i.test(role));
  return (reg?.[1] || r.name || r.handle || "").trim();
}

export const app = new AppState();
