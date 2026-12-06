<script lang="ts">
  import { app } from "../state.svelte";
  import { uid, type HostRec } from "../../core/project";
  import { secrets } from "../../backup/env";
  import { connOf, rememberFingerprint, secretId } from "../hosts";
  import { isTauri } from "../platform";
  import Terminal from "../components/Terminal.svelte";
  import Icon from "../components/Icon.svelte";

  let editing = $state<HostRec | null>(null);
  let password = $state("");
  let key = $state("");
  let passphrase = $state("");
  let terminal = $state<HostRec | null>(null);
  let cmdHost = $state<HostRec | null>(null);
  let command = $state("uptime");
  let output = $state("");
  let busy = $state(false);

  function add() {
    editing = { id: uid(), name: "", address: "", port: 22, user: "root", auth: "password", tags: [], notes: "" };
    password = key = passphrase = "";
  }
  function edit(h: HostRec) {
    editing = { ...h };
    password = key = passphrase = "";
  }
  async function save() {
    if (!editing) return;
    const h = editing;
    h.name = h.name.trim() || h.address.trim();
    h.address = h.address.trim();
    const id = secretId(h);
    if (password) await secrets.set(id, "password", password);
    if (key) await secrets.set(id, "key", key);
    if (passphrase) await secrets.set(id, "passphrase", passphrase);
    const i = app.project.hosts.findIndex((x) => x.id === h.id);
    if (i >= 0) app.project.hosts[i] = h;
    else app.project.hosts.push(h);
    editing = null;
    app.touch();
  }
  async function remove(h: HostRec) {
    if (!(await app.confirm(`Remove ${h.name}?`, "Its saved password or key is deleted too.", "Remove"))) return;
    await secrets.removeAll(secretId(h));
    app.project.hosts = app.project.hosts.filter((x) => x.id !== h.id);
    app.touch();
  }
  async function run() {
    if (!cmdHost) return;
    busy = true;
    const r = await app.run<{ result: { stdout: string; stderr: string; code: number | null }; fingerprint: string }>("ssh_exec", { conn: await connOf(cmdHost), command }, [cmdHost.address], (x) => `exit ${x.result.code}`);
    if (r) {
      rememberFingerprint(cmdHost, r.fingerprint);
      output = r.result.stdout + (r.result.stderr ? `\n${r.result.stderr}` : "") + `\n[exit ${r.result.code ?? "?"}]`;
    }
    busy = false;
  }
  function audit(h: HostRec, kind: "server" | "docker") {
    app.handoff = { tool: `audit_${kind}`, target: h.id };
    app.view = "audit";
  }
  // From a device's page: "Add login" prefills its address and name, "Terminal" opens one.
  const addFor = app.take("hosts-add");
  if (addFor) {
    const [address, name] = addFor.split("\n");
    editing = { id: uid(), name: name || address, address, port: 22, user: "root", auth: "password", tags: [], notes: "" };
  }
  const termFor = app.take("hosts-term");
  if (termFor) terminal = app.project.hosts.find((h) => h.id === termFor) ?? null;
  const editFor = app.take("hosts-edit");
  if (editFor) {
    const h = app.project.hosts.find((x) => x.id === editFor);
    if (h) editing = { ...h };
  }

  function forgetKey(h: HostRec) {
    h.fingerprint = undefined;
    app.touch();
  }
</script>

<div class="page">
  <div class="toolbar-row"><h1>Saved logins</h1><span class="grow"></span><button class="btn primary" onclick={add}><Icon name="plus" size={15} /> Add login</button></div>
  <p class="lead">Servers and devices you manage in "{app.project.name}". Passwords and keys are stored encrypted on this device and never synced.</p>

  {#if terminal}<Terminal host={terminal} onclose={() => (terminal = null)} />{/if}

  {#if editing}
    <div class="card">
      <form class="group" onsubmit={(e) => { e.preventDefault(); save(); }}>
        <div class="row"><label class="label" for="h-name">Name</label><input id="h-name" class="field" bind:value={editing.name} placeholder="nas" /></div>
        <div class="row"><label class="label" for="h-addr">Address</label><input id="h-addr" class="field" bind:value={editing.address} placeholder="192.168.1.20 or nas.lan" required /></div>
        <div class="row"><label class="label" for="h-port">SSH port</label><input id="h-port" class="field" type="number" min="1" max="65535" bind:value={editing.port} /></div>
        <div class="row"><label class="label" for="h-user">User</label><input id="h-user" class="field" bind:value={editing.user} autocomplete="off" /></div>
        <div class="row"><span class="label">Sign in with</span>
          <div class="segmented">
            <button type="button" class:on={editing.auth === "password"} onclick={() => editing && (editing.auth = "password")}>Password</button>
            <button type="button" class:on={editing.auth === "key"} onclick={() => editing && (editing.auth = "key")}>Key</button>
          </div>
        </div>
        {#if editing.auth === "password"}
          <div class="row"><label class="label" for="h-pw">Password</label><input id="h-pw" class="field" type="password" bind:value={password} placeholder="Unchanged if empty" autocomplete="new-password" /></div>
        {:else}
          <div class="row"><label class="label" for="h-key">Private key</label><textarea id="h-key" class="field mono" rows="4" bind:value={key} placeholder="-----BEGIN OPENSSH PRIVATE KEY----- (unchanged if empty)"></textarea></div>
          <div class="row"><label class="label" for="h-pp">Key passphrase</label><input id="h-pp" class="field" type="password" bind:value={passphrase} autocomplete="new-password" /></div>
        {/if}
        <div class="row"><label class="label" for="h-mac">MAC (for Wake-on-LAN)</label><input id="h-mac" class="field" bind:value={editing.mac} /></div>
        <div class="row"><label class="label" for="h-notes">Notes</label><textarea id="h-notes" class="field" rows="2" bind:value={editing.notes}></textarea></div>
        <div class="toolbar-row" style="justify-content:flex-end;padding:8px 0 0"><button type="button" class="btn" onclick={() => (editing = null)}>Cancel</button><button class="btn primary">Save</button></div>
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
              {#if isTauri}<button class="btn plain" onclick={() => (terminal = h)} title="Open an SSH terminal"><Icon name="terminal" size={15} /> Terminal</button>{/if}
              <button class="btn plain" onclick={() => { cmdHost = h; output = ""; }}>Run</button>
              <button class="btn plain" onclick={() => audit(h, "server")}>Audit</button>
              <button class="btn plain" onclick={() => audit(h, "docker")}>Docker</button>
              <button class="btn plain" onclick={() => edit(h)}>Edit</button>
              <button class="btn plain" onclick={() => remove(h)} aria-label="Remove {h.name}"><Icon name="trash" size={15} /></button>
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  {:else if !editing}
    <div class="empty">No hosts yet. Add one, or save devices from Network › Devices.</div>
  {/if}

  {#if cmdHost}
    <div class="card">
      <form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); run(); }}>
        <strong>{cmdHost.user}@{cmdHost.name}</strong>
        <input class="field grow mono" bind:value={command} aria-label="Command" />
        <button class="btn primary" disabled={busy}>{#if busy}<span class="spinner"></span>{/if} Run</button>
        <button type="button" class="btn" onclick={() => (cmdHost = null)}>Close</button>
      </form>
      {#if output}<pre class="out" style="margin-top:10px">{output}</pre>{/if}
    </div>
  {/if}
  {#if !isTauri}<p class="muted" style="font-size:12px">The interactive terminal is in the desktop and Android app. Here you can run single commands through your Agent.</p>{/if}
</div>
