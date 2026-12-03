<script lang="ts">
  import { app } from "../state.svelte";
  import Where from "./Where.svelte";
  interface Answer { name: string; type: string; ms: number; error?: string; records: { name: string; type: string; ttl: number; data: string }[] }
  const TYPES = ["A", "AAAA", "CNAME", "MX", "NS", "TXT", "SOA", "CAA", "SRV", "PTR", "DS", "DNSKEY", "HTTPS"];
  let name = $state(app.take("dns"));
  let types = $state<string[]>(["A", "AAAA", "MX", "TXT", "NS"]);
  let server = $state("system");
  let custom = $state("");
  let busy = $state(false);
  let rows = $state<Answer[] | null>(null);
  async function go() {
    busy = true;
    const s = server === "ip" ? { ip: custom.trim() } : server;
    rows = await app.run<Answer[]>("dns", { name: name.trim(), types, server: s }, [], (r) => `${r.reduce((n, a) => n + a.records.length, 0)} records`);
    busy = false;
  }
  function toggle(t: string) { types = types.includes(t) ? types.filter((x) => x !== t) : [...types, t]; }
</script>

<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); go(); }}>
  <input class="field grow" placeholder="example.com or an IP for PTR" bind:value={name} aria-label="Name" />
  <select class="field" bind:value={server} aria-label="Resolver">
    <option value="system">System resolver</option>
    <option value="cloudflare-https">Cloudflare (DNS over HTTPS)</option>
    <option value="google-https">Google (DNS over HTTPS)</option>
    <option value="quad9-https">Quad9 (DNS over HTTPS)</option>
    <option value="cloudflare-tls">Cloudflare (DNS over TLS)</option>
    <option value="quad9-tls">Quad9 (DNS over TLS)</option>
    <option value="ip">Another server…</option>
  </select>
  {#if server === "ip"}<input class="field" style="width:160px" placeholder="192.168.1.1" bind:value={custom} aria-label="DNS server" />{/if}
  <button class="btn primary" disabled={busy || !name.trim() || !types.length}>{#if busy}<span class="spinner"></span>{/if} Look up</button>
  <Where tool="dns" />
</form>
<div class="tabs" role="group" aria-label="Record types">
  {#each TYPES as t}<button type="button" class:on={types.includes(t)} aria-pressed={types.includes(t)} onclick={() => toggle(t)}>{t}</button>{/each}
</div>
{#if rows}
  {#each rows as a}
    <div class="card">
      <div class="toolbar-row"><strong>{a.type}</strong><span class="muted">{a.ms} ms</span>{#if a.error}<span class="badge sev-medium">error</span> <span class="muted">{a.error}</span>{/if}</div>
      {#if a.records.length}
        <table class="list"><tbody>{#each a.records as r}<tr><td class="mono">{r.name}</td><td>{r.type}</td><td class="muted">{r.ttl}s</td><td class="mono" style="word-break:break-all">{r.data}</td></tr>{/each}</tbody></table>
      {:else if !a.error}<div class="muted">No {a.type} records.</div>{/if}
    </div>
  {/each}
{/if}
