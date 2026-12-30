<script lang="ts">
  // Findings: every problem in one place, what to do about it and who does it.
  import { kindName, staffOf, title } from "../../core/atlas";
  import { METRICS, parseVector, rating, score, vectorOf } from "../../core/cvss";
  import { useOf } from "../../core/jobs";
  import { SEVERITIES, type FindingRec, type FindingStatus } from "../../core/project";
  import { atlas, findingsUi, toolLabel } from "../atlas.svelte";
  import { screen } from "../layout.svelte";
  import { app } from "../state.svelte";
  import Icon from "../components/Icon.svelte";
  import Avatar from "../components/atlas/Avatar.svelte";
  import People from "../components/atlas/People.svelte";
  import SchedLine from "../components/atlas/SchedLine.svelte";

  const kept = findingsUi();
  const uid = $props.id();
  const STATUS: [FindingStatus, string][] = [["open", "Open"], ["fixed", "Fixed"], ["accepted", "Risk accepted"], ["false-positive", "Not a problem"]];
  const all = $derived(app.project.findings);
  const two = $derived(screen.panes >= 2 && screen.height !== "very-short");
  const fixes = (f: FindingRec) => atlas.get(f.fixer);
  const list = $derived.by(() => {
    const q = kept.q.trim().toLowerCase();
    return all
      .filter((f) => (kept.filter === "all" || f.status === kept.filter) && (!q || [f.title, f.target, f.detail, ...atlas.about(f).map(title), atlas.name(f.fixer)].join(" ").toLowerCase().includes(q)))
      .sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity) || b.updated - a.updated);
  });
  // What is open stays open while you work on it, even when it no longer fits the filter.
  const f = $derived(all.find((x) => x.id === kept.selected) ?? (two ? list[0] : undefined));
  const cv = $derived(f?.cvss ? parseVector(f.cvss) : null);
  const sum = $derived(SEVERITIES.map((s) => [s, all.filter((x) => x.status === "open" && x.severity === s).length] as const).filter(([, n]) => n));

  const edit = (c: Partial<FindingRec>, field: string) => f && atlas.finding(f.id, c, "Finding changed", true, `finding ${f.id} ${field}`);
  function status(s: FindingStatus) {
    if (!f) return;
    atlas.finding(f.id, { status: s, gone: undefined }, s === "open" ? "Open again" : `Marked as ${STATUS.find(([v]) => v === s)![1].toLowerCase()}`);
    // On a wide window the next one takes its place.
    if (two) kept.selected = null;
  }
  function setMetric(k: string, v: string) {
    if (!f) return;
    const cvss = vectorOf({ ...(cv ?? {}), [k]: v }), s = score(cvss);
    atlas.finding(f.id, { cvss, ...(s !== null ? { severity: rating(s) } : {}) }, "Score changed", true, `finding ${f.id} cvss`);
  }
  function remove() {
    if (!f) return;
    const id = f.id;
    kept.selected = null;
    atlas.change("Finding deleted", (p) => (p.findings = p.findings.filter((x) => x.id !== id)));
  }
  const day = (t: number) => new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const FROM: Record<string, string> = { port: "scan", http: "web", mail: "domain", intel: "collect", traffic: "capture", ssh: "audit", docker: "audit" };
  const from = (x: FindingRec) => {
    const t = x.source.split(".")[0];
    return x.evidence[0]?.tool ?? (x.source === "manual" ? "you" : toolLabel(FROM[t] ?? t));
  };
</script>

