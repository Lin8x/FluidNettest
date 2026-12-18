import { describe, expect, it } from "vitest";
import {
  addBreaches,
  addCrawl,
  addCt,
  addDocMeta,
  addSource,
  asOf,
  confidenceOf,
  contradictions,
  coverage,
  defaultRoe,
  duplicates,
  gate,
  link,
  merge,
  purgeExpired,
  reportMarkdown,
  stix,
  suggestions,
  toFinding,
  upsert,
  type IntelRoe,
} from "../src/core/intel";
import { newProject, validateProject, type ProjectFile } from "../src/core/project";
import { markdown } from "../src/core/report";
import { fromFields, toFields } from "../src/sync/ops";

// Made-up client: example domains and documentation addresses only.
function project(): ProjectFile {
  const p = newProject("Birchwood Dental", "client");
  p.client = "Birchwood Dental Group";
  p.scope = { include: ["*.birchwood-dental.example", "10.20.0.0/24"], exclude: ["vpn.birchwood-dental.example"] };
  p.intelRoe = { ...defaultRoe(p), authorizedBy: "Practice owner", from: "2026-12-01", to: "2027-01-31", categories: ["infrastructure", "organization", "staffWork"], people: ["Mara Okafor", "Jonas Weber"] } satisfies IntelRoe;
  return p;
}
const src = (p: ProjectFile, collector = "DNS", grade = "A1", at = Date.parse("2026-12-15T09:00:00Z")) => addSource(p, { name: collector, url: "x", collector, mode: "passive", grade, copy: `${collector} raw`, at });

describe("intel gate", () => {
  it("needs rules, a window, an allowed category and a covered person", () => {
    const p = project();
    const t = "2026-12-18";
    expect(gate({ ...p, intelRoe: null }, { mode: "passive", category: "infrastructure", target: "birchwood-dental.example", today: t }).allowed).toBe(false);
    expect(gate(p, { mode: "passive", category: "infrastructure", target: "www.birchwood-dental.example", today: t }).allowed).toBe(true);
    expect(gate(p, { mode: "passive", category: "infrastructure", target: "www.birchwood-dental.example", today: "2027-02-01" }).allowed).toBe(false);
    expect(gate(p, { mode: "manual", category: "finance", today: t }).allowed).toBe(false);
    expect(gate(p, { mode: "manual", category: "staffWork", person: "mara  okafor", today: t }).allowed).toBe(true);
    expect(gate(p, { mode: "manual", category: "staffWork", person: "Jun Park", today: t }).reason).toMatch(/name and role only/);
  });

  it("keeps outside-scope targets as leads and allows only passive lookups of addresses in-scope names point to", () => {
    const p = project();
    const t = "2026-12-18";
    expect(gate(p, { mode: "passive", category: "infrastructure", target: "birchwood-smiles.example", today: t })).toMatchObject({ allowed: false, lead: true });
    expect(gate(p, { mode: "active", category: "infrastructure", target: "https://vpn.birchwood-dental.example/", today: t }).allowed).toBe(false);
    expect(gate(p, { mode: "passive", category: "infrastructure", target: "203.0.113.40", via: "portal.birchwood-dental.example", today: t }).allowed).toBe(true);
    expect(gate(p, { mode: "active", category: "infrastructure", target: "203.0.113.40", via: "portal.birchwood-dental.example", today: t })).toMatchObject({ allowed: false, lead: true });
  });

  it("asks for consent before personal accounts", () => {
    const p = project();
    p.intelRoe!.categories.push("staffPersonal");
    const r = { mode: "manual" as const, category: "staffPersonal" as const, person: "Mara Okafor", today: "2026-12-18" };
    expect(gate(p, r).allowed).toBe(false);
    p.intelRoe!.consent.push("Mara Okafor");
    expect(gate(p, r).allowed).toBe(true);
  });
});

