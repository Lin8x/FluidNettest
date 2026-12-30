<script lang="ts">
  import { screen } from "../layout.svelte";
  // Settings, grouped: a short list of categories, each its own page, with search across all of
  // them. Two panes on wide screens. Opens from every screen (the gear, or Ctrl/Cmd+,).
  import { prefs, savePrefs } from "../prefs.svelte";
  import { secrets, type SecretsProtection } from "../../backup/env";
  import SyncSettings from "../components/SyncSettings.svelte";
  import AppLockSettings from "../components/AppLockSettings.svelte";
  import BackupDestinations from "../components/BackupDestinations.svelte";
  import AboutUpdates from "../components/AboutUpdates.svelte";
  import Icon from "../components/Icon.svelte";
  import Tile from "../components/Tile.svelte";
  import AppIconPicker from "../components/AppIconPicker.svelte";
  import { SETTINGS_COLOR } from "../icons";
  import { app } from "../state.svelte";
  import { exportText } from "../platform";
  import { KIND_LABEL } from "../../core/projects";
  import type { ProjectKind } from "../../core/project";

  const ALL_CATS: [string, string, string, string][] = [
    ["project", "This project", "layers", "Name, kind, client, pin, archive"],
    ["general", "General", "gear", "Appearance, app icon, terminal, public IP"],
    ["alerts", "Notifications and background", "pulse", "Alerts, battery and data"],
    ["agent", "Agent and sync", "cloud", "Your Agent, linked devices, sync"],
    ["backups", "Backups", "save", "Where and when, restore"],
    ["security", "Security and privacy", "lock", "App lock, encryption, saved passwords"],
    ["integrations", "Integrations", "plug", "Cloudflare, Tailscale, Proxmox, UniFi…"],
    ["about", "About and updates", "info", "Version, updates, licenses"],
  ];
  const INDEX: [string, string][] = [
    ["project", "Project name"], ["project", "Client or site"], ["project", "Kind of project"], ["project", "Pin project"], ["project", "Archive project"], ["project", "Export project"], ["project", "Delete project"], ["project", "Scope"],
    ["general", "Appearance"], ["general", "Dark mode"], ["general", "Light mode"], ["general", "App icon"], ["general", "Terminal font size"], ["general", "Show my public IP address"],
    ["alerts", "Notifications"], ["alerts", "Background work only on Wi‑Fi"], ["alerts", "Background work only while charging"],
    ["agent", "Connect an Agent"], ["agent", "Linked devices"], ["agent", "Sync now"], ["agent", "Sign out"], ["agent", "Server"],
    ["backups", "Back up now"], ["backups", "Restore"], ["backups", "Backup schedule"], ["backups", "Backup destination"], ["backups", "Local backups to keep"],
    ["security", "Lock FluidNettest"], ["security", "App PIN or password"], ["security", "Recovery words"], ["security", "Encryption"], ["security", "Saved passwords and keys"], ["security", "Telemetry"],
    ["integrations", "Cloudflare"], ["integrations", "Tailscale"], ["integrations", "WireGuard"], ["integrations", "Proxmox VE"], ["integrations", "TrueNAS"], ["integrations", "Pi‑hole"], ["integrations", "UniFi"], ["integrations", "Router"],
    ["about", "Version"], ["about", "Check for updates"], ["about", "Licenses"], ["about", "Source code"],
  ];

  const hasProject = $derived(app.projects.length > 0 && !app.temp && !!app.currentId && app.settingsFrom !== "projects");
  const cats = $derived(ALL_CATS.filter(([id]) => id !== "project" || hasProject));
  let q = $state("");
  const results = $derived(q.trim() ? INDEX.filter(([c, label]) => (c !== "project" || hasProject) && label.toLowerCase().includes(q.trim().toLowerCase())) : []);
  // Categories and the open category side by side wherever two panes fit.
  const wide = $derived(screen.panes >= 2);
  // Two panes on wide screens start on the first category.
  const cat = $derived(app.settingsCat ?? (wide ? cats[0][0] : null));
  const catInfo = $derived(ALL_CATS.find(([id]) => id === cat));

  let protection = $state<SecretsProtection | null>(null);
  $effect(() => {
    if (cat === "security") secrets.protection().then((p) => (protection = p)).catch(() => {});
  });

  function open(id: string) {
    app.settingsCat = id;
    q = "";
  }

  async function notifications() {
    if (typeof Notification === "undefined") return app.toast("This device doesn't support notifications here.");
    const r = await Notification.requestPermission();
    app.toast(r === "granted" ? "Notifications are on" : "Notifications are off. You can allow them in the system settings.");
  }

  function exportProject() {
    const p = app.snapshot();
    const slug = p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project";
    // Undo steps stay here: they can hold what you deleted.
    void exportText(JSON.stringify({ ...p, mapUndo: undefined }, null, 2), `${slug}.fnt`, "application/json");
  }

  const INTEGRATIONS: [string, string][] = [
    ["Cloudflare", "DNS records, tunnels and WAF events"],
    ["Tailscale", "Devices on your tailnet"],
    ["WireGuard", "Peers and handshakes"],
    ["Proxmox VE", "Nodes, VMs and containers"],
    ["TrueNAS", "Pools, shares and alerts"],
    ["Pi‑hole", "Clients and blocked queries"],
    ["UniFi", "Clients, ports and mirrored traffic"],
    ["Router", "Connected devices from your router"],
  ];
