<script lang="ts">
  import { app } from "../state.svelte";
  import { uid } from "../../core/project";
  import Where from "../tools/Where.svelte";
  import { exportText } from "../platform";
  interface Device { ip: string; hostname: string; mac: string; vendor: string; ports: number[]; services: string[]; ms: number | null; via: string[]; kind: string }
  interface Result { targets: string; scanned: number; devices: Device[] }
  let targets = $state("");
  let busy = $state(false);
  let r = $state<Result | null>(null);
  let filter = $state("");
  const shown = $derived((r?.devices ?? []).filter((d) => !filter || JSON.stringify(d).toLowerCase().includes(filter.toLowerCase())));
  async function go() {
    busy = true;
    const t = targets.trim();
    let scopeTargets = t ? [t] : [];
    if (!t) {
      const nets = await app.run<{ cidr: string }[]>("local_networks", {}, []);
      scopeTargets = (nets ?? []).map((n) => n.cidr);
      if (!scopeTargets.length) { busy = false; app.toast("This device isn't on a local network. Enter a range.", "error"); return; }
      targets = scopeTargets.join(", ");
    }
    r = await app.run<Result>("discover", { targets: targets.trim() }, scopeTargets, (x) => `${x.devices.length} devices in ${x.targets}`);
    busy = false;
  }
  function save(d: Device) {
    const p = app.project;
    if (p.hosts.some((h) => h.address === d.ip)) return app.toast(`${d.ip} is already saved`);
    p.hosts.push({ id: uid(), name: d.hostname || d.ip, address: d.ip, port: 22, user: "", auth: "password", mac: d.mac || undefined, tags: [d.kind].filter(Boolean), notes: [d.vendor, ...d.services].filter(Boolean).join("\n") });
    app.touch();
    app.toast(`Saved ${d.hostname || d.ip} to Hosts`, "success");
  }
  function check(d: Device) {
    app.handoff = { tool: "ports", target: d.ip };
    app.toolkitTab = "ports";
    app.view = "toolkit";
  }
  function csv() {
    if (!r) return;
    exportText("ip,hostname,mac,vendor,kind,ports,services\n" + r.devices.map((d) => [d.ip, d.hostname, d.mac, JSON.stringify(d.vendor), d.kind, d.ports.join(" "), JSON.stringify(d.services.join("; "))].join(",")).join("\n"), "devices.csv", "text/csv");
  }
</script>

<div class="page">
  <h1>Discover</h1>
  <p class="lead">Finds the devices on a network: by probing common ports, listening for mDNS/Bonjour and UPnP, and reading names and vendors. No root needed.</p>
  <form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); go(); }}>
    <input class="field grow" placeholder="Leave empty for this device's network, or 192.168.1.0/24" bind:value={targets} aria-label="Range" />
    <button class="btn primary" disabled={busy}>{#if busy}<span class="spinner"></span> Scanning…{:else}Find devices{/if}</button>
    <Where tool="discover" />
  </form>
  {#if r}
    <div class="toolbar-row">
      <strong>{r.devices.length} devices</strong><span class="muted">of {r.scanned} addresses in {r.targets}</span>
      <span class="grow"></span>
      <input class="field" placeholder="Filter" bind:value={filter} aria-label="Filter devices" />
      <button class="btn" onclick={csv}>Export CSV</button>
    </div>
    <table class="list">
      <thead><tr><th>Address</th><th>Name</th><th>Type</th><th>Vendor / MAC</th><th>Open ports</th><th>Services</th><th></th></tr></thead>
      <tbody>
        {#each shown as d (d.ip)}
          <tr>
            <td class="mono">{d.ip}</td><td>{d.hostname}</td><td>{d.kind}</td>
            <td>{d.vendor}<div class="muted mono" style="font-size:11px">{d.mac}</div></td>
            <td class="mono">{d.ports.join(", ")}</td><td style="font-size:12px">{d.services.join(", ")}</td>
            <td style="white-space:nowrap"><button class="btn plain" onclick={() => check(d)}>Ports</button><button class="btn plain" onclick={() => save(d)}>Save</button></td>
          </tr>
        {/each}
      </tbody>
    </table>
    <p class="muted" style="font-size:12px">MAC addresses come from the system's neighbour table, which Android 10+ and iOS keep private. Run discovery from the desktop app or the Agent to see them.</p>
  {/if}
</div>
