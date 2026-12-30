<script lang="ts">
  // Someone leaving: everything to take back or hand over, worked out from what they have.
  import { isBelow, leaveList, staffOf, title } from "../../../core/atlas";
  import { atlas } from "../../atlas.svelte";
  import Avatar from "./Avatar.svelte";
  import People from "./People.svelte";
  let { p: id }: { p: string } = $props();
  const staff = $derived(staffOf(atlas.data));
  const p = $derived(atlas.get(id) ?? staff.find((x) => !x.gone) ?? staff[0]);
  const list = $derived(p ? leaveList(atlas.data, p.id) : []);
  const off = $derived(p?.off ?? []);
  const left = $derived(list.filter((x) => !off.includes(x.id)).length);
</script>

{#if p}
  <label class="lbl" for="lv">Who is leaving?</label>
  <select class="field" id="lv" value={p.id} onchange={(e) => atlas.swap({ k: "leave", p: e.currentTarget.value })}>{#each staff as x (x.id)}<option value={x.id}>{title(x)}{x.sub ? `, ${x.sub}` : ""}</option>{/each}</select>
  <div class="titles"><h1>{p.gone ? `${title(p)} has left` : list.length ? `${list.length - left} of ${list.length} done` : "Nothing to take back"}</h1><span class="muted">{list.length ? "Worked out from what's noted for them. Add anything that's missing in Who has what." : "Nothing is noted for them yet. Add it in Who has what."}</span></div>
  {#if list.length}
    <div class="card flush">
      {#each list as x (x.id)}
        <div class="list-row lv" class:off={off.includes(x.id)}><input type="checkbox" class="tick" id="k-{x.id}" checked={off.includes(x.id)} onchange={(e) => atlas.tick(p.id, x.id, e.currentTarget.checked)} /><label class="txt" for="k-{x.id}"><strong>{x.text}</strong></label>
          {#if x.pick}<People cls="field care" none="Choose…" label={x.text} except={[p.id, x.item.id, ...(x.pick === "boss" ? staff.filter((s) => isBelow(atlas.data, s.id, x.item.id)).map((s) => s.id) : [])]} onpick={(v) => v && atlas.hand(x, v)} />{:else}<Avatar kind={x.item.kind} size={30} />{/if}</div>
      {/each}
    </div>
  {/if}
  <div class="row-btns">{#if !p.gone}<button class="btn primary" disabled={!!left} onclick={() => atlas.left(p.id)}>Mark as left</button>{/if}<button class="btn" onclick={() => atlas.open({ k: "who", by: "person" })}>Who has what</button></div>
{:else}<div class="empty"><strong>No people yet</strong><span>Add them in Everything, or let Collect find them.</span></div>{/if}
