<script lang="ts">
  // Who has what: who looks after, uses and can get into each device, website and account.
  import { CARE, careFor, carerOf, GIVES, hasOf, kindName, PARTS, staffOf, title, type Item } from "../../../core/atlas";
  import { atlas, type Page } from "../../atlas.svelte";
  import Icon from "../Icon.svelte";
  import Avatar from "./Avatar.svelte";
  import People from "./People.svelte";
  import Pill from "./Pill.svelte";
  let { page }: { page: Extract<Page, { k: "who" }> } = $props();
  const a = $derived(atlas.data);
  const staff = $derived(staffOf(a)), things = $derived(careFor(a)), none = $derived(things.filter((n) => !carerOf(a, n.id)));
  let how = $state(CARE);
  const swap = (c: Partial<typeof page>) => atlas.swap({ ...page, ...c });
</script>

{#snippet thing(n: Item)}
  <div class="list-row"><Avatar kind={n.kind} size={34} /><span class="txt"><strong>{title(n)}</strong><span class="sub">{kindName(n)}{n.sub ? ` · ${n.sub}` : ""}</span></span><People cls="field care {carerOf(a, n.id) ? '' : 'none'}" value={carerOf(a, n.id)?.a} none="Nobody yet" label="Who looks after {title(n)}" onpick={(v) => atlas.carer([n.id], v)} /></div>
{/snippet}

<div class="titles"><h1>Who has what</h1><span class="muted">{staff.length} {staff.length === 1 ? "person" : "people"}. {none.length ? `${none.length} of ${things.length} things have nobody looking after them.` : things.length ? "Everything has somebody looking after it." : ""}</span></div>
<div class="seg-tabs" role="group" aria-label="View">{#each [["person", "By person"], ["thing", "By device, site or account"]] as const as [v, l] (v)}<button class:on={page.by === v} aria-pressed={page.by === v} onclick={() => swap({ by: v })}>{l}</button>{/each}</div>
{#if page.by === "person"}
  <div class="claims">
    {#each staff as p (p.id)}
      <div class="card whoc">
        <div class="who-h"><Avatar kind="person" size={44} /><div class="grow"><button class="link" style="text-align:left" onclick={() => atlas.open({ k: "item", id: p.id })}><strong>{title(p)}</strong></button><span class="muted small">{p.sub || "No role yet"}{atlas.get(p.via) ? ` · reports to ${atlas.name(p.via)}` : ""}</span></div>{#if p.gone}<span class="tocheck">Left</span>{:else}<button class="btn sm" onclick={() => atlas.open({ k: "leave", p: p.id })}>If they leave</button>{/if}</div>
        {#each PARTS as [t, labels] (t)}
          <div class="who-r"><span class="k">{t}</span><div class="chips">{#each hasOf(a, p.id, labels) as l (l.id)}<Pill n={a.get(l.b)!} tail={l.how === "guess" ? "assumed" : ""} />{:else}<span class="muted small">Nothing noted</span>{/each}</div></div>
        {/each}
        {#if !p.gone}
          {#if page.give === p.id}
            <div class="give"><select class="field" aria-label="How" bind:value={how}>{#each GIVES as g (g)}<option>{g}</option>{/each}</select>
              <select class="field" aria-label="What" value="" onchange={(e) => { const v = e.currentTarget.value; if (v) { atlas.give(p.id, v, how); swap({ give: undefined }); } }}><option value="">Choose a device, site or account</option>{#each things as n (n.id)}<option value={n.id}>{title(n)}{n.kind === "account" && n.sub ? `, ${n.sub}` : ""}</option>{/each}</select>
              <button class="btn" onclick={() => swap({ give: undefined })}>Cancel</button></div>
          {:else}<button class="btn sm" style="align-self:flex-start" onclick={() => { how = CARE; swap({ give: p.id }); }}><Icon name="plus" size={15} /> Add</button>{/if}
        {/if}
      </div>
    {/each}
  </div>
  {#if !staff.length}<div class="empty"><strong>No people yet</strong><span>Add them yourself, or let Collect find them on the client's website.</span><button class="btn" onclick={() => atlas.addPerson()}><Icon name="plus" size={16} /> Add a person</button></div>{/if}
{:else}
  {#if none.length}<div class="sec-head"><h2>Nobody looks after these ({none.length})</h2>{#if none.length > 1 && staff.length}<People cls="sort" none="Give all to…" label="Give all of these to" onpick={(v) => v && atlas.carer(none.map((n) => n.id), v)} />{/if}</div><div class="card flush">{#each none as n (n.id)}{@render thing(n)}{/each}</div>{/if}
  {@const cared = things.filter((n) => carerOf(a, n.id))}
  {#if cared.length}<div class="sec-head"><h2>Looked after ({cared.length})</h2></div><div class="card flush">{#each cared as n (n.id)}{@render thing(n)}{/each}</div>{/if}
  {#if !things.length}<div class="empty"><strong>Nothing here yet</strong><span>Find devices, or collect public information, and they show up here.</span></div>{/if}
{/if}
<p class="muted small">Scans can't see who has a password or who is responsible, so you note that here. It stays in this project.</p>
