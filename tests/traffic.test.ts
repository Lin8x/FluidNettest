import { describe, expect, it } from "vitest";
import type { Packet } from "../src/core/pcap";
import { checkTraffic, saveSigns } from "../src/core/traffic";
import { allOn, dueJobs, heldBack, nextRun, ruleOf, runningJobs, setRule, useOf } from "../src/core/jobs";
import { mark, redo, remember, stepSince, undo, STEPS } from "../src/core/undo";
import { newProject, type ProjectFile } from "../src/core/project";

let no = 0;
const pk = (time: number, x: Partial<Packet>): Packet => ({ no: ++no, t: time / 1000, time, len: 100, src: "", dst: "", proto: "TCP", protos: ["ip", "tcp"], info: "", layers: [], bytes: new Uint8Array(), ...x });
const syn = (t: number, src: string, dst: string, dport: number, len = 60) => pk(t, { src, dst, sport: 40000, dport, len, info: `40000 → ${dport} [SYN] seq 1` });
const arp = (t: number, ip: string, mac: string) => pk(t, { src: mac, dst: "ff:ff:ff:ff:ff:ff", proto: "ARP", protos: ["arp"], info: `${ip} is at ${mac}` });
const ask = (t: number, src: string, dst: string) => pk(t, { src, dst, sport: 5000, dport: 53, proto: "DNS", protos: ["ip", "udp", "dns"], info: "Query" });
const kinds = (l: Packet[], c = {}) => checkTraffic(l, c).map((s) => s.kind);

describe("unusual traffic", () => {
  it("sees two devices that say they are the router, but not a shared virtual address", () => {
    const l = [arp(0, "10.0.0.1", "3c:4a:92:10:7e:01"), arp(5000, "10.0.0.1", "02:9f:c1:44:5a:07")];
    expect(checkTraffic(l, { gateway: "10.0.0.1" })[0]).toMatchObject({ kind: "two", sev: "high", who: "10.0.0.1" });
    expect(kinds([l[0], arp(5000, "10.0.0.1", "00:00:5e:00:01:0a")])).toEqual([]);
    expect(kinds([l[0], arp(3_600_000, "10.0.0.1", "02:9f:c1:44:5a:07")])).toEqual([]);
  });
  it("sees steady check-ins, but not normal browsing", () => {
    const beat = Array.from({ length: 8 }, (_, i) => syn(i * 60_000 + (i % 2) * 300, "10.0.0.70", "198.51.100.77", 443, 412));
    expect(checkTraffic(beat)[0]).toMatchObject({ kind: "beat", title: "Contacts the same outside address every 60 seconds" });
    expect(kinds([0, 9000, 80_000, 100_000, 300_000, 310_000, 500_000].map((t) => syn(t, "10.0.0.70", "198.51.100.77", 443)))).toEqual([]);
  });
  it("sees a device trying many ports, and leaves this app's scans out", () => {
    const l = Array.from({ length: 214 }, (_, i) => syn(i * 500, "10.0.0.62", "10.0.0.11", i + 1));
    expect(checkTraffic(l)[0]).toMatchObject({ kind: "knock", who: "10.0.0.62", peer: "10.0.0.11" });
    expect(kinds(l, { own: ["10.0.0.62"] })).toEqual([]);
  });
  it("sees another DNS server, but not the network's own resolver asking outside", () => {
    const l = [ask(0, "10.0.0.2", "10.0.0.1"), ask(1, "10.0.0.3", "10.0.0.5"), ask(2, "10.0.0.5", "9.9.9.9"), ask(3, "10.0.0.4", "192.0.2.53")];
    expect(checkTraffic(l, { gateway: "10.0.0.1", dns: ["10.0.0.5"] }).map((s) => s.who)).toEqual(["10.0.0.4"]);
  });
  it("sees a password in clear text without keeping it", () => {
    const l = [pk(1, { src: "10.0.0.5", dst: "10.0.0.70", dport: 23, proto: "Telnet", info: "Telnet: PASS hunter2", warn: "Telnet sent a login in clear text." })];
    const s = checkTraffic(l);
    expect(s[0]).toMatchObject({ kind: "clear", who: "10.0.0.70" });
    expect(JSON.stringify(s)).not.toContain("hunter2");
  });
  it("sees large uploads and new devices", () => {
    expect(kinds([pk(0, { src: "10.0.0.80", dst: "203.0.113.190", dport: 443, len: 600e6 })])).toEqual(["big"]);
    expect(kinds([arp(0, "10.0.0.9", "02:00:00:00:00:09")], { known: ["10.0.0.1"] })).toEqual(["new"]);
    expect(kinds([arp(0, "10.0.0.9", "02:00:00:00:00:09")])).toEqual([]);
  });
  it("stays quiet about what you called normal", () => {
    const s = checkTraffic([arp(0, "10.0.0.9", "02:00:00:00:00:09")], { known: ["x"] });
    const a = saveSigns([], s);
    expect(a.fresh).toHaveLength(1);
    a.list[0].state = "normal";
    const b = saveSigns(a.list, [{ ...s[0], at: 99 }]);
    expect(b.fresh).toHaveLength(0);
    expect(b.list[0]).toMatchObject({ state: "normal", at: 99, first: 0 });
  });
});

