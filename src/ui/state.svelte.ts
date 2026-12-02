// App state: the workspace of engagements, the open engagement, navigation, toasts and dialogs.
//
// The workspace is saved encrypted: in the desktop and mobile app through the OS keychain
// (src-tauri: workspace_save), in the browser with the device key (src/backup/vault.ts).

import { newProject, sha256, uid, validateProject, inScope, type FindingRec, type ProjectFile, type Severity } from "../core/project";
import { ACTIVE_TOOLS, runTool } from "../core/api";
import { isTauri } from "./platform";
import { seal, open as openSealed, available as vaultAvailable } from "../backup/vault";
import { backups } from "./storage";
import { logger } from "./log";

export type View = "dashboard" | "toolkit" | "discover" | "hosts" | "audit" | "findings" | "engagement" | "settings";

export interface Toast {
  id: number;
  text: string;
  kind: "info" | "success" | "error";
}

export interface Check {
  id: string;
  title: string;
  severity: Severity;
  detail: string;
  fix?: string;
}

export interface RunRecord {
  id: string;
  tool: string;
  target: string;
  time: number;
  ok: boolean;
  summary: string;
}

interface Workspace {
  format: "fluidnettest-workspace";
  version: 1;
  current: string;
  projects: ProjectFile[];
  history: RunRecord[];
}

const LS_KEY = "fluidnettest.workspace";

let toastId = 0;

interface Confirm {
  title: string;
  text: string;
  ok: string;
  resolve: (v: boolean) => void;
}

interface Prompt {
  title: string;
  text: string;
  password?: boolean;
  resolve: (v: string | null) => void;
}

const withId = (p: ProjectFile): ProjectFile => ({ ...p, view: { ...((p.view as object) ?? {}), id: uid() } });

class AppState {
  view = $state<View>("dashboard");
  toolkitTab = $state("ping");
  projects = $state<ProjectFile[]>([withId(newProject())]);
  currentId = $state("");
  history = $state<RunRecord[]>([]);
  toasts = $state<Toast[]>([]);
  palette = $state(false);
  sheet = $state<string | null>(null);
  confirmBox = $state<Confirm | null>(null);
  promptBox = $state<Prompt | null>(null);
  loaded = $state(false);
  dirty = false;
  /** A one-off prefilled target when jumping between tools (Discover -> Ports). */
  handoff = $state<{ tool: string; target: string } | null>(null);
  private ids = new Map<ProjectFile, string>();
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  get project(): ProjectFile {
    return this.projects.find((p) => this.idOf(p) === this.currentId) ?? this.projects[0];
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

  toast(text: string, kind: Toast["kind"] = "info") {
    const id = ++toastId;
    this.toasts = [...this.toasts, { id, text, kind }];
    setTimeout(() => (this.toasts = this.toasts.filter((t) => t.id !== id)), kind === "error" ? 7000 : 3500);
  }

  confirm(title: string, text: string, ok = "Continue"): Promise<boolean> {
    return new Promise((resolve) => (this.confirmBox = { title, text, ok, resolve }));
  }

  askPassword(title: string, text: string): Promise<string | null> {
    return new Promise((resolve) => (this.promptBox = { title, text, password: true, resolve }));
  }

  ask(title: string, text: string): Promise<string | null> {
    return new Promise((resolve) => (this.promptBox = { title, text, resolve }));
  }

  // ------------------------------------------------------------ persistence

  async load() {
    try {
      let text: string | null = null;
      if (isTauri) {
        const { invoke } = await import("@tauri-apps/api/core");
        text = await invoke<string | null>("workspace_load");
      } else {
        const stored = localStorage.getItem(LS_KEY);
        text = stored && vaultAvailable() ? await openSealed(stored) : stored;
      }
      if (text) {
        const w = JSON.parse(text) as Workspace;
        const projects = this.ensureIds((w.projects ?? []).map(validateProject));
        if (projects.length) this.projects = projects;
        this.history = w.history ?? [];
        this.currentId = w.current;
      }
    } catch (e) {
      logger.error("workspace load failed", { message: String(e) });
      this.toast(`Your workspace couldn't be opened: ${e instanceof Error ? e.message : e}`, "error");
    }
    if (!this.projects.some((p) => this.idOf(p) === this.currentId)) this.currentId = this.idOf(this.projects[0]);
    this.loaded = true;
  }

  /** Saves soon (edits come in bursts). */
  touch() {
    this.dirty = true;
    this.project.modified = new Date().toISOString();
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => void this.save(), 600);
  }

