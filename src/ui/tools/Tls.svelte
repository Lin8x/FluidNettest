<script lang="ts">
  import { app, type Check } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { remember } from "../history.svelte";
  import Past from "../components/Past.svelte";
  import Checks from "../components/Checks.svelte";
  import Where from "./Where.svelte";
  interface Cert { subject: string; issuer: string; names: string[]; not_before: string; not_after: string; days_left: number; key: string; signature: string; sha256: string; self_signed: boolean }
  interface Report { host: string; port: number; ip: string; protocol: string; cipher: string; alpn: string; tls12: boolean; tls13: boolean; trusted: boolean; trust_error: string; chain: Cert[]; checks: Check[] }
  const kept = session(app.projectId, "tls", () => ({
    host: "",
    port: 443,
    busy: false,
    r: null as Report | null,
  }));
  const hist = remember("tls", kept, { inputs: ["host", "port"], empty: { r: null }, show: (r: Report) => ({ r }), go: go });
  const handed = app.take("tls").split(":");
  if (handed[0]) {
    // A target from another screen: the results of the one before it would be misleading.
    kept.host = handed[0];
    kept.port = Number(handed[1]) || 443;
    if (!kept.busy) kept.r = null;
  }
  async function go() {
    kept.busy = true;
    kept.r = await app.run<Report>("tls", { host: kept.host.trim(), port: kept.port }, [kept.host.trim()], (x) => `${x.protocol}, ${x.trusted ? "trusted" : "not trusted"}`, { log: hist.log(`${kept.host.trim()}:${kept.port}`) });
    kept.busy = false;
  }
</script>

<p class="muted">Reviews a TLS service: protocol versions, cipher, certificate chain, expiry and trust. Ports 25 and 587 use STARTTLS.</p>
<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); go(); }}>
  <input class="field grow" placeholder="example.com" bind:value={kept.host} aria-label="Host" />
  <label class="muted">Port <input class="field" type="number" style="width:84px" bind:value={kept.port} /></label>
  <button class="btn primary" disabled={kept.busy || !kept.host.trim()}>{#if kept.busy}<span class="spinner"></span>{/if} Check TLS</button>
  <Where tool="tls" />
</form>
<Past tool="tls" />
{#if kept.r}
  <div class="card">
    <dl class="kv">
      <dt>Server</dt><dd class="mono">{kept.r.host}:{kept.r.port} ({kept.r.ip})</dd>
      <dt>Protocol</dt><dd>{kept.r.protocol} · TLS 1.3 {kept.r.tls13 ? "yes" : "no"} · TLS 1.2 {kept.r.tls12 ? "yes" : "no"}</dd>
      <dt>Cipher</dt><dd class="mono">{kept.r.cipher}{kept.r.alpn ? ` · ALPN ${kept.r.alpn}` : ""}</dd>
    </dl>
  </div>
  <Checks checks={kept.r.checks} target={`${kept.r.host}:${kept.r.port}`} tool="tls" evidence={JSON.stringify({ protocol: kept.r.protocol, cipher: kept.r.cipher, chain: kept.r.chain }, null, 1)} />
  <h2>Certificate chain</h2>
  {#each kept.r.chain as c, i}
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
