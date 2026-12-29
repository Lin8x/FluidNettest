// Intel in the app: runs playbooks of collectors through the gate, and turns their answers into
// entities with provenance. Every run is logged in the project, allowed or not.

import { secrets } from "../backup/env";
import * as I from "../core/intel";
import { runTool } from "../core/api";
import { hostOf, parseIp, uid, type ProjectFile } from "../core/project";
import type { RunRecord } from "./runs.svelte";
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
  done: boolean;
  /** Set when it's an earlier run opened from History. */
  from?: number;
}

export const PLAYBOOKS = [
  { id: "footprint", title: "Domain footprint", text: "DNS, certificate logs, RDAP, and what each name points to", icon: "globe" },
  { id: "people", title: "Staff and roles (work)", text: "In-scope website: team pages, addresses, linked files and their authors, email pattern", icon: "person" },
  { id: "exposure", title: "Exposure review", text: "Known breaches for the client's verified domain (needs an API key)", icon: "shield" },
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

class IntelUi {
  sel = $state<string | null>(null);
  sub = $state<"graph" | "entities" | "collect" | "timeline" | "analysis">("graph");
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

  open(id: string | null) {
    this.sel = id;
  }

  /** Shows an earlier run's steps in Collect. What it found is in the project already. */
  showPast(run: RunRecord, result: Pick<Run, "title" | "steps"> | null) {
    if (this.run && !this.run.done) return app.toast("Intel is running. Wait for it to end to open an earlier run.", "error");
    this.sub = "collect";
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
    const s: Step = { id: uid(), text, state: "run", note: "" };
    this.run!.steps.push(s);
    return this.run!.steps[this.run!.steps.length - 1];
  }

  private async source(collector: string, name: string, url: string, mode: I.Mode, answer: unknown, p = this.at) {
    return I.addSource(p, { name, url, collector, mode, grade: I.gradeFor(collector), copy: typeof answer === "string" ? answer : JSON.stringify(answer, null, 1) });
  }

  async start(playbook: (typeof PLAYBOOKS)[number]["id"]) {
    if (this.run && !this.run.done) return;
    const pb = PLAYBOOKS.find((x) => x.id === playbook)!;
    this.run = { id: uid(), project: app.projectId, playbook, title: pb.title, steps: [], done: false };
    const root = I.rootDomain(this.at);
    const { run } = this;
    const log = { tool: "intel", target: root ? `${pb.title}, ${root}` : pb.title, args: { playbook } };
    // One run in History: what each step found is in the project, with its source.
    await app.record(log, () => this.play(playbook, root, pb.title).then(() => ({ title: run.title, steps: run.steps })), ({ steps }) => `${steps.filter((x) => x.state === "done").length} steps ran, ${steps.filter((x) => x.state === "skip").length} skipped`, { project: run.project });
  }

  private async play(playbook: string, root: string, title: string) {
    if (!this.run) return;
    try {
      if (!this.at.intelRoe) {
        const s = this.step("Rules of engagement");
        s.state = "skip";
        s.note = "Set the rules of engagement for Intel first.";
      } else if (!root) {
        const s = this.step("Scope");
        s.state = "skip";
        s.note = "Add the client's domain to the scope (for example *.example.com) first.";
      } else if (playbook === "footprint") await this.footprint(root);
      else if (playbook === "people") await this.people(root);
      else await this.exposure(root);
    } finally {
      I.log(this.at, `Playbook: ${title}`, root, `${this.run.steps.filter((s) => s.state === "done").length} ran, ${this.run.steps.filter((s) => s.state === "skip").length} skipped`);
      app.edit(this.run.project, () => {});
      this.run.done = true;
    }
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
    const site = I.findEntity(this.at, "domain", `www.${root}`) ? `www.${root}` : (this.at.intelEntities ?? []).find((e) => e.type === "domain" && e.scope === "in" && /^www\./.test(e.label))?.label ?? root;
    let s = this.step(`Website crawl: ${site}`);
    let docs: string[] = [];
    if (this.allowed({ mode: "active", category: "organization", target: site }, "Website crawl", s)) {
      const url = `https://${site}/`;
      const r = await app.run<I.PageFacts[]>("intel_crawl", { url, pages: 20 }, [url], (x) => `${x.length} pages`, { project: this.projectId });
      if (r) {
        const src = await this.source("Website crawl", `Pages of ${site}`, url, "active", r.map((x) => ({ ...x, pages: x.pages.length })));
        I.addCrawl(this.at, r, src);
        docs = [...new Set(r.flatMap((x) => x.documents))];
        s.state = "done";
        s.note = `${r.length} pages, ${new Set(r.flatMap((x) => x.emails)).size} addresses, ${docs.length} files`;
      } else this.fail(s);
    }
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

  /** Reads a file someone picked (a document) for its metadata. */
  async fileMeta(file: File) {
    const p = this.p;
    const r0 = I.gate(p, { mode: "manual", category: "organization" });
    if (!r0.allowed) return app.toast(r0.reason, "error");
    const buf = new Uint8Array(await file.arrayBuffer());
    let bin = "";
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    const log = { tool: "intel", target: file.name, args: { file: file.name } };
    const note = (x: I.DocMeta) => x.author || "No author";
    const r = await app.record(log, () => runTool<I.DocMeta>("intel_doc_meta", { data: btoa(bin) }), note, { save: (x) => ({ title: "Document metadata", steps: [{ id: uid(), text: `Metadata of ${file.name}`, state: "done", note: note(x) }] }) });
    if (!r) return;
    const src = await this.source("Document metadata", `Metadata of ${file.name} (file you picked)`, file.name, "manual", r, p);
    const e = I.addDocMeta(p, file.name, r, src);
    this.sel = e.id;
    app.touch();
    app.toast(`Read ${file.name}`, "success");
  }

  /** Saves something a person found themselves. */
  async capture(o: { about: string; newType?: I.EntityType; newLabel?: string; url: string; text: string; key: string; grade: string; verified: boolean; fileName?: string; fileText?: string }) {
    const p = this.p;
    let e = (p.intelEntities ?? []).find((x) => x.id === o.about);
    const type = e?.type ?? o.newType ?? "note";
    const person = type === "person" ? (e?.label ?? o.newLabel) : undefined;
    const cat = I.TYPE_INFO[type].category;
    const d = I.gate(p, { mode: "manual", category: cat, person });
    if (!d.allowed) {
      I.log(p, "Manual capture", e?.label ?? o.newLabel ?? "", d.reason, false);
      app.toast(d.reason, "error");
      return false;
    }
    const copy = [o.url, o.text, o.fileName ? `File: ${o.fileName}` : "", o.fileText ?? ""].filter(Boolean).join("\n\n");
    const src = await I.addSource(p, { name: o.url || "Noted by you", url: o.url, collector: "Manual capture", mode: "manual", grade: o.grade, copy });
    if (!e) e = I.upsert(p, type, o.newLabel || "Untitled", src, [], { verified: o.verified });
    if (o.text) e.facts.push({ key: o.key || "Note", value: o.text.slice(0, 500), source: src.id });
    e.grade = I.bestGrade(e.grade, o.grade);
    e.confidence = Math.max(e.confidence, I.confidenceOf(e.grade));
    if (o.verified) e.verified = true;
    I.log(p, "Manual capture", e.label, `saved, SHA-256 ${src.sha256.slice(0, 8)}…`);
    this.sel = e.id;
    app.touch();
    app.toast(`Saved · SHA-256 ${src.sha256.slice(0, 8)}…`, "success");
    return true;
  }

  createFinding(s: I.Suggestion) {
    const f = I.toFinding(this.p, s);
    app.project.findings = [f, ...app.project.findings];
    app.touch();
    app.toast("Finding created with its evidence", "success");
    return f;
  }

  dismiss(id: string) {
    this.p.intelDismissed = [...(this.p.intelDismissed ?? []), id];
    app.touch();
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
