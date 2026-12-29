<script lang="ts">
  import { app } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { remember } from "../history.svelte";
  import Past from "../components/Past.svelte";
  import Where from "./Where.svelte";
  interface Summary { query: string; kind: string; name: string; handle: string; status: string[]; events: [string, string][]; entities: [string, string][]; nameservers: string[]; country: string; range: string; raw: unknown }
  const kept = session(app.projectId, "rdap", () => ({
    q: "",
    busy: false,
    r: null as Summary | null,
  }));
  const hist = remember("rdap", kept, { inputs: ["q"], empty: { r: null }, show: (r: Summary) => ({ r }), go: go });
  const handed = app.take("rdap");
  if (handed) {
    // A target from another screen: the results of the one before it would be misleading.
    kept.q = handed;
    if (!kept.busy) kept.r = null;
  }
  async function go() {
    kept.busy = true;
    kept.r = await app.run<Summary>("rdap", { query: kept.q.trim() }, [], (x) => x.name || x.handle, { log: hist.log(kept.q.trim()) });
    kept.busy = false;
  }
</script>

<p class="muted">Registration data (RDAP, the modern whois) for a domain, an IP address or network, or an AS number.</p>
<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); go(); }}>
  <input class="field grow" placeholder="example.com, 203.0.113.7 or AS13335" bind:value={kept.q} aria-label="Query" />
  <button class="btn primary" disabled={kept.busy || !kept.q.trim()}>{#if kept.busy}<span class="spinner"></span>{/if} Look up</button>
  <Where tool="rdap" />
</form>
<Past tool="rdap" />
{#if kept.r}
  <div class="card">
    <dl class="kv">
      <dt>Name</dt><dd>{kept.r.name} <span class="muted">{kept.r.handle}</span></dd>
      {#if kept.r.range}<dt>Range</dt><dd class="mono">{kept.r.range}</dd>{/if}
      {#if kept.r.country}<dt>Country</dt><dd>{kept.r.country}</dd>{/if}
      {#if kept.r.status.length}<dt>Status</dt><dd>{kept.r.status.join(", ")}</dd>{/if}
      {#each kept.r.events as [what, when]}<dt>{what}</dt><dd>{when}</dd>{/each}
      {#each kept.r.entities as [role, who]}<dt>{role}</dt><dd>{who}</dd>{/each}
      {#if kept.r.nameservers.length}<dt>Name servers</dt><dd class="mono">{kept.r.nameservers.join(", ")}</dd>{/if}
    </dl>
  </div>
  <details><summary>Raw answer</summary><pre class="out">{JSON.stringify(kept.r.raw, null, 2)}</pre></details>
{/if}
