<script lang="ts">
  import { app } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { uid, SEVERITIES, type FindingRec, type FindingStatus } from "../../core/project";
  import { METRICS, parseVector, rating, score, vectorOf } from "../../core/cvss";
  import Icon from "../components/Icon.svelte";

  const kept = session(app.projectId, "findings", () => ({
    filter: "open" as "open" | "all" | FindingStatus,
    q: "",
    selected: null as string | null,
  }));
  const order = ["critical", "high", "medium", "low", "info"];
  const list = $derived(
    app.project.findings
      .filter((f) => (kept.filter === "all" ? true : f.status === kept.filter))
      .filter((f) => !kept.q || `${f.title} ${f.target} ${f.detail}`.toLowerCase().includes(kept.q.toLowerCase()))
      .sort((a, b) => order.indexOf(a.severity) - order.indexOf(b.severity) || b.updated - a.updated),
  );
  const f = $derived(app.project.findings.find((x) => x.id === kept.selected) ?? null);
  const cv = $derived(f?.cvss ? parseVector(f.cvss) : null);

  function add() {
    const now = Date.now();
    const n: FindingRec = { id: uid(), title: "New finding", severity: "medium", status: "open", target: "", detail: "", fix: "", source: "manual", evidence: [], created: now, updated: now };
    app.project.findings = [n, ...app.project.findings];
    kept.selected = n.id;
    app.touch();
  }
  function changed() {
    if (f) f.updated = Date.now();
    app.touch();
  }
  function setMetric(k: string, v: string) {
    if (!f) return;
    const m = { ...(cv ?? {}), [k]: v };
    f.cvss = vectorOf(m);
    const s = score(f.cvss);
    if (s !== null) f.severity = rating(s);
    changed();
  }
  async function remove() {
    if (!f || !(await app.confirm(`Delete "${f.title}"?`, "This can't be undone, except by restoring a backup.", "Delete"))) return;
    app.project.findings = app.project.findings.filter((x) => x.id !== f!.id);
    kept.selected = null;
    app.touch();
  }
</script>

<div class="page">
  <div class="toolbar-row"><h1>Findings</h1><span class="grow"></span><button class="btn primary" onclick={add}><Icon name="plus" size={15} /> New finding</button></div>
  <div class="toolbar-row">
    <div class="segmented">
      {#each [["open", "Open"], ["fixed", "Fixed"], ["accepted", "Accepted"], ["false-positive", "False positive"], ["all", "All"]] as [v, l]}<button class:on={kept.filter === v} onclick={() => (kept.filter = v as typeof kept.filter)}>{l}</button>{/each}
    </div>
    <input class="field grow" placeholder="Search findings" bind:value={kept.q} aria-label="Search findings" />
  </div>
  <div class="split">
    <div class="items">
      {#each list as x (x.id)}
        <button class="item" class:sel={x.id === kept.selected} onclick={() => (kept.selected = x.id)}>
          <span class="badge sev-{x.severity}">{x.severity}</span>
          <span class="t"><strong>{x.title}</strong><span class="muted">{x.target}</span></span>
        </button>
      {:else}
        <div class="empty"><img class="art" src="./art/shield.svg" alt="" width="120" height="120" />No findings here. Run a port scan, a tool or a server audit and choose "Add to findings", or add one by hand.</div>
      {/each}
    </div>
    {#if f}
      <div class="card editor">
        <div class="group">
          <div class="row"><label class="label" for="f-title">Title</label><input id="f-title" class="field" bind:value={f.title} oninput={changed} /></div>
          <div class="row"><label class="label" for="f-target">Target</label><input id="f-target" class="field" bind:value={f.target} oninput={changed} /></div>
          <div class="row"><label class="label" for="f-sev">Severity</label>
            <select id="f-sev" class="field" bind:value={f.severity} onchange={changed}>{#each SEVERITIES as s}<option value={s}>{s}</option>{/each}</select>
          </div>
          <div class="row"><label class="label" for="f-status">Status</label>
            <select id="f-status" class="field" bind:value={f.status} onchange={changed}><option value="open">Open</option><option value="fixed">Fixed</option><option value="accepted">Risk accepted</option><option value="false-positive">False positive</option></select>
          </div>
          <div class="row"><label class="label" for="f-cwe">CWE</label><input id="f-cwe" class="field" placeholder="CWE-319" bind:value={f.cwe} oninput={changed} /></div>
        </div>
        <label class="muted" for="f-detail">Description</label>
        <textarea id="f-detail" class="field" rows="4" bind:value={f.detail} oninput={changed}></textarea>
        <label class="muted" for="f-fix">Recommendation</label>
        <textarea id="f-fix" class="field" rows="3" bind:value={f.fix} oninput={changed}></textarea>
        <details>
          <summary>CVSS 3.1 {#if f.cvss}<strong>{score(f.cvss)?.toFixed(1)}</strong> <span class="mono muted" style="font-size:11px">{f.cvss}</span>{/if}</summary>
          <div class="cvss">
            {#each METRICS as m}
              <div><span class="muted">{m.name}</span>
                <div class="segmented">{#each m.values as [code, name]}<button type="button" class:on={cv?.[m.key] === code} onclick={() => setMetric(m.key, code)}>{name}</button>{/each}</div>
              </div>
            {/each}
          </div>
        </details>
        {#if f.evidence.length}
          <h2>Evidence</h2>
          {#each f.evidence as e}
            <details><summary>{e.tool} · {new Date(e.time).toLocaleString()} · <span class="mono" style="font-size:11px">SHA-256 {e.sha256.slice(0, 16)}…</span></summary><pre class="out">{e.text}</pre></details>
          {/each}
        {/if}
        <div class="toolbar-row" style="justify-content:space-between"><span class="muted" style="font-size:12px">From {f.source} · updated {new Date(f.updated).toLocaleString()}</span><button class="btn danger" onclick={remove}>Delete</button></div>
      </div>
    {/if}
  </div>
</div>

<style>
  .art { display: block; margin: 0 auto 6px; }
  .split { display: grid; grid-template-columns: minmax(260px, 1fr) minmax(0, 1.4fr); gap: 16px; align-items: start; }
  /* List and finding side by side wherever two panes fit. */
  :global([data-panes="1"]) .split { grid-template-columns: 1fr; }
  .items { display: flex; flex-direction: column; gap: 4px; }
  .item { display: flex; gap: 10px; align-items: center; text-align: left; padding: 10px; border: 0; border-radius: var(--r-md); background: var(--elevated); box-shadow: var(--shadow-sm); cursor: pointer; color: var(--label); }
  .item.sel { outline: 2px solid var(--accent); }
  .t { display: flex; flex-direction: column; min-width: 0; }
  .t span { font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .editor { display: flex; flex-direction: column; gap: 8px; }
  .cvss { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 8px; }
  .cvss > div { display: flex; flex-direction: column; gap: 4px; font-size: 12px; }
</style>
