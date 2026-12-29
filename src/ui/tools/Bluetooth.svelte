<script lang="ts">
  import { app } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { remember } from "../history.svelte";
  import Past from "../components/Past.svelte";
  import { radio } from "../mobile";
  import { company, tracker, roughDistance, type BtDevice } from "../../core/radio";
  import Where from "./Where.svelte";
  const kept = session(app.projectId, "bt", () => ({
    busy: false,
    list: null as BtDevice[] | null,
    seconds: 10,
    onlyTrackers: false,
  }));
  const hist = remember("bt", kept, { inputs: ["seconds"], empty: { list: null }, show: (list: BtDevice[]) => ({ list }), go: go });
  async function go() {
    kept.busy = true;
    const list = await app.record(
      hist.log(),
      async () => (await radio<BtDevice[]>("bt_scan", { seconds: kept.seconds })).sort((a, b) => (b.rssi ?? -200) - (a.rssi ?? -200)),
      (l) => `${l.length} device${l.length === 1 ? "" : "s"}${l.some(tracker) ? `, ${l.filter(tracker).length} tracker${l.filter(tracker).length === 1 ? "" : "s"}` : ""}`,
    );
    kept.list = list ?? kept.list;
    kept.busy = false;
  }
  const shown = $derived((kept.list ?? []).filter((d) => !kept.onlyTrackers || tracker(d)));
  const trackers = $derived((kept.list ?? []).filter((d) => tracker(d)).length);
</script>

<p class="muted">Lists Bluetooth devices advertising nearby, and spots item trackers (Find My, Tile, SmartTag, Chipolo). A tracker that stays near you in different places, and isn't yours, is worth a look.</p>
<div class="toolbar-row">
  <label class="muted">Scan for <select class="field" bind:value={kept.seconds}><option value={5}>5 s</option><option value={10}>10 s</option><option value={20}>20 s</option></select></label>
  <button class="btn primary" onclick={go} disabled={kept.busy}>{#if kept.busy}<span class="spinner"></span>{/if} {kept.busy ? "Scanning…" : "Start scanning"}</button>
  <Where tool="bt_scan" />
</div>
<Past tool="bt" />
{#if kept.list}
  <div class="sec-head"><h2>{kept.list.length} devices{trackers ? ` · ${trackers} tracker${trackers > 1 ? "s" : ""}` : ""}</h2><label class="inline muted small"><input type="checkbox" bind:checked={kept.onlyTrackers} /> Trackers only</label></div>
  <div class="card flush">
    {#each shown as d (d.address)}
      {@const t = tracker(d)}
      {@const m = roughDistance(d.rssi)}
      <div class="list-row">
        <span class="grow"><strong>{d.name || t || (d.companies.length ? company(d.companies[0]) + " device" : "Unnamed device")}</strong>{#if t}<span class="chip mini risk">tracker</span>{/if}<br /><span class="mono small muted">{d.address}{d.companies.length ? ` · ${d.companies.map(company).join(", ")}` : ""}</span></span>
        <span class="small mono">{d.rssi ?? "?"} dBm{m !== null ? ` · ~${m} m` : ""}</span>
      </div>
    {:else}<div class="empty">{kept.onlyTrackers ? "No trackers nearby." : "Nothing found. Is Bluetooth on?"}</div>{/each}
  </div>
  <p class="muted small">Trackers change their address every few minutes, so one tracker can show up more than once over a long scan.</p>
{/if}

<style>.flush { padding: 0; }</style>
