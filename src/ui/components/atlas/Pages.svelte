<script lang="ts">
  // The full pages that open over a screen: one at a time, each with a way back to the last.
  import { trapFocus } from "../../focus";
  import { jobOf } from "../../../core/jobs";
  import { atlas, type Page } from "../../atlas.svelte";
  import { app } from "../../state.svelte";
  import Icon from "../Icon.svelte";
  import IntelSheets from "../IntelSheets.svelte";
  import { intel } from "../../intel.svelte";
  import Check from "./Check.svelte";
  import Details from "./Details.svelte";
  import Find from "./Find.svelte";
  import Leaks from "./Leaks.svelte";
  import Leave from "./Leave.svelte";
  import ReadFile from "./ReadFile.svelte";
  import Schedules from "./Schedules.svelte";
  import Traffic from "./Traffic.svelte";
  import Who from "./Who.svelte";

  const TITLES: Record<Page["k"], string> = { item: "Details", check: "To check", who: "Who has what", leaks: "What's leaking", leave: "Someone leaving", read: "Read a file", find: "Find accounts", traffic: "Unusual traffic", schedules: "Schedules" };
  const SUB: Record<string, string> = { all: "Everything", map: "Map", collect: "Collect", timeline: "Timeline", analysis: "Analysis" };
  const VIEW: Record<string, string> = { overview: "Overview", findings: "Findings", tools: "Tools", device: "Device", devices: "Devices", scan: "Scan", capture: "Capture", wifi: "Wi‑Fi", audit: "Audit", hosts: "Hosts" };
  const page = $derived(atlas.stack.at(-1));
  const under = $derived(atlas.stack.at(-2));
  const back = $derived(under ? TITLES[under.k] : app.view === "intel" ? SUB[app.intelSub] : app.view === "tools" && app.tool ? (jobOf(app.tool)?.label ?? "Back") : (VIEW[app.view] ?? "Back"));
  let body = $state<HTMLElement>();
  // A new page starts at its top.
  let seen: Page | undefined;
  $effect(() => {
    if (page && page.k !== seen?.k) body?.scrollTo(0, 0);
    seen = page;
  });
</script>

{#if page}
  <div class="atlas">
    <div class="fullpage" role="dialog" aria-modal="true" aria-label={TITLES[page.k]} use:trapFocus>
      <header class="fp-bar"><button class="btn plain" onclick={() => atlas.back()}><Icon name="chevronLeft" size={17} /> {back}</button><strong>{TITLES[page.k]}</strong><button class="icon-btn" aria-label="Close" onclick={() => atlas.back()}><Icon name="close" size={18} /></button></header>
      <div class="fp-body" bind:this={body}><div class="page">
        {#if page.k === "item"}<div class="bigitem"><Details full id={page.id} onclose={() => atlas.back()} onpick={(id) => atlas.pickOver(id)} /></div>
        {:else if page.k === "check"}<Check of={page.of} />
        {:else if page.k === "who"}<Who {page} />
        {:else if page.k === "leaks"}<Leaks />
        {:else if page.k === "leave"}<Leave p={page.p} />
        {:else if page.k === "read"}<ReadFile />
        {:else if page.k === "find"}{#key page.of}<Find of={page.of} />{/key}
        {:else if page.k === "traffic"}<Traffic id={page.id} />
        {:else}<Schedules id={page.id} />{/if}
      </div></div>
    </div>
  </div>
{/if}
{#if intel.sheet && page}<IntelSheets />{/if}
