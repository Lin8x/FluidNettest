// Platform glue for backups: HTTP without CORS limits on desktop, secrets, native commands.
import * as vault from "./vault";

export const isDesktop = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

/** fetch() that goes through the desktop app's HTTP client (no CORS) when available. */
export async function httpFetch(input: string, init?: RequestInit): Promise<Response> {
  if (isDesktop) {
    const { fetch } = await import("@tauri-apps/plugin-http");
    return fetch(input, init);
  }
  return fetch(input, init);
}

export async function native<T>(cmd: string, args: Record<string, unknown> = {}): Promise<T> {
  if (!isDesktop) throw new Error("This destination needs the FluidNettest desktop app.");
  const { invoke } = await import("@tauri-apps/api/core");
  try {
    return await invoke<T>(cmd, args);
  } catch (e) {
    throw new Error(typeof e === "string" ? e : (e as Error).message ?? String(e));
  }
}

export async function openExternal(url: string) {
  if (isDesktop) {
    const { openUrl } = await import("@tauri-apps/plugin-opener");
    return openUrl(url);
  }
  window.open(url, "_blank", "noopener");
}

/**
 * Secrets (passwords, keys, tokens). Desktop: a file encrypted under a master key held in the OS
 * keychain (src-tauri/crates/fnt-vault). Browser: local storage, sealed with a non-extractable
 * device key (./vault.ts). Older plain stores are still read and are sealed on the next write.
 */
const LS_KEY = "fluidnettest.secrets";
let cache: Record<string, string> | null = null;
let browserNote: string | null = null;
let memoryOnly = false;

/** The app lock, when it's on: the whole secrets map is sealed again under its data key. */
interface SecretsLock {
  readonly enabled: boolean;
  readonly unlocked: boolean;
  seal(text: string): string;
  open(text: string): string;
}
let lock: SecretsLock | null = null;
const LOCKED = "__fluidnettest_locked__";

export function setSecretsLock(l: SecretsLock) {
  lock = l;
}
/** Forgets decrypted secrets (when the app locks). */
export function forgetSecrets() {
  if (lock?.enabled) cache = null;
}
/** Re-saves the secrets under, or out from under, the app lock after it's turned on or off. */
export async function resealSecrets() {
  await loadAll();
  await persist();
}

export interface SecretsProtection {
  protection: "keychain" | "device-key" | "file" | "memory";
  note: string | null;
}

async function loadAll(): Promise<Record<string, string>> {
  if (cache) return cache;
  const raw = await loadRaw();
  if (typeof raw[LOCKED] === "string") {
    if (!lock?.unlocked || !lock.enabled) throw new Error("FluidNettest is locked. Unlock it to use saved passwords and keys.");
    cache = JSON.parse(lock.open(raw[LOCKED])) as Record<string, string>;
  } else cache = raw;
  return cache;
}

async function loadRaw(): Promise<Record<string, string>> {
  let cache: Record<string, string> | null = null;
  if (isDesktop) cache = await native<Record<string, string>>("secrets_load");
  else {
    const raw = localStorage.getItem(LS_KEY);
    try {
      if (vault.isSealed(raw)) {
        try {
          cache = JSON.parse(await vault.open(raw!));
        } catch (e) {
          // Keep the locked value aside rather than overwriting it on the next save.
          localStorage.setItem(`${LS_KEY}.locked-${Date.now()}`, raw!);
          localStorage.removeItem(LS_KEY);
          browserNote = `${(e as Error).message} Enter your backup credentials again.`;
          cache = {};
        }
      } else cache = JSON.parse(raw ?? "{}");
    } catch {
      cache = {};
    }
  }
  return cache!;
}

async function persist() {
  if (!cache) return;
  const out = lock?.enabled ? { [LOCKED]: lock.seal(JSON.stringify(cache)) } : cache;
  if (isDesktop) await native("secrets_save", { secrets: out });
  else {
    const plain = JSON.stringify(out);
    localStorage.setItem(LS_KEY, vault.available() ? await vault.seal(plain) : plain);
  }
}

export const secrets = {
  async get(destId: string, key: string): Promise<string> {
    return (await loadAll())[`${destId}.${key}`] ?? "";
  },
  async set(destId: string, key: string, value: string) {
    const all = await loadAll();
    if (value) all[`${destId}.${key}`] = value;
    else delete all[`${destId}.${key}`];
    await persist();
  },
  async removeAll(destId: string) {
    const all = await loadAll();
    for (const k of Object.keys(all)) if (k.startsWith(destId + ".")) delete all[k];
    await persist();
  },
  /** How saved credentials are protected here, for the settings screen. */
  async protection(): Promise<SecretsProtection> {
    if (memoryOnly) return { protection: "memory", note: null };
    if (isDesktop) return native<SecretsProtection>("secrets_status");
    await loadAll();
    return { protection: vault.available() ? "device-key" : "file", note: browserNote };
  },
  /** For tests. */
  useMemory(initial: Record<string, string> = {}) {
    cache = initial;
    memoryOnly = true;
  },
};

export function joinPath(...parts: string[]) {
  return parts
    .filter(Boolean)
    .join("/")
    .replace(/\/{2,}/g, "/")
    .replace(/^\/+/, "");
}

export async function checkOk(res: Response, what: string) {
  if (res.ok) return res;
  let body = "";
  try {
    body = await res.text();
    const xmlMsg = /<Message>([^<]+)<\/Message>/.exec(body)?.[1];
    let jsonMsg: string | undefined;
    try {
      const j = JSON.parse(body);
      jsonMsg = j.error_description ?? j.error?.message ?? j.error_summary ?? (typeof j.error === "string" ? j.error : undefined);
    } catch {
      /* not JSON */
    }
    body = (xmlMsg ?? jsonMsg ?? body.replace(/<[^>]+>/g, " ")).trim().slice(0, 200);
  } catch {
    /* ignore */
  }
  const hint = res.status === 401 || res.status === 403 ? " Check the credentials and permissions." : res.status === 404 ? " Check the bucket, folder or URL." : "";
  throw new Error(`${what} failed (HTTP ${res.status}).${hint}${body ? " " + body.replace(/\s+/g, " ") : ""}`);
}
