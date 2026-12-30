import { describe, expect, it } from "vitest";
import { buildAtlas, clashes, factsOf, fits, GATEWAY, hasOf, leaveList, openClaims, possible, type Item } from "../src/core/atlas";
import { readFacts, saveFacts } from "../src/core/facts";
import { mergeSeen } from "../src/core/devices";
import * as I from "../src/core/intel";
import { arrKey, computeLayout, freeze, tidy, reorder, type LayoutInput, type Node } from "../src/core/maplayout";
import { newProject, uid, type FindingRec, type ProjectFile } from "../src/core/project";
import { fromFields, toFields, diff } from "../src/sync/ops";

const finding = (x: Partial<FindingRec>): FindingRec => ({ id: uid(), title: "Telnet open", severity: "high", status: "open", target: "10.0.0.70", detail: "", fix: "", source: "port.23", evidence: [], created: 1, updated: 1, ...x });

function office(): ProjectFile {
  const p = newProject("Office");
  p.scope = { include: ["10.0.0.0/24", "birchwood.example"], exclude: [] };
  p.devices = mergeSeen([], [
    { ip: "10.0.0.1", mac: "3c:4a:92:10:7e:01", hostname: "gateway", kind: "Router or network gear" },
    { ip: "10.0.0.10", mac: "aa:aa:aa:aa:aa:10", hostname: "files", kind: "NAS" },
    { ip: "10.0.0.51", mac: "aa:aa:aa:aa:aa:51", hostname: "front-desk", kind: "Computer" },
    { ip: "10.0.0.70", mac: "aa:aa:aa:aa:aa:70", kind: "IP camera", vendor: "CamCo" },
  ], 1000).devices;
  const add = (tool: string, args: object, r: unknown, at = 2000) => (p.toolFacts = saveFacts(p.toolFacts ?? [], tool, readFacts(tool, args as never, r), at));
  p.toolFacts = [{ id: "net|10.0.0.1", tool: "net", target: "10.0.0.1", at: 1500, list: [["Role", GATEWAY]] }];
  add("scan", {}, [{ host: "10.0.0.70", ip: "10.0.0.70", port: 23, open: true, service: "Telnet", banner: "" }, { host: "10.0.0.70", ip: "10.0.0.70", port: 80, open: true, service: "HTTP", banner: "" }]);
  add("tls", {}, { host: "birchwood.example", ip: "198.51.100.7", protocol: "TLS 1.3", chain: [{ names: ["birchwood.example"], sha256: "ab".repeat(32) }], checks: [] });
  add("tls", {}, { host: "10.0.0.10", ip: "10.0.0.10", protocol: "TLS 1.3", chain: [{ names: ["birchwood.example"], sha256: "ab".repeat(32) }], checks: [] });
  return p;
}
const by = (p: ProjectFile, s: string): Item => {
  const a = buildAtlas(p), i = a.items.find((x) => x.ip === s || x.name === s);
  if (!i) throw new Error(`No ${s} in ${a.items.map((x) => x.name || x.ip)}`);
  return i;
};

