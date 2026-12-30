// Undo and redo for the map and everything around it. Each step holds only what it changed, so a
// thousand of them stay small enough to live in the project file and outlast a restart. Tools
// don't make steps: undoing never takes back what a scan found.

import type { ProjectFile } from "./project";

/** The lists a step can change. */
const LISTS = ["mapItems", "mapSet", "mapLinks", "mapArr", "intelEntities", "intelLinks", "intelSources", "findings", "traffic", "jobs", "files"] as const;
type List = (typeof LISTS)[number];
/** Plain lists of text, changed as a whole. */
const VALUES = ["intelDismissed"] as const;

export interface Change {
  /** Which list, and which record in it. */
  c: List | (typeof VALUES)[number];
  i: string;
  /** The field inside the record; empty for the whole record. */
  p: string[];
  /** Before and after; left out when there was nothing. */
  b?: unknown;
  a?: unknown;
}
export interface Step {
  text: string;
  at: number;
  ch: Change[];
  /** What it belongs to: more of the same soon after joins it. */
  j?: string;
}
export interface UndoLog {
  past: Step[];
  future: Step[];
}
export const STEPS = 1000;

type Rec = Record<string, unknown> & { id: string };
type Book = Record<string, unknown>;
const recs = (p: ProjectFile, c: string) => ((p as unknown as Book)[c] as Rec[] | undefined) ?? [];
const isBook = (v: unknown): v is Book => !!v && typeof v === "object" && !Array.isArray(v);
const copy = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

/** What the undoable parts look like now, to compare with later. */
export function mark(p: ProjectFile): Map<string, string> {
  const m = new Map<string, string>();
  for (const c of LISTS) for (const r of recs(p, c)) m.set(`${c}\n${r.id}`, JSON.stringify(r));
  for (const c of VALUES) m.set(`${c}\n`, JSON.stringify(p[c] ?? []));
  return m;
}
function compare(b: unknown, a: unknown, path: string[], out: (p: string[], b: unknown, a: unknown) => void) {
  if (JSON.stringify(b) === JSON.stringify(a)) return;
  if (path.length < 2 && isBook(b) && isBook(a)) for (const k of new Set([...Object.keys(b), ...Object.keys(a)])) compare(b[k], a[k], [...path, k], out);
  else out(path, b, a);
}
/** The step between a mark and now, or null when nothing changed. */
export function stepSince(before: Map<string, string>, p: ProjectFile, text: string, at = Date.now()): Step | null {
  const after = mark(p), ch: Change[] = [];
  for (const k of new Set([...before.keys(), ...after.keys()])) {
    const b = before.get(k), a = after.get(k);
    if (b === a) continue;
    const [c, i] = k.split("\n") as [Change["c"], string];
    compare(b && JSON.parse(b), a && JSON.parse(a), [], (path, x, y) => ch.push({ c, i, p: path, ...(x === undefined ? {} : { b: x }), ...(y === undefined ? {} : { a: y }) }));
  }
  return ch.length ? { text, at, ch } : null;
}

/** Remembers a step. Steps with the same `join` right after each other become one, like arrow keys. */
export function remember(p: ProjectFile, step: Step | null, join?: string) {
  if (!step) return;
  p.mapUndo ??= { past: [], future: [] };
  const log = p.mapUndo; // read back: the app's project tracks what is read from it, not what was put in
  const last = log.past.at(-1);
  if (join && last && last.j === join && step.at - last.at < 15_000 && !log.future.length) {
    for (const c of step.ch) {
      const same = last.ch.find((x) => x.c === c.c && x.i === c.i && x.p.join("\n") === c.p.join("\n"));
      if (!same) last.ch.push(c);
      else if ("a" in c) same.a = c.a;
      else delete same.a;
    }
    last.at = step.at;
  } else log.past.push(join ? { ...step, j: join } : step);
  log.future = [];
  if (log.past.length > STEPS) log.past.splice(0, log.past.length - STEPS);
}

function put(p: ProjectFile, c: Change, v: unknown) {
  const all = p as unknown as Book;
  if ((VALUES as readonly string[]).includes(c.c)) {
    all[c.c] = copy(v ?? []);
    return;
  }
  const list = [...recs(p, c.c)], i = list.findIndex((r) => r.id === c.i);
  if (!c.p.length) {
    if (v === undefined) {
      if (i >= 0) list.splice(i, 1);
    } else if (i >= 0) list[i] = copy(v) as Rec;
    else if (c.c === "findings") list.unshift(copy(v) as Rec);
    else list.push(copy(v) as Rec);
  } else {
    // Gone since, on another device: there is nothing to put it back into.
    if (i < 0) return;
    const r = copy(list[i]);
    let o: Book = r;
    for (const k of c.p.slice(0, -1)) o = isBook(o[k]) ? (o[k] as Book) : ((o[k] = {}) as Book);
    const k = c.p[c.p.length - 1];
    if (v === undefined) delete o[k];
    else o[k] = copy(v);
    list[i] = r;
  }
  all[c.c] = list;
}

/** Takes back the last step, or brings it back. Returns its name. */
export function undo(p: ProjectFile): string | null {
  const s = p.mapUndo?.past.pop();
  if (!s) return null;
  for (const c of [...s.ch].reverse()) put(p, c, c.b);
  p.mapUndo!.future.push(s);
  return s.text;
}
export function redo(p: ProjectFile): string | null {
  const s = p.mapUndo?.future.pop();
  if (!s) return null;
  for (const c of s.ch) put(p, c, c.a);
  p.mapUndo!.past.push(s);
  return s.text;
}
