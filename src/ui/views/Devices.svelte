<script lang="ts">
  import { app, type Device, type Discovery } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { remember } from "../history.svelte";
  import { shown as shownRun } from "../runs.svelte";
  import Past from "../components/Past.svelte";
  import Earlier from "../components/Earlier.svelte";
  import SchedCard from "../components/atlas/SchedCard.svelte";
  import { uid } from "../../core/project";
  import { exportText } from "../platform";
  import { RISKY } from "../nav";
  import Where from "../tools/Where.svelte";
  import Icon from "../components/Icon.svelte";
  import DeviceAvatar from "../components/DeviceAvatar.svelte";
  import { discoverState, findDevices, scanTarget, sortDevices } from "../netactions.svelte";

  const kept = session(app.projectId, "devices", () => ({
    range: app.devices?.range ?? app.net?.cidr ?? "",
    filter: "",
    old: null as Discovery | null,
  }));
  remember("devices", kept, {
    inputs: ["range"],
    empty: { old: null },
    show: (r: { targets: string; scanned: number; devices: Device[] }, run) => ({ old: { range: r.targets, scanned: r.scanned, time: run.started, list: sortDevices(r.devices) } }),
    go: () => findDevices(kept.range),
    busy: () => discoverState.busy,
  });
  const view = shownRun(app.projectId, "devices");
  const found = $derived(view.past ? kept.old : app.devices);
  const all = $derived(found?.list ?? []);
  const shown = $derived(all.filter((d) => !kept.filter || JSON.stringify(d).toLowerCase().includes(kept.filter.toLowerCase())));

  function save(d: Device) {
    const p = app.project;
    if (p.hosts.some((h) => h.address === d.ip)) return app.toast(`${d.ip} is already saved`);
    p.hosts.push({ id: uid(), name: d.hostname || d.ip, address: d.ip, port: 22, user: "", auth: "password", mac: d.mac || undefined, tags: [d.kind].filter(Boolean), notes: [d.vendor, ...d.services].filter(Boolean).join("\n") });
    app.touch();
    app.toast(`Saved ${d.hostname || d.ip} to Hosts`, "success");
  }
  function csv() {
    exportText("ip,hostname,mac,vendor,kind,ports,services\n" + all.map((d) => [d.ip, d.hostname, d.mac, JSON.stringify(d.vendor), d.kind, d.ports.join(" "), JSON.stringify(d.services.join("; "))].join(",")).join("\n"), "devices.csv", "text/csv");
  }
</script>

<div class="page">
  <h1>Devices</h1>
  <p class="lead">Everything on a network, found by probing common ports and listening for mDNS/Bonjour and UPnP. No root needed.</p>
  <form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); findDevices(kept.range); }}>
    <input class="field grow" placeholder={app.net?.cidr ? `${app.net.cidr} (this network)` : "192.168.1.0/24"} bind:value={kept.range} aria-label="Range" />
    <button class="btn primary" disabled={discoverState.busy}>{#if discoverState.busy}<span class="spinner light"></span> Scanning…{:else}Find devices{/if}</button>
    <Where tool="discover" />
  </form>
  <Past tool="devices" />
  {#if found}
    <div class="toolbar-row">
      <strong>{all.length} devices</strong><span class="muted">of {found.scanned} addresses in {found.range}</span>
      <span class="grow"></span>
      <input class="field" placeholder="Filter" bind:value={kept.filter} aria-label="Filter devices" />
      <button class="btn" onclick={csv}>Export CSV</button>
    </div>
    <section class="card flush">
      {#each shown as d (d.ip)}
        <div class="dev">
          <DeviceAvatar device={d} />
          <div class="dev-main">
            <strong>{d.hostname || d.kind || d.ip}{#if d.ip === app.net?.local_ip} <span class="muted">(this device)</span>{/if}{#if d.ip === app.net?.gateway} <span class="muted">(gateway)</span>{/if}</strong>
            <span class="muted small"><span class="mono">{d.ip}</span>{d.kind && d.hostname ? ` · ${d.kind}` : ""}{d.vendor ? ` · ${d.vendor}` : ""}{d.mac ? ` · ` : ""}<span class="mono">{d.mac}</span></span>
            {#if d.ports.length || d.services.length}
              <span class="chips">
                {#each d.ports as p}<span class="chip mono" class:risk={RISKY[p]}>{p}</span>{/each}
                {#each d.services.slice(0, 4) as s}<span class="chip">{s}</span>{/each}
              </span>
            {/if}
          </div>
          <div class="dev-actions">
            <button class="btn sm" onclick={() => scanTarget(d.ip)}><Icon name="radar" size={15} /> Scan</button>
            <button class="btn sm plain" onclick={() => save(d)}>Save</button>
          </div>
        </div>
      {:else}<div class="empty">No devices match.</div>{/each}
    </section>
    <p class="muted small">MAC addresses come from the system's neighbour table, which Android 10+ and iOS keep private. Run discovery from the desktop app or the Agent to see them.</p>
  {:else if !discoverState.busy && !view.past}
    <div class="empty"><img class="art" src="./art/sonar.svg" alt="" width="120" height="120" />Leave the range empty to scan the network this device is on.</div>
  {/if}
  <SchedCard id="devices" />
  <Earlier tool="devices" />
</div>

<style>
  .flush { padding: 0; overflow: hidden; }
  .art { display: block; margin: 0 auto 6px; }
  .dev { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 10px 16px; border-bottom: 0.5px solid var(--separator); }
  .dev-main { flex: 1 1 260px; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
  .dev-main strong { font-size: 15px; }
  .dev-main strong .muted { margin-left: 0.3em; font-weight: 500; }
  .dev-actions { display: flex; gap: 4px; }
  .small { font-size: 12px; }
  .chips { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 2px; }
  .chip { font-size: 11px; padding: 1px 7px; border-radius: 9px; background: var(--fill); }
  .chip.risk { background: color-mix(in srgb, var(--orange) 22%, transparent); }
  .spinner.light { border-color: rgb(255 255 255 / 35%); border-top-color: #fff; }
</style>
