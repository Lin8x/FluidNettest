// Every scan and tool run, with its results, per project: what History lists, and what other
// screens read to say where something came from.
//
//   listRuns(project)   the project's runs, newest first (reactive)
//   loadResult(id)      what a run found: the tool's own structured answer, or null
//
// Runs live in this device's IndexedDB, encrypted with a key that is kept in the workspace, so
// they follow the app lock and are never synced, exported or backed up. The last 200 per project
// are kept: a run's id can stop resolving, so facts that must last belong in the project file.

import { jobForTool } from "../core/jobs";
import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";
import { b64, unb64 } from "../backup/archive";
import { uid } from "../core/project";
import { session } from "./kept.svelte";
import { logger } from "./log";

export type RunStatus = "running" | "ok" | "fail" | "stopped";

export interface RunRecord {
  id: string;
  project: string;
  /** A tool's id from nav.ts, or "scan", "devices", "audit", "ssh" or "intel". */
  tool: string;
  target: string;
  /** What was filled in, to run it again. Never holds passwords or keys. */
  args: Record<string, unknown>;
  started: number;
  ended: number | null;
  status: RunStatus;
  /** One line: what it found, or why it failed. */
  summary: string;
}

export const KEEP = 200;
const DB = "fluidnettest-runs";
const HEADS = "heads";
const RESULTS = "results";

interface Row {
  id: string;
  project: string;
  data: string;
}

const all = $state<Record<string, RunRecord[]>>({});
export const runsState = $state({ loading: false, error: "" });
/** Results that aren't on disk: quick tests, and runs that couldn't be saved. */
const held = new Map<string, unknown>();
/** Quick tests: nothing is written until they're kept as a project. */
const temporary = new Set<string>();
let key: Uint8Array | null = null;

// ------------------------------------------------------------------ storage

const enc = new TextEncoder();
const dec = new TextDecoder();
const canSave = () => typeof indexedDB !== "undefined" && !!key;

export const newRunsKey = () => b64(crypto.getRandomValues(new Uint8Array(32)));

function seal(id: string, part: string, value: unknown): string {
  const n = crypto.getRandomValues(new Uint8Array(24));
  const c = xchacha20poly1305(key!, n, enc.encode(`${DB}|1|${part}|${id}`)).encrypt(enc.encode(JSON.stringify(value)));
  return `${b64(n)}.${b64(c)}`;
}
function unseal(id: string, part: string, data: string): unknown {
  const [n, c] = data.split(".");
  return JSON.parse(dec.decode(xchacha20poly1305(key!, unb64(n), enc.encode(`${DB}|1|${part}|${id}`)).decrypt(unb64(c))));
}

function db<T>(mode: IDBTransactionMode, work: (heads: IDBObjectStore, results: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => {
      open.result.createObjectStore(HEADS, { keyPath: "id" });
      open.result.createObjectStore(RESULTS, { keyPath: "id" });
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const d = open.result;
      const t = d.transaction([HEADS, RESULTS], mode);
      const r = work(t.objectStore(HEADS), t.objectStore(RESULTS));
      t.oncomplete = () => (d.close(), resolve(r ? r.result : undefined));
      t.onerror = t.onabort = () => (d.close(), reject(t.error));
    };
  });
}

/** Writes go one after another, so a quick run's end never lands before its start. */
let queue: Promise<unknown> = Promise.resolve();
function later(work: () => Promise<unknown>) {
  queue = queue.then(work).catch((e) => logger.error("history not saved", { message: String(e) }));
  return queue;
}

function write(run: RunRecord) {
  if (temporary.has(run.project)) return;
  const id = run.id;
  void later(async () => {
    const now = find(id);
    if (!now || !canSave()) return;
    const has = held.has(id);
    const head: Row = { id, project: now.project, data: seal(id, "head", $state.snapshot(now)) };
    const result: Row | null = has ? { id, project: now.project, data: seal(id, "result", held.get(id)) } : null;
    await db("readwrite", (h, r) => {
      h.put(head);
      if (result) r.put(result);
    });
    if (has) held.delete(id);
  });
}

function erase(ids: string[]) {
  for (const id of ids) held.delete(id);
  if (!ids.length || typeof indexedDB === "undefined") return;
  void later(() =>
    db("readwrite", (h, r) => {
      for (const id of ids) {
        h.delete(id);
        r.delete(id);
      }
    }),
  );
}

/**
 * Reads the saved runs. `projects` are the ids that exist: runs of any other project are removed.
 * Pass null when that isn't known. A run that was going when the app closed becomes "stopped".
 */
export async function openRuns(k: string, projects: string[] | null) {
  key = unb64(k);
  if (typeof indexedDB === "undefined") return;
  runsState.loading = true;
  runsState.error = "";
  try {
    const rows = ((await db("readonly", (h) => h.getAll())) ?? []) as Row[];
    const drop: string[] = [];
    const found: Record<string, RunRecord[]> = {};
    const cut: string[] = [];
    for (const row of rows) {
      if (projects && !projects.includes(row.project)) {
        drop.push(row.id);
        continue;
      }
      if (find(row.id)) continue; // started while this was loading
      try {
        const r = unseal(row.id, "head", row.data) as RunRecord;
        if (r.status === "running") {
          Object.assign(r, { status: "stopped", summary: "Stopped when the app closed" });
          cut.push(r.id);
        }
        (found[r.project] ??= []).push(r);
      } catch {
        drop.push(row.id); // sealed with a key that is gone
      }
    }
    for (const [p, list] of Object.entries(found)) all[p] = [...(all[p] ?? []), ...list].sort((a, b) => b.started - a.started);
    for (const id of cut) write(find(id)!);
    erase(drop);
  } catch (e) {
    logger.error("history not opened", { message: String(e) });
    runsState.error = e instanceof Error ? e.message : String(e);
  }
  runsState.loading = false;
}

