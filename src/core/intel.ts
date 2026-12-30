// Intel: the OSINT and intelligence workspace of a project.
//
// Entities (people, organizations, domains, addresses, accounts, vehicles…) are made of facts, and
// every fact points to a source: where it came from, which collector, when, the SHA-256 of the
// saved copy and an Admiralty grade (source reliability A to F, information credibility 1 to 6).
// Links between entities are verified or inferred, and can start and end, so the graph can be
// shown as it was on any date.
//
// Collection is gated by the project's scope and by its rules of engagement for OSINT (`IntelRoe`),
// with the same rules as the engine's `intel::gate` in crates/fnt-core/src/intel.rs. Anything
// outside them is kept as a lead and never collected on.

import { hostOf, inScope, parseIp, sha256, uid, type Evidence, type FindingRec, type ProjectFile, type Severity } from "./project";

export type EntityType = "org" | "person" | "account" | "email" | "domain" | "ip" | "cert" | "vehicle" | "interest" | "doc" | "place" | "tech" | "exposure" | "note";
export type Category = "infrastructure" | "organization" | "staffWork" | "staffPersonal" | "finance" | "vehicles" | "physical";
export type Mode = "passive" | "active" | "manual";

export const TYPE_INFO: Record<EntityType, { label: string; icon: string; category: Category }> = {
  org: { label: "Organization", icon: "org", category: "organization" },
  person: { label: "Person", icon: "person", category: "staffWork" },
  account: { label: "Online account", icon: "account", category: "staffWork" },
  email: { label: "Email address", icon: "email", category: "staffWork" },
  domain: { label: "Domain", icon: "globe", category: "infrastructure" },
  ip: { label: "IP address", icon: "server", category: "infrastructure" },
  cert: { label: "Certificate", icon: "cert", category: "infrastructure" },
  vehicle: { label: "Vehicle", icon: "vehicle", category: "vehicles" },
  interest: { label: "Financial interest", icon: "interest", category: "finance" },
  doc: { label: "Document", icon: "doc", category: "infrastructure" },
  place: { label: "Place", icon: "place", category: "physical" },
  tech: { label: "Technology", icon: "tech", category: "infrastructure" },
  exposure: { label: "Exposure", icon: "shield", category: "staffWork" },
  note: { label: "Note", icon: "note", category: "organization" },
};

export const CATEGORIES: { id: Category; title: string; text: string }[] = [
  { id: "infrastructure", title: "Infrastructure", text: "Domains, certificates, DNS, IP networks, technologies" },
  { id: "organization", title: "Organization", text: "Company details, parent and partner companies, offices, suppliers" },
  { id: "staffWork", title: "Staff, work identity", text: "Names, roles, work email and work profiles of the people covered below" },
  { id: "staffPersonal", title: "Staff, personal accounts", text: "Personal social media and accounts. Needs each person's written consent" },
  { id: "finance", title: "Public financial interests", text: "Directorships and shareholdings in public filings" },
  { id: "vehicles", title: "Company vehicles", text: "Vehicles owned by the client. Personal vehicles are never collected" },
  { id: "physical", title: "Physical", text: "Office photos, signs, badges, entrances" },
];

/** The rules of engagement for OSINT in a project. */
export interface IntelRoe {
  authorizedBy: string;
  /** The contract, ticket or clause. */
  basis: string;
  /** YYYY-MM-DD, inclusive; empty for no limit. */
  from: string;
  to: string;
  categories: Category[];
  /** People covered, by name. */
  people: string[];
  /** People whose written consent for personal accounts is on file. */
  consent: string[];
  /** Days after `to` when entities, links and sources are deleted (findings and the report stay). */
  retentionDays: number;
  /** Redact personal data in reports. */
  redact: boolean;
  /** Put an intelligence section in the report. */
  inReport: boolean;
  at: number;
}

export interface IntelSource {
  id: string;
  name: string;
  url: string;
  collector: string;
  mode: Mode;
  at: number;
  /** Admiralty grade, for example B2. */
  grade: string;
  /** SHA-256 of `copy` when it was saved. */
  sha256: string;
  /** The saved copy (raw answer, page text or what someone wrote down), at most 20 000 characters. */
  copy: string;
}

export interface Fact {
  key: string;
  value: string;
  source: string;
}

/** in: inside scope · passive: an address found from an in-scope name (passive lookups only) ·
 * out: outside scope, a lead · pin: a person the rules cover · pout: a person they don't (name only). */
export type ScopeState = "in" | "passive" | "out" | "pin" | "pout";

export interface IntelEntity {
  id: string;
  type: EntityType;
  label: string;
  sub?: string;
  facts: Fact[];
  verified: boolean;
  /** Admiralty grade of the best source. */
  grade: string;
  /** 0 to 100. */
  confidence: number;
  scope: ScopeState;
  /** YYYY-MM when it first existed or was first seen. */
  first: string;
  /** Holds personal data. */
  pii?: boolean;
  /** The in-scope name it was found from (for addresses). */
  via?: string;
  /** Position in the graph, once someone moved it. */
  x?: number;
  y?: number;
  /** The device in Overview it matches. */
  device?: string;
  note?: string;
  created: number;
}

