// Android and iOS: background wake-ups for scheduled backups, sync and update checks.
// Android uses WorkManager and iOS uses BGTaskScheduler (see src-tauri/plugins/fnt-native).
// The operating system decides the exact time; anything missed runs when the app opens.
import { isTauri } from "./platform";

export const isMobileApp = isTauri && /Android|iPhone|iPad|iPod/i.test(typeof navigator === "undefined" ? "" : navigator.userAgent);
export const isIOS = /iPhone|iPad|iPod/i.test(typeof navigator === "undefined" ? "" : navigator.userAgent) || (typeof navigator !== "undefined" && navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export interface BackgroundOptions {
  minutes: number;
  wifiOnly: boolean;
  chargingOnly: boolean;
}

export async function startBackground(work: () => Promise<void>, opts: BackgroundOptions) {
  if (!isMobileApp) return;
  const { addPluginListener, invoke } = await import("@tauri-apps/api/core");
  await addPluginListener("fnt-native", "background", () => void work());
  await invoke("plugin:fnt-native|schedule_background", { ...opts }).catch(() => undefined);
}

/** Where the app runs, for the tools that only some platforms can run by themselves. */
export const isAndroid = isTauri && /Android/i.test(typeof navigator === "undefined" ? "" : navigator.userAgent);
export const currentPlatform: "desktop" | "android" | "browser" = !isTauri ? "browser" : isAndroid ? "android" : "desktop";

/**
 * Runs one of the phone's radio readers (wifi_scan, bt_scan, cell_info, nfc_read). When Android
 * needs the user's OK first, asks for it and tries once more.
 */
export async function radio<T>(tool: string, args: Record<string, unknown> = {}): Promise<T> {
  const { runTool } = await import("../core/api");
  try {
    return await runTool<T>(tool, args);
  } catch (e) {
    const m = /permission:(\w+)/.exec(String((e as Error)?.message ?? e));
    if (!m || !isTauri) throw e;
    const { invoke } = await import("@tauri-apps/api/core");
    const r = await invoke<Record<string, string>>("plugin:fnt-native|request_permissions", { permissions: [m[1]] }).catch(() => ({}) as Record<string, string>);
    if (r[m[1]] !== "granted") throw new Error(m[1] === "bluetooth" ? "Allow Nearby devices to scan for Bluetooth devices." : "Allow location to read the radios: Android treats Wi‑Fi and cell details as location.");
    return runTool<T>(tool, args);
  }
}
