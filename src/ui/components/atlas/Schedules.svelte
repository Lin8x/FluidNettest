<script lang="ts">
  // Schedules: one switch that keeps everything up to date, and each tool with its own times.
  import { untrack } from "svelte";
  import { allOn, heldBack, HERE_ONLY, JOB_GROUPS, jobText, NEAR, nextRun, nextText, ruleOf, runningJobs, SOLO, useOf } from "../../../core/jobs";
  import { jobs } from "../../jobs.svelte";
  import { app } from "../../state.svelte";
  import Icon from "../Icon.svelte";
  import SchedBody from "./SchedBody.svelte";
  import SchedFields from "./SchedFields.svelte";
  import SchedSwitch from "./SchedSwitch.svelte";
  let { id }: { id?: string } = $props();
  let open = $state(untrack(() => id ?? ""));
  const p = $derived(app.project), on = $derived(runningJobs(p)), held = $derived(heldBack(p));
  const next = $derived(on.map((j) => ({ j, t: nextRun(p, j.id) ?? Infinity })).sort((a, b) => a.t - b.t)[0]?.j);
  const until = $derived(p.intelRoe?.to ? new Date(`${p.intelRoe.to}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");
  $effect(() => {
    if (id) document.getElementById(`job-${id}`)?.scrollIntoView({ block: "center" });
  });
</script>

<div class="titles"><h1>{on.length ? `${on.length} running by ${on.length > 1 ? "themselves" : "itself"}` : "Nothing is scheduled"}</h1><span class="muted">{next ? `${nextText(p, next.id)}: ${next.label}` : "Turn on everything at once, or only what you want."}</span></div>
{#if held}<div class="card note warn"><Icon name="warning" /><div><strong>Nothing runs now</strong><div class="muted small">{held}</div></div></div>{/if}
<div class="card sched"><label class="opt"><span class="txt"><strong>Keep everything up to date</strong><span class="sub">{allOn(p) ? jobText(p, "*") : "One schedule for every tool below"}</span></span><SchedSwitch id="*" label="Keep everything up to date" /></label>{#if allOn(p)}<SchedFields id="*" />{/if}</div>
{#each JOB_GROUPS as [group, list] (group)}
  <div class="jgrp"><h2>{group}</h2><div class="card flush">
    {#each list as j (j.id)}
      {@const isOpen = open === j.id}
      <div class="jrow" id="job-{j.id}">
        <div class="jhead"><button class="jmain" aria-expanded={isOpen} onclick={() => (open = isOpen ? "" : j.id)}><span class="ticon"><Icon name={j.icon} size={19} /></span><span class="txt"><strong>{j.label}</strong><span class="sub">{jobText(p, j.id) || j.text}</span></span><Icon name={isOpen ? "chevronDown" : "chevronRight"} size={16} /></button><SchedSwitch id={j.id} label="{j.label} on a schedule" onset={(v) => (open = v ? j.id : "")} /></div>
        {#if isOpen}
          <div class="jbody"><p class="muted small">{j.text}.{SOLO[j.id] ? ` ${SOLO[j.id]}.` : ""}</p>
            {#if useOf(p, j.id) === "all" && HERE_ONLY.includes(j.id) && ruleOf(p, "*").where === "agent"}<p class="muted small">{NEAR.includes(j.id) ? "It looks at what's around this device" : "It needs this project"}, so it runs here while FluidNettest is open.</p>{/if}
            <SchedBody id={j.id} />
            <div class="row-btns"><button class="btn sm" disabled={jobs.running(j.id)} onclick={() => jobs.run(j.id)}>{#if jobs.running(j.id)}<span class="spinner"></span> Running{:else}<Icon name="play" size={15} /> Run now{/if}</button></div></div>
        {/if}
      </div>
    {/each}
  </div></div>
{/each}
<p class="muted small">Not here: tools you use by hand, such as the ruler, NFC reader, calculator, HTTP request and Wake-on-LAN.</p>
<div class="card note info"><Icon name="info" /><div><strong>What happens after each run</strong><div class="muted small">New results go to Everything, the Map, the Timeline and Findings. What you changed or placed yourself stays. Runs only happen on this project's network and inside its scope, follow your Collect rules{until ? `, and stop on ${until}, when the client's permission ends` : ""}.</div></div></div>
