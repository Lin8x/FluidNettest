<script lang="ts">
  import { app } from "../state.svelte";
  import Where from "./Where.svelte";
  import { exportText } from "../platform";
  interface PortResult { host: string; ip: string; port: number; open: boolean; service: string; ms: number; banner: string }
  let targets = $state(app.handoff?.tool === "ports" ? app.handoff.target : "");
  let ports = $state("common");
  let banners = $state(true);
  let busy = $state(false);
  let rows = $state<PortResult[] | null>(null);
  const list = () => targets.split(/[\s,]+/).filter(Boolean);
  async function go() {
    busy = true;
    rows = await app.run<PortResult[]>("ports", { targets: list(), ports, banners, timeout_ms: 800 }, list(), (r) => `${r.length} open port${r.length === 1 ? "" : "s"}`);
    busy = false;
  }
  const risky: Record<number, [string, "high" | "medium"]> = { 23: ["Telnet sends everything in clear text", "high"], 21: ["FTP sends passwords in clear text", "medium"], 2375: ["Docker API without TLS gives full control of the host", "high"], 6379: ["Redis is often exposed without a password", "high"], 27017: ["MongoDB is often exposed without a password", "high"], 9200: ["Elasticsearch is often exposed without a password", "high"], 11211: ["Memcached can be abused for amplification and leaks data", "high"], 3389: ["RDP exposed to the network is a common way in", "medium"], 5900: ["VNC is often weakly protected", "medium"], 445: ["SMB exposed beyond the LAN is risky", "medium"], 161: ["SNMP may expose device details", "medium"] };
  async function addFindings() {
    if (!rows) return;
    const checks = rows.filter((r) => risky[r.port]).map((r) => ({ id: `port.${r.port}`, title: `${r.service || "Port " + r.port} open on ${r.host}`, severity: risky[r.port][1], detail: `${r.ip}:${r.port}${r.banner ? " · " + r.banner : ""}`, fix: risky[r.port][0] + ". Close it, or limit it to trusted addresses." }));
    const evidence = rows.map((r) => `${r.host} ${r.port}/tcp open ${r.service} ${r.banner}`).join("\n");
    await app.addFindings(checks as never, list().join(", "), "ports", evidence);
  }
  function csv() {
    if (!rows) return;
    exportText("host,ip,port,service,ms,banner\n" + rows.map((r) => [r.host, r.ip, r.port, r.service, r.ms, JSON.stringify(r.banner)].join(",")).join("\n"), "ports.csv", "text/csv");
  }
</script>

<p class="muted">Checks which TCP ports accept connections and reads what each service says first. Use <span class="mono">common</span> (about 100 ports), a list like <span class="mono">22,80,443</span> or a range like <span class="mono">1-1024</span>.</p>
<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); go(); }}>
  <input class="field grow" placeholder="Targets: 192.168.1.10, 10.0.0.0/28, nas.lan" bind:value={targets} aria-label="Targets" />
  <input class="field" style="width:150px" bind:value={ports} aria-label="Ports" />
  <label class="muted"><input type="checkbox" class="switch" bind:checked={banners} /> Banners</label>
  <button class="btn primary" disabled={busy || !list().length}>{#if busy}<span class="spinner"></span>{/if} Check ports</button>
  <Where tool="ports" />
</form>
{#if rows}
  <div class="toolbar-row">
    <strong>{rows.length} open</strong>
    <span class="grow"></span>
    <button class="btn" onclick={csv}>Export CSV</button>
    <button class="btn" onclick={addFindings}>Add risky ports to findings</button>
  </div>
  {#if rows.length}
    <table class="list">
      <thead><tr><th>Host</th><th>Port</th><th>Service</th><th>Time</th><th>Banner</th></tr></thead>
      <tbody>
        {#each rows as r (r.host + r.port)}
          <tr><td class="mono">{r.host}{r.host !== r.ip ? ` (${r.ip})` : ""}</td><td class="mono">{r.port}</td><td>{r.service}{#if risky[r.port]} <span class="badge sev-{risky[r.port][1]}">{risky[r.port][1]}</span>{/if}</td><td>{r.ms} ms</td><td class="mono">{r.banner}</td></tr>
        {/each}
      </tbody>
    </table>
  {:else}<div class="empty">No open ports found.</div>{/if}
{/if}