describe("one record per thing", () => {
  it("joins a device with what each tool said about it", () => {
    const cam = by(office(), "10.0.0.70");
    expect(cam.kind).toBe("camera");
    expect(cam.from.map((f) => f.tool).sort()).toEqual(["devices", "scan"]);
    expect(factsOf(cam).find(([k]) => k === "Open ports")?.[1][0].v).toBe("23 Telnet, 80 HTTP");
  });
  it("puts the way out of this device at the top, and only assumes the rest", () => {
    const p = office(), a = buildAtlas(p), gw = by(p, "10.0.0.1");
    expect(gw.kind).toBe("router");
    expect([gw.via, gw.how]).toEqual(["inet", "sure"]);
    expect(a.items.filter((i) => i.via === gw.id).every((i) => i.how === "guess")).toBe(true);
    expect(openClaims(a).filter((c) => c.area === "net")).toHaveLength(1);
  });
  it("sees that a site and a device show the same certificate", () => {
    const p = office(), l = buildAtlas(p).links.find((x) => x.label === "Served by")!;
    expect([l.a, l.b, l.how]).toEqual([by(p, "birchwood.example").id, by(p, "10.0.0.10").id, "sure"]);
  });
  it("keeps your changes when a tool runs again, and what the tool said", () => {
    const p = office(), cam = by(p, "10.0.0.70"), nas = by(p, "10.0.0.10");
    p.mapItems = [{ id: "sw", kind: "switch", name: "Back office switch", created: 3 }];
    p.mapSet = [{ id: cam.id, via: "sw", how: "sure", room: "Hall", name: "Door camera" }, { id: "sw", via: by(p, "10.0.0.1").id }];
    p.devices = mergeSeen(p.devices!, [{ ip: "10.0.0.70", mac: "aa:aa:aa:aa:aa:70", hostname: "cam-1" }], 9000).devices;
    const now = by(p, "10.0.0.70");
    expect(now).toMatchObject({ name: "Door camera", via: "sw", how: "sure", own: true, room: "Hall", auto: { how: "guess", via: by(p, "10.0.0.1").id } });
    expect(nas.id).toBe(by(p, "10.0.0.10").id);
  });
  it("fills in something you added once a scan finds its address", () => {
    const p = office();
    p.mapItems = [{ id: "m1", kind: "printer", name: "Label printer", ip: "10.0.0.88", created: 1 }];
    p.devices = mergeSeen(p.devices!, [{ ip: "10.0.0.88", mac: "aa:aa:aa:aa:aa:88", kind: "Printer" }], 5000).devices;
    const it = by(p, "Label printer");
    expect(it.id).toBe("m1");
    expect(it.device).toBeTruthy();
    expect(buildAtlas(p).items.filter((i) => i.ip === "10.0.0.88")).toHaveLength(1);
  });
  it("lets go of a loop made by edits on two devices", () => {
    const p = office();
    p.mapItems = [{ id: "a", kind: "switch", name: "A", created: 1 }, { id: "b", kind: "switch", name: "B", created: 1 }];
    p.mapSet = [{ id: "a", via: "b" }, { id: "b", via: "a" }];
    const a = buildAtlas(p);
    expect([a.get("a")!.via, a.get("b")!.via].filter(Boolean)).toHaveLength(1);
    expect(fits(a, a.get("a")!, a.get("a")!)).toBe(false);
  });
  it("shows open findings on the thing they are about", () => {
    const p = office();
    p.findings = [finding({}), finding({ id: "f2", status: "fixed" })];
    expect(by(p, "10.0.0.70").problems).toHaveLength(1);
    expect(possible(p, buildAtlas(p)).some((x) => x.id.startsWith("port.23"))).toBe(false);
    p.findings = [];
    expect(possible(p, buildAtlas(p))[0]).toMatchObject({ severity: "high", tool: "scan", item: by(p, "10.0.0.70").id });
  });
});

