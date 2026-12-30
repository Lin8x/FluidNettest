// Files kept with something you found. Small ones go in the project; larger ones stay on this
// device, encrypted with the same key as History.

import { b64, unb64 } from "../backup/archive";
import { INLINE, MAX_FILE, type FileRec } from "../core/files";
import { uid } from "../core/project";
import { app } from "./state.svelte";
import { exportBytes } from "./platform";
import { openBytes, sealBytes } from "./runs.svelte";

const DB = "fluidnettest-files";
function db<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore("files");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const d = open.result, t = d.transaction("files", mode), r = work(t.objectStore("files"));
      t.oncomplete = () => (d.close(), resolve(r.result));
      t.onerror = t.onabort = () => (d.close(), reject(t.error));
    };
  });
}
/** Files of a quick test aren't written down until it's kept. */
const held = new Map<string, Uint8Array>();

export async function hashOf(bytes: Uint8Array): Promise<string> {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes as BufferSource))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Reads the files someone picked, ready to be added to the project. `item` is what they belong to. */
export async function keepFiles(item: string, files: File[]): Promise<FileRec[]> {
  const out: FileRec[] = [];
  for (const f of files) {
    if (f.size > MAX_FILE) {
      app.toast(`${f.name} is over 100 MB, so it wasn't saved.`, "error");
      continue;
    }
    const bytes = new Uint8Array(await f.arrayBuffer()), id = uid();
    const rec: FileRec = { id, item, name: f.name, type: f.type, size: f.size, sha256: await hashOf(bytes), at: Date.now() };
    if (f.size <= INLINE) rec.data = b64(bytes);
    else {
      const sealed = app.temp ? null : sealBytes(id, bytes);
      if (sealed) await db("readwrite", (s) => s.put(sealed, id));
      else held.set(id, bytes);
      app.toast(`${f.name} is over 512 KB, so it stays on this device. It isn't synced or in backups.`);
    }
    out.push(rec);
  }
  return out;
}

export async function openFile(f: FileRec) {
  try {
    const sealed = f.data || held.has(f.id) ? null : await db<Uint8Array | undefined>("readonly", (s) => s.get(f.id));
    const bytes = f.data ? unb64(f.data) : (held.get(f.id) ?? (sealed ? openBytes(f.id, sealed) : null));
    if (!bytes) return app.toast(`${f.name} is only on the device that added it.`, "error");
    if ((await hashOf(bytes)) !== f.sha256 && !(await app.confirm(`${f.name} was changed`, "It isn't the same as when it was saved.", "Save it anyway"))) return;
    await exportBytes(bytes, f.name, f.type || undefined);
  } catch (e) {
    app.toast(`Couldn't open ${f.name}: ${e instanceof Error ? e.message : e}`, "error");
  }
}

/** Removes stored files no project has anymore. */
export async function tidyFiles() {
  if (typeof indexedDB === "undefined") return;
  const kept = new Set(app.projects.flatMap((p) => (p.files ?? []).map((f) => f.id)));
  // A file whose deletion can still be undone stays.
  const text = app.projects.map((p) => JSON.stringify(p.mapUndo ?? "")).join();
  for (const id of await db("readonly", (s) => s.getAllKeys()).catch(() => [])) if (!kept.has(String(id)) && !text.includes(String(id))) await db("readwrite", (s) => s.delete(id));
}
