<script lang="ts">
  import { app } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { remember } from "../history.svelte";
  import Past from "../components/Past.svelte";
  import Where from "./Where.svelte";
  const kept = session(app.projectId, "wol", () => ({
    mac: "",
    broadcast: "",
    busy: false,
    vendorMac: "",
    vendor: null as string | null,
  }));
  const hist = remember("wol", kept, {
    inputs: ["mac", "broadcast", "vendorMac"],
    empty: { vendor: null },
    show: (r: { message?: string; vendor?: string | null }) => ("vendor" in r ? { vendor: r.vendor ?? "Unknown vendor" } : {}),
    go: (run) => (run.args.oui ? lookup() : go()),
  });
  kept.mac = app.take("wol") || kept.mac;
  async function go() {
    kept.busy = true;
    const r = await app.run<{ message: string }>("wol", { mac: kept.mac, broadcast: kept.broadcast.trim() || null }, [], (x) => x.message, { log: hist.log(kept.mac.trim(), { vendorMac: "" }) });
    if (r) app.toast(r.message, "success");
    kept.busy = false;
  }
  async function lookup() {
    const r = await app.run<{ vendor: string | null }>("oui", { mac: kept.vendorMac }, [], (x) => x.vendor ?? "Unknown vendor", { log: hist.log(kept.vendorMac.trim(), { oui: true, mac: "", broadcast: "" }) });
    kept.vendor = r ? (r.vendor ?? "Unknown vendor") : null;
  }
</script>

<Past tool="wol" />
<h2>Wake-on-LAN</h2>
<p class="muted">Wakes a sleeping computer on your network that has Wake-on-LAN turned on.</p>
<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); go(); }}>
  <input class="field" style="width:200px" placeholder="aa:bb:cc:dd:ee:ff" bind:value={kept.mac} aria-label="MAC address" />
  <input class="field" style="width:200px" placeholder="Broadcast (optional)" bind:value={kept.broadcast} aria-label="Broadcast address" />
  <button class="btn primary" disabled={kept.busy || !kept.mac.trim()}>Wake</button>
  <Where tool="wol" />
</form>
<h2>MAC vendor lookup</h2>
<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); lookup(); }}>
  <input class="field" style="width:200px" placeholder="aa:bb:cc:dd:ee:ff" bind:value={kept.vendorMac} aria-label="MAC address to look up" />
  <button class="btn" disabled={!kept.vendorMac.trim()}>Look up</button>
  {#if kept.vendor}<span>{kept.vendor}</span>{/if}
</form>
