<script lang="ts">
  import { app } from "../state.svelte";
  import Where from "./Where.svelte";
  let mac = $state(app.take("wol"));
  let broadcast = $state("");
  let busy = $state(false);
  async function go() {
    busy = true;
    const r = await app.run<{ message: string }>("wol", { mac, broadcast: broadcast.trim() || null }, [], (x) => x.message);
    if (r) app.toast(r.message, "success");
    busy = false;
  }
  let vendorMac = $state("");
  let vendor = $state<string | null>(null);
  async function lookup() {
    const r = await app.run<{ vendor: string | null }>("oui", { mac: vendorMac }, []);
    vendor = r ? (r.vendor ?? "Unknown vendor") : null;
  }
</script>

<h2>Wake-on-LAN</h2>
<p class="muted">Wakes a sleeping computer on your network that has Wake-on-LAN turned on.</p>
<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); go(); }}>
  <input class="field" style="width:200px" placeholder="aa:bb:cc:dd:ee:ff" bind:value={mac} aria-label="MAC address" />
  <input class="field" style="width:200px" placeholder="Broadcast (optional)" bind:value={broadcast} aria-label="Broadcast address" />
  <button class="btn primary" disabled={busy || !mac.trim()}>Wake</button>
  <Where tool="wol" />
</form>
<h2>MAC vendor lookup</h2>
<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); lookup(); }}>
  <input class="field" style="width:200px" placeholder="aa:bb:cc:dd:ee:ff" bind:value={vendorMac} aria-label="MAC address to look up" />
  <button class="btn" disabled={!vendorMac.trim()}>Look up</button>
  {#if vendor}<span>{vendor}</span>{/if}
</form>
