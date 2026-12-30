<script lang="ts">
  // Wi-Fi survey and planning: Nearby networks, survey heatmaps, predictive planning and reports.
  // Approved in mockups/wifi and mockups/app-overview (Draft 7).
  import SchedCard from "../components/atlas/SchedCard.svelte";
  import { app } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { screen } from "../layout.svelte";
  import { radio, currentPlatform } from "../mobile";
  import { hasAgent, speedTest } from "../../core/speed";
  import { exportText } from "../platform";
  import Icon from "../components/Icon.svelte";
  import WifiMap from "../components/WifiMap.svelte";
  import { wui, type WifiSeg } from "../wifi.svelte";
  import { compose, diffUrl, heatUrl, loadPlanImage } from "../heat";
  import {
    AP_MODELS, MATERIALS, VIZ, apModel, channelFor, coverage, fmtValue, networkIssues, newFloor, newId, newSite, outerWalls, planGrid, planNets, pointsCsv, recognize,
    reportHtml, reportMarkdown, spot, suggestAps, surveyGrid, surveyIssues, vizById, colorFor,
    type Band, type Material, type PlanAp, type ReportPart, type Snapshot, type SurveyPoint, type WifiIssue, type WifiNet, type WifiSite,
  } from "../../core/wifi";

  const p = $derived(app.project);
  const sites = $derived(p.wifiSites ?? []);
  const site = $derived<WifiSite | undefined>(sites.find((s) => s.id === wui.siteId) ?? sites[0]);
  const floor = $derived(site?.floors.find((f) => f.id === wui.floorId) ?? site?.floors[0]);
  const snaps = $derived(floor?.snapshots ?? []);
  const snap = $derived<Snapshot | undefined>(snaps.find((s) => s.id === wui.snapId) ?? snaps[snaps.length - 1]);
  const compareSnap = $derived(wui.compareId ? snaps.find((s) => s.id === wui.compareId && s.id !== snap?.id) : undefined);
  const twoPane = $derived(screen.panes >= 2);

  const SEGS: [WifiSeg, string, string][] = [["nearby", "list", "Nearby"], ["survey", "heat", "Survey"], ["plan", "plan", "Plan"], ["report", "doc", "Report"]];
  const canScan = currentPlatform !== "browser" || hasAgent();

  function touch() {
    if (site) site.updated = Date.now();
    app.touch();
  }
  function ensureSite(): WifiSite {
    if (site) return site;
    const s = newSite(p.name || "My site");
    p.wifiSites = [...(p.wifiSites ?? []), s];
    wui.siteId = s.id;
    app.touch();
    return p.wifiSites[p.wifiSites.length - 1];
  }

  // ------------------------------------------------------------ Nearby
  const kept = session(app.projectId, "wifi", () => ({
    open: null as string | null,
    creating: false,
    newName: "",
    newW: 20,
    newH: 12,
    planFile: null as { url: string; w: number; h: number } | null,
    selPoint: null as string | null,
    busyAt: null as { x: number; y: number } | null,
    mark: null as { x: number; y: number } | null,
    walk: [] as { x: number; y: number; t: number }[],
    walkBuf: [] as { t: number; nets: WifiNet[] }[],
    walking: false,
    planVer: 0,
    selAp: null as string | null,
    draft: null as { x1: number; y1: number; x2: number; y2: number } | null,
    repViews: ["signal", "snr", "sir", "rate"] as string[],
    repPlan: true,
    repBy: "",
    repParts: null as ReportPart[] | null,
    building: false,
  }));
  async function scanNearby(quiet = false) {
    if (wui.scanning) return;
    wui.scanning = true;
    try {
      wui.nearby = await radio<WifiNet[]>("wifi_scan");
      wui.nearbyTime = Date.now();
    } catch (e) {
      if (!quiet) app.toast(e instanceof Error ? e.message : String(e), "error");
      wui.auto = false;
      clearInterval(wui.timer);
    }
    wui.scanning = false;
  }
  function toggleAuto() {
    wui.auto = !wui.auto;
    clearInterval(wui.timer);
    if (wui.auto) {
      void scanNearby();
      // Android allows four scans in two minutes; it hands back the last results in between.
      wui.timer = setInterval(() => scanNearby(true), currentPlatform === "android" ? 30000 : 5000);
    }
  }
  const mine = $derived(site?.mine ?? []);
  const groups = $derived.by(() => {
    const by = new Map<string, WifiNet[]>();
    for (const n of wui.nearby ?? []) by.set(n.ssid, [...(by.get(n.ssid) ?? []), n]);
    return [...by.entries()]
      .map(([ssid, list]) => ({ ssid, list: list.sort((a, b) => b.signal - a.signal), best: Math.max(...list.map((n) => n.signal)), rec: recognize(list[0]), yours: mine.includes(ssid) || list.some((n) => n.connected) }))
      .sort((a, b) => Number(b.yours) - Number(a.yours) || b.best - a.best);
  });
  const nearbyIssues = $derived(wui.nearby ? networkIssues(wui.nearby, mine) : []);
  function toggleMine(ssid: string) {
    const s = ensureSite();
    s.mine = s.mine.includes(ssid) ? s.mine.filter((x) => x !== ssid) : [...s.mine, ssid];
    touch();
  }
  const bars = (dbm: number) => (dbm >= -55 ? 4 : dbm >= -67 ? 3 : dbm >= -75 ? 2 : dbm >= -85 ? 1 : 0);
  const kindIcon: Record<string, string> = { router: "wifi", mesh: "wifi", isp: "wifi", hotspot: "phone", printer: "doc", tv: "image", camera: "camera", public: "globe", car: "route", unknown: "wifi" };

  // ------------------------------------------------------------ new site
  async function pickPlan(e: Event) {
    const f = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!f) return;
    try {
      kept.planFile = await loadPlanImage(f);
      kept.newH = Math.round(((kept.newW * kept.planFile.h) / kept.planFile.w) * 10) / 10;
    } catch (err) {
      app.toast(String((err as Error).message ?? err), "error");
    }
  }
  function createSite() {
    const s = newSite(kept.newName.trim() || p.name || "My site");
    const f = s.floors[0];
    f.w = Math.max(2, Number(kept.newW) || 20);
    f.h = Math.max(2, Number(kept.newH) || 12);
    if (kept.planFile) f.image = kept.planFile.url;
    p.wifiSites = [...(p.wifiSites ?? []), s];
    wui.siteId = s.id;
    wui.floorId = f.id;
    app.toast(kept.planFile ? "Site added. Check the scale in Plan > Scale." : "Site added", "success");
    kept.planFile = null;
    kept.newName = "";
    kept.creating = false;
    app.touch();
  }
  async function addFloor() {
    if (!site) return;
    const name = await app.ask("Name the floor", "For example First floor, or Warehouse.");
    if (!name) return;
    const f = newFloor(name, floor?.w ?? 20, floor?.h ?? 12);
    site.floors.push(f);
    wui.floorId = f.id;
    touch();
  }
  async function replacePlan(e: Event) {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!file || !floor) return;
    const img = await loadPlanImage(file).catch((err) => (app.toast(String(err.message ?? err), "error"), null));
    if (!img) return;
    floor.image = img.url;
    floor.h = Math.round(((floor.w * img.h) / img.w) * 10) / 10;
    touch();
    app.toast("Plan replaced. Set the scale: Plan > Scale, then tap both ends of something you know the length of.");
  }

  // ------------------------------------------------------------ survey
  const v = $derived(vizById(wui.viz));
  const thr = $derived(wui.thr[v.id] ?? v.good);
  const ssids = $derived([...new Set(snaps.flatMap((s) => s.points.flatMap((pt) => pt.nets.map((n) => n.ssid))))].filter(Boolean).sort());

  const cells = $derived(floor && snap ? surveyGrid(floor, snap.points, v, wui.net, wui.band) : null);
  const heat = $derived.by(() => {
    if (!floor || !cells || !snap?.points.length) return null;
    if (compareSnap) return diffUrl(floor, cells, surveyGrid(floor, compareSnap.points, v, wui.net, wui.band), v);
    return heatUrl(floor, cells, v, { colorBlind: wui.colorBlind, onlyBad: wui.onlyBad, threshold: thr });
  });
  const pct = $derived(cells ? coverage(cells, v, thr) : 0);
  const survIssues = $derived<WifiIssue[]>(floor && snap ? [...surveyIssues(floor, snap, wui.net, -70), ...networkIssues(dedupe(snap.points.flatMap((pt) => pt.nets)), mine)] : []);
  const point = $derived(snap?.points.find((pt) => pt.id === kept.selPoint));
  const hasSpeed = $derived(!!snap?.points.some((pt) => pt.speed));

  function dedupe(list: WifiNet[]): WifiNet[] {
    const m = new Map<string, WifiNet>();
    for (const n of list) {
      const k = n.bssid || `${n.ssid}|${n.channel}`;
      const o = m.get(k);
      if (!o || o.signal < n.signal) m.set(k, n);
    }
    return [...m.values()];
  }
  function ensureSnap(on = floor!): Snapshot {
    if (snap) return snap;
    const s: Snapshot = { id: newId(), name: `Survey ${new Date().toLocaleDateString()}`, time: Date.now(), points: [] };
    on.snapshots.push(s);
    wui.snapId = s.id;
    return on.snapshots[on.snapshots.length - 1];
  }
  async function newSnapshot() {
    if (!floor) return;
    const name = await app.ask("Name this survey", "For example Before, After the new access point, or today's date.");
    if (name === null) return;
    const s: Snapshot = { id: newId(), name: name || `Survey ${floor.snapshots.length + 1}`, time: Date.now(), points: [] };
    floor.snapshots.push(s);
    wui.snapId = s.id;
    wui.mode = "tap";
    touch();
  }
  async function readSpot(): Promise<{ nets: WifiNet[]; speed?: SurveyPoint["speed"] }> {
    let nets: WifiNet[] = [];
    let err = "";
    if (canScan) nets = await radio<WifiNet[]>("wifi_scan").catch((e) => ((err = e instanceof Error ? e.message : String(e)), []));
    let speed: SurveyPoint["speed"];
    if (wui.speed && hasAgent()) {
      const r = await speedTest({ seconds: 3, streams: 2 }).catch((e) => ((err = err || String(e?.message ?? e)), null));
      if (r) speed = { down: r.down, up: r.up, ping: r.ping, jitter: r.jitter, loss: r.loss };
    }
    if (!nets.length && !speed) throw new Error(err || "Nothing to measure here: no networks heard.");
    return { nets, speed };
  }
  async function measureAt(x: number, y: number) {
    if (kept.busyAt || !floor || !site) return;
    kept.busyAt = { x, y };
    // Fixed now: you may be on another screen, or in another project, when it's measured.
    const [project, to, onFloor, had] = [app.projectId, site, floor, snap];
    try {
      const r = await readSpot();
      const s = had ?? ensureSnap(onFloor);
      s.points.push({ id: newId(), x, y, time: Date.now(), ...r });
      app.edit(project, () => (to.updated = Date.now()));
    } catch (e) {
      app.toast(e instanceof Error ? e.message : String(e), "error");
    }
    kept.busyAt = null;
  }
  // Walk mode: scans keep running; each tap says where you are, and the scans since the last tap
  // are spread along the line between the two taps.
  async function walkLoop() {
    kept.walking = true;
    while (kept.walking && wui.mode === "walk" && kept.walk.length) {
      const r = await radio<WifiNet[]>("wifi_scan").catch(() => null);
      if (r?.length) kept.walkBuf.push({ t: Date.now(), nets: r });
      await new Promise((ok) => setTimeout(ok, currentPlatform === "android" ? 1500 : 2500));
    }
    kept.walking = false;
  }
  function walkTap(x: number, y: number) {
    const now = Date.now();
    const last = kept.walk[kept.walk.length - 1];
    kept.walk = [...kept.walk, { x, y, t: now }];
    if (!last) {
      kept.walkBuf = [];
      if (!kept.walking) void walkLoop();
      app.toast("Walk at a steady pace and tap where you are at each turn.");
      return;
    }
    const s = ensureSnap();
    const span = Math.max(1, now - last.t);
    for (const b of kept.walkBuf.filter((b) => b.t >= last.t && b.t <= now)) {
      const f = (b.t - last.t) / span;
      s.points.push({ id: newId(), x: last.x + (x - last.x) * f, y: last.y + (y - last.y) * f, time: b.t, nets: b.nets });
    }
    kept.walkBuf = kept.walkBuf.filter((b) => b.t > now);
    touch();
  }
  function stopWalk() {
    kept.walking = false;
    kept.walk = [];
    kept.walkBuf = [];
    wui.mode = "view";
  }
  function surveyTap(x: number, y: number) {
    kept.mark = null;
    if (wui.mode === "tap") void measureAt(x, y);
    else if (wui.mode === "walk") walkTap(x, y);
    else kept.selPoint = null;
  }
  function deletePoint() {
    if (!snap || !kept.selPoint) return;
    snap.points = snap.points.filter((pt) => pt.id !== kept.selPoint);
    kept.selPoint = null;
    touch();
  }
  async function deleteSnap() {
    if (!floor || !snap || !(await app.confirm(`Delete ${snap.name}?`, `Its ${snap.points.length} points are deleted too.`, "Delete", undefined, true))) return;
    floor.snapshots = floor.snapshots.filter((s) => s.id !== snap!.id);
    wui.snapId = "";
    touch();
  }
  async function addIssue(i: WifiIssue) {
    await app.addFinding({ id: i.id, title: i.title, severity: i.severity, detail: i.detail, fix: i.fix }, `${site?.name ?? "Wi‑Fi"} · ${floor?.name ?? ""}`, "wifi_survey", i.detail);
    app.toast("Added to findings", "success");
  }

  // ------------------------------------------------------------ plan
  const pv = $derived(vizById(wui.pviz));
  const target = $derived(wui.thr["plan:" + pv.id] ?? pv.good);
  const planCells = $derived.by(() => {
    void kept.planVer;
    return floor && floor.aps.length ? planGrid(floor, pv, wui.pband) : null;
  });
  const planHeat = $derived(floor && planCells ? heatUrl(floor, planCells, pv, { colorBlind: wui.colorBlind, onlyBad: wui.onlyBad, threshold: target }) : null);
  const planPct = $derived(planCells ? coverage(planCells, pv, target) : 0);
  const ap = $derived(floor?.aps.find((a) => a.id === kept.selAp));
  const wall = $derived(floor?.walls.find((w) => w.id === kept.selAp));
  const changed = () => {
    kept.planVer++;
    touch();
  };
  function planTap(x: number, y: number) {
    if (!floor) return;
    if (wui.tool === "ap") {
      const m = apModel(wui.model);
      const n = floor.aps.length;
      const a: PlanAp = { id: newId(), label: `AP ${n + 1}`, x, y, model: m.id, ch: {}, width: {} };
      for (const b of m.bands) {
        a.ch[b] = channelFor(b, n);
        a.width[b] = b === "2.4" ? 20 : 80;
      }
      floor.aps.push(a);
      kept.selAp = a.id;
      changed();
    } else if (wui.tool === "wall" || wui.tool === "scale") {
      if (!kept.draft) kept.draft = { x1: x, y1: y, x2: x, y2: y };
      else {
        const d = { ...kept.draft, x2: x, y2: y };
        kept.draft = null;
        if (Math.hypot(d.x2 - d.x1, d.y2 - d.y1) < 0.2) return;
        if (wui.tool === "wall") {
          floor.walls.push({ id: newId(), ...d, m: wui.material });
          changed();
        } else void setScale(Math.hypot(d.x2 - d.x1, d.y2 - d.y1));
      }
    } else kept.selAp = null;
  }
  function planMove(x: number, y: number) {
    if (kept.draft) kept.draft = { ...kept.draft, x2: x, y2: y };
  }
  async function setScale(measured: number) {
    if (!floor) return;
    const ans = await app.ask("How long is that, in metres?", `It's ${measured.toFixed(2)} m on the plan now. A standard door is about 0.9 m wide.`);
    const real = Number(String(ans ?? "").replace(",", "."));
    if (!real || real <= 0) return;
    const s = real / measured;
    floor.w *= s;
    floor.h *= s;
    for (const w of floor.walls) Object.assign(w, { x1: w.x1 * s, y1: w.y1 * s, x2: w.x2 * s, y2: w.y2 * s });
    for (const a of floor.aps) Object.assign(a, { x: a.x * s, y: a.y * s });
    for (const sn of floor.snapshots) for (const pt of sn.points) Object.assign(pt, { x: pt.x * s, y: pt.y * s });
    wui.tool = "select";
    changed();
    app.toast(`Scale set: the floor is ${floor.w.toFixed(1)} × ${floor.h.toFixed(1)} m`, "success");
  }
  function dragAp(id: string, x: number, y: number) {
    const a = floor?.aps.find((q) => q.id === id);
    if (!a) return;
    a.x = x;
    a.y = y;
    kept.planVer++;
  }
  function removeSel() {
    if (!floor || !kept.selAp) return;
    floor.aps = floor.aps.filter((a) => a.id !== kept.selAp);
    floor.walls = floor.walls.filter((w) => w.id !== kept.selAp);
    kept.selAp = null;
    changed();
  }
  function suggest() {
    if (!floor) return;
    const band: Band = wui.pband === "all" ? "5" : (wui.pband as Band);
    const add = suggestAps(floor, wui.model, target, band);
    floor.aps.push(...add);
    changed();
    app.toast(add.length ? `Added ${add.length} access point${add.length > 1 ? "s" : ""} (${apModel(wui.model).name}) on channels that don't overlap` : `Coverage already meets ${target} dBm`, "success");
  }
  function addOuter() {
    if (!floor) return;
    floor.walls.push(...outerWalls(floor));
    changed();
  }
  async function clearPlan() {
    if (!floor || !(await app.confirm("Clear the plan?", "Removes every planned access point and wall on this floor. Survey points stay.", "Clear", undefined, true))) return;
    floor.aps = [];
    floor.walls = [];
    changed();
  }
  /** Turns the survey's access points into a plan, where the survey says they are strongest. */
  function apsFromSurvey() {
    if (!floor || !snap) return;
    const best = new Map<string, { x: number; y: number; s: number; n: WifiNet }>();
    for (const pt of snap.points)
      for (const n of pt.nets)
        if (mine.includes(n.ssid) || n.connected) {
          const k = n.bssid.slice(0, 15);
          const o = best.get(k);
          if (!o || o.s < n.signal) best.set(k, { x: pt.x, y: pt.y, s: n.signal, n });
        }
    if (!best.size) return app.toast("Mark your networks as yours in Nearby first.");
    let i = floor.aps.length;
    for (const { x, y, n } of best.values()) {
      const m = n.band === "6" ? "ceil-6e" : "ceil-6";
      const a: PlanAp = { id: newId(), label: n.vendor ? `${n.vendor.split(/[ ,]/)[0]} ${++i}` : `AP ${++i}`, x, y, model: m, ch: { [n.band]: n.channel } as Partial<Record<Band, number>>, width: { [n.band]: n.width ?? 20 } as Partial<Record<Band, number>> };
      floor.aps.push(a);
    }
    changed();
    app.toast(`Placed ${best.size} access points where the survey heard them strongest. Drag them to where they really are.`);
  }

  // ------------------------------------------------------------ report
  async function buildReport() {
    if (!floor || !site) return;
    kept.building = true;
    const parts: ReportPart[] = [];
    try {
      if (snap?.points.length)
        for (const id of kept.repViews) {
          const vv = vizById(id);
          if (vv.active && !snap.points.some((pt) => pt.speed)) continue;
          const c = surveyGrid(floor, snap.points, vv, wui.net, wui.band);
          const url = heatUrl(floor, c, vv, { colorBlind: wui.colorBlind, threshold: wui.thr[id] ?? vv.good });
          parts.push({ title: vv.name, image: await compose(floor, url), text: vv.cats ? vv.help : `${coverage(c, vv, wui.thr[id] ?? vv.good)}% of the surveyed area meets ${fmtValue(vv, wui.thr[id] ?? vv.good)}. ${vv.help}` });
        }
      if (kept.repPlan && floor.aps.length) {
        const c = planGrid(floor, vizById("signal"), "all");
        parts.push({ title: "Plan: predicted signal", image: await compose(floor, heatUrl(floor, c, vizById("signal"))), text: `${floor.aps.length} planned access points: ${floor.aps.map((a) => `${a.label} (${apModel(a.model).name}, ${Object.entries(a.ch).map(([b, ch]) => `${b} GHz ch ${ch}`).join(", ")})`).join("; ")}. ${coverage(c, vizById("signal"), -67)}% of the floor at −67 dBm or better.` });
      }
      kept.repParts = parts;
    } catch (e) {
      app.toast(String((e as Error)?.message ?? e), "error");
    }
    kept.building = false;
  }
  const slug = $derived(`${(site?.name ?? "wifi").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${(floor?.name ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-")}`);
  async function exportReport(kind: "html" | "md" | "csv") {
    if (!site || !floor) return;
    if (kind === "csv") return snap && exportText(pointsCsv(floor, snap), `${slug}-points.csv`, "text/csv");
    if (!kept.repParts) await buildReport();
    const parts = kept.repParts ?? [];
    if (kind === "html") await exportText(reportHtml(site, floor, snap ?? null, survIssues, parts, kept.repBy), `${slug}-wifi-report.html`, "text/html");
    else await exportText(reportMarkdown(site, floor, snap ?? null, survIssues, parts, kept.repBy), `${slug}-wifi-report.md`, "text/markdown");
  }
  function saveNote() {
    if (!site || !floor) return;
    p.notes = [{ id: newId(), title: `Wi‑Fi survey: ${site.name}, ${floor.name}`, text: reportMarkdown(site, floor, snap ?? null, survIssues, (kept.repParts ?? []).map((x) => ({ ...x, image: undefined })), kept.repBy), time: Date.now() }, ...p.notes];
    app.touch();
    app.toast("Saved to the project's notes", "success");
  }
  const legend = (vv: typeof v) => (vv.cats ? [] : [0, 0.25, 0.5, 0.75, 1].map((t) => `rgb(${colorFor(vv, vv.lo + (vv.hi - vv.lo) * t, wui.colorBlind).join(",")})`));
