<script lang="ts">
  // What a device connects through, or who a person reports to. Works on several at once.
  import { INTERNET, isBelow, title, type Item } from "../../../core/atlas";
  import { isInfra } from "../../../core/kinds";
  import { atlas, HOW } from "../../atlas.svelte";
  import Sure from "./Sure.svelte";
  let { items, many = false }: { items: Item[]; many?: boolean } = $props();
  const person = $derived(items[0].kind === "person");
  const via = $derived(items.every((n) => n.via === items[0].via) ? (items[0].via ?? "") : "");
  const how = $derived(items.every((n) => n.how === "sure") ? "sure" : "guess");
  const opts = $derived(atlas.data.items.filter((x) => (person ? x.kind === "person" && !x.gone : isInfra(x.kind)) && !items.some((n) => isBelow(atlas.data, x.id, n.id))));
  const why = $derived(items[0].why ?? (how === "sure" ? "A tool confirmed this." : person ? "Guessed from job titles. Correct it if you know better." : "It answers on the same network, but a scan can't see the exact path."));
  const id = $props.id();
</script>

{#if atlas.s.locked}
  <div class="card flush facts"><div class="fact"><span class="k">{person ? "Reports to" : "Through"}</span><div class="v"><span>{via ? atlas.name(via) : person ? "Nobody" : "Nothing yet"}</span>{#if via}<span class="who">{HOW[how]}{items.every((n) => n.own) ? " by you" : ""}</span>{/if}</div></div></div>
{:else}
  <label class="lbl" for={id}>{person ? "Reports to" : "Connects through"}{many ? " (all of them)" : ""}</label>
  <select class="field" {id} value={via} onchange={(e) => atlas.via(items.map((n) => n.id), e.currentTarget.value || null)}>
    <option value="">{person ? "Nobody" : "Nothing yet"}</option>
    {#each opts as x (x.id)}<option value={x.id}>{x.id === INTERNET ? "Internet" : title(x)}</option>{/each}
  </select>
  {#if via || items.some((n) => n.auto)}<Sure {items} {why} />{/if}
{/if}
