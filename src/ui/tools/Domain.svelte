<script lang="ts">
  import { app, type Check } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { remember } from "../history.svelte";
  import Past from "../components/Past.svelte";
  import Checks from "../components/Checks.svelte";
  import Where from "./Where.svelte";
  interface Report { domain: string; mx: string[]; ns: string[]; spf: string | null; dmarc: string | null; dkim: string[]; mta_sts: string | null; tls_rpt: string | null; caa: string[]; dnssec: boolean; checks: Check[] }
  const kept = session(app.projectId, "domain", () => ({
    domain: "",
    busy: false,
    r: null as Report | null,
  }));
  const hist = remember("domain", kept, { inputs: ["domain"], empty: { r: null }, show: (r: Report) => ({ r }), go: go });
  async function go() {
    kept.busy = true;
    kept.r = await app.run<Report>("domain", { domain: kept.domain.trim() }, [], (x) => `${x.checks.filter((c) => !["pass", "info"].includes(c.severity)).length} issues`, { log: hist.log(kept.domain.trim()) });
    kept.busy = false;
  }
</script>

<p class="muted">Checks a domain's email security (SPF, DKIM, DMARC, MTA-STS, TLS-RPT) and DNS (name servers, CAA, DNSSEC). These protect against spoofed mail from your domain.</p>
<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); go(); }}>
  <input class="field grow" placeholder="example.com" bind:value={kept.domain} aria-label="Domain" />
  <button class="btn primary" disabled={kept.busy || !kept.domain.trim()}>{#if kept.busy}<span class="spinner"></span>{/if} Check domain</button>
  <Where tool="domain" />
</form>
<Past tool="domain" />
{#if kept.r}
  <div class="card">
    <dl class="kv">
      <dt>MX</dt><dd class="mono">{kept.r.mx.join(", ") || "none"}</dd>
      <dt>Name servers</dt><dd class="mono">{kept.r.ns.join(", ")}</dd>
      <dt>SPF</dt><dd class="mono">{kept.r.spf ?? "none"}</dd>
      <dt>DMARC</dt><dd class="mono">{kept.r.dmarc ?? "none"}</dd>
      <dt>DKIM selectors</dt><dd class="mono">{kept.r.dkim.join(", ") || "none found"}</dd>
    </dl>
  </div>
  <Checks checks={kept.r.checks} target={kept.r.domain} tool="domain" evidence={JSON.stringify({ mx: kept.r.mx, spf: kept.r.spf, dmarc: kept.r.dmarc, dkim: kept.r.dkim, caa: kept.r.caa, dnssec: kept.r.dnssec }, null, 1)} />
{/if}
