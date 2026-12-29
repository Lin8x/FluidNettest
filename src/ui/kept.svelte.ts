// What a screen or tool is doing, kept while you're somewhere else: its inputs, whether it's
// running, how far it is, and its results. Screens are taken down when you switch away, so
// anything in their own $state would be lost; a run carries on and writes its results here.
//
// Each project has its own copy, so a run always ends up in the project it was started in.
// In memory only.

type Fields = Record<string, unknown>;

const all = new Map<string, Fields>();
/** Fields that hold a typed password or key, by session. Emptied when the app locks. */
const secrets = new Map<string, { fields: readonly string[]; init: () => object }>();

interface Options<T> {
  /** Passwords and keys typed by hand: emptied when the app locks. */
  secret?: readonly (keyof T & string)[];
}

/** The kept state of `name` in `project` ("" for things that don't belong to a project). */
export function session<T extends object>(project: string, name: string, init: () => T, opts: Options<T> = {}): T {
  const id = `${project}/${name}`;
  const have = all.get(id);
  if (have) return have as T;
  const made = $state(init());
  all.set(id, made as Fields);
  if (opts.secret) secrets.set(id, { fields: opts.secret, init });
  return made;
}

const forgotten: ((project: string) => void)[] = [];
/** Runs `f` when a project is deleted, or a quick test discarded. */
export function whenForgotten(f: (project: string) => void) {
  forgotten.push(f);
}

/** Drops everything kept for a project that is gone. */
export function forgetSessions(project: string) {
  for (const id of [...all.keys()]) {
    if (!id.startsWith(`${project}/`)) continue;
    all.delete(id);
    secrets.delete(id);
  }
  for (const f of forgotten) f(project);
}

/** Empties typed passwords and keys (the app was locked). */
export function forgetTyped() {
  for (const [id, { fields, init }] of secrets) {
    const s = all.get(id);
    if (!s) continue;
    const start = init() as Fields;
    for (const f of fields) s[f] = start[f];
  }
}
