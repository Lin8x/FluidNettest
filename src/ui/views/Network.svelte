<script lang="ts">
  import { onMount } from "svelte";
  import { app } from "../state.svelte";
  import { prefs, savePrefs } from "../prefs.svelte";
  import { where } from "../../core/api";
  import { sync } from "../../sync/client.svelte";
  import { counts } from "../../core/report";
  import { RISKY } from "../nav";
  import Icon from "../components/Icon.svelte";
  import { askWifiName, canAskWifiName, copy, discoverState, findDevices, scanTarget } from "../netactions.svelte";

  const engine = $derived(where("network_info"));
  const unavailable = $derived(engine === "none" || engine === "browser");
  let loading = $state(false);
  let showAll = $state(false);
  const n = $derived(app.net);
  const c = $derived(counts(app.project.findings));
  const openFindings = $derived(c.critical + c.high + c.medium + c.low);
  const KIND: Record<string, [string, string]> = {
    wifi: ["wifi", "Wi‑Fi"],
    ethernet: ["ethernet", "Ethernet"],
    cellular: ["phone", "Mobile data"],
    vpn: ["lock", "VPN"],
    other: ["network", "Network"],
  };
  const kind = $derived(KIND[n?.kind ?? "other"] ?? KIND.other);
  const hosts = $derived.by(() => {
    const m = /\/(\d+)$/.exec(n?.cidr ?? "");
    if (!m) return "";
    const bits = 32 - Number(m[1]);
    return bits >= 2 ? `${(2 ** bits - 2).toLocaleString()} addresses` : "";
  });
  const devices = $derived(app.devices?.list ?? []);
  const risky = (ports: number[]) => ports.filter((p) => RISKY[p]).length;
  const worst = (ports: number[]) => (ports.some((p) => RISKY[p]?.[1] === "high") ? "high" : "medium");

  async function refresh() {
    loading = true;
    await app.refreshNetwork(prefs.publicIpLookup);
    loading = false;
  }
  onMount(() => {
    if (!app.net && !unavailable) void refresh();
  });
  const ago = (t: number) => {
    const m = Math.round((Date.now() - t) / 60000);
    return m < 1 ? "just now" : m < 60 ? `${m} min ago` : new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };
</script>

