<script lang="ts">
  import { app, type View } from "../state.svelte";
  import { mod } from "../platform";
  import Icon from "./Icon.svelte";
  import { openHistory } from "../history.svelte";
  import { TOOLS } from "../nav";
  import { isTemp } from "../state.svelte";
  import { matches } from "../../core/projects";
  import { displayName } from "../../core/devices";

  interface Item { id: string; title: string; group: string; icon?: string; shortcut?: string; run: () => void }
  let q = $state("");
  let idx = $state(0);
  const view = (v: View, tool?: string) => () => app.go(v, { tool });
  const all: Item[] = [
    { id: "v-projects", title: "Projects", group: "Go to", icon: "folder", run: () => void app.toProjects() },
    { id: "v-over", title: "Overview: devices and logins", group: "Go to", icon: "layers", run: view("overview") },
    { id: "v-scan", title: "Port scan", group: "Go to", icon: "radar", run: view("scan") },
    { id: "v-cap", title: "Capture and inspect packets", group: "Go to", icon: "packet", run: view("capture") },
    { id: "v-wifi", title: "Wi‑Fi survey, heatmaps and planning", group: "Go to", icon: "wifi", run: view("wifi") },
    { id: "v-tools", title: "Tools", group: "Go to", icon: "grid", run: view("tools") },
    { id: "v-find", title: "Findings", group: "Go to", icon: "warning", run: view("findings") },
    { id: "v-hosts", title: "Saved logins and SSH", group: "Go to", icon: "terminal", run: view("hosts") },
    { id: "v-audit", title: "Audit a server or Docker host", group: "Go to", icon: "server", run: view("audit") },
    { id: "v-hist", title: "History: earlier scans and tool runs", group: "Go to", icon: "history", run: () => openHistory("all") },
    { id: "v-eng", title: "Scope and report", group: "Go to", icon: "doc", run: view("engagement") },
    { id: "v-set", title: "Settings", group: "Go to", icon: "gear", shortcut: ",", run: view("settings") },
    ...TOOLS.filter((t) => !t.open).map((t) => ({ id: "t-" + t.id, title: t.title, group: "Tool", icon: t.icon, run: view("tools", t.id) })),
    { id: "a-quick", title: "Quick test (not saved)", group: "Action", icon: "bolt", run: () => void app.quickTest() },
    { id: "a-new", title: "New project", group: "Action", icon: "plus", run: async () => { const n = await app.ask("New project", "A name for this project, such as a client, site or your homelab."); if (n?.trim()) app.newProject(n.trim()); } },
    { id: "a-backup", title: "Back up now", group: "Action", icon: "save", run: () => app.backupNow("Manual").then(() => app.toast("Backed up", "success")) },
  ];
  const items = $derived.by(() => {
    const s = q.toLowerCase().trim();
    const engs: Item[] = app.projects
      .filter((p) => s && !isTemp(p) && matches(p, s))
      .map((p) => ({ id: "e-" + app.idOf(p), title: `Open ${p.name}`, group: "Project", icon: "layers", run: () => void app.openProject(app.idOf(p)) }));
    const devices: Item[] = (app.projects.length ? app.project.devices ?? [] : [])
      .filter((d) => s && [d.ip, d.label, d.hostname, d.mac, d.note].join(" ").toLowerCase().includes(s))
      .map((d) => ({ id: "d-" + d.id, title: `${displayName(d)} (${d.ip})`, group: "Device", icon: "network", run: () => app.go("device", { device: d.id }) }));
    return [...engs, ...devices, ...all.filter((a) => !s || `${a.group} ${a.title}`.toLowerCase().includes(s))].slice(0, 60);
  });

  function run(i: number) {
    const it = items[i];
    if (!it) return;
    app.palette = false;
    it.run();
  }

  function key(e: KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      idx = Math.min(items.length - 1, idx + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      idx = Math.max(0, idx - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      run(idx);
    } else if (e.key === "Escape") app.palette = false;
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="scrim" onclick={(e) => e.target === e.currentTarget && (app.palette = false)}>
  <div class="pal" role="dialog" aria-label="Command palette">
    <div class="in">
      <Icon name="search" size={17} />
      <!-- svelte-ignore a11y_autofocus -->
      <input autofocus placeholder="Search projects, devices, screens and tools" bind:value={q} oninput={() => (idx = 0)} onkeydown={key} />
    </div>
    <div class="res scroll">
      {#each items as it, i (it.id)}
        <button class:on={i === idx} onmouseenter={() => (idx = i)} onclick={() => run(i)}>
          <Icon name={it.icon ?? "chevronRight"} size={15} />
          <span class="t">{it.title}</span>
          <span class="g">{it.group}</span>
          {#if it.shortcut}<kbd>{mod}{it.shortcut}</kbd>{/if}
        </button>
      {:else}
        <div class="muted none">No matches</div>
      {/each}
    </div>
  </div>
</div>

<style>
  .scrim {
    position: fixed;
    inset: 0;
    z-index: 1100;
    display: grid;
    place-items: start center;
    padding-top: min(14vh, 96px);
    background: rgba(0, 0, 0, 0.12);
  }
  .pal {
    width: min(600px, 92vw);
    background: var(--surface);
    backdrop-filter: saturate(180%) blur(30px);
    -webkit-backdrop-filter: saturate(180%) blur(30px);
    border-radius: 14px;
    box-shadow: var(--shadow), 0 30px 80px rgba(0, 0, 0, 0.3);
    overflow: hidden;
  }
  .in {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 16px;
    height: 52px;
    border-bottom: 0.5px solid var(--separator);
    color: var(--secondary);
  }
  .in input {
    flex: 1;
    border: none;
    background: none;
    outline: none;
    font-size: 17px;
    color: var(--label);
  }
  .res {
    /* Fits above the on-screen keyboard and in short windows. */
    max-height: max(120px, min(50vh, calc(var(--vvh, 100vh) - min(14vh, 96px) - 80px)));
    overflow: auto;
    padding: 6px;
  }
  .res button {
    all: unset;
    display: flex;
    align-items: center;
    gap: 10px;
    width: calc(100% - 20px);
    padding: 7px 10px;
    border-radius: 7px;
  }
  .res button.on {
    background: var(--accent);
    color: #fff;
  }
  .res button.on .g,
  .res button.on kbd {
    color: rgba(255, 255, 255, 0.8);
    background: transparent;
  }
  .t {
    flex: 1;
  }
  .g {
    font-size: 11px;
    color: var(--secondary);
  }
  .none {
    padding: 14px;
  }
</style>