/** Seals and opens other things that stay on this device, with the same key. Null before it's there. */
export function sealBytes(id: string, bytes: Uint8Array): Uint8Array | null {
  if (!key) return null;
  const n = crypto.getRandomValues(new Uint8Array(24)), c = xchacha20poly1305(key, n, enc.encode(`file|1|${id}`)).encrypt(bytes);
  const out = new Uint8Array(24 + c.length);
  out.set(n);
  out.set(c, 24);
  return out;
}
export const openBytes = (id: string, b: Uint8Array): Uint8Array | null => (key ? xchacha20poly1305(key, b.subarray(0, 24), enc.encode(`file|1|${id}`)).decrypt(b.subarray(24)) : null);

// ------------------------------------------------------------------ reading

export const listRuns = (project: string): RunRecord[] => all[project] ?? [];

export function find(id: string): RunRecord | undefined {
  for (const list of Object.values(all)) {
    const r = list.find((x) => x.id === id);
    if (r) return r;
  }
}

/** What a run found. Null when it has no saved result (it failed, was stopped, or is gone). */
export async function loadResult(id: string): Promise<unknown | null> {
  await queue;
  if (held.has(id)) return held.get(id);
  if (!canSave()) return null;
  const row = (await db("readonly", (_h, r) => r.get(id))) as Row | undefined;
  return row ? unseal(id, "result", row.data) : null;
}

// ------------------------------------------------------------------ recording

/** What a tool's screen shows: the run that made it, and the earlier run opened over it. */
export interface Shown {
  current: string | null;
  past: string | null;
  /** What was on the screen before an earlier run was opened, to go back to. */
  before: Record<string, unknown> | null;
}
export const shown = (project: string, tool: string): Shown => session(project, `${tool}/shown`, () => ({ current: null, past: null, before: null }) as Shown);
export function resetShown(project: string, tool: string, current: string | null = null) {
  Object.assign(shown(project, tool), { current, past: null, before: null });
}

export interface Log {
  tool: string;
  target?: string;
  args?: Record<string, unknown>;
}

/** Jobs running by themselves now, as "project|job": they say what changed in one message of their own. */
export const unattended = new Set<string>();
export const isUnattended = (project: string, tool: string) => ["recheck", jobForTool(tool) ?? "", ...(tool === "intel" ? ["social", "people", "footprint", "exposure"] : [])].some((j) => unattended.has(`${project}|${j}`));

/** `at` is for work done earlier somewhere else (your Agent). */
export function startRun(project: string, log: Log, at?: number): string {
  const run: RunRecord = { id: uid(), project, tool: log.tool, target: log.target ?? "", args: $state.snapshot(log.args ?? {}) as Record<string, unknown>, started: at ?? Date.now(), ended: null, status: "running", summary: "" };
  const list = at ? [run, ...listRuns(project)].sort((a, b) => b.started - a.started) : [run, ...listRuns(project)];
  const old = list.slice(KEEP).filter((r) => r.status !== "running");
  all[project] = list.filter((r) => !old.includes(r));
  erase(old.map((r) => r.id));
  if (!at && !isUnattended(project, log.tool)) resetShown(project, log.tool, run.id);
  write(run);
  return run.id;
}

const ended: ((run: RunRecord) => void)[] = [];
export const onRunEnd = (f: (run: RunRecord) => void) => void ended.push(f);

/** Ends a run. Does nothing when its project, or its place in the history, is gone. */
export function endRun(id: string, status: Exclude<RunStatus, "running">, summary: string, result?: unknown, at = Date.now()) {
  const run = find(id);
  if (!run) return;
  Object.assign(run, { status, summary, ended: at });
  if (result !== undefined && result !== null) held.set(id, $state.snapshot(result));
  write(run);
  for (const f of ended) f(run);
}

function remove(project: string, gone: (r: RunRecord) => boolean) {
  const list = listRuns(project);
  erase(list.filter(gone).map((r) => r.id));
  all[project] = list.filter((r) => !gone(r));
}
/** Takes a run out again, as if it hadn't started (you cancelled it). */
export function dropRun(id: string) {
  const run = find(id);
  if (run) remove(run.project, (r) => r.id === id);
}
/** Empties a project's history. What is running now stays. */
export const clearRuns = (project: string) => remove(project, (r) => r.status !== "running");

export function forgetRuns(project: string) {
  remove(project, () => true);
  delete all[project];
  temporary.delete(project);
}
/** A quick test: its runs stay in memory. */
export const holdRuns = (project: string) => void temporary.add(project);
/** The quick test was kept as a project: its runs are saved from now on. */
export function keepRuns(project: string) {
  if (temporary.delete(project)) listRuns(project).forEach(write);
}

/** Adds runs from before History existed. Resolves once they're on disk. */
export async function addOldRuns(list: RunRecord[]) {
  if (!canSave()) throw new Error("History can't be saved here");
  await db("readwrite", (h) => {
    for (const r of list) h.put({ id: r.id, project: r.project, data: seal(r.id, "head", r) } satisfies Row);
  });
  for (const r of list) if (!find(r.id)) all[r.project] = [...listRuns(r.project), r].sort((a, b) => b.started - a.started).slice(0, KEEP);
}
