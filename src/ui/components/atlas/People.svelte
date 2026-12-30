<script lang="ts">
  // A drop-down of the people who still work there.
  import { staffOf } from "../../../core/atlas";
  import { atlas } from "../../atlas.svelte";
  let { value = "", none, label, cls = "field", id, except = [], onpick }: { value?: string; none: string; label?: string; cls?: string; id?: string; except?: string[]; onpick: (id: string) => void } = $props();
</script>

<select class={cls} {id} aria-label={label} {value} onchange={(e) => { onpick(e.currentTarget.value); e.currentTarget.value = value; }}>
  <option value="">{none}</option>
  {#each staffOf(atlas.data).filter((p) => (!p.gone && !except.includes(p.id)) || p.id === value) as p (p.id)}<option value={p.id}>{p.name || "No name yet"}</option>{/each}
</select>