</script>

<div class="page settings" class:two={wide}>
  {#if wide || !cat}
    <div class="cats">
      <h1>Settings</h1>
      <div class="searchbox">
        <Icon name="search" size={16} />
        <input type="search" bind:value={q} placeholder="Search settings" aria-label="Search settings" />
      </div>
      {#if q.trim()}
        <div class="card flush">
          {#each results as [c, label] (c + label)}
            <button class="list-row" onclick={() => open(c)}>
              <span class="txt"><strong>{label}</strong><span class="sub">{ALL_CATS.find(([id]) => id === c)?.[1]}</span></span>
              <Icon name="chevronRight" size={16} />
            </button>
          {:else}<div class="empty">No setting matches “{q}”.</div>{/each}
        </div>
      {:else}
        <div class="card flush">
          {#each cats as [id, title, icon, sub] (id)}
            <button class="list-row" class:on={wide && cat === id} aria-current={cat === id ? "page" : undefined} onclick={() => open(id)}>
              <Tile name={icon} color={SETTINGS_COLOR[id]} />
              <span class="txt"><strong>{title}</strong><span class="sub">{id === "project" ? app.project.name : sub}</span></span>
              {#if !wide}<Icon name="chevronRight" size={16} />{/if}
            </button>
          {/each}
        </div>
      {/if}
    </div>
  {/if}

  {#if cat && catInfo}
    <section class="pane" aria-labelledby="set-h">
      <h2 id="set-h" class="pane-title">{cat === "project" ? `This project: ${app.project.name}` : catInfo[1]}</h2>

      {#if cat === "project"}
        {@const p = app.project}
        <div class="card group">
          <div class="row"><label class="label" for="sp-name">Name</label><input id="sp-name" class="field" bind:value={p.name} onchange={() => app.touch()} /></div>
          <div class="row"><label class="label" for="sp-client">Client or site</label><input id="sp-client" class="field" bind:value={p.client} onchange={() => app.touch()} placeholder="Optional" /></div>
          <div class="row"><label class="label" for="sp-kind">Kind</label>
            <select id="sp-kind" class="field" value={p.kind ?? "blank"} onchange={(e) => { p.kind = (e.currentTarget as HTMLSelectElement).value as ProjectKind; app.touch(); }}>
              {#each Object.entries(KIND_LABEL) as [k, l] (k)}<option value={k}>{l}</option>{/each}
            </select>
          </div>
          <div class="row"><label class="label" for="sp-pin">Pin to the top of Projects</label><input id="sp-pin" type="checkbox" class="switch" checked={!!p.pinned} onchange={(e) => { p.pinned = (e.currentTarget as HTMLInputElement).checked; app.touch(); }} /></div>
        </div>
        <div class="card flush">
          <button class="list-row" onclick={() => app.go("engagement")}><span class="txt"><strong>Scope, authorization and report</strong><span class="sub">{p.scope?.include.length ? p.scope.include.join(", ") : "No scope yet"}</span></span><Icon name="chevronRight" size={16} /></button>
          <button class="list-row" onclick={() => app.go("hosts")}><span class="txt"><strong>Saved logins</strong><span class="sub">{p.hosts.length} saved</span></span><Icon name="chevronRight" size={16} /></button>
        </div>
        <div class="inline">
          <button class="btn" onclick={exportProject}><Icon name="download" size={15} /> Export project file</button>
          <button class="btn" onclick={() => { p.archived = !p.archived; app.touch(); app.toast(p.archived ? `Archived ${p.name}` : `Unarchived ${p.name}`); }}><Icon name="archive" size={15} /> {p.archived ? "Unarchive" : "Archive"}</button>
          <button class="btn danger" onclick={() => app.deleteEngagement(app.projectId)}><Icon name="trash" size={15} /> Delete project</button>
        </div>
      {:else if cat === "general"}
        <div class="card group">
          <div class="row"><span class="label">Appearance</span>
            <div class="segmented">
              {#each [["system", "System"], ["light", "Light"], ["dark", "Dark"]] as [v, l] (v)}<button class:on={prefs.appearance === v} onclick={() => { prefs.appearance = v as typeof prefs.appearance; savePrefs(); }}>{l}</button>{/each}
            </div>
          </div>
          <div class="row"><label class="label" for="s-font">Terminal font size</label><input id="s-font" class="field" type="number" min="9" max="24" bind:value={prefs.terminalFontSize} onchange={savePrefs} style="width:80px" /></div>
          <div class="row"><label class="label" for="s-pub">Show my public IP address<span class="muted sub">Asks Cloudflare (1.1.1.1) which address your traffic comes from.</span></label><input id="s-pub" type="checkbox" class="switch" bind:checked={prefs.publicIpLookup} onchange={savePrefs} /></div>
        </div>
        <AppIconPicker />
        <p class="muted small">Language: English. More languages can be added through the translation files in <span class="mono">src/i18n</span>.</p>
      {:else if cat === "alerts"}
        <div class="card group">
          <div class="row"><span class="label">Notifications<span class="muted sub">For failing backups now; device alerts and monitoring use the same permission.</span></span><button class="btn sm" onclick={notifications}>Allow</button></div>
          <div class="row"><label class="label" for="s-wifi">Background work only on Wi‑Fi<span class="muted sub">Backups and sync on phones and tablets</span></label><input id="s-wifi" type="checkbox" class="switch" bind:checked={prefs.mobileWifiOnly} onchange={savePrefs} /></div>
          <div class="row"><label class="label" for="s-charge">Background work only while charging<span class="muted sub">Phones and tablets</span></label><input id="s-charge" type="checkbox" class="switch" bind:checked={prefs.mobileChargingOnly} onchange={savePrefs} /></div>
        </div>
      {:else if cat === "agent"}
        <p class="muted">Sign in to your own FluidNettest server (the Docker image) to run tools from it as an always-on Agent, and to sync projects end to end encrypted between your devices. The browser uses the Agent for scans, and iPhone uses it for packet capture, which iOS doesn't allow apps to do.</p>
        <SyncSettings />
      {:else if cat === "backups"}
        <div class="card group">
          <div class="row"><label class="label" for="s-keep">Local backups to keep</label><input id="s-keep" class="field" type="number" min="1" max="500" bind:value={prefs.backupCount} onchange={savePrefs} style="width:80px" /></div>
        </div>
        <BackupDestinations />
      {:else if cat === "security"}
        <h3 class="sub-h">App lock</h3>
        <AppLockSettings />
        <h3 class="sub-h">Encryption</h3>
        <div class="card">
          <dl class="kv">
            <dt>Workspace</dt><dd>Encrypted with XChaCha20-Poly1305. Each save uses a fresh data key, wrapped by a master key held by {protection?.protection === "keychain" ? "the system keychain" : "this device"}. With the app lock on, it's sealed again with a key only your PIN, password or recovery words unwrap.</dd>
            <dt>Saved passwords and keys</dt><dd>{protection ? (protection.protection === "keychain" ? "Encrypted with a key in the system keychain." : "Kept in a file only your account can read.") : "Checking…"} {protection?.note ?? ""}</dd>
            <dt>Sync</dt><dd>End-to-end encrypted with a key from your sync passphrase (Argon2id). The server only stores ciphertext.</dd>
            <dt>Backups</dt><dd>Encrypted by default (Argon2id and XChaCha20-Poly1305), with a key ID and version header.</dd>
            <dt>Telemetry</dt><dd>None. Update checks send no personal data.</dd>
          </dl>
        </div>
      {:else if cat === "integrations"}
        <p class="muted">Integrations bring in devices and traffic from systems you already run. They're on the roadmap; none is connected yet.</p>
        <div class="card flush">
          {#each INTEGRATIONS as [name, text] (name)}
            <div class="list-row static"><span class="txt"><strong>{name}</strong><span class="sub">{text}</span></span><span class="planned">Planned</span></div>
          {/each}
        </div>
      {:else}
        <AboutUpdates />
      {/if}
    </section>
  {/if}
</div>

<style>
  .settings.two { display: grid; grid-template-columns: 280px minmax(0, 1fr); align-items: start; gap: 24px; max-width: 1100px; }
  .cats { display: flex; flex-direction: column; gap: 12px; }
  .two .cats { position: sticky; top: 0; }
  .pane { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
  .pane-title { margin: 0 !important; font-size: 20px !important; }
  .list-row.on { background: var(--accent-soft); }
  .list-row.static { cursor: default; }
  .sub { display: block; font-size: 12px; }
  .sub-h { margin: 4px 0 0; font-size: 13px; font-weight: 600; color: var(--secondary); }
  .planned { font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 99px; background: color-mix(in srgb, var(--purple, #af52de) 18%, transparent); color: var(--purple, #af52de); }
  :global([data-width="compact"]) .cats :global(h1),
  :global([data-width="compact"]) .pane-title { display: none; }
</style>
