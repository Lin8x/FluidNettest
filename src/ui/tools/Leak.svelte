<script lang="ts">
  import { app, type Check } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { remember } from "../history.svelte";
  import Past from "../components/Past.svelte";
  import Checks from "../components/Checks.svelte";
  import Where from "./Where.svelte";
  interface Seen { ip: string; owner: string; country: string }
  interface Leak { vpn: string | null; ipv4: Seen | null; ipv6: Seen | null; resolvers: Seen[]; checks: Check[] }
  const kept = session(app.projectId, "leak", () => ({
    busy: false,
    r: null as Leak | null,
  }));
  const hist = remember("leak", kept, { inputs: [], empty: { r: null }, show: (r: Leak) => ({ r }), go: go });
  async function go() {
    kept.busy = true;
    kept.r = await app.run<Leak>("leak_test", {}, [], (x) => x.checks[0]?.title ?? "Done", { log: hist.log() });
    kept.busy = false;
  }
  const who = (s: Seen) => `${s.owner || "unknown network"}${s.country ? ` (${s.country})` : ""}`;
</script>

<p class="muted">Checks whether your traffic, IPv6 or DNS lookups leave by another way than your VPN. Turn the VPN on first. Nothing is sent but a few lookups and the address the internet sees.</p>
<div class="toolbar-row">
  <button class="btn primary" onclick={go} disabled={kept.busy}>{#if kept.busy}<span class="spinner"></span>{/if} Run leak test</button>
  <Where tool="leak_test" />
</div>
<Past tool="leak" />
{#if kept.r}
  <div class="card">
    <dl class="kv">
      <dt>VPN</dt><dd>{kept.r.vpn ? `On (${kept.r.vpn})` : "Not found on this device"}</dd>
      <dt>IPv4 leaves as</dt><dd>{#if kept.r.ipv4}<span class="mono">{kept.r.ipv4.ip}</span> · {who(kept.r.ipv4)}{:else}No IPv4 to the internet{/if}</dd>
      <dt>IPv6 leaves as</dt><dd>{#if kept.r.ipv6}<span class="mono">{kept.r.ipv6.ip}</span> · {who(kept.r.ipv6)}{:else}No IPv6 to the internet{/if}</dd>
      <dt>DNS answered by</dt><dd>{#each kept.r.resolvers as s (s.ip)}<div><span class="mono">{s.ip}</span> · {who(s)}</div>{:else}Couldn't tell{/each}</dd>
    </dl>
  </div>
  <Checks checks={kept.r.checks} target={kept.r.ipv4?.ip ?? "this device"} tool="leak_test" evidence={JSON.stringify(kept.r, null, 1)} />
{/if}
