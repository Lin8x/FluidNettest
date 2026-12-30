// Runs what is scheduled (core/jobs.ts decides when) while the app is open, and on Android also
// when the system wakes it. Every job uses the same tools, scope and rules as a run by hand, and
// never asks anything: what would need a question is left out.

import { runTool } from "../core/api";
import { buildAtlas, INTERNET, possible, type Atlas } from "../core/atlas";
import { addressesOf } from "../core/devices";
import { cleanTarget, readFacts, saveFacts, sourceOf, type FactCheck } from "../core/facts";
import { rootDomain } from "../core/intel";
import { dueJobs, heldBack, jobOf, LOCAL, ruleOf, useOf } from "../core/jobs";
import { inScope, uid, type FindingRec, type ProjectFile } from "../core/project";
import { html } from "../core/report";
import { speedTest, hasAgent } from "../core/speed";
import { atlas } from "./atlas.svelte";
import { agentJobs } from "./agentjobs.svelte";
import { canCapture, captureAndCheck, tell, tellSigns, watch } from "./capture.svelte";
import { keepFiles } from "./files.svelte";
import { connOf } from "./hosts";
import { intel } from "./intel.svelte";
import { onProjectNetwork, settled } from "./knowledge.svelte";
import { lockUi } from "./lock.svelte";
import { logger } from "./log";
import { radio } from "./mobile";
import { reportMap } from "./mapexport";
import { PRESETS } from "./nav";
import { findDevices } from "./netactions.svelte";
import { listRuns, unattended } from "./runs.svelte";
import { app } from "./state.svelte";

const KEY = "fluidnettest.device";
/** Which device this is, for schedules that say "this device". */
export function deviceId(): string {
  let id = localStorage.getItem(KEY);
  if (!id) localStorage.setItem(KEY, (id = uid()));
  return id;
}
const home = (project: string) => app.projects.find((p) => app.idOf(p) === project);
export class Skip extends Error {}
const isMain = (project: string) => project === app.projectId;

/** Addresses of the project's devices that may be tested. */
export const deviceIps = (p: ProjectFile) => (p.devices ?? []).map((d) => d.ip).filter((ip) => inScope(p.scope, ip));
const sites = (p: ProjectFile, a: Atlas) => a.items.filter((n) => (n.kind === "site" || n.kind === "domain") && !n.lead && !n.gone && inScope(p.scope, n.name)).map((n) => n.name);
const need = <T>(list: T[], why: string) => {
  if (!list.length) throw new Skip(why);
  return list;
};
const NO_DEVICES = "No devices in this project's scope yet. Find devices first.";
const NO_SITES = "No website in this project's scope yet.";
const count = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** Asks the engine, or looks up what the Agent answered earlier. */
export type Ask = (tool: string, args: Record<string, unknown>) => Promise<unknown>;
/** When the Agent did it. Empty for work done now. */
export interface When {
  at?: number;
  ended?: number;
}
export interface Call {
  tool: string;
  args: Record<string, unknown>;
}

/** Asks a tool about several things as one run in History, and saves each answer. */
async function each(project: string, tool: string, engine: string, targets: string[], args: (t: string) => Record<string, unknown>, ask: Ask = runTool, when: When = {}): Promise<{ target: string; checks: FactCheck[] }[]> {
  const out: { target: string; checks: FactCheck[] }[] = [];
  await app.record({ tool, target: targets.length === 1 ? targets[0] : count(targets.length, "target") }, async () => {
    let failed = "";
    for (let i = 0; i < targets.length; i += 4)
      await Promise.all(targets.slice(i, i + 4).map(async (t) => {
        try {
          const found = readFacts(tool, args(t), await ask(engine, args(t)));
          app.edit(project, (p) => (p.toolFacts = saveFacts(p.toolFacts ?? [], tool, found, when.ended)));
          out.push({ target: t, checks: found.flatMap((f) => f.checks ?? []) });
        } catch (e) {
          failed = e instanceof Error ? e.message : String(e);
        }
      }));
    if (!out.length && failed) throw new Error(failed);
    return null;
  }, () => `${out.length} of ${targets.length} answered`, { project, ...when });
  return out;
}

const web = async (project: string, names: string[]) => [...(await each(project, "web", "http_review", names, (n) => ({ url: `https://${n}` }))), ...(await each(project, "tls", "tls", names, (n) => ({ host: n, port: 443 })))];

