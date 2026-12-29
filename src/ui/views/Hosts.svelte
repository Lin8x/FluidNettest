<script lang="ts">
  import { app } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { uid, type HostRec } from "../../core/project";
  import { secrets } from "../../backup/env";
  import { connOf, rememberFingerprint, secretId } from "../hosts";
  import { isTauri } from "../platform";
  import Terminal from "../components/Terminal.svelte";
  import Icon from "../components/Icon.svelte";

  const kept = session(app.projectId, "hosts", () => ({
    editing: null as HostRec | null,
    password: "",
    key: "",
    passphrase: "",
    terminal: null as HostRec | null,
    cmdHost: null as HostRec | null,
    command: "uptime",
    output: "",
    busy: false,
  }), { secret: ["password", "key", "passphrase"] });

  function add() {
    kept.editing = { id: uid(), name: "", address: "", port: 22, user: "root", auth: "password", tags: [], notes: "" };
    kept.password = kept.key = kept.passphrase = "";
  }
  function edit(h: HostRec) {
    kept.editing = { ...h };
    kept.password = kept.key = kept.passphrase = "";
  }
  async function save() {
    if (!kept.editing) return;
    const h = kept.editing;
    h.name = h.name.trim() || h.address.trim();
    h.address = h.address.trim();
    const id = secretId(h);
    if (kept.password) await secrets.set(id, "password", kept.password);
    if (kept.key) await secrets.set(id, "key", kept.key);
    if (kept.passphrase) await secrets.set(id, "passphrase", kept.passphrase);
    const i = app.project.hosts.findIndex((x) => x.id === h.id);
    if (i >= 0) app.project.hosts[i] = h;
    else app.project.hosts.push(h);
    kept.editing = null;
    app.touch();
  }
  async function remove(h: HostRec) {
    if (!(await app.confirm(`Remove ${h.name}?`, "Its saved password or key is deleted too.", "Remove"))) return;
    await secrets.removeAll(secretId(h));
    app.project.hosts = app.project.hosts.filter((x) => x.id !== h.id);
    app.touch();
  }
  async function run() {
    const h = kept.cmdHost;
    if (!h) return;
    kept.busy = true;
    const project = app.projectId;
    try {
      // Commands and their output can hold passwords, so History keeps only where one ran and how it ended.
      const r = await app.run<{ result: { stdout: string; stderr: string; code: number | null }; fingerprint: string }>("ssh_exec", { conn: await connOf(h), command: kept.command }, [h.address], (x) => `exit ${x.result.code}`, { project, log: { tool: "ssh", target: h.name || h.address }, save: () => null });
      if (r) {
        rememberFingerprint(h, r.fingerprint);
        kept.output = r.result.stdout + (r.result.stderr ? `\n${r.result.stderr}` : "") + `\n[exit ${r.result.code ?? "?"}]`;
      }
    } catch (e) {
      app.toast(e instanceof Error ? e.message : String(e), "error");
    } finally {
      kept.busy = false;
    }
  }
  function audit(h: HostRec, kind: "server" | "docker") {
    app.handoff = { tool: `audit_${kind}`, target: h.id };
    app.view = "audit";
  }
  // From a device's page: "Add login" prefills its address and name, "Terminal" opens one.
  const addFor = app.take("hosts-add");
  if (addFor) {
    const [address, name] = addFor.split("\n");
    kept.password = kept.key = kept.passphrase = "";
    kept.editing = { id: uid(), name: name || address, address, port: 22, user: "root", auth: "password", tags: [], notes: "" };
  }
  const termFor = app.take("hosts-term");
  if (termFor) kept.terminal = app.project.hosts.find((h) => h.id === termFor) ?? null;
  const editFor = app.take("hosts-edit");
  if (editFor) {
    const h = app.project.hosts.find((x) => x.id === editFor);
    if (h) edit(h);
  }

  function forgetKey(h: HostRec) {
    h.fingerprint = undefined;
    app.touch();
  }
</script>

