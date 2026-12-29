<script lang="ts">
  import { sync, defaultDeviceName } from "../../sync/client.svelte";
  import { TwoFactorNeeded, type LinkedDevice, type ServerInfo } from "../../sync/http";
  import LinkDevice from "./LinkDevice.svelte";
  import QrScanner from "./QrScanner.svelte";
  import Icon from "./Icon.svelte";
  import { parsePairLink } from "../../core/pairlink";
  import TwoStepSettings from "./TwoStepSettings.svelte";
  import type { Conflict } from "../../sync/ops";
  import { app } from "../state.svelte";
  import { session } from "../kept.svelte";

  const kept = session("", "sync-form", () => ({
    url: typeof location !== "undefined" && location.protocol.startsWith("http") ? location.origin : "",
    name: "",
    deviceName: defaultDeviceName(),
    info: null as ServerInfo | null,
    how: "account" as "account" | "code",
  }));
  let password = $state("");
  let passphrase = $state("");
  let unlockPhrase = $state("");
  let busy = $state(false);
  let message = $state<string | null>(null);
  let devices = $state<LinkedDevice[]>([]);
  let pairCode = $state("");
  let twofa = $state(false);
  let code = $state("");
  let scanning = $state(false);
  type Nearby = { name: string; version: string; port: number; addresses: string[] };
  let nearby = $state<Nearby[] | null>(null);
  let looking = $state(false);
  const canFind = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

  async function findNearby() {
    looking = true;
    message = null;
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      nearby = await invoke<Nearby[]>("discover_servers", { timeoutMs: 3000 });
    } catch (e) {
      message = e instanceof Error ? e.message : String(e);
    } finally {
      looking = false;
    }
  }

  function pickNearby(n: Nearby) {
    const a = n.addresses.find((x) => !x.includes(":")) ?? `[${n.addresses[0]}]`;
    kept.url = `http://${a}:${n.port}`;
    nearby = null;
    kept.info = null;
    void check();
  }
  const canScan = typeof window !== "undefined" && "BarcodeDetector" in window && !!navigator.mediaDevices?.getUserMedia;

  // Served by a FluidNettest server? Then offer it straight away.
  $effect(() => {
    if (!sync.connected && kept.url && !kept.info) sync.probe(kept.url).then((i) => (kept.info = i)).catch(() => {});
  });

  $effect(() => {
    if (sync.connected) loadDevices();
  });

  async function loadDevices() {
    try {
      devices = await sync.devices();
    } catch {
      devices = [];
    }
  }

  async function check() {
    message = null;
    busy = true;
    try {
      kept.info = await sync.probe(kept.url);
    } catch (e) {
      kept.info = null;
      message = e instanceof Error ? e.message : String(e);
    } finally {
      busy = false;
    }
  }

  async function go(how: "login" | "signup" | "sso") {
    message = null;
    busy = true;
    try {
      await sync.signIn(how, kept.url, kept.name, password, kept.deviceName.trim() || defaultDeviceName(), passphrase, code.trim());
      password = "";
      passphrase = "";
      code = "";
      twofa = false;
      app.toast(kept.info?.sync ? "Signed in. The open engagement now syncs end to end encrypted." : "Signed in. Tools can now run on your Agent.", "success");
    } catch (e) {
      if (e instanceof TwoFactorNeeded) twofa = true;
      message = e instanceof Error ? e.message : String(e);
    } finally {
      busy = false;
    }
  }

  async function pair() {
    message = null;
    busy = true;
    try {
      await sync.pair(kept.url, pairCode, kept.deviceName.trim() || defaultDeviceName(), passphrase);
      pairCode = "";
      passphrase = "";
      app.toast("Linked. This device now syncs end to end encrypted.", "success");
    } catch (e) {
      message = e instanceof Error ? e.message : String(e);
    } finally {
      busy = false;
    }
  }

  async function signOutOthers() {
    const others = devices.filter((d) => !d.current).length;
    if (!others || !(await app.confirm(`Sign out ${others} other device${others === 1 ? "" : "s"}?`, "They lose access right away. Their projects stay on them, but they stop syncing until you link them again.", "Sign out", "Cancel", true))) return;
    try {
      await sync.account().revokeOthers();
      await loadDevices();
      app.toast("Every other device was signed out");
    } catch (e) {
      app.toast(e instanceof Error ? e.message : String(e), "error");
    }
  }

  async function unlock() {
    busy = true;
    message = null;
    try {
      await sync.unlock(unlockPhrase);
      unlockPhrase = "";
    } catch (e) {
      message = e instanceof Error ? e.message : String(e);
    } finally {
      busy = false;
    }
  }

  function when(t: number | null) {
    if (!t) return "Not yet";
    const mins = Math.round((Date.now() - t) / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins} min ago`;
    return new Date(t).toLocaleString();
  }

  function seen(s: number) {
    return when(s * 1000);
  }

  function show(v: unknown): string {
    if (v === null || v === undefined) return "(removed)";
    const s = typeof v === "string" ? v : JSON.stringify(v);
    return s.length > 120 ? s.slice(0, 117) + "…" : s;
  }

  function what(c: Conflict) {
    const lab = sync.labs.find((l) => l.id === c.lab)?.name ?? "An engagement";
    const thing = c.entity === "lab" ? "the engagement" : `${c.entity} ${c.key}`;
    return `${lab}: ${c.field} of ${thing}`;
  }

  const statusText = $derived(
    {
      off: "Off",
      locked: "Waiting for your sync passphrase",
      idle: sync.pending ? `${sync.pending} change${sync.pending > 1 ? "s" : ""} waiting to send` : "Up to date",
      syncing: "Syncing…",
      offline: `Offline. ${sync.pending} change${sync.pending === 1 ? "" : "s"} will send when you're back online.`,
      error: sync.error ?? "Sync failed",
    }[sync.status],
  );
