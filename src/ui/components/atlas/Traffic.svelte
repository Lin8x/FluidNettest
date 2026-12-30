<script lang="ts">
  // Unusual traffic: signs from packet captures that deserve a look.
  import { title } from "../../../core/atlas";
  import { decodeAll } from "../../../core/pcap";
  import { LOOKS_FOR, type TrafficRec } from "../../../core/traffic";
  import { atlas } from "../../atlas.svelte";
  import { canCapture, watch } from "../../capture.svelte";
  import { learnTraffic } from "../../knowledge.svelte";
  import { endRun, listRuns, startRun } from "../../runs.svelte";
  import { app } from "../../state.svelte";
  import Icon from "../Icon.svelte";
  import Avatar from "./Avatar.svelte";
  import SchedCard from "./SchedCard.svelte";
  let { id }: { id?: string } = $props();
  const order = ["critical", "high", "medium", "low", "info"];
  const all = $derived([...(app.project.traffic ?? [])].sort((a, b) => order.indexOf(a.sev) - order.indexOf(b.sev) || b.at - a.at));
  const open = $derived(all.filter((t) => t.state === "open")), rest = $derived(all.filter((t) => t.state !== "open"));
  const on = $derived(watch.on && watch.project === app.projectId);
  const last = $derived(listRuns(app.projectId).find((r) => r.tool === "capture" && r.status === "ok"));
  let show = $state(""), input = $state<HTMLInputElement>();
  const when = (t: number) => new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const who = (t: TrafficRec) => atlas.trafficItem(t);
  $effect(() => {
    if (id) document.getElementById(`tr-${id}`)?.scrollIntoView({ block: "center" });
  });
  async function file(f: File | undefined) {
    if (input) input.value = "";
    if (!f) return;
    try {
      const list = decodeAll(await f.arrayBuffer()), n = learnTraffic(app.projectId, list, false).length;
      endRun(startRun(app.projectId, { tool: "capture", target: f.name }), "ok", `${list.length} packets checked`);
      app.toast(n ? `${n} new sign${n === 1 ? "" : "s"} in ${f.name}` : `Nothing new in ${f.name}`, "success");
    } catch (e) {
      app.toast(e instanceof Error ? e.message : `That file couldn't be read: ${e}`, "error");
    }
  }
  const finding = (t: TrafficRec) => app.project.findings.find((f) => f.source === `traffic.${t.id}`);
</script>

<div class="titles"><h1>{open.length ? `${open.length} thing${open.length > 1 ? "s" : ""} to look at` : "Nothing unusual"}</h1><span class="muted">From packet capture. These are signs, not proof, so check each one before you act.</span></div>
<div class="card watch"><span class="c-dot" class:on><Icon name="packet" size={19} /></span><div class="grow"><strong>{on ? "Watching now" : "Not watching"}</strong><span class="muted small">{on ? `${watch.count.toLocaleString("en-GB")} packets so far. New signs appear here as they happen.` : last ? `Last capture: ${when(last.started)}, ${last.summary}` : "No capture yet"}</span></div>
  {#if on}<button class="btn" onclick={() => watch.stop()}>Stop</button>{:else if canCapture()}<button class="btn primary" disabled={watch.on} onclick={() => watch.start()}><Icon name="play" size={16} /> Watch</button>{/if}
  <button class="btn" onclick={() => input?.click()}>Open a file</button><input type="file" accept=".pcap,.pcapng,.cap" hidden bind:this={input} onchange={(e) => file(e.currentTarget.files?.[0])} /></div>
{#if !canCapture()}<div class="card note info"><Icon name="info" /><div>This device can't capture traffic itself. Connect an Agent in Settings, or open a capture file.</div></div>{/if}
<SchedCard id="traffic" />
<div class="claims">
  {#each open as t (t.id)}
    {@const n = who(t)}
    <div class="card claim" id="tr-{t.id}"><div class="claim-h"><Avatar kind={n?.kind ?? "device"} size={40} /><div class="grow"><span class="muted small">{n ? title(n) : t.who} · {when(t.at)}</span><strong>{t.title}</strong><span class="muted small">{t.why}</span></div><span class="badge sev-{t.sev}">{t.sev}</span></div>
      <div class="fixit"><strong>Could be harmless</strong><span>{t.maybe}</span></div><div class="fixit"><strong>What to do</strong><span>{t.fix}</span></div>
      {#if show === t.id}<div class="pkl">{#each t.packets as [at, proto, what], i (i)}<div><span>{new Date(at).toLocaleTimeString("en-GB")}</span><b>{proto}</b><span>{what}</span></div>{/each}</div>{/if}
      <div class="row-btns"><button class="btn sm primary" onclick={() => atlas.trafficFinding(t)}><Icon name="plus" size={15} /> Add to Findings</button><button class="btn sm" onclick={() => atlas.traffic(t, "normal", "Marked as normal for this device")}>It's normal</button><button class="btn sm" aria-expanded={show === t.id} onclick={() => (show = show === t.id ? "" : t.id)}>{show === t.id ? "Hide packets" : "See packets"}</button>{#if n}<button class="btn sm plain" onclick={() => atlas.open({ k: "item", id: n.id })}>See device</button>{/if}</div></div>
  {/each}
</div>
{#if rest.length}<h2>Dealt with</h2><div class="card flush">
  {#each rest as t (t.id)}
    {@const n = who(t)}{@const f = finding(t)}
    <div class="list-row"><Avatar kind={n?.kind ?? "device"} size={32} /><span class="txt"><strong>{t.title}</strong><span class="sub">{n ? title(n) : t.who} · {t.state === "normal" ? "Normal for this device, so it won't be reported again" : f ? "In Findings" : "Its finding was deleted"}</span></span>{#if t.state === "finding" && f}<button class="btn sm" onclick={() => atlas.toFinding(f.id)}>Open</button>{:else}<button class="btn sm" onclick={() => atlas.traffic(t, "open", "Back on the list")}>Undo</button>{/if}</div>
  {/each}
</div>{/if}
<h2>What it looks for</h2><div class="card"><div class="chips">{#each LOOKS_FOR as x (x)}<span class="chip still">{x}</span>{/each}</div><p class="muted small">Scans you run with this app are left out.</p></div>
<div class="card note info"><Icon name="info" /><div><strong>It may not see everything</strong><div class="muted small">It only sees traffic that reaches this device or your Agent. To check the whole network, capture on the router or on a switch port that copies all traffic, or open a file from there.</div></div></div>
