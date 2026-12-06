<script lang="ts">
  // This device's network: Wi-Fi or Ethernet, local and public IP, gateway, DNS, interfaces.
  import { onMount } from "svelte";
  import { app } from "../state.svelte";
  import { prefs, savePrefs } from "../prefs.svelte";
  import { where } from "../../core/api";
  import Icon from "./Icon.svelte";
  import { askWifiName, canAskWifiName, copy, scanTarget } from "../netactions.svelte";

  const engine = $derived(where("network_info"));
  const unavailable = $derived(engine === "none" || engine === "browser");
  let loading = $state(false);
  let showAll = $state(false);
  const n = $derived(app.net);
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

  async function refresh() {
    loading = true;
    await app.refreshNetwork(prefs.publicIpLookup);
    loading = false;
  }
  onMount(() => {
    if (!app.net && !unavailable) void refresh();
  });
</script>

{#if !unavailable}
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
    <button class="btn plain conn-refresh" aria-label="Refresh" title="Refresh" onclick={refresh} disabled={loading}>{#if loading}<span class="spinner"></span>{:else}<Icon name="refresh" size={17} />{/if}</button>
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
{/if}

<style>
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
  .conn-refresh { width: 36px; height: 36px; border-radius: 18px; padding: 0; color: var(--accent); }
</style>