describe("schedules", () => {
  const noon = new Date(2026, 11, 29, 12, 0).getTime(), H = 3_600_000;
  it("runs everything with one rule, except what signs in or makes reports", () => {
    const p = newProject("x");
    setRule(p, "*", { on: true }, "me", noon);
    expect(allOn(p)).toBe(true);
    expect([useOf(p, "scan"), useOf(p, "signin"), useOf(p, "report")]).toEqual(["all", "off", "off"]);
    setRule(p, "scan", { use: "off" }, "me", noon);
    expect(runningJobs(p).some((j) => j.id === "scan")).toBe(false);
    expect(new Date(nextRun(p, "devices", noon)!).getHours()).toBe(2);
    expect(dueJobs(p, "me", noon)).toEqual([]);
    expect(dueJobs(p, "me", noon + 15 * H)).toContain("devices");
    expect(dueJobs(p, "other", noon + 15 * H)).toEqual([]);
  });
  it("makes up for one missed run, not all of them", () => {
    const p = newProject("x");
    setRule(p, "web", { use: "own", mode: "daily", at: "02:00" }, "me", noon);
    const later = noon + 5 * 24 * H;
    expect(dueJobs(p, "me", later)).toEqual(["web"]);
    p.jobs!.find((j) => j.id === "web")!.last = later;
    expect(dueJobs(p, "me", later + H)).toEqual([]);
  });
  it("keeps what needs the project or this device off the Agent, and stops when permission ends", () => {
    const p = newProject("x");
    setRule(p, "*", { on: true, where: "agent" }, "me", noon);
    expect([ruleOf(p, "wifi").where, ruleOf(p, "report").where, ruleOf(p, "devices").where]).toEqual(["here", "here", "agent"]);
    expect(heldBack(p, noon)).toBe("");
    p.intelRoe = { to: "2026-12-28" } as never;
    expect(heldBack(p, noon)).toContain("28 December 2026");
  });
});

describe("undo", () => {
  const act = (p: ProjectFile, text: string, fn: () => void, join?: string) => {
    const m = mark(p);
    fn();
    remember(p, stepSince(m, p, text), join);
  };
  it("takes steps back and forward, and leaves later scans alone", () => {
    const p = newProject("x");
    act(p, "Added", () => (p.mapItems = [{ id: "a", kind: "switch", name: "A", created: 1 }]));
    act(p, "Moved", () => (p.mapArr = [{ id: "wide-kind", n: { a: { x: 0, y: 0 } }, b: {} }]));
    act(p, "Renamed", () => (p.mapItems![0].name = "B"));
    p.mapItems![0].sub = "from a tool";
    expect(undo(p)).toBe("Renamed");
    expect(p.mapItems![0]).toMatchObject({ name: "A", sub: "from a tool" });
    undo(p), undo(p);
    expect(p.mapItems).toEqual([]);
    expect(undo(p)).toBeNull();
    redo(p), redo(p), redo(p);
    expect(p.mapItems![0].name).toBe("B");
    expect(p.mapArr![0].n.a).toEqual({ x: 0, y: 0 });
  });
  it("stores a move as that one item, and keeps the last 1,000 steps", () => {
    const p = newProject("x");
    p.mapArr = [{ id: "w", n: Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`n${i}`, { x: i, y: i }])), b: {} }];
    for (let i = 0; i < STEPS + 5; i++) act(p, "Moved", () => (p.mapArr![0].n.n5 = { x: i + 1000, y: 0 }));
    expect(p.mapUndo!.past).toHaveLength(STEPS);
    expect(JSON.stringify(p.mapUndo).length).toBeLessThan(200_000);
  }, 20_000);
  it("joins arrow key moves into one step", () => {
    const p = newProject("x");
    p.mapArr = [{ id: "w", n: { a: { x: 0, y: 0 } }, b: {} }];
    for (let i = 1; i < 5; i++) act(p, "Moved", () => (p.mapArr![0].n.a = { x: i * 18, y: 0 }), "arrow");
    expect(p.mapUndo!.past).toHaveLength(1);
    undo(p);
    expect(p.mapArr![0].n.a.x).toBe(0);
  });
});
