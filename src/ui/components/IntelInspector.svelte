<script lang="ts">
  // One entity: its facts with their sources, its links, and what you can do with it.
  import * as I from "../../core/intel";
  import { addDevice } from "../../core/devices";
  import { app } from "../state.svelte";
  import { intel } from "../intel.svelte";
  import Icon from "./Icon.svelte";

  let { id }: { id: string | null } = $props();
  const p = $derived(app.project);
  const e = $derived((p.intelEntities ?? []).find((x) => x.id === id));
  const links = $derived((p.intelLinks ?? []).filter((l) => l.a === id || l.b === id));
  const sug = $derived(I.suggestions(p).filter((s) => s.entity === id));
  const src = (sid: string) => (p.intelSources ?? []).find((s) => s.id === sid);
  const other = (l: I.IntelLink) => (p.intelEntities ?? []).find((x) => x.id === (l.a === id ? l.b : l.a));
  const cls = (n: number) => (n >= 85 ? "hi" : n >= 65 ? "md" : "lo");

  function scan() {
    app.go("scan", { target: e!.label });
  }
  function tls() {
    app.go("tools", { tool: "tls", target: e!.label });
  }
  function asDevice() {
    const r = addDevice(p.devices ?? [], e!.label);
    p.devices = r.devices;
    e!.device = r.device.id;
    app.touch();
    app.toast(r.existed ? "Already in Devices" : `Added ${e!.label} to Devices`, "success");
  }
  function verify() {
    e!.verified = true;
    for (const l of p.intelLinks ?? []) if (l.a === e!.id || l.b === e!.id) l.verified = true;
    I.log(p, "Verified by you", e!.label, "marked verified");
    app.touch();
  }
  async function del() {
    if (!(await app.confirm(`Delete ${e!.label}?`, "Its facts and links go too. Their sources stay in the collection log.", "Delete", undefined, true))) return;
    I.remove(p, e!.id);
    intel.open(null);
    app.touch();
  }
  function newFinding() {
    const s = sug[0] ?? { id: `intel.manual:${e!.id}:${Date.now()}`, title: e!.label, severity: "medium" as const, entity: e!.id, detail: "", fix: "" };
    intel.createFinding(s);
  }
</script>

