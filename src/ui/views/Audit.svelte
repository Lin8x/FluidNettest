<script lang="ts">
  import { app, type Check } from "../state.svelte";
  import { connOf, rememberFingerprint } from "../hosts";
  import { isTauri } from "../platform";
  import Checks from "../components/Checks.svelte";
  import Where from "../tools/Where.svelte";

  interface Listener { proto: string; address: string; port: number; process: string; exposed: boolean }
  interface ServerReport { host: string; fingerprint: string; os: string; kernel: string; uptime_days: number; root: boolean; updates: number; security_updates: number; listeners: Listener[]; services: string[]; failed: string[]; disks: [string, number][]; docker: boolean; score: number; grade: string; checks: Check[] }
  interface Container { name: string; image: string; state: string; ports: string[]; networks: string[]; compose_project: string; checks: Check[] }
  interface DockerReport { host: string; version: string; images: number; dangling: number; containers: Container[]; score: number; grade: string; checks: Check[] }

  const isWindows = typeof navigator !== "undefined" && /Windows/.test(navigator.userAgent);
  const isMobile = typeof navigator !== "undefined" && /Android|iPhone|iPad/.test(navigator.userAgent);
  const canLocal = isTauri && !isWindows && !isMobile;
  const h0 = app.handoff?.tool.startsWith("audit_") ? app.handoff : null;
  let kind = $state<"server" | "docker">(h0?.tool === "audit_docker" ? "docker" : "server");
  let hostId = $state(h0?.target ?? app.project.hosts[0]?.id ?? (canLocal ? "local" : ""));
  let busy = $state(false);
  let server = $state<ServerReport | null>(null);
  let docker = $state<DockerReport | null>(null);

  async function go() {
    busy = true;
    server = docker = null;
    const h = app.project.hosts.find((x) => x.id === hostId);
    const target = hostId === "local" ? { via: "local" } : h ? { via: "ssh", ...(await connOf(h)) } : null;
    if (!target) { busy = false; return; }
    const targets = h ? [h.address] : [];
    if (kind === "server") {
      server = await app.run<ServerReport>("audit_server", target, targets, (r) => `Grade ${r.grade}, ${r.checks.filter((c) => !["pass", "info"].includes(c.severity)).length} issues`);
      if (server && h) rememberFingerprint(h, server.fingerprint);
    } else {
      docker = await app.run<DockerReport>("audit_docker", target, targets, (r) => `${r.containers.length} containers, grade ${r.grade}`);
    }
    busy = false;
  }
  const label = $derived(hostId === "local" ? "This computer" : (app.project.hosts.find((x) => x.id === hostId)?.name ?? ""));
</script>

<div class="page">
  <h1>Server audit</h1>
  <p class="lead">A read-only review of a Linux server or its Docker containers over SSH. Nothing is installed or changed on the server. Connect as root for the most complete results.</p>
  <form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); go(); }}>
    <div class="segmented">
      <button type="button" class:on={kind === "server"} onclick={() => (kind = "server")}>Server</button>
      <button type="button" class:on={kind === "docker"} onclick={() => (kind = "docker")}>Docker</button>
    </div>
    <select class="field grow" bind:value={hostId} aria-label="Host">
      {#if canLocal}<option value="local">This computer</option>{/if}
      {#each app.project.hosts as h (h.id)}<option value={h.id}>{h.name} ({h.user}@{h.address})</option>{/each}
    </select>
    <button class="btn primary" disabled={busy || !hostId}>{#if busy}<span class="spinner"></span> Auditing…{:else}Run audit{/if}</button>
    <Where tool="audit_server" />
  </form>
  {#if !app.project.hosts.length && !canLocal}<div class="empty">Add a host in Hosts first.</div>{/if}

  {#if server}
    <div class="card toolbar-row">
      <span class="grade {server.grade}">{server.grade}</span>
      <div><strong>{server.os}</strong> · {server.kernel}<div class="muted">Up {server.uptime_days} days · {server.updates} updates ({server.security_updates} security){server.root ? "" : " · not root: some checks skipped"}</div></div>
    </div>
    <Checks checks={server.checks} target={label} tool="audit_server" evidence={JSON.stringify({ os: server.os, kernel: server.kernel, listeners: server.listeners, failed: server.failed }, null, 1)} />
    <h2>Listening services</h2>
    <table class="list">
      <thead><tr><th>Port</th><th>Protocol</th><th>Address</th><th>Process</th><th>Reachable</th></tr></thead>
      <tbody>{#each server.listeners as l}<tr><td class="mono">{l.port}</td><td>{l.proto}</td><td class="mono">{l.address}</td><td>{l.process}</td><td>{l.exposed ? "From the network" : "This host only"}</td></tr>{/each}</tbody>
    </table>
    {#if server.disks.length}<h2>Disks</h2><div class="toolbar-row">{#each server.disks as [m, p]}<span class="tag">{m} {p}%</span>{/each}</div>{/if}
    <details><summary>Running services ({server.services.length})</summary><pre class="out">{server.services.join("\n")}</pre></details>
  {/if}

  {#if docker}
    <div class="card toolbar-row">
      <span class="grade {docker.grade}">{docker.grade}</span>
      <div><strong>Docker {docker.version}</strong><div class="muted">{docker.containers.length} containers · {docker.images} images</div></div>
    </div>
    {#if docker.checks.length}<Checks checks={docker.checks} target={label} tool="audit_docker" />{/if}
    {#each docker.containers as c (c.name)}
      <div class="card">
        <div class="toolbar-row"><strong>{c.name}</strong><span class="muted mono">{c.image}</span><span class="tag">{c.state}</span>{#if c.compose_project}<span class="tag">{c.compose_project}</span>{/if}</div>
        {#if c.ports.length}<div class="muted mono" style="font-size:12px;margin:4px 0">{c.ports.join(", ")}</div>{/if}
        <Checks checks={c.checks} target={`${label} / ${c.name}`} tool="audit_docker" />
      </div>
    {/each}
  {/if}
</div>
