<script lang="ts">
  // Above a tool's results: that they're from an earlier run, or that a run goes on without you.
  import { app } from "../state.svelte";
  import { canRepeat, clock, closePast, dayOf, runAgain } from "../history.svelte";
  import { find, listRuns, shown } from "../runs.svelte";
  import Icon from "./Icon.svelte";

  let { tool }: { tool: string } = $props();
  // svelte-ignore state_referenced_locally (a screen makes a new one for each tool)
  const s = shown(app.projectId, tool);
  const run = $derived(s.past ? find(s.past) : undefined);
  const busy = $derived(listRuns(app.projectId).some((r) => r.tool === tool && r.status === "running"));
  const what = $derived.by(() => {
    if (!run) return "";
    if (run.status === "stopped") return "The app was closed before this run finished, so it has no results.";
    if (run.status === "fail") return run.summary;
    if (run.args.unsaved) return `These are the saved results. ${run.args.unsaved}`;
    return canRepeat(run) ? "These are the saved results." : `${run.summary}. This run is from before results were saved.`;
  });
  let el = $state<HTMLElement>();
  $effect(() => {
    if (run) el?.scrollIntoView({ block: "nearest" });
  });
</script>

{#if busy}
  <p class="muted small keeps">Keeps running if you open another tab or tool.</p>
{:else if run}
  <div class="card note info past" bind:this={el}>
    <Icon name="history" />
    <div class="grow"><strong>From {dayOf(run.started).replace(/^(Today|Yesterday)$/, (d) => d.toLowerCase())}, {clock(run.started)}</strong><div class="muted small">{what}</div></div>
    <span class="acts">
      <button class="btn sm plain" onclick={closePast}>Close</button>
      {#if canRepeat(run)}<button class="btn sm" onclick={() => runAgain(run)}>Run again</button>{/if}
    </span>
  </div>
{/if}

<style>
  .keeps { margin: 0; }
  .past { flex-wrap: wrap; align-items: center; }
  .past .grow { flex: 1 1 180px; min-width: 0; overflow-wrap: anywhere; }
  .acts { display: flex; gap: 6px; margin-left: auto; }
</style>
