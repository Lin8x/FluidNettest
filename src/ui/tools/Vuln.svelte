<script lang="ts">
  import { app } from "../state.svelte";
  import Where from "./Where.svelte";
  import Icon from "../components/Icon.svelte";
  import { runTool } from "../../core/api";
  interface Match { host: string; port: number; product: string; version: string; cve: string; title: string; cvss: number; severity: string; kev: boolean; note: string }
  interface Nvd { cve: string; text: string; cvss: number | null; severity: string; published: string }
  // Banners from scans in this session, and the services saved on the project's devices.
  const services = $derived([
    ...app.scans.flatMap((s) => s.rows.filter((p) => p.banner).map((p) => ({ host: p.ip || p.host, port: p.port, banner: p.banner! }))),
    ...(app.project.devices ?? []).flatMap((d) => (d.services ?? []).map((s) => ({ host: d.ip, port: 0, banner: s }))),
  ]);
  let manual = $state("");
  let busy = $state(false);
  let matches = $state<Match[] | null>(null);
  let rules = $state(0);
  let product = $state("openssh");
  let version = $state("");
  let nvd = $state<Nvd[] | null>(null);
  let nvdBusy = $state(false);
  async function go() {
    busy = true;
    const list = [...services, ...manual.split("\n").filter((l) => l.trim()).map((l) => ({ host: "typed", port: 0, banner: l }))];
    const r = await app.run<{ matches: Match[]; rules: number }>("vuln_match", { services: list }, [], (x) => `${x.matches.length} matches`);
    if (r) {
      matches = r.matches;
      rules = r.rules;
    }
    busy = false;
  }
  async function lookup() {
    nvdBusy = true;
    try {
      nvd = await runTool<Nvd[]>("vuln_nvd", { product, version: version.trim() });
    } catch (e) {
      app.toast(e instanceof Error ? e.message : String(e), "error");
    }
    nvdBusy = false;
  }
  async function addFindings() {
    for (const m of matches ?? [])
      await app.addFinding({ id: `cve.${m.cve}`, title: `${m.cve}: ${m.title}`, severity: m.severity as "high", detail: `${m.product} ${m.version} on ${m.host}${m.port ? `:${m.port}` : ""}. CVSS ${m.cvss}${m.kev ? ", known to be exploited (CISA KEV)" : ""}. ${m.note}`, fix: `Update ${m.product}.` }, `${m.host}${m.port ? `:${m.port}` : ""}`, "vuln_match", `${m.product} ${m.version}`);
    app.toast(`Added ${matches?.length} findings`, "success");
  }
</script>

<p class="muted">Reads product versions from service banners (your scans, the project's devices, or text you paste) and matches them to known vulnerabilities. The built-in list of often-exploited ones works offline; look a version up in the NVD for everything else.</p>
<div class="card">
  <p class="small muted" style="margin:0 0 6px">{services.length} banners from this project and its scans. Add more, one per line:</p>
  <textarea class="field" rows="3" placeholder="SSH-2.0-OpenSSH_8.2p1 Ubuntu&#10;Server: Apache/2.4.49 (Unix)" bind:value={manual}></textarea>
  <div class="toolbar-row" style="margin-top:8px"><button class="btn primary" onclick={go} disabled={busy || (!services.length && !manual.trim())}>{#if busy}<span class="spinner"></span>{/if} Check versions</button><Where tool="vuln_match" /></div>
</div>
{#if matches}
  <div class="sec-head"><h2>{matches.length ? `${matches.length} known vulnerabilities` : "No known vulnerabilities matched"}</h2>{#if matches.length}<button class="btn sm" onclick={addFindings}><Icon name="plus" size={15} /> Add to findings</button>{/if}</div>
  {#if matches.length}
    <div class="card flush">
      {#each matches as m (m.host + m.port + m.cve)}
        <div class="list-row top"><span class="badge sev-{m.severity}">{m.cvss}</span><span class="grow"><strong>{m.cve}</strong>{#if m.kev} <span class="chip mini risk">exploited</span>{/if}<br /><span class="small">{m.title}</span><br /><span class="muted small">{m.product} {m.version} · {m.host}{m.port ? `:${m.port}` : ""}{m.note ? ` · ${m.note}` : ""}</span></span></div>
      {/each}
    </div>
  {/if}
  <p class="muted small">The built-in list has {rules} entries. Distributions often fix a vulnerability without changing the version number, so check the installed package before acting.</p>
{/if}
<h2>Look up in the NVD</h2>
<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); lookup(); }}>
  <select class="field" bind:value={product} aria-label="Product">
    {#each [["openssh", "OpenSSH"], ["nginx", "nginx"], ["apache", "Apache httpd"], ["openssl", "OpenSSL"], ["php", "PHP"], ["lighttpd", "lighttpd"], ["iis", "Microsoft IIS"], ["dropbear", "Dropbear SSH"], ["vsftpd", "vsftpd"], ["proftpd", "ProFTPD"], ["exim", "Exim"]] as [v, l] (v)}<option value={v}>{l}</option>{/each}
  </select>
  <input class="field" style="width:120px" placeholder="Version" bind:value={version} aria-label="Version" />
  <button class="btn" disabled={nvdBusy || !version.trim()}>{#if nvdBusy}<span class="spinner"></span>{/if} Look up</button>
</form>
{#if nvd}
  <div class="card flush">
    {#each nvd.slice(0, 60) as n (n.cve)}<div class="list-row top"><span class="badge sev-{n.severity || 'info'}">{n.cvss ?? "?"}</span><span class="grow"><strong>{n.cve}</strong> <span class="muted small">{n.published}</span><br /><span class="small">{n.text.slice(0, 260)}{n.text.length > 260 ? "…" : ""}</span></span></div>{:else}<div class="empty">The NVD lists nothing for that version.</div>{/each}
  </div>
{/if}

<style>
  .flush { padding: 0; }
  .top { align-items: flex-start; }
  textarea { width: 100%; font-family: var(--font-mono, monospace); font-size: 12px; }
</style>
