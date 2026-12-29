<script lang="ts">
  import { app } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { radio } from "../mobile";
  import { runTool } from "../../core/api";
  interface Rec { tnf: number; type: string; kind: string; text: string; lang?: string }
  interface Tag { id: string; techs: string[]; type?: string; size?: number; writable?: boolean; records?: Rec[]; error?: string }
  const kept = session("", "nfc", () => ({
    waiting: false,
    tags: [] as Tag[],
  }));
  async function go() {
    kept.waiting = true;
    try {
      const t = await radio<Tag>("nfc_read");
      kept.tags = [t, ...kept.tags];
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      if (m !== "Cancelled") app.toast(m, "error");
    }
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
