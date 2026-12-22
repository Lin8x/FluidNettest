<script lang="ts">
  import { app } from "../state.svelte";
  import { radio } from "../mobile";
  import { company, tracker, roughDistance, type BtDevice } from "../../core/radio";
  import Where from "./Where.svelte";
  let busy = $state(false);
  let list = $state<BtDevice[] | null>(null);
  let seconds = $state(10);
  let onlyTrackers = $state(false);
  async function go() {
    busy = true;
    try {
      list = (await radio<BtDevice[]>("bt_scan", { seconds })).sort((a, b) => (b.rssi ?? -200) - (a.rssi ?? -200));
    } catch (e) {
      app.toast(e instanceof Error ? e.message : String(e), "error");
    }
    busy = false;
  }
  const shown = $derived((list ?? []).filter((d) => !onlyTrackers || tracker(d)));
  const trackers = $derived((list ?? []).filter((d) => tracker(d)).length);
</script>

<p class="muted">Lists Bluetooth devices advertising nearby, and spots item trackers (Find My, Tile, SmartTag, Chipolo). A tracker that stays near you in different places, and isn't yours, is worth a look.</p>
<div class="toolbar-row">
  <label class="muted">Scan for <select class="field" bind:value={seconds}><option value={5}>5 s</option><option value={10}>10 s</option><option value={20}>20 s</option></select></label>
  <button class="btn primary" onclick={go} disabled={busy}>{#if busy}<span class="spinner"></span>{/if} {busy ? "Scanning…" : "Start scanning"}</button>
  <Where tool="bt_scan" />
</div>
{#if list}
  <div class="sec-head"><h2>{list.length} devices{trackers ? ` · ${trackers} tracker${trackers > 1 ? "s" : ""}` : ""}</h2><label class="inline muted small"><input type="checkbox" bind:checked={onlyTrackers} /> Trackers only</label></div>
  <div class="card flush">
    {#each shown as d (d.address)}
      {@const t = tracker(d)}
      {@const m = roughDistance(d.rssi)}
      <div class="list-row">
        <span class="grow"><strong>{d.name || t || (d.companies.length ? company(d.companies[0]) + " device" : "Unnamed device")}</strong>{#if t}<span class="chip mini risk">tracker</span>{/if}<br /><span class="mono small muted">{d.address}{d.companies.length ? ` · ${d.companies.map(company).join(", ")}` : ""}</span></span>
        <span class="small mono">{d.rssi ?? "?"} dBm{m !== null ? ` · ~${m} m` : ""}</span>
      </div>
    {:else}<div class="empty">{onlyTrackers ? "No trackers nearby." : "Nothing found. Is Bluetooth on?"}</div>{/each}
  </div>
  <p class="muted small">Trackers change their address every few minutes, so one tracker can show up more than once over a long scan.</p>
{/if}

<style>.flush { padding: 0; }</style>
