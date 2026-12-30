// Intel in the app: runs playbooks of collectors through the gate, and turns their answers into
// entities with provenance. Every run is logged in the project, allowed or not.

import { secrets } from "../backup/env";
import { linkWord as I_WORD } from "../core/atlas";
import * as I from "../core/intel";
import { readFileDetails, type FileDetails } from "../core/filemeta";
import { hostOf, parseIp, sha256, uid, type ProjectFile } from "../core/project";
import type { RunRecord } from "./runs.svelte";
import { atlas } from "./atlas.svelte";
import { keepFiles } from "./files.svelte";
import type { FileRec } from "../core/files";
import { app } from "./state.svelte";

export type StepState = "done" | "skip" | "fail" | "run" | "wait";
export interface Step {
  id: string;
  text: string;
  state: StepState;
  note: string;
}
export interface Run {
  id: string;
  /** The project it was started in. */
  project: string;
  playbook: string;
  title: string;
  steps: Step[];
  /** What it found that wasn't there before (Intel entities). */
  found?: string[];
  done: boolean;
  /** Set when it's an earlier run opened from History. */
  from?: number;
}

export const PLAYBOOKS = [
  { id: "social", title: "Social and online accounts", text: "Company pages, staff work profiles and look-alikes", icon: "account" },
  { id: "people", title: "Staff and roles", text: "Team pages, work email and documents", icon: "person" },
  { id: "footprint", title: "Domain footprint", text: "DNS, certificates and who runs what", icon: "globe" },
  { id: "exposure", title: "Known breaches", text: "Work addresses that were in a public breach", icon: "shield" },
] as const;

export const COLLECTORS: { name: string; text: string; mode: I.Mode; tech: string; tool?: string }[] = [
  { name: "DNS", text: "A, AAAA, MX, TXT, NS and CAA for in-scope names", mode: "passive", tech: "T1590.002", tool: "dns" },
  { name: "Certificate transparency", text: "Names on public certificates: subdomains and other domains", mode: "passive", tech: "T1596.003", tool: "intel_ct" },
  { name: "RDAP", text: "Registrar, dates and contacts for domains and networks", mode: "passive", tech: "T1596.002", tool: "rdap" },
  { name: "Website crawl", text: "Pages, addresses, technologies and linked files on in-scope sites", mode: "active", tech: "T1594", tool: "intel_crawl" },
  { name: "Document metadata", text: "Authors, usernames, software and dates in PDF and Office files", mode: "active", tech: "T1591.002", tool: "intel_doc_meta" },
  { name: "Email pattern", text: "The address format from known addresses; results are marked inferred", mode: "passive", tech: "T1589.002", tool: "intel_email_pattern" },
  { name: "Breach exposure", text: "In-scope addresses in known breaches. Never fetches passwords", mode: "passive", tech: "T1589.001", tool: "intel_breach" },
  { name: "Manual capture", text: "Save what you looked at yourself: address, text, file. Hashed on save", mode: "manual", tech: "T1593.001" },
];

const HIBP = ["intel:hibp", "key"] as const;
export const breachKey = {
  get: () => secrets.get(...HIBP),
  set: (v: string) => secrets.set(...HIBP, v),
};

export interface Capture {
  /** An entity that's already there, or a type and a name for a new one. */
  about?: string;
  type?: I.EntityType;
  label?: string;
  sub?: string;
  facts?: [string, string][];
  url: string;
  text: string;
  key?: string;
  grade: string;
  verified: boolean;
  files?: File[];
  /** The item it belongs to, and what the line says. */
  owner?: string;
  link?: string;
  personal?: boolean;
}
type PlaybookId = (typeof PLAYBOOKS)[number]["id"];
const STOPPED = Symbol("stopped");

class IntelUi {
  run = $state<Run | null>(null);
  sheet = $state<null | "roe" | "capture" | "source" | "scope" | "finding" | "key">(null);
  sheetArg = $state<string | null>(null);

  get p(): ProjectFile {
    return I.ensureIntel(app.project);
  }

  /** Where a playbook works: the project it was started in, even when you open another one. */
  private get projectId(): string {
    return this.run && !this.run.done ? this.run.project : app.projectId;
  }
  private home: ProjectFile | null = null;
  private get at(): ProjectFile {
    const id = this.projectId;
    const found = app.projects.find((p) => app.idOf(p) === id);
    // Deleted meanwhile: finish on the copy that is gone, never in another project.
    if (found || !this.home || id === app.projectId) this.home = found ?? app.project;
    return I.ensureIntel(this.home);
  }

