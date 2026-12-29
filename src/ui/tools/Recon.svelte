<script lang="ts">
  import { app } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { remember } from "../history.svelte";
  import Past from "../components/Past.svelte";
  import Where from "./Where.svelte";
  import { runTool } from "../../core/api";
  interface Ct { domain: string; names: string[] }
  interface Answer { name: string; type: string; records: { data: string }[] }
  interface Rdap { name: string; handle: string; range: string; country: string; entities: [string, string][] }
  interface Row { name: string; ips: string[] }
  interface Net { ip: string; owner: string; range: string; country: string }
  const kept = session(app.projectId, "recon", () => ({
    domain: "",
    busy: false,
    step: "",
    rows: [] as Row[],
    nets: [] as Net[],
  }));
  interface Found { rows: Row[]; nets: Net[] }
  const hist = remember("recon", kept, { inputs: ["domain"], empty: { rows: [], nets: [] }, show: ({ rows, nets }: Found) => ({ rows, nets }), go: () => go() });
  const handed = app.take("recon");
  if (handed) {
    // A target from another screen: the results of the one before it would be misleading.
    kept.domain = handed;
    if (!kept.busy) kept.rows = kept.nets = [];
  }
  async function go() {
    kept.busy = true;
    kept.rows = [];
    kept.nets = [];
    const d = kept.domain.trim().toLowerCase().replace(/^https?:\/\//, "").split("/")[0];
    kept.step = "Reading certificate logs…";
    await app.record<Found>(hist.log(d), () => look(d), (x) => `${x.rows.length} name${x.rows.length === 1 ? "" : "s"}, ${x.nets.length} network${x.nets.length === 1 ? "" : "s"}`);
    kept.step = "";
    kept.busy = false;
  }
  async function look(d: string): Promise<Found> {
    const ct = await runTool<Ct>("intel_ct", { q: d });
    const names = [...new Set([d, ...ct.names.map((n) => n.replace(/^\*\./, ""))])].slice(0, 120);
    kept.rows = names.map((name) => ({ name, ips: [] }));
    kept.step = `Resolving ${names.length} names…`;
    const ips = new Set<string>();
    for (let i = 0; i < names.length; i += 8) {
      await Promise.all(
        names.slice(i, i + 8).map(async (name) => {
          const a = await runTool<Answer[]>("dns", { name, types: ["A", "AAAA"] }).catch(() => null);
          const found = (a ?? []).flatMap((x) => x.records.map((r) => r.data)).filter((x) => /^[\d.:a-f]+$/i.test(x));
          kept.rows = kept.rows.map((r) => (r.name === name ? { ...r, ips: found } : r));
          found.forEach((ip) => ips.add(ip));
        }),
      );
    }
    kept.step = "Looking up who owns the addresses…";
    const seen = new Set<string>();
    for (const ip of [...ips].slice(0, 40)) {
      const r = await runTool<Rdap>("rdap", { q: ip }).catch(() => null);
      if (!r || seen.has(r.range)) continue;
      seen.add(r.range);
      const owner = r.entities.find(([role]) => /registrant/i.test(role))?.[1] || r.name || r.handle;
      kept.nets = [...kept.nets, { ip, owner, range: r.range, country: r.country }];
    }
    return { rows: kept.rows, nets: kept.nets };
  }
  function addScope() {
    const s = app.project.scope ?? { include: [], exclude: [] };
    const add = kept.rows.map((r) => r.name).filter((n) => !s.include.includes(n));
    app.project.scope = { ...s, include: [...s.include, ...add] };
    app.touch();
    app.toast(`Added ${add.length} names to the scope`, "success");
  }
</script>

<p class="muted">Finds a domain's subdomains from public certificate logs, the addresses they point to, and the networks that own them. Passive: it never touches the domain's own servers.</p>
<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); go(); }}>
  <input class="field grow" placeholder="Domain, e.g. example.com" bind:value={kept.domain} aria-label="Domain" />
  <button class="btn primary" disabled={kept.busy || !kept.domain.trim()}>{#if kept.busy}<span class="spinner"></span>{/if} Look up</button>
  <Where tool="intel_ct" />
</form>
<Past tool="recon" />
{#if kept.step}<p class="muted small">{kept.step}</p>{/if}
{#if kept.rows.length}
  <div class="sec-head"><h2>{kept.rows.length} names</h2>{#if !kept.busy}<button class="btn sm" onclick={addScope}>Add to scope</button>{/if}</div>
  <div class="card flush">
    {#each kept.rows as r (r.name)}<div class="list-row"><span class="grow mono">{r.name}</span><span class="mono small muted">{r.ips.join(", ") || (kept.busy ? "…" : "no address")}</span></div>{/each}
  </div>
{/if}
{#if kept.nets.length}
  <h2>Networks</h2>
  <div class="card flush">
    {#each kept.nets as n (n.range)}<div class="list-row"><span class="grow"><strong>{n.owner || "Unknown"}</strong> <span class="muted small">{n.country}</span></span><span class="mono small muted">{n.range}</span></div>{/each}
  </div>
{/if}

<style>.flush { padding: 0; }</style>
