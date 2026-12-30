<script lang="ts">
  // A tool's own schedule, shown on the tool.
  import { jobText, SOLO, useOf } from "../../../core/jobs";
  import { atlas } from "../../atlas.svelte";
  import { app } from "../../state.svelte";
  import SchedBody from "./SchedBody.svelte";
  import SchedSwitch from "./SchedSwitch.svelte";
  let { id }: { id: string } = $props();
  const SUB: Record<string, string> = { traffic: "Capture and check by itself, and tell you when it finds something", recheck: "Test open findings again by itself" };
  const title = $derived(id === "traffic" ? "Check on a schedule" : "Run on a schedule");
</script>

{#if !app.temp}<div class="atlas"><div class="card sched">
  <label class="opt"><span class="txt"><strong>{title}</strong><span class="sub">{jobText(app.project, id) || SUB[id] || "Run by itself, and tell you what changed"}{SOLO[id] && useOf(app.project, id) === "off" ? `. ${SOLO[id]}` : ""}</span></span><SchedSwitch {id} label={title} /></label>
  <SchedBody {id} />
  <button class="link small" onclick={() => atlas.open({ k: "schedules", id })}>All schedules</button>
</div></div>{/if}