describe("intel graph", () => {
  it("grades, hashes and classifies what collectors find", async () => {
    const p = project();
    const s = await src(p, "Certificate transparency");
    expect(s.sha256).toMatch(/^[0-9a-f]{64}$/);
    addCt(p, { domain: "birchwood-dental.example", names: ["birchwood-dental.example", "portal.birchwood-dental.example"], related: ["birchwood-smiles.example"], certificates: 3 }, s);
    const byLabel = (l: string) => p.intelEntities!.find((e) => e.label === l)!;
    expect(byLabel("portal.birchwood-dental.example").scope).toBe("in");
    expect(byLabel("birchwood-smiles.example")).toMatchObject({ scope: "out", verified: false });
    expect(byLabel("birchwood-dental.example").confidence).toBe(confidenceOf("A1"));
    expect(confidenceOf("A1")).toBeGreaterThan(confidenceOf("C3"));
    expect(confidenceOf("F6")).toBe(10);
    // Suggest a finding for the outside-scope name on a shared certificate.
    expect(suggestions(p).map((x) => x.id)).toContain(`intel.shared-cert:${byLabel("birchwood-smiles.example").id}`);
  });

  it("reads a crawl, document metadata and breaches into entities and possible findings", async () => {
    const p = project();
    const web = await src(p, "Website crawl", "B2");
    addCrawl(p, [{ url: "https://www.birchwood-dental.example/team", title: "Team", generator: "WordPress 6.2", emails: ["m.okafor@birchwood-dental.example", "someone@gmail.example"], documents: ["https://www.birchwood-dental.example/f/new-patient-form.pdf"], pages: [], profiles: ["https://social.example/birchwood"] }], web);
    expect(p.intelEntities!.find((e) => e.label === "someone@gmail.example")!.scope).toBe("out");
    const meta = await src(p, "Document metadata");
    addDocMeta(p, "new-patient-form.pdf", { kind: "PDF", author: "mokafor", creator: "Word 2016", producer: "", title: "", created: "2025-03-04", modified: "", last_modified_by: "", company: "" }, meta);
    const br = await src(p, "Breach exposure", "B2");
    addBreaches(p, [{ email: "m.okafor@birchwood-dental.example", breaches: ["Quillforum"] }], br);
    const ids = suggestions(p).map((s) => s.id.split(":")[0]);
    expect(ids).toEqual(expect.arrayContaining(["intel.breach", "intel.doc-meta", "intel.generator"]));
    // A finding carries the sources as evidence, with their hashes.
    const s = suggestions(p).find((x) => x.id.startsWith("intel.breach"))!;
    const f = toFinding(p, s);
    expect(f.evidence[0].sha256).toBe(br.sha256);
    expect(f.evidence[0].text).toContain("Quillforum");
    p.findings.push(f);
    expect(suggestions(p).some((x) => x.id === s.id)).toBe(false);
  });

  it("finds a former contractor still listed as a contact, and shows the graph as of a date", async () => {
    const p = project();
    const s = await src(p, "RDAP", "A2");
    const org = upsert(p, "org", "Birchwood Dental Group", s);
    const dom = upsert(p, "domain", "birchwood-dental.example", s);
    const jonas = upsert(p, "person", "Jonas Weber", s);
    link(p, org, dom, "owns", s, { since: "2019-03" });
    link(p, org, jonas, "contractor", s, { since: "2021-01", until: "2023-06" });
    link(p, jonas, dom, "tech contact", s, { since: "2023-08" });
    expect(jonas.scope).toBe("pin");
    expect(upsert(p, "person", "Jun Park", s).scope).toBe("pout");
    const c = contradictions(p);
    expect(c).toHaveLength(1);
    expect(c[0].title).toMatch(/Jonas Weber left Birchwood Dental Group/);
    expect(suggestions(p).some((x) => x.id.startsWith("intel.stale-contact"))).toBe(true);
    const then = asOf(p, "2022-06");
    expect(then.links.map((l) => l.label).sort()).toEqual(["contractor", "owns"]);
    expect(asOf(p, "2024-01").links.find((l) => l.label === "contractor")!.ended).toBe(true);
  });

  it("suggests duplicates and merges them without losing facts or links", async () => {
    const p = project();
    const s = await src(p, "Website crawl", "B2");
    const mara = upsert(p, "person", "Mara Okafor", s, [["Work email", "m.okafor@birchwood-dental.example"]]);
    const author = upsert(p, "person", "mokafor", s, [["Seen as", "Author of a form"]]);
    const doc = upsert(p, "doc", "form.pdf", s);
    link(p, doc, author, "author", s);
    upsert(p, "org", "Copperline IT", s);
    upsert(p, "org", "Copperline IT Services Ltd", s);
    const d = duplicates(p);
    expect(d.find((x) => x.a === mara.id && x.b === author.id)?.why.join()).toMatch(/mokafor/);
    expect(d.some((x) => x.why.includes("Same name"))).toBe(true);
    merge(p, mara.id, author.id);
    expect(p.intelEntities!.some((e) => e.id === author.id)).toBe(false);
    expect(p.intelLinks![0]).toMatchObject({ a: doc.id, b: mara.id });
    expect(mara.facts.map((f) => f.value)).toContain("mokafor");
    p.intelDismissed = [`dup:${d.find((x) => x.why.includes("Same name"))!.a}:${d.find((x) => x.why.includes("Same name"))!.b}`];
    expect(duplicates(p).some((x) => x.why.includes("Same name"))).toBe(false);
  });
});