export interface IntelLink {
  id: string;
  a: string;
  b: string;
  label: string;
  verified: boolean;
  /** YYYY-MM. */
  since: string;
  until?: string;
  source: string;
}

export interface IntelLog {
  id: string;
  at: number;
  collector: string;
  target: string;
  result: string;
  allowed: boolean;
}

// ---------------------------------------------------------------------------------- the gate

export interface Request {
  mode: Mode;
  category: Category;
  target?: string;
  via?: string;
  person?: string;
  /** YYYY-MM-DD. */
  today?: string;
}

export interface Decision {
  allowed: boolean;
  reason: string;
  lead: boolean;
}

const normName = (s: string) => s.trim().split(/\s+/).join(" ").toLowerCase();
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const month = (d = new Date()) => today(d).slice(0, 7);

/** Same rules as the engine's gate: missing rules, the window, categories, people, then scope. */
export function gate(p: Pick<ProjectFile, "scope" | "intelRoe">, r: Request): Decision {
  const roe = p.intelRoe;
  const no = (reason: string, lead = false): Decision => ({ allowed: false, reason, lead });
  const yes: Decision = { allowed: true, reason: "", lead: false };
  if (!roe) return no("Set the rules of engagement for Intel first.");
  if (!roe.authorizedBy.trim()) return no("The rules of engagement don't say who authorized this.");
  const t = r.today ?? today();
  if (roe.from && t < roe.from) return no(`Collection starts on ${roe.from}.`);
  if (roe.to && t > roe.to) return no(`Collection ended on ${roe.to}.`);
  if (!roe.categories.includes(r.category)) return no("The rules of engagement don't allow this kind of information.");
  if (r.person?.trim()) {
    const n = normName(r.person);
    if (!roe.people.some((x) => normName(x) === n)) return no("The rules of engagement don't cover this person: name and role only.");
    if (r.category === "staffPersonal" && !roe.consent.some((x) => normName(x) === n)) return no("Personal accounts need this person's written consent.");
  }
  if (r.mode === "manual" || !r.target?.trim()) return yes;
  if (inScope(p.scope, r.target)) return yes;
  const isIp = !!parseIp(hostOf(r.target));
  const viaIn = !!r.via && inScope(p.scope, r.via);
  if (isIp && viaIn) return r.mode === "passive" ? yes : no("Found from an in-scope name, but the address isn't in scope: passive lookups only.", true);
  return no("Outside the project's scope: saved as a lead, nothing collected.", true);
}

/** Where an entity stands against the scope and the people rules. */
export function scopeOf(p: Pick<ProjectFile, "scope" | "intelRoe">, e: Pick<IntelEntity, "type" | "label" | "via">): ScopeState {
  if (e.type === "person") return (p.intelRoe?.people ?? []).some((x) => normName(x) === normName(e.label)) ? "pin" : "pout";
  if (e.type === "domain" || e.type === "ip") {
    if (inScope(p.scope, e.label)) return "in";
    if (e.type === "ip" && e.via && inScope(p.scope, e.via)) return "passive";
    return "out";
  }
  if (e.type === "email") {
    const d = e.label.split("@")[1] ?? "";
    return d && inScope(p.scope, d) ? "in" : "out";
  }
  return "in";
}

// ------------------------------------------------------------------------------- confidence

const REL = "ABCDEF";
/** A rough percentage for an Admiralty grade: A1 is 95, F6 is 10. */
export function confidenceOf(grade: string): number {
  const r = REL.indexOf(grade[0]?.toUpperCase() ?? "F");
  const c = Number(grade[1] ?? 6);
  if (r < 0 || !(c >= 1 && c <= 6)) return 10;
  if (r === 5 || c === 6) return r === 5 && c === 6 ? 10 : 30;
  return Math.round(100 - r * 9 - (c - 1) * 9 - 5);
}
export const confidenceWord = (n: number) => (n >= 85 ? "Confirmed" : n >= 65 ? "Probable" : n >= 40 ? "Possible" : "Doubtful");
/** The better of two grades (reliability first, then credibility). */
export const bestGrade = (a: string, b: string) => (!a ? b : !b ? a : a[0] < b[0] || (a[0] === b[0] && a[1] <= b[1]) ? a : b);

// ---------------------------------------------------------------------------------- the store

export function ensureIntel(p: ProjectFile) {
  p.intelEntities ??= [];
  p.intelLinks ??= [];
  p.intelSources ??= [];
  p.intelLog ??= [];
  return p;
}

export function defaultRoe(p: ProjectFile): IntelRoe {
  return {
    authorizedBy: p.authorization?.by ?? "",
    basis: p.authorization?.note ?? "",
    from: today(),
    to: "",
    categories: ["infrastructure", "organization", "staffWork"],
    people: [],
    consent: [],
    retentionDays: 90,
    redact: true,
    inReport: true,
    at: Date.now(),
  };
}

