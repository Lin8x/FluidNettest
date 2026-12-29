<script lang="ts">
  // Intel: the OSINT and intelligence workspace of a project (see mockups/intel). Graph, Entities,
  // Collect, Timeline and Analysis, all gated by the project's scope and its rules of engagement.
  import { onMount, untrack } from "svelte";
  import * as I from "../../core/intel";
  import { sha256 } from "../../core/project";
  import { exportText } from "../platform";
  import { app } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { breachKey, COLLECTORS, intel, PLAYBOOKS } from "../intel.svelte";
  import { screen } from "../layout.svelte";
  import Icon from "../components/Icon.svelte";
  import IntelGraph from "../components/IntelGraph.svelte";
  import IntelInspector from "../components/IntelInspector.svelte";

  // Projects from before Intel (and a new quick test) get its empty lists here, outside any
  // $derived: writing state while deriving is an error in Svelte 5 and broke the screen.
  I.ensureIntel(app.project);
  $effect.pre(() => void I.ensureIntel(app.project));
  const p = $derived(app.project);
  const roe = $derived(p.intelRoe);
  const ents = $derived(p.intelEntities ?? []);
  const sugg = $derived(I.suggestions(p));
  const dups = $derived(I.duplicates(p).slice(0, 6));
  const contra = $derived(I.contradictions(p));
  const cov = $derived(I.coverage(p));
  const byId = (id: string) => ents.find((e) => e.id === id);

  // The inspector sits beside the graph and the table shows every column wherever two panes fit
  // and there's height for it; otherwise the inspector opens as a sheet. Nothing is lost.
  const wide = $derived(screen.panes >= 2 && screen.height !== "very-short");
  onMount(() => {
    if (I.purgeExpired(p)) {
      app.touch();
      app.toast("Intel data past its retention period was deleted", "info");
    }
  });

  // Graph controls
  const months = $derived.by(() => {
    const first = ents.reduce((m, e) => (e.first < m ? e.first : m), I.month());
    const out: string[] = [];
    let [y, mo] = first.split("-").map(Number);
    const end = I.month();
    while (`${y}-${String(mo).padStart(2, "0")}` <= end && out.length < 600) {
      out.push(`${y}-${String(mo).padStart(2, "0")}`);
      if (++mo > 12) [y, mo] = [y + 1, 1];
    }
    return out;
  });
  const kept = session(app.projectId, "intel", () => ({
    asOfIdx: -1,
    typeFilter: "",
    showInferred: true,
    query: "",
    r: I.defaultRoe(app.project) as I.IntelRoe,
    peopleText: "",
    consentText: "",
    cap: { about: "", newType: "note" as I.EntityType, newLabel: "", url: "", text: "", key: "Note", grade: "B2", verified: true },
    approvedBy: "",
    checked: null as null | boolean,
    aiUrl: localStorage.getItem("fluidnettest.intel.ai") ?? "http://127.0.0.1:11434",
    aiModel: localStorage.getItem("fluidnettest.intel.model") ?? "llama3.2",
    aiOut: "",
    aiBusy: false,
    /** The sheet whose fields are filled in. */
    sheetFor: "",
    capFile: null as File | null,
    key: "",
  }), { secret: ["key"] });
  const asOfMonth = $derived(months[kept.asOfIdx < 0 || kept.asOfIdx >= months.length ? months.length - 1 : kept.asOfIdx]);
  const types = $derived([...new Set(ents.map((e) => e.type))]);

  const SUBS = [["graph", "Graph", "graph"], ["entities", "Entities", "list"], ["collect", "Collect", "play"], ["timeline", "Timeline", "clock"], ["analysis", "Analysis", "bulb"]] as const;

  function onkey(ev: KeyboardEvent) {
    if (/INPUT|TEXTAREA|SELECT/.test((ev.target as HTMLElement)?.tagName) || app.view !== "intel" || intel.sheet) {
      if (ev.key === "Escape" && intel.sheet) intel.sheet = null;
      return;
    }
    if (/^[1-5]$/.test(ev.key) && !ev.metaKey && !ev.ctrlKey) intel.sub = SUBS[Number(ev.key) - 1][0];
    if (ev.key === "/") {
      ev.preventDefault();
      document.getElementById("intel-q")?.focus();
    }
    if (ev.key === "Escape") intel.open(null);
  }

  // Rules of engagement sheet
  // A sheet fills itself in when it opens, not when you come back to it from another tab.
  const opened = (sheet: string) => {
    const id = intel.sheet === sheet ? `${sheet} ${intel.sheetArg ?? ""}` : "";
    if (kept.sheetFor === id || (!id && !kept.sheetFor.startsWith(sheet))) return false;
    kept.sheetFor = id;
    return !!id;
  };
  $effect(() => {
    if (opened("roe"))
      untrack(() => {
        kept.r = JSON.parse(JSON.stringify($state.snapshot(p.intelRoe) ?? I.defaultRoe(p)));
        kept.peopleText = kept.r.people.join("\n");
        kept.consentText = kept.r.consent.join("\n");
      });
  });
  function saveRoe() {
    if (!kept.r.authorizedBy.trim()) return app.toast("Say who authorized open-source collection.", "error");
    kept.r.people = kept.peopleText.split("\n").map((s) => s.trim()).filter(Boolean);
    kept.r.consent = kept.consentText.split("\n").map((s) => s.trim()).filter(Boolean);
    kept.r.at = Date.now();
    p.intelRoe = kept.r;
    I.rescope(p);
    I.log(p, "Rules of engagement", kept.r.authorizedBy, "saved");
    intel.sheet = null;
    app.touch();
    app.toast("Rules of engagement saved", "success");
  }
  const toggleCat = (c: I.Category) => (kept.r.categories = kept.r.categories.includes(c) ? kept.r.categories.filter((x) => x !== c) : [...kept.r.categories, c]);

  // Add evidence sheet
  $effect(() => {
    if (opened("capture"))
      untrack(() => {
      kept.cap = { about: intel.sheetArg ?? "", newType: "note", newLabel: "", url: "", text: "", key: "Note", grade: "B2", verified: true };
      kept.capFile = null;
      });
  });
  async function saveCap() {
    let fileText = "";
    if (kept.capFile) {
      if (/\.(pdf|docx|xlsx|pptx)$/i.test(kept.capFile.name) && !kept.cap.text) {
        await intel.fileMeta(kept.capFile);
        intel.sheet = null;
        return;
      }
      fileText = kept.capFile.type.startsWith("text/") ? (await kept.capFile.text()).slice(0, 15000) : `${kept.capFile.size} bytes, ${kept.capFile.type || "unknown type"}`;
    }
    if (await intel.capture({ ...kept.cap, fileName: kept.capFile?.name, fileText })) intel.sheet = null;
  }

  // Ask to add to scope sheet
  const scopeEnt = $derived(intel.sheet === "scope" ? byId(intel.sheetArg ?? "") : undefined);
  const scopeMsg = $derived(scopeEnt ? `Hello,\n\nWhile mapping ${p.client || p.name}'s public footprint we found ${scopeEnt.label}${scopeEnt.via ? ` (${scopeEnt.via} points to it)` : ""}. It isn't in the current scope${roe?.basis ? ` (${roe.basis})` : ""}.\n\nMay we add it to the test? We'd run the same checks as for your other systems.\n` : "");

  // Source sheet
  const source = $derived(intel.sheet === "source" ? (p.intelSources ?? []).find((s) => s.id === intel.sheetArg) : undefined);
  $effect(() => {
    if (source) kept.checked = null;
  });
  async function verifyHash() {
    kept.checked = (await sha256(source!.copy)) === source!.sha256;
  }

  // Assistant: a local model on this computer or the Agent (Ollama-compatible API).
  async function ask(q: string) {
    const local = /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?\/?$/.test(kept.aiUrl.trim());
    if (!local && !(await app.confirm("Send this project's facts to another computer?", `The assistant at ${kept.aiUrl} isn't on this computer. Only use a model you run yourself, such as on your Agent.`, "Send", undefined, true))) return;
    localStorage.setItem("fluidnettest.intel.ai", kept.aiUrl);
    localStorage.setItem("fluidnettest.intel.model", kept.aiModel);
    const about = p; // you may have opened another project when the answer comes
    const red = p.intelRoe?.redact ?? true;
    const facts = ents.slice(0, 120).map((e) => `- [${e.id}] ${I.TYPE_INFO[e.type].label} ${I.shown(e, red)} (${e.grade}, ${e.verified ? "verified" : "inferred"}${e.scope === "out" ? ", outside scope" : ""}): ${e.facts.slice(0, 6).map((f) => `${f.key}: ${f.value}`).join("; ")}`).join("\n");
    const prompt = `You help a penetration tester analyse open-source intelligence for an authorized engagement. Use only the facts below; cite the [id] of each fact you rely on; say what is uncertain; never suggest collecting on anything outside scope.\n\nFacts:\n${facts}\n\nTask: ${q}`;
    kept.aiBusy = true;
    kept.aiOut = "";
    try {
      const res = await fetch(`${kept.aiUrl.replace(/\/$/, "")}/api/generate`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ model: kept.aiModel, prompt, stream: false }) });
      const j = await res.json();
      kept.aiOut = String(j.response ?? j.error ?? "No answer");
      I.log(about, "Assistant", kept.aiModel, q);
    } catch (e) {
      kept.aiOut = `Couldn't reach the model at ${kept.aiUrl}: ${e instanceof Error ? e.message : e}. Start Ollama or LM Studio, or point this at your Agent.`;
    } finally {
      kept.aiBusy = false;
    }
  }
  const aiParts = $derived(kept.aiOut.split(/(\[[a-z0-9]{16}\])/g));

  const cls = (n: number) => (n >= 85 ? "hi" : n >= 65 ? "md" : "lo");
  const slug = $derived(p.name.replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "") || "intel");
