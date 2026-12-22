<script lang="ts">
  import { app } from "../state.svelte";
  import Where from "./Where.svelte";
  import { runTool } from "../../core/api";
  interface Ct { domain: string; names: string[] }
  interface Answer { name: string; type: string; records: { data: string }[] }
  interface Rdap { name: string; handle: string; range: string; country: string; entities: [string, string][] }
  interface Row { name: string; ips: string[] }
  interface Net { ip: string; owner: string; range: string; country: string }
  let domain = $state(app.take("recon"));
  let busy = $state(false);
  let step = $state("");
  let rows = $state<Row[]>([]);
  let nets = $state<Net[]>([]);
  async function go() {
    busy = true;
    rows = [];
    nets = [];
    const d = domain.trim().toLowerCase().replace(/^https?:\/\//, "").split("/")[0];
    step = "Reading certificate logs…";
    const ct = await app.run<Ct>("intel_ct", { q: d }, [], (x) => `${x.names.length} names`);
    if (!ct) return void (busy = false);
    const names = [...new Set([d, ...ct.names.map((n) => n.replace(/^\*\./, ""))])].slice(0, 120);
    rows = names.map((name) => ({ name, ips: [] }));
    step = `Resolving ${names.length} names…`;
    const ips = new Set<string>();
    for (let i = 0; i < names.length; i += 8) {
      await Promise.all(
        names.slice(i, i + 8).map(async (name) => {
          const a = await runTool<Answer[]>("dns", { name, types: ["A", "AAAA"] }).catch(() => null);
          const found = (a ?? []).flatMap((x) => x.records.map((r) => r.data)).filter((x) => /^[\d.:a-f]+$/i.test(x));
          rows = rows.map((r) => (r.name === name ? { ...r, ips: found } : r));
          found.forEach((ip) => ips.add(ip));
        }),
      );
    }
    step = "Looking up who owns the addresses…";
    const seen = new Set<string>();
    for (const ip of [...ips].slice(0, 40)) {
      const r = await runTool<Rdap>("rdap", { q: ip }).catch(() => null);
      if (!r || seen.has(r.range)) continue;
      seen.add(r.range);
      const owner = r.entities.find(([role]) => /registrant/i.test(role))?.[1] || r.name || r.handle;
      nets = [...nets, { ip, owner, range: r.range, country: r.country }];
    }
    step = "";
    busy = false;
  }
  function addScope() {
    const s = app.project.scope ?? { include: [], exclude: [] };
    const add = rows.map((r) => r.name).filter((n) => !s.include.includes(n));
    app.project.scope = { ...s, include: [...s.include, ...add] };
    app.touch();
    app.toast(`Added ${add.length} names to the scope`, "success");
  }
</script>

<p class="muted">Finds a domain's subdomains from public certificate logs, the addresses they point to, and the networks that own them. Passive: it never touches the domain's own servers.</p>
<form class="toolbar-row" onsubmit={(e) => { e.preventDefault(); go(); }}>
  <input class="field grow" placeholder="Domain, e.g. example.com" bind:value={domain} aria-label="Domain" />
  <button class="btn primary" disabled={busy || !domain.trim()}>{#if busy}<span class="spinner"></span>{/if} Look up</button>
  <Where tool="intel_ct" />
</form>
{#if step}<p class="muted small">{step}</p>{/if}
{#if rows.length}
  <div class="sec-head"><h2>{rows.length} names</h2>{#if !busy}<button class="btn sm" onclick={addScope}>Add to scope</button>{/if}</div>
  <div class="card flush">
    {#each rows as r (r.name)}<div class="list-row"><span class="grow mono">{r.name}</span><span class="mono small muted">{r.ips.join(", ") || (busy ? "…" : "no address")}</span></div>{/each}
  </div>
{/if}
{#if nets.length}
  <h2>Networks</h2>
  <div class="card flush">
    {#each nets as n (n.range)}<div class="list-row"><span class="grow"><strong>{n.owner || "Unknown"}</strong> <span class="muted small">{n.country}</span></span><span class="mono small muted">{n.range}</span></div>{/each}
  </div>
{/if}

<style>.flush { padding: 0; }</style>