export async function addSource(p: ProjectFile, s: Omit<IntelSource, "id" | "sha256" | "at"> & { at?: number }): Promise<IntelSource> {
  ensureIntel(p);
  const copy = s.copy.slice(0, 20000);
  const src: IntelSource = { ...s, copy, id: uid(), at: s.at ?? Date.now(), sha256: await sha256(copy) };
  p.intelSources!.push(src);
  return src;
}

const keyOf = (type: EntityType, label: string) => `${type}:${label.trim().replace(/\.$/, "").toLowerCase()}`;

export function findEntity(p: ProjectFile, type: EntityType, label: string): IntelEntity | undefined {
  const k = keyOf(type, label);
  return p.intelEntities?.find((e) => keyOf(e.type, e.label) === k);
}

/** Adds an entity, or adds the facts to the one that already exists. */
export function upsert(p: ProjectFile, type: EntityType, label: string, src: IntelSource, facts: [string, string][] = [], extra: Partial<IntelEntity> = {}): IntelEntity {
  ensureIntel(p);
  let e = findEntity(p, type, label);
  if (!e) {
    e = { id: uid(), type, label: label.trim(), facts: [], verified: extra.verified ?? true, grade: src.grade, confidence: confidenceOf(src.grade), scope: "in", first: month(new Date(src.at)), created: Date.now(), pii: type === "person" || type === "account" || type === "interest" || undefined, ...extra };
    e.scope = scopeOf(p, e);
    p.intelEntities!.push(e);
  } else {
    e.grade = bestGrade(e.grade, src.grade);
    e.confidence = Math.max(e.confidence, confidenceOf(e.grade));
    if (extra.verified) e.verified = true;
    if (extra.first && extra.first < e.first) e.first = extra.first;
    if (extra.sub && !e.sub) e.sub = extra.sub;
  }
  for (const [key, value] of facts) if (!e.facts.some((f) => f.key === key && f.value === value)) e.facts.push({ key, value, source: src.id });
  return e;
}

export function link(p: ProjectFile, a: IntelEntity, b: IntelEntity, label: string, src: IntelSource, o: { verified?: boolean; since?: string; until?: string } = {}): IntelLink {
  ensureIntel(p);
  const have = p.intelLinks!.find((l) => ((l.a === a.id && l.b === b.id) || (l.a === b.id && l.b === a.id)) && l.label === label);
  if (have) {
    if (o.verified) have.verified = true;
    return have;
  }
  const l: IntelLink = { id: uid(), a: a.id, b: b.id, label, verified: o.verified ?? true, since: o.since ?? month(new Date(src.at)), until: o.until, source: src.id };
  // Something linked since a date existed by then.
  for (const e of [a, b]) if (l.since < e.first) e.first = l.since;
  p.intelLinks!.push(l);
  return l;
}

export function log(p: ProjectFile, collector: string, target: string, result: string, allowed = true) {
  ensureIntel(p);
  p.intelLog!.unshift({ id: uid(), at: Date.now(), collector, target, result, allowed });
  p.intelLog!.splice(500);
}

/** Merges `drop` into `keep`: facts, links and the earliest date move over; the log keeps the merge. */
export function merge(p: ProjectFile, keepId: string, dropId: string) {
  ensureIntel(p);
  const keep = p.intelEntities!.find((e) => e.id === keepId);
  const drop = p.intelEntities!.find((e) => e.id === dropId);
  if (!keep || !drop || keep === drop) return;
  for (const f of drop.facts) if (!keep.facts.some((x) => x.key === f.key && x.value === f.value)) keep.facts.push(f);
  if (drop.label !== keep.label) keep.facts.push({ key: "Also known as", value: drop.label, source: drop.facts[0]?.source ?? "" });
  keep.first = drop.first < keep.first ? drop.first : keep.first;
  keep.grade = bestGrade(keep.grade, drop.grade);
  keep.confidence = Math.max(keep.confidence, drop.confidence);
  for (const l of p.intelLinks!) {
    if (l.a === dropId) l.a = keepId;
    if (l.b === dropId) l.b = keepId;
  }
  p.intelLinks = p.intelLinks!.filter((l) => l.a !== l.b);
  p.intelEntities = p.intelEntities!.filter((e) => e.id !== dropId);
  log(p, "Merge", `${drop.label} into ${keep.label}`, "merged by you");
}

export function remove(p: ProjectFile, id: string) {
  ensureIntel(p);
  p.intelEntities = p.intelEntities!.filter((e) => e.id !== id);
  p.intelLinks = p.intelLinks!.filter((l) => l.a !== id && l.b !== id);
}

/** Re-checks every entity's scope state, after the scope or the people rules changed. */
export function rescope(p: ProjectFile) {
  for (const e of p.intelEntities ?? []) e.scope = scopeOf(p, e);
}

/** Deletes Intel data once the retention period after the window has passed. Findings stay. */
export function purgeExpired(p: ProjectFile, now = new Date()): boolean {
  const r = p.intelRoe;
  if (!r?.to || !r.retentionDays) return false;
  const end = new Date(r.to + "T00:00:00");
  end.setDate(end.getDate() + r.retentionDays);
  if (now < end || !(p.intelEntities?.length || p.intelSources?.length)) return false;
  p.intelEntities = [];
  p.intelLinks = [];
  p.intelSources = [];
  log(p, "Retention", "all Intel data", `deleted ${r.retentionDays} days after ${r.to}`);
  return true;
}

