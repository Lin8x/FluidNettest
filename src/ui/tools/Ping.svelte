<script lang="ts">
  import { app } from "../state.svelte";
  import Where from "./Where.svelte";
  interface Ping { host: string; ip: string; port: number; times: (number | null)[]; sent: number; received: number; min: number | null; avg: number | null; max: number | null }
  let host = $state(app.handoff?.tool === "ping" ? app.handoff.target : "");
  let port = $state(443);
  let count = $state(5);
  let busy = $state(false);
  let r = $state<Ping | null>(null);
  async function go() {
    busy = true;
    r = await app.run<Ping>("ping", { host: host.trim(), port, count }, [host.trim()], (x) => `${x.received}/${x.sent} replies, avg ${x.avg ?? "-"} ms`);
    busy = false;
  }
</script>

<p class="muted">TCP ping measures how long a connection takes to open. It works without admin rights and through most firewalls, unlike ICMP ping.</p>
<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); go(); }}>
  <input class="field grow" placeholder="Host or IP, e.g. 192.168.1.1" bind:value={host} aria-label="Host" />
  <label class="muted">Port <input class="field" type="number" min="1" max="65535" style="width:84px" bind:value={port} /></label>
  <label class="muted">Count <input class="field" type="number" min="1" max="50" style="width:64px" bind:value={count} /></label>
  <button class="btn primary" disabled={busy || !host.trim()}>{#if busy}<span class="spinner"></span>{/if} Ping</button>
  <Where tool="ping" />
</form>
{#if r}
  <div class="card">
    <dl class="kv">
      <dt>Address</dt><dd class="mono">{r.ip}:{r.port}</dd>
      <dt>Replies</dt><dd>{r.received} of {r.sent} ({Math.round(100 - (r.received / r.sent) * 100)}% lost)</dd>
      <dt>Min / avg / max</dt><dd>{r.min ?? "-"} / {r.avg ?? "-"} / {r.max ?? "-"} ms</dd>
      <dt>Each</dt><dd class="mono">{r.times.map((t) => (t === null ? "timeout" : `${t} ms`)).join(" · ")}</dd>
    </dl>
  </div>
{/if}
