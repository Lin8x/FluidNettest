<script lang="ts">
  import { app, type Check } from "../state.svelte";
  import Checks from "../components/Checks.svelte";
  import Where from "./Where.svelte";
  interface Cert { subject: string; issuer: string; names: string[]; not_before: string; not_after: string; days_left: number; key: string; signature: string; sha256: string; self_signed: boolean }
  interface Report { host: string; port: number; ip: string; protocol: string; cipher: string; alpn: string; tls12: boolean; tls13: boolean; trusted: boolean; trust_error: string; chain: Cert[]; checks: Check[] }
  const handed = app.take("tls").split(":");
  let host = $state(handed[0] ?? "");
  let port = $state(Number(handed[1]) || 443);
  let busy = $state(false);
  let r = $state<Report | null>(null);
  async function go() {
    busy = true;
    r = await app.run<Report>("tls", { host: host.trim(), port }, [host.trim()], (x) => `${x.protocol}, ${x.trusted ? "trusted" : "not trusted"}`);
    busy = false;
  }
</script>

<p class="muted">Reviews a TLS service: protocol versions, cipher, certificate chain, expiry and trust. Ports 25 and 587 use STARTTLS.</p>
<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); go(); }}>
  <input class="field grow" placeholder="example.com" bind:value={host} aria-label="Host" />
  <label class="muted">Port <input class="field" type="number" style="width:84px" bind:value={port} /></label>
  <button class="btn primary" disabled={busy || !host.trim()}>{#if busy}<span class="spinner"></span>{/if} Check TLS</button>
  <Where tool="tls" />
</form>
{#if r}
  <div class="card">
    <dl class="kv">
      <dt>Server</dt><dd class="mono">{r.host}:{r.port} ({r.ip})</dd>
      <dt>Protocol</dt><dd>{r.protocol} · TLS 1.3 {r.tls13 ? "yes" : "no"} · TLS 1.2 {r.tls12 ? "yes" : "no"}</dd>
      <dt>Cipher</dt><dd class="mono">{r.cipher}{r.alpn ? ` · ALPN ${r.alpn}` : ""}</dd>
    </dl>
  </div>
  <Checks checks={r.checks} target={`${r.host}:${r.port}`} tool="tls" evidence={JSON.stringify({ protocol: r.protocol, cipher: r.cipher, chain: r.chain }, null, 1)} />
  <h2>Certificate chain</h2>
  {#each r.chain as c, i}
    <div class="card">
      <dl class="kv">
        <dt>{i === 0 ? "Certificate" : `Issuer ${i}`}</dt><dd>{c.subject}</dd>
        <dt>Issued by</dt><dd>{c.issuer}</dd>
        {#if c.names.length}<dt>Names</dt><dd class="mono">{c.names.join(", ")}</dd>{/if}
        <dt>Valid</dt><dd>{c.not_before} to {c.not_after} ({c.days_left} days left)</dd>
        <dt>Key</dt><dd>{c.key} · {c.signature}</dd>
        <dt>SHA-256</dt><dd class="mono" style="font-size:11px">{c.sha256}</dd>
      </dl>
    </div>
  {/each}
{/if}
