<script lang="ts">
  import { onMount } from "svelte";
  import "@xterm/xterm/css/xterm.css";
  import type { HostRec } from "../../core/project";
  import { connOf, rememberFingerprint } from "../hosts";
  import { app } from "../state.svelte";
  import { prefs } from "../prefs.svelte";

  let { host, onclose }: { host: HostRec; onclose: () => void } = $props();
  let el: HTMLDivElement;
  let status = $state("Connecting…");

  onMount(() => {
    let disposed = false;
    const id = crypto.randomUUID();
    const cleanups: (() => void)[] = [];
    (async () => {
      const { Terminal } = await import("@xterm/xterm");
      const { FitAddon } = await import("@xterm/addon-fit");
      const { invoke } = await import("@tauri-apps/api/core");
      const { listen } = await import("@tauri-apps/api/event");
      const dark = document.documentElement.dataset.theme === "dark";
      const term = new Terminal({ fontFamily: getComputedStyle(document.documentElement).getPropertyValue("--mono"), fontSize: prefs.terminalFontSize, cursorBlink: true, theme: dark ? { background: "#1c1c1e", foreground: "#e5e5ea" } : { background: "#ffffff", foreground: "#1d1d1f", cursor: "#1d1d1f", selectionBackground: "#b3d7ff" } });
      const fit = new FitAddon();
      term.loadAddon(fit);
      term.open(el);
      fit.fit();
      cleanups.push(() => term.dispose());
      const un1 = await listen<{ id: string; data: string }>("term-data", (e) => e.payload.id === id && term.write(e.payload.data));
      const un2 = await listen<{ id: string }>("term-exit", (e) => {
        if (e.payload.id !== id) return;
        status = "Disconnected";
        term.write("\r\n\x1b[2m[connection closed]\x1b[0m\r\n");
      });
      cleanups.push(un1, un2);
      try {
        const fp = await invoke<string>("term_open", { id, conn: await connOf(host), size: { cols: term.cols, rows: term.rows } });
        if (disposed) return void invoke("term_close", { id });
        rememberFingerprint(host, fp);
        status = `Connected · ${fp}`;
        term.focus();
      } catch (e) {
        status = String(e);
        term.write(`\x1b[31m${String(e)}\x1b[0m\r\n`);
        return;
      }
      term.onData((d) => void invoke("term_write", { id, data: d }).catch(() => {}));
      const ro = new ResizeObserver(() => {
        fit.fit();
        void invoke("term_resize", { id, size: { cols: term.cols, rows: term.rows } }).catch(() => {});
      });
      ro.observe(el);
      cleanups.push(() => ro.disconnect(), () => void invoke("term_close", { id }).catch(() => {}));
    })().catch((e) => app.toast(String(e), "error"));
    return () => {
      disposed = true;
      cleanups.reverse().forEach((c) => c());
    };
  });
</script>

<div class="term-wrap">
  <div class="term-bar"><strong>{host.user}@{host.name}</strong><span class="muted mono" style="font-size:11px">{status}</span><span class="grow"></span><button class="btn plain" onclick={onclose}>Close</button></div>
  <div class="term" bind:this={el}></div>
</div>

<style>
  .term-wrap { display: flex; flex-direction: column; background: var(--terminal-bg); border-radius: var(--r-lg); box-shadow: var(--shadow-sm); overflow: hidden; height: 460px; }
  .term-bar { display: flex; gap: 10px; align-items: center; padding: 6px 10px; border-bottom: 1px solid var(--separator); }
  .grow { flex: 1; }
  .term { flex: 1; padding: 6px; min-height: 0; }
</style>
