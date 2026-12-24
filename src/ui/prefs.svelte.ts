// User preferences, stored locally.

import { UPDATE_DEFAULTS, type UpdatePrefs } from "../update/schedule";

const KEY = "fluidnettest.prefs";

interface Prefs {
  appearance: "system" | "light" | "dark";
  /** The app icon: "default" or one of the alternates in design/icons/icons.json. */
  appIcon: string;
  autosaveSeconds: number;
  backupCount: number;
  terminalFontSize: number;
  updates: UpdatePrefs;
  /** Mobile: only run scheduled backups and sync on Wi-Fi / while charging. */
  mobileWifiOnly: boolean;
  mobileChargingOnly: boolean;
  /** Look up this network's public address (asks Cloudflare) on the Network screen. */
  publicIpLookup: boolean;
}

const defaults: Prefs = {
  appearance: "system",
  appIcon: "default",
  autosaveSeconds: 30,
  backupCount: 30,
  terminalFontSize: 13,
  updates: { ...UPDATE_DEFAULTS },
  mobileWifiOnly: false,
  mobileChargingOnly: false,
  publicIpLookup: true,
};

function load(): Prefs {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return { ...defaults, ...stored, updates: { ...UPDATE_DEFAULTS, ...stored.updates } };
  } catch {
    return { ...defaults, updates: { ...UPDATE_DEFAULTS } };
  }
}

export const prefs = $state<Prefs>(typeof localStorage === "undefined" ? { ...defaults, updates: { ...UPDATE_DEFAULTS } } : load());

export function savePrefs() {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* storage unavailable */
  }
}
