<script lang="ts">
  import { focusOnMount } from "../focus";
  // A project's first tab: its scope, the network you're on, devices and saved logins in one
  // list, alerts that each open their page and offer an action, and recent activity.
  import { onMount } from "svelte";
  import { app } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { where } from "../../core/api";
  import { sync } from "../../sync/client.svelte";
  import { counts } from "../../core/report";
  import { suggestions } from "../../core/intel";
  import { addDevice, displayName, loginOf } from "../../core/devices";
  import type { DeviceRec } from "../../core/project";
  import { RISKY } from "../nav";
  import Icon from "../components/Icon.svelte";
  import Tile from "../components/Tile.svelte";
  import DeviceAvatar from "../components/DeviceAvatar.svelte";
  import NetworkCard from "../components/NetworkCard.svelte";
  import DeviceSheet from "../components/DeviceSheet.svelte";
  import { discoverState, findDevices, openDevice, scanTarget } from "../netactions.svelte";

  const p = $derived(app.project);
  const engine = $derived(where("network_info"));
  const unavailable = $derived(engine === "none" || engine === "browser");
  const devices = $derived(p.devices ?? []);
  const c = $derived(counts(p.findings));
  const openCount = $derived(c.critical + c.high + c.medium + c.low);
  const scope = $derived(p.scope?.include ?? []);
  const kept = session(app.projectId, "overview", () => ({
    filter: "",
    adding: false,
    addr: "",
  }));
  let naming = $state<{ id: string; known?: boolean } | null>(null);

  const shown = $derived(
    devices.filter((d) => !kept.filter || [d.ip, d.label, d.hostname, d.vendor, d.kind, d.mac, d.note].join(" ").toLowerCase().includes(kept.filter.toLowerCase())),
  );
  const risky = (d: DeviceRec) => (d.ports ?? []).filter((x) => RISKY[x]);

  interface Alert {
    id: string;
    icon: string;
    tone: "warn" | "info";
    text: string;
    open: () => void;
    actions: [string, () => void][];
  }
  const alerts = $derived.by(() => {
    const out: Alert[] = [];
    for (const d of devices.filter((x) => x.isNew && !x.known)) {
      out.push({
        id: "new-" + d.id,
        icon: "info",
        tone: "info",
        text: `New on this network: ${displayName(d)} (${d.ip}), first seen ${new Date(d.firstSeen).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" })}.`,
        open: () => openDevice(d.id),
        actions: [
          ["Name it", () => (naming = { id: d.id, known: true })],
          ["It's mine", () => markKnown(d)],
          ["Scan", () => scanTarget(d.ip)],
        ],
      });
    }
    for (const d of devices) {
      const r = risky(d).filter((x) => RISKY[x][1] === "high");
      if (r.length)
        out.push({
          id: "risk-" + d.id,
          icon: "warning",
          tone: "warn",
          text: `${displayName(d)} has ${r.map((x) => x).join(", ")} open. ${RISKY[r[0]][0]}`,
          open: () => openDevice(d.id),
          actions: [["Scan now", () => scanTarget(d.ip)]],
        });
    }
    if (c.critical + c.high)
      out.push({
        id: "findings",
        icon: "warning",
        tone: "warn",
        text: `${c.critical + c.high} critical or high finding${c.critical + c.high > 1 ? "s" : ""} still open.`,
        open: () => app.go("findings"),
        actions: [["Review", () => app.go("findings")]],
      });
    return out.slice(0, 6);
  });

  function markKnown(d: DeviceRec) {
    d.known = true;
    d.isNew = false;
    app.touch();
    app.toast(`Marked ${displayName(d)} as yours`, "success");
  }

  function add() {
    const a = kept.addr.trim();
    if (!a) return;
    const r = addDevice(p.devices ?? [], a);
    if (!r.existed) {
      p.devices = r.devices;
      app.touch();
    }
    kept.adding = false;
    kept.addr = "";
    openDevice(r.device.id);
  }

  // Saved logins from before devices existed get a device each, so they're in the one list.
  onMount(() => {
    const missing = p.hosts.filter((h) => !(p.devices ?? []).some((d) => loginOf(d, [h])));
    if (!missing.length) return;
    let list = p.devices ?? [];
    for (const h of missing) {
      const r = addDevice(list, h.address);
      if (!r.existed) {
        r.device.label = h.name !== h.address ? h.name : undefined;
        r.device.mac = h.mac;
        r.device.note = h.notes || undefined;
        list = r.devices;
      }
    }
    p.devices = list;
    app.touch();
  });
</script>

