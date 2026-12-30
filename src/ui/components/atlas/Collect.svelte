<script lang="ts">
  // Collect: what it may look for, one tap to look, and what it found.
  import { listed } from "../../../core/atlas";
  import * as I from "../../../core/intel";
  import { atlas } from "../../atlas.svelte";
  import { FINDS, inFind } from "../../finds";
  import { COLLECTORS, intel, PLAYBOOKS } from "../../intel.svelte";
  import { session } from "../../kept.svelte";
  import { exportText } from "../../platform";
  import { app } from "../../state.svelte";
  import Icon from "../Icon.svelte";
  import Row from "./Row.svelte";
  import SchedLine from "./SchedLine.svelte";

  const k = session(app.projectId, "collect", () => ({ more: false }));
  const p = $derived(app.project), roe = $derived(p.intelRoe);
  const root = $derived(I.rootDomain(p));
  const run = $derived(intel.run?.project === app.projectId ? intel.run : null);
  const busy = $derived(!!intel.run && !intel.run.done);
  const off = $derived(!roe || busy);
  const until = $derived(roe?.to ? new Date(`${roe.to}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");
  const count = (st: string) => run?.steps.filter((x) => x.state === st).length ?? 0;
  const found = $derived([...new Set((run?.found ?? []).map((id) => atlas.get(`e:${id}`)?.id))].map(atlas.get).filter((n) => !!n));
  const all = $derived(listed(atlas.data));
  const HOW = { passive: "asks others", active: "visits the site", manual: "by hand" } as const;
  const person = () => atlas.data.items.find((n) => n.kind === "org")?.id ?? atlas.data.items.find((n) => n.kind === "person")?.id ?? "";
  const slug = $derived(p.name.replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "") || "intel");
  const at = (t: number) => new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
</script>

<div class="page collect">
  <div class="head"><div class="titles"><h1>Collect</h1><span class="muted">Finds public information about the client. It all lands in Everything and on the Map.</span></div><button class="btn primary" disabled={off} onclick={() => intel.start(PLAYBOOKS.map((x) => x.id))}>{#if busy}<span class="spinner"></span> Collecting{:else}<Icon name="radar" size={17} /> Collect all{/if}</button></div>
  {#if roe}<button class="card rules" onclick={() => { intel.sheetArg = null; intel.sheet = "roe"; }}><span class="ticon"><Icon name="shield" size={19} /></span><span class="txt grow"><strong>Allowed by {roe.authorizedBy}{until ? ` until ${until}` : ""}</strong><span class="muted small">{roe.categories.length} of {I.CATEGORIES.length} kinds of information · {roe.people.length} {roe.people.length === 1 ? "person" : "people"}{root ? ` · ${root}` : ""}</span></span><span class="link">Change</span></button>
  {:else}<div class="card note warn"><Icon name="shield" /><div class="grow"><strong>First, say what you're allowed to look for</strong><div class="muted small">Who agreed to it, until when, and which kinds of information.</div></div><button class="btn sm primary" onclick={() => { intel.sheetArg = null; intel.sheet = "roe"; }}>Set the rules</button></div>{/if}
  {#if roe && !root}<div class="card note info"><Icon name="info" /><div class="grow">Add the client's domain to the project's scope, so Collect knows where to look.</div><button class="btn sm" onclick={() => app.go("engagement")}>Open scope</button></div>{/if}
  {#if run}
    <div class="card flush"><div class="runhead"><div class="grow"><strong>{run.title}</strong><div class="muted small">{run.done ? `${run.from ? `From ${at(run.from)}` : "Done"}. ${count("done")} checked, ${count("skip")} skipped${count("fail") ? `, ${count("fail")} failed` : ""}` : (run.steps.at(-1)?.text ?? "Starting")}</div></div>{#if run.done}<button class="icon-btn" aria-label="Close" onclick={() => (intel.run = null)}><Icon name="close" size={17} /></button>{:else}<button class="btn sm" onclick={() => intel.stop()}>Stop</button>{/if}</div>
      {#if run.done && !run.from}
        {#if found.length}<div class="foundh"><strong>{found.length} new</strong><button class="btn sm" onclick={() => atlas.onMap(found[0].id)}><Icon name="network" size={15} /> Show on map</button></div>{#each found.slice(0, 12) as n (n.id)}<Row {n} slim />{/each}{#if found.length > 12}<div class="foundh muted">And {found.length - 12} more in Everything.</div>{/if}
        {:else}<div class="foundh muted">Nothing new since last time.</div>{/if}
      {/if}
      <div class="steps">{#each run.steps as x (x.id)}<div class="step {x.state}">{#if x.state === "run"}<span class="spinner"></span>{:else}<Icon name={x.state === "done" ? "check" : x.state === "skip" ? "ban" : x.state === "fail" ? "warning" : "clock"} size={17} />{/if}<span class="txt"><strong>{x.text}</strong>{#if x.note}<span class="muted small">{x.note}</span>{/if}</span></div>{/each}</div></div>
  {/if}
  <div class="sec-head"><h2>Look for</h2><button class="link small" onclick={() => atlas.open({ k: "schedules", id: "social" })}>Schedule</button></div>
  <div class="pbs">{#each PLAYBOOKS as b (b.id)}<button class="card pb" disabled={off} onclick={() => intel.start([b.id])}><span class="ticon"><Icon name={b.icon} size={19} /></span><span class="txt"><strong>{b.title}</strong><span class="muted small">{b.text}</span><SchedLine id={b.id} /></span></button>{/each}</div>
  <div class="sec-head"><h2>Add it yourself</h2></div>
  <div class="pbs">
    <button class="card pb" disabled={!roe} onclick={() => atlas.open({ k: "find", of: person() })}><span class="ticon"><Icon name="search" size={19} /></span><span class="txt"><strong>Find accounts by name</strong><span class="muted small">Search a person or username on social networks</span></span></button>
    <button class="card pb" disabled={!roe} onclick={() => { intel.sheetArg = null; intel.sheet = "capture"; }}><span class="ticon"><Icon name="save" size={19} /></span><span class="txt"><strong>Save something you found</strong><span class="muted small">A social account, person, place, vehicle and more</span></span></button>
    <button class="card pb" disabled={!roe} onclick={() => atlas.open({ k: "read" })}><span class="ticon"><Icon name="doc" size={19} /></span><span class="txt"><strong>Read a file</strong><span class="muted small">A document, photo or email: who made it, when and where</span></span></button>
  </div>
  <div class="sec-head"><h2>What it can find</h2><span class="muted small">Tap one to see what's there</span></div>
  <div class="finds">{#each FINDS as f, i (f.label)}{@const n = all.filter((x) => inFind(f, x)).length}{@const no = !!roe && !roe.categories.includes(f.category)}<button class="card find" class:off={no} disabled={!n} onclick={() => { Object.assign(atlas.s, { filter: `f:${i}`, q: "", by: "", sel: null }); app.intelSub = "all"; }}><span class="ticon"><Icon name={f.icon} size={19} /></span><span class="txt"><strong>{f.label}</strong><span class="muted small">{no ? "Off in the rules" : f.how}</span></span><b>{n}</b></button>{/each}</div>
  <button class="sec-btn" aria-expanded={k.more} onclick={() => (k.more = !k.more)}><Icon name={k.more ? "chevronDown" : "chevronRight"} size={16} /> How it looks, and the log</button>
  {#if k.more}
    <div class="card flush">{#each COLLECTORS as c (c.name)}<div class="list-row slim"><span class="txt"><strong>{c.name}</strong><span class="sub">{c.text}</span></span><span class="muted small">{HOW[c.mode]}</span>{#if c.tool === "intel_breach"}<button class="btn sm" onclick={() => { intel.sheetArg = null; intel.sheet = "key"; }}>Key</button>{/if}</div>{/each}</div>
    <p class="muted small">It never signs in to a social network, never copies pages from one and never contacts anyone. Names outside the scope are saved as leads and left alone.</p>
    <div class="sec-head"><h2>Log</h2><button class="link small" onclick={() => exportText((p.intelLog ?? []).map((l) => `${new Date(l.at).toISOString()}\t${l.allowed ? "ran" : "refused"}\t${l.collector}\t${l.target}\t${l.result}`).join("\n"), `${slug}-intel-log.tsv`, "text/tab-separated-values")}>Export</button></div>
    <div class="card flush log">{#each (p.intelLog ?? []).slice(0, 40) as l (l.id)}<div class="list-row slim"><span class="txt"><strong>{l.collector}{l.target ? `: ${l.target}` : ""}</strong><span class="sub">{l.result}</span></span><span class="muted small">{l.allowed ? at(l.at) : "Refused"}</span></div>{:else}<div class="foundh muted">Nothing yet.</div>{/each}</div>
  {/if}
</div>
