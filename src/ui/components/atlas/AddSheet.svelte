<script lang="ts">
  // Add to the map: what scans can't see, or isn't there yet.
  import { ADDABLE, KINDS, type Kind } from "../../../core/kinds";
  import { trapFocus } from "../../focus";
  import { atlas } from "../../atlas.svelte";
  import Avatar from "./Avatar.svelte";
  const s = $derived(atlas.s), from = $derived(atlas.get(s.addFrom));
  const close = () => (s.sheet = s.addFrom = s.addAt = null);
  function add(kind: Kind) {
    atlas.add(kind, { from: s.addFrom, at: s.addAt ? { ...s.addAt } : null });
    // What was just added gets its name first.
    setTimeout(() => document.querySelector<HTMLInputElement>("[data-name]")?.select(), 60);
  }
</script>

<div class="sheet-scrim" role="presentation" onclick={(e) => e.target === e.currentTarget && close()}>
  <div class="sheet card" role="dialog" aria-modal="true" aria-label="Add to the map" use:trapFocus>
    <h2>Add to the map</h2>
    <p class="muted small">{#if from}It will be connected to <strong>{atlas.name(from.id)}</strong>.{:else}For things scans can't see, or that aren't there yet.{/if}</p>
    <div class="addgrid">{#each ADDABLE.filter((k) => !from || k !== "note") as k (k)}<button onclick={() => add(k)}><Avatar kind={k} size={44} /><span>{KINDS[k].label}</span></button>{/each}</div>
    <div class="actions"><button class="btn" onclick={close}>Cancel</button></div>
  </div>
</div>