/** Entities and links as they were in a month (YYYY-MM). */
export function asOf(p: ProjectFile, m: string) {
  const ents = (p.intelEntities ?? []).filter((e) => e.first <= m);
  const ids = new Set(ents.map((e) => e.id));
  const links = (p.intelLinks ?? []).filter((l) => l.since <= m && ids.has(l.a) && ids.has(l.b)).map((l) => ({ ...l, ended: !!l.until && l.until < m }));
  return { ents, links };
}

// ---------------------------------------------------------------------------------- analysis

export interface Suggestion {
  id: string;
  title: string;
  severity: Severity;
  entity: string;
  detail: string;
  fix: string;
  cwe?: string;
}

export interface Contradiction {
  id: string;
  title: string;
  detail: string;
  entities: string[];
  links: string[];
}

/** Links that disagree: a relationship that ended while another link of the same entity implies it still holds. */
export function contradictions(p: ProjectFile): Contradiction[] {
  const out: Contradiction[] = [];
  const byId = new Map((p.intelEntities ?? []).map((e) => [e.id, e]));
  const links = p.intelLinks ?? [];
  for (const ended of links.filter((l) => l.until)) {
    const person = byId.get(ended.b)?.type === "person" ? ended.b : byId.get(ended.a)?.type === "person" ? ended.a : null;
    const org = person === ended.a ? ended.b : ended.a;
    if (!person) continue;
    // The person still holds a role on something the organization owns.
    const owned = new Set(links.filter((l) => l.a === org && !l.until).map((l) => l.b));
    for (const l of links) {
      if (l === ended || l.until || l.since < ended.until!) continue;
      const other = l.a === person ? l.b : l.b === person ? l.a : null;
      if (!other || !owned.has(other)) continue;
      const pe = byId.get(person)!, oe = byId.get(other)!, og = byId.get(org)!;
      out.push({
        id: `c-${ended.id}-${l.id}`,
        title: `${pe.label} left ${og.label} but is still ${l.label} for ${oe.label}`,
        detail: `${pe.label}'s ${ended.label} role ended in ${ended.until}, but a later source still lists them as ${l.label} for ${oe.label}.`,
        entities: [person, other],
        links: [ended.id, l.id],
      });
    }
  }
  return out;
}

/** Possible findings from what's known. Nothing becomes a finding without a person creating it. */
export function suggestions(p: ProjectFile): Suggestion[] {
  const out: Suggestion[] = [];
  const dismissed = new Set(p.intelDismissed ?? []);
  const made = new Set(p.findings.map((f) => f.source));
  for (const c of contradictions(p)) {
    const e = (p.intelEntities ?? []).find((x) => x.id === c.entities[1]);
    if (e?.type === "domain")
      out.push({ id: `intel.stale-contact:${c.entities[0]}`, title: "A former staff member is still a contact for the domain", severity: "medium", entity: c.entities[0], detail: c.detail + " Whoever controls that contact can often move or reset the domain.", fix: "Change the contact to a role address the organization controls, and review who has access at the registrar.", cwe: "CWE-284" });
  }
  for (const l of p.intelLinks ?? []) {
    const fake = l.label === "uses the name of" ? (p.intelEntities ?? []).find((x) => x.id === l.a) : undefined;
    if (fake) out.push({ id: `intel.look:${fake.id}`, title: `A ${platformOf(fake.label)} page may be posing as the company`, severity: "medium", entity: fake.id, detail: `${fake.label} uses the company's name, but its website doesn't link to it. People could be tricked by it.`, fix: "Check who runs it. If it isn't yours, report it to the site, and link your real pages on your website." });
  }
  for (const e of p.intelEntities ?? []) {
    if (e.type === "exposure")
      out.push({ id: `intel.breach:${e.id}`, title: `${e.facts.find((f) => f.key === "Address")?.value ?? e.label} is in a public breach`, severity: "medium", entity: e.id, detail: `${e.label}. If the password was reused, accounts on the organization's systems could be at risk.`, fix: "Make sure the password was changed everywhere it was used, and that multi-factor sign-in is on.", cwe: "CWE-521" });
    if (e.type === "doc" && e.facts.some((f) => /author|modified by|changed by/i.test(f.key) && f.value))
      out.push({ id: `intel.doc-meta:${e.id}`, title: "Published documents reveal internal usernames", severity: "info", entity: e.id, detail: `${e.label} names ${e.facts.filter((f) => /author|modified by|changed by/i.test(f.key)).map((f) => f.value).join(", ")} in its metadata, which hints at the username format.`, fix: "Remove metadata from documents before publishing them.", cwe: "CWE-200" });
    if (e.type === "doc" && e.facts.some((f) => f.key === "Place"))
      out.push({ id: `intel.doc-place:${e.id}`, title: `${e.label} shows where it was taken`, severity: "low", entity: e.id, detail: "The place is saved inside the file, so anyone who has it can see it.", fix: "Remove the location before sharing it.", cwe: "CWE-200" });
    if (e.type === "doc" && e.facts.some((f) => f.key === "Sender check" && f.value.startsWith("Failed")))
      out.push({ id: `intel.fake-mail:${e.id}`, title: `${e.label} may be from a fake sender`, severity: "medium", entity: e.id, detail: `The sender checks failed for ${e.facts.find((f) => f.key === "From")?.value ?? "this email"}.`, fix: "Don't open its links or files. Ask the sender another way whether they sent it." });
    if (e.type === "tech" && e.facts.some((f) => f.key === "Seen as" && /generator/i.test(f.value)))
      out.push({ id: `intel.generator:${e.id}`, title: `The website shows its software version (${e.label})`, severity: "low", entity: e.id, detail: `A generator tag shows ${e.label}. Check whether this version still gets security fixes.`, fix: "Keep the software up to date, and remove the generator tag.", cwe: "CWE-200" });
    if (e.type === "domain" && e.scope === "out" && (p.intelLinks ?? []).some((l) => (l.a === e.id || l.b === e.id) && /certificate|also names/i.test(l.label)))
      out.push({ id: `intel.shared-cert:${e.id}`, title: `A certificate covers ${e.label}, which is outside scope`, severity: "info", entity: e.id, detail: `${e.label} is on the same certificate as an in-scope name, so it's probably the client's. It wasn't tested.`, fix: "Confirm who owns it. If it's the client's, add it to the scope or retire it." });
  }
  return out.filter((s) => !dismissed.has(s.id) && !made.has(s.id));
}

