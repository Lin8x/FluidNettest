<script lang="ts">
  import { app } from "../state.svelte";
  import Where from "./Where.svelte";
  interface Hop { ttl: number; ip: string | null; times: (number | null)[] }
  interface Trace { host: string; ip: string; hops: Hop[]; reached: boolean }
  /** One row of the MTR view: every run added up. */
  interface Row { ttl: number; ip: string | null; sent: number; got: number; last: number | null; best: number | null; worst: number | null; sum: number }
  let host = $state(app.take("trace"));
  let busy = $state(false);
  let mtr = $state(false);
  let runs = $state(0);
  let rows = $state<Row[]>([]);
  let reached = $state(false);
  let dest = $state("");
  let stop = false;

  function add(t: Trace) {
    const next = [...rows];
    for (const h of t.hops) {
      let r = next.find((x) => x.ttl === h.ttl);
      if (!r) {
        r = { ttl: h.ttl, ip: h.ip, sent: 0, got: 0, last: null, best: null, worst: null, sum: 0 };
        next.push(r);
      }
      r.ip = r.ip ?? h.ip;
      for (const ms of h.times) {
        r.sent++;
        if (ms === null) continue;
        r.got++;
        r.last = ms;
        r.sum += ms;
        r.best = r.best === null ? ms : Math.min(r.best, ms);
        r.worst = r.worst === null ? ms : Math.max(r.worst, ms);
      }
    }
    rows = next.sort((a, b) => a.ttl - b.ttl).filter((r) => r.ttl <= Math.max(...t.hops.map((h) => h.ttl)) || r.got);
    reached = reached || t.reached;
    dest = t.ip;
    runs++;
  }

  async function go() {
    busy = true;
    stop = false;
    rows = [];
    runs = 0;
    reached = false;
    const h = host.trim();
    do {
      const r = await app.run<Trace>("traceroute", { host: h, probes: mtr ? 1 : 3 }, [h], (x) => `${x.hops.length} hops${x.reached ? "" : ", didn't reach it"}`);
      if (!r) break;
      add(r);
      if (mtr && !stop) await new Promise((ok) => setTimeout(ok, 1000));
    } while (mtr && !stop && runs < 600);
    busy = false;
  }
  const ms = (v: number | null) => (v === null ? "–" : v < 10 ? v.toFixed(1) : Math.round(v).toString());
</script>

<p class="muted">Shows every router between you and a host, with the time and loss at each hop. Keep it running (MTR) to see where loss starts. Works without admin rights.</p>
<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); if (busy) stop = true; else go(); }}>
  <input class="field grow" placeholder="Host or IP, e.g. example.com" bind:value={host} aria-label="Host" disabled={busy} />
  <label class="inline muted"><input type="checkbox" bind:checked={mtr} disabled={busy} /> Keep running (MTR)</label>
  <button class="btn primary" disabled={!host.trim()}>{#if busy && !mtr}<span class="spinner"></span>{/if} {busy ? (mtr ? "Stop" : "Tracing…") : "Trace"}</button>
  <Where tool="traceroute" />
</form>
{#if rows.length}
  <div class="card flush">
    <div class="sum muted small">{dest} · {rows.length} hops · {reached ? "reached" : "didn't answer at the end"}{runs > 1 ? ` · ${runs} runs` : ""}</div>
    <div class="table-wrap">
      <table class="hops">
        <thead><tr><th>#</th><th>Router</th><th>Loss</th><th>Last</th><th>Best</th><th>Avg</th><th>Worst</th></tr></thead>
        <tbody>
          {#each rows as r (r.ttl)}
            {@const loss = r.sent ? Math.round(100 - (100 * r.got) / r.sent) : 0}
            <tr>
              <td>{r.ttl}</td>
              <td class="mono">{r.ip ?? "no answer"}</td>
              <td class:bad={loss >= 20 && r.got > 0} class:warn={loss > 0 && loss < 20}>{loss}%</td>
              <td>{ms(r.last)}</td><td>{ms(r.best)}</td><td>{ms(r.got ? r.sum / r.got : null)}</td><td>{ms(r.worst)}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </div>
  <p class="muted small">Loss at one hop that doesn't continue to the next is usually a router that answers slowly on purpose, not a problem.</p>
{/if}

<style>
  .flush { padding: 0; overflow: hidden; }
  .sum { padding: 10px 14px; border-bottom: 0.5px solid var(--separator); }
  .table-wrap { overflow-x: auto; }
  .hops { width: 100%; border-collapse: collapse; font-size: 13px; font-variant-numeric: tabular-nums; }
  .hops th, .hops td { padding: 7px 12px; text-align: right; white-space: nowrap; border-bottom: 0.5px solid var(--separator); }
  .hops th:nth-child(2), .hops td:nth-child(2) { text-align: left; width: 100%; }
  .hops th { font-size: 11px; color: var(--secondary); font-weight: 600; }
  .bad { color: var(--red); font-weight: 600; }
  .warn { color: var(--orange-text, var(--orange)); }
</style>
