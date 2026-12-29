<script lang="ts">
  import { app } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { remember } from "../history.svelte";
  import Past from "../components/Past.svelte";
  import Where from "./Where.svelte";
  interface Ping { host: string; ip: string; port: number; times: (number | null)[]; sent: number; received: number; min: number | null; avg: number | null; max: number | null }
  const kept = session(app.projectId, "ping", () => ({
    host: "",
    port: 443,
    count: 5,
    busy: false,
    r: null as Ping | null,
  }));
  const hist = remember("ping", kept, { inputs: ["host", "port", "count"], empty: { r: null }, show: (r: Ping) => ({ r }), go: go });
  const handed = app.take("ping");
  if (handed) {
    // A target from another screen: the results of the one before it would be misleading.
    kept.host = handed;
    if (!kept.busy) kept.r = null;
  }
  async function go() {
    kept.busy = true;
    kept.r = await app.run<Ping>("ping", { host: kept.host.trim(), port: kept.port, count: kept.count }, [kept.host.trim()], (x) => `${x.received}/${x.sent} replies, avg ${x.avg ?? "-"} ms`, { log: hist.log(`${kept.host.trim()}:${kept.port}`) });
    kept.busy = false;
  }
</script>

<p class="muted">TCP ping measures how long a connection takes to open. It works without admin rights and through most firewalls, unlike ICMP ping.</p>
<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); go(); }}>
  <input class="field grow" placeholder="Host or IP, e.g. 192.168.1.1" bind:value={kept.host} aria-label="Host" />
  <label class="muted">Port <input class="field" type="number" min="1" max="65535" style="width:84px" bind:value={kept.port} /></label>
  <label class="muted">Count <input class="field" type="number" min="1" max="50" style="width:64px" bind:value={kept.count} /></label>
  <button class="btn primary" disabled={kept.busy || !kept.host.trim()}>{#if kept.busy}<span class="spinner"></span>{/if} Ping</button>
  <Where tool="ping" />
</form>
<Past tool="ping" />
{#if kept.r}
  <div class="card">
    <dl class="kv">
      <dt>Address</dt><dd class="mono">{kept.r.ip}:{kept.r.port}</dd>
      <dt>Replies</dt><dd>{kept.r.received} of {kept.r.sent} ({Math.round(100 - (kept.r.received / kept.r.sent) * 100)}% lost)</dd>
      <dt>Min / avg / max</dt><dd>{kept.r.min ?? "-"} / {kept.r.avg ?? "-"} / {kept.r.max ?? "-"} ms</dd>
      <dt>Each</dt><dd class="mono">{kept.r.times.map((t) => (t === null ? "timeout" : `${t} ms`)).join(" · ")}</dd>
    </dl>
  </div>
{/if}
