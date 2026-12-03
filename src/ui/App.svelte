<script lang="ts">
  import { onMount } from "svelte";
  import { sync } from "../sync/client.svelte";
  import { app, type View } from "./state.svelte";
  import { prefs } from "./prefs.svelte";
  import { backups } from "./storage";
  import { onDesktopOpenFile, readPath, mod } from "./platform";
  import { backupManager } from "../backup/manager.svelte";
  import { updater } from "../update/updater.svelte";
  import { logger } from "./log";
  import { startBackground } from "./mobile";
  import Icon from "./components/Icon.svelte";
  import Palette from "./components/Palette.svelte";
  import Toasts from "./components/Toasts.svelte";
  import WelcomeUpdate from "./components/WelcomeUpdate.svelte";
  import Network from "./views/Network.svelte";
  import Devices from "./views/Devices.svelte";
  import Scan from "./views/Scan.svelte";
  import Tools from "./views/Tools.svelte";
  import Project from "./views/Project.svelte";
  import Hosts from "./views/Hosts.svelte";
  import Audit from "./views/Audit.svelte";
  import Findings from "./views/Findings.svelte";
  import Engagement from "./views/Engagement.svelte";
  import Settings from "./views/Settings.svelte";
  import { t } from "../i18n";
  import { PARENT, SECTION_OF, SIDEBAR, TABS, TITLES, toolById } from "./nav";

  const VIEWS = Object.keys(TITLES) as View[];
  // Addresses from before 0.2 keep working.
  const OLD: Record<string, View> = { dashboard: "network", toolkit: "tools", discover: "devices" };

  let promptValue = $state("");
  const openCount = $derived(app.project.findings.filter((f) => f.status === "open").length);

  $effect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = prefs.appearance === "dark" || (prefs.appearance === "system" && mq.matches);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  });

  $effect(() => {
    backups.limit = prefs.backupCount;
  });

  $effect(() => {
    document.title = `${app.project.name} · FluidNettest`;
  });

  $effect(() => {
    if (app.promptBox) promptValue = "";
  });

  // Deep links: #/findings opens Findings, #/tools/dns the DNS tool. Each screen is a history
  // entry, so Android's back button and the browser's back go to the previous screen.
  let pushed = 0;
  const fromHash = () => {
    pushed = Math.max(0, pushed - 1);
    const v = location.hash.replace(/^#\/?/, "").split("/");
    let view = (OLD[v[0]] ?? v[0]) as View;
    if (v[0] === "toolkit" && v[1] === "ports") view = "scan";
    if (!VIEWS.includes(view)) return;
    app.view = view;
    app.tool = view === "tools" && v[1] && toolById(v[1]) ? v[1] : null;
  };
  fromHash();
  pushed = 0;
  let first = true;
  $effect(() => {
    const h = `#/${app.view}${app.view === "tools" && app.tool ? `/${app.tool}` : ""}`;
    if (location.hash === h) return;
    if (first) history.replaceState(null, "", h);
    else {
      history.pushState(null, "", h);
      pushed++;
    }
    first = false;
  });
  $effect(() => {
    // A new screen starts at the top.
    void app.view;
    void app.tool;
    scroller?.scrollTo(0, 0);
  });
  let scroller = $state<HTMLElement>();

  const section = $derived(SECTION_OF[app.view]);
  const title = $derived(app.view === "tools" && app.tool ? toolById(app.tool)?.title ?? "Tools" : TITLES[app.view]);
  const parent = $derived(app.view === "tools" && app.tool ? "tools" : PARENT[app.view]);
  function back() {
    if (pushed > 0) history.back();
    else if (app.view === "tools") app.tool = null;
    else if (parent) app.view = parent;
  }

  onMount(() => {
    window.addEventListener("popstate", fromHash);
    void app.load();

    const timer = setInterval(() => {
      if (app.dirty) void app.backupNow();
    }, Math.max(10, prefs.autosaveSeconds) * 1000);

    const beforeUnload = () => {
      if (app.dirty) void app.save();
    };
    window.addEventListener("beforeunload", beforeUnload);

    backupManager.onResult = (d, r) => {
      if (!r.ok) {
        app.toast(`Backup to ${d.name} failed. ${r.message}`, "error");
        if (backupManager.state(d.id).failures === 2 && typeof Notification !== "undefined" && Notification.permission === "granted")
          new Notification("FluidNettest backup failing", { body: `Backups to ${d.name} failed twice. ${r.message}`.slice(0, 200), tag: `backup-${d.id}` });
      } else if (r.trigger === "manual" && r.files) app.toast(`Backed up to ${d.name}`, "success");
    };
    backupManager.start({
      current: () => ({ id: app.projectId, name: app.name, data: JSON.stringify(app.snapshot(), null, 1) }),
      all: async () => app.projects.map((p) => ({ id: app.idOf(p), name: p.name, data: JSON.stringify($state.snapshot(p), null, 1) })),
    });

    sync.start({
      current: () => ({ id: app.projectId, project: app.snapshot() }),
      replace: (_id, project) => app.restore(project, true),
      notify: (text) => app.toast(text),
    });

    updater.beforeInstall = async () => {
      await app.save();
      await app.backupNow("Before updating");
      return true;
    };
    updater.start().then(() => {
      const m = updater.migrated;
      if (m?.rolledBack) app.toast(`The update couldn't convert your data, so it was restored. ${m.rolledBack}`, "error");
      else if (m?.from && m.from !== __APP_VERSION__) app.toast(`Updated to ${__APP_VERSION__}`, "success");
      if (m) logger.info("startup", { from: m.from, migrations: m.ran });
      startBackground(
        async () => {
          await backupManager.tick();
          await sync.syncNow();
          await updater.runDue();
        },
        { minutes: 60, wifiOnly: prefs.mobileWifiOnly, chargingOnly: prefs.mobileChargingOnly },
      );
    });
    window.addEventListener("error", (e) => logger.error("uncaught", { message: e.message }));
    window.addEventListener("unhandledrejection", (e) => logger.error("unhandled rejection", { message: String(e.reason) }));

    let unlistenOpen = () => {};
    onDesktopOpenFile((path) => readPath(path).then((t) => app.importText(t)).catch((e) => app.toast(String(e), "error"))).then((u) => (unlistenOpen = u));
    return () => {
      unlistenOpen();
      backupManager.stop();
      clearInterval(timer);
      window.removeEventListener("beforeunload", beforeUnload);
      window.removeEventListener("popstate", fromHash);
    };
  });

  function onKey(e: KeyboardEvent) {
    const m = e.metaKey || e.ctrlKey;
    if (m && !e.altKey && e.key.toLowerCase() === "k") {
      e.preventDefault();
      app.palette = !app.palette;
    } else if (m && e.key === ",") {
      e.preventDefault();
      app.view = "settings";
    } else if (e.key === "Escape") {
      if (app.confirmBox) answerConfirm(false);
      else if (app.promptBox) answerPrompt(null);
      else if (app.palette) app.palette = false;
    }
  }

  function go(v: View) {
    app.go(v);
  }

  async function newEngagement() {
    const name = await app.ask(t("engagement.new"), t("engagement.newPrompt"));
    if (name?.trim()) app.newEngagement(name.trim());
  }

  function answerConfirm(v: boolean) {
    app.confirmBox?.resolve(v);
    app.confirmBox = null;
  }
  function answerPrompt(v: string | null) {
    app.promptBox?.resolve(v);
    app.promptBox = null;
  }
</script>

<svelte:window onkeydown={onKey} />

<div class="shell">
  <aside class="side" aria-label="Sidebar">
    <div class="brand">
      <img src="/icon.svg" alt="" width="26" height="26" />
      <span>FluidNettest</span>
    </div>
    <label class="eng">
      <span class="eng-label">Project</span>
      <span class="eng-row">
        <select class="field" value={app.currentId} onchange={(e) => { app.currentId = (e.currentTarget as HTMLSelectElement).value; app.touch(); }}>
          {#each app.projects as p (app.idOf(p))}<option value={app.idOf(p)}>{p.name}</option>{/each}
        </select>
        <button class="btn sm plain icon" title="New project" aria-label="New project" onclick={newEngagement}><Icon name="plus" size={15} /></button>
      </span>
    </label>
    <nav class="groups" aria-label="Main">
      {#each SIDEBAR as g (g.title)}
        <div class="group-nav">
          <span class="group-title">{g.title}</span>
          {#each g.items as n (n.view)}
            <button class="nav-item" class:on={app.view === n.view} onclick={() => go(n.view)} aria-current={app.view === n.view ? "page" : undefined}>
              <Icon name={n.icon} size={17} />
              <span>{n.label}</span>
              {#if n.view === "findings" && openCount}<span class="count">{openCount}</span>{/if}
            </button>
          {/each}
        </div>
      {/each}
    </nav>
    <div class="foot">
      <button class="nav-item" onclick={() => (app.palette = true)}><Icon name="search" size={17} /> <span>Search</span> <kbd>{mod}K</kbd></button>
      <button class="nav-item" class:on={app.view === "settings"} onclick={() => go("settings")} aria-current={app.view === "settings" ? "page" : undefined}><Icon name="gear" size={17} /> <span>{t("nav.settings")}</span></button>
      <WelcomeUpdate />
    </div>
  </aside>

  <div class="main">
    <header class="mobile-bar">
      {#if parent}
        <button class="bar-btn" aria-label="Back" onclick={back}><Icon name="chevronLeft" size={22} /></button>
      {:else}
        <span class="bar-btn" aria-hidden="true"></span>
      {/if}
      <span class="bar-title">{title}</span>
      <button class="bar-btn" aria-label="Search" onclick={() => (app.palette = true)}><Icon name="search" size={20} /></button>
    </header>
    <main class="content scroll" bind:this={scroller}>
      {#if !app.loaded}
        <p class="muted pad">{t("app.opening")}</p>
      {:else if app.view === "network"}<Network />
      {:else if app.view === "devices"}<Devices />
      {:else if app.view === "scan"}<Scan />
      {:else if app.view === "tools"}<Tools />
      {:else if app.view === "project"}<Project />
      {:else if app.view === "hosts"}<Hosts />
      {:else if app.view === "audit"}<Audit />
      {:else if app.view === "findings"}<Findings />
      {:else if app.view === "engagement"}<Engagement />
      {:else}<Settings />{/if}
    </main>
    <nav class="tabbar" aria-label="Sections">
      {#each TABS as tab (tab.section)}
        <button class="tab" class:on={section === tab.section} aria-current={section === tab.section ? "page" : undefined} onclick={() => go(tab.view)}>
          <span class="tab-icon"><Icon name={tab.icon} size={24} stroke={section === tab.section ? 2.1 : 1.7} />{#if tab.section === "project" && openCount}<span class="dot-count">{openCount}</span>{/if}</span>
          <span>{tab.label}</span>
        </button>
      {/each}
    </nav>
  </div>
</div>

{#if app.palette}<Palette />{/if}

{#if app.confirmBox}
  <div class="modal-scrim">
    <div class="modal card" role="alertdialog" aria-modal="true" aria-labelledby="cf-t">
      <h2 id="cf-t">{app.confirmBox.title}</h2>
      <p>{app.confirmBox.text}</p>
      <div class="actions">
        <button class="btn" onclick={() => answerConfirm(false)}>{t("dialog.cancel")}</button>
        <button class="btn primary" onclick={() => answerConfirm(true)}>{app.confirmBox.ok}</button>
      </div>
    </div>
  </div>
{/if}

{#if app.promptBox}
  <div class="modal-scrim">
    <form class="modal card" aria-labelledby="pr-t" onsubmit={(e) => { e.preventDefault(); answerPrompt(promptValue); }}>
      <h2 id="pr-t">{app.promptBox.title}</h2>
      <p>{app.promptBox.text}</p>
      <!-- svelte-ignore a11y_autofocus -->
      <input class="field" autofocus type={app.promptBox.password ? "password" : "text"} autocomplete={app.promptBox.password ? "current-password" : "off"} bind:value={promptValue} />
      <div class="actions">
        <button type="button" class="btn" onclick={() => answerPrompt(null)}>{t("dialog.cancel")}</button>
        <button type="submit" class="btn primary">{t("dialog.ok")}</button>
      </div>
    </form>
  </div>
{/if}

<Toasts />

<style>
  .shell {
    display: flex;
    height: 100%;
  }
  .side {
    width: 236px;
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 14px 10px;
    border-right: 1px solid var(--separator);
    background: var(--surface-solid);
    overflow-y: auto;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 9px;
    font-weight: 650;
    font-size: 15px;
    padding: 0 6px;
  }
  .eng {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 0 4px;
  }
  .eng-label {
    font-size: 11px;
    color: var(--secondary);
  }
  .eng-row {
    display: flex;
    gap: 4px;
    align-items: center;
  }
  .eng select {
    flex: 1;
    min-width: 0;
  }
  .groups {
    display: flex;
    flex-direction: column;
    gap: 14px;
    flex: 1;
  }
  .group-nav {
    display: flex;
    flex-direction: column;
    gap: 1px;
  }
  .group-title {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: var(--secondary);
    padding: 0 10px 4px;
  }
  .nav-item {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 32px;
    padding: 0 10px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: inherit;
    font: inherit;
    font-size: 13.5px;
    text-align: left;
    cursor: pointer;
  }
  .nav-item.on {
    background: var(--accent-soft);
    color: var(--accent);
    font-weight: 600;
  }
  @media (hover: hover) {
    .nav-item:not(.on):hover {
      background: var(--fill);
    }
  }
  .count {
    margin-left: auto;
    font-size: 11px;
    padding: 1px 7px;
    border-radius: 99px;
    background: var(--accent);
    color: white;
  }
  .foot {
    display: flex;
    flex-direction: column;
    gap: 1px;
  }
  kbd {
    margin-left: auto;
    font-size: 11px;
    opacity: 0.7;
  }
  .main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .content {
    flex: 1;
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;
  }
  .pad {
    padding: 24px;
  }
  .mobile-bar,
  .tabbar {
    display: none;
  }
  .modal-scrim {
    position: fixed;
    inset: 0;
    background: rgb(0 0 0 / 35%);
    display: grid;
    place-items: center;
    z-index: 1500;
    padding: 16px;
  }
  .modal {
    width: min(440px, 100%);
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .modal h2 {
    margin: 0;
    font-size: 17px;
  }
  .modal p {
    margin: 0;
    line-height: 1.45;
  }
  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
  @media (max-width: 760px) {
    .side {
      display: none;
    }
    .mobile-bar {
      display: flex;
      flex: none;
      align-items: center;
      gap: 4px;
      height: 52px;
      padding: env(safe-area-inset-top) 4px 0;
      border-bottom: 0.5px solid var(--separator);
      background: var(--surface-solid);
    }
    .bar-title {
      flex: 1;
      text-align: center;
      font-weight: 600;
      font-size: 17px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .bar-btn {
      width: 44px;
      height: 44px;
      flex: none;
      display: grid;
      place-items: center;
      border: 0;
      border-radius: 22px;
      background: transparent;
      color: var(--accent);
    }
    .tabbar {
      display: grid;
      flex: none;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      padding: 4px 2px calc(4px + env(safe-area-inset-bottom));
      border-top: 0.5px solid var(--separator);
      background: var(--surface-solid);
    }
    .tab {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 2px;
      min-height: 52px;
      border: 0;
      background: transparent;
      color: var(--secondary);
      font: inherit;
      font-size: 11px;
      font-weight: 500;
    }
    .tab.on {
      color: var(--accent);
      font-weight: 600;
    }
    .tab-icon {
      position: relative;
      display: grid;
    }
    .dot-count {
      position: absolute;
      top: -4px;
      right: -10px;
      min-width: 16px;
      height: 16px;
      padding: 0 4px;
      border-radius: 8px;
      background: var(--red);
      color: #fff;
      font-size: 10px;
      font-weight: 700;
      display: grid;
      place-items: center;
    }
  }
</style>
