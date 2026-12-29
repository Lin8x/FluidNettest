<script lang="ts">
  import { app } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { pwnedCount } from "../../core/breach";
  const kept = session(app.projectId, "breach", () => ({
    pw: "",
    show: false,
    busy: false,
    count: null as number | null,
    err: "",
  }), { secret: ["pw"] });
  async function go() {
    kept.busy = true;
    kept.err = "";
    kept.count = null;
    // Only that a password was checked, and the answer: never the password, or anything made from it.
    kept.count = await app.record(
      { tool: "breach", target: "a password" },
      () => pwnedCount(kept.pw).catch((e) => { throw new Error((kept.err = e instanceof Error ? e.message : String(e))); }),
      (n) => (n ? `Found in ${n.toLocaleString()} breached lists` : "Not found in any known breach"),
      { save: () => null },
    );
    kept.busy = false;
  }
</script>

<p class="muted">Checks whether a password appears in known breaches, using Have I Been Pwned's k‑anonymity range search: only the first 5 characters of its SHA‑1 hash leave this device, never the password.</p>
<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); go(); }}>
  <input class="field grow" type={kept.show ? "text" : "password"} placeholder="Password to check" bind:value={kept.pw} aria-label="Password" autocomplete="off" oninput={() => (kept.count = null)} />
  <label class="inline muted"><input type="checkbox" bind:checked={kept.show} /> Show</label>
  <button class="btn primary" disabled={kept.busy || !kept.pw}>{#if kept.busy}<span class="spinner"></span>{/if} Check</button>
</form>
{#if kept.err}<div class="card note warn">{kept.err}</div>{/if}
{#if kept.count !== null}
  {#if kept.count > 0}
    <div class="card note warn"><div><strong>Found in {kept.count.toLocaleString()} breached password lists.</strong> Don't use it anywhere. Attackers try these first.</div></div>
  {:else}
    <div class="card note info"><div><strong>Not found in any known breach.</strong> That doesn't make it strong: use a long, unique password for every account.</div></div>
  {/if}
{/if}
