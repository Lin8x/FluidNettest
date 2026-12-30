<script lang="ts">
  // Read a file, from choosing it to what was in it. The file stays on this device.
  import { factsOf, kindName, title } from "../../../core/atlas";
  import { atlas, HOW } from "../../atlas.svelte";
  import { intel } from "../../intel.svelte";
  import { session } from "../../kept.svelte";
  import { app } from "../../state.svelte";
  import Icon from "../Icon.svelte";
  import Avatar from "./Avatar.svelte";
  const s = session(app.projectId, "readfile", () => ({ busy: "", id: "", fresh: false, error: "" }));
  let input = $state<HTMLInputElement>(), over = $state(false);
  const n = $derived(atlas.get(s.id && `e:${s.id}`));
  const rel = $derived(n ? atlas.data.links.filter((l) => l.a === n.id || l.b === n.id) : []);
  const facts = $derived(n ? factsOf(n) : []);
  const warn = $derived(atlas.possible.find((x) => n && x.item === n.id));
  async function read(f: File | undefined) {
    if (input) input.value = "";
    if (!f || s.busy) return;
    Object.assign(s, { busy: f.name, id: "", error: "" });
    try {
      const r = await intel.fileMeta(f);
      if (r) Object.assign(s, r);
    } catch (e) {
      s.error = e instanceof Error ? e.message : String(e);
    }
    s.busy = "";
  }
</script>

<input type="file" hidden bind:this={input} onchange={(e) => read(e.currentTarget.files?.[0])} />
{#if s.busy}<div class="empty tallbox"><span class="spinner big"></span><strong>Reading {s.busy}</strong><span>The file stays on this device.</span></div>
{:else if n}
  <div class="fp-title"><Avatar kind={n.kind} size={60} /><div class="grow"><h1>{title(n)}</h1><span class="muted">{s.fresh ? "Saved to Everything and the Map" : "Already saved, nothing new in it"}</span></div></div>
  {#if warn}<div class="card note warn"><Icon name="warning" /><div class="grow"><strong>{warn.title}</strong><div class="muted small">{warn.fix}</div></div><button class="btn sm" onclick={() => atlas.makeFinding(warn)}>Add to Findings</button></div>{/if}
  <h2>What's in it</h2>
  <div class="card flush facts">{#each facts as [k, v] (k)}<div class="fact"><span class="k">{k}</span><div class="v"><span>{v[0].v}</span></div></div>{:else}<div class="fact">Nothing about who made it, when or where.</div>{/each}</div>
  {#if rel.length}<h2>What it points to</h2><div class="card flush">
    {#each rel as l (l.id)}
      {@const x = atlas.get(l.a === n.id ? l.b : l.a)}
      {#if x}<button class="list-row" onclick={() => atlas.open({ k: "item", id: x.id })}><Avatar kind={x.kind} size={40} /><span class="txt"><strong>{title(x)}</strong><span class="sub">{l.label || kindName(x)} · {HOW[l.how].toLowerCase()}. {l.why ?? ""}</span></span><Icon name="chevronRight" size={16} /></button>{/if}
    {/each}
  </div>{/if}
  <div class="row-btns"><button class="btn primary" onclick={() => { s.id = ""; atlas.back(); }}>Done</button><button class="btn" onclick={() => atlas.onMap(n.id)}><Icon name="network" size={16} /> Show on map</button><button class="btn" onclick={() => (s.id = "")}>Read another</button></div>
{:else}
  <div class="empty tallbox droparea" class:over role="group" aria-label="Choose or drop a file" ondragover={(e) => { e.preventDefault(); over = true; }} ondragleave={() => (over = false)} ondrop={(e) => { e.preventDefault(); over = false; void read(e.dataTransfer?.files[0]); }}>
    <span class="big"><Icon name="doc" size={28} /></span><strong>Choose a file to read</strong><span>See who made it, with what, when and where.</span>
    <button class="btn primary lg" onclick={() => input?.click()}><Icon name="folder" size={18} /> Choose a file</button>
    <div class="fmts"><span><Icon name="doc" size={15} /> PDF, Word, Excel, PowerPoint</span><span><Icon name="image" size={15} /> JPEG, PNG, HEIC, TIFF</span><span><Icon name="play" size={15} /> Video and sound</span><span><Icon name="envelope" size={15} /> Email (EML, MSG)</span><span><Icon name="list" size={15} /> Text, CSV and more</span></div>
    {#if s.error}<div class="card note err"><Icon name="warning" /><div class="grow">{s.error}</div>{#if !app.project.intelRoe}<button class="btn sm" onclick={() => (intel.sheet = "roe")}>Set the rules</button>{/if}</div>{/if}
  </div>
{/if}