{#if !e}
  <div class="empty">Pick something in the graph or the list. Its facts, where each one came from and what you can do with it show here.</div>
{:else}
  <div class="head">
    <span class="ticon t-{e.type}"><Icon name={I.TYPE_INFO[e.type].icon} size={22} /></span>
    <div class="titles"><strong class="ttl">{e.label}</strong><span class="muted small">{I.TYPE_INFO[e.type].label}{e.sub ? ` · ${e.sub}` : ""}</span></div>
  </div>
  <div class="chips">
    <span class="conf {cls(e.confidence)}" title="Admiralty grade {e.grade}: source reliability {e.grade[0]}, information credibility {e.grade[1]}">{I.confidenceWord(e.confidence)} · {e.grade} · {e.confidence}%</span>
    <span class="tg" class:ver={e.verified}>{e.verified ? "Verified" : "Inferred"}</span>
    {#if e.scope === "out"}<span class="tg">Outside scope</span>{:else if e.scope === "passive"}<span class="tg">Passive only</span>{:else if e.scope === "pout"}<span class="tg">Name only</span>{/if}
    {#if e.pii}<span class="tg pii">Personal data</span>{/if}
  </div>
  {#if e.scope === "out"}<div class="card note warn small">Outside the project's scope. It's kept as a lead; nothing is collected about it until it's in scope.</div>{/if}
  {#if e.scope === "passive"}<div class="card note info small">Found from {e.via}, which is in scope, but this address isn't. Passive lookups only; scans need it added.</div>{/if}
  {#if e.scope === "pout"}<div class="card note warn small">The rules of engagement don't cover this person. Only the name and role are kept.</div>{/if}
  {#each sug as s (s.id)}
    <div class="card note err small">
      <strong>{s.title}</strong><span>{s.detail}</span>
      <div class="toolbar-row"><button class="btn sm primary" onclick={() => intel.createFinding(s)}>Create finding</button><button class="btn sm plain" onclick={() => intel.dismiss(s.id)}>Not an issue</button></div>
    </div>
  {/each}
  <div class="acts">
    {#if (e.type === "domain" || e.type === "ip") && e.scope === "in"}
      <button class="btn sm" onclick={scan}><Icon name="radar" size={15} /> Scan</button>
      <button class="btn sm" onclick={tls}><Icon name="lock" size={15} /> TLS</button>
      {#if !e.device}<button class="btn sm" onclick={asDevice}><Icon name="plus" size={15} /> Add as device</button>{:else}<button class="btn sm" onclick={() => app.go("device", { device: e.device })}><Icon name="network" size={15} /> Device</button>{/if}
    {/if}
    {#if (e.type === "domain" || e.type === "ip") && e.scope !== "in"}<button class="btn sm" onclick={() => { intel.sheetArg = e.id; intel.sheet = "scope"; }}><Icon name="shield" size={15} /> Ask to add to scope</button>{/if}
    {#if e.scope === "pout"}<button class="btn sm" onclick={() => (intel.sheet = "roe")}><Icon name="shield" size={15} /> People rules</button>{/if}
    <button class="btn sm" onclick={() => { intel.sheetArg = e.id; intel.sheet = "capture"; }}><Icon name="plus" size={15} /> Add evidence</button>
    <button class="btn sm" onclick={newFinding}><Icon name="warning" size={15} /> Create finding</button>
    {#if !e.verified}<button class="btn sm" onclick={verify}><Icon name="check" size={15} /> Mark verified</button>{/if}
    <button class="btn sm plain" aria-label="Delete" onclick={del}><Icon name="trash" size={15} /></button>
  </div>
  <div class="sec-head"><h3>Facts</h3><span class="muted small">{e.facts.length}</span></div>
  <div class="card flush">
    {#each e.facts as f, i (i)}
      {@const s = src(f.source)}
      <div class="fact">
        <div class="top"><span class="k">{f.key}</span><span class="v">{f.value}</span></div>
        {#if s}<div class="prov"><span class="mode {s.mode}">{s.mode}</span><span>{s.collector}</span><span>{new Date(s.at).toLocaleString()}</span><span>{s.grade}</span><button class="link" onclick={() => { intel.sheetArg = s.id; intel.sheet = "source"; }}>Source</button></div>{/if}
      </div>
    {:else}<div class="fact muted small">No facts yet.</div>{/each}
  </div>
  <div class="sec-head"><h3>Links</h3><span class="muted small">{links.length}</span></div>
  <div class="card flush">
    {#each links as l (l.id)}
      {@const o = other(l)}
      {#if o}
        <button class="list-row" onclick={() => intel.open(o.id)}>
          <span class="ticon sm t-{o.type}"><Icon name={I.TYPE_INFO[o.type].icon} size={15} /></span>
          <span class="txt"><strong>{o.label}</strong><span class="sub">{l.label} · {l.verified ? "verified" : "inferred"} · {l.since}{l.until ? ` to ${l.until}` : ""}</span></span>
          <Icon name="chevronRight" size={14} />
        </button>
      {/if}
    {:else}<div class="fact muted small">No links yet.</div>{/each}
  </div>
  <label class="small muted">Notes<textarea class="field" rows="3" bind:value={e.note} oninput={() => app.touch()}></textarea></label>
  <span class="muted small">First seen {e.first}. {p.intelRoe?.inReport ? (e.pii && p.intelRoe.redact ? "In the report with personal data redacted." : "In the report.") : "Not in the report."}</span>
{/if}

<style>
  .head { display: flex; gap: 12px; align-items: center; }
  .card, .head, .chips, .acts, .sec-head, label { flex: none; }
  .titles { display: flex; flex-direction: column; min-width: 0; }
  .ttl { font-size: 17px; overflow-wrap: anywhere; }
  .ticon { width: 42px; height: 42px; border-radius: 12px; display: grid; place-items: center; flex: none; background: color-mix(in srgb, var(--tc) 16%, transparent); color: var(--tc); }
  .ticon.sm { width: 28px; height: 28px; border-radius: 8px; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .conf { font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 99px; }
  .conf.hi { background: color-mix(in srgb, var(--green) 18%, transparent); color: var(--green-text); }
  .conf.md { background: color-mix(in srgb, var(--orange) 18%, transparent); color: var(--orange-text); }
  .conf.lo { background: var(--fill); color: var(--secondary); }
  .tg { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.03em; padding: 2px 7px; border-radius: 99px; background: var(--fill); color: var(--secondary); }
  .tg.ver { background: var(--accent-soft); color: var(--accent); }
  .tg.pii { background: color-mix(in srgb, var(--purple) 15%, transparent); color: var(--purple); }
  .note { display: flex; flex-direction: column; gap: 4px; }
  .note.err { box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--red) 55%, transparent); }
  .acts { display: flex; flex-wrap: wrap; gap: 6px; }
  h3 { font-size: 14px; margin: 0; }
  .fact { padding: 8px 14px; border-bottom: 0.5px solid var(--separator); display: flex; flex-direction: column; gap: 3px; }
  .fact:last-child { border-bottom: 0; }
  .top { display: flex; gap: 8px; }
  .k { width: 96px; flex: none; color: var(--secondary); font-size: 12px; }
  .v { flex: 1; min-width: 0; font-size: 13.5px; overflow-wrap: anywhere; }
  .prov { font-size: 11.5px; color: var(--secondary); display: flex; flex-wrap: wrap; gap: 3px 8px; align-items: center; }
  .mode { font-size: 10px; font-weight: 700; text-transform: uppercase; padding: 1px 6px; border-radius: 99px; background: var(--fill); }
  .mode.passive { color: var(--teal); } .mode.active { color: var(--orange-text); }
  label { display: flex; flex-direction: column; gap: 4px; }
</style>