{#snippet editor(f: FindingRec)}
  {@const n = atlas.about(f)[0]}
  <div class="fd">
    <div class="who-h"><select class="sort" value={f.severity} aria-label="Severity" onchange={(e) => edit({ severity: e.currentTarget.value as FindingRec["severity"] }, "severity")}>{#each SEVERITIES as s (s)}<option value={s}>{s[0].toUpperCase() + s.slice(1)}</option>{/each}</select>{#if f.cvss}<span class="badge sev-{f.severity}">{score(f.cvss)?.toFixed(1)}</span>{/if}<span class="grow"></span><button class="btn sm danger" onclick={remove}><Icon name="trash" size={15} /> Delete</button></div>
    <label class="lbl" for="{uid}-t">Title</label><input class="field" id="{uid}-t" value={f.title} oninput={(e) => edit({ title: e.currentTarget.value }, "title")} />
    {#if n}<button class="card list-row slim" onclick={() => atlas.open({ k: "item", id: n.id })}><Avatar kind={n.kind} size={32} /><span class="txt"><strong>{title(n)}</strong><span class="sub">{kindName(n)}{n.room ? ` · ${n.room}` : ""}</span></span><Icon name="chevronRight" size={16} /></button>
    {:else}<label class="lbl" for="{uid}-g">What it's about</label><input class="field" id="{uid}-g" value={f.target} placeholder="An address or a name" oninput={(e) => edit({ target: e.currentTarget.value }, "target")} />{/if}
    {#if f.gone}<div class="card note info"><Icon name="check" /><div class="grow"><strong>May be fixed</strong><div class="muted small">The last check didn't find it anymore.</div></div><button class="btn sm primary" onclick={() => status("fixed")}>Mark as fixed</button></div>{/if}
    <label class="lbl" for="{uid}-d">What's wrong</label><textarea class="field" id="{uid}-d" rows="4" value={f.detail} oninput={(e) => edit({ detail: e.currentTarget.value }, "detail")}></textarea>
    <label class="lbl" for="{uid}-x">How to fix it</label><textarea class="field" id="{uid}-x" rows="3" value={f.fix} oninput={(e) => edit({ fix: e.currentTarget.value }, "fix")}></textarea>
    <div class="fgrid"><label><span class="lbl">Status</span><select class="field" value={f.status} onchange={(e) => status(e.currentTarget.value as FindingStatus)}>{#each STATUS as [v, l] (v)}<option value={v}>{l}</option>{/each}</select></label><label><span class="lbl">Who fixes it</span><People value={fixes(f)?.id ?? ""} none={staffOf(atlas.data).length ? "Nobody yet" : "No people yet"} onpick={(id) => atlas.finding(f.id, { fixer: id || undefined }, id ? `${atlas.name(id)} fixes it` : "Nobody fixes it now")} /></label></div>
    {#if f.evidence.length}<h3>Proof</h3>{#each f.evidence as e, i (i)}<details><summary>{e.tool} · {day(e.time)}</summary><pre class="out">{e.text}</pre><span class="muted small mono">SHA-256 {e.sha256.slice(0, 16)}…</span></details>{/each}{/if}
    <details><summary>For reports: CVSS score and CWE{#if f.cvss}&nbsp;· {score(f.cvss)?.toFixed(1)}{/if}</summary>
      <label class="lbl" for="{uid}-c">CWE</label><input class="field" id="{uid}-c" placeholder="CWE-319" value={f.cwe ?? ""} oninput={(e) => edit({ cwe: e.currentTarget.value || undefined }, "cwe")} />
      <div class="cvss">{#each METRICS as m (m.key)}<div><span class="lbl">{m.name}</span><div class="segmented">{#each m.values as [code, name] (code)}<button type="button" class:on={cv?.[m.key] === code} onclick={() => setMetric(m.key, code)}>{name}</button>{/each}</div></div>{/each}</div>
      {#if f.cvss}<span class="muted small mono">{f.cvss}</span>{/if}
    </details>
    <div class="row-btns">{#if f.status === "open"}<button class="btn primary" onclick={() => status("fixed")}><Icon name="check" size={16} /> Mark as fixed</button>{:else}<button class="btn" onclick={() => status("open")}>Reopen</button>{/if}{#if n}<button class="btn" onclick={() => atlas.onMap(n.id)}><Icon name="network" size={16} /> Show on map</button>{/if}</div>
    <span class="muted small">From {from(f)}, changed {day(f.updated)}</span>
  </div>
{/snippet}

<div class="atlas titled"><div class="page" class:wide={two}>
  {#if f && !two}
    <button class="btn plain backbtn" onclick={() => (kept.selected = null)}><Icon name="chevronLeft" size={16} /> Findings</button>
    {@render editor(f)}
  {:else}
    <div class="head"><div class="titles"><h1>Findings</h1><span class="muted">{sum.length ? `Open: ${sum.map(([s, c]) => `${c} ${s}`).join(", ")}` : "Nothing open"}</span>{#if useOf(app.project, "recheck") !== "off"}<SchedLine id="recheck" before="Checked again:" />{/if}</div>
      <button class="btn" aria-label="Check findings again on a schedule" onclick={() => atlas.open({ k: "schedules", id: "recheck" })}><Icon name="clock" size={16} />{screen.phone ? "" : " Schedule"}</button><button class="btn primary" onclick={() => atlas.newFinding()}><Icon name="plus" size={16} /> New finding</button></div>
    {#if all.length}
      <div class="chips scroll-x">{#each [...STATUS, ["all", "All"]] as [v, l] (v)}<button class="chip" class:on={kept.filter === v} onclick={() => { kept.filter = v as typeof kept.filter; kept.selected = null; }}>{l} <span class="muted">{v === "all" ? all.length : all.filter((x) => x.status === v).length}</span></button>{/each}</div>
      <label class="searchbox"><Icon name="search" size={17} /><input bind:value={kept.q} placeholder="Search findings" aria-label="Search findings" /></label>
    {/if}
    {#if list.length}
      <div class:fsplit={two}><div class="card flush">{#each list as x (x.id)}{@const n = atlas.about(x)[0]}{@const w = fixes(x)}<button class="list-row" class:sel={two && f === x} onclick={() => (kept.selected = x.id)}><span class="sevbar {x.severity}"></span><span class="txt"><strong>{x.title}</strong><span class="sub">{n ? title(n) : x.target || "No item"}{w ? ` · ${title(w)} fixes it` : ""}{x.gone && x.status === "open" ? " · may be fixed" : ""}</span></span><span class="badge sev-{x.severity}">{x.severity}</span>{#if !two}<Icon name="chevronRight" size={16} />{/if}</button>{/each}</div>
        {#if two && f}<div class="card">{#key f.id}{@render editor(f)}{/key}</div>{/if}</div>
    {:else}
      <div class="empty"><img class="art" src="./art/shield.svg" alt="" width="120" height="120" /><strong>{kept.q ? "Nothing matches" : all.length ? `Nothing ${kept.filter === "open" ? "open" : "here"}` : "No findings yet"}</strong><span>{kept.q ? "Try another status or fewer words." : "Add problems from any tool, or from Analysis in Intel, and they show up here."}</span>
        {#if !kept.q && atlas.possible.length}<button class="btn" onclick={() => { app.intelSub = "analysis"; app.go("intel"); }}>See {atlas.possible.length} that could be one</button>{/if}</div>
    {/if}
  {/if}
</div></div>

<style>
  .fd textarea { height: auto; min-height: 84px; }
  .art { display: block; margin: 0 auto 6px; }
  .cvss { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); gap: 10px; margin: 10px 0; }
  .cvss > div { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
</style>