/** Evidence for a finding: each source behind the entity, with its grade and hash. */
export function evidenceOf(p: ProjectFile, entityId: string): Evidence[] {
  const e = (p.intelEntities ?? []).find((x) => x.id === entityId);
  if (!e) return [];
  const ids = [...new Set(e.facts.map((f) => f.source))];
  return ids
    .map((id) => (p.intelSources ?? []).find((s) => s.id === id))
    .filter((s): s is IntelSource => !!s)
    .map((s) => ({
      tool: `Intel: ${s.collector}`,
      time: s.at,
      text: `${s.name}\n${s.url}\nGrade ${s.grade} · ${s.mode}\n\n${e.facts.filter((f) => f.source === s.id).map((f) => `${f.key}: ${f.value}`).join("\n")}\n\n${s.copy.slice(0, 4000)}`,
      sha256: s.sha256,
    }));
}

export function toFinding(p: ProjectFile, s: Suggestion): FindingRec {
  const e = (p.intelEntities ?? []).find((x) => x.id === s.entity);
  const now = Date.now();
  return { id: uid(), title: s.title, severity: s.severity, status: "open", target: e?.label ?? "", detail: s.detail, fix: s.fix, cwe: s.cwe, source: s.id, evidence: evidenceOf(p, s.entity), created: now, updated: now };
}

export interface Candidate {
  a: string;
  b: string;
  score: number;
  why: string[];
}

const tokens = (s: string) => new Set(s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter((t) => t.length > 1));
function handles(e: IntelEntity): Set<string> {
  const out = new Set<string>();
  for (const v of [e.label, ...e.facts.map((f) => f.value)]) {
    const t = v.trim().replace(/^@/, "").toLowerCase();
    if (/\s/.test(t)) continue;
    const h = t.split("@")[0].replace(/[^a-z0-9]/g, "").replace(/\d+$/, "");
    if (h.length < 4) continue;
    out.add(h);
    for (const suf of ["dev", "it", "admin", "work"]) if (h.endsWith(suf) && h.length - suf.length >= 4) out.add(h.slice(0, -suf.length));
  }
  return out;
}
function nameHandles(label: string): Set<string> {
  const parts = label.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/\s+/).filter(Boolean);
  if (parts.length < 2) return new Set();
  const [f, l] = [parts[0], parts[parts.length - 1]];
  return new Set([f[0] + l, f + l, f + l[0]]);
}

/** Pairs that might be the same, like the engine's `resolve_entities`. Nothing merges by itself. */
export function duplicates(p: ProjectFile): Candidate[] {
  const ents = p.intelEntities ?? [];
  const dismissed = new Set(p.intelDismissed ?? []);
  const out: Candidate[] = [];
  const people = (t: EntityType) => t === "person" || t === "account";
  for (let i = 0; i < ents.length; i++)
    for (let j = i + 1; j < ents.length; j++) {
      const [a, b] = [ents[i], ents[j]];
      if (a.type !== b.type && !(people(a.type) && people(b.type))) continue;
      if (dismissed.has(`dup:${a.id}:${b.id}`) || dismissed.has(`dup:${b.id}:${a.id}`)) continue;
      if ((p.intelLinks ?? []).some((l) => (l.a === a.id && l.b === b.id) || (l.a === b.id && l.b === a.id))) continue;
      let score = 0;
      const why: string[] = [];
      const ta = tokens(a.label), tb = tokens(b.label);
      const common = [...ta].filter((t) => tb.has(t)).length;
      if (common && common === Math.min(ta.size, tb.size)) {
        score += ta.size === tb.size && common === ta.size ? 50 : 40;
        why.push("Same name");
      }
      const ha = handles(a), hb = handles(b);
      const shared = [...ha].find((h) => hb.has(h));
      if (shared) {
        score += 45;
        why.push(`Same username ${shared}`);
      } else {
        const fit = [...nameHandles(a.label)].find((h) => hb.has(h)) ?? [...nameHandles(b.label)].find((h) => ha.has(h));
        if (fit) {
          score += 40;
          why.push(`Username ${fit} fits the name`);
        }
      }
      score = Math.min(score, 99);
      if (score >= 40) out.push({ a: a.id, b: b.id, score, why });
    }
  return out.sort((x, y) => y.score - x.score);
}

