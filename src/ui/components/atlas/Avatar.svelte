<script lang="ts">
  import { KINDS, type Kind } from "../../../core/kinds";
  import Mark from "./Mark.svelte";
  let { kind, size = 40 }: { kind: Kind; size?: number } = $props();
  // Every picture has its own color id: a shared one goes blank when the first picture using it is hidden.
  const id = $props.id();
  const c = $derived(KINDS[kind].colors);
</script>

<svg class="av" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
  <defs><linearGradient {id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={c[0]} /><stop offset="1" stop-color={c[1]} /></linearGradient></defs>
  <Mark {kind} x={24} y={24} fill={id} />
</svg>
