<script lang="ts">
  // To check: every assumed connection as a yes or no question, by area.
  import { claimsFor, title, type Claim, type Item } from "../../../core/atlas";
  import { AREAS } from "../../../core/kinds";
  import { atlas } from "../../atlas.svelte";
  import Icon from "../Icon.svelte";
  import Avatar from "./Avatar.svelte";
  let { of }: { of?: string } = $props();
  const about = $derived(atlas.get(of));
  const list = $derived(about ? claimsFor(atlas.claims, about.id) : atlas.claims);
  const net = (c: Claim) => c.id.startsWith("n:");
  const pair = (c: Claim) => (net(c) ? [c.items[0], atlas.get(c.id.slice(2))] : c.ids.slice(0, 2).map(atlas.get)).filter((x): x is Item => !!x);
</script>

<div class="titles"><h1>{list.length ? `${list.length} thing${list.length === 1 ? "" : "s"} to check` : "Nothing left to check"}</h1><span class="muted">{about ? `About ${title(about)}. ` : ""}People, files and devices themselves are real finds. Only how they're connected can be assumed.</span></div>
<div class="card meaning"><div><span class="how sure">Confirmed</span><p>Something shows it directly, such as the team page naming someone's boss, or you said so.</p></div><div><span class="how guess">Assumed</span><p>The app worked it out from a clue, such as a file's author name looking like a colleague's. It could be wrong.</p></div></div>
{#each AREAS as a (a.id)}
  {@const cs = list.filter((c) => c.area === a.id)}
  {#if cs.length}
    <h2>{a.label}</h2>
    <div class="claims">
      {#each cs as c (c.id)}
        <div class="card claim">
          <div class="claim-h"><span class="pair">{#each pair(c) as n (n.id)}<Avatar kind={n.kind} size={36} />{/each}</span><div class="grow"><strong>{c.q}</strong><span class="muted small">{c.why}</span>{#if c.names}<span class="muted small">{c.names}</span>{/if}</div></div>
          <div class="row-btns"><button class="btn sm primary" onclick={() => atlas.claimYes(c)}><Icon name="check" size={15} /> Yes</button>
            {#if net(c)}<button class="btn sm" onclick={() => { atlas.s.locked = false; atlas.onMap(c.items[0].id); }}>No, fix it on the map</button>{:else}<button class="btn sm" onclick={() => atlas.claimNo(c)}>No</button>{/if}
            <button class="btn sm plain" onclick={() => atlas.dismiss(`q:${c.id}`, "Left as assumed")}>Not sure</button></div>
        </div>
      {/each}
    </div>
  {/if}
{/each}
{#if about && atlas.claims.length > list.length}<button class="btn" onclick={() => atlas.swap({ k: "check" })}>See all {atlas.claims.length}</button>{/if}
{#if !list.length}<div class="row-btns"><button class="btn primary" onclick={() => atlas.back()}>Done</button></div>{/if}
