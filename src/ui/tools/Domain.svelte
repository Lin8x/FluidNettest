<script lang="ts">
  import { app, type Check } from "../state.svelte";
  import Checks from "../components/Checks.svelte";
  import Where from "./Where.svelte";
  interface Report { domain: string; mx: string[]; ns: string[]; spf: string | null; dmarc: string | null; dkim: string[]; mta_sts: string | null; tls_rpt: string | null; caa: string[]; dnssec: boolean; checks: Check[] }
  let domain = $state("");
  let busy = $state(false);
  let r = $state<Report | null>(null);
  async function go() {
    busy = true;
    r = await app.run<Report>("domain", { domain: domain.trim() }, [], (x) => `${x.checks.filter((c) => !["pass", "info"].includes(c.severity)).length} issues`);
    busy = false;
  }
</script>

<p class="muted">Checks a domain's email security (SPF, DKIM, DMARC, MTA-STS, TLS-RPT) and DNS (name servers, CAA, DNSSEC). These protect against spoofed mail from your domain.</p>
<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); go(); }}>
  <input class="field grow" placeholder="example.com" bind:value={domain} aria-label="Domain" />
  <button class="btn primary" disabled={busy || !domain.trim()}>{#if busy}<span class="spinner"></span>{/if} Check domain</button>
  <Where tool="domain" />
</form>
{#if r}
  <div class="card">
    <dl class="kv">
      <dt>MX</dt><dd class="mono">{r.mx.join(", ") || "none"}</dd>
      <dt>Name servers</dt><dd class="mono">{r.ns.join(", ")}</dd>
      <dt>SPF</dt><dd class="mono">{r.spf ?? "none"}</dd>
      <dt>DMARC</dt><dd class="mono">{r.dmarc ?? "none"}</dd>
      <dt>DKIM selectors</dt><dd class="mono">{r.dkim.join(", ") || "none found"}</dd>
    </dl>
  </div>
  <Checks checks={r.checks} target={r.domain} tool="domain" evidence={JSON.stringify({ mx: r.mx, spf: r.spf, dmarc: r.dmarc, dkim: r.dkim, caa: r.caa, dnssec: r.dnssec }, null, 1)} />
{/if}
