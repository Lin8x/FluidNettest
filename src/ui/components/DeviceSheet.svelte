<script lang="ts">
  import { focusOnMount } from "../focus";
  // Name a device and write notes about it. Your name is used everywhere; the hostname stays
  // visible underneath.
  import { app } from "../state.svelte";
  import { displayName } from "../../core/devices";

  let { id, markKnown = false, focus = "name", onclose }: { id: string; markKnown?: boolean; focus?: "name" | "note"; onclose: () => void } = $props();
  const d = $derived((app.project.devices ?? []).find((x) => x.id === id));
  // svelte-ignore state_referenced_locally
  let label = $state(d?.label ?? "");
  // svelte-ignore state_referenced_locally
  let note = $state(d?.note ?? "");

  function save() {
    if (!d) return onclose();
    d.label = label.trim() || undefined;
    d.note = note.trim() || undefined;
    if (markKnown) {
      d.known = true;
      d.isNew = false;
    }
    app.touch();
    onclose();
  }
</script>

<div class="sheet-scrim" role="presentation" onclick={onclose}>
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <form class="sheet card" aria-labelledby="ds-t" onclick={(e) => e.stopPropagation()} onkeydown={(e) => e.key === "Escape" && onclose()} onsubmit={(e) => { e.preventDefault(); save(); }}>
    <h2 id="ds-t">{d?.label ? "Rename" : "Name"} {d ? displayName(d) : "device"}</h2>
    <label>Your name for it
      <input class="field" bind:value={label} placeholder={d?.hostname || d?.kind || "Living room TV"} use:focusOnMount={focus === "name"} />
    </label>
    {#if d?.hostname}<span class="muted small">Its hostname, <span class="mono">{d.hostname}</span>, stays visible underneath.</span>{/if}
    <label>Notes
      <textarea class="field" rows="4" bind:value={note} placeholder="Where it is, who uses it, what not to do" use:focusOnMount={focus === "note"}></textarea>
    </label>
    <div class="actions">
      <button type="button" class="btn" onclick={onclose}>Cancel</button>
      <button class="btn primary">{markKnown ? "Save and mark as known" : "Save"}</button>
    </div>
  </form>
</div>
