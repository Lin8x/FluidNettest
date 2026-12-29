<script lang="ts">
  import { app } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { radio } from "../mobile";
  interface Cell { type: string; registered: boolean; dbm: number; level: number; pci?: number; tac?: number; ci?: number; earfcn?: number; rsrp?: number; rsrq?: number; snr?: number; bands?: number[]; mcc?: string; mnc?: string }
  interface Info { operator: string; country: string; sim: string; cells: Cell[] }
  const kept = session("", "cell", () => ({
    busy: false,
    r: null as Info | null,
    timer: undefined as ReturnType<typeof setInterval> | undefined,
    live: false,
  }));
  async function read() {
    try {
      kept.r = await radio<Info>("cell_info");
    } catch (e) {
      app.toast(e instanceof Error ? e.message : String(e), "error");
      stop();
    }
  }
  async function go() {
    kept.busy = true;
    await read();
    kept.busy = false;
  }
  function toggle() {
    if (kept.live) return stop();
    kept.live = true;
    void read();
    kept.timer = setInterval(read, 3000);
  }
  function stop() {
    kept.live = false;
    clearInterval(kept.timer);
  }
  const quality = (l: number) => ["None", "Poor", "Fair", "Good", "Great"][Math.max(0, Math.min(4, l))];
  const ok = (v: number | undefined) => v !== undefined && v !== 2147483647 && v !== -2147483648;
</script>

<p class="muted">Shows the cell your phone uses and the others it hears: technology, band, signal and quality. Useful for finding where reception is best, or checking a booster or antenna.</p>
<div class="toolbar-row">
  <button class="btn primary" onclick={go} disabled={kept.busy || kept.live}>{#if kept.busy}<span class="spinner"></span>{/if} Read cell info</button>
  <button class="btn" onclick={toggle}>{kept.live ? "Stop" : "Keep updating"}</button>
</div>
{#if kept.r}
  <div class="card"><dl class="kv"><dt>Network</dt><dd>{kept.r.operator || "Unknown"}{kept.r.country ? ` (${kept.r.country.toUpperCase()})` : ""}</dd>{#if kept.r.sim && kept.r.sim !== kept.r.operator}<dt>SIM</dt><dd>{kept.r.sim}</dd>{/if}</dl></div>
  <div class="card flush">
    {#each kept.r.cells as c, i (i)}
      <div class="list-row top">
        <span class="badge" class:on={c.registered}>{c.type}</span>
        <span class="grow">
          <strong>{c.registered ? "In use" : "Neighbour"}</strong> · {quality(c.level)}{#if c.bands?.length} · band {c.bands.join(", ")}{/if}
          <br /><span class="mono small muted">{c.dbm} dBm{ok(c.rsrp) ? ` · RSRP ${c.rsrp}` : ""}{ok(c.rsrq) ? ` · RSRQ ${c.rsrq}` : ""}{ok(c.snr) ? ` · SNR ${c.snr}` : ""}{ok(c.pci) ? ` · PCI ${c.pci}` : ""}{ok(c.earfcn) ? ` · ARFCN ${c.earfcn}` : ""}{ok(c.ci) && c.registered ? ` · cell ${c.ci}` : ""}</span>
        </span>
        <span class="bars" aria-label="{quality(c.level)} signal">{#each [1, 2, 3, 4] as b (b)}<span class:lit={c.level >= b} style="height:{b * 4 + 2}px"></span>{/each}</span>
      </div>
    {:else}<div class="empty">Android listed no cells. Is there a SIM, and is airplane mode off?</div>{/each}
  </div>
{/if}

<style>
  .flush { padding: 0; }
  .top { align-items: flex-start; }
  .badge.on { background: var(--accent); color: #fff; }
  .bars { display: flex; align-items: flex-end; gap: 2px; }
  .bars span { width: 4px; border-radius: 1px; background: var(--fill); }
  .bars span.lit { background: var(--accent); }
</style>