</script>

<div class="page wifi">
  <div class="top">
    <h1>Wi‑Fi survey</h1>
    <div class="segmented" role="tablist" aria-label="Wi‑Fi">
      {#each SEGS as [id, icon, label] (id)}
        <button role="tab" aria-selected={wui.seg === id} class:on={wui.seg === id} onclick={() => (wui.seg = id)}><Icon name={icon} size={15} /> {label}</button>
      {/each}
    </div>
  </div>

  {#if wui.seg === "nearby"}
    <!-- ================================================================ Nearby -->
    <div class="toolbar-row">
      <button class="btn primary" onclick={() => scanNearby()} disabled={wui.scanning || !canScan}>{#if wui.scanning}<span class="spinner"></span>{/if} Scan</button>
      <button class="btn" onclick={toggleAuto} disabled={!canScan}>{wui.auto ? "Stop updating" : "Keep updating"}</button>
      {#if wui.nearbyTime}<span class="muted small">{wui.nearby?.length ?? 0} access points · {new Date(wui.nearbyTime).toLocaleTimeString()}</span>{/if}
      <button class="btn sm" onclick={() => app.go("tools", { tool: "chan" })}><Icon name="chart" size={15} /> Channels</button>
    </div>
    {#if !canScan}
      <div class="card note info"><Icon name="info" /><div>A browser can't list Wi‑Fi networks. Use the desktop or Android app, or connect an Agent: it scans from where it runs. The survey's speed readings work everywhere with an Agent.</div></div>
    {:else if currentPlatform === "android"}
      <p class="muted small">Android allows four scans every two minutes, so updates come every 30 seconds. Turning off Wi‑Fi scan throttling in Developer options makes it faster.</p>
    {/if}
    {#if nearbyIssues.length}
      <div class="card flush">
        {#each nearbyIssues as i (i.id + i.title)}<div class="list-row top"><span class="badge sev-{i.severity}">{i.severity}</span><span class="grow"><strong>{i.title}</strong><br /><span class="small muted">{i.detail}</span></span><button class="btn sm" onclick={() => addIssue(i)}>Add</button></div>{/each}
      </div>
    {/if}
    {#if wui.nearby}
      <div class="card flush">
        {#each groups as g (g.ssid)}
          <button class="list-row net" onclick={() => (kept.open = kept.open === g.ssid ? null : g.ssid)} aria-expanded={kept.open === g.ssid}>
            <span class="ticon"><Icon name={kindIcon[g.rec.kind]} size={18} /></span>
            <span class="grow"><strong>{g.ssid || "(hidden network)"}</strong>{#if g.yours} <span class="chip mini on">Yours</span>{/if}<br /><span class="small muted">{g.rec.label} · {[...new Set(g.list.map((n) => n.band))].join(" + ")} GHz · {g.list[0].security}{g.list.length > 1 ? ` · ${g.list.length} radios` : ""}</span></span>
            <span class="sig"><span class="bars">{#each [1, 2, 3, 4] as b (b)}<span class:lit={bars(g.best) >= b} style="height:{b * 4 + 2}px"></span>{/each}</span><span class="mono small">{g.best}</span></span>
          </button>
          {#if kept.open === g.ssid}
            <div class="detail">
              {#each g.list as n (n.bssid + n.channel)}
                <div class="small mono">{n.bssid || "address hidden"} · ch {n.channel} ({n.band} GHz{n.width ? `, ${n.width} MHz` : ""}) · {n.signal} dBm{n.standard ? ` · ${n.standard}` : ""}{n.vendor ? ` · ${n.vendor}` : ""}{n.wps ? " · WPS" : ""}</div>
              {/each}
              <div class="inline" style="margin-top:6px"><button class="btn sm" onclick={() => toggleMine(g.ssid)}>{mine.includes(g.ssid) ? "Not mine" : "Mark as mine"}</button></div>
            </div>
          {/if}
        {:else}<div class="empty">No networks heard. Is Wi‑Fi on{currentPlatform === "android" ? ", and location allowed" : ""}?</div>{/each}
      </div>
    {:else if canScan}
      <div class="empty">Scan to see the Wi‑Fi networks around you, who makes them, their channels and security.</div>
    {/if}
  {:else if !site || !floor || kept.creating}
    <!-- ================================================================ first site -->
    <div class="card start">
      <h2>Start a survey</h2>
      <p class="muted">Add a floor plan (a photo or picture of it works) or start on a blank grid. Then walk around and tap where you are: each tap measures every network there.</p>
      <label class="fld"><span>Site name</span><input class="field" placeholder={p.name} bind:value={kept.newName} /></label>
      <div class="inline wrap">
        <label class="btn"><Icon name="image" size={15} /> {kept.planFile ? "Change plan" : "Floor plan image"}<input type="file" accept="image/*" hidden onchange={pickPlan} /></label>
        <span class="muted small">{kept.planFile ? "Plan loaded" : "or a blank grid"}</span>
      </div>
      <div class="inline wrap"><label class="fld"><span>Width (m)</span><input class="field" type="number" min="2" step="0.5" bind:value={kept.newW} oninput={() => kept.planFile && (kept.newH = Math.round(((kept.newW * kept.planFile.h) / kept.planFile.w) * 10) / 10)} /></label><label class="fld"><span>Depth (m)</span><input class="field" type="number" min="2" step="0.5" bind:value={kept.newH} disabled={!!kept.planFile} /></label></div>
      <p class="muted small">Don't know the size? Guess, then set it exactly with Plan > Scale by tapping both ends of a door or a wall you know.</p>
      <div class="inline"><button class="btn primary" onclick={createSite}>Create</button>{#if kept.creating}<button class="btn" onclick={() => (kept.creating = false)}>Cancel</button>{/if}</div>
    </div>
  {:else}
    <!-- ================================================================ site bar -->
    <div class="sitebar">
      <select class="field" bind:value={wui.siteId} aria-label="Site" onchange={() => { wui.floorId = ""; wui.snapId = ""; }}>
        {#each sites as s (s.id)}<option value={s.id}>{s.name}</option>{/each}
      </select>
      <select class="field" value={floor.id} aria-label="Floor" onchange={(e) => { wui.floorId = e.currentTarget.value; wui.snapId = ""; }}>
        {#each site.floors as f (f.id)}<option value={f.id}>{f.name}</option>{/each}
      </select>
      <button class="btn sm" onclick={addFloor}><Icon name="plus" size={14} /> Floor</button>
      <label class="btn sm"><Icon name="image" size={14} /> Plan image<input type="file" accept="image/*" hidden onchange={replacePlan} /></label>
      <button class="btn sm" onclick={() => (kept.creating = true)}><Icon name="plus" size={14} /> Site</button>
    </div>

    {#if wui.seg === "survey"}
      <!-- ================================================================ Survey -->
      <div class="toolbar-row">
        <select class="field" value={snap?.id ?? ""} aria-label="Survey" onchange={(e) => (wui.snapId = e.currentTarget.value)}>
          {#each snaps as s (s.id)}<option value={s.id}>{s.name} · {s.points.length} points</option>{:else}<option value="">No survey yet</option>{/each}
        </select>
        <button class="btn sm" onclick={newSnapshot}><Icon name="plus" size={14} /> New survey</button>
        {#if snap}<button class="btn sm" aria-label="Delete survey" onclick={deleteSnap}><Icon name="trash" size={14} /></button>{/if}
      </div>
      <div class="toolbar-row">
        <div class="segmented" role="tablist" aria-label="Mode">
          <button role="tab" aria-selected={wui.mode === "view"} class:on={wui.mode === "view"} onclick={stopWalk}><Icon name="eye" size={14} /> View</button>
          <button role="tab" aria-selected={wui.mode === "tap"} class:on={wui.mode === "tap"} onclick={() => { stopWalk(); wui.mode = "tap"; }}><Icon name="tap" size={14} /> Tap to measure</button>
          <button role="tab" aria-selected={wui.mode === "walk"} class:on={wui.mode === "walk"} onclick={() => { kept.walk = []; wui.mode = "walk"; }} disabled={!canScan}><Icon name="walk" size={14} /> Walk</button>
        </div>
        <label class="inline small" title={hasAgent() ? "" : "Needs an Agent"}><input type="checkbox" bind:checked={wui.speed} disabled={!hasAgent()} /> Speed test at each point</label>
      </div>
      {#if wui.mode === "tap"}<p class="hint">Stand still, then tap where you are on the plan. {currentPlatform === "android" ? "Android may reuse the last scan if you tap more than four times in two minutes." : ""}</p>{/if}
      {#if wui.mode === "walk"}<p class="hint">{kept.walk.length ? "Keep walking at a steady pace and tap where you are at each turn." : "Tap where you're starting, then start walking."} <button class="link" onclick={stopWalk}>Finish</button></p>{/if}

      <div class="work" class:two={twoPane}>
        <div class="mapcol">
          <WifiMap {floor} heat={heat} points={snap?.points ?? []} walls={floor.walls} aps={[]} selected={kept.selPoint} busyAt={kept.busyAt} mark={kept.mark} path={kept.walk} cursor={wui.mode === "view" ? "default" : "crosshair"} label="Survey map" ontap={surveyTap} onpick={(id, k) => { if (k === "point" && wui.mode === "view") kept.selPoint = id; else if (wui.mode !== "view") void 0; }} />
          <div class="legend">
            {#if v.cats}
              {#each v.cats as c (c)}<span class="cat"><i style="background:rgb({colorFor(v, c).join(',')})"></i>{c}</span>{/each}
            {:else if compareSnap}
              <span class="ramp diff"></span><span class="small muted">Red: worse than {compareSnap.name} · Blue: better</span>
            {:else}
              <span class="small mono">{fmtValue(v, v.lower ? v.hi : v.lo)}</span><span class="ramp" style="background:linear-gradient(90deg,{legend(v).join(',')})"></span><span class="small mono">{fmtValue(v, v.lower ? v.lo : v.hi)}</span>
            {/if}
          </div>
        </div>
        <div class="side">
          <div class="card ctl">
            <label class="fld"><span>Show</span>
              <select class="field" bind:value={wui.viz}>
                {#each ["Coverage", "Speed"] as g (g)}<optgroup label={g}>{#each VIZ.filter((x) => x.group === g) as x (x.id)}<option value={x.id} disabled={x.active && !hasSpeed}>{x.name}{x.active && !hasSpeed ? " (needs speed tests)" : ""}</option>{/each}</optgroup>{/each}
              </select>
            </label>
            <div class="inline wrap">
              <label class="fld"><span>Network</span><select class="field" bind:value={wui.net}><option value="*">Any</option>{#each ssids as s (s)}<option value={s}>{s}</option>{/each}</select></label>
              <label class="fld"><span>Band</span><select class="field" bind:value={wui.band}><option value="all">All</option><option value="2.4">2.4 GHz</option><option value="5">5 GHz</option><option value="6">6 GHz</option></select></label>
            </div>
            {#if !v.cats && !v.neutral}
              <label class="fld"><span>Good enough: {fmtValue(v, thr)}</span><input type="range" min={v.lo} max={v.hi} step={v.unit === "Mbps" ? 5 : 1} value={thr} oninput={(e) => (wui.thr = { ...wui.thr, [v.id]: Number(e.currentTarget.value) })} /></label>
              {#if snap?.points.length}<p class="cov"><strong>{pct}%</strong> <span class="muted small">of the surveyed area</span></p>{/if}
            {/if}
            <p class="muted small">{v.help}</p>
            <div class="inline wrap small">
              <label class="inline"><input type="checkbox" bind:checked={wui.onlyBad} /> Only problems</label>
              <label class="inline"><input type="checkbox" bind:checked={wui.colorBlind} /> Colour-blind safe</label>
            </div>
            {#if snaps.length > 1}
              <label class="fld"><span>Compare with</span><select class="field" bind:value={wui.compareId}><option value="">Nothing</option>{#each snaps.filter((s) => s.id !== snap?.id) as s (s.id)}<option value={s.id}>{s.name}</option>{/each}</select></label>
            {/if}
          </div>
          {#if point}
            {@const m = spot(point, wui.net, wui.band)}
            <div class="card">
              <div class="sec-head"><h2>Point {(snap?.points.indexOf(point) ?? 0) + 1}</h2><button class="btn sm" onclick={deletePoint}><Icon name="trash" size={14} /> Delete</button></div>
              <dl class="kv">
                <dt>Best</dt><dd>{m.best ? `${m.best.ssid} · ${m.signal} dBm · ch ${m.best.channel}` : "Nothing"}</dd>
                <dt>SNR</dt><dd>{Math.round(m.snr)} dB</dd>
                <dt>Link rate</dt><dd>{m.rate} Mbit/s</dd>
                {#if point.speed}<dt>Speed</dt><dd>↓ {point.speed.down.toFixed(1)} · ↑ {point.speed.up.toFixed(1)} Mbit/s · {Math.round(point.speed.ping)} ms</dd>{/if}
                <dt>Heard</dt><dd>{point.nets.length} access points</dd>
              </dl>
            </div>
          {/if}
          <div class="card flush">
            <div class="sec-head pad"><h2>Issues</h2><span class="muted small">{survIssues.length}</span></div>
            {#each survIssues as i (i.id + i.title)}
              <div class="list-row top">
                <span class="badge sev-{i.severity}">{i.severity}</span>
                <span class="grow"><button class="link strong" onclick={() => { if (i.viz) wui.viz = i.viz; kept.mark = i.at ?? null; }}>{i.title}</button><br /><span class="small muted">{i.detail}</span>{#if i.fix}<br /><span class="small"><strong>Fix:</strong> {i.fix}</span>{/if}</span>
                <button class="btn sm" onclick={() => addIssue(i)}>Add</button>
              </div>
            {:else}<div class="empty small">{snap?.points.length ? "No issues found." : "Measure a few points to see issues."}</div>{/each}
          </div>
        </div>
      </div>
    {:else if wui.seg === "plan"}
      <!-- ================================================================ Plan -->
      <div class="toolbar-row">
        <div class="segmented" role="tablist" aria-label="Plan tool">
          {#each [["select", "cursor", "Select"], ["ap", "ap", "Access point"], ["wall", "wall", "Wall"], ["scale", "ruler", "Scale"]] as [id, icon, label] (id)}
            <button role="tab" aria-selected={wui.tool === id} class:on={wui.tool === id} onclick={() => { wui.tool = id as typeof wui.tool; kept.draft = null; }}><Icon name={icon} size={14} /> {label}</button>
          {/each}
        </div>
        {#if wui.tool === "ap"}<select class="field" bind:value={wui.model} aria-label="Model">{#each AP_MODELS as m (m.id)}<option value={m.id}>{m.name}</option>{/each}</select>{/if}
        {#if wui.tool === "wall"}<select class="field" bind:value={wui.material} aria-label="Material">{#each Object.entries(MATERIALS) as [k, m] (k)}<option value={k}>{m.name} (−{m.loss[1]} dB)</option>{/each}</select>{/if}
      </div>
      <p class="hint">{wui.tool === "ap" ? "Tap to place an access point." : wui.tool === "wall" ? "Tap where the wall starts, then where it ends." : wui.tool === "scale" ? "Tap both ends of something you know the length of, like a door or a wall." : "Tap an access point or wall to change it. Drag access points to move them."}</p>
      <div class="work" class:two={twoPane}>
        <div class="mapcol">
          <WifiMap {floor} heat={planHeat} aps={floor.aps} walls={floor.walls} selected={kept.selAp} draft={kept.draft} cursor={wui.tool === "select" ? "default" : "crosshair"} label="Plan map" ontap={planTap} onmove={planMove} onpick={(id) => { if (wui.tool === "select") kept.selAp = id; }} ondrag={wui.tool === "select" ? dragAp : undefined} />
          {#if !pv.cats}<div class="legend"><span class="small mono">{fmtValue(pv, pv.lo)}</span><span class="ramp" style="background:linear-gradient(90deg,{legend(pv).join(',')})"></span><span class="small mono">{fmtValue(pv, pv.hi)}</span></div>{/if}
        </div>
        <div class="side">
          <div class="card ctl">
            <div class="inline wrap">
              <label class="fld"><span>Predict</span><select class="field" bind:value={wui.pviz}>{#each VIZ.filter((x) => x.plan) as x (x.id)}<option value={x.id}>{x.name}</option>{/each}</select></label>
              <label class="fld"><span>Band</span><select class="field" bind:value={wui.pband}><option value="all">All</option><option value="2.4">2.4 GHz</option><option value="5">5 GHz</option><option value="6">6 GHz</option></select></label>
            </div>
            {#if !pv.cats && !pv.neutral}
              <label class="fld"><span>Target: {fmtValue(pv, target)}</span><input type="range" min={pv.lo} max={pv.hi} value={target} oninput={(e) => (wui.thr = { ...wui.thr, ["plan:" + pv.id]: Number(e.currentTarget.value) })} /></label>
              {#if floor.aps.length}<p class="cov"><strong>{planPct}%</strong> <span class="muted small">of the floor meets it</span></p>{/if}
            {/if}
            <div class="inline wrap">
              <button class="btn sm primary" onclick={suggest}><Icon name="sparkle" size={14} /> Suggest access points</button>
              {#if !floor.walls.length}<button class="btn sm" onclick={addOuter}>Add outside walls</button>{/if}
              {#if snap?.points.length}<button class="btn sm" onclick={apsFromSurvey}>From the survey</button>{/if}
              {#if floor.aps.length || floor.walls.length}<button class="btn sm" onclick={clearPlan}>Clear</button>{/if}
            </div>
            <p class="muted small">Predictions use a standard indoor model with each wall's loss. Measure with a survey after installing to check.</p>
          </div>
          {#if ap}
            {@const m = apModel(ap.model)}
            <div class="card ctl">
              <div class="sec-head"><h2>Access point</h2><button class="btn sm" onclick={removeSel}><Icon name="trash" size={14} /> Remove</button></div>
              <label class="fld"><span>Name</span><input class="field" bind:value={ap.label} oninput={() => touch()} /></label>
              <label class="fld"><span>Model</span><select class="field" bind:value={ap.model} onchange={() => { for (const b of apModel(ap!.model).bands) { ap!.ch[b] ??= channelFor(b, 0); ap!.width[b] ??= b === "2.4" ? 20 : 80; } changed(); }}>{#each AP_MODELS as mm (mm.id)}<option value={mm.id}>{mm.name}</option>{/each}</select></label>
              {#each m.bands as b (b)}
                <div class="inline wrap">
                  <label class="fld"><span>{b} GHz channel</span><input class="field" type="number" style="width:80px" value={ap.ch[b] ?? channelFor(b, 0)} oninput={(e) => { ap!.ch[b] = Number(e.currentTarget.value); changed(); }} /></label>
                  <label class="fld"><span>Width</span><select class="field" value={ap.width[b] ?? 20} onchange={(e) => { ap!.width[b] = Number(e.currentTarget.value); changed(); }}>{#each b === "2.4" ? [20, 40] : [20, 40, 80, 160] as w (w)}<option value={w}>{w} MHz</option>{/each}{#if b === "6"}<option value={320}>320 MHz</option>{/if}</select></label>
                  <label class="fld"><span>Power (dBm)</span><input class="field" type="number" style="width:70px" value={ap.tx?.[b] ?? m.tx[b]} oninput={(e) => { ap!.tx = { ...(ap!.tx ?? {}), [b]: Number(e.currentTarget.value) }; changed(); }} /></label>
                </div>
              {/each}
              {#if floor}
                {@const here = planNets({ aps: floor.aps.filter((q) => q.id !== ap!.id), walls: floor.walls }, "all", ap.x, ap.y).filter((n) => n.signal > -82 && m.bands.some((b) => n.band === b && n.channel === (ap!.ch[b] ?? 0)))}
                {#if here.length}<p class="small warn-text">Shares a channel with {[...new Set(here.map((n) => n.ssid))].join(", ")}. Pick another channel to avoid interference.</p>{/if}
              {/if}
            </div>
          {:else if wall}
            <div class="card ctl">
              <div class="sec-head"><h2>Wall</h2><button class="btn sm" onclick={removeSel}><Icon name="trash" size={14} /> Remove</button></div>
              <label class="fld"><span>Material</span><select class="field" bind:value={wall.m} onchange={changed}>{#each Object.entries(MATERIALS) as [k, mm] (k)}<option value={k as Material}>{mm.name} (−{mm.loss[0]}/−{mm.loss[1]} dB)</option>{/each}</select></label>
              <p class="muted small">{Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1).toFixed(1)} m long</p>
            </div>
          {/if}
          <div class="card flush">
            <div class="sec-head pad"><h2>{floor.aps.length} access points</h2></div>
            {#each floor.aps as a (a.id)}<button class="list-row" onclick={() => { wui.tool = "select"; kept.selAp = a.id; }}><Icon name="ap" size={16} /><span class="grow">{a.label}<br /><span class="small muted">{apModel(a.model).name} · {Object.entries(a.ch).map(([b, c]) => `${b}: ${c}`).join(" · ")}</span></span></button>{:else}<div class="empty small">Tap Access point, then the plan, or let Suggest place them.</div>{/each}
          </div>
        </div>
      </div>
    {:else}
      <!-- ================================================================ Report -->
      <div class="work rep" class:two={twoPane}>
        <div class="mapcol">
          {#if kept.repParts}
            <div class="card report">
              <h2>Wi‑Fi survey: {site.name}</h2>
              <p class="muted small">{floor.name}{snap ? ` · ${snap.name} · ${snap.points.length} points` : ""}{kept.repBy ? ` · ${kept.repBy}` : ""}</p>
              {#each kept.repParts as part (part.title)}<h3>{part.title}</h3>{#if part.text}<p class="small">{part.text}</p>{/if}{#if part.image}<img src={part.image} alt={part.title} />{/if}{:else}<p class="muted">Measure some points or plan some access points first.</p>{/each}
              <h3>Issues</h3>
              {#each survIssues as i (i.id + i.title)}<p class="small"><span class="badge sev-{i.severity}">{i.severity}</span> <strong>{i.title}.</strong> {i.detail}</p>{:else}<p class="small muted">No issues found.</p>{/each}
            </div>
          {:else}
            <div class="empty">Pick what goes in, then Preview. Export as HTML to print it to PDF from any browser.</div>
          {/if}
        </div>
        <div class="side">
          <div class="card ctl">
            <h2>What goes in</h2>
            <label class="fld"><span>Survey</span><select class="field" value={snap?.id ?? ""} onchange={(e) => { wui.snapId = e.currentTarget.value; kept.repParts = null; }}>{#each snaps as s (s.id)}<option value={s.id}>{s.name} · {s.points.length} points</option>{:else}<option value="">No survey yet</option>{/each}</select></label>
            <div class="checks">
              {#each VIZ as x (x.id)}<label class="inline small"><input type="checkbox" checked={kept.repViews.includes(x.id)} disabled={x.active && !hasSpeed} onchange={(e) => { kept.repViews = e.currentTarget.checked ? [...kept.repViews, x.id] : kept.repViews.filter((y) => y !== x.id); kept.repParts = null; }} /> {x.name}</label>{/each}
              <label class="inline small"><input type="checkbox" bind:checked={kept.repPlan} onchange={() => (kept.repParts = null)} /> Plan and predicted coverage</label>
            </div>
            <label class="fld"><span>Prepared by</span><input class="field" bind:value={kept.repBy} placeholder="Your name or company" /></label>
            <div class="inline wrap">
              <button class="btn primary" onclick={buildReport} disabled={kept.building}>{#if kept.building}<span class="spinner"></span>{/if} Preview</button>
              <button class="btn" onclick={() => exportReport("html")}><Icon name="download" size={14} /> HTML (print to PDF)</button>
              <button class="btn" onclick={() => exportReport("md")}>Markdown</button>
              <button class="btn" onclick={() => exportReport("csv")} disabled={!snap?.points.length}>CSV of points</button>
              <button class="btn" onclick={saveNote}>Save to notes</button>
            </div>
          </div>
        </div>
      </div>
    {/if}
  {/if}
  <SchedCard id="wifi" />
</div>

<style>
  .wifi { max-width: 1400px; }
  .top { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
  .top h1 { margin: 0; }
  :global([data-nav="bottom"]) .top h1 { display: none; }
  .segmented button { height: 30px; }
  .sitebar { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .sitebar .field { max-width: 220px; }
  .work { display: flex; flex-direction: column; gap: 14px; }
  .work.two { display: grid; grid-template-columns: minmax(0, 1fr) 320px; align-items: start; }
  .mapcol, .side { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
  .ctl { display: flex; flex-direction: column; gap: 10px; }
  .fld { display: flex; flex-direction: column; gap: 3px; font-size: 12px; color: var(--secondary); }
  .fld .field { color: var(--label); }
  .wrap { flex-wrap: wrap; }
  .legend { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .ramp { flex: 1; min-width: 80px; height: 10px; border-radius: 5px; }
  .ramp.diff { background: linear-gradient(90deg, rgb(215, 38, 61), rgb(240, 240, 240), rgb(33, 102, 172)); }
  .cat { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; }
  .cat i { width: 12px; height: 12px; border-radius: 3px; display: inline-block; }
  .cov { margin: 0; }
  .cov strong { font-size: 22px; }
  .hint { margin: -4px 0 0; font-size: 13px; color: var(--secondary); }
  .flush { padding: 0; overflow: hidden; }
  .pad { padding: 10px 14px 0; }
  .list-row.top { align-items: flex-start; }
  .net { width: 100%; border: 0; background: transparent; font: inherit; color: inherit; text-align: left; cursor: pointer; }
  .detail { padding: 4px 14px 12px 60px; border-bottom: 0.5px solid var(--separator); display: flex; flex-direction: column; gap: 3px; }
  .sig { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; }
  .bars { display: flex; align-items: flex-end; gap: 2px; }
  .bars span { width: 4px; border-radius: 1px; background: var(--fill); }
  .bars span.lit { background: var(--accent); }
  .chip.mini.on { background: var(--accent); color: #fff; }
  .start { display: flex; flex-direction: column; gap: 12px; max-width: 560px; }
  .start h2 { margin: 0; }
  .link { border: 0; background: none; padding: 0; color: var(--accent); font: inherit; cursor: pointer; text-align: left; }
  .link.strong { font-weight: 600; color: var(--label); }
  .checks { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 4px; }
  .checks label { align-items: flex-start; }
  .work.rep:not(.two) .side { order: -1; }
  .report img { width: 100%; border-radius: 8px; border: 0.5px solid var(--separator); }
  .report h3 { margin: 16px 0 4px; font-size: 15px; }
  .warn-text { color: var(--orange-text, var(--orange)); margin: 0; }
  label.btn { cursor: pointer; }
  :global([data-height="very-short"]) .hint { display: none; }
</style>
