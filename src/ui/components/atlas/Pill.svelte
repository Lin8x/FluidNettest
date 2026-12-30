<script lang="ts">
  import { title, type Item } from "../../../core/atlas";
  import { atlas } from "../../atlas.svelte";
  import Avatar from "./Avatar.svelte";
  let { n, tail = "", onpick = (id: string) => atlas.open({ k: "item", id }) }: { n: Item; tail?: string; onpick?: (id: string) => void } = $props();
</script>

<button class="chip" onclick={() => onpick(n.id)}><Avatar kind={n.kind} size={20} /> {title(n)}{#if tail}&nbsp;<span class="muted">{tail}</span>{/if}</button>
