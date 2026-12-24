<script lang="ts">
  // A device's picture on a round tile, or a plain glyph when its kind is unknown.
  import type { DeviceRec } from "../../core/project";
  import { TILES, deviceArt } from "../icons";
  import Icon from "./Icon.svelte";
  let { device, size = 40 }: { device: Pick<DeviceRec, "kind">; size?: number } = $props();
  const a = $derived(deviceArt(device));
  const c = $derived(TILES[a?.color ?? "gray"]);
</script>

<span class="avatar" style="width:{size}px; height:{size}px; background:linear-gradient({c[0]}, {c[1]})" aria-hidden="true">
  {#if a}<img src="./art/{a.art}.svg" alt="" width={Math.round(size * 0.9)} height={Math.round(size * 0.9)} />{:else}<Icon name="network" size={Math.round(size * 0.5)} />{/if}
</span>

<style>
  .avatar { flex: none; display: grid; place-items: center; border-radius: 50%; color: #fff; }
</style>