  /** Selects an entity wherever Everything and the Map show it. */
  open(id: string | null) {
    atlas.select(id ? (atlas.get(`e:${id}`)?.id ?? null) : null);
  }

  /** Shows an earlier run's steps in Collect. What it found is in the project already. */
  showPast(run: RunRecord, result: Pick<Run, "title" | "steps"> | null) {
    if (this.run && !this.run.done) return app.toast("Intel is running. Wait for it to end to open an earlier run.", "error");
    app.intelSub = "collect";
    this.run = { id: run.id, project: run.project, playbook: String(run.args.playbook ?? ""), title: result?.title ?? run.target, steps: result?.steps ?? [{ id: run.id, text: run.summary, state: run.status === "fail" ? "fail" : "skip", note: "" }], done: true, from: run.started };
  }

  /** Checks the gate, logs a refusal, and turns an outside-scope target into a lead. */
  private allowed(r: I.Request, collector: string, step: Step): boolean {
    const d = I.gate(this.at, r);
    if (!d.allowed) {
      step.state = "skip";
      step.note = d.reason;
      I.log(this.at, collector, r.target || r.person || "", d.reason, false);
    }
    return d.allowed;
  }

  private step(text: string): Step {
    if (this.stopping) throw STOPPED;
    const s: Step = { id: uid(), text, state: "run", note: "" };
    this.run!.steps.push(s);
    return this.run!.steps[this.run!.steps.length - 1];
  }

  private async source(collector: string, name: string, url: string, mode: I.Mode, answer: unknown, p = this.at) {
    return I.addSource(p, { name, url, collector, mode, grade: I.gradeFor(collector), copy: typeof answer === "string" ? answer : JSON.stringify(answer, null, 1) });
  }

  private stopping = false;
  /** Pages read in this run, so two playbooks don't read the same site twice. */
  private crawled = new Map<string, { pages: I.PageFacts[]; src: I.IntelSource }>();
  stop() {
    this.stopping = true;
  }

  /** Runs one or more playbooks, in order, for a project. */
  async start(ids: PlaybookId[], project = app.projectId) {
    if (this.run && !this.run.done) return;
    const list = PLAYBOOKS.filter((x) => ids.includes(x.id)), playbook = list.map((x) => x.id).join(",");
    const title = list.length > 1 ? "Collecting everything" : list[0].title;
    this.stopping = false;
    this.crawled.clear();
    this.run = { id: uid(), project, playbook, title, steps: [], done: false };
    const root = I.rootDomain(this.at), had = new Set((this.at.intelEntities ?? []).map((e) => e.id));
    const { run } = this;
    const log = { tool: "intel", target: root ? `${title}, ${root}` : title, args: { playbook } };
    // One run in History: what each step found is in the project, with its source.
    await app.record(log, async () => {
      for (const x of list) if (!this.stopping) await this.play(x.id, root, x.title);
      run.found = (this.at.intelEntities ?? []).filter((e) => !had.has(e.id)).map((e) => e.id);
      run.done = true;
      app.edit(run.project, () => {});
      return { title: run.title, steps: run.steps };
    }, ({ steps }) => `${steps.filter((x) => x.state === "done").length} steps ran, ${steps.filter((x) => x.state === "skip").length} skipped`, { project });
    run.done = true;
  }

  private async play(playbook: PlaybookId, root: string, title: string) {
    const from = this.run!.steps.length;
    try {
      if (!this.at.intelRoe) {
        const s = this.step("Collect rules");
        s.state = "skip";
        s.note = "Say what you're allowed to look for first.";
      } else if (!root) {
        const s = this.step("Scope");
        s.state = "skip";
        s.note = "Add the client's domain to the scope (for example *.example.com) first.";
      } else if (playbook === "footprint") await this.footprint(root);
      else if (playbook === "people") await this.people(root);
      else if (playbook === "social") await this.social(root);
      else await this.exposure(root);
    } catch (e) {
      if (e !== STOPPED) throw e;
    } finally {
      const mine = this.run!.steps.slice(from);
      for (const s of mine) if (s.state === "run") Object.assign(s, { state: "skip", note: "Stopped" });
      I.log(this.at, `Playbook: ${title}`, root, `${mine.filter((s) => s.state === "done").length} ran, ${mine.filter((s) => s.state === "skip").length} skipped`);
    }
  }

