<script lang="ts">
  import { pwnedCount } from "../../core/breach";
  let pw = $state("");
  let show = $state(false);
  let busy = $state(false);
  let count = $state<number | null>(null);
  let err = $state("");
  async function go() {
    busy = true;
    err = "";
    count = null;
    try {
      count = await pwnedCount(pw);
    } catch (e) {
      err = e instanceof Error ? e.message : String(e);
    }
    busy = false;
  }
</script>

<p class="muted">Checks whether a password appears in known breaches, using Have I Been Pwned's k‑anonymity range search: only the first 5 characters of its SHA‑1 hash leave this device, never the password.</p>
<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); go(); }}>
  <input class="field grow" type={show ? "text" : "password"} placeholder="Password to check" bind:value={pw} aria-label="Password" autocomplete="off" oninput={() => (count = null)} />
  <label class="inline muted"><input type="checkbox" bind:checked={show} /> Show</label>
  <button class="btn primary" disabled={busy || !pw}>{#if busy}<span class="spinner"></span>{/if} Check</button>
</form>
{#if err}<div class="card note warn">{err}</div>{/if}
{#if count !== null}
  {#if count > 0}
    <div class="card note warn"><div><strong>Found in {count.toLocaleString()} breached password lists.</strong> Don't use it anywhere. Attackers try these first.</div></div>
  {:else}
    <div class="card note info"><div><strong>Not found in any known breach.</strong> That doesn't make it strong: use a long, unique password for every account.</div></div>
  {/if}
{/if}