/** MITRE ATT&CK reconnaissance techniques and the entities that cover them. */
export const ATTCK: { id: string; name: string; test: (e: IntelEntity) => boolean }[] = [
  { id: "T1589.001", name: "Credentials", test: (e) => e.type === "exposure" },
  { id: "T1589.002", name: "Email addresses", test: (e) => e.type === "email" },
  { id: "T1589.003", name: "Employee names", test: (e) => e.type === "person" },
  { id: "T1590.002", name: "DNS", test: (e) => e.type === "domain" },
  { id: "T1590.005", name: "IP addresses", test: (e) => e.type === "ip" },
  { id: "T1591.001", name: "Physical locations", test: (e) => e.type === "place" || e.type === "vehicle" },
  { id: "T1591.002", name: "Business relationships", test: (e) => e.type === "org" || e.type === "interest" },
  { id: "T1592.002", name: "Software", test: (e) => e.type === "tech" },
  { id: "T1593.001", name: "Social media", test: (e) => e.type === "account" && !/code/i.test(e.sub ?? "") },
  { id: "T1593.003", name: "Code repositories", test: (e) => e.type === "account" && /code/i.test(e.sub ?? "") },
  { id: "T1594", name: "Victim-owned websites", test: (e) => e.type === "doc" },
  { id: "T1596.003", name: "Digital certificates", test: (e) => e.type === "cert" },
];
export const coverage = (p: ProjectFile) => ATTCK.map((t) => ({ ...t, entities: (p.intelEntities ?? []).filter(t.test).map((e) => e.id) }));

export interface TimelineItem {
  when: string;
  text: string;
  entity: string;
  source: string;
  conflict?: boolean;
}
export function timeline(p: ProjectFile): TimelineItem[] {
  const byId = new Map((p.intelEntities ?? []).map((e) => [e.id, e]));
  const items: TimelineItem[] = (p.intelEntities ?? []).map((e) => ({ when: e.first, text: `${TYPE_INFO[e.type].label} first seen: ${e.label}`, entity: e.id, source: e.facts[0]?.source ?? "" }));
  for (const l of p.intelLinks ?? [])
    if (l.until) {
      const a = byId.get(l.a), b = byId.get(l.b);
      if (a && b) items.push({ when: l.until, text: `${b.type === "person" ? b.label : a.label}: ${l.label} role ends`, entity: b.type === "person" ? b.id : a.id, source: l.source });
    }
  for (const c of contradictions(p)) {
    const l = (p.intelLinks ?? []).find((x) => x.id === c.links[0]);
    items.push({ when: l?.until ?? "", text: `Contradiction: ${c.title}`, entity: c.entities[0], source: l?.source ?? "", conflict: true });
  }
  return items.sort((a, b) => b.when.localeCompare(a.when));
}

// ---------------------------------------------------------------------- collector results

const grades: Record<string, string> = { Project: "A1", DNS: "A1", "Certificate transparency": "A1", RDAP: "A2", "Website crawl": "B2", "Document metadata": "A1", "Email pattern": "C3", "Breach exposure": "B2", "Manual capture": "B2" };
export const gradeFor = (collector: string) => grades[collector] ?? "C3";

/** The domain everything hangs off: the first in-scope domain rule. */
export function rootDomain(p: ProjectFile): string {
  const r = (p.scope?.include ?? []).find((x) => !parseIp(x.split("/")[0]) && /[a-z]/i.test(x));
  return (r ?? "").replace(/^\*\./, "");
}

export function orgEntity(p: ProjectFile, src: IntelSource): IntelEntity {
  return upsert(p, "org", p.client?.trim() || p.name, src, [], { sub: "The client" });
}

export interface CtResult {
  domain: string;
  names: string[];
  related: string[];
  certificates: number;
}
export function addCt(p: ProjectFile, r: CtResult, src: IntelSource) {
  const root = upsert(p, "domain", r.domain, src, [["Certificates logged", String(r.certificates)]]);
  for (const n of r.names) if (n !== r.domain) link(p, root, upsert(p, "domain", n, src, [["Seen as", "Name on a logged certificate"]], { sub: "Subdomain" }), "subdomain", src);
  for (const n of r.related) {
    const d = upsert(p, "domain", n, src, [["Seen as", `On the same certificate as a name under ${r.domain}`]], { verified: false, sub: "Shares a certificate" });
    link(p, root, d, "also names", src);
  }
}

