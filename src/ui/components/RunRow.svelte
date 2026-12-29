<script lang="ts">
  // One run in a list: History, Recent activity, and a tool's earlier runs.
  import { clock, openRun, runInfo } from "../history.svelte";
  import type { RunRecord } from "../runs.svelte";
  import Icon from "./Icon.svelte";
  import Tile from "./Tile.svelte";

  let { run, day = "" }: { run: RunRecord; day?: string } = $props();
  const info = $derived(runInfo(run.tool));
</script>

<button class="run" onclick={() => openRun(run)}>
  <Tile name={info.icon} color={info.color} size={30} />
  <span class="txt">
    <span><strong>{info.title}</strong> <span class="mono small muted">{run.target}</span></span>
    <span class="sub muted small">
      {#if run.status === "running"}<span class="spinner" role="img" aria-label="Running"></span> Running since {clock(run.started)}
      {:else}{#if run.status === "fail"}<span class="badge sev-medium">Failed</span>{:else if run.status === "stopped"}<span class="badge">Stopped</span>{/if} {run.summary}{/if}
    </span>
  </span>
  {#if run.status !== "running"}<span class="muted small when">{#if day}{day}<br />{/if}{clock(run.started)}</span>{/if}
  <Icon name="chevronRight" size={16} />
</button>

<style>
  .run { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 52px; padding: 8px 16px; border: 0; border-bottom: 0.5px solid var(--separator); background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .run:last-child { border-bottom: 0; }
  .txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; overflow-wrap: anywhere; }
  .txt strong { font-size: 14px; }
  .sub { line-height: 1.4; }
  .sub .spinner { width: 10px; height: 10px; vertical-align: -1px; }
  .sub .badge { min-width: 0; font-size: 10px; padding: 1px 7px; }
  .when { flex: none; text-align: right; }
  .run > :global(svg:last-child) { color: var(--tertiary); flex: none; }
  @media (hover: hover) { .run:hover { background: var(--fill); } }
</style>
