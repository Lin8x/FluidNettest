<script lang="ts">
  // One item in a list: its picture, name, what matters most about it and which tools found it.
  import { factsOf, kindName, title, worst, type Item } from "../../../core/atlas";
  import { layerOf } from "../../../core/kinds";
  import { atlas, toolIcon, toolLabel } from "../../atlas.svelte";
  import Icon from "../Icon.svelte";
  import Avatar from "./Avatar.svelte";

  let { n, slim = false, onpick = (id: string) => atlas.select(id) }: { n: Item; slim?: boolean; onpick?: (id: string) => void } = $props();
  const w = $derived(worst(n));
  const tools = $derived([...new Set(n.from.map((f) => f.tool))]);
  const info = $derived.by(() => {
    const f = Object.fromEntries(factsOf(n).map(([k, v]) => [k, v[0].v]));
    const more = slim ? "" : f["Open ports"] || (f.Role && layerOf(n.kind) === "net" ? f.Role : f["Email protection"] || f.Grade || (f["Made on"] && `Made on ${f["Made on"]}`));
    return [n.ip !== title(n) ? n.ip : "", f.Maker || n.sub, more].filter(Boolean).join(" · ") || kindName(n);
  });
</script>

<button class="list-row" class:slim class:sel={atlas.s.sel === n.id} onclick={() => onpick(n.id)}>
  <Avatar kind={n.kind} size={slim ? 32 : 40} />
  <span class="txt"><strong>{title(n)}</strong><span class="sub">{info}</span></span>
  {#if !slim && tools.length}<span class="srcs" title="Found by {tools.map(toolLabel).join(', ')}">{#each tools.slice(0, 4) as t (t)}<i><Icon name={toolIcon(t)} size={13} /></i>{/each}{#if tools.length > 4}<b>+{tools.length - 4}</b>{/if}</span>{/if}
  {#if w}<span class="badge sev-{w}">{n.problems.length} {w}</span>{/if}
  {#if n.lead}<span class="tocheck">Lead</span>{/if}
  {#if n.gone}<span class="tocheck">Left</span>{/if}
  {#if n.isNew}<span class="badge newb">New</span>{/if}
  <Icon name="chevronRight" size={16} />
</button>
