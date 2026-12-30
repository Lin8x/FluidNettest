// Capturing without the Capture screen: Watch in Unusual traffic, and captures on a schedule.
// They only keep the packets behind a sign (see core/traffic.ts).

import { runTool, where } from "../core/api";
import { decode, type Packet } from "../core/pcap";
import type { TrafficRec } from "../core/traffic";
import { atlas } from "./atlas.svelte";
import { learnTraffic } from "./knowledge.svelte";
import { isTauri } from "./platform";
import { isIOS } from "./mobile";
import { endRun, startRun } from "./runs.svelte";
import { app } from "./state.svelte";

/** The newest packets are enough to spot a pattern, and keep memory in bounds. */
const MOST = 60_000;
export const canCapture = () => (where("capture_start") === "native" ? isTauri && !isIOS : where("capture_start") === "agent");

export const hexBytes = (h: string) => {
  const b = new Uint8Array(h.length / 2);
  for (let i = 0; i < b.length; i++) b[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16);
  return b;
};
interface Poll {
  frames: { t: number; len: number; data: string }[];
  next: number;
  running: boolean;
  error: string | null;
}
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/** Captures and checks until `until` says so. `onsign` gets each new sign as it shows up. */
export async function captureAndCheck(project: string, until: () => boolean, on: { count?: (n: number) => void; sign?: (s: TrafficRec[]) => void } = {}): Promise<{ count: number; signs: TrafficRec[] }> {
  const live = where("capture_start") === "native";
  const start = await runTool<{ id: string; iface: string }>("capture_start", { iface: "" });
  const run = startRun(project, { tool: "capture", target: start.iface });
  const signs: TrafficRec[] = [];
  let packets: Packet[] = [], next = 0, count = 0, first = 0, checked = Date.now(), error = "";
  const check = () => {
    checked = Date.now();
    const found = learnTraffic(project, packets, live);
    signs.push(...found);
    if (found.length) on.sign?.(found);
  };
  const poll = async () => {
    const r = await runTool<Poll>("capture_poll", { id: start.id, since: next });
    if (!first && r.frames.length) first = r.frames[0].t;
    for (const f of r.frames) packets.push(decode({ time: f.t, link: 1, data: hexBytes(f.data), len: f.len }, ++count, first));
    if (packets.length > MOST) packets = packets.slice(-MOST);
    next = r.next;
    if (r.error) error = r.error;
    on.count?.(count);
    return r;
  };
  try {
    for (;;) {
      const r = await poll();
      if (Date.now() - checked > 10_000) check();
      if (until() || (!r.running && !r.frames.length)) break;
      await wait(1000);
    }
    await runTool("capture_stop", { id: start.id }).catch(() => {});
    for (let i = 0; i < 50 && (await poll()).frames.length; i++);
    check();
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  } finally {
    void runTool("capture_close", { id: start.id }).catch(() => {});
  }
  if (error && !count) {
    endRun(run, "fail", error);
    throw new Error(error);
  }
  endRun(run, "ok", `${count} packets captured, ${signs.length} new sign${signs.length === 1 ? "" : "s"} of unusual traffic`);
  return { count, signs };
}

class Watch {
  on = $state(false);
  project = $state("");
  count = $state(0);
  private stopping = false;

  async start(project = app.projectId) {
    if (this.on) return;
    Object.assign(this, { on: true, project, count: 0, stopping: false });
    try {
      await captureAndCheck(project, () => this.stopping || !app.projects.some((p) => app.idOf(p) === project), {
        count: (n) => (this.count = n),
        sign: (s) => tellSigns(project, s),
      });
    } catch (e) {
      app.toast(`Couldn't watch the traffic. ${e instanceof Error ? e.message : e}`, "error");
      return false;
    } finally {
      this.on = false;
    }
    return true;
  }
  stop() {
    this.stopping = true;
  }
}
export const watch = new Watch();

/** Says what a capture found, here or as a notification while the app is in the background. */
export function tellSigns(project: string, signs: TrafficRec[], only = "all") {
  const s = signs.filter((x) => only !== "high" || x.sev === "high" || x.sev === "critical");
  if (!s.length || only === "none") return;
  const text = s.length === 1 ? `Unusual traffic: ${s[0].title}` : `${s.length} new signs of unusual traffic`;
  tell(project, text, () => atlas.open({ k: "traffic", id: s[0].id }));
}
export function tell(project: string, text: string, show?: () => void) {
  if (document.visibilityState === "hidden" && typeof Notification !== "undefined" && Notification.permission === "granted") new Notification("FluidNettest", { body: text });
  app.toast(text, "info", show && project === app.projectId ? { label: "Show", run: show } : undefined);
}