  async save() {
    if (!this.loaded) return;
    const w: Workspace = { format: "fluidnettest-workspace", version: 1, current: this.currentId, projects: $state.snapshot(this.projects) as ProjectFile[], history: this.history.slice(0, 300) };
    const text = JSON.stringify(w);
    try {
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
    if (i >= 0) this.projects[i] = next;
    else this.projects.push(next);
    this.currentId = this.idOf(next);
    this.touch();
  }

  async backupNow(label?: string) {
    await backups.save(this.projectId, this.name, JSON.stringify(this.snapshot()), label);
  }

  newEngagement(name: string) {
    const p = withId(newProject(name));
    this.projects.push(p);
    this.currentId = this.idOf(p);
    this.view = "engagement";
    this.touch();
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
    this.view = "engagement";
    this.touch();
  }

  /** Opens an engagement file (.fnt) as a new engagement. */
  importText(text: string) {
    try {
      const p = validateProject(JSON.parse(text));
      p.view = { ...((p.view as object) ?? {}), id: uid() };
      this.projects.push(p);
      this.currentId = this.idOf(p);
      this.view = "engagement";
      this.touch();
      this.toast(`Opened ${p.name}`, "success");
    } catch (e) {
      this.toast(`That file couldn't be opened: ${e instanceof Error ? e.message : e}`, "error");
    }
  }

  async deleteEngagement(id: string) {
    const p = this.projects.find((x) => this.idOf(x) === id);
    if (!p) return;
    if (!(await this.confirm(`Delete ${p.name}?`, `Its hosts, findings and notes are removed from this device. A backup is kept in Settings > Backups.`, "Delete"))) return;
    await backups.save(id, p.name, JSON.stringify($state.snapshot(p)), "Before deleting");
    this.projects = this.projects.filter((x) => x !== p);
    if (!this.projects.length) this.projects = [withId(newProject())];
    this.currentId = this.idOf(this.projects[0]);
    this.touch();
  }

  // ------------------------------------------------------------ running tools

  /**
   * Runs a tool. Active tools (that send traffic to other machines) are checked against the open
   * engagement's scope, and anything outside it needs an explicit confirmation.
   */
  async run<T>(tool: string, args: Record<string, unknown>, targets: string[], summary: (r: T) => string = () => "Done"): Promise<T | null> {
    if (ACTIVE_TOOLS.has(tool) && targets.length) {
      const scope = this.project.scope;
      const outside = targets.filter((t) => !inScope(scope, t));
      if (outside.length) {
        const empty = !scope?.include.length;
        const ok = await this.confirm(
          empty ? "No scope set for this engagement" : "Outside this engagement's scope",
          `${outside.slice(0, 5).join(", ")}${outside.length > 5 ? ` and ${outside.length - 5} more` : ""} ${outside.length === 1 ? "isn't" : "aren't"} in the scope of "${this.project.name}". Only test networks and systems you own or have written permission to test.`,
          "I'm authorized, run it",
        );
        if (!ok) return null;
      }
    }
    const rec: RunRecord = { id: uid(), tool, target: targets.slice(0, 3).join(", ") + (targets.length > 3 ? "…" : ""), time: Date.now(), ok: false, summary: "" };
    try {
      const r = await runTool<T>(tool, args);
      rec.ok = true;
      rec.summary = summary(r);
      return r;
    } catch (e) {
      rec.summary = e instanceof Error ? e.message : String(e);
      this.toast(rec.summary, "error");
      return null;
    } finally {
      this.history = [rec, ...this.history].slice(0, 300);
      this.touch();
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

export const app = new AppState();
