<script lang="ts">
  import { app } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { remember } from "../history.svelte";
  import Past from "../components/Past.svelte";
  import { radio } from "../mobile";
  import { runTool } from "../../core/api";
  interface Rec { tnf: number; type: string; kind: string; text: string; lang?: string }
  interface Tag { id: string; techs: string[]; type?: string; size?: number; writable?: boolean; records?: Rec[]; error?: string }
  const kept = session(app.projectId, "nfc", () => ({
    waiting: false,
    tags: [] as Tag[],
  }));
  const hist = remember("nfc", kept, { inputs: [], empty: { tags: [] }, show: (t: Tag) => ({ tags: [t] }), go: () => go(), busy: () => kept.waiting });
  async function go() {
    kept.waiting = true;
    const t = await app.record(hist.log(), () => radio<Tag>("nfc_read"), (x) => [x.id, x.records?.[0]?.text.slice(0, 80)].filter(Boolean).join(" · "));
    if (t) kept.tags = [t, ...kept.tags];
    kept.waiting = false;
  }
  function cancel() {
    void runTool("nfc_stop", {}).catch(() => undefined);
    kept.waiting = false;
  }
</script>

<p class="muted">Reads what an NFC tag or card holds: its ID, chip type and any links, text or data on it. Read only: nothing is written to the tag.</p>
<div class="toolbar-row">
  {#if kept.waiting}<button class="btn" onclick={cancel}>Cancel</button>{:else}<button class="btn primary" onclick={go}>Read a tag</button>{/if}
</div>
{#if kept.waiting}<div class="card note info"><span class="spinner"></span><div>Hold a tag to the back of the phone…</div></div>{/if}
<Past tool="nfc" />
{#each kept.tags as t, i (i)}
  <div class="card">
    <dl class="kv">
      <dt>ID</dt><dd class="mono">{t.id}</dd>
      <dt>Chip</dt><dd>{t.techs.join(", ")}</dd>
      {#if t.type}<dt>NDEF</dt><dd>{t.type} · {t.size} bytes · {t.writable ? "writable" : "read only"}</dd>{/if}
      {#each t.records ?? [] as r, j (j)}<dt>{r.kind}</dt><dd class:mono={r.kind === "Data"} style="word-break:break-all">{r.text}</dd>{/each}
      {#if t.error}<dt>Error</dt><dd>{t.error}</dd>{/if}
    </dl>
  </div>
{/each}
