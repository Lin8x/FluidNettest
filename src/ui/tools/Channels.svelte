<script lang="ts">
  import { app } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { remember } from "../history.svelte";
  import Past from "../components/Past.svelte";
  import { radio } from "../mobile";
  import { bestChannel, channelLoad, type ChanNet } from "../../core/radio";
  import Where from "./Where.svelte";
  const kept = session(app.projectId, "chan", () => ({
    busy: false,
    nets: null as ChanNet[] | null,
    band: "2.4",
  }));
  const fill = (nets: ChanNet[]) => ({ nets, band: nets.some((n) => n.band === kept.band) ? kept.band : (nets.find((n) => n.connected)?.band ?? nets[0]?.band ?? kept.band) });
  const hist = remember("chan", kept, { inputs: [], empty: { nets: null }, show: (nets: ChanNet[]) => fill(nets), go: go });
  async function go() {
    kept.busy = true;
    const nets = await app.record(hist.log(), () => radio<ChanNet[]>("wifi_scan"), (l) => `${l.length} network${l.length === 1 ? "" : "s"}`);
    if (nets) Object.assign(kept, fill(nets));
    kept.busy = false;
  }
  const loads = $derived(kept.nets ? channelLoad(kept.nets, kept.band) : []);
  const mine = $derived((kept.nets ?? []).filter((n) => n.connected));
  const advice = $derived.by(() => {
    if (!kept.nets) return [];
    return mine.map((m) => {
      const others = kept.nets!.filter((n) => n.bssid !== m.bssid && n.ssid !== m.ssid);
      const best = bestChannel(others, m.band);
      const here = channelLoad(others, m.band).find((l) => l.channel === m.channel)?.load ?? 0;
      return { m, best, here };
    });
  });
</script>

<p class="muted">Shows how crowded each Wi‑Fi channel is around you, and which channel your router should use. Change it in the router's settings, under Wireless.</p>
<div class="toolbar-row">
  <button class="btn primary" onclick={go} disabled={kept.busy}>{#if kept.busy}<span class="spinner"></span>{/if} Scan channels</button>
  <Where tool="wifi_scan" />
</div>
<Past tool="chan" />
{#if kept.nets}
  {#each advice as a (a.m.bssid + a.m.channel)}
    <div class="card note" class:warn={a.best && a.here - a.best.load >= 20} class:info={!a.best || a.here - a.best.load < 20}>
      <div><strong>{a.m.ssid}, {a.m.band} GHz, channel {a.m.channel}</strong><br />
        {#if a.best && a.best.channel !== a.m.channel && a.here - a.best.load >= 20}Move it to channel {a.best.channel}: it's {a.here - a.best.load} points quieter.{:else}This channel is fine for now.{/if}</div>
    </div>
  {/each}
  <div class="segmented" role="tablist">
    {#each ["2.4", "5", "6"] as b (b)}<button role="tab" aria-selected={kept.band === b} class:on={kept.band === b} onclick={() => (kept.band = b)}>{b} GHz</button>{/each}
  </div>
  <div class="card">
    <div class="chart" role="img" aria-label="Channel use, {kept.band} GHz">
      {#each loads as l (l.channel)}
        <div class="col" title="Channel {l.channel}: {l.nets} networks">
          <span class="bar" class:hot={l.load >= 60} class:mine={mine.some((m) => m.band === kept.band && m.channel === l.channel)} style="height:{Math.max(3, l.load)}%"></span>
          <span class="lbl">{l.channel}</span>
        </div>
      {/each}
    </div>
    <p class="muted small" style="margin:8px 0 0">Bar height: how busy the channel is, from the number and strength of networks on it. Your network is blue{kept.band === "2.4" ? ". On 2.4 GHz, only use 1, 6 or 11: the others overlap." : "."}</p>
  </div>
  <h2>{kept.nets.filter((n) => n.band === kept.band).length} networks on {kept.band} GHz</h2>
  <div class="card flush">
    {#each kept.nets.filter((n) => n.band === kept.band).sort((a, b) => a.channel - b.channel || b.signal - a.signal) as n (n.bssid + n.channel + n.ssid)}
      <div class="list-row"><span class="mono small" style="width:34px">{n.channel}</span><span class="grow">{n.ssid || "(hidden)"}{#if n.connected} <span class="chip mini">yours</span>{/if}</span><span class="mono small muted">{n.signal} dBm{n.width ? ` · ${n.width} MHz` : ""}</span></div>
    {/each}
  </div>
{/if}

<style>
  .chart { display: flex; align-items: flex-end; gap: 3px; height: 140px; }
  .col { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; gap: 4px; min-width: 0; }
  .bar { width: 100%; border-radius: 3px 3px 0 0; background: color-mix(in srgb, var(--secondary) 35%, transparent); }
  .bar.hot { background: var(--orange); }
  .bar.mine { background: var(--accent); }
  .lbl { font-size: 10px; color: var(--secondary); font-variant-numeric: tabular-nums; }
  .flush { padding: 0; }
</style>