describe("people", () => {
  function team() {
    const p = office();
    const src = { id: "s1", collector: "Manual capture", name: "Team page", at: 1, grade: "B2" } as I.IntelSource;
    p.intelSources = [src];
    const add = (type: I.EntityType, label: string, facts: [string, string][] = [], sub = "") => I.upsert(p, type, label, src, facts, { sub })!;
    const boss = add("person", "Ines Falk", [], "Owner"), may = add("person", "May Ellison", [], "Office manager"), theo = add("person", "Theo Brandt", [], "Assistant");
    const mail = add("email", "m.ellison@birchwood.example");
    I.link(p, may, mail, "Uses", src, { verified: true });
    p.mapLinks = [{ id: "l1", a: `e:${may.id}`, b: by(p, "10.0.0.10").id, label: "Looks after", how: "sure", created: 1 }];
    return { p, boss, may, theo };
  }
  it("guesses who reports to whom from titles, as an assumption", () => {
    const { p, boss, may, theo } = team(), a = buildAtlas(p);
    expect(a.get(`e:${theo.id}`)!.via).toBe(`e:${may.id}`);
    expect(a.get(`e:${may.id}`)).toMatchObject({ via: `e:${boss.id}`, how: "guess" });
    expect(openClaims(a).filter((c) => c.area === "people")).toHaveLength(2);
  });
  it("lists what to take back when someone leaves", () => {
    const { p, may } = team(), a = buildAtlas(p);
    expect(hasOf(a, `e:${may.id}`, ["Looks after"])).toHaveLength(1);
    expect(leaveList(a, `e:${may.id}`).map((s) => s.text)).toEqual(["Choose who Theo Brandt reports to", "Close m.ellison@birchwood.example, or forward it", "Give files to someone else"]);
  });
});

describe("facts", () => {
  it("keeps what changed since the last answer", () => {
    const one = saveFacts([], "domain", readFacts("domain", {}, { domain: "a.example", spf: "v=spf1", dmarc: null, mx: [], ns: [], dkim: [], checks: [] }), 1);
    const two = saveFacts(one, "domain", readFacts("domain", {}, { domain: "a.example", spf: "v=spf1", dmarc: "v=DMARC1; p=reject", mx: [], ns: [], dkim: [], checks: [] }), 2);
    expect(two).toHaveLength(1);
    expect(two[0].was).toEqual([["Email protection", "SPF", 1]]);
    expect(saveFacts(two, "domain", [{ target: "a.example", list: [["Email protection", "None"]] }], 1)[0].at).toBe(2);
  });
  it("never keeps a factory password", () => {
    const f = readFacts("defcreds", {}, { hits: [{ target: "10.0.0.9", service: "SSH", user: "admin", password: "hunter2" }], safe: ["10.0.0.8"] });
    expect(JSON.stringify(f)).not.toContain("hunter2");
    expect(f).toHaveLength(2);
  });
  it("finds two tools that disagree", () => {
    const p = office();
    p.toolFacts!.push({ id: "rdap|birchwood.example", tool: "rdap", target: "birchwood.example", at: 5, list: [["Owner", "Birchwood Ltd"]] }, { id: "recon|birchwood.example", tool: "recon", target: "birchwood.example", at: 6, list: [["Owner", "Falk Ltd"]] });
    expect(clashes(buildAtlas(p))).toHaveLength(1);
  });
});

describe("sync", () => {
  it("carries the map, and leaves a newer app's records alone", () => {
    const p = office();
    p.mapItems = [{ id: "sw", kind: "switch", name: "Switch", created: 3 }];
    p.mapArr = [{ id: "wide-kind", n: { sw: { x: 18, y: 36, m: 1 } }, b: {} }];
    const f = toFields(p), back = fromFields(f, { id: "x", created: p.created, modified: p.modified } as never);
    expect(back.mapItems).toEqual(p.mapItems);
    expect(back.mapArr).toEqual(p.mapArr);
    expect(back.toolFacts).toHaveLength(p.toolFacts!.length);
    const newer = new Map(f).set("hologram:1:id", '"1"');
    expect(diff("lab", newer, f, () => "s", "me", () => "id")).toHaveLength(0);
  });
});

