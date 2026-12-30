// Actions shared by the Network, Devices and Scan screens.
import { app, type Device } from "./state.svelte";
import type { Log } from "./runs.svelte";
import { prefs } from "./prefs.svelte";
import { isMobileApp, isIOS } from "./mobile";

const finding = $state({ busy: false });
export const discoverState = finding;

/** Saves what Find devices answered. The project keeps every device it has seen, with your names and notes. */
export function tookDevices(project: string, r: { targets: string; scanned: number; devices: Device[] }, at = Date.now()) {
  if ((app.devicesBy[project]?.time ?? 0) < at) app.setDevices(project, { range: r.targets, scanned: r.scanned, time: at, list: sortDevices(r.devices) });
  return app.addSeen(project, r.devices, at);
}

/** Finds the devices on a range, or on this device's own network when none is given. True when it worked. */
export async function findDevices(range = "", project = app.projectId, quiet = false): Promise<boolean> {
  if (finding.busy) return false;
  finding.busy = true;
  try {
    let targets = range.trim();
    if (!targets) {
      if (app.net?.cidr) targets = app.net.cidr;
      else {
        const nets = await app.run<{ cidr: string }[]>("local_networks", {}, [], undefined, { project });
        targets = (nets ?? []).map((n) => n.cidr).join(", ");
      }
      if (!targets) {
        app.toast("This device isn't on a local network. Enter a range, like 192.168.1.0/24.", "error");
        return false;
      }
    }
    const log: Log = { tool: "devices", target: targets, args: { range: targets } };
    const scope = targets.split(/[\s,]+/).filter(Boolean);
    const r = await app.run<{ targets: string; scanned: number; devices: Device[] }>("discover", { targets }, scope, (x) => `${x.devices.length} device${x.devices.length === 1 ? "" : "s"}`, { project, log });
    if (r) {
      const m = tookDevices(project, r);
      // Somewhere else, a message with Show says so (history.svelte.ts).
      if (!quiet && project === app.projectId && (app.view === "overview" || app.view === "devices")) app.toast(`${r.devices.length} device${r.devices.length === 1 ? "" : "s"} found${m?.added.length && m.added.length !== r.devices.length ? `, ${m.added.length} new` : ""}`, "success");
    }
    return !!r;
  } finally {
    finding.busy = false;
  }
}

const ipNum = (ip: string) => ip.split(".").reduce((n, p) => n * 256 + (Number(p) || 0), 0);
export function sortDevices(list: Device[]): Device[] {
  return [...list].sort((a, b) => ipNum(a.ip) - ipNum(b.ip));
}

export async function copy(text: string, what = "Copied") {
  try {
    await navigator.clipboard.writeText(text);
    app.toast(`${what}: ${text}`, "success");
  } catch {
    app.toast("Couldn't copy. Select the text and copy it instead.", "error");
  }
}

/** Android only shares the Wi-Fi name with apps that have location access. */
export const canAskWifiName = isMobileApp && !isIOS;

export async function askWifiName() {
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    const r = await invoke<Record<string, string>>("plugin:fnt-native|request_permissions", { permissions: ["location"] });
    if (r?.location !== "granted") {
      app.toast("Android only shows the Wi-Fi name to apps with location access. You can allow it later in the app's settings.");
      return;
    }
    await app.refreshNetwork(prefs.publicIpLookup);
    if (!app.net?.ssid) app.toast("Android didn't share the Wi-Fi name. Location may be turned off on this phone.");
  } catch (e) {
    app.toast(String(e), "error");
  }
}

export function scanTarget(target: string) {
  app.go("scan", { target });
}

export function openDevice(id: string) {
  app.go("device", { device: id });
}
