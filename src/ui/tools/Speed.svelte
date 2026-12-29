<script lang="ts">
  import { app } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { hasAgent, speedTest, type SpeedResult } from "../../core/speed";
  import Icon from "../components/Icon.svelte";
  const kept = session(app.projectId, "speed", () => ({
    busy: false,
    phase: "" as "" | "ping" | "down" | "up",
    live: 0,
    r: null as SpeedResult | null,
    past: [] as SpeedResult[],
  }));
  const cellular = typeof navigator !== "undefined" && (navigator as Navigator & { connection?: { type?: string } }).connection?.type === "cellular";
  async function go() {
    if (cellular && !(await app.confirm("Use mobile data?", "A speed test moves about 50 to 200 MB.", "Run it"))) return;
    kept.busy = true;
    kept.r = null;
    try {
      kept.r = await speedTest({ onPhase: (p, m) => { kept.phase = p; kept.live = m ?? 0; } });
      kept.past = [kept.r, ...kept.past].slice(0, 10);
    } catch (e) {
      app.toast(e instanceof Error ? e.message : String(e), "error");
    }
    kept.busy = false;
    kept.phase = "";
  }
  const f = (m: number) => (m >= 100 ? Math.round(m).toString() : m.toFixed(1));
</script>

<p class="muted">Measures download, upload, latency and jitter against your own Agent, so no third party sees the test. Run it from different rooms, or from the Wi‑Fi survey to put it on the heatmap.</p>
{#if !hasAgent()}
  <div class="card note"><Icon name="info" /><div class="grow">The speed test needs an Agent: a FluidNettest server you're signed in to, on your network or online. <button class="link" onclick={() => app.go("settings", { settings: "agent" })}>Connect one</button>.</div></div>
{:else}
  <div class="toolbar-row"><button class="btn primary" onclick={go} disabled={kept.busy}>{#if kept.busy}<span class="spinner"></span>{/if} {kept.busy ? "Testing…" : "Start test"}</button></div>
  {#if kept.busy}
    <div class="card gauge"><span class="muted">{kept.phase === "ping" ? "Latency" : kept.phase === "down" ? "Download" : "Upload"}</span><strong>{kept.phase === "ping" ? "…" : f(kept.live)}</strong><span class="muted">{kept.phase === "ping" ? "" : "Mbit/s"}</span></div>
  {/if}
  {#if kept.r}
    <div class="tiles">
      <div class="card tile"><span class="muted small">Download</span><strong>{f(kept.r.down)}</strong><span class="muted small">Mbit/s</span></div>
      <div class="card tile"><span class="muted small">Upload</span><strong>{f(kept.r.up)}</strong><span class="muted small">Mbit/s</span></div>
      <div class="card tile"><span class="muted small">Latency</span><strong>{Math.round(kept.r.ping)}</strong><span class="muted small">ms · jitter {Math.round(kept.r.jitter)}</span></div>
      <div class="card tile"><span class="muted small">Loss</span><strong>{Math.round(kept.r.loss * 100)}</strong><span class="muted small">%</span></div>
    </div>
  {/if}
  {#if kept.past.length > 1}
    <h2>Earlier</h2>
    <div class="card flush">{#each kept.past.slice(1) as p (p.time)}<div class="list-row"><span class="grow">{new Date(p.time).toLocaleTimeString()}</span><span class="mono small">↓ {f(p.down)} · ↑ {f(p.up)} Mbit/s · {Math.round(p.ping)} ms</span></div>{/each}</div>
  {/if}
{/if}

<style>
  .gauge { display: flex; align-items: baseline; gap: 10px; }
  .gauge strong { font-size: 40px; font-variant-numeric: tabular-nums; }
  .tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 10px; }
  .tile { display: flex; flex-direction: column; gap: 2px; }
  .tile strong { font-size: 30px; font-variant-numeric: tabular-nums; }
  .flush { padding: 0; }
  .link { border: 0; background: none; padding: 0; color: var(--accent); font: inherit; cursor: pointer; }
</style>
