// What nearby radios say: Bluetooth trackers, cellular cells, Wi-Fi channel crowding. Pure
// functions over what the scanners return, shared by the tools and the Wi-Fi survey.

export interface BtDevice {
  address: string;
  name: string;
  rssi: number | null;
  companies: number[];
  kinds: number[];
  services: string[];
}

const COMPANIES: Record<number, string> = { 76: "Apple", 117: "Samsung", 6: "Microsoft", 224: "Google", 89: "Nordic Semiconductor", 13: "Texas Instruments", 301: "Sony", 135: "Garmin", 343: "Xiaomi", 1447: "Tile", 2400: "Chipolo" };

export function company(id: number): string {
  return COMPANIES[id] ?? `Company ${id}`;
}

/** What kind of tracker a device looks like, if any. */
export function tracker(d: BtDevice): string | null {
  const apple = d.companies.indexOf(76);
  // Apple's Find My network: offline-finding messages (type 0x12).
  if (apple >= 0 && d.kinds[apple] === 0x12) return "Find My device (AirTag or similar)";
  if (d.services.includes("feed") || d.services.includes("feec") || d.companies.includes(1447)) return "Tile";
  if (d.services.includes("fd5a") || (d.companies.includes(117) && /smarttag/i.test(d.name))) return "Samsung SmartTag";
  if (d.services.includes("fe33") || d.companies.includes(2400)) return "Chipolo";
  if (d.services.includes("fcb2")) return "Google Find My Device tag";
  return null;
}

/** A rough distance in metres from signal strength (path-loss model, very approximate). */
export function roughDistance(rssi: number | null, txAt1m = -59): number | null {
  if (rssi === null) return null;
  return Math.round(Math.pow(10, (txAt1m - rssi) / 25) * 10) / 10;
}

// ---------------------------------------------------------------- Wi-Fi channels

export interface ChanNet {
  ssid: string;
  bssid: string;
  signal: number;
  channel: number;
  band: string;
  width?: number;
  connected?: boolean;
}

/** Channels a 20 MHz network on `ch` overlaps on 2.4 GHz (±4 channels). */
const overlap24 = (a: number, b: number) => Math.abs(a - b) < 5;

/** How much each channel is used: the sum of neighbours' signal, as a 0–100 score. */
export function channelLoad(nets: ChanNet[], band: string): { channel: number; load: number; nets: number }[] {
  const chans = band === "2.4" ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] : band === "6" ? [1, 5, 21, 37, 53, 69, 85, 101, 117, 133, 149, 165, 181, 197, 213, 229] : [36, 40, 44, 48, 52, 56, 60, 64, 100, 104, 108, 112, 116, 120, 124, 128, 132, 136, 140, 144, 149, 153, 157, 161, 165];
  const inBand = nets.filter((n) => n.band === band);
  return chans.map((c) => {
    let load = 0;
    let count = 0;
    for (const n of inBand) {
      const span = band === "2.4" ? overlap24(n.channel, c) : covers(n, c);
      if (!span) continue;
      count++;
      // −30 dBm counts fully, −90 dBm almost not at all.
      load += Math.max(0, Math.min(1, (n.signal + 90) / 60));
    }
    return { channel: c, load: Math.min(100, Math.round(load * 40)), nets: count };
  });
}

/** Whether a 5 or 6 GHz network's full width covers channel `c`. */
function covers(n: ChanNet, c: number): boolean {
  const w = n.width ?? 20;
  const step = w / 5; // channel numbers per width
  const base = Math.floor((n.channel - (n.band === "6" ? 1 : 36)) / step) * step + (n.band === "6" ? 1 : 36);
  return c >= base && c < base + step;
}

/** The best channel to move to: the quietest one, preferring 1, 6 and 11 on 2.4 GHz. */
export function bestChannel(nets: ChanNet[], band: string): { channel: number; load: number } | null {
  let loads = channelLoad(nets, band);
  if (band === "2.4") loads = loads.filter((l) => [1, 6, 11].includes(l.channel));
  if (band === "5") loads = loads.filter((l) => l.channel < 52 || l.channel >= 149); // skip DFS by default
  if (!loads.length) return null;
  return loads.reduce((a, b) => (b.load < a.load ? b : a));
}
