<script lang="ts">
  import { app } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { remember, safeUrl, SECRET } from "../history.svelte";
  import Past from "../components/Past.svelte";
  import Where from "./Where.svelte";
  interface Response { url: string; status: number; reason: string; version: string; headers: [string, string][]; body: string; truncated: boolean; bytes: number; ms: number }
  const kept = session(app.projectId, "http", () => ({
    method: "GET",
    url: "",
    headers: "",
    body: "",
    follow: true,
    insecure: false,
    busy: false,
    r: null as Response | null,
  }));
  // Sign-in headers and the body can hold passwords and keys, so History leaves them out.
  const hist = remember("http", kept, { inputs: ["method", "url", "headers", "body", "follow", "insecure"], empty: { r: null }, show: (r: Response) => ({ r }), go });
  function log() {
    const safe = kept.headers.split("\n").filter((l) => !SECRET.test(l)).join("\n");
    const url = safeUrl(kept.url);
    const left = kept.body || safe !== kept.headers || url !== kept.url.trim();
    return hist.log(`${kept.method} ${url}`, { headers: safe, url, body: "", ...(left ? { unsaved: "The body and sign-in details you sent aren't saved. Fill them in to send it again." } : {}) });
  }
  async function go() {
    kept.busy = true;
    const h = kept.headers.split("\n").map((l) => l.split(/:(.*)/s)).filter((p) => p[0]?.trim()).map((p) => [p[0].trim(), (p[1] ?? "").trim()]);
    kept.r = await app.run<Response>("http", { url: kept.url.trim(), method: kept.method, headers: h, body: kept.body, follow: kept.follow, insecure: kept.insecure }, [kept.url.trim()], (x) => `${x.status} in ${x.ms} ms`, { log: log() });
    kept.busy = false;
  }
</script>

<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); go(); }}>
  <select class="field" bind:value={kept.method} aria-label="Method">{#each ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"] as m}<option>{m}</option>{/each}</select>
  <input class="field grow" placeholder="https://api.example.com/health" bind:value={kept.url} aria-label="URL" />
  <button class="btn primary" disabled={kept.busy || !kept.url.trim()}>{#if kept.busy}<span class="spinner"></span>{/if} Send</button>
  <Where tool="http" />
</form>
<div class="toolbar-row">
  <textarea class="field grow" rows="3" placeholder={"Headers, one per line\nAuthorization: Bearer …"} bind:value={kept.headers} aria-label="Headers"></textarea>
  <textarea class="field grow" rows="3" placeholder="Body" bind:value={kept.body} aria-label="Body"></textarea>
</div>
<div class="toolbar-row muted">
  <label><input type="checkbox" class="switch" bind:checked={kept.follow} /> Follow redirects</label>
  <label><input type="checkbox" class="switch" bind:checked={kept.insecure} /> Accept self-signed certificates (your own lab services)</label>
</div>
<Past tool="http" />
{#if kept.r}
  <div class="card"><strong>{kept.r.status} {kept.r.reason}</strong> <span class="muted">· {kept.r.version} · {kept.r.bytes} bytes · {kept.r.ms} ms · {kept.r.url}</span></div>
  <pre class="out">{kept.r.headers.map(([k, v]) => `${k}: ${v}`).join("\n")}</pre>
  <pre class="out">{kept.r.body}{kept.r.truncated ? "\n… (cut at 256 KiB)" : ""}</pre>
{/if}
