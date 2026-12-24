// Colored tiles, device avatars and the app icon choices. The colors and names come from
// design/icons/icons.json; the standard is in docs/icons.md.
import config from "../../design/icons/icons.json";
import type { DeviceRec } from "../core/project";
import { isTauri } from "./platform";
import { isAndroid } from "./mobile";

export type TileColor = keyof typeof config.tiles;
export const TILES = config.tiles as unknown as Record<TileColor, [string, string]>;
export const TOOL_COLOR = config.sections.tools as Record<string, TileColor>;
export const SETTINGS_COLOR = config.sections.settings as Record<string, TileColor>;
export const PROJECT_COLOR = config.sections.projects as Record<string, TileColor>;

/** A device's picture and tile color, from the kind the engine guessed (guess_kind in discover.rs). */
const DEVICES: [RegExp, string, TileColor][] = [
  [/router|gateway|access point|switch/i, "router", "orange"],
  [/printer/i, "printer", "teal"],
  [/phone|tablet/i, "phone", "purple"],
  [/camera/i, "camera", "red"],
  [/tv|media/i, "tv", "indigo"],
  [/raspberry/i, "board", "gray"],
  [/smart home|iot/i, "plug", "green"],
  [/nas|server|hypervisor|docker|database/i, "server", "blue"],
  [/computer|windows|mac|linux|desktop|laptop/i, "laptop", "gray"],
];
export function deviceArt(d: Pick<DeviceRec, "kind">): { art: string; color: TileColor } | null {
  const hit = DEVICES.find(([re]) => re.test(d.kind ?? ""));
  return hit ? { art: hit[1], color: hit[2] } : null;
}

export const APP_ICONS: string[] = ["default", ...config.alternates];
export const iconName = (id: string) => (config.labels as Record<string, string>)[id] ?? id[0].toUpperCase() + id.slice(1);

type IconHost = "android" | "mac" | "windows" | "linux" | "web";
export function iconHost(ua = typeof navigator === "undefined" ? "" : navigator.userAgent, app = isTauri, android = isAndroid): IconHost {
  if (!app) return "web";
  if (android) return "android";
  return /Mac/i.test(ua) ? "mac" : /Windows/i.test(ua) ? "windows" : "linux";
}

/** What the platform can and can't switch, shown under the choices. */
export const ICON_NOTE: Record<IconHost, string> = {
  android: "Your Home screen shows the new icon after a few seconds. Some launchers move it, so you may need to put it back.",
  mac: "The Dock shows this icon while FluidNettest is open. Finder and Launchpad keep the default, because macOS has no setting for it.",
  windows: "Changes the window and taskbar icon while FluidNettest is open. The Start menu and pinned shortcuts keep the default, because Windows can't switch those.",
  linux: "Changes the window icon while FluidNettest is open. The app menu keeps the default, and so do docks that take their icon from it, such as GNOME's.",
  web: "Changes the browser tab only. Browsers can't switch the icon of an installed web app; use the desktop or phone app for that.",
};

/** Switches the icon now. Android remembers it; everywhere else the app does this at each start. */
export async function applyAppIcon(name: string): Promise<void> {
  if (!APP_ICONS.includes(name)) name = "default";
  if (isTauri) {
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("set_app_icon", { name });
    return;
  }
  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link) return;
  link.type = name === "default" ? "image/svg+xml" : "image/png";
  link.href = name === "default" ? "./favicon.svg" : `./icons/app/${name}.png`;
}
