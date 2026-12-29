<script lang="ts">
  import { onMount } from "svelte";
  import "@xterm/xterm/css/xterm.css";
  import type { HostRec } from "../../core/project";
  import { attachTerminal, closeTerminal } from "../terminals.svelte";

  let { host, onclose }: { host: HostRec; onclose: () => void } = $props();
  let el: HTMLDivElement;
  let term = $state.raw<ReturnType<typeof attachTerminal>>();

  onMount(() => {
    const t = attachTerminal(host, el);
    term = t;
    // Leaving the screen only takes it off the page: the connection stays.
    return () => t.el.remove();
  });
  function close() {
    closeTerminal(host);
    onclose();
  }
</script>

<div class="term-wrap">
  <div class="term-bar"><strong>{host.user}@{host.name}</strong><span class="muted mono" style="font-size:11px">{term?.status ?? ""}</span><span class="grow"></span><button class="btn plain" onclick={close}>Close</button></div>
  <div class="term" bind:this={el}></div>
</div>

<style>
  .term-wrap { display: flex; flex-direction: column; background: var(--terminal-bg); border-radius: var(--r-lg); box-shadow: var(--shadow-sm); overflow: hidden; height: 460px; }
  .term-bar { display: flex; gap: 10px; align-items: center; padding: 6px 10px; border-bottom: 1px solid var(--separator); }
  .grow { flex: 1; }
  .term { flex: 1; padding: 6px; min-height: 0; }
</style>
