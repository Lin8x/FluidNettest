<script lang="ts">
  import { app } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { remember } from "../history.svelte";
  import Past from "../components/Past.svelte";
  import { runTool } from "../../core/api";
  import Where from "./Where.svelte";
  interface Hop { ttl: number; ip: string | null; times: (number | null)[] }
  interface Trace { host: string; ip: string; hops: Hop[]; reached: boolean }
  /** One row of the MTR view: every run added up. */
  interface Row { ttl: number; ip: string | null; sent: number; got: number; last: number | null; best: number | null; worst: number | null; sum: number }
  const kept = session(app.projectId, "trace", () => ({
    host: "",
    busy: false,
    mtr: false,
    runs: 0,
    rows: [] as Row[],
    reached: false,
    dest: "",
    stop: false,
  }));
  /** What a run saves: every probe added up by hop. */
  interface Saved { host: string; ip: string; reached: boolean; runs: number; rows: Row[] }
  const hist = remember("trace", kept, { inputs: ["host", "mtr"], empty: { rows: [], runs: 0, reached: false, dest: "" }, show: (s: Saved) => ({ rows: s.rows, runs: s.runs, reached: s.reached, dest: s.ip }), go: () => go() });
  const handed = app.take("trace");
  if (handed) {
    // A target from another screen: the results of the one before it would be misleading.
    kept.host = handed;
    if (!kept.busy) kept.rows = [];
  }

  function add(t: Trace) {
    const next = [...kept.rows];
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
    kept.rows = next.sort((a, b) => a.ttl - b.ttl).filter((r) => r.ttl <= Math.max(...t.hops.map((h) => h.ttl)) || r.got);
    kept.reached = kept.reached || t.reached;
    kept.dest = t.ip;
    kept.runs++;
  }

  async function go() {
    const project = app.projectId;
    const h = kept.host.trim();
    const log = hist.log(h);
    kept.busy = true;
    kept.stop = false;
    if (await app.allow("traceroute", [h], project)) {
      kept.rows = [];
      kept.runs = 0;
      kept.reached = false;
      await app.record<Saved>(log, () => trace(h), (s) => `${s.rows.length} hop${s.rows.length === 1 ? "" : "s"}${s.runs > 1 ? ` · ${s.runs} runs` : ""}${s.reached ? "" : " · didn't reach it"}`, { project });
    }
    kept.busy = false;
  }
  async function trace(h: string): Promise<Saved> {
    do {
      try {
        add(await runTool<Trace>("traceroute", { host: h, probes: kept.mtr ? 1 : 3 }));
      } catch (e) {
        if (!kept.runs) throw e;
        app.toast(e instanceof Error ? e.message : String(e), "error"); // keep what it has so far
        break;
      }
      if (kept.mtr && !kept.stop) await new Promise((ok) => setTimeout(ok, 1000));
    } while (kept.mtr && !kept.stop && kept.runs < 600);
    return { host: h, ip: kept.dest, reached: kept.reached, runs: kept.runs, rows: kept.rows };
  }
  const ms = (v: number | null) => (v === null ? "–" : v < 10 ? v.toFixed(1) : Math.round(v).toString());
</script>

<p class="muted">Shows every router between you and a host, with the time and loss at each hop. Keep it running (MTR) to see where loss starts. Works without admin rights.</p>
<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); if (kept.busy) kept.stop = true; else go(); }}>
  <input class="field grow" placeholder="Host or IP, e.g. example.com" bind:value={kept.host} aria-label="Host" disabled={kept.busy} />
  <label class="inline muted"><input type="checkbox" bind:checked={kept.mtr} disabled={kept.busy} /> Keep running (MTR)</label>
  <button class="btn primary" disabled={!kept.host.trim()}>{#if kept.busy && !kept.mtr}<span class="spinner"></span>{/if} {kept.busy ? (kept.mtr ? "Stop" : "Tracing…") : "Trace"}</button>
  <Where tool="traceroute" />
</form>
<Past tool="trace" />
{#if kept.rows.length}
  <div class="card flush">
    <div class="sum muted small">{kept.dest} · {kept.rows.length} hops · {kept.reached ? "reached" : "didn't answer at the end"}{kept.runs > 1 ? ` · ${kept.runs} runs` : ""}</div>
    <div class="table-wrap">
      <table class="hops">
        <thead><tr><th>#</th><th>Router</th><th>Loss</th><th>Last</th><th>Best</th><th>Avg</th><th>Worst</th></tr></thead>
        <tbody>
          {#each kept.rows as r (r.ttl)}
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
