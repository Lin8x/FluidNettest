<script lang="ts" module>
  // The icons are in icon-paths.ts.
  import { PATHS as P } from "../icon-paths";
  export const ICONS = Object.keys(P);
  export { PATHS } from "../icon-paths";
</script>

<script lang="ts">
  let { name, size = 18, stroke = 1.7, fill = false }: { name: string; size?: number; stroke?: number; fill?: boolean } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? "currentColor" : "none"} stroke="currentColor" stroke-width={stroke} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none">
  <path d={P[name] ?? P.info} />
</svg>
