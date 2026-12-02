<script lang="ts">
  import { app, type View } from "../state.svelte";
  import { counts } from "../../core/report";
  import { where, whereLabel } from "../../core/api";
  import { sync } from "../../sync/client.svelte";
  import Icon from "../components/Icon.svelte";

  const c = $derived(counts(app.project.findings));
  const engine = $derived(where("ports"));
  let quick = $state("");
  function go(view: View, tab?: string, tool?: string) {
    if (tool && quick.trim()) app.handoff = { tool, target: quick.trim() };
    if (tab) app.toolkitTab = tab;
    app.view = view;
  }
  const cards: { view: View; tab?: string; icon: string; title: string; text: string }[] = [
    { view: "discover", icon: "network", title: "Discover devices", text: "See everything on your network" },
    { view: "toolkit", tab: "ports", icon: "list", title: "Check ports", text: "Open ports and services" },
    { view: "toolkit", tab: "tls", icon: "lock", title: "Check TLS", text: "Certificates and protocols" },
    { view: "toolkit", tab: "web", icon: "globe", title: "Review a website", text: "Security headers and cookies" },
    { view: "toolkit", tab: "domain", icon: "envelope", title: "Check a domain", text: "SPF, DKIM, DMARC, DNSSEC" },
    { view: "audit", icon: "server", title: "Audit a server", text: "Updates, SSH, firewall, Docker" },
    { view: "hosts", icon: "terminal", title: "Hosts and SSH", text: "Saved servers and terminal" },
    { view: "findings", icon: "warning", title: "Findings", text: "Track and report issues" },
  ];
</script>

<div class="page">
  <div class="toolbar-row">
    <h1>{app.project.name}</h1>
    <span class="grow"></span>
    <span class="where"><Icon name={engine === "agent" ? "server" : "bolt"} size={14} /> Tools run on: {whereLabel(engine)}{#if engine === "agent"} ({sync.saved?.server}){/if}</span>
  </div>
  {#if engine === "none"}
    <div class="card toolbar-row"><Icon name="info" /><span>In a browser, FluidNettest can look up DNS and registration data and manage findings. For scans and audits, install the app or <button class="link" onclick={() => { app.sheet = "sync"; app.view = "settings"; }}>connect an Agent</button>.</span></div>
  {/if}

  <form class="card toolbar-row" onsubmit={(e) => { e.preventDefault(); go("toolkit", "ports", "ports"); }}>
    <input class="field grow" placeholder="Quick check: a host, IP or domain" bind:value={quick} aria-label="Quick check target" />
    <button class="btn" type="button" onclick={() => go("toolkit", "ping", "ping")}>Ping</button>
    <button class="btn primary">Ports</button>
  </form>

  <div class="sev-row">
    {#each Object.entries(c) as [k, n]}
      <button class="card sev" onclick={() => (app.view = "findings")}><span class="badge sev-{k}">{k}</span><span class="n">{n}</span></button>
    {/each}
  </div>

  <div class="grid">
    {#each cards as card}
      <button class="card tile" onclick={() => go(card.view, card.tab)}>
        <Icon name={card.icon} size={22} />
        <strong>{card.title}</strong>
        <span class="muted">{card.text}</span>
      </button>
    {/each}
  </div>

  <h2>Recent activity</h2>
  {#if app.history.length}
    <table class="list"><tbody>{#each app.history.slice(0, 8) as h (h.id)}<tr><td class="muted" style="white-space:nowrap">{new Date(h.time).toLocaleTimeString()}</td><td>{h.tool}</td><td class="mono">{h.target}</td><td>{#if !h.ok}<span class="badge sev-medium">failed</span> {/if}{h.summary}</td></tr>{/each}</tbody></table>
  {:else}<div class="muted">Nothing run yet. Try Discover to see what's on your network.</div>{/if}
</div>

<style>
  .sev-row { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; }
  .sev { display: flex; flex-direction: column; align-items: center; gap: 6px; border: 0; cursor: pointer; color: var(--label); }
  .n { font-size: 26px; font-weight: 700; font-family: var(--font-display); }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 10px; }
  .tile { display: flex; flex-direction: column; gap: 4px; align-items: flex-start; text-align: left; border: 0; cursor: pointer; color: var(--label); }
  .tile:hover { outline: 2px solid var(--accent-soft); }
  .tile :global(svg) { color: var(--accent); }
  @media (max-width: 600px) { .sev-row { grid-template-columns: repeat(auto-fill, minmax(100px, 1fr)); } }
</style>
