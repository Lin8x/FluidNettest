import { describe, expect, it } from "vitest";
import { apModel, channelFor, coverage, crosses, networkIssues, newFloor, outerWalls, overlaps, planGrid, pointsCsv, predict, recognize, reportHtml, spot, suggestAps, surveyGrid, surveyIssues, vizById, type SurveyPoint, type WifiNet } from "../src/core/wifi";
import { countIn, sha1Hex } from "../src/core/breach";
import { bestChannel, channelLoad, tracker } from "../src/core/radio";
import { toFields, fromFields } from "../src/sync/ops";
import { newProject } from "../src/core/project";

const net = (o: Partial<WifiNet>): WifiNet => ({ ssid: "Home", bssid: "aa:bb:cc:00:00:01", signal: -50, channel: 36, freq: 5180, band: "5", security: "WPA2", ...o });
const pt = (x: number, y: number, nets: WifiNet[], extra: Partial<SurveyPoint> = {}): SurveyPoint => ({ id: `${x}-${y}`, x, y, time: 0, nets, ...extra });

describe("radio model", () => {
  it("loses signal with distance and through walls", () => {
    const ap = { id: "a", label: "A", x: 0, y: 0, model: "ceil-6", ch: { "5": 36 }, width: { "5": 80 } };
    const near = predict(ap, "5", 2, 0, []);
    const far = predict(ap, "5", 12, 0, []);
    const walled = predict(ap, "5", 12, 0, [{ id: "w", x1: 6, y1: -5, x2: 6, y2: 5, m: "concrete" }]);
    expect(near).toBeGreaterThan(far);
    expect(far - walled).toBe(16);
    expect(near).toBeLessThan(-30);
    expect(far).toBeGreaterThan(-80);
    expect(crosses(0, 0, 10, 0, { x1: 5, y1: -1, x2: 5, y2: 1 })).toBe(true);
    expect(crosses(0, 0, 4, 0, { x1: 5, y1: -1, x2: 5, y2: 1 })).toBe(false);
  });
  it("knows which channels overlap", () => {
    expect(overlaps({ band: "2.4", channel: 1 }, { band: "2.4", channel: 4 })).toBe(true);
    expect(overlaps({ band: "2.4", channel: 1 }, { band: "2.4", channel: 6 })).toBe(false);
    expect(overlaps({ band: "5", channel: 36, width: 80 }, { band: "5", channel: 44 })).toBe(true);
    expect(overlaps({ band: "5", channel: 36, width: 20 }, { band: "5", channel: 44, width: 20 })).toBe(false);
    expect(channelFor("2.4", 4)).toBe(6);
  });
});

describe("survey", () => {
  const pts = [pt(1, 1, [net({ signal: -45 }), net({ bssid: "aa:bb:cc:00:00:02", band: "2.4", channel: 6, signal: -40 })]), pt(9, 5, [net({ signal: -78, noise: -90 })], { speed: { down: 120, up: 40, ping: 12, jitter: 2, loss: 0 } })];
  it("prefers 5 GHz unless 2.4 GHz is much stronger", () => {
    const m = spot(pts[0], "*", "all");
    expect(m.best?.band).toBe("5");
    expect(m.signal).toBe(-45);
    expect(m.bands).toBe("2.4 + 5 GHz");
    expect(spot(pts[1], "*", "all").snr).toBe(12);
    expect(spot(pts[1], "*", "all").down).toBe(120);
  });
  it("interpolates and fades away from points", () => {
    const f = { w: 10, h: 6 };
    const g = surveyGrid(f, pts, vizById("signal"), "*", "all");
    expect(g.length).toBe(120 * 72);
    expect(Number(g[0].val)).toBeGreaterThan(-50);
    expect(g[0].conf).toBe(1);
    const far = surveyGrid({ w: 40, h: 6 }, pts, vizById("signal"), "*", "all");
    expect(far[119 + 120 * 10].conf).toBe(0);
    expect(coverage(g, vizById("signal"), -67)).toBeGreaterThan(0);
    expect(surveyGrid(f, [], vizById("signal"), "*", "all")[0].val).toBeNull();
  });
  it("finds weak spots and makes a CSV", () => {
    const floor = { ...newFloor("G", 10, 6), snapshots: [] };
    const iss = surveyIssues(floor, { id: "s", name: "S", time: 0, points: pts }, "*");
    expect(iss.map((i) => i.id)).toContain("wifi.dead");
    expect(pointsCsv(floor, { id: "s", name: "S", time: 0, points: pts }).split("\n")[0]).toMatch(/^point,x_m/);
  });
});

