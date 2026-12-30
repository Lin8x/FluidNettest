<script lang="ts">
  // How sure a connection is, for one line or a whole group. What the tools said can be restored.
  import type { Item, Rel } from "../../../core/atlas";
  import { atlas } from "../../atlas.svelte";
  let { items, link, why }: { items: Item[]; link?: Rel; why: string } = $props();
  const xs = $derived<(Item | Rel)[]>(link ? [link] : items);
  const how = $derived(xs.every((x) => x.how === xs[0].how) ? xs[0].how : "");
</script>

<div class="surebox" role="group" aria-label="How sure is this?">
  <span class="lbl">How sure is this?</span>
  <div class="seg-tabs">
    {#each [["guess", "Assumed"], ["sure", "Confirmed"]] as const as [v, l] (v)}<button class:on={how === v} aria-pressed={how === v} onclick={() => how !== v && atlas.how({ items, link }, v)}>{l}</button>{/each}
  </div>
  <span class="small muted">{xs.every((x) => x.own) ? "You set this, so new scans won't change it." : why}</span>
  {#if xs.some((x) => x.auto)}<button class="link small" onclick={() => atlas.auto({ items, link })}>Go back to what the tools found</button>{/if}
</div>
