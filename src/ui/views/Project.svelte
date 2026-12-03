<script lang="ts">
  import { app } from "../state.svelte";
  import { counts } from "../../core/report";
  import { t } from "../../i18n";
  import Icon from "../components/Icon.svelte";

  const c = $derived(counts(app.project.findings));
  const open = $derived(app.project.findings.filter((f) => f.status === "open").length);
  const items = $derived([
    { view: "findings" as const, icon: "warning", title: "Findings", text: open ? `${open} open` : "Issues found by scans and audits" },
    { view: "hosts" as const, icon: "terminal", title: "Hosts and SSH", text: `${app.project.hosts.length} saved · terminal and commands` },
    { view: "audit" as const, icon: "server", title: "Server audit", text: "Updates, SSH, firewall, Docker" },
    { view: "engagement" as const, icon: "doc", title: "Scope and report", text: "What you may test, notes, export" },
  ]);
  async function newProject() {
    const name = await app.ask(t("engagement.new"), t("engagement.newPrompt"));
    if (name?.trim()) app.newEngagement(name.trim());
  }
</script>

<div class="page">
  <h1>Project</h1>
  <p class="lead">Hosts, findings and reports are kept per project: a client, a site or your homelab.</p>
  <label class="switcher card">
    <span class="muted">Current project</span>
    <span class="row">
      <select class="field" value={app.currentId} onchange={(e) => { app.currentId = (e.currentTarget as HTMLSelectElement).value; app.touch(); }} aria-label="Current project">
        {#each app.projects as p (app.idOf(p))}<option value={app.idOf(p)}>{p.name}</option>{/each}
      </select>
      <button class="btn" onclick={newProject}><Icon name="plus" size={15} /> New</button>
    </span>
  </label>
  {#if open}
    <div class="sevs">{#each ["critical", "high", "medium", "low"] as k}{#if c[k as keyof typeof c]}<span class="badge sev-{k}">{c[k as keyof typeof c]} {k}</span>{/if}{/each}</div>
  {/if}
  <div class="card flush">
    {#each items as i (i.view)}
      <button class="item" onclick={() => app.go(i.view)}>
        <span class="ticon"><Icon name={i.icon} size={20} /></span>
        <span class="ttext"><strong>{i.title}</strong><span class="muted">{i.text}</span></span>
        <Icon name="chevronRight" size={16} />
      </button>
    {/each}
  </div>
</div>

<style>
  .switcher { display: flex; flex-direction: column; gap: 6px; font-size: 12px; }
  .row { display: flex; gap: 8px; }
  .row select { flex: 1; }
  .sevs { display: flex; gap: 6px; flex-wrap: wrap; }
  .flush { padding: 0; overflow: hidden; }
  .item { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 60px; padding: 8px 16px; border: 0; border-bottom: 0.5px solid var(--separator); background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .ticon { width: 34px; height: 34px; border-radius: 9px; background: var(--accent-soft); color: var(--accent); display: grid; place-items: center; flex: none; }
  .ttext { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
  .ttext strong { font-size: 15px; }
  .ttext .muted { font-size: 12px; }
  .item > :global(svg:last-child) { color: var(--tertiary); }
</style>
