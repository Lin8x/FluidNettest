<script lang="ts">
  import { prefs, savePrefs } from "../prefs.svelte";
  import { secrets, type SecretsProtection } from "../../backup/env";
  import SyncSettings from "../components/SyncSettings.svelte";
  import BackupDestinations from "../components/BackupDestinations.svelte";
  import AboutUpdates from "../components/AboutUpdates.svelte";
  import { app } from "../state.svelte";

  let tab = $state<"general" | "agent" | "backups" | "security" | "about">(app.sheet === "about" ? "about" : app.sheet === "sync" ? "agent" : "general");
  let protection = $state<SecretsProtection | null>(null);
  $effect(() => {
    if (tab === "security") secrets.protection().then((p) => (protection = p)).catch(() => {});
  });
</script>

<div class="page">
  <h1>Settings</h1>
  <div class="tabs" role="tablist" aria-label="Settings sections">
    {#each [["general", "General"], ["agent", "Agent and sync"], ["backups", "Backups"], ["security", "Security"], ["about", "About and updates"]] as [id, label]}
      <button role="tab" aria-selected={tab === id} class:on={tab === id} onclick={() => (tab = id as typeof tab)}>{label}</button>
    {/each}
  </div>

  {#if tab === "general"}
    <div class="card group">
      <div class="row"><span class="label">Appearance</span>
        <div class="segmented">
          {#each [["system", "System"], ["light", "Light"], ["dark", "Dark"]] as [v, l]}<button class:on={prefs.appearance === v} onclick={() => { prefs.appearance = v as typeof prefs.appearance; savePrefs(); }}>{l}</button>{/each}
        </div>
      </div>
      <div class="row"><label class="label" for="s-font">Terminal font size</label><input id="s-font" class="field" type="number" min="9" max="24" bind:value={prefs.terminalFontSize} onchange={savePrefs} style="width:80px" /></div>
      <div class="row"><label class="label" for="s-keep">Local backups to keep</label><input id="s-keep" class="field" type="number" min="1" max="500" bind:value={prefs.backupCount} onchange={savePrefs} style="width:80px" /></div>
      <div class="row"><label class="label" for="s-pub">Show my public IP address<span class="muted sub">Asks Cloudflare (1.1.1.1) which address your traffic comes from.</span></label><input id="s-pub" type="checkbox" class="switch" bind:checked={prefs.publicIpLookup} onchange={savePrefs} /></div>
      <div class="row"><label class="label" for="s-wifi">Background backups and sync only on Wi‑Fi<span class="muted sub">Phones and tablets</span></label><input id="s-wifi" type="checkbox" class="switch" bind:checked={prefs.mobileWifiOnly} onchange={savePrefs} /></div>
      <div class="row"><label class="label" for="s-charge">Background backups and sync only while charging<span class="muted sub">Phones and tablets</span></label><input id="s-charge" type="checkbox" class="switch" bind:checked={prefs.mobileChargingOnly} onchange={savePrefs} /></div>
    </div>
    <p class="muted">Language: English. More languages can be added through the translation files in <span class="mono">src/i18n</span>.</p>
  {:else if tab === "agent"}
    <p class="muted">Sign in to your own FluidNettest server (the Docker image) to run tools from it as an always-on Agent, and to sync engagements end to end encrypted between your devices. The browser and iPhone use the Agent for scans they can't do themselves.</p>
    <SyncSettings />
  {:else if tab === "backups"}
    <BackupDestinations />
  {:else if tab === "security"}
    <div class="card">
      <dl class="kv">
        <dt>Workspace</dt><dd>Encrypted with XChaCha20-Poly1305. Each save uses a fresh data key, wrapped by a master key held by {protection?.protection === "keychain" ? "the system keychain" : "this device"}.</dd>
        <dt>Saved passwords and keys</dt><dd>{protection ? (protection.protection === "keychain" ? "Encrypted with a key in the system keychain." : "Kept in a file only your account can read.") : "Checking…"} {protection?.note ?? ""}</dd>
        <dt>Sync</dt><dd>End-to-end encrypted with a key from your sync passphrase (Argon2id). The server only stores ciphertext.</dd>
        <dt>Backups</dt><dd>Encrypted by default (Argon2id and XChaCha20-Poly1305), with a key ID and version header.</dd>
        <dt>Telemetry</dt><dd>None. Update checks send no personal data.</dd>
      </dl>
    </div>
  {:else}
    <AboutUpdates />
  {/if}
</div>

<style>
  .sub { display: block; font-size: 12px; }
</style>
