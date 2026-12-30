<script lang="ts">
  // The fields of one schedule.
  import { DAY_NAMES, HERE_ONLY, NEAR, ruleOf, setRule, type JobRec } from "../../../core/jobs";
  import { sync } from "../../../sync/client.svelte";
  import { agentJobs } from "../../agentjobs.svelte";
  import { atlas } from "../../atlas.svelte";
  import { deviceId } from "../../jobs.svelte";
  import { app } from "../../state.svelte";
  import Icon from "../Icon.svelte";
  let { id }: { id: string } = $props();
  const c = $derived(ruleOf(app.project, id)), traffic = $derived(id === "traffic");
  const note = $derived(c.where === "agent" ? agentJobs.why[`${app.projectId}|${id}`] : "");
  const elsewhere = $derived(c.where === "here" && !!c.device && c.device !== deviceId());
  function put(x: Partial<JobRec>) {
    if (traffic && (x.mode ?? c.mode) === "hourly" && (x.mins ?? c.mins) > 30) x.mins = 30;
    atlas.change("Schedule changed", (p) => setRule(p, id, x, deviceId()), { quiet: true, join: `job ${id}` });
  }
  const modes = $derived([...(traffic ? [["always", "All the time"]] : []), ["hourly", "Every hour"], ["daily", "Every day"], ["weekly", "On chosen days"], ["monthly", "Every month"]]);
  const tells = $derived(id === "report" ? [["all", "Every new report"], ["none", "Nothing"]] : [["all", traffic ? "Every new sign" : "All changes"], ["high", traffic ? "Serious ones only" : "New problems only"], ["none", "Nothing"]]);
  function day(d: number) {
    const days = c.days.includes(d) ? c.days.filter((x) => x !== d) : [...c.days, d].sort();
    if (!days.length) return app.toast("Keep at least one day");
    put({ days });
  }
</script>

<div class="sgrid">
  <label><span class="lbl">How often</span><select class="field" value={c.mode} onchange={(e) => put({ mode: e.currentTarget.value as JobRec["mode"] })}>{#each modes as [v, l] (v)}<option value={v}>{l}</option>{/each}</select></label>
  {#if ["daily", "weekly", "monthly"].includes(c.mode)}<label><span class="lbl">Start at</span><input class="field" type="time" value={c.at} onchange={(e) => e.currentTarget.value && put({ at: e.currentTarget.value })} /></label>{/if}
  {#if traffic && c.mode !== "always"}<label><span class="lbl">Capture for</span><select class="field" value={c.mins} onchange={(e) => put({ mins: Number(e.currentTarget.value) })}>{#each [[5, "5 minutes"], [10, "10 minutes"], [30, "30 minutes"], [60, "1 hour"]] as const as [v, l] (v)}{#if c.mode !== "hourly" || v < 60}<option value={v}>{l}</option>{/if}{/each}</select></label>{/if}
  {#if !HERE_ONLY.includes(id)}<label><span class="lbl">Run on</span><select class="field" value={c.where} onchange={(e) => put({ where: e.currentTarget.value as "agent" | "here" })}><option value="here">This device</option><option value="agent" disabled={!sync.saved}>Your Agent{sync.saved ? "" : " (not connected)"}</option></select></label>{/if}
  <label><span class="lbl">Tell me about</span><select class="field" value={c.tell} onchange={(e) => put({ tell: e.currentTarget.value as JobRec["tell"] })}>{#each tells as [v, l] (v)}<option value={v}>{l}</option>{/each}</select></label>
</div>
{#if c.mode === "weekly"}<div class="chips" role="group" aria-label="Days">{#each [1, 2, 3, 4, 5, 6, 0] as d (d)}<button class="chip" class:on={c.days.includes(d)} aria-pressed={c.days.includes(d)} onclick={() => day(d)}>{DAY_NAMES[d].slice(0, 3)}</button>{/each}</div>{/if}
<p class="muted small">{c.where === "agent" ? "Your Agent keeps going while this device is off. It keeps the addresses to check, and the answers until this app has them." : elsewhere ? "Runs on another of your devices, while FluidNettest is open there." : "Runs while FluidNettest is open. A run missed while it was closed starts when you open it again."}{traffic ? (c.where === "agent" ? " The app then keeps only the packets behind a sign." : " It keeps only the packets behind a sign.") : ""}{id === "*" && c.where === "agent" ? " What has to run on a device, such as Wi‑Fi and Collect, still runs on this one." : ""}{NEAR.includes(id) ? " It looks at what's around this device." : ""}</p>
{#if note}<div class="card note warn"><Icon name="warning" /><div>{note}</div></div>{/if}
{#if elsewhere}<button class="btn sm" style="align-self:flex-start" onclick={() => put({ where: "here" })}>Run it on this device instead</button>{/if}