</script>

<svelte:window onkeydown={onkey} />

<div class="intel" class:narrow={!wide}>
  <nav class="subnav" aria-label="Intel">
    {#each SUBS as [id, label, icon] (id)}
      <button class:on={intel.sub === id} onclick={() => (intel.sub = id)}><Icon name={icon} size={16} /> {label}</button>
    {/each}
    <span class="grow"></span>
    <button class="gate" class:off={!roe} onclick={() => (intel.sheet = "roe")}><Icon name="shield" size={14} /> {roe ? (wide ? "Rules of engagement set · scope enforced" : "Rules set") : "Rules of engagement needed"}</button>
  </nav>

  {#if !roe && intel.sub !== "collect"}
    <div class="page"><div class="empty gatebox">
      <Icon name="shield" size={32} />
      <strong>Intel needs rules of engagement</strong>
      <span>Say who authorized open-source collection, which kinds of information are allowed, which people are covered and how long to keep it. Collection runs only inside those rules and the project's scope.</span>
      <button class="btn primary" onclick={() => (intel.sheet = "roe")}>Set rules of engagement</button>
    </div></div>
  {:else if intel.sub === "graph"}
    <div class="ws">
      <div class="canvas">
        <div class="gtools">
          <input id="intel-q" class="field" placeholder="Find in graph  /" bind:value={kept.query} aria-label="Find in graph" />
          <select class="field" bind:value={kept.typeFilter} aria-label="Show one type"><option value="">All types</option>{#each types as t (t)}<option value={t}>{I.TYPE_INFO[t].label}</option>{/each}</select>
          <label class="inline small"><input type="checkbox" bind:checked={kept.showInferred} /> Inferred</label>
        </div>
        {#if ents.length}
          <IntelGraph {asOfMonth} typeFilter={kept.typeFilter} showInferred={kept.showInferred} query={kept.query} />
          <div class="timebar"><Icon name="clock" size={16} /><span class="muted small">As of</span><input type="range" min="0" max={months.length - 1} value={kept.asOfIdx < 0 ? months.length - 1 : kept.asOfIdx} oninput={(e) => (kept.asOfIdx = Number(e.currentTarget.value))} aria-label="Show the graph as it was on a date" /><strong>{asOfMonth}</strong>{#if kept.asOfIdx >= 0 && kept.asOfIdx < months.length - 1}<button class="btn sm plain" onclick={() => (kept.asOfIdx = -1)}>Now</button>{/if}</div>
        {:else}
          <div class="empty">Nothing collected yet. Run a playbook in <button class="link" onclick={() => (intel.sub = "collect")}>Collect</button>, or add what you found with <button class="link" onclick={() => { intel.sheetArg = null; intel.sheet = "capture"; }}>Add evidence</button>.</div>
        {/if}
      </div>
      {#if wide}<aside class="inspector"><IntelInspector id={intel.sel} /></aside>{/if}
    </div>
  {:else if intel.sub === "entities"}
    <div class="ws">
      <div class="page grow">
        <div class="toolbar-row"><h1 class="grow">Entities</h1>
          <button class="btn" onclick={() => { intel.sheetArg = null; intel.sheet = "capture"; }}><Icon name="plus" size={15} /> Add</button>
          <button class="btn" onclick={() => exportText(JSON.stringify(I.stix(app.snapshot()), null, 1), `${slug}-stix.json`, "application/json")}><Icon name="download" size={15} /> STIX</button>
        </div>
        <input id="intel-q" class="field" placeholder="Search names, emails, domains, plates…" bind:value={kept.query} aria-label="Search entities" />
        {#if dups.length}
          <div class="card dupes">
            <h3><Icon name="merge" size={16} /> Might be the same ({dups.length})</h3>
            {#each dups as d (d.a + d.b)}
              {@const a = byId(d.a)!}
              {@const b = byId(d.b)!}
              <div class="dup"><span><strong>{a.label}</strong> <span class="muted small">{a.sub ?? I.TYPE_INFO[a.type].label}</span></span><Icon name="link" size={14} /><span><strong>{b.label}</strong> <span class="muted small">{b.sub ?? I.TYPE_INFO[b.type].label}</span></span></div>
              <div class="why small muted"><strong>{d.score}%</strong> · {d.why.join(" · ")}</div>
              <div class="toolbar-row">
                {#if a.type === b.type}<button class="btn sm primary" onclick={() => { I.merge(p, d.a, d.b); app.touch(); app.toast("Merged; both sources kept", "success"); }}>Merge into {a.label}</button>
                {:else}<button class="btn sm primary" onclick={() => { const pe = a.type === "person" ? a : b, ac = pe === a ? b : a; I.link(p, pe, ac, "same person?", (p.intelSources ?? [])[0], { verified: false }); app.touch(); }}>Link as their account</button>{/if}
                <button class="btn sm" onclick={() => intel.dismiss(`dup:${d.a}:${d.b}`)}>Different</button>
              </div>
            {/each}
          </div>
        {/if}
        <div class="card flush scroll">
          <table class="list ents"><thead><tr><th>Name</th>{#if wide}<th>Type</th>{/if}<th>Confidence</th>{#if wide}<th>Sources</th><th>First seen</th>{/if}</tr></thead><tbody>
            {#each ents.filter((e) => !kept.query || `${e.label} ${e.sub ?? ""}`.toLowerCase().includes(kept.query.toLowerCase())) as e (e.id)}
              <tr class:sel={e.id === intel.sel} onclick={() => intel.open(e.id)}>
                <td><span class="dot t-{e.type}"></span> <strong>{e.label}</strong><br /><span class="muted small">{e.sub ?? ""}{e.verified ? "" : " · inferred"}{e.scope === "out" ? " · outside scope" : e.scope === "pout" ? " · name only" : ""}</span></td>
                {#if wide}<td>{I.TYPE_INFO[e.type].label}</td>{/if}
                <td><span class="conf {cls(e.confidence)}">{wide ? `${I.confidenceWord(e.confidence)} · ` : ""}{e.grade}</span></td>
                {#if wide}<td>{new Set(e.facts.map((f) => f.source)).size}</td><td>{e.first}</td>{/if}
              </tr>
            {:else}<tr><td colspan="5" class="muted">No entities yet.</td></tr>{/each}
          </tbody></table>
        </div>
      </div>
      {#if wide}<aside class="inspector"><IntelInspector id={intel.sel} /></aside>{/if}
    </div>
  {:else if intel.sub === "collect"}
    <div class="page">
      <h1>Collect</h1>
      <p class="lead">Playbooks run collectors in order and only against what the scope and the rules of engagement allow. Anything else is saved as a lead, never touched.</p>
      {#if !roe}<div class="card note warn"><strong>Set the rules of engagement first</strong> <button class="btn sm primary" onclick={() => (intel.sheet = "roe")}>Set rules of engagement</button></div>{/if}
      <div class="tiles">
        {#each PLAYBOOKS as pb (pb.id)}
          <button class="card tile" disabled={!roe || (!!intel.run && !intel.run.done)} onclick={() => intel.start(pb.id)}><Icon name={pb.icon} size={20} /><strong>{pb.title}</strong><span class="muted small">{pb.text}</span></button>
        {/each}
        <label class="card tile"><Icon name="doc" size={20} /><strong>Read a document</strong><span class="muted small">Pick a PDF or Office file for its author, software and dates</span><input type="file" accept=".pdf,.docx,.xlsx,.pptx" hidden onchange={(e) => { const f = e.currentTarget.files?.[0]; if (f) void intel.fileMeta(f); }} /></label>
      </div>
      {#if intel.run?.project === app.projectId}
        <div class="card flush">
          <div class="runhead"><div><strong>{intel.run.title}</strong><div class="muted small">{intel.run.done ? `${intel.run.from ? `From ${new Date(intel.run.from).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}` : "Done"} · ${intel.run.steps.filter((s) => s.state === "done").length} ran, ${intel.run.steps.filter((s) => s.state === "skip").length} skipped by scope or rules, ${intel.run.steps.filter((s) => s.state === "fail").length} failed` : "Running…"}</div></div>{#if intel.run.done}<button class="btn sm" onclick={() => (intel.sub = "graph")}>See in graph</button>{:else}<span class="spinner"></span>{/if}</div>
          {#each intel.run.steps as s (s.id)}
            <div class="step {s.state}"><Icon name={s.state === "done" ? "check" : s.state === "skip" ? "ban" : s.state === "fail" ? "warning" : "clock"} size={16} /><span><strong>{s.text}</strong><br /><span class="muted small">{s.note}</span></span></div>
          {/each}
        </div>
      {/if}
      <h2>Collectors</h2>
      <div class="card flush">
        {#each COLLECTORS as c (c.name)}
          <div class="coll"><span><strong>{c.name}</strong> <span class="mode {c.mode}">{c.mode}</span> <span class="mono small muted">{c.tech}</span><br /><span class="muted small">{c.text}</span></span>
            {#if c.tool === "intel_breach"}<button class="btn sm" onclick={async () => { kept.key = await breachKey.get(); intel.sheet = "key"; }}>API key</button>{/if}
          </div>
        {/each}
        <div class="coll"><span><strong>Personal accounts of staff</strong> <span class="mode manual">manual</span><br /><span class="muted small">{roe?.categories.includes("staffPersonal") ? "Allowed for people with written consent on file. Capture by hand." : "Off: the rules of engagement don't allow personal (non-work) accounts."}</span></span></div>
      </div>
      <p class="muted small"><strong>Passive</strong> collectors only ask third parties. <strong>Active</strong> ones touch the client's systems and go through the same scope check as scans. <strong>Manual</strong> means you look yourself and save what you saw; FluidNettest never signs in to or scrapes social networks.</p>
      <div class="toolbar-row"><h2 class="grow">Collection log</h2><button class="btn sm" onclick={() => exportText((p.intelLog ?? []).map((l) => `${new Date(l.at).toISOString()}\t${l.allowed ? "ran" : "refused"}\t${l.collector}\t${l.target}\t${l.result}`).join("\n"), `${slug}-intel-log.tsv`, "text/tab-separated-values")}><Icon name="download" size={14} /> Export</button></div>
      <div class="card log mono small">{#each (p.intelLog ?? []).slice(0, 60) as l (l.id)}<div class:refused={!l.allowed}>{new Date(l.at).toLocaleString()} · {l.collector} · {l.target} · {l.result}</div>{:else}<span class="muted">Nothing yet.</span>{/each}</div>
    </div>
  {:else if intel.sub === "timeline"}
    <div class="page">
      <h1>Timeline</h1>
      <p class="lead">When each thing appeared, changed or ended, from the dates in its sources.</p>
      <div class="tl">
        {#each I.timeline(p) as it, i (i)}
          {@const e = byId(it.entity)}
          {#if e}<button class="tl-item t-{e.type}" class:conflict={it.conflict} onclick={() => { intel.open(e.id); intel.sub = "graph"; }}><span class="mono small muted">{it.when}</span><strong>{it.text}</strong><span class="muted small">{(p.intelSources ?? []).find((s) => s.id === it.source)?.name ?? ""}</span></button>{/if}
        {:else}<div class="muted">Nothing yet.</div>{/each}
      </div>
    </div>
  {:else}
    <div class="page">
      <h1>Analysis</h1>
      <p class="lead">What the facts add up to: possible findings, contradictions, coverage against MITRE ATT&amp;CK reconnaissance, and a local assistant.</p>
      <h2>Possible findings ({sugg.length})</h2>
      <div class="card flush">
        {#each sugg as s (s.id)}
          <div class="coll"><span class="badge sev-{s.severity}">{s.severity}</span><span class="grow"><strong>{s.title}</strong><br /><span class="muted small">{s.detail}</span></span>
            <span class="toolbar-row"><button class="btn sm primary" onclick={() => intel.createFinding(s)}>Create finding</button><button class="btn sm plain" onclick={() => { intel.open(s.entity); intel.sub = "graph"; }}>Show</button><button class="btn sm plain" onclick={() => intel.dismiss(s.id)}>Not an issue</button></span></div>
        {:else}<div class="coll muted">Nothing to suggest yet.</div>{/each}
      </div>
      <h2>Contradictions ({contra.length})</h2>
      {#each contra as c (c.id)}<div class="card note warn"><strong>{c.title}</strong><span class="muted small">{c.detail}</span><button class="btn sm" onclick={() => { intel.open(c.entities[0]); intel.sub = "graph"; }}>Open</button></div>{:else}<div class="muted small">None found.</div>{/each}
      <h2>MITRE ATT&amp;CK reconnaissance coverage</h2>
      <div class="attck">
        {#each cov as t (t.id)}<button class="card tech" class:has={t.entities.length} disabled={!t.entities.length} onclick={() => { intel.open(t.entities[0]); intel.sub = "graph"; }}><span class="mono small muted">{t.id}</span><strong>{t.name}</strong><span class="muted small">{t.entities.length ? `${t.entities.length} item${t.entities.length > 1 ? "s" : ""}` : "Nothing yet"}</span></button>{/each}
      </div>
      <h2>Assistant</h2>
      <div class="card ai">
        <span class="muted small">Optional. Uses a model you run yourself (Ollama, LM Studio or your Agent), with personal data redacted when the rules say so. It cites the facts it uses and can't add facts.</span>
        <div class="toolbar-row"><input class="field grow" bind:value={kept.aiUrl} aria-label="Model address" /><input class="field" style="max-width:160px" bind:value={kept.aiModel} aria-label="Model" /></div>
        <div class="toolbar-row">
          <button class="btn sm" disabled={kept.aiBusy || !ents.length} onclick={() => ask("Summarize the attack surface in five sentences, most important first.")}>Summarize the attack surface</button>
          <button class="btn sm" disabled={kept.aiBusy || !ents.length} onclick={() => ask("Suggest three pretexts for the agreed social engineering test, grounded only in these facts.")}>Pretexts for the phishing test</button>
          <button class="btn sm" disabled={kept.aiBusy || !ents.length} onclick={() => ask("What important things are still unknown, and which in-scope collection would answer them?")}>What's missing?</button>
          {#if kept.aiBusy}<span class="spinner"></span>{/if}
        </div>
        {#if kept.aiOut}<div class="aiout">{#each aiParts as part, i (i)}{#if /^\[[a-z0-9]{16}\]$/.test(part) && byId(part.slice(1, -1))}<button class="link" onclick={() => { intel.open(part.slice(1, -1)); intel.sub = "graph"; }}>[{byId(part.slice(1, -1))!.label}]</button>{:else}{part}{/if}{/each}</div>{/if}
      </div>
    </div>
  {/if}
</div>

{#if !wide && intel.sel && (intel.sub === "graph" || intel.sub === "entities") && !intel.sheet}
  <div class="sheet-scrim" role="presentation" onclick={() => intel.open(null)}>
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="sheet card" onclick={(e) => e.stopPropagation()}><IntelInspector id={intel.sel} /><div class="actions"><button class="btn primary" onclick={() => intel.open(null)}>Done</button></div></div>
  </div>
{/if}

{#if intel.sheet}
  <div class="sheet-scrim" role="presentation" onclick={() => (intel.sheet = null)}>
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="sheet card" class:wide2={intel.sheet === "roe"} onclick={(e) => e.stopPropagation()}>
      {#if intel.sheet === "roe"}
        <h2>Rules of engagement</h2>
        <p class="muted small">What Intel may collect in this project, and about whom. Every collector checks these before it runs, and the project's scope still applies.</p>
        <label>Authorized by<input class="field" bind:value={kept.r.authorizedBy} placeholder="A person, ticket or contract" /></label>
        <label>Basis<input class="field" bind:value={kept.r.basis} placeholder="For example SOW section 4 (OSINT and social engineering)" /></label>
        <div class="toolbar-row"><label class="grow">From<input type="date" class="field" bind:value={kept.r.from} /></label><label class="grow">To<input type="date" class="field" bind:value={kept.r.to} /></label></div>
        <h3>Allowed information</h3>
        <div class="card flush">{#each I.CATEGORIES as c (c.id)}<label class="cat"><span><strong>{c.title}</strong><br /><span class="muted small">{c.text}</span></span><input type="checkbox" class="switch" checked={kept.r.categories.includes(c.id)} onchange={() => toggleCat(c.id)} /></label>{/each}</div>
        <label>People covered (one name per line)<textarea class="field" rows="3" bind:value={kept.peopleText} placeholder="Staff named on the client's website or filings, technical contacts"></textarea></label>
        {#if kept.r.categories.includes("staffPersonal")}<label>Written consent on file for personal accounts (one name per line)<textarea class="field" rows="2" bind:value={kept.consentText}></textarea></label>{/if}
        <div class="toolbar-row"><label class="grow">Delete Intel data this many days after the end<input type="number" min="0" class="field" bind:value={kept.r.retentionDays} /></label></div>
        <label class="cat"><span>Intelligence section in the report</span><input type="checkbox" class="switch" bind:checked={kept.r.inReport} /></label>
        <label class="cat"><span>Redact personal data in reports and exports</span><input type="checkbox" class="switch" bind:checked={kept.r.redact} /></label>
        <div class="actions"><button class="btn" onclick={() => (intel.sheet = null)}>Cancel</button><button class="btn primary" onclick={saveRoe}>Save</button></div>
      {:else if intel.sheet === "capture"}
        <h2>Add evidence</h2>
        <p class="muted small">Save something you found yourself. It's hashed when you save it, so later changes would show.</p>
        <label>About<select class="field" bind:value={kept.cap.about}><option value="">Something new…</option>{#each ents as e (e.id)}<option value={e.id}>{e.label}</option>{/each}</select></label>
        {#if !kept.cap.about}
          <div class="toolbar-row"><label class="grow">Type<select class="field" bind:value={kept.cap.newType}>{#each Object.entries(I.TYPE_INFO) as [t, info] (t)}<option value={t}>{info.label}</option>{/each}</select></label><label class="grow">Name<input class="field" bind:value={kept.cap.newLabel} /></label></div>
        {/if}
        <label>Where you saw it<input class="field" bind:value={kept.cap.url} placeholder="https://… or a description" /></label>
        <div class="toolbar-row"><label style="max-width:140px">Fact<input class="field" bind:value={kept.cap.key} /></label><label class="grow">What it says<textarea class="field" rows="3" bind:value={kept.cap.text}></textarea></label></div>
        <label>Screenshot or file<input type="file" class="field" onchange={(e) => (kept.capFile = e.currentTarget.files?.[0] ?? null)} /></label>
        <div class="toolbar-row"><label class="grow">Grade<select class="field" bind:value={kept.cap.grade}><option value="A1">A1 · Reliable, confirmed</option><option value="B2">B2 · Usually reliable, probably true</option><option value="C3">C3 · Fairly reliable, possibly true</option><option value="D4">D4 · Not usually reliable, doubtful</option><option value="F6">F6 · Can't judge</option></select></label>
          <label class="cat grow"><span>Verified fact</span><input type="checkbox" class="switch" bind:checked={kept.cap.verified} /></label></div>
        <div class="actions"><button class="btn" onclick={() => (intel.sheet = null)}>Cancel</button><button class="btn primary" onclick={saveCap}>Save evidence</button></div>
      {:else if intel.sheet === "source" && source}
        <h2>Source</h2>
        <dl class="kv">
          <dt>What</dt><dd>{source.name}</dd>
          {#if source.url}<dt>Where</dt><dd class="mono small">{source.url}</dd>{/if}
          <dt>Collector</dt><dd>{source.collector} · {source.mode}</dd>
          <dt>Saved</dt><dd>{new Date(source.at).toLocaleString()}</dd>
          <dt>Grade</dt><dd>{source.grade}: reliability {source.grade[0]} (A reliable to F can't judge), credibility {source.grade[1]} (1 confirmed to 6 can't judge)</dd>
          <dt>SHA-256</dt><dd class="mono small" style="overflow-wrap:anywhere">{source.sha256}</dd>
        </dl>
        <pre class="out">{source.copy}</pre>
        <div class="actions">
          {#if kept.checked !== null}<span class="small" class:okc={kept.checked} class:bad={!kept.checked}>{kept.checked ? "Unchanged since it was saved" : "Changed since it was saved"}</span>{/if}
          <button class="btn" onclick={verifyHash}>Check hash</button>
          <select class="field" style="max-width:120px" aria-label="Regrade" value={source.grade} onchange={(e) => { source.grade = e.currentTarget.value; I.log(p, "Regrade", source.name, source.grade); app.touch(); }}>{#each ["A1", "A2", "B2", "B3", "C3", "D4", "F6"] as g (g)}<option>{g}</option>{/each}</select>
          <button class="btn primary" onclick={() => (intel.sheet = null)}>Done</button>
        </div>
      {:else if intel.sheet === "scope" && scopeEnt}
        <h2>Ask to add to scope</h2>
        <p class="muted small">{scopeEnt.label} isn't in this project's scope. Send this to the person who authorized the test, then add it once they agree.</p>
        <textarea class="field" rows="8" readonly value={scopeMsg}></textarea>
        <label>Who agreed<input class="field" bind:value={kept.approvedBy} placeholder={roe?.authorizedBy} /></label>
        <div class="actions">
          <button class="btn" onclick={() => { navigator.clipboard?.writeText(scopeMsg); app.toast("Copied", "success"); }}>Copy text</button>
          <button class="btn primary" disabled={!kept.approvedBy.trim()} onclick={() => { intel.addToScope(scopeEnt!, kept.approvedBy.trim()); intel.sheet = null; app.toast(`${scopeEnt!.label} added to scope`, "success"); }}>They agreed: add to scope</button>
        </div>
      {:else if intel.sheet === "key"}
        <h2>Have I Been Pwned API key</h2>
        <p class="muted small">Breach exposure uses the breached-domain search, which only answers for domains verified to your key on haveibeenpwned.com. That also proves the client's domain is yours to look at. The key is kept in the encrypted credentials vault.</p>
        <input class="field" type="password" bind:value={kept.key} autocomplete="off" aria-label="API key" />
        <div class="actions"><button class="btn" onclick={() => (intel.sheet = null)}>Cancel</button><button class="btn primary" onclick={async () => { await breachKey.set(kept.key.trim()); intel.sheet = null; app.toast("Key saved", "success"); }}>Save</button></div>
      {/if}
    </div>
  </div>
{/if}

<style>
  .intel { display: flex; flex-direction: column; min-height: 100%; }
  .subnav { display: flex; gap: 4px; padding: 8px 16px; border-bottom: 0.5px solid var(--separator); overflow-x: auto; align-items: center; position: sticky; top: 0; background: var(--canvas); z-index: 2; }
  .subnav button { border: 0; background: transparent; padding: 7px 12px; border-radius: 8px; font-size: 13px; cursor: pointer; white-space: nowrap; display: inline-flex; gap: 6px; align-items: center; color: var(--label); min-height: 36px; }
  .subnav button.on { background: var(--accent-soft); color: var(--accent); font-weight: 600; }
  .subnav .gate { background: color-mix(in srgb, var(--green) 16%, transparent); color: var(--green-text); font-weight: 600; font-size: 12px; border-radius: 99px; }
  .subnav .gate.off { background: color-mix(in srgb, var(--orange) 18%, transparent); color: var(--orange-text); }
  .grow { flex: 1; min-width: 0; }
  .ws { display: flex; flex: 1; min-height: 0; height: max(320px, calc(var(--vvh, 100vh) - 160px)); }
  .canvas { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; padding: 10px; }
  .inspector { width: 340px; flex: none; border-left: 0.5px solid var(--separator); overflow-y: auto; padding: 14px 16px 28px; display: flex; flex-direction: column; gap: 12px; }
  .inspector :global(> *) { flex: none; }
  .gtools { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .gtools .field { width: auto; min-width: 140px; }
  .timebar { display: flex; align-items: center; gap: 10px; }
  .timebar input { flex: 1; accent-color: var(--accent); }
  .gatebox { display: flex; flex-direction: column; align-items: center; gap: 10px; max-width: 520px; margin: 40px auto; text-align: center; }
  .tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 10px; }
  .tile { display: flex; flex-direction: column; gap: 4px; align-items: flex-start; text-align: left; border: 0; cursor: pointer; color: inherit; font: inherit; }
  .tile:disabled { opacity: 0.5; cursor: default; }
  .runhead { display: flex; justify-content: space-between; align-items: center; padding: 12px 14px; gap: 8px; }
  .step, .coll { display: flex; gap: 10px; align-items: flex-start; padding: 9px 14px; border-top: 0.5px solid var(--separator); }
  .coll { justify-content: space-between; }
  .coll:first-child { border-top: 0; }
  .step.done { color: var(--green-text); } .step.skip { color: var(--orange-text); } .step.fail { color: var(--red); }
  .step strong { color: var(--label); }
  .mode { font-size: 10px; font-weight: 700; text-transform: uppercase; padding: 1px 6px; border-radius: 99px; background: var(--fill); }
  .mode.passive { color: var(--teal); } .mode.active { color: var(--orange-text); } .mode.manual { color: var(--secondary); }
  .log { max-height: 260px; overflow: auto; line-height: 1.6; }
  .log .refused { color: var(--orange-text); }
  .dupes { display: flex; flex-direction: column; gap: 6px; }
  .dupes h3 { margin: 0; font-size: 14px; display: flex; gap: 6px; align-items: center; }
  .dup { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  table.ents tr { cursor: pointer; }
  .dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; background: var(--tc); }
  .conf { font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 99px; white-space: nowrap; }
  .conf.hi { background: color-mix(in srgb, var(--green) 18%, transparent); color: var(--green-text); }
  .conf.md { background: color-mix(in srgb, var(--orange) 18%, transparent); color: var(--orange-text); }
  .conf.lo { background: var(--fill); color: var(--secondary); }
  .tl { display: flex; flex-direction: column; border-left: 2px solid var(--separator); margin-left: 8px; }
  .tl-item { display: flex; flex-direction: column; gap: 2px; text-align: left; border: 0; background: none; color: inherit; font: inherit; padding: 8px 0 10px 18px; cursor: pointer; position: relative; }
  .tl-item::before { content: ""; position: absolute; left: -6px; top: 13px; width: 10px; height: 10px; border-radius: 50%; background: var(--tc); }
  .tl-item.conflict::before { background: var(--red); }
  .attck { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 8px; }
  .tech { display: flex; flex-direction: column; gap: 2px; text-align: left; border: 0; font: inherit; color: inherit; cursor: pointer; }
  .tech.has { box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--accent) 55%, transparent); }
  .tech:disabled { cursor: default; }
  .ai { display: flex; flex-direction: column; gap: 8px; }
  .aiout { white-space: pre-wrap; line-height: 1.5; font-size: 14px; }
  .note { display: flex; flex-direction: column; gap: 4px; align-items: flex-start; }
  .cat { display: flex !important; flex-direction: row !important; align-items: center; justify-content: space-between; gap: 12px; padding: 8px 12px; border-bottom: 0.5px solid var(--separator); color: var(--label) !important; }
  .cat:last-child { border-bottom: 0; }
  .wide2 { width: min(620px, 100%); }
  h3 { margin: 4px 0 0; font-size: 14px; }
  .okc { color: var(--green-text); } .bad { color: var(--red); }
  pre.out { max-height: 220px; overflow: auto; white-space: pre-wrap; }
  .narrow .coll { flex-wrap: wrap; }
  .narrow .coll > .toolbar-row { width: 100%; }
  .narrow .ws { height: auto; min-height: max(260px, calc(var(--vvh, 100vh) - 220px)); }
  .narrow .canvas { padding: 8px; }
  :global(:is([data-height="short"], [data-height="very-short"])) .subnav { padding-top: 4px; padding-bottom: 4px; }
  :global(:is([data-height="short"], [data-height="very-short"])) .subnav button { min-height: 30px; padding: 4px 10px; }
</style>
