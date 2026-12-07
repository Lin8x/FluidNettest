<script lang="ts">
  // A QR code, always dark on white so cameras read it in either theme.
  import { qrPath } from "../../core/pairlink";
  let { text, size = 196, label = "QR code" }: { text: string; size?: number; label?: string } = $props();
  const q = $derived(qrPath(text));
</script>

<svg class="qr" width={size} height={size} viewBox="0 0 {q.size} {q.size}" role="img" aria-label={label} shape-rendering="crispEdges">
  <rect width={q.size} height={q.size} fill="#fff" />
  <path d={q.d} fill="#000" />
</svg>

<style>
  .qr { border-radius: 10px; box-shadow: var(--shadow-sm); align-self: center; }
</style>
