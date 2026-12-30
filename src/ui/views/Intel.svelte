<script lang="ts">
  // Intel: everything the project knows on one page, its map, Collect, Timeline and Analysis
  // (see mockups/network-map).
  import { onMount, untrack } from "svelte";
  import { listed } from "../../core/atlas";
  import * as I from "../../core/intel";
  import { atlas } from "../atlas.svelte";
  import { intel } from "../intel.svelte";
  import { learnOld } from "../knowledge.svelte";
  import { screen } from "../layout.svelte";
  import { discoverState, findDevices } from "../netactions.svelte";
  import { app } from "../state.svelte";
  import Icon from "../components/Icon.svelte";
  import IntelSheets from "../components/IntelSheets.svelte";
  import AddSheet from "../components/atlas/AddSheet.svelte";
  import Analysis from "../components/atlas/Analysis.svelte";
  import Collect from "../components/atlas/Collect.svelte";
  import Details from "../components/atlas/Details.svelte";
  import Everything from "../components/atlas/Everything.svelte";
  import ExportSheet from "../components/atlas/ExportSheet.svelte";
  import Map from "../components/atlas/Map.svelte";
  import Timeline from "../components/atlas/Timeline.svelte";

  // Projects from before Intel (and a new quick test) get its empty lists here, outside any
  // $derived: writing state while deriving is an error in Svelte 5 and broke the screen.
  I.ensureIntel(app.project);
  $effect.pre(() => void I.ensureIntel(app.project));
  onMount(() => {
    void learnOld(app.projectId);
    if (I.purgeExpired(app.project)) {
      app.touch();
      app.toast("What Collect found was past its end date, so it was deleted");
    }
  });

  const SUBS = [["all", "list", "Everything"], ["map", "network", "Map"], ["collect", "radar", "Collect"], ["timeline", "clock", "Timeline"], ["analysis", "bulb", "Analysis"]] as const;
  const s = $derived(atlas.s);
  const sub = $derived(app.intelSub);
  const empty = $derived(!listed(atlas.data).length && !app.project.mapItems?.length);
  // Details sit beside the list and the map where two panes fit, and open over everything else.
  const side = $derived(screen.panes >= 2 && screen.height !== "very-short");
  const beside = $derived(side && !!s.sel && !empty && (sub === "all" || sub === "map"));
  const over = $derived(!!s.sel && !empty && !beside && sub !== "map" && !app.depth && !intel.sheet && !s.sheet);

  let body = $state<HTMLElement>();
  $effect(() => {
    void [sub, s.filter];
    untrack(() => body?.scrollTo(0, 0));
  });

  function onkey(e: KeyboardEvent) {
    if (app.depth || app.palette || app.confirmBox || app.promptBox) return;
    const typing = /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement)?.tagName);
    if (e.key === "Escape") {
      if (intel.sheet) return;
      if (s.sheet) s.sheet = s.addFrom = s.addAt = null;
      else if (typing) (e.target as HTMLElement).blur();
      else if (s.sel) atlas.select(null);
      return;
    }
    if (typing || intel.sheet || s.sheet) return;
    if ((e.ctrlKey || e.metaKey) && !e.altKey && ["z", "y"].includes(e.key.toLowerCase())) {
      e.preventDefault();
      if (e.key.toLowerCase() === "y" || e.shiftKey) atlas.redo();
      else atlas.undo();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[1-5]$/.test(e.key)) app.intelSub = SUBS[Number(e.key) - 1][0];
    if (e.key === "/") {
      e.preventDefault();
      if (sub !== "map") app.intelSub = "all";
      setTimeout(() => document.getElementById(sub === "map" ? "map-q" : "intel-q")?.focus());
    }
  }
</script>

<svelte:window onkeydown={onkey} />

<div class="atlas intel titled">
  <nav class="subnav" aria-label="Intel">{#each SUBS as [id, icon, label] (id)}<button class:on={sub === id} aria-current={sub === id ? "page" : undefined} onclick={() => (app.intelSub = id)}><Icon name={icon} size={16} />{label}</button>{/each}</nav>
  <div class="ws">
    <div class="wsmain {sub === 'map' && !empty ? 'mapmain' : 'scrolls'}" bind:this={body}>
      {#if sub === "collect"}<Collect />
      {:else if empty}
        <div class="page"><div class="empty tallbox"><span class="big"><Icon name="network" size={34} /></span><strong>{sub === "map" ? "Your map draws itself" : "Nothing found yet"}</strong><span>Find devices once and this fills in. Every other tool you run adds to it.</span><div class="row-btns" style="justify-content:center"><button class="btn primary" disabled={discoverState.busy} onclick={() => findDevices()}>{#if discoverState.busy}<span class="spinner"></span> Looking{:else}<Icon name="radar" size={16} /> Find devices{/if}</button><button class="btn" onclick={() => { s.addFrom = s.addAt = null; s.sheet = "add"; }}><Icon name="plus" size={16} /> Add something myself</button></div></div></div>
      {:else if sub === "map"}<Map {side} />
      {:else if sub === "timeline"}<Timeline />
      {:else if sub === "analysis"}<Analysis />
      {:else}<Everything />{/if}
    </div>
    {#if beside}<aside class="inspector" aria-label="Details"><Details /></aside>{/if}
  </div>
  {#if over}<div class="sheet-scrim" role="presentation" onclick={(e) => e.target === e.currentTarget && atlas.select(null)}><div class="sheet card selsheet" role="dialog" aria-label="Details"><Details /></div></div>{/if}
  {#if s.sheet === "add"}<AddSheet />{:else if s.sheet === "export"}<ExportSheet />{/if}
</div>
{#if intel.sheet && !app.depth}<IntelSheets />{/if}
