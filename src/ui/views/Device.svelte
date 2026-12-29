<script lang="ts">
  import { focusOnMount } from "../focus";
  // One device: your name and notes, known or unknown, identity (IP, MACs, hostnames and linked
  // addresses), its login, findings about it, quick actions, and Forget.
  import { app } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { addressesOf, checkLink, displayName, forget, loginOf } from "../../core/devices";
  import { isTauri } from "../platform";
  import { isIOS, isMobileApp } from "../mobile";
  import { RISKY } from "../nav";
  import Icon from "../components/Icon.svelte";
  import DeviceAvatar from "../components/DeviceAvatar.svelte";
  import DeviceSheet from "../components/DeviceSheet.svelte";
  import { scanTarget } from "../netactions.svelte";

  const p = $derived(app.project);
  const d = $derived((p.devices ?? []).find((x) => x.id === app.deviceId));
  const login = $derived(d ? loginOf(d, p.hosts) : undefined);
  const findings = $derived.by(() => {
    if (!d) return [];
    const all = addressesOf(d);
    return p.findings.filter((f) => {
      const t = f.target.toLowerCase().replace(/^[a-z]+:\/\//, "").split(/[/:]/)[0];
      return all.includes(t);
    });
  });
  const self = $derived(!!d && d.ip === app.net?.local_ip);
  const remote = $derived(!!d && !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|fe80:|fd)/i.test(d.ip));
  const platform = isMobileApp ? (isIOS ? "iOS" : "Android") : "";

  let naming = $state<{ focus: "name" | "note"; known?: boolean } | null>(null);
  const kept = session(app.projectId, `device ${app.deviceId}`, () => ({
    linking: false,
    linkValue: "",
    linkNote: "",
  }));
  let linkError = $state("");

  function setKnown(v: boolean) {
    if (!d) return;
    d.known = v;
    d.isNew = false;
    app.touch();
    app.toast(v ? `Marked ${displayName(d)} as yours` : `${displayName(d)} is unknown again`);
  }

  function setFollow(v: boolean) {
    if (!d) return;
    d.follow = v ? undefined : false;
    app.touch();
  }

  function link() {
    if (!d) return;
    const r = checkLink(p.devices ?? [], d, kept.linkValue, kept.linkNote);
    if (!r.ok) {
      linkError = r.error;
      return;
    }
    d.links = [...(d.links ?? []), r.link];
    app.touch();
    kept.linking = false;
    kept.linkValue = kept.linkNote = linkError = "";
    app.toast(`Linked ${r.link.v}`, "success");
  }

  function unlink(i: number) {
    if (!d?.links) return;
    d.links = d.links.filter((_, n) => n !== i);
    app.touch();
  }

  async function forgetIt() {
    if (!d) return;
    const name = displayName(d);
    const ok = await app.confirm(
      `Forget ${name}?`,
      `This clears your name, notes, linked addresses${login ? ", its saved login" : ""} and monitoring history. Findings about it stay. If a scan sees it again, it shows up as an unknown device.`,
      "Forget",
      undefined,
      true,
    );
    if (!ok) return;
    if (login) {
      const { secrets } = await import("../../backup/env");
      const { secretId } = await import("../hosts");
      await secrets.removeAll(secretId(login)).catch(() => {});
    }
    const r = forget(p.devices ?? [], p.hosts, d.id);
    p.devices = r.devices;
    p.hosts = r.hosts;
    app.touch();
    app.go("overview");
    app.toast(`Forgot ${name}`);
  }

  function addLogin() {
    if (!d) return;
    app.handoff = { tool: "hosts-add", target: `${d.ip}\n${displayName(d)}` };
    app.view = "hosts";
  }
  function openLogin(tool: "hosts-term" | "hosts-edit") {
    if (!login) return;
    app.handoff = { tool, target: login.id };
    app.view = "hosts";
  }
  function audit() {
    if (!login) return;
    app.handoff = { tool: "audit_server", target: login.id };
    app.view = "audit";
  }
</script>