<div class="page">
  <div class="toolbar-row"><h1>Saved logins</h1><span class="grow"></span><button class="btn primary" onclick={add}><Icon name="plus" size={15} /> Add login</button></div>
  <p class="lead">Servers and devices you manage in "{app.project.name}". Passwords and keys are stored encrypted on this device and never synced.</p>

  {#if kept.terminal}{#key kept.terminal.id}<Terminal host={kept.terminal} onclose={() => (kept.terminal = null)} />{/key}{/if}

  {#if kept.editing}
    <div class="card">
      <form class="group" onsubmit={(e) => { e.preventDefault(); save(); }}>
        <div class="row"><label class="label" for="h-name">Name</label><input id="h-name" class="field" bind:value={kept.editing.name} placeholder="nas" /></div>
        <div class="row"><label class="label" for="h-addr">Address</label><input id="h-addr" class="field" bind:value={kept.editing.address} placeholder="192.168.1.20 or nas.lan" required /></div>
        <div class="row"><label class="label" for="h-port">SSH port</label><input id="h-port" class="field" type="number" min="1" max="65535" bind:value={kept.editing.port} /></div>
        <div class="row"><label class="label" for="h-user">User</label><input id="h-user" class="field" bind:value={kept.editing.user} autocomplete="off" /></div>
        <div class="row"><span class="label">Sign in with</span>
          <div class="segmented">
            <button type="button" class:on={kept.editing.auth === "password"} onclick={() => kept.editing && (kept.editing.auth = "password")}>Password</button>
            <button type="button" class:on={kept.editing.auth === "key"} onclick={() => kept.editing && (kept.editing.auth = "key")}>Key</button>
          </div>
        </div>
        {#if kept.editing.auth === "password"}
          <div class="row"><label class="label" for="h-pw">Password</label><input id="h-pw" class="field" type="password" bind:value={kept.password} placeholder="Unchanged if empty" autocomplete="new-password" /></div>
        {:else}
          <div class="row"><label class="label" for="h-key">Private key</label><textarea id="h-key" class="field mono" rows="4" bind:value={kept.key} placeholder="-----BEGIN OPENSSH PRIVATE KEY----- (unchanged if empty)"></textarea></div>
          <div class="row"><label class="label" for="h-pp">Key passphrase</label><input id="h-pp" class="field" type="password" bind:value={kept.passphrase} autocomplete="new-password" /></div>
        {/if}
        <div class="row"><label class="label" for="h-mac">MAC (for Wake-on-LAN)</label><input id="h-mac" class="field" bind:value={kept.editing.mac} /></div>
        <div class="row"><label class="label" for="h-notes">Notes</label><textarea id="h-notes" class="field" rows="2" bind:value={kept.editing.notes}></textarea></div>
        <div class="toolbar-row" style="justify-content:flex-end;padding:8px 0 0"><button type="button" class="btn" onclick={() => (kept.editing = null)}>Cancel</button><button class="btn primary">Save</button></div>
      </form>
    </div>
  {/if}

  {#if app.project.hosts.length}
    <table class="list">
      <thead><tr><th>Name</th><th>Address</th><th>User</th><th>Host key</th><th></th></tr></thead>
      <tbody>
        {#each app.project.hosts as h (h.id)}
          <tr>
            <td><strong>{h.name}</strong>{#if h.tags?.length}<div class="muted" style="font-size:11px">{h.tags.join(", ")}</div>{/if}</td>
            <td class="mono">{h.address}:{h.port}</td>
            <td>{h.user}</td>
            <td class="mono" style="font-size:11px">{h.fingerprint ? h.fingerprint.slice(0, 22) + "…" : "not seen yet"}{#if h.fingerprint} <button class="btn plain" title="Forget the saved host key" onclick={() => forgetKey(h)}>Forget</button>{/if}</td>
            <td style="white-space:nowrap">
              {#if isTauri}<button class="btn plain" onclick={() => (kept.terminal = h)} title="Open an SSH terminal"><Icon name="terminal" size={15} /> Terminal</button>{/if}
              <button class="btn plain" onclick={() => { kept.cmdHost = h; kept.output = ""; }}>Run</button>
              <button class="btn plain" onclick={() => audit(h, "server")}>Audit</button>
              <button class="btn plain" onclick={() => audit(h, "docker")}>Docker</button>
              <button class="btn plain" onclick={() => edit(h)}>Edit</button>
              <button class="btn plain" onclick={() => remove(h)} aria-label="Remove {h.name}"><Icon name="trash" size={15} /></button>
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  {:else if !kept.editing}
    <div class="empty">No hosts yet. Add one, or save devices from Network › Devices.</div>
  {/if}

  {#if kept.cmdHost}
    <div class="card">
      <form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); run(); }}>
        <strong>{kept.cmdHost.user}@{kept.cmdHost.name}</strong>
        <input class="field grow mono" bind:value={kept.command} aria-label="Command" />
        <button class="btn primary" disabled={kept.busy}>{#if kept.busy}<span class="spinner"></span>{/if} Run</button>
        <button type="button" class="btn" onclick={() => (kept.cmdHost = null)}>Close</button>
      </form>
      {#if kept.output}<pre class="out" style="margin-top:10px">{kept.output}</pre>{/if}
    </div>
  {/if}
  {#if !isTauri}<p class="muted" style="font-size:12px">The interactive terminal is in the desktop and Android app. Here you can run single commands through your Agent.</p>{/if}
</div>
