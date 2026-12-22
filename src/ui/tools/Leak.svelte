<script lang="ts">
  import { app, type Check } from "../state.svelte";
  import Checks from "../components/Checks.svelte";
  import Where from "./Where.svelte";
  interface Seen { ip: string; owner: string; country: string }
  interface Leak { vpn: string | null; ipv4: Seen | null; ipv6: Seen | null; resolvers: Seen[]; checks: Check[] }
  let busy = $state(false);
  let r = $state<Leak | null>(null);
  async function go() {
    busy = true;
    r = await app.run<Leak>("leak_test", {}, [], (x) => x.checks[0]?.title ?? "Done");
    busy = false;
  }
  const who = (s: Seen) => `${s.owner || "unknown network"}${s.country ? ` (${s.country})` : ""}`;
</script>

<p class="muted">Checks whether your traffic, IPv6 or DNS lookups leave by another way than your VPN. Turn the VPN on first. Nothing is sent but a few lookups and the address the internet sees.</p>
<div class="toolbar-row">
  <button class="btn primary" onclick={go} disabled={busy}>{#if busy}<span class="spinner"></span>{/if} Run leak test</button>
  <Where tool="leak_test" />
</div>
{#if r}
  <div class="card">
    <dl class="kv">
      <dt>VPN</dt><dd>{r.vpn ? `On (${r.vpn})` : "Not found on this device"}</dd>
      <dt>IPv4 leaves as</dt><dd>{#if r.ipv4}<span class="mono">{r.ipv4.ip}</span> · {who(r.ipv4)}{:else}No IPv4 to the internet{/if}</dd>
      <dt>IPv6 leaves as</dt><dd>{#if r.ipv6}<span class="mono">{r.ipv6.ip}</span> · {who(r.ipv6)}{:else}No IPv6 to the internet{/if}</dd>
      <dt>DNS answered by</dt><dd>{#each r.resolvers as s (s.ip)}<div><span class="mono">{s.ip}</span> · {who(s)}</div>{:else}Couldn't tell{/each}</dd>
    </dl>
  </div>
  <Checks checks={r.checks} target={r.ipv4?.ip ?? "this device"} tool="leak_test" evidence={JSON.stringify(r, null, 1)} />
{/if}
