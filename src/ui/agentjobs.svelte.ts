// Schedules that run on your Agent while the app is closed. The app works out the calls and the
// times (the Agent only keeps the clock, see server/src/jobs.rs), and saves the answers the same
// way as a run of its own the next time it's open.

import { runTool } from "../core/api";
import { buildAtlas } from "../core/atlas";
import { heldBack, LOCAL, ruleOf, runningJobs } from "../core/jobs";
import { decode, type Packet } from "../core/pcap";
import { inScope, type ProjectFile } from "../core/project";
import { sync } from "../sync/client.svelte";
import { hexBytes, tellSigns } from "./capture.svelte";
import { deviceIps, doPlan, jobs, known, PLANS, Skip, type Call } from "./jobs.svelte";
import { learnTraffic, onProjectNetwork, settled } from "./knowledge.svelte";
import { logger } from "./log";
import { tookDevices } from "./netactions.svelte";
import { unattended } from "./runs.svelte";
import { app, type Discovery, type NetworkInfo } from "./state.svelte";

const SENT = "fluidnettest.agentjobs";
const hour = 3_600_000;

interface Answer extends Call {
  result?: unknown;
  error?: string;
}
interface Waiting {
  seq: number;
  project: string;
  job: string;
  at: number;
}

/** This device's time zone for the next three years, as [from, minutes ahead of UTC]. */
export function offsets(now = Date.now(), ahead = (t: number) => -new Date(t).getTimezoneOffset()): [number, number][] {
  const out: [number, number][] = [[0, ahead(now)]], start = Math.floor(now / hour) * hour;
  for (let t = start; t < start + 1096 * 24 * hour; t += 24 * hour) {
    if (ahead(t + 24 * hour) === out.at(-1)![1]) continue;
    let h = t;
    while (ahead(h) === out.at(-1)![1]) h += hour;
    out.push([h, ahead(h)]);
  }
  return out;
}

class AgentJobs {
  /** Why your Agent isn't running a job: "project|job" to a sentence. */
  why = $state<Record<string, string>>({});
  private busy = false;
  private net: { at: number; info: NetworkInfo | null } = { at: 0, info: null };

