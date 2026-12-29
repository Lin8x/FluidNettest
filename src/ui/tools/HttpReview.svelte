<script lang="ts">
  import { app, type Check } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { remember, safeUrl } from "../history.svelte";
  import Past from "../components/Past.svelte";
  import Checks from "../components/Checks.svelte";
  import Where from "./Where.svelte";
  interface Review { url: string; final_url: string; status: number; hops: { url: string; status: number }[]; headers: [string, string][]; tech: string[]; score: number; grade: string; checks: Check[] }
  const kept = session(app.projectId, "web", () => ({
    url: "",
    busy: false,
    r: null as Review | null,
  }));
  const hist = remember("web", kept, { inputs: ["url"], empty: { r: null }, show: (r: Review) => ({ r }), go: go });
  const handed = app.take("web");
  if (handed) {
    // A target from another screen: the results of the one before it would be misleading.
    kept.url = handed;
    if (!kept.busy) kept.r = null;
  }
  async function go() {
    kept.busy = true;
    kept.r = await app.run<Review>("http_review", { url: kept.url.trim() }, [kept.url.trim()], (x) => `Grade ${x.grade} (${x.score})`, { log: hist.log(safeUrl(kept.url), safeUrl(kept.url) === kept.url.trim() ? {} : { url: safeUrl(kept.url), unsaved: "The sign-in details in the address aren't saved. Fill them in to run it again." }) });
    kept.busy = false;
  }
</script>

<p class="muted">Grades a website's security headers, cookies and HTTPS redirect, and recognizes the software it runs.</p>
<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); go(); }}>
  <input class="field grow" placeholder="https://example.com" bind:value={kept.url} aria-label="URL" />
  <button class="btn primary" disabled={kept.busy || !kept.url.trim()}>{#if kept.busy}<span class="spinner"></span>{/if} Review site</button>
  <Where tool="http_review" />
</form>
<Past tool="web" />
{#if kept.r}
  <div class="card toolbar-row">
    <span class="grade {kept.r.grade}">{kept.r.grade}</span>
    <div><div><strong>{kept.r.score}/100</strong> · HTTP {kept.r.status}</div><div class="muted mono">{kept.r.final_url}</div></div>
    {#if kept.r.tech.length}<span class="grow"></span><div class="muted">Runs: {kept.r.tech.join(", ")}</div>{/if}
  </div>
  {#if kept.r.hops.length > 1}<div class="muted">Redirects: {kept.r.hops.map((h) => `${h.status} ${h.url}`).join(" → ")}</div>{/if}
  <Checks checks={kept.r.checks} target={kept.r.final_url} tool="http_review" evidence={kept.r.headers.map(([k, v]) => `${k}: ${v}`).join("\n")} />
  <details><summary>Response headers</summary><pre class="out">{kept.r.headers.map(([k, v]) => `${k}: ${v}`).join("\n")}</pre></details>
{/if}