</script>

<h2>Agent and sync</h2>
{#if !sync.connected}
  <p class="muted">Connect to your FluidNettest server (see the self-hosting guide). Engagements are encrypted on this device with your sync passphrase before they're sent, so the server only stores data it can't read. Everything still works offline. Sync and the Agent are off until you sign in.</p>
  <div class="group">
    <div class="row">
      <label class="label" for="sync-url">Server</label>
      <input id="sync-url" class="field" style="width:260px" placeholder="lab.example.com" bind:value={kept.url} onchange={() => (kept.info = null)} autocomplete="url" />
      <button class="btn" disabled={busy || !kept.url} onclick={check}>Check</button>
      {#if canFind}<button class="btn" disabled={looking} onclick={findNearby}>{looking ? "Looking…" : "Find nearby"}</button>{/if}
    </div>
    {#if nearby}
      {#each nearby as n (n.name + n.port)}
        <div class="row"><span class="label"></span><button class="btn plain" onclick={() => pickNearby(n)}><Icon name="server" size={15} /> {n.name} · <span class="mono">{n.addresses[0]}:{n.port}</span>{n.version ? ` · ${n.version}` : ""}</button></div>
      {:else}
        <div class="row"><span class="muted small">No servers found on this network. Check that the server is on the same network, that Find nearby isn't turned off on it (FNT_DISCOVERY), and that your firewall allows UDP 5353 and its port. Or type the address.</span></div>
      {/each}
    {/if}
    {#if /^http:\/\//i.test(kept.url) && !/^http:\/\/(localhost|127\.|\[::1\])/i.test(kept.url)}
      <div class="row"><span class="warn small">Plain http:// on your network: anyone on it could see your sign-in. Use the server's https:// address if it has one (see the self-hosting guide).</span></div>
    {/if}
    {#if kept.info}
      <div class="row"><span class="muted small">FluidNettest server {kept.info.version}{kept.info.sso ? " · single sign-on" : ""}{kept.info.signup ? " · new accounts allowed" : ""}</span></div>
      {#if kept.info.sync}<div class="row"><span class="label">Link with</span><div class="seg" role="group" aria-label="Link with">{#each [["account", "Name and password"], ["code", "Use a pairing code"]] as [k, l] (k)}<button class:on={kept.how === k} onclick={() => { kept.how = k as "account" | "code"; message = null; }}>{l}</button>{/each}</div></div>{/if}
    {/if}
    {#if kept.info && kept.how === "code" && scanning}
      <div class="row col-scan"><QrScanner onScan={(p) => { kept.url = p.server; pairCode = p.code; scanning = false; kept.info = null; void check(); kept.how = "code"; }} onCancel={() => (scanning = false)} /></div>
    {:else if kept.info && kept.how === "code"}
      {#if canScan}<div class="row"><span class="label"></span><button class="btn" onclick={() => (scanning = true)}><Icon name="grid" size={15} /> Scan QR code</button></div>{/if}
      <div class="row"><label class="label" for="sync-pair">Pairing code</label><input id="sync-pair" class="field mono" style="width:160px;text-transform:uppercase" placeholder="XXXX-XXXX" bind:value={pairCode} oninput={() => { const p = parsePairLink(pairCode); if (p) { kept.url = p.server; pairCode = p.code; } }} autocomplete="one-time-code" spellcheck="false" /></div>
      <div class="row"><span class="muted small">On a device that's already linked: Settings › Agent and sync › Link another device. A code works once, for 10 minutes.</span></div>
      <div class="row"><label class="label" for="sync-pp2">Sync passphrase</label><input id="sync-pp2" class="field" style="width:220px" type="password" bind:value={passphrase} autocomplete="current-password" /></div>
      <div class="row"><label class="label" for="sync-dev2">This device</label><input id="sync-dev2" class="field" style="width:220px" bind:value={kept.deviceName} /></div>
    {:else if kept.info}
      <div class="row"><label class="label" for="sync-name">Name</label><input id="sync-name" class="field" style="width:220px" bind:value={kept.name} autocomplete="username" /></div>
      <div class="row"><label class="label" for="sync-pw">Password</label><input id="sync-pw" class="field" style="width:220px" type="password" bind:value={password} autocomplete={kept.info.signup ? "new-password" : "current-password"} /></div>
      {#if kept.info.sync}<div class="row"><label class="label" for="sync-pp">Sync passphrase</label><input id="sync-pp" class="field" style="width:220px" type="password" bind:value={passphrase} autocomplete="new-password" /></div>
      <div class="row"><span class="muted small">Use the same passphrase on every device. It never leaves this device and can't be recovered, so keep it in your password manager. At least 12 characters.</span></div>{/if}
      <div class="row"><label class="label" for="sync-dev">This device</label><input id="sync-dev" class="field" style="width:220px" bind:value={kept.deviceName} /></div>
      {#if twofa}<div class="row"><label class="label" for="sync-code">Two-step code</label><input id="sync-code" class="field mono" style="width:160px" bind:value={code} autocomplete="one-time-code" inputmode="numeric" placeholder="123456" /><span class="muted small">From your authenticator app, or a recovery code</span></div>{/if}
    {/if}
  </div>
  {#if message}<p class="error" role="alert">{message}</p>{/if}
  <div class="foot">
    {#if kept.info?.sso}<button class="btn" disabled={busy || (!!kept.info?.sync && passphrase.length < 12)} onclick={() => go("sso")}>Sign in with single sign-on</button>{/if}
    <span style="flex:1"></span>
    {#if kept.info?.signup}<button class="btn" disabled={busy || !kept.name || password.length < 8 || (!!kept.info?.sync && passphrase.length < 12)} onclick={() => go("signup")}>Create account</button>{/if}
    {#if kept.how === "code" && kept.info}
      <button class="btn primary" disabled={busy || pairCode.replace(/[^a-z0-9]/gi, "").length !== 8 || passphrase.length < 12} onclick={pair}>Link this device</button>
    {:else}
      <button class="btn primary" disabled={busy || !kept.info || !kept.name || !password || (!!kept.info?.sync && passphrase.length < 12) || (twofa && !code.trim())} onclick={() => go("login")}>Sign in</button>
    {/if}
  </div>
{:else}
  {#if sync.status === "locked"}
    <form class="group" onsubmit={(e) => { e.preventDefault(); unlock(); }}>
      <div class="row"><span class="muted small">Enter your sync passphrase to decrypt your engagements on this device.</span></div>
      <div class="row"><label class="label" for="sync-unlock">Sync passphrase</label><input id="sync-unlock" class="field" style="width:220px" type="password" bind:value={unlockPhrase} autocomplete="current-password" /><button class="btn primary" disabled={busy || unlockPhrase.length < 12}>Unlock</button></div>
      {#if message}<p class="error" role="alert">{message}</p>{/if}
    </form>
  {/if}
  <div class="group">
    <div class="row"><span class="label">Account</span><span class="value">{sync.saved?.user} on {sync.saved?.server}</span></div>
    <div class="row"><span class="label">Status</span><span class="value" aria-live="polite">{statusText}</span></div>
    <div class="row"><span class="label">Last synced</span><span class="value">{when(sync.lastSync)}</span><button class="btn" disabled={sync.status === "syncing"} onclick={() => sync.syncNow()}>Sync now</button></div>
  </div>

  {#if sync.conflicts.length}
    <div class="section-title">Changes that clashed</div>
    <p class="muted small">These were changed on two devices before they synced. The newer change was kept; choose the other one to use it instead.</p>
    <div class="group">
      {#each sync.conflicts as c (c.id)}
        <div class="row conflict">
          <div class="cmain">
            <b>{what(c)}</b>
            <span class="muted small">Kept: {show(c.kept)}</span>
            <span class="muted small">Other device: {show(c.other)}</span>
          </div>
          <button class="btn" onclick={() => sync.resolve(c.id, false)}>Keep</button>
          <button class="btn" onclick={() => sync.resolve(c.id, true)}>Use the other</button>
        </div>
      {/each}
    </div>
  {/if}

  {#if sync.labs.length}
    <div class="section-title">Synced engagements</div>
    <div class="group">
      {#each sync.labs as l (l.id)}
        <div class="row rec">
          <span class="label">{l.name}<br /><span class="muted small">{l.findings} finding{l.findings === 1 ? "" : "s"}{l.id === app.projectId ? " · open now" : ""}</span></span>
          {#if l.id !== app.projectId}
            <button class="btn" onclick={async () => { const p = await sync.project(l.id); if (p) app.openSynced(l.id, p); }}>Open</button>
          {/if}
        </div>
      {/each}
    </div>
  {/if}

  <div class="section-title">Linked devices</div>
  <div class="group">
    {#each devices as d (d.id)}
      <div class="row">
        <span class="label">{d.name}{d.current ? " (this device)" : ""}<br /><span class="muted small">Last seen {seen(d.lastSeen)}</span></span>
        <button class="btn danger" onclick={async () => { await sync.revoke(d.id); await loadDevices(); }}>{d.current ? "Sign out" : "Remove"}</button>
      </div>
    {:else}
      <div class="row"><span class="muted small">Can't list devices while offline.</span></div>
    {/each}
  </div>
  <div class="group"><LinkDevice onLinked={loadDevices} /></div>
  <TwoStepSettings />
  <div class="foot">
    <button class="btn" onclick={() => sync.signOut()}>Turn off sync on this device</button>
    {#if devices.some((d) => !d.current)}<button class="btn danger" onclick={signOutOthers}>Sign out all other devices</button>{/if}
  </div>
{/if}

<style>
  .foot {
    display: flex;
    gap: 8px;
    margin-top: 16px;
    align-items: center;
  }
  .warn { color: var(--orange-text, #a8480b); }
  .col-scan { flex-direction: column; align-items: flex-start; gap: 8px; }
  .seg { display: inline-flex; background: var(--fill); border-radius: 8px; padding: 2px; }
  .seg button { border: 0; background: transparent; padding: 4px 10px; border-radius: 6px; font: inherit; font-size: 13px; color: var(--label); cursor: pointer; }
  .seg button.on { background: var(--elevated); box-shadow: var(--shadow-sm); font-weight: 600; }
  .error {
    color: var(--red);
    margin: 8px 0 0;
  }
  .conflict {
    align-items: flex-start;
    gap: 8px;
  }
  .cmain {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    overflow-wrap: anywhere;
  }
</style>