  private async api<T>(method: string, path: string, body?: unknown): Promise<T> {
    const s = sync.saved!;
    const r = await fetch(`${s.server}/api/v1/agent/${path}`, { method, headers: { authorization: `Bearer ${s.token}`, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const data = await r.json().catch(() => ({}));
    // A server from before 0.10 has no such address.
    if (!r.ok) throw new Error((data as { error?: string }).error ?? (r.status === 404 || r.status === 405 ? "Update your server, so your Agent can run schedules." : `The Agent answered ${r.status}.`));
    return data as T;
  }
  private async network() {
    if (Date.now() - this.net.at > 10 * 60_000) this.net = { at: Date.now(), info: await runTool<NetworkInfo>("network_info", {}, true).catch(() => null) };
    return this.net.info;
  }

  private async plan(project: string, p: ProjectFile) {
    const mine = heldBack(p) ? [] : runningJobs(p).filter((j) => ruleOf(p, j.id).where === "agent");
    const out: object[] = [], why: Record<string, string> = {};
    if (!mine.length) return { out, why, net: undefined };
    const net = await this.network(), here = onProjectNetwork(p, net), a = buildAtlas(p);
    for (const { id } of mine) {
      const c = ruleOf(p, id);
      try {
        let calls: Call[], local = LOCAL.includes(id);
        if (local && id !== "ping" && !here) throw new Skip(net ? "Your Agent isn't on this project's network, so it can't run this. Choose This device instead." : "Your Agent can't see its own network.");
        if (id === "devices") {
          if (!net?.cidr || !inScope(p.scope, net.cidr)) throw new Skip("Run Find devices once yourself, so this network is in the project's scope.");
          calls = [{ tool: "discover", args: { targets: net.cidr } }];
        } else if (id === "traffic") calls = [{ tool: "capture", args: {} }];
        else {
          calls = PLANS[id](project, p, a, here);
          if (id === "ping") local = here && deviceIps(p).length > 0;
        }
        out.push({ id, mode: c.mode, at: c.at, days: c.days, mins: c.mode === "always" ? 30 : c.mins, since: c.since ?? 0, local, calls });
      } catch (e) {
        why[`${project}|${id}`] = e instanceof Error ? e.message : String(e);
      }
    }
    return { out, why, net: here && net ? { gateway: net.gateway, mac: net.gateway_mac ?? "" } : undefined };
  }

  /** Sends what changed in the schedules, and takes in what the Agent found. */
  async tick() {
    if (this.busy || !app.loaded) return;
    this.busy = true;
    try {
      const s = sync.saved, why: Record<string, string> = {};
      const key = s ? `${s.server}|${s.user}` : "";
      const all = JSON.parse(localStorage.getItem(SENT) ?? "{}") as Record<string, Record<string, string>>;
      const sent = all[key] ?? {}, now: Record<string, string> = { ...sent };
      for (const p of app.projects) {
        const project = app.idOf(p);
        if (app.temp && project === app.projectId) continue;
        if (!s) {
          for (const j of runningJobs(p)) if (ruleOf(p, j.id).where === "agent") why[`${project}|${j.id}`] = "Sign in to your Agent in Settings to run this.";
          continue;
        }
        const plan = await this.plan(project, p);
        Object.assign(why, plan.why);
        if (!plan.out.length && !sent[project]) continue;
        const until = p.intelRoe?.to ? Date.parse(`${p.intelRoe.to.slice(0, 10)}T23:59:59`) : undefined;
        const body = { project, until, offsets: offsets(), net: plan.net, jobs: plan.out }, text = JSON.stringify(body);
        const mark = plan.out.length ? await digest(text) : "off";
        if (sent[project] === mark) continue;
        try {
          await this.api("PUT", "jobs", body);
          now[project] = mark;
        } catch (e) {
          const m = e instanceof Error ? e.message : String(e);
          for (const j of plan.out as { id: string }[]) why[`${project}|${j.id}`] = m;
        }
      }
      if (s) {
        // Projects deleted here are forgotten there too.
        const ids = app.projects.map((p) => app.idOf(p));
        for (const project of Object.keys(sent)) if (!ids.includes(project)) await this.api("DELETE", `jobs/${encodeURIComponent(project)}`).then(() => delete now[project]).catch(() => {});
        localStorage.setItem(SENT, JSON.stringify({ ...all, [key]: now }));
      }
      this.why = why;
      if (s && Object.keys(now).length) await this.take();
    } catch (e) {
      logger.info("agent schedules", { message: String(e) });
    } finally {
      this.busy = false;
    }
  }

  private async take() {
    const { results } = await this.api<{ results: Waiting[] }>("GET", "results");
    for (const w of results) {
      if (!app.projects.some((p) => app.idOf(p) === w.project)) continue; // another device's
      const r = await this.api<{ ended: number; calls: Answer[] }>("GET", `results/${w.seq}`);
      try {
        await this.save(w, r.ended, r.calls);
      } catch (e) {
        logger.error("agent answer not saved", { job: w.job, message: String(e) });
      }
      await this.api("DELETE", `results/${w.seq}`);
    }
  }

  /** Saves the answers of one run on the Agent, as if it had run here at that time. */
  async save({ project, job, at }: Omit<Waiting, "seq">, ended: number, calls: Answer[]) {
    const p = app.projects.find((x) => app.idOf(x) === project)!, before = known(p), when = { at, ended };
    const get = (c: Answer) => {
      if (c.error !== undefined) throw new Error(c.error);
      return c.result;
    };
    const mark = `${project}|${job}`;
    unattended.add(mark);
    try {
      if (job === "devices") {
        const targets = String(calls[0].args.targets);
        const r = await app.record({ tool: "devices", target: targets, args: { range: targets } }, async () => get(calls[0]) as Pick<Discovery, "scanned"> & { targets: string; devices: Discovery["list"] }, (x) => `${x.devices.length} device${x.devices.length === 1 ? "" : "s"}`, { project, ...when });
        if (r) tookDevices(project, r, ended);
      } else if (job === "traffic") {
        const x = await app.record({ tool: "capture", target: "" }, async () => {
          const c = get(calls[0]) as { link: number; count: number; frames: { t: number; len: number; data: string }[]; net: NetworkInfo };
          const packets: Packet[] = c.frames.map((f, i) => decode({ time: f.t, link: c.link, data: hexBytes(f.data), len: f.len }, i + 1, c.frames[0].t));
          return { count: c.count, signs: learnTraffic(project, packets, true, c.net) };
        }, (r) => `${r.count} packets captured, ${r.signs.length} new sign${r.signs.length === 1 ? "" : "s"} of unusual traffic`, { project, ...when, save: () => null });
        if (x) tellSigns(project, x.signs, ruleOf(p, job).tell);
      } else {
        const answers = new Map(calls.map((c) => [JSON.stringify([c.tool, c.args]), c]));
        await doPlan(project, calls, async (tool, args) => get(answers.get(JSON.stringify([tool, args]))!), when);
      }
      await settled();
    } finally {
      unattended.delete(mark);
    }
    app.edit(project, (x) => {
      const j = x.jobs?.find((y) => y.id === job);
      if (j) j.last = Math.max(j.last ?? 0, at);
      else x.jobs = [...(x.jobs ?? []), { id: job, last: at }];
    });
    jobs.told(job, project, before);
  }
}
async function digest(text: string) {
  const b = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return [...b.slice(0, 12)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
export const agentJobs = new AgentJobs();
