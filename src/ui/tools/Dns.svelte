<script lang="ts">
  import { app } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { remember } from "../history.svelte";
  import Past from "../components/Past.svelte";
  import Where from "./Where.svelte";
  interface Answer { name: string; type: string; ms: number; error?: string; records: { name: string; type: string; ttl: number; data: string }[] }
  const TYPES = ["A", "AAAA", "CNAME", "MX", "NS", "TXT", "SOA", "CAA", "SRV", "PTR", "DS", "DNSKEY", "HTTPS"];
  const kept = session(app.projectId, "dns", () => ({
    name: "",
    types: ["A", "AAAA", "MX", "TXT", "NS"] as string[],
    server: "system",
    custom: "",
    busy: false,
    rows: null as Answer[] | null,
  }));
  const hist = remember("dns", kept, { inputs: ["name", "types", "server", "custom"], empty: { rows: null }, show: (rows: Answer[]) => ({ rows }), go: go });
  const handed = app.take("dns");
  if (handed) {
    // A target from another screen: the results of the one before it would be misleading.
    kept.name = handed;
    if (!kept.busy) kept.rows = null;
  }
  async function go() {
    kept.busy = true;
    const s = kept.server === "ip" ? { ip: kept.custom.trim() } : kept.server;
    kept.rows = await app.run<Answer[]>("dns", { name: kept.name.trim(), types: kept.types, server: s }, [], (r) => ((n) => `${n} record${n === 1 ? "" : "s"}`)(r.reduce((n, a) => n + a.records.length, 0)), { log: hist.log(kept.name.trim()) });
    kept.busy = false;
  }
  function toggle(t: string) { kept.types = kept.types.includes(t) ? kept.types.filter((x) => x !== t) : [...kept.types, t]; }
</script>

<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); go(); }}>
  <input class="field grow" placeholder="example.com or an IP for PTR" bind:value={kept.name} aria-label="Name" />
  <select class="field" bind:value={kept.server} aria-label="Resolver">
    <option value="system">System resolver</option>
    <option value="cloudflare-https">Cloudflare (DNS over HTTPS)</option>
    <option value="google-https">Google (DNS over HTTPS)</option>
    <option value="quad9-https">Quad9 (DNS over HTTPS)</option>
    <option value="cloudflare-tls">Cloudflare (DNS over TLS)</option>
    <option value="quad9-tls">Quad9 (DNS over TLS)</option>
    <option value="ip">Another server…</option>
  </select>
  {#if kept.server === "ip"}<input class="field" style="width:160px" placeholder="192.168.1.1" bind:value={kept.custom} aria-label="DNS server" />{/if}
  <button class="btn primary" disabled={kept.busy || !kept.name.trim() || !kept.types.length}>{#if kept.busy}<span class="spinner"></span>{/if} Look up</button>
  <Where tool="dns" />
</form>
<div class="tabs" role="group" aria-label="Record types">
  {#each TYPES as t}<button type="button" class:on={kept.types.includes(t)} aria-pressed={kept.types.includes(t)} onclick={() => toggle(t)}>{t}</button>{/each}
</div>
<Past tool="dns" />
{#if kept.rows}
  {#each kept.rows as a}
    <div class="card">
      <div class="toolbar-row"><strong>{a.type}</strong><span class="muted">{a.ms} ms</span>{#if a.error}<span class="badge sev-medium">error</span> <span class="muted">{a.error}</span>{/if}</div>
      {#if a.records.length}
        <table class="list"><tbody>{#each a.records as r}<tr><td class="mono">{r.name}</td><td>{r.type}</td><td class="muted">{r.ttl}s</td><td class="mono" style="word-break:break-all">{r.data}</td></tr>{/each}</tbody></table>
      {:else if !a.error}<div class="muted">No {a.type} records.</div>{/if}
    </div>
  {/each}
{/if}
