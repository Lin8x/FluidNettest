<script lang="ts">
  // Timeline: what was found, what changed and what went wrong, newest first.
  import { title } from "../../../core/atlas";
  import { story, type Story } from "../../../core/story";
  import { atlas } from "../../atlas.svelte";
  import { session } from "../../kept.svelte";
  import { openHistoryRun } from "../../knowledge.svelte";
  import { app } from "../../state.svelte";
  import Icon from "../Icon.svelte";
  import Avatar from "./Avatar.svelte";
  const s = $derived(atlas.s), k = session(app.projectId, "timeline", () => ({ n: 60 }));
  const KINDS = [["all", "All"], ["found", "Found"], ["changed", "Changed"], ["bad", "Problems"], ["traffic", "Traffic"], ["you", "By you"]];
  const all = $derived(story(app.project, atlas.data, atlas.about, atlas.trafficItem, atlas.possible));
  const shown = $derived(all.filter((e) => s.tkind === "all" || e.kind === s.tkind));
  const dayName = (t: number) => {
    const d = new Date(t).toDateString(), y = new Date();
    y.setDate(y.getDate() - 1);
    return d === new Date().toDateString() ? "Today" : d === y.toDateString() ? "Yesterday" : new Date(t).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
  };
  const days = $derived.by(() => {
    const m = new Map<string, Story[]>();
    for (const e of shown.slice(0, k.n)) {
      const d = e.when ? "Earlier, from dates inside what was found" : dayName(e.at);
      m.set(d, [...(m.get(d) ?? []), e]);
    }
    return [...m];
  });
  const month = (w: string) => (/^\d{4}-\d{2}$/.test(w) ? new Date(`${w}-01T00:00:00`).toLocaleDateString("en-GB", { month: "short", year: "numeric" }) : w);
</script>

<div class="page"><div class="titles"><h1>Timeline</h1><span class="muted">What was found, what changed and what went wrong, newest first.</span></div>
  <div class="chips scroll-x">{#each KINDS as [v, l] (v)}<button class="chip" class:on={s.tkind === v} onclick={() => (s.tkind = v)}>{l} <span class="muted">{v === "all" ? all.length : all.filter((e) => e.kind === v).length}</span></button>{/each}</div>
  {#each days as [d, es] (d)}
    <h2>{d}</h2>
    <ol class="tline">{#each es as e (e.id)}
      <li class="{e.kind}{e.sev ? ` s-${e.sev}` : ''}"><span class="t-when">{e.when ? month(e.when) : new Date(e.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</span><span class="t-dot"><Icon name={e.icon} size={17} /></span><div class="card t-card"><div class="t-h"><strong class="grow">{e.title}</strong>{#if e.sev}<span class="badge sev-{e.sev}">{e.sev}</span>{:else if e.kind === "changed"}<span class="tocheck">Changed</span>{/if}</div>{#if e.sub}<span class="muted small">{e.sub}</span>{/if}
        <div class="chips">{#each e.items.slice(0, 4) as n (n.id)}<button class="chip" onclick={() => atlas.select(n.id)}><Avatar kind={n.kind} size={20} /> {title(n)}</button>{/each}{#if e.items.length > 4}<span class="muted small t-more">and {e.items.length - 4} more</span>{/if}
          {#if e.run}<button class="btn sm plain" onclick={() => openHistoryRun(e.run!.id, e.run!.tool, e.run!.target)}>Open the results</button>{:else if e.finding}<button class="btn sm plain" onclick={() => atlas.toFinding(e.finding!)}>Open the finding</button>{:else if e.traffic}<button class="btn sm plain" onclick={() => atlas.open({ k: "traffic", id: e.traffic })}>Look at it</button>{/if}</div></div></li>
    {/each}</ol>
  {:else}<div class="empty"><strong>Nothing here yet</strong><button class="btn" onclick={() => (s.tkind = "all")}>Show all</button></div>{/each}
  {#if shown.length > k.n}<button class="btn" onclick={() => (k.n += 100)}>Show older</button>{/if}
</div>