export interface PageFacts {
  url: string;
  title: string;
  generator: string;
  emails: string[];
  documents: string[];
  pages: string[];
  profiles: string[];
}
export function addCrawl(p: ProjectFile, pages: PageFacts[], src: IntelSource) {
  if (!pages.length) return;
  const host = hostOf(pages[0].url);
  const site = upsert(p, "domain", host, src, [["Website", pages[0].title || pages[0].url]], { sub: "Website" });
  const org = orgEntity(p, src);
  link(p, org, site, "website", src);
  for (const pg of pages) {
    if (pg.generator) link(p, site, upsert(p, "tech", pg.generator, src, [["Seen as", `Generator tag on ${pg.url}`]]), "runs", src);
    for (const m of pg.emails) {
      const e = upsert(p, "email", m, src, [["Seen on", pg.url]]);
      if (e.scope === "in") link(p, org, e, "address", src);
    }
    for (const d of pg.documents) link(p, site, upsert(p, "doc", d.split("/").pop() || d, src, [["Address", d]], { sub: "Linked file" }), "hosts", src);
    for (const pr of pg.profiles) {
      const acc = upsert(p, "account", pr, src, [["Address", pr], ["Linked from", pg.url]], { verified: false, sub: "Linked profile (not opened)" });
      // A page about one person isn't the company's, even when its website links to it.
      if (!isProfile(pr)) link(p, org, acc, "company page", src);
    }
  }
}

/** Where an account is, from its address. */
export function platformOf(url: string): string {
  const h = hostOf(url).replace(/^(www|m|mobile)\./, "").toLowerCase();
  const known: [RegExp, string][] = [[/facebook\.|fb\.com/, "Facebook"], [/instagram\./, "Instagram"], [/linkedin\./, "LinkedIn"], [/^(x|twitter)\.com$/, "X"], [/tiktok\./, "TikTok"], [/youtube\.|youtu\.be/, "YouTube"], [/reddit\./, "Reddit"], [/github\./, "GitHub"], [/gitlab\./, "GitLab"], [/pinterest\./, "Pinterest"], [/mastodon/, "Mastodon"], [/bsky\./, "Bluesky"], [/threads\./, "Threads"], [/xing\./, "Xing"]];
  return known.find(([re]) => re.test(h))?.[1] ?? h;
}
/** The account's own name in its address. */
export function handleOf(url: string): string {
  const parts = url.trim().replace(/^[a-z]+:\/\//i, "").replace(/[?#].*$/, "").replace(/\/+$/, "").split("/");
  const last = parts.length > 1 ? parts[parts.length - 1] : parts[0];
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}
export const isProfile = (url: string) => /linkedin\.[a-z.]+\/in\/|xing\.com\/profile\//i.test(url);

export interface DocMeta {
  kind: string;
  author: string;
  creator: string;
  producer: string;
  title: string;
  created: string;
  modified: string;
  last_modified_by: string;
  company: string;
}
/** Saves what was in a file, with a line to whoever or wherever it points to. */
export function addFileFacts(p: ProjectFile, name: string, sub: string, facts: [string, string][], src: IntelSource): IntelEntity {
  const f = upsert(p, "doc", name, src, facts, { sub });
  for (const [k, v] of facts) {
    if (k !== "From" && k !== "To") continue;
    for (const m of v.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g)?.slice(0, 5) ?? []) link(p, f, upsert(p, "email", m, src, [["Seen in", name]]), k === "From" ? "sent from" : "sent to", src);
  }
  return f;
}
export function addDocMeta(p: ProjectFile, name: string, m: DocMeta, src: IntelSource): IntelEntity {
  const facts: [string, string][] = [["Author", m.author], ["Last modified by", m.last_modified_by], ["Made with", [m.creator, m.producer].filter(Boolean).join(" · ")], ["Title", m.title], ["Created", m.created], ["Company", m.company]];
  const doc = upsert(p, "doc", name, src, facts.filter(([, v]) => v), { sub: `${m.kind} file` });
  for (const who of new Set([m.author, m.last_modified_by].filter((x) => x && x.length < 60))) {
    const person = upsert(p, "person", who, src, [["Seen as", `Author field of ${name}`]], { sub: "Document author" });
    link(p, doc, person, "author", src);
  }
  return doc;
}

export function addBreaches(p: ProjectFile, list: { email: string; breaches: string[] }[], src: IntelSource) {
  for (const x of list) {
    const e = upsert(p, "email", x.email, src, [["Breaches", x.breaches.join(", ")]]);
    const exp = upsert(p, "exposure", `${x.email} in ${x.breaches.length} breach${x.breaches.length === 1 ? "" : "es"}`, src, [["Address", x.email], ["Breaches", x.breaches.join(", ")], ["Note", "No password values are fetched or stored"]], { sub: x.breaches.join(", ") });
    link(p, e, exp, "found in", src);
  }
}

// ---------------------------------------------------------------------- report and export

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
/** A name shown in a report, redacted when the rules say so. */
export function shown(e: IntelEntity, redact: boolean): string {
  if (!redact || !e.pii) return e.label;
  return `[redacted ${TYPE_INFO[e.type].label.toLowerCase()}${e.sub ? `: ${e.sub}` : ""}]`;
}

