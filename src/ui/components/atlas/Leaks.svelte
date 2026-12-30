<script lang="ts">
  // What's leaking: what someone outside can learn or misuse, each with how to close it.
  import { leakFinding } from "../../../core/atlas";
  import type { FindingRec } from "../../../core/project";
  import { atlas } from "../../atlas.svelte";
  import { app } from "../../state.svelte";
  import Icon from "../Icon.svelte";
  import Avatar from "./Avatar.svelte";
  import People from "./People.svelte";
  const order = ["critical", "high", "medium", "low", "info"];
  const found = $derived(app.project.findings.filter((f) => leakFinding(atlas.data, f) && f.status !== "false-positive" && f.status !== "accepted").sort((a, b) => order.indexOf(a.severity) - order.indexOf(b.severity)));
  const open = $derived(found.filter((f) => f.status === "open")), done = $derived(found.filter((f) => f.status === "fixed"));
  const seen = $derived(atlas.possible.filter((x) => x.leak));
  const total = $derived(open.length + seen.length);
  const item = (f: FindingRec) => atlas.about(f)[0];
</script>

<div class="titles"><h1>{total ? `${total} thing${total > 1 ? "s" : ""} to close` : "Nothing left to close"}</h1><span class="muted">What someone outside can learn or misuse about {app.project.client || "the company"}.{done.length ? ` ${done.length} of ${total + done.length} fixed.` : ""}</span></div>
<div class="claims">
  {#each open as f (f.id)}
    {@const n = item(f)}
    <div class="card claim"><div class="claim-h">{#if n}<Avatar kind={n.kind} size={36} />{/if}<div class="grow"><strong>{f.title}</strong><span class="muted small">{f.detail}</span></div><span class="badge sev-{f.severity}">{f.severity}</span></div>
      {#if f.fix}<div class="fixit"><strong>How to fix it</strong><span>{f.fix}</span></div>{/if}
      <label class="fixer"><span class="muted small">Who fixes it</span><People value={f.fixer} none="Nobody yet" onpick={(v) => atlas.finding(f.id, { fixer: v || undefined }, v ? `${atlas.name(v)} fixes this` : "Nobody assigned")} /></label>
      <div class="row-btns"><button class="btn sm primary" onclick={() => atlas.finding(f.id, { status: "fixed" }, "Marked as fixed")}><Icon name="check" size={15} /> Mark as fixed</button>{#if n}<button class="btn sm" onclick={() => atlas.open({ k: "item", id: n.id })}>See details</button>{/if}</div></div>
  {/each}
  {#each seen as x (x.id)}
    {@const n = atlas.get(x.item)}
    <div class="card claim"><div class="claim-h">{#if n}<Avatar kind={n.kind} size={36} />{/if}<div class="grow"><strong>{x.title}</strong><span class="muted small">{x.detail}</span></div><span class="badge sev-{x.severity}">{x.severity}</span></div>
      {#if x.fix}<div class="fixit"><strong>How to fix it</strong><span>{x.fix}</span></div>{/if}
      <div class="row-btns"><button class="btn sm primary" onclick={() => atlas.makeFinding(x)}><Icon name="plus" size={15} /> Add to Findings</button>{#if n}<button class="btn sm" onclick={() => atlas.open({ k: "item", id: n.id })}>See details</button>{/if}<button class="btn sm plain" onclick={() => atlas.dismiss(x.id, "Not an issue")}>Not an issue</button></div></div>
  {/each}
</div>
{#if done.length}<h2>Fixed</h2><div class="card flush">{#each done as f (f.id)}<div class="list-row"><Icon name="check" /><span class="txt"><strong>{f.title}</strong><span class="sub">Marked by you. The next check of findings tests it again.</span></span><button class="btn sm" onclick={() => atlas.finding(f.id, { status: "open" }, "Open again")}>Reopen</button></div>{/each}</div>{/if}
{#if !total && !done.length}<div class="empty"><span>Run Collect, Website security, and Domain and email to look for leaks.</span></div>{/if}
