<script lang="ts">
  // The start screen: every project, built for 40+ of them (search, filter chips, sort, pins),
  // plus a quick test that isn't saved and new projects from a template.
  import { app, isTemp } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { FILTERS, KIND_ICON, KIND_LABEL, ago, listProjects, openFindings, projectForNetwork, type ProjectFilter, type ProjectSort } from "../../core/projects";
  import type { ProjectFile, ProjectKind } from "../../core/project";
  import { exportText, openProjectFile, mod } from "../platform";
  import Icon from "../components/Icon.svelte";
  import Tile from "../components/Tile.svelte";
  import { PROJECT_COLOR } from "../icons";

  const kept = session("", "projects", () => ({
    q: "",
    filter: "all" as ProjectFilter,
    sort: "recent" as ProjectSort,
    showAll: false,
  }));
  let creating = $state(false);
  let menu = $state<{ id: string; x: number; y: number } | null>(null);

  const saved = $derived(app.projects.filter((p) => !isTemp(p)));
  const active = $derived(saved.filter((p) => !p.archived));
  const list = $derived(listProjects(saved, kept.q, kept.filter, kept.sort));
  const searching = $derived(kept.q.trim().length > 0);
  const pinned = $derived(!searching && kept.filter === "all" ? list.filter((p) => p.pinned) : []);
  const rest = $derived(list.filter((p) => !pinned.includes(p)));
  const shown = $derived(kept.showAll || searching ? rest : rest.slice(0, 12));
  const here = $derived(projectForNetwork(saved, app.net?.local_ip));
  const menuProject = $derived(menu ? saved.find((p) => app.idOf(p) === menu!.id) : undefined);

  const TEMPLATES: [ProjectKind, string, string, string][] = [
    ["home", "wifi", "My home network", "Adds the network you're on to the scope"],
    ["client", "doc", "Client engagement", "Scope, authorization and a report"],
    ["servers", "server", "Servers", "Saved logins, audits and uptime"],
    ["blank", "layers", "Blank", "Set it up yourself"],
  ];

  async function create(kind: ProjectKind, title: string) {
    creating = false;
    const suggested = kind === "home" ? (app.net?.ssid || "Home network") : "";
    const name = await app.ask(`New project: ${title}`, kind === "client" ? "The client or site name." : `A name you'll recognize${suggested ? `, like ${suggested}` : ""}.`);
    if (name === null) return;
    app.newProject(name.trim() || suggested || title, kind);
  }

  function scopeText(p: ProjectFile) {
    const s = p.scope?.include ?? [];
    return s.length ? `${s[0]}${s.length > 1 ? ` +${s.length - 1}` : ""}` : "no scope";
  }

  function openMenu(e: MouseEvent, p: ProjectFile) {
    e.preventDefault();
    e.stopPropagation();
    const w = 230;
    menu = { id: app.idOf(p), x: Math.min(e.clientX, window.innerWidth - w - 8), y: Math.min(e.clientY, window.innerHeight - 300) };
  }

  async function act(what: string) {
    const p = menuProject;
    const id = menu?.id;
    menu = null;
    if (!p || !id) return;
    if (what === "pin") app.edit(id, (x) => (x.pinned = !x.pinned));
    else if (what === "archive") {
      app.edit(id, (x) => (x.archived = !x.archived));
      app.toast(p.archived ? `Archived ${p.name}. Find it under Archived.` : `${p.name} is back in your projects`);
    } else if (what === "rename") {
      const name = await app.ask("Rename project", `New name for ${p.name}.`);
      if (name?.trim()) app.edit(id, (x) => (x.name = name.trim()));
    } else if (what === "duplicate") app.duplicate(id);
    else if (what === "export") {
      const slug = p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project";
      await exportText(JSON.stringify(p, null, 2), `${slug}.fnt`, "application/json");
    } else if (what === "delete") await app.deleteEngagement(id);
  }

  async function openFile() {
    const f = await openProjectFile();
    if (f) app.importText(f.text);
  }
</script>

<svelte:window onclick={() => (menu = null)} onkeydown={(e) => e.key === "Escape" && (menu = null)} />

