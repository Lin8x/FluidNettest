import { describe, expect, it } from "vitest";
import { addDevice, checkLink, displayName, findDevice, forget, isSaved, loginOf, mergeSeen, saveHosts, undoSave } from "../src/core/devices";
import { listProjects, matches, projectForNetwork } from "../src/core/projects";
import { newProject, type DeviceRec, type HostRec } from "../src/core/project";
import { fromFields, toFields } from "../src/sync/ops";

const host = (address: string): HostRec => ({ id: "h-" + address, name: address, address, port: 22, user: "admin", auth: "key" });

describe("devices", () => {
  it("adds new devices and flags them as new only after the first scan", () => {
    const first = mergeSeen([], [{ ip: "192.168.1.10", hostname: "nas" }], 1000);
    expect(first.added).toHaveLength(1);
    expect(first.devices[0].isNew).toBeUndefined();
    const second = mergeSeen(first.devices, [{ ip: "192.168.1.10", hostname: "nas" }, { ip: "192.168.1.77" }], 2000);
    expect(second.added.map((d) => d.ip)).toEqual(["192.168.1.77"]);
    expect(second.added[0].isNew).toBe(true);
    expect(second.devices[0].lastSeen).toBe(2000);
  });

  it("follows a device by MAC when its IP changes, keeping your name and notes", () => {
    const { devices } = mergeSeen([], [{ ip: "10.0.0.5", mac: "aa:bb:cc:dd:ee:ff" }], 1);
    devices[0].label = "Printer upstairs";
    devices[0].note = "Toner in the cupboard";
    const r = mergeSeen(devices, [{ ip: "10.0.0.9", mac: "AA-BB-CC-DD-EE-FF" }], 2);
    expect(r.devices).toHaveLength(1);
    expect(r.moved).toHaveLength(1);
    const d = r.devices[0];
    expect(d.ip).toBe("10.0.0.9");
    expect(d.label).toBe("Printer upstairs");
    expect(d.note).toBe("Toner in the cupboard");
    expect(d.links?.[0]).toMatchObject({ t: "IP", v: "10.0.0.5" });
    expect(findDevice(r.devices, "10.0.0.5")?.id).toBe(d.id);
  });

  it("treats a new IP as a new device when follow is off", () => {
    const { devices } = mergeSeen([], [{ ip: "10.0.0.5", mac: "aa:bb:cc:dd:ee:ff" }], 1);
    devices[0].follow = false;
    const r = mergeSeen(devices, [{ ip: "10.0.0.9", mac: "aa:bb:cc:dd:ee:ff" }], 2);
    expect(r.devices).toHaveLength(2);
  });

  it("doesn't merge a different device that took over an old IP", () => {
    const { devices } = mergeSeen([], [{ ip: "10.0.0.5", mac: "aa:aa:aa:aa:aa:aa" }], 1);
    const r = mergeSeen(devices, [{ ip: "10.0.0.5", mac: "bb:bb:bb:bb:bb:bb" }], 2);
    expect(r.devices).toHaveLength(2);
  });

  it("checks links: kind, duplicates and addresses of other devices", () => {
    const { devices } = mergeSeen([], [{ ip: "10.0.0.5" }, { ip: "10.0.0.6", hostname: "cam" }], 1);
    const [a] = devices;
    expect(checkLink(devices, a, "18-c0-4d-7a-3b-61")).toEqual({ ok: true, link: { t: "MAC", v: "18:C0:4D:7A:3B:61", note: undefined } });
    expect(checkLink(devices, a, "nas.home.arpa", "Its DNS name")).toMatchObject({ ok: true, link: { t: "Hostname" } });
    expect(checkLink(devices, a, "10.0.0.5").ok).toBe(false);
    expect(checkLink(devices, a, "cam")).toMatchObject({ ok: false });
    expect(checkLink(devices, a, "not an address!").ok).toBe(false);
  });

  it("forgets a device with its login but leaves other logins", () => {
    const { devices } = mergeSeen([], [{ ip: "10.0.0.5" }, { ip: "10.0.0.6" }], 1);
    const hosts = [host("10.0.0.5"), host("10.0.0.6")];
    expect(loginOf(devices[0], hosts)?.address).toBe("10.0.0.5");
    const r = forget(devices, hosts, devices[0].id);
    expect(r.devices.map((d) => d.ip)).toEqual(["10.0.0.6"]);
    expect(r.hosts.map((h) => h.address)).toEqual(["10.0.0.6"]);
  });

  it("adds a device by address once", () => {
    const a = addDevice([], "vps.example.net");
    expect(a.device.hostname).toBe("vps.example.net");
    expect(addDevice(a.devices, "VPS.example.net").existed).toBe(true);
  });

  it("names devices by your name, then hostname, then kind", () => {
    const d: DeviceRec = { id: "1", ip: "1.2.3.4", firstSeen: 0, lastSeen: 0 };
    expect(displayName(d)).toBe("Unknown device");
    expect(displayName({ ...d, kind: "Printer" })).toBe("Printer");
    expect(displayName({ ...d, kind: "Printer", hostname: "hp-123" })).toBe("hp-123");
    expect(displayName({ ...d, kind: "Printer", hostname: "hp-123", label: "Office printer" })).toBe("Office printer");
  });

  it("syncs devices and project flags as fields", () => {
    const p = newProject("Home", "home");
    p.pinned = true;
    p.devices = mergeSeen([], [{ ip: "10.0.0.5", mac: "aa:aa:aa:aa:aa:aa" }], 1).devices;
    p.devices[0].label = "Router";
    const back = fromFields(toFields(p), { created: p.created, modified: p.modified });
    expect(back.pinned).toBe(true);
    expect(back.kind).toBe("home");
    expect(back.devices?.[0]).toMatchObject({ ip: "10.0.0.5", label: "Router" });
  });
});

