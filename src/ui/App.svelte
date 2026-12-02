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
  import Dashboard from "./views/Dashboard.svelte";
  import Toolkit from "./views/Toolkit.svelte";
  import Discover from "./views/Discover.svelte";
  import Hosts from "./views/Hosts.svelte";
  import Audit from "./views/Audit.svelte";
  import Findings from "./views/Findings.svelte";
  import Engagement from "./views/Engagement.svelte";
  import Settings from "./views/Settings.svelte";
  import { t } from "../i18n";

  const NAV: { view: View; icon: string; label: string }[] = [
    { view: "dashboard", icon: "layers", label: t("nav.dashboard") },
    { view: "toolkit", icon: "bolt", label: t("nav.toolkit") },
    { view: "discover", icon: "network", label: t("nav.discover") },
    { view: "hosts", icon: "terminal", label: t("nav.hosts") },
    { view: "audit", icon: "server", label: t("nav.audit") },
    { view: "findings", icon: "warning", label: t("nav.findings") },
    { view: "engagement", icon: "doc", label: t("nav.engagement") },
    { view: "settings", icon: "gear", label: t("nav.settings") },
  ];

  let navOpen = $state(false);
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

  // Deep links: #/findings opens Findings; the view is kept in the address so reload keeps it.
  const fromHash = () => {
    const v = location.hash.replace(/^#\/?/, "").split("/");
    if (NAV.some((n) => n.view === v[0])) app.view = v[0] as View;
    if (v[0] === "toolkit" && v[1]) app.toolkitTab = v[1];
  };
  fromHash();
  $effect(() => {
    const h = `#/${app.view}${app.view === "toolkit" ? `/${app.toolkitTab}` : ""}`;
    if (location.hash !== h) history.replaceState(null, "", h);
  });

  onMount(() => {
    window.addEventListener("hashchange", fromHash);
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
      window.removeEventListener("hashchange", fromHash);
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
      else navOpen = false;
    }
  }

  function go(v: View) {
    app.view = v;
    navOpen = false;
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

<div class="shell" class:nav-open={navOpen}>
  <aside class="side">
    <div class="brand">
      <img src="/icon.svg" alt="" width="26" height="26" />
      <span>FluidNettest</span>
    </div>
    <label class="eng">
      <span class="sr">Engagement</span>
      <select class="field" value={app.currentId} onchange={(e) => { app.currentId = (e.currentTarget as HTMLSelectElement).value; app.touch(); }}>
        {#each app.projects as p (app.idOf(p))}<option value={app.idOf(p)}>{p.name}</option>{/each}
      </select>
      <button class="btn sm plain" title="New engagement" aria-label="New engagement" onclick={newEngagement}><Icon name="plus" size={15} /></button>
    </label>
    <nav>
      {#each NAV as n (n.view)}
        <button class:on={app.view === n.view} onclick={() => go(n.view)} aria-current={app.view === n.view ? "page" : undefined}>
          <Icon name={n.icon} size={17} />
          <span>{n.label}</span>
          {#if n.view === "findings" && openCount}<span class="count">{openCount}</span>{/if}
        </button>
      {/each}
    </nav>
    <div class="foot">
      <button class="btn sm plain" onclick={() => (app.palette = true)}><Icon name="search" size={14} /> Search <kbd>{mod}K</kbd></button>
      <WelcomeUpdate />
    </div>
  </aside>
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="scrim-nav" onclick={() => (navOpen = false)}></div>

  <main class="content scroll">
    <header class="mobile-bar">
      <button class="btn sm plain" aria-label="Menu" onclick={() => (navOpen = !navOpen)}><Icon name="sidebar" size={18} /></button>
      <span>{NAV.find((n) => n.view === app.view)?.label}</span>
      <button class="btn sm plain" aria-label="Search" onclick={() => (app.palette = true)}><Icon name="search" size={18} /></button>
    </header>
    {#if !app.loaded}
      <p class="muted pad">{t("app.opening")}</p>
    {:else if app.view === "dashboard"}<Dashboard />
    {:else if app.view === "toolkit"}<Toolkit />
    {:else if app.view === "discover"}<Discover />
    {:else if app.view === "hosts"}<Hosts />
    {:else if app.view === "audit"}<Audit />
    {:else if app.view === "findings"}<Findings />
    {:else if app.view === "engagement"}<Engagement />
    {:else}<Settings />{/if}
  </main>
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
    width: 232px;
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 14px 10px;
    border-right: 1px solid var(--border);
    background: var(--panel);
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 9px;
    font-weight: 650;
    font-size: 15px;
    padding: 0 6px 4px;
  }
  .eng {
    display: flex;
    gap: 4px;
    align-items: center;
  }
  .eng select {
    flex: 1;
    min-width: 0;
  }
  nav {
    display: flex;
    flex-direction: column;
    gap: 2px;
    flex: 1;
  }
  nav button {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  nav button:hover {
    background: color-mix(in srgb, var(--accent) 8%, transparent);
  }
  nav button.on {
    background: color-mix(in srgb, var(--accent) 15%, transparent);
    color: var(--accent);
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
    gap: 6px;
  }
  kbd {
    margin-left: auto;
    font-size: 11px;
    opacity: 0.7;
  }
  .content {
    flex: 1;
    min-width: 0;
    overflow: auto;
  }
  .pad {
    padding: 24px;
  }
  .mobile-bar,
  .scrim-nav {
    display: none;
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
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
      position: fixed;
      inset: 0 auto 0 0;
      z-index: 1200;
      transform: translateX(-100%);
      transition: transform 0.18s;
      padding-top: calc(14px + env(safe-area-inset-top));
    }
    .nav-open .side {
      transform: none;
    }
    .nav-open .scrim-nav {
      display: block;
      position: fixed;
      inset: 0;
      z-index: 1100;
      background: rgb(0 0 0 / 30%);
    }
    .mobile-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: calc(6px + env(safe-area-inset-top)) 8px 6px;
      border-bottom: 1px solid var(--border);
      position: sticky;
      top: 0;
      background: var(--panel);
      z-index: 5;
      font-weight: 600;
    }
  }
</style>