<div class="page">
  <div class="head">
    <div class="titles">
      <h1>My network</h1>
      <span class="muted">Project: {app.project.name}{#if engine === "agent"} · seen from your Agent ({sync.saved?.server}){/if}</span>
    </div>
    {#if !unavailable}
      <button class="btn round" aria-label="Refresh" title="Refresh" onclick={refresh} disabled={loading}>
        {#if loading}<span class="spinner"></span>{:else}<Icon name="refresh" size={18} />{/if}
      </button>
    {/if}
  </div>

  {#if unavailable}
    <div class="card note">
      <Icon name="info" />
      <span>A browser can't read your network or scan it. Install the FluidNettest app on this device, or <button class="link" onclick={() => { app.sheet = "sync"; app.go("settings"); }}>connect an Agent</button> to run scans from your own server. DNS, Whois and the subnet calculator work here.</span>
    </div>
  {:else}
    <section class="card flush" aria-label="This device's network">
      <div class="conn">
        <span class="conn-icon"><Icon name={kind[0]} size={22} /></span>
        <div class="conn-text">
          {#if n}
            <strong>{n.ssid || (n.kind === "wifi" ? "Wi‑Fi network" : kind[1])}</strong>
            <span class="ok"><span class="dot" style="background: currentColor"></span>Connected{n.kind ? ` over ${kind[1]}` : ""}{n.primary ? ` · ${n.primary}` : ""}</span>
          {:else if loading}
            <strong>Reading your network…</strong>
          {:else}
            <strong>No network found</strong>
            <span class="muted">This device doesn't seem to be connected.</span>
          {/if}
        </div>
        {#if n?.kind === "wifi" && !n.ssid && canAskWifiName}
          <button class="btn sm" onclick={askWifiName}>Show Wi‑Fi name</button>
        {/if}
      </div>
      <div class="rows">
        <div class="kvrow">
          <span class="k">Local IP</span>
          <span class="v mono"><span>{n?.local_ip || "–"}{#if n?.cidr}<span class="muted">/{n.cidr.split("/")[1]}</span>{/if}</span></span>
          {#if n?.local_ip}<button class="btn sm" onclick={() => copy(n.local_ip, "Copied local IP")}>Copy</button>{/if}
        </div>
        <div class="kvrow">
          <span class="k">Public IP</span>
          <span class="v">
            {#if !prefs.publicIpLookup}
              <span class="muted">Off · <button class="link" onclick={() => { prefs.publicIpLookup = true; savePrefs(); refresh(); }}>Look it up</button></span>
            {:else if app.publicIp}
              <span class="mono">{app.publicIp.ip}</span>
              {#if app.publicIp.owner || app.publicIp.country}<span class="sub muted">{[app.publicIp.owner, app.publicIp.country].filter(Boolean).join(" · ")}</span>{/if}
            {:else if loading}<span class="muted">Looking up…</span>
            {:else}<span class="muted">Not available</span>{/if}
          </span>
          {#if prefs.publicIpLookup && app.publicIp}<button class="btn sm" onclick={() => copy(app.publicIp!.ip, "Copied public IP")}>Copy</button>{/if}
        </div>
        <div class="kvrow">
          <span class="k">Gateway</span>
          <span class="v mono">{n?.gateway || "–"}</span>
          {#if n?.gateway}<button class="btn sm" onclick={() => scanTarget(n.gateway)}>Scan</button>{/if}
        </div>
        <div class="kvrow">
          <span class="k">DNS</span>
          <span class="v mono wrap">{n?.dns.length ? n.dns.join(", ") : "–"}{#if n?.private_dns}<span class="sub muted">Private DNS: {n.private_dns}</span>{/if}</span>
        </div>
        <div class="kvrow">
          <span class="k">Network</span>
          <span class="v mono">{n?.cidr || "–"}</span>
          {#if hosts}<span class="muted small">{hosts}</span>{/if}
        </div>
        {#if showAll && n}
          {#if n.hostname}<div class="kvrow"><span class="k">Device name</span><span class="v mono">{n.hostname}</span></div>{/if}
          {#each n.interfaces as i (i.name)}
            <div class="kvrow">
              <span class="k">{i.name}</span>
              <span class="v mono wrap small">{[...i.ipv4, ...i.ipv6].join("\n")}{#if i.mac}<span class="sub muted">{i.mac}</span>{/if}</span>
            </div>
          {/each}
        {/if}
        {#if n}
          <button class="more" onclick={() => (showAll = !showAll)}>{showAll ? "Fewer details" : "All interfaces and IPv6"}</button>
        {/if}
      </div>
    </section>

    <div class="actions">
      <button class="btn primary lg" onclick={() => findDevices()} disabled={discoverState.busy}>
        {#if discoverState.busy}<span class="spinner light"></span> Finding devices…{:else}<Icon name="network" /> Find devices{/if}
      </button>
      <button class="btn lg" onclick={() => app.go("scan")}><Icon name="radar" /> Scan ports</button>
    </div>

    <div class="sec-head">
      <h2>Devices {#if devices.length}<span class="muted">{devices.length}</span>{/if}</h2>
      {#if app.devices}<span class="muted small">Scanned {ago(app.devices.time)}</span>{/if}
    </div>
    {#if devices.length}
      <section class="card flush">
        {#each devices.slice(0, 5) as d (d.ip)}
          <button class="dev" onclick={() => scanTarget(d.ip)} aria-label="Scan {d.hostname || d.ip}">
            <span class="dev-text">
              <strong>{d.hostname || d.kind || d.ip}{#if d.ip === n?.local_ip} <span class="muted">(this device)</span>{/if}</strong>
              <span class="muted small"><span class="mono">{d.ip}</span>{d.vendor ? ` · ${d.vendor}` : ""}{d.ports.length ? ` · ${d.ports.length} open port${d.ports.length > 1 ? "s" : ""}` : ""}</span>
            </span>
            {#if risky(d.ports)}<span class="badge sev-{worst(d.ports)}">{risky(d.ports)} risk{risky(d.ports) > 1 ? "s" : ""}</span>{/if}
            <Icon name="chevronRight" size={16} />
          </button>
        {/each}
        {#if devices.length > 5}<button class="more" onclick={() => app.go("devices")}>See all {devices.length} devices</button>{/if}
      </section>
    {:else}
      <div class="card empty-card">
        {#if discoverState.busy}<span class="spinner"></span> Looking for devices on {n?.cidr || "your network"}. This takes about 10 to 30 seconds.
        {:else}<span class="muted">Not scanned yet. Find devices shows everything on {n?.cidr || "your network"}: names, vendors and open ports.</span>{/if}
      </div>
    {/if}
  {/if}

  {#if openFindings}
    <button class="card findings-link" onclick={() => app.go("findings")}>
      <Icon name="warning" />
      <span><strong>{openFindings} open finding{openFindings > 1 ? "s" : ""}</strong> <span class="muted">in {app.project.name}</span></span>
      <span class="sevs">{#each ["critical", "high", "medium", "low"] as k}{#if c[k as keyof typeof c]}<span class="badge sev-{k}">{c[k as keyof typeof c]} {k}</span>{/if}{/each}</span>
      <Icon name="chevronRight" size={16} />
    </button>
  {/if}

  {#if app.history.length}
    <h2>Recent activity</h2>
    <section class="card flush">
      {#each app.history.slice(0, 5) as h (h.id)}
        <div class="hist">
          <span class="muted small">{new Date(h.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
          <span class="hist-text"><strong>{h.tool}</strong> <span class="mono small">{h.target}</span><span class="sub muted small">{#if !h.ok}Failed: {/if}{h.summary}</span></span>
        </div>
      {/each}
    </section>
  {/if}
</div>

<style>
  .head { display: flex; align-items: center; gap: 12px; }
  .titles { flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .round { width: 40px; height: 40px; border-radius: 20px; padding: 0; color: var(--accent); }
  .note { display: flex; gap: 10px; align-items: flex-start; line-height: 1.45; }
  .flush { padding: 0; overflow: hidden; }
  .conn { display: flex; align-items: center; gap: 12px; padding: 14px 16px; border-bottom: 0.5px solid var(--separator); }
  .conn-icon { width: 40px; height: 40px; border-radius: 12px; background: var(--accent-soft); color: var(--accent); display: grid; place-items: center; flex: none; }
  .conn-text { flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .conn-text strong { font-size: 16px; }
  .ok { color: var(--green-text); display: inline-flex; align-items: center; gap: 6px; font-size: 13px; }
  .rows { display: flex; flex-direction: column; }
  .kvrow { display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 6px 16px; border-bottom: 0.5px solid var(--separator); }
  .k { width: 92px; flex: none; color: var(--secondary); font-size: 13px; }
  .v { flex: 1; min-width: 0; font-size: 15px; display: flex; flex-direction: column; gap: 1px; overflow-wrap: anywhere; }
  .v.mono { font-family: var(--mono); }
  .wrap { white-space: pre-line; }
  .sub { font-family: var(--font); font-size: 12px; }
  .small { font-size: 12px; }
  .more { border: 0; background: transparent; color: var(--accent); font: inherit; font-size: 14px; text-align: left; padding: 0 16px; min-height: 44px; cursor: pointer; }
  .actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .actions .btn { height: 48px; font-size: 15px; font-weight: 600; border-radius: 12px; }
  .sec-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
  .sec-head h2 { margin: 0; }
  .dev { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 56px; padding: 8px 16px; border: 0; border-bottom: 0.5px solid var(--separator); background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .dev-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .dev-text strong { font-size: 15px; }
  .dev-text strong .muted { margin-left: 0.3em; font-weight: 500; }
  .dev :global(svg) { color: var(--tertiary); }
  .empty-card { display: flex; gap: 10px; align-items: center; line-height: 1.45; }
  .findings-link { display: flex; align-items: center; gap: 10px; border: 0; text-align: left; color: inherit; font: inherit; cursor: pointer; flex-wrap: wrap; }
  .findings-link > :global(svg:first-child) { color: var(--orange); }
  .sevs { display: flex; gap: 4px; flex-wrap: wrap; margin-left: auto; }
  .hist { display: flex; gap: 12px; padding: 10px 16px; border-bottom: 0.5px solid var(--separator); align-items: baseline; }
  .hist-text { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; gap: 0 6px; }
  .hist-text .sub { flex-basis: 100%; }
  .spinner.light { border-color: rgb(255 255 255 / 35%); border-top-color: #fff; }
</style>