<div class="page">
  <div class="head">
    <div class="titles">
      <h1>{p.name}</h1>
      <span class="muted">{p.client && p.client !== p.name ? `${p.client} · ` : ""}{devices.length} device{devices.length === 1 ? "" : "s"}{#if engine === "agent"} · seen from your Agent ({sync.saved?.server}){/if}</span>
    </div>
  </div>

  {#if app.temp}
    <div class="card note info">
      <Icon name="bolt" />
      <span class="grow"><strong>Quick test.</strong> Nothing here is saved. Keep it as a project to come back to it.</span>
      <button class="btn sm primary" onclick={() => app.keepTemp()}>Keep</button>
    </div>
  {/if}

  <button class="card scope" onclick={() => app.go("engagement")}>
    <Tile name="shield" color="blue" />
    <span class="grow">
      <strong>Scope</strong>
      <span class="muted small">
        {#if scope.length}<span class="mono">{scope.slice(0, 3).join(", ")}</span>{scope.length > 3 ? ` and ${scope.length - 3} more` : ""}{p.scope?.exclude.length ? ` · ${p.scope.exclude.length} excluded` : ""}
        {:else}Not set. The first scan asks whether the target is yours to test.{/if}
      </span>
    </span>
    <span class="muted small scope-link">Scope and report</span>
    <Icon name="chevronRight" size={16} />
  </button>

  {#if unavailable}
    <div class="card note">
      <Icon name="info" />
      <span>A browser can't read your network or scan it. Install the FluidNettest app on this device, or <button class="link" onclick={() => app.go("settings", { settings: "agent" })}>connect an Agent</button> to run scans from your own server. DNS, Whois and the subnet calculator work here.</span>
    </div>
  {:else}
    <NetworkCard />
    <div class="actions">
      <button class="btn primary lg" onclick={() => findDevices()} disabled={discoverState.busy}>
        {#if discoverState.busy}<span class="spinner light"></span> Finding devices…{:else}<Icon name="network" /> Find devices{/if}
      </button>
      <button class="btn lg" onclick={() => app.go("scan")}><Icon name="radar" /> Scan ports</button>
    </div>
  {/if}

  {#if alerts.length}
    <h2>Alerts</h2>
    <div class="card flush">
      {#each alerts as a (a.id)}
        <div class="alert">
          <button class="alert-main" onclick={a.open}>
            <span class="alert-icon {a.tone}"><Icon name={a.icon} size={18} /></span>
            <span class="grow">{a.text}</span>
            <Icon name="chevronRight" size={16} />
          </button>
          <div class="chips alert-actions">{#each a.actions as [label, fn] (label)}<button class="chip" onclick={fn}>{label}</button>{/each}</div>
        </div>
      {/each}
    </div>
  {/if}

  <div class="sec-head">
    <h2>Devices and logins {#if devices.length}<span class="muted">{devices.length}</span>{/if}</h2>
    <span class="inline">
      {#if devices.length > 8}<input class="field filter" placeholder="Filter" bind:value={kept.filter} aria-label="Filter devices" />{/if}
      <button class="btn sm plain" onclick={() => (kept.adding = true)}><Icon name="plus" size={15} /> Add</button>
    </span>
  </div>
  {#if devices.length}
    <div class="card flush">
      {#each shown as d (d.id)}
        {@const login = loginOf(d, p.hosts)}
        {@const r = risky(d)}
        <button class="list-row" onclick={() => openDevice(d.id)}>
          <DeviceAvatar device={d} />
          <span class="txt">
            <strong>{displayName(d)}{#if d.ip === app.net?.local_ip}<span class="muted"> (this device)</span>{:else if d.ip === app.net?.gateway}<span class="muted"> (gateway)</span>{/if}</strong>
            <span class="sub"><span class="mono">{d.ip}</span>{d.label && d.hostname ? ` · ${d.hostname}` : ""}{d.vendor ? ` · ${d.vendor}` : d.kind && d.label ? ` · ${d.kind}` : ""}{d.ports?.length ? ` · ${d.ports.length} open port${d.ports.length > 1 ? "s" : ""}` : ""}</span>
          </span>
          {#if d.isNew && !d.known}<span class="tagx new">New</span>{/if}
          {#if login}<span class="tagx" title="Saved login"><Icon name="key" size={13} /> Login</span>{/if}
          {#if r.length}<span class="badge sev-{r.some((x) => RISKY[x][1] === 'high') ? 'high' : 'medium'}">{r.length} risk{r.length > 1 ? "s" : ""}</span>{/if}
          <Icon name="chevronRight" size={16} />
        </button>
      {:else}<div class="empty">No devices match.</div>{/each}
    </div>
  {:else}
    <div class="card empty-card">
      {#if discoverState.busy}<span class="spinner"></span> Looking for devices on {app.net?.cidr || "your network"}. This takes about 10 to 30 seconds.
      {:else}<img src="./art/sonar.svg" alt="" width="88" height="88" /><span class="muted">No devices yet. Find devices lists everything on {app.net?.cidr || "your network"}, or Add one by address (a server, a website).</span>{/if}
    </div>
  {/if}

  {#if openCount}
    <button class="card scope" onclick={() => app.go("findings")}>
      <Tile name="warning" color="red" />
      <span class="grow"><strong>{openCount} open finding{openCount > 1 ? "s" : ""}</strong></span>
      <span class="sevs">{#each ["critical", "high", "medium", "low"] as k}{#if c[k as keyof typeof c]}<span class="badge sev-{k}">{c[k as keyof typeof c]} {k}</span>{/if}{/each}</span>
      <Icon name="chevronRight" size={16} />
    </button>
  {/if}

  {#if app.project.intelEntities?.length || app.project.intelRoe}
    {@const n = suggestions(app.project).length}
    <button class="card scope" onclick={() => app.go("intel")}>
      <Tile name="graph" color="indigo" />
      <span class="grow"><strong>Intel</strong> <span class="muted small">{app.project.intelEntities?.length ?? 0} entities from {app.project.intelSources?.length ?? 0} sources{n ? ` · ${n} possible finding${n > 1 ? "s" : ""}` : ""}</span></span>
      <Icon name="chevronRight" size={16} />
    </button>
  {/if}

  {#if p.wifiSites?.length}
    {@const pts = p.wifiSites.reduce((a, s) => a + s.floors.reduce((b, f) => b + f.snapshots.reduce((c2, sn) => c2 + sn.points.length, 0), 0), 0)}
    <button class="card scope" onclick={() => app.go("wifi")}>
      <Tile name="wifi" color="blue" />
      <span class="grow"><strong>Wi‑Fi survey</strong> <span class="muted small">{p.wifiSites.map((s) => s.name).join(", ")} · {pts} measured point{pts === 1 ? "" : "s"}</span></span>
      <Icon name="chevronRight" size={16} />
    </button>
  {/if}

  {#if app.history.length}
    <h2>Recent activity</h2>
    <div class="card flush">
      {#each app.history.slice(0, 5) as h (h.id)}
        <div class="hist">
          <span class="muted small">{new Date(h.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
          <span class="grow"><strong>{h.tool}</strong> <span class="mono small">{h.target}</span><span class="sub muted small">{#if !h.ok}Failed: {/if}{h.summary}</span></span>
        </div>
      {/each}
    </div>
  {/if}
</div>

{#if kept.adding}
  <div class="sheet-scrim" role="presentation" onclick={() => (kept.adding = false)}>
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <form class="sheet card" aria-labelledby="ad-t" onclick={(e) => e.stopPropagation()} onkeydown={(e) => e.key === "Escape" && (kept.adding = false)} onsubmit={(e) => { e.preventDefault(); add(); }}>
      <h2 id="ad-t">Add a device</h2>
      <label>IP address or hostname
        <input class="field" use:focusOnMount bind:value={kept.addr} placeholder="192.168.1.20 or vps.example.net" autocapitalize="off" spellcheck="false" />
      </label>
      <span class="muted small">For a server or a device a scan can't see. You can name it and add a login on the next screen.</span>
      <div class="actions"><button type="button" class="btn" onclick={() => (kept.adding = false)}>Cancel</button><button class="btn primary" disabled={!kept.addr.trim()}>Add</button></div>
    </form>
  </div>
{/if}

{#if naming}<DeviceSheet id={naming.id} markKnown={naming.known} onclose={() => (naming = null)} />{/if}

<style>
  .scope { display: flex; align-items: center; gap: 12px; border: 0; color: inherit; font: inherit; text-align: left; cursor: pointer; width: 100%; }
  .scope .grow { display: flex; flex-direction: column; gap: 2px; }
  .scope > :global(svg:last-child) { color: var(--tertiary); }
  .actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .actions .btn { height: 48px; font-size: 15px; font-weight: 600; border-radius: 12px; }
  .alert { border-bottom: 0.5px solid var(--separator); padding-bottom: 10px; }
  .alert:last-child { border-bottom: 0; }
  .alert-main { display: flex; align-items: flex-start; gap: 10px; width: 100%; padding: 12px 16px 6px; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; line-height: 1.4; }
  .alert-main > :global(svg:last-child) { color: var(--tertiary); margin-top: 2px; }
  .alert-icon { display: grid; flex: none; }
  .alert-icon.warn { color: var(--orange); }
  .alert-icon.info { color: var(--accent); }
  .alert-actions { padding: 0 16px 0 44px; }
  .filter { width: 140px; height: 32px; }
  .tagx { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; padding: 2px 8px; border-radius: 99px; background: var(--fill); color: var(--secondary); flex: none; }
  .tagx.new { background: var(--accent); color: #fff; }
  .empty-card img { flex: none; margin: -6px; }
  .empty-card { display: flex; gap: 10px; align-items: center; line-height: 1.45; }
  .sevs { display: flex; gap: 4px; flex-wrap: wrap; }
  .hist { display: flex; gap: 12px; padding: 10px 16px; border-bottom: 0.5px solid var(--separator); align-items: baseline; }
  .hist .sub { display: block; }
  :global([data-width="compact"]) .scope-link { display: none; }
  .spinner.light { border-color: rgb(255 255 255 / 35%); border-top-color: #fff; }
</style>
