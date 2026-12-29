<script lang="ts">
  // Every scan and tool run in the project, newest first. Opening one shows its saved results in
  // the screen of its tool.
  import { app } from "../state.svelte";
  import { dayOf, historyFilter, kindOf, runInfo, type Kind } from "../history.svelte";
  import { clearRuns, KEEP, listRuns, runsState } from "../runs.svelte";
  import Icon from "../components/Icon.svelte";
  import RunRow from "../components/RunRow.svelte";

  const kept = historyFilter(app.projectId);
  const KINDS: [Kind, string][] = [["all", "All"], ["scan", "Port scans"], ["devices", "Devices"], ["tools", "Tools"]];
  const all = $derived(listRuns(app.projectId));
  const ofKind = $derived(all.filter((r) => kept.kind === "all" || kindOf(r) === kept.kind));
  const live = $derived(ofKind.filter((r) => r.status === "running"));
  const done = $derived.by(() => {
    const q = kept.q.trim().toLowerCase();
    return ofKind.filter((r) => r.status !== "running" && (!q || `${runInfo(r.tool).title} ${r.target} ${r.summary}`.toLowerCase().includes(q)));
  });
  const days = $derived.by(() => {
    const m = new Map<string, typeof done>();
    for (const r of done) m.set(dayOf(r.started), [...(m.get(dayOf(r.started)) ?? []), r]);
    return [...m];
  });

  async function clear() {
    const project = app.projectId;
    if (await app.confirm("Clear this project's history?", "The saved results of every scan and tool run here are deleted from this device. Devices, findings and notes stay.", "Clear", undefined, true)) {
      clearRuns(project);
      app.toast("History cleared");
    }
  }
</script>

<div class="page">
  <div class="toolbar-row head">
    <h1 class="grow">History</h1>
    {#if all.some((r) => r.status !== "running")}<button class="btn sm clear" onclick={clear}><Icon name="trash" size={15} /> Clear</button>{/if}
  </div>
  <p class="lead">Every scan and tool run in {app.project.name}. {app.temp ? "Not saved until you keep this quick test as a project." : "Kept on this device."}</p>

  {#if runsState.error}<div class="card note warn"><Icon name="warning" /><div>The saved history on this device couldn't be read. {runsState.error}</div></div>{/if}
  {#if all.length}
    <label class="search">
      <Icon name="search" size={16} />
      <input placeholder="Search by target, tool or result" bind:value={kept.q} aria-label="Search history" autocomplete="off" />
    </label>
    <div class="chips" role="group" aria-label="Show">
      {#each KINDS as [id, label] (id)}<button class="chip" class:on={kept.kind === id} aria-pressed={kept.kind === id} onclick={() => (kept.kind = id)}>{label}</button>{/each}
    </div>
  {/if}

  {#if live.length}
    <h2>Running now</h2>
    <div class="card flush">{#each live as run (run.id)}<RunRow {run} />{/each}</div>
  {/if}
  {#each days as [day, runs] (day)}
    <h2>{day}</h2>
    <div class="card flush">{#each runs as run (run.id)}<RunRow {run} />{/each}</div>
  {/each}

  {#if runsState.loading && !all.length}
    <div class="empty"><span class="spinner"></span> Opening the history…</div>
  {:else if !all.length}
    {#if !runsState.error}<div class="empty"><strong>Nothing run yet</strong><br />Every scan and tool you run in this project is listed here, with its results.</div>{/if}
  {:else if !done.length && !live.length}
    <div class="empty"><strong>No runs match</strong><br />Try another word, or All.</div>
  {/if}
  {#if done.length}<p class="muted small">The last {KEEP} runs of each project are kept. Passwords you check are never saved.</p>{/if}
</div>

<style>
  .head h1 { min-width: 0; }
  .clear { margin-left: auto; }
  .flush { padding: 0; overflow: hidden; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .search { display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 12px; border-radius: 10px; background: var(--fill); color: var(--secondary); }
  .search input { flex: 1; min-width: 0; border: 0; background: transparent; outline: none; font: inherit; font-size: 15px; color: var(--label); user-select: text; -webkit-user-select: text; }
</style>