describe("projects list", () => {
  const mk = (name: string, kind: "home" | "client" | "servers" | "blank", scope: string[], modified: string, extra: object = {}) => ({ ...newProject(name, kind), scope: { include: scope, exclude: [] }, modified, ...extra });
  const all = [
    mk("Homelab", "home", ["192.168.50.0/24"], "2026-12-06T10:00:00Z", { pinned: true }),
    mk("Birchwood Dental", "client", ["10.20.0.0/24", "*.birchwood-dental.example"], "2026-12-05T10:00:00Z", { client: "Birchwood Dental" }),
    mk("Old office", "servers", ["172.16.0.0/22"], "2026-11-01T10:00:00Z", { archived: true }),
  ];

  it("searches name, client and scope, including an IP inside a range", () => {
    expect(matches(all[1], "dental")).toBe(true);
    expect(matches(all[1], "10.20.0.14")).toBe(true);
    expect(matches(all[1], "intranet.birchwood-dental.example")).toBe(true);
    expect(matches(all[0], "10.20.0.14")).toBe(false);
  });

  it("filters, hides archived and sorts", () => {
    expect(listProjects(all, "", "all", "recent").map((p) => p.name)).toEqual(["Homelab", "Birchwood Dental"]);
    expect(listProjects(all, "", "all", "name").map((p) => p.name)).toEqual(["Birchwood Dental", "Homelab"]);
    expect(listProjects(all, "", "pinned", "recent").map((p) => p.name)).toEqual(["Homelab"]);
    expect(listProjects(all, "", "client", "recent").map((p) => p.name)).toEqual(["Birchwood Dental"]);
    expect(listProjects(all, "", "archived", "recent").map((p) => p.name)).toEqual(["Old office"]);
  });

  it("finds the project for the network you're on", () => {
    expect(projectForNetwork(all, "192.168.50.23")?.name).toBe("Homelab");
    expect(projectForNetwork(all, "172.16.0.9")).toBeUndefined();
  });
});

describe("saving hosts from a port scan", () => {
  const found = [{ ip: "10.0.0.5", hostname: "nas", ports: [22, 443] }, { ip: "10.0.0.6", ports: [2222] }];

  it("adds every host as a device with a login entry, once", () => {
    const r = saveHosts([], [], found, 1);
    expect(r.devices.map((d) => [d.ip, d.hostname, d.ports])).toEqual([["10.0.0.5", "nas", [22, 443]], ["10.0.0.6", undefined, [2222]]]);
    expect(r.hosts.map((h) => [h.name, h.address, h.port])).toEqual([["nas", "10.0.0.5", 22], ["10.0.0.6", "10.0.0.6", 2222]]);
    expect(found.every((s) => isSaved(r.devices, r.hosts, s.ip))).toBe(true);
    const again = saveHosts(r.devices, r.hosts, found, 2);
    expect(again.devices).toHaveLength(2);
    expect(again.hosts).toHaveLength(2);
    expect(again.added).toEqual({ devices: [], hosts: [] });
  });

  it("keeps the name, notes, login and other ports of a device you have, and raises no alert", () => {
    const { devices } = mergeSeen([], [{ ip: "10.0.0.5", hostname: "nas.lan", ports: [8080] }], 1);
    Object.assign(devices[0], { label: "Basement NAS", note: "Backups" });
    expect(isSaved(devices, [], "10.0.0.5")).toBe(false);
    const r = saveHosts(devices, [host("10.0.0.5")], found, 2);
    expect(r.devices[0]).toMatchObject({ label: "Basement NAS", note: "Backups", hostname: "nas.lan", ports: [22, 443, 8080] });
    expect(r.hosts[0]).toEqual(host("10.0.0.5"));
    expect(r.hosts).toHaveLength(2);
    expect(r.devices.some((d) => d.isNew)).toBe(false);
  });

  it("undoes a save but keeps what you've filled in since", () => {
    const r = saveHosts([], [host("10.0.0.9")], found, 1);
    expect(undoSave(r.devices, r.hosts, r.added)).toEqual({ devices: [], hosts: [host("10.0.0.9")] });
    r.hosts[1].user = "root";
    const u = undoSave(r.devices, r.hosts, r.added);
    expect(u.devices.map((d) => d.ip)).toEqual(["10.0.0.5"]);
    expect(u.hosts.map((h) => h.address)).toEqual(["10.0.0.9", "10.0.0.5"]);
  });
});
