<script lang="ts">
  import { app, type Check } from "../state.svelte";
  import Checks from "../components/Checks.svelte";
  import Where from "./Where.svelte";
  interface Review { url: string; final_url: string; status: number; hops: { url: string; status: number }[]; headers: [string, string][]; tech: string[]; score: number; grade: string; checks: Check[] }
  let url = $state(app.take("web"));
  let busy = $state(false);
  let r = $state<Review | null>(null);
  async function go() {
    busy = true;
    r = await app.run<Review>("http_review", { url: url.trim() }, [url.trim()], (x) => `Grade ${x.grade} (${x.score})`);
    busy = false;
  }
</script>

<p class="muted">Grades a website's security headers, cookies and HTTPS redirect, and recognizes the software it runs.</p>
<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); go(); }}>
  <input class="field grow" placeholder="https://example.com" bind:value={url} aria-label="URL" />
  <button class="btn primary" disabled={busy || !url.trim()}>{#if busy}<span class="spinner"></span>{/if} Review site</button>
  <Where tool="http_review" />
</form>
{#if r}
  <div class="card toolbar-row">
    <span class="grade {r.grade}">{r.grade}</span>
    <div><div><strong>{r.score}/100</strong> · HTTP {r.status}</div><div class="muted mono">{r.final_url}</div></div>
    {#if r.tech.length}<span class="grow"></span><div class="muted">Runs: {r.tech.join(", ")}</div>{/if}
  </div>
  {#if r.hops.length > 1}<div class="muted">Redirects: {r.hops.map((h) => `${h.status} ${h.url}`).join(" → ")}</div>{/if}
  <Checks checks={r.checks} target={r.final_url} tool="http_review" evidence={r.headers.map(([k, v]) => `${k}: ${v}`).join("\n")} />
  <details><summary>Response headers</summary><pre class="out">{r.headers.map(([k, v]) => `${k}: ${v}`).join("\n")}</pre></details>
{/if}
