<script lang="ts">
  import { app } from "../state.svelte";
  import Where from "./Where.svelte";
  interface Summary { query: string; kind: string; name: string; handle: string; status: string[]; events: [string, string][]; entities: [string, string][]; nameservers: string[]; country: string; range: string; raw: unknown }
  let q = $state(app.take("rdap"));
  let busy = $state(false);
  let r = $state<Summary | null>(null);
  async function go() {
    busy = true;
    r = await app.run<Summary>("rdap", { query: q.trim() }, [], (x) => x.name || x.handle);
    busy = false;
  }
</script>

<p class="muted">Registration data (RDAP, the modern whois) for a domain, an IP address or network, or an AS number.</p>
<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); go(); }}>
  <input class="field grow" placeholder="example.com, 203.0.113.7 or AS13335" bind:value={q} aria-label="Query" />
  <button class="btn primary" disabled={busy || !q.trim()}>{#if busy}<span class="spinner"></span>{/if} Look up</button>
  <Where tool="rdap" />
</form>
{#if r}
  <div class="card">
    <dl class="kv">
      <dt>Name</dt><dd>{r.name} <span class="muted">{r.handle}</span></dd>
      {#if r.range}<dt>Range</dt><dd class="mono">{r.range}</dd>{/if}
      {#if r.country}<dt>Country</dt><dd>{r.country}</dd>{/if}
      {#if r.status.length}<dt>Status</dt><dd>{r.status.join(", ")}</dd>{/if}
      {#each r.events as [what, when]}<dt>{what}</dt><dd>{when}</dd>{/each}
      {#each r.entities as [role, who]}<dt>{role}</dt><dd>{who}</dd>{/each}
      {#if r.nameservers.length}<dt>Name servers</dt><dd class="mono">{r.nameservers.join(", ")}</dd>{/if}
    </dl>
  </div>
  <details><summary>Raw answer</summary><pre class="out">{JSON.stringify(r.raw, null, 2)}</pre></details>
{/if}
