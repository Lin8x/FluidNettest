<script lang="ts">
  import { focusOnMount } from "./focus";
  import { onMount } from "svelte";
  import { sync } from "../sync/client.svelte";
  import { app, type View } from "./state.svelte";
  import { prefs } from "./prefs.svelte";
  import { applyAppIcon, iconHost } from "./icons";
  import { backups } from "./storage";
  import { onDesktopOpenFile, readPath, mod } from "./platform";
  import { backupManager } from "../backup/manager.svelte";
  import { updater } from "../update/updater.svelte";
  import { logger } from "./log";
  import { startBackground } from "./mobile";
  import Icon from "./components/Icon.svelte";
  import Pages from "./components/atlas/Pages.svelte";
  import Palette from "./components/Palette.svelte";
  import Toasts from "./components/Toasts.svelte";
  import WelcomeUpdate from "./components/WelcomeUpdate.svelte";
  import LockScreen from "./components/LockScreen.svelte";
  import { atlas } from "./atlas.svelte";
  import { jobs } from "./jobs.svelte";
  import { lockUi } from "./lock.svelte";
  import Projects from "./views/Projects.svelte";
  import Overview from "./views/Overview.svelte";
  import Device from "./views/Device.svelte";
  import Capture from "./views/Capture.svelte";
  import Wifi from "./views/Wifi.svelte";
  import Devices from "./views/Devices.svelte";
  import Scan from "./views/Scan.svelte";
  import Tools from "./views/Tools.svelte";
  import Hosts from "./views/Hosts.svelte";
  import Audit from "./views/Audit.svelte";
  import Findings from "./views/Findings.svelte";
  import Intel from "./views/Intel.svelte";
  import Engagement from "./views/Engagement.svelte";
  import History from "./views/History.svelte";
  import Settings from "./views/Settings.svelte";
  import { busyIn } from "./history.svelte";
  import { t } from "../i18n";
  import { PARENT, SECTION_OF, TABS, TITLES, inProject, toolById } from "./nav";
  import { isTemp } from "./state.svelte";

  const VIEWS = Object.keys(TITLES) as View[];
  // Addresses from before 0.2 keep working.
  const OLD: Record<string, View> = { dashboard: "overview", network: "overview", project: "overview", toolkit: "tools", discover: "devices" };

  let promptValue = $state("");
  const openCount = $derived(app.project.findings.filter((f) => f.status === "open").length);

  // Android keeps the chosen icon by itself; the desktop apps and the browser tab need it each time.
  onMount(() => {
    if (iconHost() !== "android") applyAppIcon(prefs.appIcon).catch((e) => console.warn("app icon", e));
  });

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
    document.title = inProject(app.view) && app.projects.length ? `${app.project.name} · FluidNettest` : "FluidNettest";
  });

  $effect(() => {
    if (app.promptBox) promptValue = "";
  });

  // Deep links: #/findings opens Findings, #/tools/dns the DNS tool. Each screen is a history
  // entry, so Android's back button and the browser's back go to the previous screen.
  let pushed = 0;
  const fromHash = () => {
    pushed = Math.max(0, pushed - 1);
    const [path, over] = location.hash.replace(/^#\/?/, "").split("/~");
    const v = path.split("/");
    let view = (OLD[v[0]] ?? v[0]) as View;
    if (v[0] === "toolkit" && v[1] === "ports") view = "scan";
    if (!VIEWS.includes(view)) return;
    // Going back closes the page on top. A page can't be opened from its address alone.
    app.depth = Math.min(app.depth, Number(over) || 0);
    if (view === "settings" && app.view !== "settings") app.settingsFrom = app.view === "projects" && app.currentId ? "overview" : app.view;
    app.view = view;
    app.tool = view === "tools" && v[1] && toolById(v[1]) ? v[1] : null;
    if (view === "device" && v[1]) app.deviceId = decodeURIComponent(v[1]);
    if (view === "settings") app.settingsCat = v[1] || null;
  };
  fromHash();
  pushed = 0;
  let first = true;
  $effect(() => {
    const sub = app.view === "tools" ? app.tool : app.view === "device" ? app.deviceId : app.view === "settings" ? app.settingsCat : null;
    const h = `#/${app.view}${sub ? `/${encodeURIComponent(sub)}` : ""}${app.depth ? `/~${app.depth}` : ""}`;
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
    void app.deviceId;
    scroller?.scrollTo(0, 0);
  });
  let scroller = $state<HTMLElement>();

  const section = $derived(SECTION_OF[app.view]);
  // Inside a project: every view but Projects, and Settings opened from a project.
  const inside = $derived(app.projects.length > 0 && !!app.currentId && (inProject(app.view) || (app.view === "settings" && inProject(app.settingsFrom))));
  const device = $derived(app.view === "device" ? (app.project.devices ?? []).find((d) => d.id === app.deviceId) : undefined);
  const title = $derived(
    app.view === "tools" && app.tool
      ? toolById(app.tool)?.title ?? "Tools"
      : app.view === "device" && device
        ? device.label || device.hostname || device.kind || device.ip
        : app.view === "settings" && app.settingsCat
          ? "Settings"
          : TITLES[app.view],
  );
  const parent = $derived(app.view === "tools" && app.tool ? "tools" : app.view === "settings" && app.settingsCat ? "settings" : PARENT[app.view]);
  function back() {
    if (pushed > 0) history.back();
    else if (app.view === "tools") app.tool = null;
    else if (app.view === "settings" && app.settingsCat) app.settingsCat = null;
    else if (parent) app.view = parent;
  }
  function closeSettings() {
    if (pushed > 0) history.back();
    else app.view = inProject(app.settingsFrom) ? app.settingsFrom : "projects";
  }

  onMount(() => {
    window.addEventListener("popstate", fromHash);
    lockUi.onUnlock = () => void (app.loaded ? app.dirty && app.save() : app.load());
    // Phones close background apps without warning, so save on the way out. This comes before the
    // lock, which would hold the save back.
    const onHide = () => {
      if (document.visibilityState === "hidden" && app.dirty) void app.save();
    };
    document.addEventListener("visibilitychange", onHide);
    lockUi.wire();
    void app.load();

    const timer = setInterval(() => {
      if (app.dirty && app.projects.length && !app.temp) void app.backupNow();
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
    // A quick test isn't saved, so it isn't backed up or synced either.
    backupManager.start({
      current: () => (app.projects.length && !app.temp ? { id: app.projectId, name: app.name, data: JSON.stringify(app.snapshot(), null, 1) } : null),
      all: async () => app.projects.filter((p) => !isTemp(p)).map((p) => ({ id: app.idOf(p), name: p.name, data: JSON.stringify($state.snapshot(p), null, 1) })),
    });

    sync.start({
      current: () => (app.projects.length && !app.temp ? { id: app.projectId, project: { ...app.snapshot(), mapUndo: undefined } } : null),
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
          await jobs.tick();
          await updater.runDue();
        },
        { minutes: 60, wifiOnly: prefs.mobileWifiOnly, chargingOnly: prefs.mobileChargingOnly },
      );
    });
    window.addEventListener("error", (e) => logger.error("uncaught", { message: e.message }));
    window.addEventListener("unhandledrejection", (e) => logger.error("unhandled rejection", { message: String(e.reason) }));

    const stopJobs = jobs.start();
    let unlistenOpen = () => {};
    onDesktopOpenFile((path) => readPath(path).then((t) => app.importText(t)).catch((e) => app.toast(String(e), "error"))).then((u) => (unlistenOpen = u));
    return () => {
      unlistenOpen();
      stopJobs();
      backupManager.stop();
      clearInterval(timer);
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("visibilitychange", onHide);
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
      app.go("settings");
    } else if (e.key === "Escape") {
      if (app.confirmBox) answerConfirm(false);
      else if (app.promptBox) answerPrompt(null);
      else if (app.palette) app.palette = false;
      else if (app.depth && !document.querySelector(".sheet-scrim")) atlas.back();
    }
  }

  // Each tab remembers the screen you had open in it. Tapping the tab you're on goes to its start.
  const places = new Map<string, { view: View; tool: string | null; device: string | null }>();
  $effect(() => {
    if (inProject(app.view)) places.set(`${app.projectId}/${section}`, { view: app.view, tool: app.tool, device: app.deviceId });
  });
  function go(v: View) {
    const was = section === SECTION_OF[v] ? undefined : places.get(`${app.projectId}/${SECTION_OF[v]}`);
    if (was) app.go(was.view, { tool: was.tool ?? undefined, device: was.device ?? undefined });
    else app.go(v);
  }

  function answerConfirm(v: boolean) {
    app.answer(v);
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
    <nav class="groups" aria-label="Main">
      <div class="group-nav">
        <button class="nav-item" class:on={app.view === "projects"} aria-current={app.view === "projects" ? "page" : undefined} title="Projects" onclick={() => app.toProjects()}><Icon name="folder" size={17} /> <span>Projects</span></button>
      </div>
      {#if inside}
        <div class="group-nav">
          <button class="proj-btn" onclick={() => app.toProjects()} title="Switch project">
            <span class="group-title">{app.temp ? "Quick test" : "Project"}</span>
            <span class="proj-name">{app.project.name}</span>
          </button>
          {#each TABS as tab (tab.section)}
            <button class="nav-item" class:on={section === tab.section && app.view !== "settings"} onclick={() => go(tab.view)} aria-current={section === tab.section ? "page" : undefined} title={tab.label}>
              <Icon name={tab.icon} size={17} />
              <span>{tab.label}</span>
              {#if tab.section === "findings" && openCount}<span class="count">{openCount}</span>{/if}
              {#if busyIn(app.projectId, tab.section)}<span class="run-dot" role="img" aria-label="Running"></span>{/if}
            </button>
          {/each}
        </div>
      {/if}
    </nav>
    <div class="foot">
      <button class="nav-item" title="Search" onclick={() => (app.palette = true)}><Icon name="search" size={17} /> <span>Search</span> <kbd>{mod}K</kbd></button>
      <button class="nav-item" class:on={app.view === "settings"} onclick={() => app.go("settings")} aria-current={app.view === "settings" ? "page" : undefined} title={t("nav.settings")}><Icon name="gear" size={17} /> <span>{t("nav.settings")}</span></button>
      <WelcomeUpdate />
    </div>
  </aside>

  <div class="main">
    <header class="mobile-bar">
      {#if parent}
        <button class="bar-btn" aria-label="Back" onclick={back}><Icon name="chevronLeft" size={22} /></button>
      {:else if app.view === "settings"}
        <button class="bar-btn text" onclick={closeSettings}>Done</button>
      {:else if inside}
        <button class="bar-btn" aria-label="Projects" title="Projects" onclick={() => app.toProjects()}><Icon name="folder" size={21} /></button>
      {:else}
        <span class="bar-btn" aria-hidden="true"></span>
      {/if}
      <span class="bar-title">{title}{#if inside && !parent && app.view !== "settings"}<span class="bar-sub">{app.project.name}</span>{/if}</span>
      <button class="bar-btn" aria-label="Search" onclick={() => (app.palette = true)}><Icon name="search" size={20} /></button>
      {#if app.view !== "settings"}<button class="bar-btn" aria-label="Settings" onclick={() => app.go("settings")}><Icon name="gear" size={20} /></button>{/if}
    </header>
    <main class="content scroll" bind:this={scroller}>
      <!-- One screen's bug shows an error here instead of freezing the whole app. -->
      {#key `${app.view} ${app.projectId} ${app.view === "device" ? app.deviceId : ""}`}
      <svelte:boundary onerror={(e) => logger.error("screen failed", { view: app.view, message: String(e) })}>
      {#if !app.loaded}
        <p class="muted pad">{t("app.opening")}</p>
      {:else if app.view === "settings"}<Settings />
      {:else if app.view === "projects" || !app.projects.length}<Projects />
      {:else if app.view === "overview"}<Overview />
      {:else if app.view === "device"}<Device />
      {:else if app.view === "capture"}<Capture />
      {:else if app.view === "wifi"}<Wifi />
      {:else if app.view === "devices"}<Devices />
      {:else if app.view === "scan"}<Scan />
      {:else if app.view === "tools"}<Tools />
      {:else if app.view === "hosts"}<Hosts />
      {:else if app.view === "audit"}<Audit />
      {:else if app.view === "findings"}<Findings />
      {:else if app.view === "intel"}<Intel />
      {:else if app.view === "engagement"}<Engagement />
      {:else if app.view === "history"}<History />
      {:else}<Settings />{/if}
      {#snippet failed(error, reset)}
        <div class="page"><div class="card note warn">
          <Icon name="warning" />
          <div class="grow"><strong>This screen ran into a problem.</strong> <span class="muted small">{String((error as Error)?.message ?? error)}</span>
            <div class="inline" style="margin-top:8px"><button class="btn sm" onclick={reset}>Try again</button><button class="btn sm" onclick={() => app.go(inside ? "overview" : "projects")}>Go back</button></div>
          </div>
        </div></div>
      {/snippet}
      </svelte:boundary>
      {/key}
    </main>
    {#if inside && app.view !== "settings"}
    <nav class="tabbar" aria-label="Project tabs">
      {#each TABS as tab (tab.section)}
        <button class="tab" class:on={section === tab.section} aria-current={section === tab.section ? "page" : undefined} onclick={() => go(tab.view)}>
          <span class="tab-icon"><Icon name={tab.icon} size={24} stroke={section === tab.section ? 2.1 : 1.7} />{#if tab.section === "findings" && openCount}<span class="dot-count">{openCount}</span>{/if}{#if busyIn(app.projectId, tab.section)}<span class="run-dot" role="img" aria-label="Running"></span>{/if}</span>
          <span>{tab.label}</span>
        </button>
      {/each}
    </nav>
    {/if}
  </div>
</div>

{#if lockUi.locked}<LockScreen />{/if}
{#if app.palette}<Palette />{/if}

{#if app.confirmBox}
  <div class="modal-scrim">
    <div class="modal card" role="alertdialog" aria-modal="true" aria-labelledby="cf-t">
      <h2 id="cf-t">{app.confirmBox.title}</h2>
      <p>{app.confirmBox.text}</p>
      <div class="actions">
        <button class="btn" onclick={() => answerConfirm(false)}>{app.confirmBox.cancel ?? t("dialog.cancel")}</button>
        <button class="btn" class:primary={!app.confirmBox.danger} class:danger={app.confirmBox.danger} onclick={() => answerConfirm(true)}>{app.confirmBox.ok}</button>
      </div>
    </div>
  </div>
{/if}

{#if app.promptBox}
  <div class="modal-scrim">
    <form class="modal card" aria-labelledby="pr-t" onsubmit={(e) => { e.preventDefault(); answerPrompt(promptValue); }}>
      <h2 id="pr-t">{app.promptBox.title}</h2>
      <p>{app.promptBox.text}</p>
      <input class="field" use:focusOnMount type={app.promptBox.password ? "password" : "text"} autocomplete={app.promptBox.password ? "current-password" : "off"} bind:value={promptValue} />
      <div class="actions">
        <button type="button" class="btn" onclick={() => answerPrompt(null)}>{t("dialog.cancel")}</button>
        <button type="submit" class="btn primary">{t("dialog.ok")}</button>
      </div>
    </form>
  </div>
{/if}

{#if app.loaded && app.depth && app.view !== "projects"}<Pages />{/if}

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
  .proj-btn {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 1px;
    padding: 4px 10px 8px;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .proj-btn .group-title {
    padding: 0;
  }
  .proj-name {
    font-weight: 650;
    font-size: 14px;
    max-width: 200px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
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
  /* Something in this tab is running. */
  .run-dot {
    width: 9px;
    height: 9px;
    flex: none;
    margin-left: auto;
    border-radius: 50%;
    background: var(--accent);
    animation: run-pulse 1.4s ease-in-out infinite;
  }
  .tab .run-dot {
    position: absolute;
    top: -2px;
    right: -8px;
  }
  :global([data-nav="rail"]) .nav-item .run-dot {
    position: absolute;
    top: 6px;
    right: 14px;
  }
  @keyframes run-pulse {
    50% {
      opacity: 0.4;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .run-dot {
      animation: none;
    }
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

  /* The layout follows the window (see layout.svelte.ts and docs/adaptive-layout.md). Both bars
     stay in the page in every layout, so switching keeps the open screen, its scroll position
     and anything being typed. */

  /* Rail: medium windows, and short windows that aren't very wide. */
  :global([data-nav="rail"]) .side {
    width: 76px;
    padding: 10px 6px;
    gap: 10px;
  }
  :global([data-nav="rail"]) .brand {
    justify-content: center;
    padding: 0;
  }
  :global([data-nav="rail"]) .brand span,
  :global([data-nav="rail"]) .group-title,
  :global([data-nav="rail"]) kbd,
  :global([data-nav="rail"]) .foot :global(.wupdate) {
    display: none;
  }
  :global([data-nav="rail"]) .nav-item {
    position: relative;
    flex-direction: column;
    justify-content: center;
    gap: 3px;
    min-height: 52px;
    padding: 6px 2px;
    font-size: 10.5px;
    text-align: center;
  }
  :global([data-nav="rail"]) .nav-item span {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  :global([data-nav="rail"]) .nav-item .count {
    position: absolute;
    top: 3px;
    right: 8px;
    margin: 0;
    padding: 0 5px;
    font-size: 10px;
  }
  :global([data-nav="rail"]) .proj-btn {
    align-items: center;
    padding: 2px 2px 6px;
  }
  :global([data-nav="rail"]) .proj-name {
    max-width: 64px;
    font-size: 10.5px;
  }

  /* Short windows: bars and headers shrink so the content keeps most of the height. */
  :global(:is([data-height="short"], [data-height="very-short"])) .side {
    gap: 8px;
    padding-top: 8px;
    padding-bottom: 8px;
  }
  :global(:is([data-height="short"], [data-height="very-short"])[data-nav="sidebar"]) .nav-item {
    min-height: 28px;
  }
  /* A short rail keeps every item on screen: icons only (the label is the tooltip). */
  :global(:is([data-height="short"], [data-height="very-short"])[data-nav="rail"]) .nav-item {
    min-height: 38px;
    padding: 4px 2px;
  }
  :global(:is([data-height="short"], [data-height="very-short"])[data-nav="rail"]) .nav-item > span:not(.count),
  :global(:is([data-height="short"], [data-height="very-short"])[data-nav="rail"]) .brand,
  :global([data-height="very-short"]) .brand,
  :global([data-height="very-short"]) .foot :global(.wupdate) {
    display: none;
  }
  :global([data-height="very-short"][data-nav="rail"]) .nav-item {
    min-height: 34px;
  }

  /* Bottom: the phone layout, for narrow and tall windows on any platform. */
  :global([data-nav="bottom"]) .side {
    display: none;
  }
  :global([data-nav="bottom"]) .mobile-bar {
    display: flex;
    flex: none;
    align-items: center;
    gap: 4px;
    height: calc(52px + env(safe-area-inset-top));
    padding: env(safe-area-inset-top) 4px 0;
    border-bottom: 0.5px solid var(--separator);
    background: var(--surface-solid);
  }
  :global([data-nav="bottom"]) .tabbar {
    display: grid;
    flex: none;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    padding: 4px 2px calc(4px + env(safe-area-inset-bottom));
    border-top: 0.5px solid var(--separator);
    background: var(--surface-solid);
  }
  :global(:is([data-height="short"], [data-height="very-short"])[data-nav="bottom"]) .mobile-bar {
    height: calc(44px + env(safe-area-inset-top));
  }
  :global(:is([data-height="short"], [data-height="very-short"])) .tab {
    min-height: 44px;
  }
  :global([data-height="very-short"]) .tab > span:last-child,
  :global(:is([data-height="short"], [data-height="very-short"])) .bar-sub {
    display: none;
  }
  /* The on-screen keyboard: the tab bar steps aside so the field being typed in stays visible. */
  :global([data-keyboard][data-nav="bottom"]) .tabbar {
    display: none;
  }
  .bar-btn.text {
    width: auto;
    padding: 0 10px;
    font: inherit;
    font-weight: 600;
  }
  .bar-sub {
    display: block;
    font-size: 11px;
    font-weight: 500;
    color: var(--secondary);
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .bar-title {
    flex: 1;
    min-width: 0;
    line-height: 1.15;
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
    font-size: 10.5px;
    font-weight: 500;
  }
  .tab.on {
    color: var(--accent);
    font-weight: 600;
  }

  /* A gentle fade while the arrangement changes; styles.css turns it off with Reduce motion. */
  :global([data-switching]) .side,
  :global([data-switching]) .main {
    animation: layout-in 0.24s ease-out;
  }
  @keyframes layout-in {
    from {
      opacity: 0.55;
    }
  }
</style>
