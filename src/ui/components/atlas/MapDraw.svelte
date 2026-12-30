<script lang="ts" module>
  export const clip = (s: string, n = 16) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
  /** The two lines under an item. An account is known by where it is, so that comes first. */
  export function names(n: Item): [string, string] {
    if (n.kind === "account" && n.sub) return [n.sub.split(",")[0], n.name];
    return [title(n), n.ip && n.ip !== title(n) ? n.ip : (n.sub ?? "")];
  }
  export const noteLines = (t: string) => ((t || "Note").match(/.{1,20}(\s|$)|\S{1,20}/g) ?? ["Note"]).map((x) => x.trim());
</script>

<script lang="ts">
  // Draws the map: groups, lines, items. The Map adds moving and editing on top; Overview shows
  // it small and still.
  import { title, type Item, type Rel } from "../../../core/atlas";
  import { kindName } from "../../../core/atlas";
  import { KINDS } from "../../../core/kinds";
  import { curve, type MapLayout } from "../../../core/maplayout";
  import { PATHS } from "../Icon.svelte";
  import Mark from "./Mark.svelte";

  let { L, nodes, links = [], sel = null, focus = null, problems = true, still = false, drop = null, allLinks = false }: { L: MapLayout; nodes: Item[]; links?: Rel[]; sel?: string | null; focus?: Set<string> | null; problems?: boolean; still?: boolean; drop?: string | null; allLinks?: boolean } = $props();
  const uid = $props.id();
  const kinds = $derived([...new Set(nodes.map((n) => n.kind))]);
  const shown = $derived(nodes.filter((n) => L.pos[n.id]));
  const dim = (ids: string[]) => !!focus && !ids.every((i) => focus!.has(i));
  const cross = $derived(links.flatMap((l) => {
    const c = curve(L, nodes, l.a, l.b);
    return c ? [{ l, c }] : [];
  }));
  // With many lines the labels would cover each other; the details panel lists them.
  const tagged = $derived(cross.filter(({ l }) => sel === `k:${l.id}` || (cross.length <= 5 && (!allLinks || sel === l.a || sel === l.b))));
</script>

<defs>{#each kinds as k (k)}<linearGradient id="{uid}-{k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={KINDS[k].colors[0]} /><stop offset="1" stop-color={KINDS[k].colors[1]} /></linearGradient>{/each}</defs>
{#each L.boxes as b (b.key)}
  <g class="gbox" class:on={sel === b.key} class:dim={!!focus && !b.ids.some((i) => focus!.has(i))} data-g={b.key}><rect class="bg" x={b.x} y={b.y} width={b.w} height={b.h} rx="16" /><rect class="grip" data-grip="1" x={b.x} y={b.y} width={b.w} height="28" rx="14" /><text x={b.x + 14} y={b.y + 19}>{clip(b.label, Math.floor((b.w - 20) / 7))}</text></g>
{/each}
{#each L.lines as l (l.sel)}
  <g class="ln {l.how}" class:own={l.own} class:on={sel === l.sel} class:dim={!!focus && !(focus.has(l.a) && l.ids.some((i) => focus!.has(i)))} data-l={l.sel}><path class="hit" d={l.d} /><path d={l.d} /></g>
{/each}
{#each cross as { l, c } (l.id)}
  <g class="ln cross {l.how}" class:own={l.own} class:on={sel === `k:${l.id}`} data-l="k:{l.id}"><path class="hit" d={c.d} /><path d={c.d} /></g>
{/each}
{#each shown as n (n.id)}
  {@const p = L.pos[n.id]}
  {@const on = sel === n.id}
  {#if n.kind === "note"}
    {@const lines = noteLines(n.name)}
    <g class="nd note" class:on class:dim={dim([n.id])} data-n={n.id} tabindex={still ? -1 : 0} role="button" aria-label="Note: {n.name}"><rect x={p.x - 66} y={p.y - 22} width="132" height={lines.length * 16 + 18} rx="8" />{#each lines as t, i (i)}<text x={p.x} y={p.y - 2 + i * 16}>{t}</text>{/each}</g>
  {:else}
    {@const [name, sub] = names(n)}
    <g class="nd" class:on class:lead={n.lead || n.gone} class:drop={drop === n.id} class:dim={dim([n.id])} data-n={n.id} tabindex={still ? -1 : 0} role="button" aria-label="{title(n)}, {kindName(n)}{n.problems.length ? `, ${n.problems.length} problem${n.problems.length > 1 ? 's' : ''}` : ''}">
      <circle class="ring" cx={p.x} cy={p.y} r="28" /><Mark kind={n.kind} x={p.x} y={p.y} fill="{uid}-{n.kind}" />
      <text x={p.x} y={p.y + 39}>{clip(name, 15)}</text><text class="s" x={p.x} y={p.y + 53}>{clip(sub, 18)}</text>
      {#if problems && n.problems.length}<g class="bad {n.problems[0].sev}"><circle cx={p.x + 19} cy={p.y - 18} r="9.5" /><text x={p.x + 19} y={p.y - 14}>{n.problems.length}</text></g>{/if}
      {#if n.mine}<g class="mine"><circle cx={p.x - 19} cy={p.y - 18} r="8.5" /><path transform="translate({p.x - 24.5} {p.y - 23.5}) scale(.46)" d={PATHS.edit} /></g>{/if}
      {#if n.isNew}<g class="new"><rect x={p.x - 16} y={p.y - 36} width="32" height="15" rx="7.5" /><text x={p.x} y={p.y - 25}>New</text></g>{/if}
    </g>
  {/if}
{/each}
{#each tagged as { l, c } (l.id)}{@const w = l.label.length * 6.4 + 16}<g class="tag" data-l="k:{l.id}"><rect x={c.m[0] - w / 2} y={c.m[1] - 11} width={w} height="22" rx="11" /><text x={c.m[0]} y={c.m[1] + 4}>{l.label}</text></g>{/each}
