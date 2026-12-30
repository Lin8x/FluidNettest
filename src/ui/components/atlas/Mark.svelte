<script lang="ts">
  // An item's picture, drawn inside an SVG. `fill` names the gradient of its kind.
  import { KINDS, type Kind } from "../../../core/kinds";
  import { PATHS } from "../Icon.svelte";
  let { kind, x, y, r = 24, fill }: { kind: Kind; x: number; y: number; r?: number; fill: string } = $props();
  const k = $derived(KINDS[kind]);
</script>

<circle cx={x} cy={y} {r} fill="url(#{fill})" />
{#if k.art}<image href="./art/{k.art}.svg" x={x - r * 0.9} y={y - r * 0.9} width={r * 1.8} height={r * 1.8} />
{:else}<path class="glyph" transform="translate({x - r * 0.54} {y - r * 0.54}) scale({r * 0.045})" d={PATHS[k.icon] ?? PATHS.info} />{/if}
