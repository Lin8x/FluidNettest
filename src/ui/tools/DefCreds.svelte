<script lang="ts">
  import { app } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { remember } from "../history.svelte";
  import Past from "../components/Past.svelte";
  import Where from "./Where.svelte";
  import Icon from "../components/Icon.svelte";
  /** `password` is left out of saved runs. */
  interface Hit { target: string; service: string; user: string; password?: string }
  interface Report { hits: Hit[]; safe: string[]; skipped: string[] }
  const devices = $derived((app.project.devices ?? []).filter((d) => d.ports?.some((p) => [22, 80, 443, 8080, 8443].includes(p))));
  const kept = session(app.projectId, "defcreds", () => ({
    targets: "",
    busy: false,
    r: null as Report | null,
    reveal: false,
  }));
  const hist = remember("defcreds", kept, { inputs: ["targets"], empty: { r: null, reveal: false }, show: (r: Report) => ({ r }), go: go });
  const handed = app.take("defcreds");
  if (handed) {
    // A target from another screen: the results of the one before it would be misleading.
    kept.targets = handed;
    if (!kept.busy) kept.r = null;
  }
  function useDevices() {
    kept.targets = devices.map((d) => d.ip).join(", ");
  }
  async function go() {
    const list = kept.targets.split(/[\s,]+/).filter(Boolean);
    kept.busy = true;
    const log = hist.log(list.slice(0, 3).join(", ") + (list.length > 3 ? "…" : ""));
    kept.r = await app.run<Report>("default_creds", { targets: list }, list, (x) => (x.hits.length ? `${x.hits.length} factory login${x.hits.length === 1 ? " works" : "s work"}` : "No factory logins work"), {
      log,
      save: (x) => ({ ...x, hits: x.hits.map(({ password: _, ...h }) => h) }),
    });
    kept.busy = false;
  }
  async function addFindings() {
    if (!kept.r) return;
    for (const h of kept.r.hits)
      await app.addFinding(
        { id: "defcreds.works", title: `${h.service} accepts a factory login`, severity: "high", detail: `${h.target} lets anyone sign in as "${h.user}" with the factory password.`, fix: "Change the password, and turn the sign-in off if it isn't needed." },
        h.target,
        "default_creds",
        `${h.service} ${h.target} user ${h.user}`,
      );
    app.toast(`Added ${kept.r.hits.length} finding${kept.r.hits.length > 1 ? "s" : ""}`, "success");
  }
</script>

<p class="muted">Tries a short list of factory logins (admin/admin, root/root, ubnt/ubnt…) over web sign-in and SSH, slowly, so nothing gets locked out. It only signs in, and runs nothing. Only check devices you own or may test.</p>
<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); go(); }}>
  <input class="field grow" placeholder="Devices: 192.168.1.1, cam.lan:8080" bind:value={kept.targets} aria-label="Devices" />
  {#if devices.length}<button type="button" class="btn" onclick={useDevices}>Use {devices.length} devices with a sign-in</button>{/if}
  <button class="btn primary" disabled={kept.busy || !kept.targets.trim()}>{#if kept.busy}<span class="spinner"></span>{/if} Check</button>
  <Where tool="default_creds" />
</form>
<Past tool="defcreds" />
{#if kept.r}
  {#if kept.r.hits.length}
    <div class="sec-head"><h2>{kept.r.hits.length} still on a factory login</h2><span class="inline"><button class="btn sm" onclick={() => (kept.reveal = !kept.reveal)}><Icon name="eye" size={15} /> {kept.reveal ? "Hide" : "Show"} passwords</button><button class="btn sm" onclick={addFindings}><Icon name="plus" size={15} /> Add to findings</button></span></div>
    <div class="card flush">
      {#each kept.r.hits as h (h.target + h.service)}<div class="list-row"><span class="badge sev-high">high</span><span class="grow"><strong class="mono">{h.target}</strong> <span class="muted small">{h.service}</span></span><span class="mono small">{h.user} / {h.password === undefined ? "not saved" : kept.reveal ? h.password || "(empty)" : "••••"}</span></div>{/each}
    </div>
  {:else}
    <div class="card note info"><div><strong>No factory logins worked.</strong></div></div>
  {/if}
  {#if kept.r.safe.length}<p class="muted small">Refused every factory login: {kept.r.safe.join(", ")}</p>{/if}
  {#if kept.r.skipped.length}<p class="muted small">No web sign-in or SSH to try: {kept.r.skipped.join(", ")}</p>{/if}
{/if}

<style>.flush { padding: 0; }</style>
