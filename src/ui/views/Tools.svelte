<script lang="ts">
  import { app } from "../state.svelte";
  import { TOOLS, toolById } from "../nav";
  import Icon from "../components/Icon.svelte";
  import Ping from "../tools/Ping.svelte";
  import Dns from "../tools/Dns.svelte";
  import Tls from "../tools/Tls.svelte";
  import HttpReview from "../tools/HttpReview.svelte";
  import HttpRequest from "../tools/HttpRequest.svelte";
  import Domain from "../tools/Domain.svelte";
  import Rdap from "../tools/Rdap.svelte";
  import Subnet from "../tools/Subnet.svelte";
  import Wol from "../tools/Wol.svelte";

  let q = $state("");
  const open = $derived(toolById(app.tool));
  const shown = $derived(TOOLS.filter((t) => !q || `${t.title} ${t.text} ${t.group}`.toLowerCase().includes(q.toLowerCase())));
  const groups = $derived([...new Set(shown.map((t) => t.group))]);
</script>

<div class="page">
  {#if open}
    <div class="crumbs">
      <button class="link-btn" onclick={() => app.go("tools")}><Icon name="chevronLeft" size={16} /> Tools</button>
    </div>
    <h1>{open.title}</h1>
    {#key open.id}
      {#if open.id === "ping"}<Ping />
      {:else if open.id === "dns"}<Dns />
      {:else if open.id === "tls"}<Tls />
      {:else if open.id === "web"}<HttpReview />
      {:else if open.id === "http"}<HttpRequest />
      {:else if open.id === "domain"}<Domain />
      {:else if open.id === "rdap"}<Rdap />
      {:else if open.id === "subnet"}<Subnet />
      {:else}<Wol />{/if}
    {/key}
  {:else}
    <h1>Tools</h1>
    <label class="search">
      <Icon name="search" size={16} />
      <input placeholder="Search tools" bind:value={q} aria-label="Search tools" autocomplete="off" />
    </label>
    <button class="card tool scan-link" onclick={() => app.go("scan")}>
      <span class="ticon"><Icon name="radar" size={20} /></span>
      <span class="ttext"><strong>Port scan</strong><span class="muted">Open ports and services, with presets</span></span>
      <Icon name="chevronRight" size={16} />
    </button>
    {#each groups as g (g)}
      <section class="grp">
        <h2>{g}</h2>
        <div class="card flush list">
          {#each shown.filter((t) => t.group === g) as t (t.id)}
            <button class="tool" onclick={() => app.go("tools", { tool: t.id })}>
              <span class="ticon"><Icon name={t.icon} size={20} /></span>
              <span class="ttext"><strong>{t.title}</strong><span class="muted">{t.text}</span></span>
              <Icon name="chevronRight" size={16} />
            </button>
          {/each}
        </div>
      </section>
    {:else}<div class="empty">No tool matches “{q}”.</div>{/each}
  {/if}
</div>

<style>
  .crumbs { margin-bottom: -8px; }
  /* The top bar shows where you are in the phone layout. */
  :global([data-nav="bottom"]) .crumbs { display: none; }
  .link-btn { display: inline-flex; align-items: center; gap: 2px; min-height: 32px; padding: 0; border: 0; background: none; color: var(--accent); font: inherit; font-size: 14px; cursor: pointer; }
  .search { display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 12px; border-radius: 10px; background: var(--fill); color: var(--secondary); }
  .search input { flex: 1; min-width: 0; border: 0; background: transparent; outline: none; font: inherit; font-size: 15px; color: var(--label); user-select: text; -webkit-user-select: text; }
  .grp { display: flex; flex-direction: column; gap: 6px; }
  .grp h2 { margin: 0 4px; font-size: 12px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: var(--secondary); }
  .flush { padding: 0; overflow: hidden; }
  .list { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); }
  .tool { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 56px; padding: 8px 16px; border: 0; border-bottom: 0.5px solid var(--separator); background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .scan-link { border: 0; }
  .ticon { width: 34px; height: 34px; border-radius: 9px; background: var(--accent-soft); color: var(--accent); display: grid; place-items: center; flex: none; }
  .ttext { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
  .ttext strong { font-size: 15px; }
  .ttext .muted { font-size: 12px; }
  .tool > :global(svg:last-child) { color: var(--tertiary); }
  @media (hover: hover) { .tool:hover { background: var(--fill); } }
</style>