{#if !d}
  <div class="page"><div class="card empty">This device isn't in {p.name} anymore. <button class="link" onclick={() => app.go("overview")}>Back to the overview</button></div></div>
{:else}
  <div class="page">
    <div class="head">
      <DeviceAvatar device={d} size={56} />
      <div class="titles">
        <h1>{displayName(d)}</h1>
        <span class="muted">{d.kind || "Unknown kind"}{d.vendor ? ` · ${d.vendor}` : ""}{#if d.label && d.hostname} · hostname <span class="mono">{d.hostname}</span>{/if}</span>
      </div>
      <button class="btn sm" onclick={() => (naming = { focus: "name" })}><Icon name="edit" size={15} /> {d.label ? "Rename" : "Name it"}</button>
    </div>

    {#if !d.label && !d.hostname && !self}
      <div class="card note info">
        <Icon name="info" />
        <span class="grow"><strong>What is this?</strong> It has no hostname{d.vendor ? "" : " and an unknown vendor"}. Give it a name once you know, so you'll recognize it next time.</span>
        <button class="btn sm primary" onclick={() => (naming = { focus: "name" })}>Name it</button>
      </div>
    {/if}

    {#if d.note}
      <button class="card note-card" onclick={() => (naming = { focus: "note" })}>
        <Icon name="note" />
        <span class="grow"><span class="muted small">Your notes</span><span class="note-text">{d.note}</span></span>
        <Icon name="edit" size={16} />
      </button>
    {:else if !self}
      <button class="btn plain sm add-note" onclick={() => (naming = { focus: "note" })}><Icon name="plus" size={15} /> Add a note</button>
    {/if}

    <div class="actions3">
      <button class="btn primary" onclick={() => scanTarget(d.ip)}><Icon name="radar" size={16} /> Scan</button>
      {#if login}<button class="btn" onclick={() => openLogin("hosts-term")}><Icon name="terminal" size={16} /> Terminal</button>
      {:else}<button class="btn" onclick={addLogin}><Icon name="key" size={16} /> Add login</button>{/if}
      <button class="btn" onclick={() => app.go("capture", { target: d.ip })}><Icon name="packet" size={16} /> Capture</button>
    </div>

    {#if d.isNew && !d.known}
      <div class="card note info">
        <Icon name="info" />
        <div class="grow">
          <strong>New on this network.</strong> First seen {new Date(d.firstSeen).toLocaleString()}.
          <div class="inline" style="margin-top:8px">
            <button class="btn sm primary" onclick={() => (naming = { focus: "name", known: true })}>Name it and mark as known</button>
            <button class="btn sm" onclick={() => setKnown(true)}>It's mine</button>
          </div>
        </div>
      </div>
    {:else if !self && !remote}
      <div class="inline small muted known-row">
        <Icon name={d.known ? "check" : "info"} size={16} />
        <span class="grow">{d.known ? "Known device. You marked it as yours." : "Not marked as yours yet."}</span>
        <button class="btn sm plain" onclick={() => setKnown(!d.known)}>{d.known ? "Mark as unknown" : "Mark as known"}</button>
      </div>
    {/if}

    <div class="sec-head">
      <h2>Identity</h2>
      <button class="btn sm plain" onclick={() => (kept.linking = true)}><Icon name="plus" size={15} /> Link an address</button>
    </div>
    <div class="card flush">
      <div class="kvrow"><span class="k">IP now</span><span class="v mono">{d.ip}</span></div>
      <div class="kvrow">
        <span class="k">MAC</span>
        <span class="v">
          {#if d.mac}<span class="mono">{d.mac}</span>
          {:else}<span class="muted">{remote ? "Not on this network" : platform ? `Hidden by ${platform}` : "Not seen yet"}</span>
            {#if !remote && platform}<span class="sub">{platform} hides other devices' MACs from apps. Your Agent or the desktop app shows them.</span>{/if}
          {/if}
        </span>
      </div>
      {#if d.hostname}<div class="kvrow"><span class="k">Hostname</span><span class="v mono">{d.hostname}</span></div>{/if}
      {#each d.links ?? [] as l, i (l.t + l.v)}
        <div class="kvrow">
          <span class="k">{l.t}</span>
          <span class="v"><span class="mono">{l.v}</span>{#if l.note}<span class="sub">{l.note}</span>{/if}</span>
          <button class="btn sm plain icon" aria-label="Unlink {l.v}" title="Unlink" onclick={() => unlink(i)}><Icon name="close" size={15} /></button>
        </div>
      {/each}
      <div class="kvrow">
        <span class="k">Open ports</span>
        <span class="v">
          {#if d.ports?.length}<span class="chips">{#each d.ports as port (port)}<span class="chip mini mono" class:risk={RISKY[port]} title={RISKY[port]?.[0]}>{port}</span>{/each}</span>
          {:else}<span class="muted">None found yet</span>{/if}
        </span>
      </div>
      <div class="kvrow">
        <span class="k">Login</span>
        <span class="v">
          {#if login}<span class="mono">{login.user}@{login.address}{login.port !== 22 ? `:${login.port}` : ""}</span><span class="sub">{login.auth === "key" ? "SSH key" : login.auth === "password" ? "Password" : "No password"} · encrypted on this device, never synced</span>
          {:else}<span class="muted">None saved</span>{/if}
        </span>
        {#if login}<button class="btn sm plain" onclick={() => openLogin("hosts-edit")}>Edit</button>{:else}<button class="btn sm plain" onclick={addLogin}>Add</button>{/if}
      </div>
    </div>
    {#if !self && !remote}
      <div class="card group">
        <div class="row">
          <label class="label" for="dv-follow">Follow it when its address changes
            <span class="muted sub">{d.follow !== false ? `Matched by ${d.mac || d.links?.some((l) => l.t === "MAC") ? "MAC" : d.hostname ? "hostname" : "IP until a scan sees its MAC"}${d.links?.length ? ` and ${d.links.length} linked address${d.links.length > 1 ? "es" : ""}` : ""}. If it gets a new IP, your name, notes and history move with it.` : "Off: a new IP shows up as a new device."}</span>
          </label>
          <input id="dv-follow" type="checkbox" class="switch" checked={d.follow !== false} onchange={(e) => setFollow((e.currentTarget as HTMLInputElement).checked)} />
        </div>
      </div>
    {/if}

    {#if findings.length}
      <h2>Findings</h2>
      <div class="card flush">
        {#each findings as f (f.id)}
          <button class="list-row" onclick={() => app.go("findings")}>
            <span class="badge sev-{f.severity}">{f.severity}</span>
            <span class="txt"><strong>{f.title}</strong><span class="sub">{f.status}</span></span>
            <Icon name="chevronRight" size={16} />
          </button>
        {/each}
      </div>
    {/if}

    <h2>More actions</h2>
    <div class="chips">
      <button class="chip" onclick={() => app.go("tools", { tool: "ping", target: d.ip })}><Icon name="bolt" size={14} /> Ping</button>
      {#if d.mac}<button class="chip" onclick={() => app.go("tools", { tool: "wol", target: d.mac })}><Icon name="power" size={14} /> Wake</button>{/if}
      {#if d.ports?.includes(443)}<button class="chip" onclick={() => app.go("tools", { tool: "tls", target: `${d.ip}:443` })}><Icon name="lock" size={14} /> Check TLS</button>{/if}
      {#if d.ports?.some((x) => [80, 443, 8080, 8443].includes(x))}<button class="chip" onclick={() => app.go("tools", { tool: "web", target: `http${d.ports?.includes(443) ? "s" : ""}://${d.ip}` })}><Icon name="globe" size={14} /> Website security</button>{/if}
      {#if login && isTauri}<button class="chip" onclick={audit}><Icon name="server" size={14} /> Audit its settings</button>{/if}
    </div>
    {#if !login && !self}
      <div class="card note"><Icon name="server" /><span class="grow">Add a login to open a terminal and audit this device's settings.</span><button class="btn sm" onclick={addLogin}>Add login</button></div>
    {/if}

    {#if !self}
      <div class="forget">
        <button class="btn danger" onclick={forgetIt}><Icon name="trash" size={16} /> Forget this device</button>
        <span class="muted small">Clears your name, notes, linked addresses, login and monitoring history. Findings stay.</span>
      </div>
    {/if}
  </div>

  {#if naming}<DeviceSheet id={d.id} focus={naming.focus} markKnown={naming.known} onclose={() => (naming = null)} />{/if}

  {#if kept.linking}
    <div class="sheet-scrim" role="presentation" onclick={() => (kept.linking = false)}>
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
      <form class="sheet card" aria-labelledby="ln-t" onclick={(e) => e.stopPropagation()} onkeydown={(e) => e.key === "Escape" && (kept.linking = false)} onsubmit={(e) => { e.preventDefault(); link(); }}>
        <h2 id="ln-t">Link an address to {displayName(d)}</h2>
        <span class="muted small">Another IP, a MAC (like its Wi‑Fi and Ethernet adapters) or a hostname. Scans that see any of them count as this device.</span>
        <label>Address
          <input class="field mono" use:focusOnMount bind:value={kept.linkValue} oninput={() => (linkError = "")} placeholder="192.168.1.57, 18:C0:4D:7A:3B:61 or nas.home.arpa" autocapitalize="off" spellcheck="false" />
        </label>
        <label>Note (optional)
          <input class="field" bind:value={kept.linkNote} placeholder="Its Ethernet adapter" />
        </label>
        {#if linkError}<span class="error small" role="alert">{linkError}</span>{/if}
        <div class="actions"><button type="button" class="btn" onclick={() => (kept.linking = false)}>Cancel</button><button class="btn primary" disabled={!kept.linkValue.trim()}>Link</button></div>
      </form>
    </div>
  {/if}
{/if}

<style>
  .note-card { display: flex; gap: 10px; align-items: flex-start; border: 0; color: inherit; font: inherit; text-align: left; cursor: pointer; width: 100%; }
  .note-card .grow { display: flex; flex-direction: column; gap: 2px; }
  .note-text { white-space: pre-wrap; line-height: 1.45; }
  .note-card > :global(svg:last-child) { color: var(--tertiary); }
  .add-note { align-self: flex-start; }
  .actions3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  .actions3 .btn { height: 44px; }
  .known-row { padding: 0 4px; }
  .sub { display: block; font-size: 12px; }
  .forget { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; margin-top: 8px; }
  .error { color: var(--red); }
</style>