/** Tests open findings again. What isn't seen anymore waits for someone to confirm it's fixed. */
async function recheck(project: string, p: ProjectFile) {
  const open = p.findings.filter((f) => f.status === "open" && f.target && inScope(p.scope, f.target));
  const by = (re: RegExp) => open.filter((f) => re.test(f.source)), names = (fs: FindingRec[]) => [...new Set(fs.map((f) => cleanTarget(f.target)))];
  const seen = new Set<string>(), asked = new Set<string>();
  const note = (rows: { target: string; checks: FactCheck[] }[], fam: string) => {
    for (const r of rows) {
      asked.add(`${fam}|${cleanTarget(r.target)}`);
      for (const c of r.checks) seen.add(`${c.id}|${cleanTarget(r.target)}`);
    }
  };
  const local = onProjectNetwork(p), ports = by(/^port\.\d+$/).filter((f) => local || !/^(10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(cleanTarget(f.target)));
  need([...ports, ...by(/^(http|tls|mail|dns)\./)], "No open finding can be tested again by itself.");
  if (ports.length) {
    const targets = names(ports), rows = await app.run<{ ip: string; host: string; port: number }[]>("ports", { targets, ports: [...new Set(ports.map((f) => f.source.slice(5)))].join(","), banners: false, timeout_ms: 1500, parallel: 64 }, targets, undefined, { project });
    if (rows) for (const t of targets) {
      asked.add(`port|${t}`);
      for (const r of rows) if ([r.ip, r.host].map(cleanTarget).includes(t)) seen.add(`port.${r.port}|${t}`);
    }
  }
  const h = names(by(/^http\./)), t = names(by(/^tls\./)), d = names(by(/^(mail|dns)\./));
  if (h.length) note(await each(project, "web", "http_review", h, (n) => ({ url: `https://${n}` })), "http");
  if (t.length) note(await each(project, "tls", "tls", t, (n) => ({ host: n, port: 443 })), "tls");
  if (d.length) note(await each(project, "domain", "domain", d, (n) => ({ domain: n })), "mail");
  let gone = 0;
  app.edit(project, (x) => {
    for (const f of x.findings) {
      const at = cleanTarget(f.target), fam = f.source.split(".")[0].replace("dns", "mail");
      if (f.status !== "open" || !asked.has(`${fam}|${at}`)) continue;
      if (seen.has(`${f.source}|${at}`)) delete f.gone;
      else if (!f.gone) ((f.gone = Date.now()), gone++);
    }
  });
  return gone ? `${count(gone, "finding")} may be fixed. Confirm ${gone === 1 ? "it" : "them"} in Findings` : "";
}

/** The tool calls of the jobs your Agent can also run while the app is closed (agentjobs.svelte.ts). */
export const PLANS: Record<string, (project: string, p: ProjectFile, a: Atlas, local: boolean) => Call[]> = {
  scan(_, p) {
    const targets = need(deviceIps(p), NO_DEVICES), q = PRESETS[0];
    return [{ tool: "ports", args: { targets, ports: q.ports, banners: true, timeout_ms: q.timeout, parallel: q.parallel } }];
  },
  trace(project, p) {
    const last = listRuns(project).find((r) => r.tool === "trace" && r.target && inScope(p.scope, r.target))?.target ?? rootDomain(p);
    if (!last || !inScope(p.scope, last)) throw new Skip("Run Traceroute once, so it knows where to.");
    return [{ tool: "traceroute", args: { host: last, probes: 3 } }];
  },
  ping(_, p, a, local) {
    const port = new Map(a.items.map((n) => [n.ip ?? n.name, Number(n.from.flatMap((f) => f.list).find(([k, v]) => k === "Open ports" && /^\d/.test(v))?.[1].match(/^\d+/)?.[0] ?? 443)]));
    return need([...(local ? deviceIps(p) : []), ...sites(p, a)], NO_DEVICES).map((host) => ({ tool: "ping", args: { host, port: port.get(host) ?? 443, count: 3 } }));
  },
  cve(project, p) {
    const services = need([...(isMain(project) ? app.scans.flatMap((s) => s.rows.filter((x) => x.banner).map((x) => ({ host: x.ip || x.host, port: x.port, banner: x.banner! }))) : []), ...(p.devices ?? []).flatMap((d) => (d.services ?? []).map((s) => ({ host: d.ip, port: 0, banner: s }))), ...(p.toolFacts ?? []).filter((f) => f.tool === "scan").flatMap((f) => f.list.filter(([k]) => k === "Software").flatMap(([, v]) => v.split(", ").map((banner) => ({ host: f.target, port: 0, banner }))))], "No versions to compare yet. Run a port scan first.");
    return [{ tool: "vuln_match", args: { services } }];
  },
  web(_, p, a) {
    const names = need(sites(p, a), NO_SITES).slice(0, 40);
    return [...names.map((n) => ({ tool: "http_review", args: { url: `https://${n}` } })), ...names.map((n) => ({ tool: "tls", args: { host: n, port: 443 } }))];
  },
  domain(_, p) {
    const d = rootDomain(p);
    if (!d) throw new Skip("Add the client's domain to the scope first.");
    return [{ tool: "domain", args: { domain: d } }, { tool: "dns", args: { name: d, types: ["A", "AAAA", "MX", "TXT", "NS"] } }];
  },
};
interface Hops {
  host: string;
  ip: string;
  reached: boolean;
  hops: { ttl: number; ip: string | null; times: (number | null)[] }[];
}
const FACTS: Record<string, string> = { ping: "ping", http_review: "web", tls: "tls", domain: "domain", dns: "dns" };
/** Does a plan's calls and saves what they found, now or from the Agent's answers. */
export async function doPlan(project: string, calls: Call[], ask: Ask = runTool, when: When = {}) {
  const opts = { project, ...when };
  for (const tool of new Set(calls.map((c) => c.tool))) {
    const mine = calls.filter((c) => c.tool === tool), args = mine[0].args;
    if (FACTS[tool]) {
      const by = new Map(mine.map((c) => [String(c.args.host ?? c.args.domain ?? c.args.name ?? String(c.args.url).replace(/^https?:\/\//, "")), c.args]));
      await each(project, FACTS[tool], tool, [...by.keys()], (t) => by.get(t)!, ask, when);
    } else if (tool === "ports") {
      const targets = args.targets as string[];
      await app.record({ tool: "scan", target: targets.slice(0, 3).join(", ") + (targets.length > 3 ? "…" : ""), args: { target: targets.join(", "), preset: PRESETS[0].id } }, () => ask(tool, args) as Promise<unknown[]>, (r) => count(r.length, "open port"), opts);
    } else if (tool === "vuln_match") {
      await app.record({ tool: "cve", target: count((args.services as unknown[]).length, "version") }, () => ask(tool, args) as Promise<{ matches: unknown[] }>, (x) => (x.matches.length === 1 ? "1 match" : `${x.matches.length} matches`), opts);
    } else if (tool === "traceroute") {
      const host = String(args.host);
      await app.record({ tool: "trace", target: host, args: { host } }, async () => {
        const t = (await ask(tool, args)) as Hops;
        const rows = t.hops.map((h) => {
          const got = h.times.filter((x): x is number => x !== null);
          return { ttl: h.ttl, ip: h.ip, sent: h.times.length, got: got.length, last: got.at(-1) ?? null, best: got.length ? Math.min(...got) : null, worst: got.length ? Math.max(...got) : null, sum: got.reduce((x, y) => x + y, 0) };
        });
        return { host, ip: t.ip, reached: t.reached, runs: 1, rows };
      }, (s) => `${count(s.rows.length, "hop")}${s.reached ? "" : " · didn't reach it"}`, opts);
    }
  }
}

/** What each job does. Returns a line to tell, when the changes below don't say it. */
const WORK: Record<string, (project: string, p: ProjectFile, a: Atlas) => Promise<string | void>> = {
  async devices(project, p) {
    if (!app.net?.cidr || !inScope(p.scope, app.net.cidr)) throw new Skip("Run Find devices once yourself, so this network is in the project's scope.");
    await findDevices(app.net.cidr, project, true);
  },
  async wifi(project) {
    await app.record({ tool: "wifi", target: "" }, () => radio<unknown[]>("wifi_scan"), (l) => count(l.length, "access point"), { project });
  },
  async chan(project) {
    await app.record({ tool: "chan", target: "" }, () => radio<unknown[]>("wifi_scan"), (l) => count(l.length, "network"), { project });
  },
  async bt(project) {
    await app.record({ tool: "bt", target: "", args: { seconds: 10 } }, () => radio<unknown[]>("bt_scan", { seconds: 10 }), (l) => count(l.length, "device"), { project });
  },
  async speed(project) {
    if (!hasAgent()) throw new Skip("The speed test needs an Agent.");
    const f = (x: number) => (x >= 100 ? x.toFixed(0) : x.toFixed(1));
    await app.record({ tool: "speed", target: "" }, () => speedTest(), (x) => `↓ ${f(x.down)} · ↑ ${f(x.up)} Mbit/s · ${Math.round(x.ping)} ms`, { project });
  },
  async leak(project) {
    await app.run<{ checks: { title: string }[] }>("leak_test", {}, [], (x) => x.checks[0]?.title ?? "Done", { project, log: { tool: "leak", target: "" } });
  },
  async traffic(project, p) {
    if (!canCapture()) throw new Skip("This device can't capture traffic without an Agent.");
    if (watch.on) return;
    const until = Date.now() + ruleOf(p, "traffic").mins * 60_000;
    const { signs } = await captureAndCheck(project, () => Date.now() > until);
    tellSigns(project, signs, ruleOf(p, "traffic").tell);
  },
  recheck,
  async signin(project, p) {
    const targets = deviceIps(p), hosts = p.hosts.filter((h) => inScope(p.scope, h.address));
    need([...targets, ...hosts], NO_DEVICES);
    if (targets.length) await app.run<{ hits: { password?: string }[] }>("default_creds", { targets }, targets, (x) => (x.hits.length ? `${count(x.hits.length, "factory login")} work${x.hits.length === 1 ? "s" : ""}` : "No factory logins work"), { project, log: { tool: "defcreds", target: count(targets.length, "device") }, save: (x) => ({ ...x, hits: x.hits.map(({ password: _, ...h }) => h) }) });
    // Only hosts whose key was accepted by hand: nobody is here to check a new one.
    for (const h of hosts.filter((x) => x.fingerprint)) await app.run<{ grade: string }>("audit_server", { via: "ssh", ...(await connOf(h)) }, [h.address], (r) => `Grade ${r.grade}`, { project, log: { tool: "audit", target: h.name || h.address, args: { kind: "server", hostId: h.id } } });
  },
  social: (project) => intel.start(["social"], project),
  people: (project) => intel.start(["people"], project),
  footprint: (project) => intel.start(["footprint"], project),
  exposure: (project) => intel.start(["exposure"], project),
  async report(project, p) {
    const name = `${p.name.replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "") || "report"}-${new Date().toISOString().slice(0, 10)}.html`;
    const [f] = await keepFiles("report", [new File([html($state.snapshot(p) as ProjectFile, await reportMap($state.snapshot(p) as ProjectFile))], name, { type: "text/html" })]);
    if (f) app.edit(project, (x) => (x.files = [...(x.files ?? []).filter((y) => y.item !== "report" || y.name !== f.name), f]));
    return "A new report is ready in Scope and report";
  },
};

/** What the project knows, to say afterwards what a job changed. */
export function known(p: ProjectFile) {
  const a = buildAtlas(p);
  return { a, items: new Set(a.items.map((n) => n.id)), bad: new Set(possible(p, a).map((x) => x.id)), facts: new Map((p.toolFacts ?? []).map((f) => [f.id, f.list.filter(([k]) => k !== "Answers" && k !== "Speed to your Agent").map(([k, v]) => `${k}=${v}`).join("\n")])) };
}
function news(before: ReturnType<typeof known>, after: ReturnType<typeof known>, only: string): string {
  const items = [...after.items].filter((x) => x !== INTERNET && !before.items.has(x)).length, bad = [...after.bad].filter((x) => !before.bad.has(x)).length, changed = [...after.facts].filter(([k, v]) => before.facts.has(k) && before.facts.get(k) !== v).length;
  return [bad && `${count(bad, "new problem")}`, only === "all" && items && `${count(items, "new item")}`, only === "all" && changed && `${count(changed, "change")}`].filter(Boolean).join(", ");
}

class JobsUi {
  /** What is running: "project|job". */
  busy = $state<string[]>([]);
  private queue: Promise<unknown> = Promise.resolve();

  running = (id: string, project = app.projectId) => this.busy.includes(`${project}|${id}`);

  /** Runs a job now. By hand, it says why when it can't. */
  run(id: string, project = app.projectId, byHand = true): Promise<void> {
    const key = `${project}|${id}`;
    if (this.busy.includes(key)) return Promise.resolve();
    this.busy = [...this.busy, key];
    const work = () => this.work(id, project, byHand).finally(() => (this.busy = this.busy.filter((x) => x !== key)));
    // A capture takes minutes and only listens, so nothing waits for it.
    if (id === "traffic") return work();
    return (this.queue = this.queue.then(work)) as Promise<void>;
  }
  private async work(id: string, project: string, byHand: boolean) {
    const p = home(project), job = jobOf(id)!;
    if (!p) return;
    if (!byHand) unattended.add(`${project}|${id}`);
    const before = known(p), say = (text: string) => byHand && app.toast(`${job.label}: ${text}`, "error");
    let line: string | void = "";
    try {
      const held = heldBack(p);
      if (held) throw new Skip(held);
      if (LOCAL.includes(id) && id !== "recheck" && id !== "ping") {
        await app.refreshNetwork(false);
        if (!onProjectNetwork(p) && !(byHand && id === "devices" && !(p.toolFacts ?? []).some((f) => f.tool === "net"))) throw new Skip((p.toolFacts ?? []).some((f) => f.tool === "net") ? "This device isn't on this project's network now." : "Run Find devices once on this project's network first.");
      }
      if (byHand) app.toast(`${job.label} is running. Results land in ${id === "report" ? "Scope and report" : "Everything"}.`);
      line = PLANS[id] ? await doPlan(project, PLANS[id](project, p, before.a, onProjectNetwork(p))) : await WORK[id](project, p, before.a);
      await settled();
    } catch (e) {
      if (!(e instanceof Skip)) logger.error("scheduled job failed", { id, message: String(e) });
      say(e instanceof Error ? e.message : String(e));
      // Not on the network yet: tried again as soon as it is, without counting as done.
      if (e instanceof Skip && !byHand) return;
    } finally {
      unattended.delete(`${project}|${id}`);
    }
    app.edit(project, (x) => {
      const j = (x.jobs ??= []).find((y) => y.id === id);
      if (j) j.last = Date.now();
      else if (!byHand || useOf(x, id) !== "off") x.jobs = [...x.jobs, { id, last: Date.now() }];
    });
    if (!byHand) this.told(id, project, before, line || "");
  }
  /** Says what changed after a job nobody was watching. */
  told(id: string, project: string, before: ReturnType<typeof known>, line = "") {
    const now = home(project), only = now ? ruleOf(now, id).tell : "none";
    if (!now || only === "none") return;
    const what = line || (id === "traffic" ? "" : news(before, known(now), only));
    if (what) tell(project, `${isMain(project) ? "" : `${now.name}, `}${jobOf(id)!.label}: ${what}`, () => this.show(id));
  }
  private show(id: string) {
    if (id === "recheck") return app.go("findings");
    if (id === "report") return app.go("engagement");
    app.intelSub = "timeline";
    app.go("intel");
  }

  /** Starts what is due in every project. */
  async tick() {
    if (!app.loaded || lockUi.locked) return;
    void agentJobs.tick();
    const me = deviceId(), work: Promise<void>[] = [];
    for (const p of app.projects) {
      const project = app.idOf(p);
      if ((app.temp && isMain(project)) || heldBack(p) || !p.jobs?.length) continue;
      const c = ruleOf(p, "traffic");
      if (useOf(p, "traffic") !== "off" && c.mode === "always" && c.where === "here" && c.device === me && !watch.on && canCapture() && Date.now() - this.tried > 300_000) {
        this.tried = Date.now();
        await app.refreshNetwork(false);
        if (onProjectNetwork(p)) void watch.start(project);
      }
      for (const id of dueJobs(p, me)) work.push(this.run(id, project, false));
    }
    await Promise.all(work);
  }
  private tried = 0;

  start() {
    const first = setTimeout(() => void this.tick(), 15_000), timer = setInterval(() => void this.tick(), 60_000);
    return () => (clearTimeout(first), clearInterval(timer));
  }
}
export const jobs = new JobsUi();
