<script lang="ts">
  import { app, type PortResult, type ScanRun } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { openHistory, remember } from "../history.svelte";
  import Past from "../components/Past.svelte";
  import { find, listRuns, shown, type RunRecord } from "../runs.svelte";
  import Earlier from "../components/Earlier.svelte";
  import SchedCard from "../components/atlas/SchedCard.svelte";
  import { PRESETS, RISKY } from "../nav";
  import { exportText } from "../platform";
  import { openExternal } from "../../backup/env";
  import { isSaved, saveHosts, sortDevices, undoSave, type SavedIds, type Seen } from "../../core/devices";
  import Where from "../tools/Where.svelte";
  import Icon from "../components/Icon.svelte";

  const kept = session(app.projectId, "scan", () => ({
    target: "",
    preset: "quick",
    custom: "22,80,443,1000-2000",
    banners: true,
    busy: false,
    /** When the scan began: once the scope question (if any) was answered. */
    began: 0,
    elapsed: 0,
    run: null as ScanRun | null,
    lastSaved: null as { run: number; project: string; ids: SavedIds } | null,
  }));
  // The engine leaves out empty fields (a port that said nothing has no banner).
  const toRun = (rows: PortResult[], r: RunRecord): ScanRun => ({
    targets: String(r.args.target).split(/[\s,]+/).filter(Boolean),
    preset: PRESETS.find((p) => p.id === r.args.preset)?.title ?? "Custom",
    ports: String(r.args.custom),
    started: r.started,
    ms: (r.ended ?? r.started) - r.started,
    rows: rows.map((x) => ({ ...x, host: x.host ?? x.ip, service: x.service ?? "", banner: x.banner ?? "" })),
  });
  const hist = remember("scan", kept, { inputs: ["target", "preset", "custom", "banners"], empty: { run: null }, show: (rows: PortResult[], r) => ({ run: toRun(rows, r) }), go: () => go() });
  kept.target = app.take("scan") || app.take("ports") || kept.target;
  let resultsEl = $state<HTMLElement>();
  $effect(() => {
    if (kept.busy && !app.confirmBox && !kept.began) kept.began = Date.now();
  });

  const list = $derived(kept.target.split(/[\s,]+/).filter(Boolean));
  const chosen = $derived(PRESETS.find((p) => p.id === kept.preset));
  const run = $derived(kept.run);

  // One-tap targets: the gateway, this device, its network, saved hosts and recent targets.
  const suggestions = $derived.by(() => {
    const s: { label: string; value: string }[] = [];
    const n = app.net;
    if (n?.gateway) s.push({ label: `Router · ${n.gateway}`, value: n.gateway });
    if (n?.local_ip) s.push({ label: "This device", value: n.local_ip });
    if (n?.cidr) s.push({ label: `Whole network · ${n.cidr}`, value: n.cidr });
    for (const h of app.project.hosts.slice(0, 3)) s.push({ label: h.name || h.address, value: h.address });
    for (const r of listRuns(app.projectId).filter((x) => x.tool === "scan" && x.target)) {
      const v = String(r.args.target ?? r.target);
      if (!s.some((x) => x.value === v)) s.push({ label: v, value: v });
      if (s.length >= 8) break;
    }
    return s;
  });

  async function go() {
    if (!list.length || kept.busy) return;
    kept.busy = true;
    kept.elapsed = 0;
    kept.began = 0;
    // Fixed now: you may be on another screen, or in another project, when it ends.
    const project = app.projectId;
    const log = hist.log(list.slice(0, 3).join(", ") + (list.length > 3 ? "…" : ""));
    // The clock starts once the scope question (if any) is answered.
    const timer = setInterval(() => (kept.elapsed = kept.began ? Math.round((Date.now() - kept.began) / 1000) : 0), 1000);
    const ports = chosen ? chosen.ports : kept.custom.trim();
    const rows = await app.run<PortResult[]>(
      "ports",
      { targets: list, ports, banners: kept.banners, timeout_ms: chosen?.timeout ?? 800, parallel: chosen?.parallel ?? 256 },
      list,
      (r) => `${r.length} open port${r.length === 1 ? "" : "s"}`,
      { project, log },
    );
    clearInterval(timer);
    kept.busy = false;
    const rec = rows && find(shown(project, "scan").current ?? "");
    if (rows && rec) {
      kept.run = toRun(rows, rec);
      app.addScan(project, kept.run);
      requestAnimationFrame(() => resultsEl?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  }

  // Results, grouped by host.
  const groups = $derived.by(() => {
    const m = new Map<string, PortResult[]>();
    for (const r of run?.rows ?? []) {
      const k = r.host === r.ip ? r.ip : `${r.host} (${r.ip})`;
      m.set(k, [...(m.get(k) ?? []), r]);
    }
    return [...m.entries()];
  });
  const riskyRows = $derived((run?.rows ?? []).filter((r) => RISKY[r.port]));
  const hostCount = $derived(groups.length);

  const serviceOf = (r: PortResult) =>
    r.service || (r.banner?.startsWith("HTTP/") ? "HTTP" : r.banner?.startsWith("SSH-") ? "SSH" : /^220[ -]/.test(r.banner ?? "") ? "FTP or mail" : "Unknown service");
  const isWeb = (r: PortResult) => /http/i.test(r.service ?? "") || !!r.banner?.startsWith("HTTP/") || [80, 443, 8080, 8443, 8000, 8008, 8888, 5000, 5001, 9443].includes(r.port);
  const isTls = (r: PortResult) => [443, 8443, 9443, 4443, 993, 995, 465, 636, 5001, 5986, 6443].includes(r.port) || /https|tls|ssl/i.test(r.service);
  const url = (r: PortResult) => `${isTls(r) ? "https" : "http"}://${r.host.includes(":") ? `[${r.host}]` : r.host}${(isTls(r) ? r.port === 443 : r.port === 80) ? "" : `:${r.port}`}`;

  async function addFindings() {
    if (!run) return;
    const checks = riskyRows.map((r) => ({ id: `port.${r.port}`, title: `${r.service || "Port " + r.port} open on ${r.host}`, severity: RISKY[r.port][1], detail: `${r.ip}:${r.port}${r.banner ? " · " + r.banner : ""}`, fix: RISKY[r.port][0] + " Close it, or limit it to trusted addresses." }));
    const evidence = run.rows.map((r) => `${r.host} ${r.port}/tcp open ${r.service} ${r.banner}`).join("\n");
    await app.addFindings(checks as never, run.targets.join(", "), "ports", evidence);
  }
  function csv() {
    if (!run) return;
    exportText("host,ip,port,service,ms,banner\n" + run.rows.map((r) => [r.host, r.ip, r.port, r.service, r.ms, JSON.stringify(r.banner)].join(",")).join("\n"), "ports.csv", "text/csv");
  }

  // Saving found hosts into the project: devices, each with a login entry to fill in.
  const nHosts = (n: number) => `${n} host${n === 1 ? "" : "s"}`;
  const found = $derived.by(() => {
    const m = new Map<string, { ip: string; hostname?: string; ports: number[] }>();
    for (const r of run?.rows ?? []) {
      const s = m.get(r.ip) ?? { ip: r.ip, hostname: undefined, ports: [] };
      if (r.host !== r.ip) s.hostname ??= r.host;
      if (!s.ports.includes(r.port)) s.ports.push(r.port);
      m.set(r.ip, s);
    }
    return [...m.values()];
  });
  const saved = (ip: string) => isSaved(app.project.devices ?? [], app.project.hosts, ip);
  const unsaved = $derived(found.filter((s) => !saved(s.ip)));
  /** Undo is offered for what was saved from the results on screen, in this project. */
  const undoable = $derived(kept.lastSaved && kept.lastSaved.run === run?.started && kept.lastSaved.project === app.projectId ? kept.lastSaved : null);

  function save(list: Seen[]) {
    if (!run || !list.length) return;
    const p = app.project;
    const count = list.filter((s) => !saved(s.ip)).length;
    const r = saveHosts(p.devices ?? [], p.hosts, list);
    const before = undoable?.ids;
    p.devices = sortDevices(r.devices);
    p.hosts = r.hosts;
    kept.lastSaved = { run: run.started, project: app.projectId, ids: { devices: [...(before?.devices ?? []), ...r.added.devices], hosts: [...(before?.hosts ?? []), ...r.added.hosts] } };
    app.touch();
    app.toast(`Saved ${nHosts(count)} to ${p.name}`, "success");
  }
  function undo() {
    if (!undoable) return;
    const p = app.project;
    const r = undoSave(p.devices ?? [], p.hosts, undoable.ids);
    p.devices = r.devices;
    p.hosts = r.hosts;
    kept.lastSaved = null;
    app.touch();
    app.toast("Took the saved hosts out again");
  }
  const secs = (ms: number) => (ms < 10000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms / 1000)} s`);
</script>

<div class="page">
  <div class="toolbar-row"><h1 class="grow">Port scan</h1><button class="btn sm" onclick={() => openHistory("scan")}><Icon name="history" size={15} /> History</button></div>

  <form class="setup" onsubmit={(e) => { e.preventDefault(); go(); }}>
    <label class="lbl" for="scan-target">Target</label>
    <input id="scan-target" class="field big mono" placeholder="IP, name or range" bind:value={kept.target} autocapitalize="off" autocomplete="off" spellcheck="false" />
    {#if suggestions.length}
      <div class="chips" role="group" aria-label="Suggested targets">
        {#each suggestions as s (s.value)}
          <button type="button" class="chip" class:on={kept.target.trim() === s.value} onclick={() => (kept.target = s.value)}>{s.label}</button>
        {/each}
      </div>
    {/if}

    <span class="lbl">What to scan</span>
    <div class="presets" role="radiogroup" aria-label="Ports to scan">
      {#each PRESETS as p (p.id)}
        <button type="button" role="radio" aria-checked={kept.preset === p.id} class="preset" class:on={kept.preset === p.id} onclick={() => (kept.preset = p.id)}>
          <strong>{p.title}</strong><span>{p.text}</span>
        </button>
      {/each}
      <button type="button" role="radio" aria-checked={kept.preset === "custom"} class="preset" class:on={kept.preset === "custom"} onclick={() => (kept.preset = "custom")}>
        <strong>Custom</strong><span>Your own list or range</span>
      </button>
    </div>
    {#if kept.preset === "custom"}
      <input class="field big mono" bind:value={kept.custom} aria-label="Ports" placeholder="22,80,443 or 1-1024" autocomplete="off" spellcheck="false" />
    {/if}
    <label class="opt"><span>Identify services <span class="muted">(read what each port says)</span></span><input type="checkbox" class="switch" bind:checked={kept.banners} /></label>

    <button class="btn primary start" disabled={kept.busy || !list.length}>
      {#if kept.busy}<span class="spinner light"></span> Scanning… {kept.elapsed} s{:else}<Icon name="radar" /> Start scan{/if}
    </button>
    <div class="hint">
      <Where tool="ports" />
      {#if chosen && !kept.busy}<span class="muted">· {chosen.time} per host</span>{/if}
      {#if list.some((t) => t.includes("/")) && kept.preset === "full"}<span class="warn">· A full scan of a whole network takes a long time. Use Quick first.</span>{/if}
    </div>
  </form>

  <Past tool="scan" />
  {#if run}
    <section class="results" aria-label="Results" bind:this={resultsEl}>
      <div class="res-head">
        <div class="res-title">
          <h2 class="mono">{run.targets.join(", ")}</h2>
          <span class="muted">{run.preset} scan · {secs(run.ms)} · {new Date(run.started).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
        </div>
      </div>
      <div class="tiles">
        <div class="tile"><strong>{run.rows.length}</strong><span>open port{run.rows.length === 1 ? "" : "s"}</span></div>
        <div class="tile" class:bad={riskyRows.length}><strong>{riskyRows.length}</strong><span>risky</span></div>
        <div class="tile"><strong>{hostCount}</strong><span>host{hostCount === 1 ? "" : "s"} with open ports</span></div>
      </div>

      {#if unsaved.length}
        <div class="card save-all">
          <span class="save-txt">
            <strong>{nHosts(unsaved.length)} not saved in {app.project.name} yet</strong>
            <span class="muted">Adds {unsaved.length === 1 ? "it" : "them"} to Devices with the open ports, and a login entry to fill in later. Devices you already have keep their name and notes.</span>
          </span>
          <button class="btn primary" onclick={() => save(found)}><Icon name="plus" size={15} /> {unsaved.length === 1 ? "Save host" : `Save all ${nHosts(unsaved.length)}`}</button>
        </div>
      {:else if found.length}
        <div class="card save-all" role="status">
          <span class="tick"><Icon name="check" /></span>
          <span class="save-txt">
            <strong>{found.length === 1 ? "This host is" : `All ${nHosts(found.length)} are`} saved in {app.project.name}</strong>
            <span class="muted">Find {found.length === 1 ? "it" : "them"} under Devices and logins on Overview.</span>
          </span>
          <span class="save-actions">
            {#if undoable}<button class="btn plain" onclick={undo}>Undo</button>{/if}
            <button class="btn" onclick={() => app.go("overview")}>See devices</button>
          </span>
        </div>
      {/if}

      {#each riskyRows as r (`${r.host}|${r.ip}|${r.port}`)}
        <div class="card risk">
          <div class="risk-head"><span class="badge sev-{RISKY[r.port][1]}">{RISKY[r.port][1]}</span><strong>{r.service || "Port " + r.port} is open on {r.host} (port {r.port})</strong></div>
          <span>{RISKY[r.port][0]} Close it, or limit it to trusted addresses.</span>
        </div>
      {/each}
      {#if riskyRows.length}<button class="btn add" onclick={addFindings}><Icon name="warning" size={15} /> Add {riskyRows.length === 1 ? "this" : `these ${riskyRows.length}`} to findings</button>{/if}

      {#if !run.rows.length}
        <div class="card empty">No open ports found. The host may be off, behind a firewall, or not listening on these ports.</div>
      {/if}
      {#each groups as [host, rows] (host)}
        <div class="host-head">
          <h3 class="mono">{host}</h3>
          {#if saved(rows[0].ip)}
            <span class="muted saved"><Icon name="check" size={14} /> Saved</span>
          {:else}
            <button class="btn sm" aria-label="Save {host}" onclick={() => save(found.filter((s) => s.ip === rows[0].ip))}>Save</button>
          {/if}
        </div>
        <div class="card flush">
          {#each rows as r, i (`${r.port}|${i}`)}
            <div class="port">
              <span class="num mono">{r.port}</span>
              <span class="svc">
                <strong>{serviceOf(r)}</strong>
                {#if r.banner}<span class="banner mono">{r.banner}</span>{/if}
              </span>
              {#if RISKY[r.port]}<span class="badge sev-{RISKY[r.port][1]}">{RISKY[r.port][1]}</span>{/if}
              <span class="port-actions">
                {#if isWeb(r)}<button class="btn sm" onclick={() => openExternal(url(r))}>Open</button>{/if}
                {#if isTls(r)}<button class="btn sm" onclick={() => app.go("tools", { tool: "tls", target: `${r.host}:${r.port}` })}>Check TLS</button>
                {:else if isWeb(r)}<button class="btn sm" onclick={() => app.go("tools", { tool: "web", target: url(r) })}>Review</button>{/if}
              </span>
            </div>
          {/each}
        </div>
      {/each}
      <div class="toolbar-row">
        <button class="btn" onclick={go} disabled={kept.busy}>Scan again</button>
        <button class="btn" onclick={csv} disabled={!run.rows.length}>Export CSV</button>
      </div>
    </section>
  {/if}

  <SchedCard id="scan" />
  <Earlier tool="scan" title="Earlier scans" />
</div>

<style>
  .setup { display: flex; flex-direction: column; gap: 10px; }
  .lbl { font-size: 13px; font-weight: 600; color: var(--secondary); margin-top: 4px; }
  .big { height: 44px; font-size: 16px; padding: 0 12px; border-radius: 10px; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip { min-height: 34px; padding: 0 12px; border-radius: 17px; border: 1px solid var(--separator); background: var(--elevated); color: var(--label); font: inherit; font-size: 13px; cursor: pointer; }
  .chip.on { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); font-weight: 600; }
  .presets { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }
  .preset { display: flex; flex-direction: column; gap: 2px; align-items: flex-start; text-align: left; padding: 10px 12px; border-radius: 12px; border: 2px solid transparent; background: var(--elevated); box-shadow: var(--shadow-sm); color: var(--label); font: inherit; cursor: pointer; }
  .preset strong { font-size: 15px; }
  .preset span { font-size: 12px; color: var(--secondary); }
  .preset.on { border-color: var(--accent); }
  .preset.on strong { color: var(--accent); }
  .opt { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 44px; padding: 0 12px; border-radius: 12px; background: var(--elevated); box-shadow: var(--shadow-sm); font-size: 14px; }
  .start { height: 50px; font-size: 16px; font-weight: 600; border-radius: 12px; }
  .hint { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-size: 12px; }
  .warn { color: var(--orange-text); }
  .results { display: flex; flex-direction: column; gap: 12px; }
  .res-head { display: flex; align-items: flex-end; gap: 10px; }
  .res-title { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .res-title h2 { margin: 0; font-size: 20px; overflow-wrap: anywhere; }
  .tiles { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  .tile { background: var(--elevated); border-radius: 12px; box-shadow: var(--shadow-sm); padding: 10px 12px; display: flex; flex-direction: column; gap: 2px; }
  .tile strong { font-size: 24px; font-family: var(--font-display); }
  .tile span { font-size: 12px; color: var(--secondary); }
  .tile.bad { background: color-mix(in srgb, var(--orange) 16%, var(--elevated)); }
  .tile.bad strong { color: var(--orange-text); }
  .save-all { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 12px; }
  .save-txt { flex: 1 1 200px; min-width: 0; display: flex; flex-direction: column; gap: 2px; line-height: 1.4; }
  .save-txt .muted, .saved { font-size: 12px; }
  .save-actions { display: flex; flex-wrap: wrap; gap: 8px; }
  .tick, .saved :global(svg) { color: var(--green); }
  .saved { display: inline-flex; align-items: center; gap: 4px; }
  .risk { display: flex; flex-direction: column; gap: 6px; line-height: 1.4; box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--orange) 55%, transparent); }
  .risk-head { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .add { align-self: flex-start; }
  .results { scroll-margin-top: 12px; }
  .host-head { display: flex; align-items: center; gap: 8px; margin-top: 4px; }
  .host-head h3 { flex: 1; margin: 0; font-size: 15px; overflow-wrap: anywhere; }
  .flush { padding: 0; overflow: hidden; }
  .port { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 12px; padding: 10px 16px; border-bottom: 0.5px solid var(--separator); }
  .num { width: 56px; font-size: 17px; font-weight: 600; flex: none; }
  .svc { flex: 1 1 160px; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
  .svc strong { font-size: 15px; }
  .banner { font-size: 12px; color: var(--secondary); overflow-wrap: anywhere; }
  .port-actions { display: flex; gap: 4px; margin-left: auto; }
  .spinner.light { border-color: rgb(255 255 255 / 35%); border-top-color: #fff; }
</style>
