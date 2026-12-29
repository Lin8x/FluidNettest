<script lang="ts">
  // The last runs of one tool, under its results.
  import { app } from "../state.svelte";
  import { dayOf, openHistory } from "../history.svelte";
  import { listRuns, shown } from "../runs.svelte";
  import RunRow from "./RunRow.svelte";

  let { tool, title = "Earlier runs" }: { tool: string; title?: string } = $props();
  // svelte-ignore state_referenced_locally (a screen makes a new one for each tool)
  const s = shown(app.projectId, tool);
  const list = $derived(listRuns(app.projectId).filter((r) => r.tool === tool && r.status !== "running" && r.id !== (s.past ?? s.current)));
</script>

{#if list.length}
  <section class="earlier">
    <div class="sec-head"><h2>{title}</h2>{#if list.length > 3}<button class="btn sm plain" onclick={() => openHistory(tool)}>See all</button>{/if}</div>
    <div class="card flush">
      {#each list.slice(0, 3) as run (run.id)}<RunRow {run} day={dayOf(run.started)} />{/each}
    </div>
  </section>
{/if}

<style>
  .earlier { display: flex; flex-direction: column; gap: 8px; }
  .flush { padding: 0; overflow: hidden; }
</style>