describe("map layout", () => {
  const input = (p: ProjectFile, tall = false, arr?: LayoutInput["arr"]): LayoutInput => {
    const a = buildAtlas(p);
    return { nodes: a.items, via: (id) => a.get(id)?.via, tall, group: "kind", arr };
  };
  const big = () => {
    const p = newProject("Big");
    p.devices = mergeSeen([], [{ ip: "10.0.0.1", kind: "Router or network gear" }, ...Array.from({ length: 120 }, (_, i) => ({ ip: `10.0.0.${i + 2}`, kind: ["Computer", "Printer", "Phone or tablet", "NAS"][i % 4] }))], 1).devices;
    p.mapItems = [1, 2, 3].map((n) => ({ id: `sw${n}`, kind: "switch" as const, name: `Switch ${n}`, created: 1 }));
    const gw = by(p, "10.0.0.1").id;
    p.mapSet = [...[1, 2, 3].map((n) => ({ id: `sw${n}`, via: gw, how: "sure" as const })), ...p.devices.slice(5, 60).map((d, i) => ({ id: `d:${d.id}`, via: `sw${(i % 3) + 1}`, how: "sure" as const }))];
    return p;
  };
  it("places everything, on the grid, without overlap, on wide and narrow windows", () => {
    for (const tall of [false, true]) {
      const inp = input(big(), tall), L = computeLayout(inp);
      expect(Object.keys(L.pos)).toHaveLength(inp.nodes.length);
      for (const b of L.boxes) expect([b.x % 18, b.y % 18].map(Math.abs)).toEqual([0, 0]);
      for (const a of L.boxes) for (const b of L.boxes) if (a.key < b.key) expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h, `${a.label} over ${b.label}`).toBe(false);
    }
  });
  it("keeps lines off other groups", () => {
    const L = computeLayout(input(big()));
    for (const l of L.lines) for (const b of L.boxes) {
      if (l.ids.some((id) => b.ids.includes(id)) || b.ids.includes(l.a)) continue;
      const cross = l.pts.slice(1).some((q, i) => Math.max(l.pts[i][0], q[0]) > b.x && Math.min(l.pts[i][0], q[0]) < b.x + b.w && Math.max(l.pts[i][1], q[1]) > b.y && Math.min(l.pts[i][1], q[1]) < b.y + b.h);
      expect(cross, `${l.sel} crosses ${b.label}`).toBe(false);
    }
  });
  it("tidies your own arrangement without moving what isn't in the way, and settles", () => {
    const p = big(), first = computeLayout(input(p)), arr = freeze(first);
    arr.n.sw1 = { x: first.pos.sw1.x + 7, y: first.pos.sw1.y + 5, m: 1 };
    const t = tidy({ ...input(p), arr });
    expect(Math.abs(t.n.sw1.x - first.pos.sw1.x)).toBeLessThanOrEqual(18);
    expect(tidy({ ...input(p), arr: t })).toEqual(t);
  });
  it("gives something new a free place in your arrangement", () => {
    const p = big(), arr = freeze(computeLayout(input(p)));
    p.mapItems!.push({ id: "new", kind: "switch", name: "New", created: 1 });
    p.mapSet!.push({ id: "new", via: "sw1" });
    const L = computeLayout(input(p, false, arr));
    expect(L.pos.sw1).toEqual({ x: arr.n.sw1.x, y: arr.n.sw1.y });
    for (const id of Object.keys(L.pos)) if (id !== "new") expect(Math.hypot(L.pos[id].x - L.pos.new.x, L.pos[id].y - L.pos.new.y)).toBeGreaterThan(40);
  });
  it("puts an item dropped in its own group at the nearest place", () => {
    const p = office(), inp = input(p), L = computeLayout(inp), box = L.boxes.find((b) => b.ids.length > 0)!;
    const arr = freeze(L);
    expect(reorder({ ...inp, arr }, box.ids[0], L.pos[box.ids[0]]).n[box.ids[0]]).toBeUndefined();
  });
  it("is quick with 500 devices", () => {
    const p = newProject("Huge");
    p.devices = mergeSeen([], Array.from({ length: 500 }, (_, i) => ({ ip: `10.0.${i >> 8}.${i & 255}`, kind: i ? "Computer" : "Router" })), 1).devices;
    const t = performance.now();
    computeLayout(input(p));
    expect(performance.now() - t).toBeLessThan(800);
  });
  it("names arrangements by window and grouping", () => expect(arrKey(true, "room")).toBe("tall-room"));
});
export type { Node };