<div class="page">
  <div class="head">
    <div class="titles">
      <h1>Projects</h1>
      <span class="muted">{active.length} project{active.length === 1 ? "" : "s"} · each keeps its own scope, devices, captures and findings</span>
    </div>
  </div>

  <div class="inline">
    <div class="searchbox grow">
      <Icon name="search" size={16} />
      <input type="search" bind:value={kept.q} placeholder="Search name, client, IP or range" autocomplete="off" aria-label="Search projects" />
    </div>
    <button class="btn primary" onclick={() => app.quickTest()} title="An empty project that isn't saved"><Icon name="bolt" size={16} /> Quick test</button>
  </div>

  {#if !saved.length}
    <div class="card">
      <div class="empty">
        <img src="./art/folder.svg" alt="" width="120" height="120" />
        <p><strong>No projects yet</strong><br />Start a quick test, or make a project for something you'll come back to.</p>
      </div>
      <div class="templates">
        {#each TEMPLATES as [kind, icon, title, text] (kind)}
          <button class="template" onclick={() => create(kind, title)}><Tile name={icon} color={PROJECT_COLOR[kind]} size={30} /><strong>{title}</strong><span>{text}</span></button>
        {/each}
      </div>
      <button class="more" onclick={openFile}>Open a project file (.fnt)</button>
    </div>
  {:else}
    {#if here && !searching}
      <div class="card note info">
        <Icon name="wifi" />
        <span class="grow">You're on <strong>{app.net?.ssid || app.net?.cidr}</strong>, which belongs to <strong>{here.name}</strong>.</span>
        <button class="btn sm primary" onclick={() => app.openProject(app.idOf(here))}>Open</button>
      </div>
    {/if}

    <div class="chips scroll-x" role="group" aria-label="Filter projects">
      {#each FILTERS as [k, label] (k)}
        <button class="chip" class:on={kept.filter === k && !searching} aria-pressed={kept.filter === k} onclick={() => { kept.filter = k; kept.showAll = false; }}>{label}</button>
      {/each}
    </div>

    {#if !list.length}
      <div class="card empty">
        {#if searching}Nothing matches “{kept.q}”. Search also finds the project whose scope holds an IP, like 10.20.0.14.{:else if kept.filter === "archived"}No archived projects.{:else}Nothing here yet.{/if}
      </div>
    {:else}
      {#if pinned.length}
        <h2>Pinned</h2>
        <div class="card flush">{#each pinned as p (app.idOf(p))}{@render row(p)}{/each}</div>
      {/if}
      <div class="sec-head">
        <h2>{searching ? `${list.length} result${list.length === 1 ? "" : "s"}` : pinned.length ? "Everything else" : `${rest.length} project${rest.length === 1 ? "" : "s"}`}</h2>
        <span class="inline">
          <select class="field sort" aria-label="Sort projects" bind:value={kept.sort}>
            <option value="recent">Recent</option>
            <option value="name">A–Z</option>
            <option value="findings">Most findings</option>
          </select>
          <button class="btn sm plain" onclick={(e) => { e.stopPropagation(); creating = true; }}><Icon name="plus" size={15} /> New</button>
        </span>
      </div>
      {#if rest.length}
        <div class="card flush">
          {#each shown as p (app.idOf(p))}{@render row(p)}{/each}
          {#if rest.length > shown.length}<button class="more" onclick={() => (kept.showAll = true)}>Show all {rest.length}</button>{/if}
        </div>
      {/if}
    {/if}
    <p class="muted small">{mod}K finds projects from anywhere. Use a project's ⋯ button (or right-click it) to pin, rename, duplicate, archive, export or delete it. <button class="link" onclick={openFile}>Open a project file</button></p>
  {/if}
</div>

{#snippet row(p: ProjectFile)}
  {@const n = openFindings(p)}
  {@const kind = p.kind ?? "blank"}
  <div class="list-row" role="button" tabindex="0" onclick={() => app.openProject(app.idOf(p))} onkeydown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), app.openProject(app.idOf(p)))} oncontextmenu={(e) => openMenu(e, p)}>
    <Tile name={KIND_ICON[kind]} color={PROJECT_COLOR[kind]} />
    <span class="txt">
      <strong>{p.name}{#if p.archived}<span class="muted"> · archived</span>{/if}</strong>
      <span class="sub">{p.client && p.client !== p.name ? `${p.client} · ` : ""}{KIND_LABEL[kind]} · {ago(p.modified)} · <span class="mono">{scopeText(p)}</span></span>
    </span>
    {#if p.pinned}<span class="pin" title="Pinned"><Icon name="pin" size={15} /></span>{/if}
    {#if n}<span class="count" title="{n} open findings">{n}</span>{/if}
    <button class="btn sm plain icon" aria-label="More for {p.name}" onclick={(e) => openMenu(e, p)}><Icon name="more" size={18} stroke={3} /></button>
  </div>
{/snippet}

{#if menu && menuProject}
  <div class="menu" style="left:{menu.x}px; top:{menu.y}px" role="menu" tabindex="-1" onclick={(e) => e.stopPropagation()} onkeydown={() => {}}>
    <button role="menuitem" onclick={() => act("pin")}><Icon name="pin" size={16} /> {menuProject.pinned ? "Unpin" : "Pin to the top"}</button>
    <button role="menuitem" onclick={() => act("rename")}><Icon name="edit" size={16} /> Rename</button>
    <button role="menuitem" onclick={() => act("duplicate")}><Icon name="duplicate" size={16} /> Duplicate</button>
    <button role="menuitem" onclick={() => act("archive")}><Icon name="archive" size={16} /> {menuProject.archived ? "Unarchive" : "Archive"}</button>
    <button role="menuitem" onclick={() => act("export")}><Icon name="download" size={16} /> Export project file</button>
    <button role="menuitem" class="danger" onclick={() => act("delete")}><Icon name="trash" size={16} /> Delete</button>
  </div>
{/if}

{#if creating}
  <div class="sheet-scrim" role="presentation" onclick={() => (creating = false)}>
    <div class="sheet card" role="dialog" aria-modal="true" aria-labelledby="np-t" tabindex="-1" onclick={(e) => e.stopPropagation()} onkeydown={(e) => e.key === "Escape" && (creating = false)}>
      <h2 id="np-t">New project</h2>
      <div class="templates">
        {#each TEMPLATES as [kind, icon, title, text] (kind)}
          <button class="template" onclick={() => create(kind, title)}><Tile name={icon} color={PROJECT_COLOR[kind]} size={30} /><strong>{title}</strong><span>{text}</span></button>
        {/each}
      </div>
      <div class="actions"><button class="btn" onclick={() => (creating = false)}>Cancel</button></div>
    </div>
  </div>
{/if}

<style>
  .templates { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 8px; }
  .template { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 12px; border: 0; border-radius: 12px; background: var(--fill); color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .template span { font-size: 12px; color: var(--secondary); }
  .empty img { display: block; margin: 0 auto; }
  .sort { width: auto; height: 32px; font-size: 13px; }
  .pin { color: var(--secondary); display: grid; }
  .count { font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 99px; background: var(--orange); color: #fff; }
</style>
