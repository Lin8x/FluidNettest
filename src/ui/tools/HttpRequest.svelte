<script lang="ts">
  import { app } from "../state.svelte";
  import Where from "./Where.svelte";
  interface Response { url: string; status: number; reason: string; version: string; headers: [string, string][]; body: string; truncated: boolean; bytes: number; ms: number }
  let method = $state("GET");
  let url = $state("");
  let headers = $state("");
  let body = $state("");
  let follow = $state(true);
  let insecure = $state(false);
  let busy = $state(false);
  let r = $state<Response | null>(null);
  async function go() {
    busy = true;
    const h = headers.split("\n").map((l) => l.split(/:(.*)/s)).filter((p) => p[0]?.trim()).map((p) => [p[0].trim(), (p[1] ?? "").trim()]);
    r = await app.run<Response>("http", { url: url.trim(), method, headers: h, body, follow, insecure }, [url.trim()], (x) => `${x.status} in ${x.ms} ms`);
    busy = false;
  }
</script>

<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); go(); }}>
  <select class="field" bind:value={method} aria-label="Method">{#each ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"] as m}<option>{m}</option>{/each}</select>
  <input class="field grow" placeholder="https://api.example.com/health" bind:value={url} aria-label="URL" />
  <button class="btn primary" disabled={busy || !url.trim()}>{#if busy}<span class="spinner"></span>{/if} Send</button>
  <Where tool="http" />
</form>
<div class="toolbar-row">
  <textarea class="field grow" rows="3" placeholder={"Headers, one per line\nAuthorization: Bearer …"} bind:value={headers} aria-label="Headers"></textarea>
  <textarea class="field grow" rows="3" placeholder="Body" bind:value={body} aria-label="Body"></textarea>
</div>
<div class="toolbar-row muted">
  <label><input type="checkbox" class="switch" bind:checked={follow} /> Follow redirects</label>
  <label><input type="checkbox" class="switch" bind:checked={insecure} /> Accept self-signed certificates (your own lab services)</label>
</div>
{#if r}
  <div class="card"><strong>{r.status} {r.reason}</strong> <span class="muted">· {r.version} · {r.bytes} bytes · {r.ms} ms · {r.url}</span></div>
  <pre class="out">{r.headers.map(([k, v]) => `${k}: ${v}`).join("\n")}</pre>
  <pre class="out">{r.body}{r.truncated ? "\n… (cut at 256 KiB)" : ""}</pre>
{/if}
