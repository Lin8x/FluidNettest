<script lang="ts">
  // A section's icon: a white glyph on a small colored squircle (see docs/icons.md). Toolbar and
  // action icons stay flat: use Icon for those.
  import { PATHS } from "./Icon.svelte";
  import { TILES, type TileColor } from "../icons";
  let { name, color = "blue", size = 34 }: { name: string; color?: TileColor; size?: number } = $props();
  const id = $props.id();
  const c = $derived(TILES[color] ?? TILES.blue);
</script>

<svg class="tile" width={size} height={size} viewBox="0 0 34 34" aria-hidden="true">
  <defs>
    <linearGradient id="{id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={c[0]} /><stop offset="1" stop-color={c[1]} /></linearGradient>
    <linearGradient id="{id}r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".65" /><stop offset=".5" stop-color="#fff" stop-opacity="0" /><stop offset="1" stop-color="#000" stop-opacity=".2" /></linearGradient>
  </defs>
  <path d="M21.88 0.5C25.23 0.5 26.9 0.5 28.7 1.07C30.67 1.78 32.22 3.33 32.93 5.3C33.5 7.1 33.5 8.77 33.5 12.12L33.5 21.88C33.5 25.23 33.5 26.9 32.93 28.7C32.22 30.67 30.67 32.22 28.7 32.93C26.9 33.5 25.23 33.5 21.88 33.5L12.12 33.5C8.77 33.5 7.1 33.5 5.3 32.93C3.33 32.22 1.78 30.67 1.07 28.7C0.5 26.9 0.5 25.23 0.5 21.88L0.5 12.12C0.5 8.77 0.5 7.1 1.07 5.3C1.78 3.33 3.33 1.78 5.3 1.07C7.1 0.5 8.77 0.5 12.12 0.5Z" fill="url(#{id}f)" stroke="url(#{id}r)" />
  <g transform="translate(6.2 6.2) scale(.9)" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.1">
    <path d={PATHS[name] ?? PATHS.info} stroke="#000" stroke-opacity=".22" transform="translate(0 1)" />
    <path d={PATHS[name] ?? PATHS.info} stroke="#fff" />
  </g>
</svg>

<style>
  .tile { flex: none; display: block; }
</style>
