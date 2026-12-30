<script lang="ts">
  import { app } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { dayOf, openHistory } from "../history.svelte";
  import { listRuns } from "../runs.svelte";
  import RunRow from "../components/RunRow.svelte";
  import { rules, uid } from "../../core/project";
  import { counts, csv, html, markdown } from "../../core/report";
  import { exportText, openProjectFile, saveProjectFile } from "../platform";
  import { openFile } from "../files.svelte";
  import { reportMap } from "../mapexport";
  import SchedCard from "../components/atlas/SchedCard.svelte";
  import Icon from "../components/Icon.svelte";

  const p = $derived(app.project);
  const runs = $derived(listRuns(app.projectId));
  const kept = session(app.projectId, "engagement", () => ({
    include: "",
    exclude: "",
    from: "",
  }));
  $effect(() => {
    // What you typed stays until the scope itself changes (a scan can add to it).
    const now = JSON.stringify(p.scope ?? {});
    if (now !== kept.from) {
      kept.from = now;
      kept.include = (p.scope?.include ?? []).join("\n");
      kept.exclude = (p.scope?.exclude ?? []).join("\n");
    }
  });
  function saveScope() {
    p.scope = { include: rules(kept.include), exclude: rules(kept.exclude) };
    app.touch();
  }
  async function authorize() {
    const by = await app.ask("Who authorized this testing?", "A person, ticket or contract reference. It's recorded in the report.");
    if (!by) return;
    p.authorization = { by, note: "", at: Date.now() };
    app.touch();
  }
  function addNote() {
    p.notes = [{ id: uid(), title: "Note", text: "", time: Date.now() }, ...p.notes];
    app.touch();
  }
  /** The project without its undo steps: they can hold what you deleted. */
  const shared = () => ({ ...app.snapshot(), mapUndo: undefined });
  async function saveHtml() {
    const x = app.snapshot();
    await exportText(html(x, await reportMap(x)), `${slug}.html`, "text/html");
  }
  // Reports a schedule made (jobs.svelte.ts).
  const reports = $derived((p.files ?? []).filter((f) => f.item === "report").sort((a, b) => b.at - a.at));
  const slug = $derived(p.name.replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "") || "report");
  const c = $derived(counts(p.findings));
</script>

<div class="page">
  <div class="toolbar-row">
    <h1 class="grow">Scope and report</h1>
    <button class="btn" onclick={async () => { const f = await openProjectFile(); if (f) app.importText(f.text); }}><Icon name="folder" size={15} /> Open file</button>
    <button class="btn" onclick={() => saveProjectFile(JSON.stringify(shared(), null, 1), slug, null, true)}><Icon name="save" size={15} /> Save as file</button>
    <button class="btn plain" title="Delete this engagement" onclick={() => app.deleteEngagement(app.projectId)}><Icon name="trash" size={15} /></button>
  </div>
  <div class="card group">
    <div class="row"><label class="label" for="e-name">Name</label><input id="e-name" class="field" bind:value={p.name} oninput={() => app.touch()} /></div>
    <div class="row"><label class="label" for="e-client">Client or site</label><input id="e-client" class="field" bind:value={p.client} oninput={() => app.touch()} placeholder="Optional" /></div>
    <div class="row"><label class="label" for="e-desc">Description</label><textarea id="e-desc" class="field" rows="2" bind:value={p.description} oninput={() => app.touch()}></textarea></div>
  </div>

  <h2>Scope</h2>
  <p class="muted">Networks and names you're authorized to test, one per line: <span class="mono">192.168.1.0/24</span>, <span class="mono">10.0.0.5</span>, <span class="mono">*.example.com</span>. Active checks outside the scope ask before they run.</p>
  <div class="toolbar-row" style="align-items:stretch">
    <label class="grow">In scope<textarea class="field mono" rows="5" bind:value={kept.include} onblur={saveScope}></textarea></label>
    <label class="grow">Excluded<textarea class="field mono" rows="5" bind:value={kept.exclude} onblur={saveScope}></textarea></label>
  </div>
  <div class="card toolbar-row">
    {#if p.authorization}
      <Icon name="check" /> <span>Authorized by <strong>{p.authorization.by}</strong> on {new Date(p.authorization.at).toLocaleDateString()}</span>
      <span class="grow"></span><button class="btn plain" onclick={() => { p.authorization = null; app.touch(); }}>Clear</button>
    {:else}
      <Icon name="warning" /> <span>No authorization recorded.</span><span class="grow"></span><button class="btn" onclick={authorize}>Record authorization</button>
    {/if}
  </div>

  <h2>Report</h2>
  <div class="card toolbar-row">
    <span>{c.critical} critical · {c.high} high · {c.medium} medium · {c.low} low · {c.info} info</span>
    <span class="grow"></span>
    <button class="btn" onclick={() => exportText(markdown(app.snapshot()), `${slug}.md`, "text/markdown")}>Markdown</button>
    <button class="btn" onclick={() => saveHtml()}>HTML (print to PDF)</button>
    <button class="btn" onclick={() => exportText(csv(app.snapshot()), `${slug}-findings.csv`, "text/csv")}>CSV</button>
    <button class="btn" onclick={() => exportText(JSON.stringify(shared(), null, 2), `${slug}.fnt`, "application/json")}>Project file</button>
  </div>
  <label class="card toolbar-row"><span class="grow"><strong>Put the network map in the HTML report</strong><br /><span class="muted small">Export in Intel can also leave out addresses and names.</span></span><input class="switch" type="checkbox" checked={!!p.mapReport} onchange={(e) => app.edit(app.projectId, (x) => (x.mapReport = e.currentTarget.checked ? "full" : ""))} /></label>
  {#if reports.length}<div class="card flush">{#each reports as r (r.id)}<div class="list-row"><span class="txt"><strong>{r.name}</strong><span class="sub">Made by itself on {new Date(r.at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</span></span><button class="btn sm" onclick={() => openFile(r)}>Save</button><button class="btn sm plain" aria-label="Delete {r.name}" onclick={() => app.edit(app.projectId, (x) => (x.files = (x.files ?? []).filter((f) => f.id !== r.id)))}><Icon name="trash" size={15} /></button></div>{/each}</div>{/if}
  <SchedCard id="report" />

  <div class="toolbar-row"><h2>Notes</h2><span class="grow"></span><button class="btn" onclick={addNote}><Icon name="plus" size={15} /> Add note</button></div>
  {#each p.notes as n (n.id)}
    <div class="card" style="display:flex;flex-direction:column;gap:6px">
      <div class="toolbar-row"><input class="field grow" bind:value={n.title} oninput={() => app.touch()} aria-label="Note title" /><button class="btn plain" aria-label="Delete note" onclick={() => { p.notes = p.notes.filter((x) => x.id !== n.id); app.touch(); }}><Icon name="trash" size={15} /></button></div>
      <textarea class="field" rows="4" bind:value={n.text} oninput={() => app.touch()} aria-label="Note text"></textarea>
    </div>
  {/each}

  <div class="sec-head"><h2>Recent activity</h2>{#if runs.length}<button class="btn sm plain" onclick={() => openHistory("all")}>See all</button>{/if}</div>
  {#if runs.length}
    <div class="card" style="padding:0;overflow:hidden">{#each runs.slice(0, 10) as run (run.id)}<RunRow {run} day={dayOf(run.started)} />{/each}</div>
  {:else}<div class="muted">Nothing run yet.</div>{/if}
</div>
