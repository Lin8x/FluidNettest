// Open SSH terminals. A terminal keeps its connection and its screen while you're somewhere else
// in the app; it ends when you close it, when the server does, or with its project.
import type { HostRec } from "../core/project";
import { connOf, rememberFingerprint } from "./hosts";
import { whenForgotten } from "./kept.svelte";
import { prefs } from "./prefs.svelte";
import { app } from "./state.svelte";

class SshTerminal {
  status = $state("Connecting…");
  /** Moved in and out of the page by Terminal.svelte. */
  readonly el = document.createElement("div");
  private id = crypto.randomUUID();
  private closed = false;
  private cleanups: (() => void)[] = [];

  constructor(private host: HostRec) {
    this.el.style.height = "100%";
  }

  /** Connects. The element has to be in the page, so the size is known. */
  async open() {
    const { Terminal } = await import("@xterm/xterm");
    const { FitAddon } = await import("@xterm/addon-fit");
    const { invoke } = await import("@tauri-apps/api/core");
    const { listen } = await import("@tauri-apps/api/event");
    if (this.closed) return;
    const { el, id, host } = this;
    const dark = document.documentElement.dataset.theme === "dark";
    const term = new Terminal({ fontFamily: getComputedStyle(document.documentElement).getPropertyValue("--mono"), fontSize: prefs.terminalFontSize, cursorBlink: true, theme: dark ? { background: "#1c1c1e", foreground: "#e5e5ea" } : { background: "#ffffff", foreground: "#1d1d1f", cursor: "#1d1d1f", selectionBackground: "#b3d7ff" } });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(el);
    if (el.isConnected) fit.fit();
    this.onClose(() => term.dispose());
    this.onClose(await listen<{ id: string; data: string }>("term-data", (e) => e.payload.id === id && term.write(e.payload.data)));
    this.onClose(
      await listen<{ id: string }>("term-exit", (e) => {
        if (e.payload.id !== id) return;
        this.status = "Disconnected";
        term.write("\r\n\x1b[2m[connection closed]\x1b[0m\r\n");
      }),
    );
    try {
      const fp = await invoke<string>("term_open", { id, conn: await connOf(host), size: { cols: term.cols, rows: term.rows } });
      this.onClose(() => void invoke("term_close", { id }).catch(() => {}));
      if (this.closed) return;
      rememberFingerprint(host, fp);
      this.status = `Connected · ${fp}`;
      if (el.isConnected) term.focus();
    } catch (e) {
      this.status = String(e);
      if (!this.closed) term.write(`\x1b[31m${String(e)}\x1b[0m\r\n`);
      return;
    }
    term.onData((d) => void invoke("term_write", { id, data: d }).catch(() => {}));
    const ro = new ResizeObserver(() => {
      if (!el.isConnected || !el.clientHeight) return; // on another screen
      fit.fit();
      void invoke("term_resize", { id, size: { cols: term.cols, rows: term.rows } }).catch(() => {});
    });
    ro.observe(el);
    this.onClose(() => ro.disconnect());
  }

  /** Runs when it closes, or now when that already happened. */
  private onClose(f: () => void) {
    if (this.closed) f();
    else this.cleanups.push(f);
  }

  close() {
    this.closed = true;
    this.cleanups.reverse().forEach((c) => c());
    this.cleanups = [];
    this.el.remove();
  }
}

const open = new Map<string, SshTerminal>();
whenForgotten((project) => {
  for (const id of [...open.keys()]) if (id.startsWith(`${project}/`)) end(id);
});

const keyOf = (host: HostRec) => `${app.projectId}/${host.id}`;

function end(id: string) {
  open.get(id)?.close();
  open.delete(id);
}

/** Shows the host's terminal in `parent`, connecting when it isn't open yet. */
export function attachTerminal(host: HostRec, parent: HTMLElement): SshTerminal {
  const id = keyOf(host);
  let t = open.get(id);
  const fresh = !t;
  if (!t) open.set(id, (t = new SshTerminal(host)));
  parent.append(t.el);
  if (fresh) t.open().catch((e) => app.toast(String(e), "error"));
  return t;
}

export const closeTerminal = (host: HostRec) => end(keyOf(host));
