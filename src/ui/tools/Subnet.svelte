<script lang="ts">
  import { app } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { subnet } from "../../core/subnet";
  const kept = session(app.projectId, "subnet", () => ({
    input: "192.168.1.0/24",
  }));
  const r = $derived.by(() => { try { return { ok: subnet(kept.input) }; } catch (e) { return { err: e instanceof Error ? e.message : String(e) }; } });
</script>

<p class="muted">Works offline. Accepts <span class="mono">10.0.0.7/24</span>, <span class="mono">10.0.0.7 255.255.255.0</span> or IPv6 like <span class="mono">2001:db8::/48</span>.</p>
<input class="field" style="max-width:420px" bind:value={kept.input} aria-label="Address and prefix" />
{#if r.ok}
  <div class="card">
    <dl class="kv">
      <dt>Network</dt><dd class="mono">{r.ok.network}/{r.ok.prefix}</dd>
      <dt>Netmask</dt><dd class="mono">{r.ok.netmask}</dd>
      <dt>Wildcard</dt><dd class="mono">{r.ok.wildcard}</dd>
      {#if r.ok.broadcast}<dt>Broadcast</dt><dd class="mono">{r.ok.broadcast}</dd>{/if}
      <dt>Usable hosts</dt><dd class="mono">{r.ok.first_host} – {r.ok.last_host}</dd>
      <dt>Host count</dt><dd>{BigInt(r.ok.hosts).toLocaleString()}</dd>
      <dt>Type</dt><dd>{r.ok.kind}</dd>
    </dl>
  </div>
{:else}<div class="muted">{r.err}</div>{/if}
