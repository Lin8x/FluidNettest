// The app lock as the UI sees it: whether the lock screen shows, auto-lock when the app is in the
// background, and the erase after 10 wrong tries. The crypto is in src/lock/lock.ts.
import { AppLock, type LockAfter } from "../lock/lock";
import { isTauri } from "./platform";
import { forgetTyped } from "./kept.svelte";
import { forgetSecrets, resealSecrets, setSecretsLock } from "../backup/env";

async function wipeAppData() {
  try {
    if (isTauri) {
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("workspace_save", { data: JSON.stringify({ format: "fluidnettest-workspace", version: 1, current: "", projects: [], history: [] }) });
    }
  } catch {
    /* keep going: the rest still gets erased */
  }
  try {
    localStorage.clear();
    sessionStorage.clear();
    for (const db of (await indexedDB.databases?.()) ?? []) if (db.name) indexedDB.deleteDatabase(db.name);
  } catch {
    /* nothing else to erase */
  }
}

const memory = new Map<string, string>();
const storage = typeof localStorage !== "undefined" ? localStorage : { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v), removeItem: (k: string) => void memory.delete(k) };

export const appLock = new AppLock(storage, wipeAppData);
setSecretsLock(appLock);

class LockUi {
  /** True while the lock screen covers the app. */
  locked = $state(appLock.enabled);
  /** Bumped on every change so settings re-read the config. */
  version = $state(0);
  /** Set after unlocking with recovery words: settings asks for a new PIN or password. */
  mustChoose = $state(false);
  private hiddenAt = 0;
  private wired = false;
  onUnlock: (() => void) | null = null;

  get enabled() {
    void this.version;
    return appLock.enabled;
  }
  get config() {
    void this.version;
    return appLock.config();
  }
  changed() {
    this.version++;
  }

  /** Locks when the app has been in the background long enough. */
  wire() {
    if (this.wired || typeof document === "undefined") return;
    this.wired = true;
    document.addEventListener("visibilitychange", () => {
      const c = appLock.config();
      if (!c || this.locked) return;
      if (document.visibilityState === "hidden") {
        this.hiddenAt = Date.now();
        if (c.after === "0") this.lockNow();
      } else if (c.after !== "start" && this.hiddenAt && Date.now() - this.hiddenAt >= Number(c.after) * 60_000) this.lockNow();
    });
  }

  lockNow() {
    if (!appLock.enabled) return;
    appLock.lock();
    forgetSecrets();
    forgetTyped();
    this.locked = true;
  }

  unlocked() {
    this.locked = false;
    this.changed();
    this.onUnlock?.();
  }

  /** After the lock is turned on or off: saved passwords and keys follow it. */
  async reseal() {
    try {
      await resealSecrets();
    } catch {
      /* nothing saved yet, or locked */
    }
  }

  setAfter(after: LockAfter) {
    appLock.setOptions({ after });
    this.changed();
  }
  setWipe(wipe: boolean) {
    appLock.setOptions({ wipe });
    this.changed();
  }
}

export const lockUi = new LockUi();