export function reportMarkdown(p: ProjectFile): string {
  const roe = p.intelRoe;
  if (!roe?.inReport || !p.intelEntities?.length) return "";
  const r = roe.redact;
  const cov = coverage(p).filter((c) => c.entities.length);
  const top = [...p.intelEntities].sort((a, b) => b.confidence - a.confidence).slice(0, 25);
  const srcs = p.intelSources ?? [];
  return [
    "## Intelligence summary",
    "",
    `Open-source collection authorized by ${roe.authorizedBy}${roe.basis ? ` (${roe.basis})` : ""}${roe.from ? `, ${roe.from} to ${roe.to || "ongoing"}` : ""}. ${p.intelEntities.length} entities from ${srcs.length} sources. Method: PTES intelligence gathering and NIST SP 800-115 review techniques; passive collection first, active collection only against the agreed scope.${r ? " Personal data is redacted." : ""}`,
    "",
    "| Entity | Type | Grade | Source |",
    "| --- | --- | --- | --- |",
    ...top.map((e) => `| ${shown(e, r).replace(/\|/g, "\\|")} | ${TYPE_INFO[e.type].label} | ${e.grade} (${e.confidence}%) | ${srcs.find((s) => s.id === e.facts[0]?.source)?.collector ?? ""} |`),
    "",
    cov.length ? `MITRE ATT&CK reconnaissance coverage: ${cov.map((c) => `${c.id} ${c.name} (${c.entities.length})`).join(", ")}.` : "",
    "",
  ].join("\n");
}

export function reportHtml(p: ProjectFile): string {
  const roe = p.intelRoe;
  if (!roe?.inReport || !p.intelEntities?.length) return "";
  const r = roe.redact;
  const srcs = p.intelSources ?? [];
  const top = [...p.intelEntities].sort((a, b) => b.confidence - a.confidence).slice(0, 25);
  return `<h2>Intelligence summary</h2><p>Open-source collection authorized by ${esc(roe.authorizedBy)}. ${p.intelEntities.length} entities from ${srcs.length} sources. Passive collection first, active collection only against the agreed scope.${r ? " Personal data is redacted." : ""}</p>
<table><tr><th>Entity</th><th>Type</th><th>Grade</th><th>Source</th></tr>${top.map((e) => `<tr><td>${esc(shown(e, r))}</td><td>${TYPE_INFO[e.type].label}</td><td>${e.grade}</td><td>${esc(srcs.find((s) => s.id === e.facts[0]?.source)?.collector ?? "")}</td></tr>`).join("")}</table>`;
}

/** A STIX 2.1 bundle of the graph, for other tools. Personal data is left out when redacting. */
export function stix(p: ProjectFile, redact = p.intelRoe?.redact ?? true): object {
  const now = new Date().toISOString();
  const sid = (e: IntelEntity) => {
    const t = { domain: "domain-name", ip: e.label.includes(":") ? "ipv6-addr" : "ipv4-addr", email: "email-addr", org: "identity", person: "identity", cert: "x509-certificate", account: "user-account", tech: "software", place: "location", doc: "file" }[e.type as string] ?? "note";
    return `${t}--${uuidFrom(e.id)}`;
  };
  const objects: Record<string, unknown>[] = [];
  const keep = (p.intelEntities ?? []).filter((e) => !(redact && e.pii));
  const kept = new Set(keep.map((e) => e.id));
  for (const e of keep) {
    const id = sid(e);
    const type = id.split("--")[0];
    const base = { type, spec_version: "2.1", id, created: new Date(e.created).toISOString(), modified: now, confidence: e.confidence };
    const v = {
      "domain-name": { value: e.label },
      "ipv4-addr": { value: e.label },
      "ipv6-addr": { value: e.label },
      "email-addr": { value: e.label },
      identity: { name: e.label, identity_class: e.type === "person" ? "individual" : "organization" },
      "x509-certificate": { subject: e.label },
      "user-account": { account_login: e.label },
      software: { name: e.label },
      location: { name: e.label },
      file: { name: e.label },
      note: { content: `${TYPE_INFO[e.type].label}: ${e.label}`, object_refs: [] },
    }[type];
    objects.push({ ...base, ...v });
  }
  for (const l of p.intelLinks ?? []) {
    if (!kept.has(l.a) || !kept.has(l.b)) continue;
    const a = keep.find((e) => e.id === l.a)!, b = keep.find((e) => e.id === l.b)!;
    objects.push({ type: "relationship", spec_version: "2.1", id: `relationship--${uuidFrom(l.id)}`, created: now, modified: now, relationship_type: l.label.replace(/[^a-z0-9]+/gi, "-").toLowerCase(), source_ref: sid(a), target_ref: sid(b), confidence: l.verified ? 85 : 50 });
  }
  return { type: "bundle", id: `bundle--${uuidFrom(uid() + uid())}`, objects };
}

function uuidFrom(s: string): string {
  const h = [...(s + "0".repeat(32))].map((c) => (c.charCodeAt(0) % 16).toString(16)).join("").slice(0, 32);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