describe("intel output", () => {
  it("adds a redacted intelligence section to the report and exports STIX without personal data", async () => {
    const p = project();
    const s = await src(p, "Website crawl", "B2");
    upsert(p, "person", "Mara Okafor", s, [["Role", "IT manager"]], { sub: "IT manager" });
    upsert(p, "domain", "portal.birchwood-dental.example", s);
    const md = markdown(p);
    expect(md).toContain("## Intelligence summary");
    expect(md).toContain("[redacted person: IT manager]");
    expect(md).not.toContain("Mara Okafor");
    expect(reportMarkdown({ ...p, intelRoe: { ...p.intelRoe!, inReport: false } })).toBe("");
    const b = stix(p) as { objects: { type: string; value?: string; name?: string }[] };
    expect(b.objects.some((o) => o.value === "portal.birchwood-dental.example")).toBe(true);
    expect(JSON.stringify(b)).not.toContain("Mara");
    expect(coverage(p).find((c) => c.id === "T1590.002")!.entities).toHaveLength(1);
  });

  it("deletes Intel data after the retention period but keeps findings", async () => {
    const p = project();
    const s = await src(p);
    upsert(p, "domain", "birchwood-dental.example", s);
    p.findings.push({ id: "f", title: "x", severity: "low", status: "open", target: "", detail: "", fix: "", source: "manual", evidence: [], created: 0, updated: 0 });
    expect(purgeExpired(p, new Date("2027-03-01"))).toBe(false);
    expect(purgeExpired(p, new Date("2027-05-02"))).toBe(true);
    expect(p.intelEntities).toEqual([]);
    expect(p.findings).toHaveLength(1);
  });

  it("survives a save, reload and sync round trip", async () => {
    const p = project();
    const s = await src(p);
    const a = upsert(p, "domain", "birchwood-dental.example", s);
    const b = upsert(p, "domain", "www.birchwood-dental.example", s);
    link(p, a, b, "subdomain", s);
    const back = validateProject(JSON.parse(JSON.stringify(p)));
    expect(back.intelEntities).toHaveLength(2);
    const synced = fromFields(toFields(p), { created: p.created, modified: p.modified });
    expect(synced.intelEntities!.map((e) => e.label).sort()).toEqual(["birchwood-dental.example", "www.birchwood-dental.example"]);
    expect(synced.intelLinks).toHaveLength(1);
    expect(synced.intelSources![0].sha256).toBe(s.sha256);
    expect(synced.intelRoe!.people).toEqual(["Mara Okafor", "Jonas Weber"]);
    expect(validateProject({ format: "fluidnettest", name: "old" }).intelEntities).toEqual([]);
  });
});
