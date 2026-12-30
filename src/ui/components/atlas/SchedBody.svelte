<script lang="ts">
  // The settings of one job that is on: with everything, or at its own times.
  import { allOn, ruleOf, setRule, useOf } from "../../../core/jobs";
  import { atlas } from "../../atlas.svelte";
  import { deviceId } from "../../jobs.svelte";
  import { app } from "../../state.svelte";
  import SchedFields from "./SchedFields.svelte";
  let { id }: { id: string } = $props();
  const use = $derived(useOf(app.project, id));
  function set(v: "all" | "own") {
    if (use === v) return;
    const { mode, at, days, mins, where, tell } = ruleOf(app.project, id);
    atlas.change("Schedule changed", (p) => setRule(p, id, v === "own" ? { mode, at, days: [...days], mins, where, tell, use: "own" } : { use: "all" }, deviceId()), { quiet: true });
  }
</script>

{#if use !== "off"}
  {#if allOn(app.project)}<div class="seg" role="group" aria-label="When it runs">{#each [["all", "Same as everything"], ["own", "Its own times"]] as const as [v, l] (v)}<button class:on={use === v} aria-pressed={use === v} onclick={() => set(v)}>{l}</button>{/each}</div>{/if}
  {#if use === "own"}<SchedFields {id} />{/if}
{/if}