describe("planning", () => {
  it("predicts a heatmap and suggests access points until covered", () => {
    const f = newFloor("G", 30, 18);
    f.walls = outerWalls(f);
    expect(planGrid(f, vizById("signal"), "all")[0].conf).toBe(0);
    const add = suggestAps(f, "ceil-6", -67);
    expect(add.length).toBeGreaterThan(0);
    f.aps.push(...add);
    const g = planGrid(f, vizById("signal"), "5");
    expect(coverage(g, vizById("signal"), -67)).toBeGreaterThanOrEqual(90);
    expect(new Set(add.map((a) => a.ch["2.4"])).size).toBeGreaterThan(Math.min(1, add.length - 1));
    expect(apModel("nope").id).toBe("ceil-6");
  });
});

describe("issues and recognition", () => {
  it("flags open, WPS, rogue twins and crowded channels", () => {
    const list = [
      net({ connected: true, wps: true }),
      net({ bssid: "11:22:33:44:55:66", security: "Open" }),
      net({ ssid: "Cafe", security: "Open", bssid: "01:00:00:00:00:01", channel: 36, signal: -60 }),
      net({ ssid: "N1", bssid: "02:00:00:00:00:01", signal: -60 }),
      net({ ssid: "N2", bssid: "03:00:00:00:00:01", signal: -61 }),
      net({ ssid: "N3", bssid: "04:00:00:00:00:01", signal: -62 }),
      net({ ssid: "Old", band: "2.4", channel: 3, security: "WPA TKIP", bssid: "05:00:00:00:00:01" }),
    ];
    const ids = networkIssues(list, ["Old"]).map((i) => i.id);
    expect(ids).toEqual(expect.arrayContaining(["wifi.wps", "wifi.rogue", "wifi.cochannel", "wifi.tkip", "wifi.channel24"]));
    expect(networkIssues(list, []).some((i) => i.id === "wifi.tkip")).toBe(false);
  });
  it("recognizes routers, printers and hotspots", () => {
    expect(recognize({ ssid: "DIRECT-7Q-HP OfficeJet 8020" }).kind).toBe("printer");
    expect(recognize({ ssid: "eero-mesh" }).label).toBe("eero mesh");
    expect(recognize({ ssid: "Dana's iPhone" }).kind).toBe("hotspot");
    expect(recognize({ ssid: "Home", vendor: "Ubiquiti Inc" }).kind).toBe("router");
    expect(recognize({ ssid: "Home" }).kind).toBe("unknown");
  });
});

describe("tools", () => {
  it("checks passwords by hash prefix only", async () => {
    expect(await sha1Hex("password")).toBe("5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8");
    expect(countIn("1E4C9B93F3F0682250B6CF8331B7EE68FD8:9545824\r\nABC:1", "1E4C9B93F3F0682250B6CF8331B7EE68FD8")).toBe(9545824);
    expect(countIn("ABC:1", "DEF")).toBe(0);
  });
  it("spots trackers and picks quiet channels", () => {
    expect(tracker({ address: "x", name: "", rssi: -60, companies: [76], kinds: [0x12], services: [] })).toMatch(/Find My/);
    expect(tracker({ address: "x", name: "", rssi: -60, companies: [76], kinds: [0x10], services: [] })).toBeNull();
    expect(tracker({ address: "x", name: "", rssi: -60, companies: [], kinds: [], services: ["feed"] })).toBe("Tile");
    const nets = [{ ssid: "a", bssid: "1", signal: -40, channel: 1, band: "2.4" }, { ssid: "b", bssid: "2", signal: -45, channel: 6, band: "2.4" }];
    expect(bestChannel(nets, "2.4")?.channel).toBe(11);
    expect(channelLoad(nets, "2.4").find((c) => c.channel === 3)?.nets).toBe(2);
  });
});

describe("reports and sync", () => {
  it("escapes names in the HTML report", () => {
    const f = newFloor();
    const h = reportHtml({ id: "s", name: "<b>Site</b>", mine: [], floors: [f], created: 0, updated: 0 }, f, null, [], [], "");
    expect(h).toContain("&lt;b&gt;Site");
  });
  it("syncs Wi-Fi sites and measurements", () => {
    const p = newProject("x");
    p.wifiSites = [{ id: "s1", name: "Clinic", mine: ["Home"], floors: [newFloor()], created: 1, updated: 2 }];
    p.measurements = [{ id: "m1", name: "Wall", kind: "distance", value: 3.2, time: 3 }];
    const f = toFields(p);
    expect([...f.keys()]).toEqual(expect.arrayContaining(["wsite:s1:name", "measure:m1:value"]));
    const back = fromFields(f, newProject("y"));
    expect(back.wifiSites?.[0].name).toBe("Clinic");
    expect(back.measurements?.[0].value).toBe(3.2);
  });
});