  /** The client's website pages: read once per run. */
  private async website(root: string) {
    const site = I.findEntity(this.at, "domain", `www.${root}`) ? `www.${root}` : (this.at.intelEntities ?? []).find((e) => e.type === "domain" && e.scope === "in" && /^www\./.test(e.label))?.label ?? root;
    const s = this.step(`Pages of ${site}`), have = this.crawled.get(site);
    if (!this.allowed({ mode: "active", category: "organization", target: site }, "Website crawl", s)) return null;
    let got = have;
    if (!got) {
      const url = `https://${site}/`;
      const r = await app.run<I.PageFacts[]>("intel_crawl", { url, pages: 20 }, [url], (x) => `${x.length} pages`, { project: this.projectId });
      if (!r) {
        this.fail(s);
        return null;
      }
      const src = await this.source("Website crawl", `Pages of ${site}`, url, "active", r.map((x) => ({ ...x, pages: x.pages.length })));
      I.addCrawl(this.at, r, src);
      this.crawled.set(site, (got = { pages: r, src }));
    }
    s.state = "done";
    s.note = `${got.pages.length} pages, ${new Set(got.pages.flatMap((x) => x.emails)).size} addresses, ${new Set(got.pages.flatMap((x) => x.documents)).size} files, ${new Set(got.pages.flatMap((x) => x.profiles)).size} linked accounts`;
    return got;
  }

