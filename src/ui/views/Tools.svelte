<script lang="ts">
  import { app } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { TOOLS, TOOL_GROUPS, toolById, type ToolInfo } from "../nav";
  import { currentPlatform } from "../mobile";
  import { sync } from "../../sync/client.svelte";
  import { openHistory } from "../history.svelte";
  import Earlier from "../components/Earlier.svelte";
  import SchedCard from "../components/atlas/SchedCard.svelte";
  import SchedLine from "../components/atlas/SchedLine.svelte";
  import { jobForTool, runningJobs } from "../../core/jobs";
  import { atlas } from "../atlas.svelte";
  import Icon from "../components/Icon.svelte";
  import Tile from "../components/Tile.svelte";
  import { TOOL_COLOR } from "../icons";
  import Ping from "../tools/Ping.svelte";
  import Dns from "../tools/Dns.svelte";
  import Tls from "../tools/Tls.svelte";
  import HttpReview from "../tools/HttpReview.svelte";
  import HttpRequest from "../tools/HttpRequest.svelte";
  import Domain from "../tools/Domain.svelte";
  import Rdap from "../tools/Rdap.svelte";
  import Subnet from "../tools/Subnet.svelte";
  import Wol from "../tools/Wol.svelte";
  import Trace from "../tools/Trace.svelte";
  import Speed from "../tools/Speed.svelte";
  import Leak from "../tools/Leak.svelte";
  import Breach from "../tools/Breach.svelte";
  import Recon from "../tools/Recon.svelte";
  import DefCreds from "../tools/DefCreds.svelte";
  import Vuln from "../tools/Vuln.svelte";
  import Bluetooth from "../tools/Bluetooth.svelte";
  import Cell from "../tools/Cell.svelte";
  import Nfc from "../tools/Nfc.svelte";
  import Channels from "../tools/Channels.svelte";
  import Ruler from "../tools/Ruler.svelte";

  const kept = session("", "tools", () => ({
    q: "",
    cat: "all",
  }));
  // The category chips: one row, so the list stays short on a phone.
  const open = $derived(toolById(app.tool));
  const match = (t: ToolInfo) => !kept.q || `${t.title} ${t.text} ${t.group} ${t.keys ?? ""}`.toLowerCase().includes(kept.q.toLowerCase());
  const shown = $derived(TOOLS.filter((t) => match(t) && (kept.q || kept.cat === "all" || t.group === kept.cat)));
  const groups = $derived(TOOL_GROUPS.filter((g) => shown.some((t) => t.group === g && !t.open)));
  const workspaces = $derived(shown.filter((t) => t.open));
  /** Needs something this device doesn't have: an Agent, or a phone. */
  function needs(t: ToolInfo): string {
    if (!t.runs || t.runs.includes(currentPlatform)) return "";
    if (currentPlatform === "browser" && t.runs.includes("desktop")) return sync.saved ? "" : "Needs the app or an Agent";
    return t.runs.length === 1 && t.runs[0] === "android" ? "Android app only" : "Not on this device";
  }
  const on = $derived(runningJobs(app.project).length);
  function pick(t: ToolInfo) {
    if (t.open) app.go(t.open);
    else app.go("tools", { tool: t.id });
  }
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
      {:else if open.id === "trace"}<Trace />
      {:else if open.id === "speed"}<Speed />
      {:else if open.id === "leak"}<Leak />
      {:else if open.id === "breach"}<Breach />
      {:else if open.id === "recon"}<Recon />
      {:else if open.id === "defcreds"}<DefCreds />
      {:else if open.id === "cve"}<Vuln />
      {:else if open.id === "bt"}<Bluetooth />
      {:else if open.id === "cell"}<Cell />
      {:else if open.id === "nfc"}<Nfc />
      {:else if open.id === "chan"}<Channels />
      {:else if open.id === "ruler"}<Ruler />
      {:else}<Wol />{/if}
      {#if jobForTool(open.id)}<SchedCard id={jobForTool(open.id)} />{/if}
      <Earlier tool={open.id} />
    {/key}
  {:else}
    <div class="toolbar-row"><h1 class="grow">Tools</h1><button class="btn sm" onclick={() => openHistory("tools")}><Icon name="history" size={15} /> History</button></div>
    <label class="search">
      <Icon name="search" size={16} />
      <input placeholder="Search tools" bind:value={kept.q} aria-label="Search tools" autocomplete="off" />
    </label>
    {#if !kept.q}
      <div class="cats" role="tablist" aria-label="Categories">
        {#each ["all", ...TOOL_GROUPS] as g (g)}
          <button class="chip" class:on={kept.cat === g} role="tab" aria-selected={kept.cat === g} onclick={() => (kept.cat = g)}>{g === "all" ? "All" : g}</button>
        {/each}
      </div>
    {/if}
    {#if workspaces.length}
      <div class="big">
        {#each workspaces as t (t.id)}
          <button class="card ws" onclick={() => pick(t)}>
            <Tile name={t.icon} color={TOOL_COLOR[t.group]} size={44} />
            <span class="ttext"><strong>{t.title}</strong><span class="muted">{t.text}</span>{#if jobForTool(t.id)}<SchedLine id={jobForTool(t.id)} />{/if}</span>
            <Icon name="chevronRight" size={16} />
          </button>
        {/each}
      </div>
    {/if}
    {#if !kept.q && kept.cat === "all" && !app.temp}
      <button class="card tool scan-link" onclick={() => atlas.open({ k: "schedules" })}>
        <Tile name="clock" color={TOOL_COLOR.Reachability} />
        <span class="ttext"><strong>Schedules</strong><span class="muted">{on ? on === 1 ? "1 tool runs by itself" : `${on} tools run by themselves` : "Let tools run by themselves, and hear what changed"}</span></span>
        <Icon name="chevronRight" size={16} />
      </button>
    {/if}
    {#if !kept.q && kept.cat === "all"}
      <button class="card tool scan-link" onclick={() => app.go("scan")}>
        <Tile name="radar" color={TOOL_COLOR.Reachability} />
        <span class="ttext"><strong>Port scan</strong><span class="muted">Open ports and services, with presets (the Scan tab)</span><SchedLine id="scan" /></span>
        <Icon name="chevronRight" size={16} />
      </button>
    {/if}
    {#each groups as g (g)}
      <section class="grp">
        <h2>{g}</h2>
        <div class="card flush list">
          {#each shown.filter((t) => t.group === g && !t.open) as t (t.id)}
            {@const n = needs(t)}
            <button class="tool" onclick={() => pick(t)}>
              <Tile name={t.icon} color={TOOL_COLOR[t.group]} />
              <span class="ttext"><strong>{t.title}</strong><span class="muted">{t.text}</span>{#if n}<span class="need">{n}</span>{:else if jobForTool(t.id)}<SchedLine id={jobForTool(t.id)} />{/if}</span>
              <Icon name="chevronRight" size={16} />
            </button>
          {/each}
        </div>
      </section>
    {/each}
    {#if !shown.length}<div class="empty">No tool matches “{kept.q}”.</div>{/if}
  {/if}
</div>

<style>
  .crumbs { margin-bottom: -8px; }
  /* The top bar shows where you are in the phone layout. */
  :global([data-nav="bottom"]) .crumbs { display: none; }
  .link-btn { display: inline-flex; align-items: center; gap: 2px; min-height: 32px; padding: 0; border: 0; background: none; color: var(--accent); font: inherit; font-size: 14px; cursor: pointer; }
  .search { display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 12px; border-radius: 10px; background: var(--fill); color: var(--secondary); }
  .search input { flex: 1; min-width: 0; border: 0; background: transparent; outline: none; font: inherit; font-size: 15px; color: var(--label); user-select: text; -webkit-user-select: text; }
  .cats { display: flex; gap: 6px; overflow-x: auto; margin: -4px -2px 0; padding: 2px; scrollbar-width: none; }
  .cats::-webkit-scrollbar { display: none; }
  .big { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 10px; }
  .ws { display: flex; align-items: center; gap: 12px; border: 0; text-align: left; font: inherit; color: inherit; cursor: pointer; min-height: 72px; }
  .ws > :global(svg:last-child) { color: var(--tertiary); }
  .grp { display: flex; flex-direction: column; gap: 6px; }
  .grp h2 { margin: 0 4px; font-size: 12px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: var(--secondary); }
  .flush { padding: 0; overflow: hidden; }
  .list { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); }
  .tool { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 56px; padding: 8px 16px; border: 0; border-bottom: 0.5px solid var(--separator); background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .scan-link { border: 0; background: var(--elevated); border-radius: var(--r-md, 12px); }
  .ttext { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
  .ttext strong { font-size: 15px; }
  .ttext .muted { font-size: 12px; }
  .need { font-size: 11px; color: var(--orange-text, var(--orange)); }
  .tool > :global(svg:last-child) { color: var(--tertiary); }
  @media (hover: hover) { .tool:hover, .ws:hover { background: var(--fill); } }
  :global([data-height="very-short"]) .cats { display: none; }
</style>
