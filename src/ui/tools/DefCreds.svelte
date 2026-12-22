<script lang="ts">
  import { app } from "../state.svelte";
  import Where from "./Where.svelte";
  import Icon from "../components/Icon.svelte";
  interface Hit { target: string; service: string; user: string; password: string }
  interface Report { hits: Hit[]; safe: string[]; skipped: string[] }
  const devices = $derived((app.project.devices ?? []).filter((d) => d.ports?.some((p) => [22, 80, 443, 8080, 8443].includes(p))));
  let targets = $state(app.take("defcreds"));
  let busy = $state(false);
  let r = $state<Report | null>(null);
  let reveal = $state(false);
  function useDevices() {
    targets = devices.map((d) => d.ip).join(", ");
  }
  async function go() {
    const list = targets.split(/[\s,]+/).filter(Boolean);
    busy = true;
    r = await app.run<Report>("default_creds", { targets: list }, list, (x) => (x.hits.length ? `${x.hits.length} factory logins work` : "No factory logins work"));
    busy = false;
  }
  async function addFindings() {
    if (!r) return;
    for (const h of r.hits)
      await app.addFinding(
        { id: "defcreds.works", title: `${h.service} accepts a factory login`, severity: "high", detail: `${h.target} lets anyone sign in as "${h.user}" with the factory password.`, fix: "Change the password, and turn the sign-in off if it isn't needed." },
        h.target,
        "default_creds",
        `${h.service} ${h.target} user ${h.user}`,
      );
    app.toast(`Added ${r.hits.length} finding${r.hits.length > 1 ? "s" : ""}`, "success");
  }
</script>

<p class="muted">Tries a short list of factory logins (admin/admin, root/root, ubnt/ubnt…) over web sign-in and SSH, slowly, so nothing gets locked out. It only signs in, and runs nothing. Only check devices you own or may test.</p>
<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); go(); }}>
  <input class="field grow" placeholder="Devices: 192.168.1.1, cam.lan:8080" bind:value={targets} aria-label="Devices" />
  {#if devices.length}<button type="button" class="btn" onclick={useDevices}>Use {devices.length} devices with a sign-in</button>{/if}
  <button class="btn primary" disabled={busy || !targets.trim()}>{#if busy}<span class="spinner"></span>{/if} Check</button>
  <Where tool="default_creds" />
</form>
{#if r}
  {#if r.hits.length}
    <div class="sec-head"><h2>{r.hits.length} still on a factory login</h2><span class="inline"><button class="btn sm" onclick={() => (reveal = !reveal)}><Icon name="eye" size={15} /> {reveal ? "Hide" : "Show"} passwords</button><button class="btn sm" onclick={addFindings}><Icon name="plus" size={15} /> Add to findings</button></span></div>
    <div class="card flush">
      {#each r.hits as h (h.target + h.service)}<div class="list-row"><span class="badge sev-high">high</span><span class="grow"><strong class="mono">{h.target}</strong> <span class="muted small">{h.service}</span></span><span class="mono small">{h.user} / {reveal ? h.password || "(empty)" : "••••"}</span></div>{/each}
    </div>
  {:else}
    <div class="card note info"><div><strong>No factory logins worked.</strong></div></div>
  {/if}
  {#if r.safe.length}<p class="muted small">Refused every factory login: {r.safe.join(", ")}</p>{/if}
  {#if r.skipped.length}<p class="muted small">No web sign-in or SSH to try: {r.skipped.join(", ")}</p>{/if}
{/if}

<style>.flush { padding: 0; }</style>