  /** Accounts the client's own pages link to. Nothing is opened on the networks themselves. */
  private async social(root: string) {
    const got = await this.website(root);
    const linked = [...new Set(got?.pages.flatMap((x) => x.profiles) ?? [])];
    let s = this.step("Company pages");
    if (this.allowed({ mode: "passive", category: "organization" }, "Linked accounts", s)) {
      const n = linked.filter((x) => !I.isProfile(x)).length;
      s.state = "done";
      s.note = `${n} linked from the website`;
    }
    // Saved accounts with the company's name that its website doesn't mention.
    s = this.step("Look-alike pages using the company's name");
    if (this.allowed({ mode: "passive", category: "organization" }, "Look-alikes", s)) {
      const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, ""), names = [norm(root.split(".")[0]), norm(this.at.client ?? "")].filter((x) => x.length > 4);
      const org = got ? I.orgEntity(this.at, got.src) : null;
      const used = new Set((this.at.intelLinks ?? []).flatMap((l) => [l.a, l.b]));
      const odd = got && linked.length ? (this.at.intelEntities ?? []).filter((e) => e.type === "account" && !linked.includes(e.label) && !used.has(e.id) && names.some((x) => norm(I.handleOf(e.label)).includes(x))) : [];
      for (const e of odd) I.link(this.at, e, org!, "uses the name of", got!.src, { verified: false });
      s.state = "done";
      s.note = odd.length ? `${odd.length} to look at` : "None among the saved accounts";
    }
    const staff = (this.at.intelEntities ?? []).filter((e) => e.type === "person" && e.scope === "pin");
    s = this.step(`Work profiles of ${staff.length} ${staff.length === 1 ? "person" : "people"}`);
    if (this.allowed({ mode: "passive", category: "staffWork" }, "Work profiles", s)) {
      let n = 0;
      for (const e of staff) {
        const words = e.label.toLowerCase().replace(/^dr\.? /, "").split(/\s+/).filter((w) => w.length > 1);
        const url = words.length > 1 ? linked.find((x) => I.isProfile(x) && words.every((w) => I.handleOf(x).toLowerCase().includes(w))) : undefined;
        const acc = url && I.findEntity(this.at, "account", url);
        if (acc && got) (I.link(this.at, e, acc, "work profile", got.src, { verified: false }), n++);
      }
      s.state = "done";
      s.note = n ? `${n} linked from the website` : "None linked from the website. Find accounts looks further";
    }
    s = this.step("Personal accounts");
    s.state = "skip";
    const agreed = this.at.intelRoe!.categories.includes("staffPersonal") ? this.at.intelRoe!.consent.length : -1;
    s.note = agreed < 0 ? "Off in the rules" : agreed ? `${agreed} agreed. Save theirs by hand` : "Nobody has agreed in writing yet";
  }

  private async footprint(root: string) {
    const org = I.orgEntity(this.at, await this.source("Project", "The project's client and scope", "", "manual", { client: this.at.client || this.at.name, scope: this.at.scope }));
    // DNS
    let s = this.step(`DNS records for ${root}`);
    if (this.allowed({ mode: "passive", category: "infrastructure", target: root }, "DNS", s)) {
      const r = await app.run<{ type: string; records: { type: string; data: string }[] }[]>("dns", { name: root, types: ["A", "AAAA", "MX", "TXT", "NS", "CAA"] }, [root], (x) => `${x.reduce((n, a) => n + a.records.length, 0)} records`, { project: this.projectId });
      if (r) {
        const src = await this.source("DNS", `DNS records for ${root}`, `dns://${root}`, "passive", r);
        const d = I.upsert(this.at, "domain", root, src, [], { sub: "Main domain" });
        I.link(this.at, org, d, "owns", src, { verified: false });
        const recs = r.flatMap((a) => a.records);
        for (const rec of recs) {
          if (rec.type === "MX") d.facts.push({ key: "MX", value: rec.data, source: src.id });
          if (rec.type === "TXT") {
            d.facts.push({ key: "TXT", value: rec.data.slice(0, 300), source: src.id });
            if (/v=DMARC1|v=spf1/i.test(rec.data)) continue;
            const vendor = /^"?([a-z0-9-]+)-(?:site-)?verif(?:y|ication)=/i.exec(rec.data)?.[1];
            if (vendor) I.link(this.at, d, I.upsert(this.at, "org", vendor, src, [["Seen as", `Verification record on ${root}`]], { verified: false, sub: "Service the domain verified for" }), "verified for", src, { verified: false });
          }
          if (rec.type === "A" || rec.type === "AAAA") await this.address(rec.data, root, d, src);
        }
        if (recs.some((x) => x.type === "MX" && /outlook|protection\.outlook/i.test(x.data))) I.link(this.at, d, I.upsert(this.at, "tech", "Microsoft 365", src, [["Seen as", "MX record"]]), "mail", src);
        if (recs.some((x) => x.type === "MX" && /google|googlemail/i.test(x.data))) I.link(this.at, d, I.upsert(this.at, "tech", "Google Workspace", src, [["Seen as", "MX record"]]), "mail", src);
        s.state = "done";
        s.note = `${recs.length} records`;
      } else this.fail(s);
    }
    // Certificate transparency
    s = this.step("Certificate transparency");
    let names: string[] = [];
    if (this.allowed({ mode: "passive", category: "infrastructure", target: root }, "Certificate transparency", s)) {
      const r = await app.run<I.CtResult>("intel_ct", { q: root }, [], (x) => `${x.names.length} names`, { project: this.projectId });
      if (r) {
        const src = await this.source("Certificate transparency", `Certificate logs for ${root}`, `crt.sh %.${root}`, "passive", r);
        I.addCt(this.at, r, src);
        names = r.names.filter((n) => n !== root);
        s.state = "done";
        s.note = `${r.names.length} names, ${r.related.length} other domains on the same certificates`;
        for (const o of r.related.slice(0, 10)) {
          const lead = this.step(o);
          this.allowed({ mode: "passive", category: "infrastructure", target: o }, "Certificate transparency", lead);
          if (lead.state === "run") lead.state = "done";
        }
      } else this.fail(s);
    }
    // RDAP
    s = this.step(`RDAP for ${root}`);
    if (this.allowed({ mode: "passive", category: "infrastructure", target: root }, "RDAP", s)) {
      const r = await app.run<{ entities: [string, string][]; events: [string, string][]; handle: string }>("rdap", { q: root }, [], () => "Registration data", { project: this.projectId });
      if (r) {
        const src = await this.source("RDAP", `RDAP record for ${root}`, `rdap: domain/${root}`, "passive", r);
        const d = I.upsert(this.at, "domain", root, src);
        for (const [role, name] of r.entities ?? []) if (name) d.facts.push({ key: `Contact (${role})`, value: name, source: src.id });
        for (const [ev, at] of r.events ?? []) if (/registration/i.test(ev) && at) d.first = at.slice(0, 7) < d.first ? at.slice(0, 7) : d.first;
        s.state = "done";
        s.note = `${(r.entities ?? []).length} contacts`;
      } else this.fail(s);
    }
    // What the subdomains point to.
    for (const n of names.slice(0, 15)) {
      s = this.step(`Addresses of ${n}`);
      if (!this.allowed({ mode: "passive", category: "infrastructure", target: n }, "DNS", s)) continue;
      const r = await app.run<{ records: { type: string; data: string }[] }[]>("dns", { name: n, types: ["A", "AAAA"] }, [n], () => "Addresses", { project: this.projectId });
      if (!r) {
        this.fail(s);
        continue;
      }
      const src = await this.source("DNS", `Addresses of ${n}`, `dns://${n}`, "passive", r);
      const d = I.upsert(this.at, "domain", n, src);
      const ips = r.flatMap((a) => a.records).filter((x) => x.type === "A" || x.type === "AAAA");
      for (const ip of ips) await this.address(ip.data, n, d, src);
      s.state = "done";
      s.note = ips.length ? ips.map((x) => x.data).join(", ") : "No addresses";
    }
  }

  private async address(ip: string, via: string, from: I.IntelEntity, src: I.IntelSource) {
    const e = I.upsert(this.at, "ip", ip, src, [["Name", via]], { via });
    e.scope = I.scopeOf(this.at, e);
    I.link(this.at, from, e, "resolves to", src);
    if (e.facts.some((f) => f.key === "Network")) return;
    const s = this.step(`Network of ${ip}`);
    if (!this.allowed({ mode: "passive", category: "infrastructure", target: ip, via }, "RDAP", s)) return;
    const r = await app.run<{ name: string; range: string; country: string }>("rdap", { q: ip }, [], () => "Network owner", { project: this.projectId });
    if (!r) return this.fail(s);
    const rs = await this.source("RDAP", `RDAP for ${ip}`, `rdap: ip/${ip}`, "passive", r);
    e.facts.push({ key: "Network", value: [r.range, r.name, r.country].filter(Boolean).join(" · "), source: rs.id });
    s.state = "done";
    s.note = r.name || r.range;
    if (e.scope === "passive") {
      const lead = this.step(`Ports on ${ip}`);
      lead.state = "skip";
      lead.note = "Not in the IP scope: active checks need it added.";
    }
  }

  private async people(root: string) {
    const got = await this.website(root);
    const docs = [...new Set(got?.pages.flatMap((x) => x.documents) ?? [])];
    let s: Step;
    for (const d of docs.slice(0, 10)) {
      const name = d.split("/").pop() || d;
      s = this.step(`Metadata of ${name}`);
      if (!this.allowed({ mode: "active", category: "organization", target: d }, "Document metadata", s)) continue;
      const r = await app.run<I.DocMeta>("intel_doc_meta", { url: d }, [d], (x) => x.author || "No author", { project: this.projectId });
      if (!r) {
        this.fail(s);
        continue;
      }
      const src = await this.source("Document metadata", `Metadata of ${name}`, d, "active", r);
      I.addDocMeta(this.at, name, r, src);
      s.state = "done";
      s.note = [r.author, r.last_modified_by, r.creator].filter(Boolean).join(" · ") || "Nothing in it";
    }
    await this.pattern();
    for (const e of (this.at.intelEntities ?? []).filter((x) => x.type === "person" && x.scope === "pout")) {
      s = this.step(e.label);
      s.state = "skip";
      s.note = "Not covered by the people rules: name and role only.";
    }
  }

  /** Works out the address pattern from people with a work address, and suggests the others'. */
  async pattern() {
    const s = this.step("Email pattern");
    if (!this.allowed({ mode: "passive", category: "staffWork" }, "Email pattern", s)) return;
    const ents = this.at.intelEntities ?? [];
    const known: { name: string; email: string }[] = [];
    for (const l of this.at.intelLinks ?? []) {
      const a = ents.find((e) => e.id === l.a), b = ents.find((e) => e.id === l.b);
      const [person, mail] = a?.type === "person" && b?.type === "email" ? [a, b] : b?.type === "person" && a?.type === "email" ? [b, a] : [null, null];
      if (person && mail && person.label.includes(" ")) known.push({ name: person.label, email: mail.label });
    }
    const people = ents.filter((e) => e.type === "person" && e.scope === "pin" && e.label.includes(" ") && !known.some((k) => k.name === e.label));
    if (!known.length) {
      s.state = "skip";
      s.note = "Link at least one person to their work address first.";
      return;
    }
    const r = await app.run<{ pattern: { pattern: string; matches: number; of: number; domain: string }; addresses: { name: string; email: string }[] }>("intel_email_pattern", { known, names: people.map((e) => e.label) }, [], (x) => x.pattern.pattern, { project: this.projectId });
    if (!r) return this.fail(s);
    const src = await this.source("Email pattern", `Address pattern ${r.pattern.pattern}@${r.pattern.domain}`, "", "passive", r);
    for (const a of r.addresses) {
      const person = ents.find((e) => e.type === "person" && e.label === a.name)!;
      const mail = I.upsert(this.at, "email", a.email, src, [["Inferred from", `Pattern ${r.pattern.pattern}, ${r.pattern.matches} of ${r.pattern.of} known addresses`]], { verified: false, sub: "From the email pattern" });
      I.link(this.at, person, mail, "probably uses", src, { verified: false });
    }
    s.state = "done";
    s.note = `${r.pattern.pattern}@${r.pattern.domain} (${r.pattern.matches} of ${r.pattern.of}), ${r.addresses.length} addresses inferred`;
  }

  private async exposure(root: string) {
    const s = this.step(`Breach exposure for ${root}`);
    if (!this.allowed({ mode: "passive", category: "staffWork", target: root }, "Breach exposure", s)) return;
    const key = await breachKey.get();
    if (!key) {
      s.state = "skip";
      s.note = "Add a Have I Been Pwned API key (the domain must be verified to it).";
      return;
    }
    const r = await app.run<{ email: string; breaches: string[] }[]>("intel_breach", { q: root, key }, [], (x) => `${x.length} addresses`, { project: this.projectId });
    if (!r) return this.fail(s);
    const src = await this.source("Breach exposure", `Breached addresses at ${root}`, `haveibeenpwned breacheddomain/${root}`, "passive", r);
    I.addBreaches(this.at, r, src);
    s.state = "done";
    s.note = `${r.length} address${r.length === 1 ? "" : "es"} in known breaches`;
  }

  private fail(s: Step) {
    s.state = "fail";
    s.note = app.lastError || "Failed";
  }

  /** Reads a file someone picked: who made it, with what, when and where. */
  async fileMeta(file: File): Promise<{ id: string; fresh: boolean } | null> {
    const p = this.p, no = I.gate(p, { mode: "manual", category: "organization" });
    if (!no.allowed) throw new Error(no.reason);
    if (file.size > 100 * 1024 * 1024) throw new Error("The file is over 100 MB.");
    // Video and sound keep their details at the start or the end, so big ones aren't read whole.
    const PART = 8 * 1024 * 1024, big = file.size > PART * 2;
    const part = big ? new Blob([file.slice(0, PART), file.slice(-PART)]) : file;
    const log = { tool: "intel", target: file.name, args: { file: file.name } };
    const note = (x: FileDetails) => x.facts.map(([k, v]) => `${k}: ${v}`).slice(0, 3).join(" · ") || "Nothing in it";
    const project = app.projectId;
    const r = await app.record(log, async () => readFileDetails(file.name, new Uint8Array(await part.arrayBuffer())), note, { project, save: (x) => ({ title: "Read a file", steps: [{ id: uid(), text: `Details inside ${file.name}`, state: "done", note: note(x) }] }) });
    if (!r) throw new Error(app.lastError || "The file couldn't be read.");
    const old = I.findEntity(p, "doc", file.name), before = old ? JSON.stringify(old.facts.map((f) => [f.key, f.value])) : "";
    const src = await this.source("Document metadata", `Details inside ${file.name} (file you picked)`, file.name, "manual", r, p);
    const e = I.addFileFacts(p, file.name, `${r.kind} file`, r.facts, src);
    for (const who of new Set(r.people.filter((x) => x.length < 60))) I.link(p, e, I.upsert(p, "person", who, src, [["Seen as", `Author of ${file.name}`]], { sub: "Document author" }), "author", src);
    I.log(p, "Read a file", file.name, note(r));
    app.edit(project, () => {});
    return { id: e.id, fresh: before !== JSON.stringify(e.facts.map((f) => [f.key, f.value])) };
  }

  /** Why the rules don't allow saving this, or "". */
  refused(type: I.EntityType, o: { person?: string; personal?: boolean } = {}): string {
    const category = o.personal ? "staffPersonal" : type === "account" ? (o.person ? "staffWork" : "organization") : I.TYPE_INFO[type].category;
    // A name and a role can always be noted; what's personal can't.
    if (type === "person") return "";
    const d = I.gate(this.p, { mode: "manual", category, person: o.person });
    return d.allowed ? "" : d.reason;
  }

  /** Saves something a person found themselves, with its files, as one step that can be undone. */
  async capture(o: Capture): Promise<string | null> {
    const p = this.p, old = o.about ? (p.intelEntities ?? []).find((x) => x.id === o.about) : undefined;
    const type = old?.type ?? o.type ?? "note", owner = o.owner ? atlas.get(o.owner) : undefined;
    const ownerEntity = owner?.entity ? (p.intelEntities ?? []).find((e) => e.id === owner.entity) : undefined;
    const no = this.refused(type, { person: old?.type === "person" ? old.label : owner?.kind === "person" ? owner.name : undefined, personal: o.personal });
    if (no) {
      I.log(p, "Manual capture", old?.label ?? o.label ?? "", no, false);
      app.touch();
      app.toast(no, "error");
      return null;
    }
    const files = await keepFiles("", o.files ?? []);
    const texts = (await Promise.all((o.files ?? []).filter((f) => f.type.startsWith("text/")).map((f) => f.slice(0, 15_000).text()))).filter(Boolean);
    const copy = [o.url, o.text, ...files.map((f) => `File: ${f.name}, ${f.size} bytes, SHA-256 ${f.sha256}`), ...texts].filter(Boolean).join("\n\n");
    const src: I.IntelSource = { id: uid(), at: Date.now(), name: o.url || files[0]?.name || "Noted by you", url: o.url, collector: "Manual capture", mode: "manual", grade: o.grade, copy: copy.slice(0, 20_000), sha256: await sha256(copy.slice(0, 20_000)) };
    let id = "";
    atlas.change(`${old ? "Evidence" : (o.label ?? I.TYPE_INFO[type].label)} saved`, (q) => {
      I.ensureIntel(q);
      q.intelSources!.push(src);
      let e = old ? q.intelEntities!.find((x) => x.id === old.id)! : I.upsert(q, type, o.label || "Untitled", src, o.facts ?? [], { verified: o.verified, sub: o.sub });
      e = q.intelEntities!.find((x) => x.id === e.id)!;
      id = e.id;
      if (o.url && !e.facts.some((f) => f.value === o.url)) e.facts.push({ key: "Address", value: o.url, source: src.id });
      if (o.text) e.facts.push({ key: o.key || "Note", value: o.text.slice(0, 500), source: src.id });
      if (files.length) q.files = [...(q.files ?? []), ...files.map((f): FileRec => ({ ...f, item: `e:${e.id}` }))];
      e.grade = I.bestGrade(e.grade, o.grade);
      e.confidence = Math.max(e.confidence, I.confidenceOf(e.grade));
      if (o.verified) e.verified = true;
      const label = o.link ?? "found by you";
      if (ownerEntity) I.link(q, q.intelEntities!.find((x) => x.id === ownerEntity.id)!, e, label, src);
      else if (owner) (q.mapLinks ??= []).push({ id: uid(), a: owner.id, b: `e:${e.id}`, label: I_WORD(label), how: "sure", created: Date.now() });
    });
    I.log(p, "Manual capture", o.label ?? old?.label ?? "", `saved, SHA-256 ${src.sha256.slice(0, 8)}…`);
    app.touch();
    return id;
  }

  /** Adds an outside-scope domain or address to the project's scope, after the client agreed. */
  addToScope(e: I.IntelEntity, by: string) {
    const scope = this.p.scope ?? { include: [], exclude: [] };
    this.p.scope = { include: [...scope.include, e.label], exclude: scope.exclude };
    I.rescope(this.p);
    I.log(this.p, "Scope", e.label, `added, approved by ${by}`);
    app.touch();
  }

  isIp = (s: string) => !!parseIp(hostOf(s));
}

export const intel = new IntelUi();
