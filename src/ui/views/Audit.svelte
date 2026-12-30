<script lang="ts">
  import { app, type Check } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { remember } from "../history.svelte";
  import Past from "../components/Past.svelte";
  import Earlier from "../components/Earlier.svelte";
  import SchedCard from "../components/atlas/SchedCard.svelte";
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
  const kept = session(app.projectId, "audit", () => ({
    kind: "server" as "server" | "docker",
    hostId: app.project.hosts[0]?.id ?? (canLocal ? "local" : ""),
    busy: false,
    server: null as ServerReport | null,
    docker: null as DockerReport | null,
  }));
  const hist = remember("audit", kept, {
    inputs: ["kind", "hostId"],
    empty: { server: null, docker: null },
    show: (r: ServerReport | DockerReport) => ("containers" in r ? { docker: r } : { server: r }),
    go: () => go(),
  });
  for (const k of ["server", "docker"] as const) {
    const handed = app.take(`audit_${k}`);
    if (!handed) continue;
    kept.kind = k;
    kept.hostId = handed;
    if (!kept.busy) kept.server = kept.docker = null;
  }

  async function go() {
    kept.busy = true;
    kept.server = kept.docker = null;
    const h = app.project.hosts.find((x) => x.id === kept.hostId);
    const kind = kept.kind;
    const project = app.projectId;
    const log = hist.log(h ? h.name || h.address : "This computer");
    try {
    const target = kept.hostId === "local" ? { via: "local" } : h ? { via: "ssh", ...(await connOf(h)) } : null;
    if (!target) return;
    const targets = h ? [h.address] : [];
    if (kind === "server") {
      kept.server = await app.run<ServerReport>("audit_server", target, targets, (r) => `Grade ${r.grade}, ${r.checks.filter((c) => !["pass", "info"].includes(c.severity)).length} issues`, { project, log });
      if (kept.server && h) rememberFingerprint(h, kept.server.fingerprint);
    } else {
      kept.docker = await app.run<DockerReport>("audit_docker", target, targets, (r) => `${r.containers.length} containers, grade ${r.grade}`, { project, log });
    }
    } catch (e) {
      app.toast(e instanceof Error ? e.message : String(e), "error");
    } finally {
      kept.busy = false;
    }
  }
  const label = $derived(kept.hostId === "local" ? "This computer" : (app.project.hosts.find((x) => x.id === kept.hostId)?.name ?? ""));
</script>

<div class="page">
  <h1>Server audit</h1>
  <p class="lead">A read-only review of a Linux server or its Docker containers over SSH. Nothing is installed or changed on the server. Connect as root for the most complete results.</p>
  <form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); go(); }}>
    <div class="segmented">
      <button type="button" class:on={kept.kind === "server"} onclick={() => (kept.kind = "server")}>Server</button>
      <button type="button" class:on={kept.kind === "docker"} onclick={() => (kept.kind = "docker")}>Docker</button>
    </div>
    <select class="field grow" bind:value={kept.hostId} aria-label="Host">
      {#if canLocal}<option value="local">This computer</option>{/if}
      {#each app.project.hosts as h (h.id)}<option value={h.id}>{h.name} ({h.user}@{h.address})</option>{/each}
    </select>
    <button class="btn primary" disabled={kept.busy || !kept.hostId}>{#if kept.busy}<span class="spinner"></span> Auditing…{:else}Run audit{/if}</button>
    <Where tool="audit_server" />
  </form>
  {#if !app.project.hosts.length && !canLocal}<div class="empty">Add a host in Hosts first.</div>{/if}

  <Past tool="audit" />
  {#if kept.server}
    <div class="card toolbar-row">
      <span class="grade {kept.server.grade}">{kept.server.grade}</span>
      <div><strong>{kept.server.os}</strong> · {kept.server.kernel}<div class="muted">Up {kept.server.uptime_days} days · {kept.server.updates} updates ({kept.server.security_updates} security){kept.server.root ? "" : " · not root: some checks skipped"}</div></div>
    </div>
    <Checks checks={kept.server.checks} target={label} tool="audit_server" evidence={JSON.stringify({ os: kept.server.os, kernel: kept.server.kernel, listeners: kept.server.listeners, failed: kept.server.failed }, null, 1)} />
    <h2>Listening services</h2>
    <table class="list">
      <thead><tr><th>Port</th><th>Protocol</th><th>Address</th><th>Process</th><th>Reachable</th></tr></thead>
      <tbody>{#each kept.server.listeners as l}<tr><td class="mono">{l.port}</td><td>{l.proto}</td><td class="mono">{l.address}</td><td>{l.process}</td><td>{l.exposed ? "From the network" : "This host only"}</td></tr>{/each}</tbody>
    </table>
    {#if kept.server.disks.length}<h2>Disks</h2><div class="toolbar-row">{#each kept.server.disks as [m, p]}<span class="tag">{m} {p}%</span>{/each}</div>{/if}
    <details><summary>Running services ({kept.server.services.length})</summary><pre class="out">{kept.server.services.join("\n")}</pre></details>
  {/if}

  {#if kept.docker}
    <div class="card toolbar-row">
      <span class="grade {kept.docker.grade}">{kept.docker.grade}</span>
      <div><strong>Docker {kept.docker.version}</strong><div class="muted">{kept.docker.containers.length} containers · {kept.docker.images} images</div></div>
    </div>
    {#if kept.docker.checks.length}<Checks checks={kept.docker.checks} target={label} tool="audit_docker" />{/if}
    {#each kept.docker.containers as c (c.name)}
      <div class="card">
        <div class="toolbar-row"><strong>{c.name}</strong><span class="muted mono">{c.image}</span><span class="tag">{c.state}</span>{#if c.compose_project}<span class="tag">{c.compose_project}</span>{/if}</div>
        {#if c.ports.length}<div class="muted mono" style="font-size:12px;margin:4px 0">{c.ports.join(", ")}</div>{/if}
        <Checks checks={c.checks} target={`${label} / ${c.name}`} tool="audit_docker" />
      </div>
    {/each}
  {/if}
  <SchedCard id="signin" />
  <Earlier tool="audit" />
</div>
