<script lang="ts">
  // Everything: the full picture first, then every item as one list.
  import { careFor, carerOf, listed, searchText, title, type Item } from "../../../core/atlas";
  import { AREAS, areaOf, isFile, isInfra, KINDS, layerOf } from "../../../core/kinds";
  import * as I from "../../../core/intel";
  import { runningJobs, nextRun, nextText } from "../../../core/jobs";
  import { SEVERITIES } from "../../../core/project";
  import { atlas, toolLabel } from "../../atlas.svelte";
  import { FINDS, inFind } from "../../finds";
  import { screen } from "../../layout.svelte";
  import { app } from "../../state.svelte";
  import Icon from "../Icon.svelte";
  import Avatar from "./Avatar.svelte";
  import Row from "./Row.svelte";

  const s = $derived(atlas.s);
  const all = $derived(listed(atlas.data));
  const q = $derived(s.q.trim().toLowerCase());
  const home = $derived(s.filter === "home" && !q && !s.by);
  const area = $derived(AREAS.find((a) => a.id === s.filter));
  const find = $derived(s.filter.startsWith("f:") ? FINDS[Number(s.filter.slice(2))] : undefined);
  const FILTERS: [string, string][] = [["all", "All"], ...AREAS.map((a): [string, string] => [a.id, a.label]), ["bad", "With problems"], ["mine", "Added by you"], ["lead", "Leads"]];
  const inFilter = (n: Item, f: string) => (f.startsWith("f:") ? inFind(FINDS[Number(f.slice(2))], n) : f === "all" || f === "home" ? true : f === "bad" ? n.problems.length > 0 : f === "mine" ? !!n.mine : f === "lead" ? !!n.lead : areaOf(n.kind) === f);
  const rows = $derived(all.filter((n) => inFilter(n, s.filter) && (!q || searchText(n).includes(q)) && (!s.by || n.from.some((f) => f.tool === s.by))));
  const used = $derived([...new Set(all.flatMap((n) => n.from.map((f) => f.tool)))]);
  const chips = $derived((find ? [[s.filter, find.label] as [string, string], ...FILTERS] : FILTERS).map(([id, l]) => ({ id, l, c: all.filter((n) => inFilter(n, id)).length })).filter((c) => c.id !== "lead" || c.c));

  const groupOf = (n: Item) => {
    const l = layerOf(n.kind);
    if (s.group === "room" && l === "net") return n.room || "No room yet";
    if (l === "web") return "Websites and technology";
    if (n.kind === "account") return "Social and online accounts";
    if (n.kind === "email") return "Email addresses";
    if (l === "company") return "Company";
    if (isFile(n.kind)) return "Files";
    if (l === "people") return "People";
    return isInfra(n.kind) ? "Network equipment" : (KINDS[n.kind].group ?? "Other");
  };
  /** Groups in order; people sit under who they report to. */
  const groups = $derived.by(() => {
    const m = new Map<string, { n: Item; depth: number }[]>();
    for (const n of rows) {
      const g = groupOf(n);
      if (!m.has(g)) m.set(g, []);
      m.get(g)!.push({ n, depth: 0 });
    }
    const po = m.get("People")?.map((x) => x.n);
    if (po) {
      const out: { n: Item; depth: number }[] = [], ids = new Set(po.map((n) => n.id)), seen = new Set<string>();
      const add = (n: Item, depth: number) => {
        if (seen.has(n.id)) return;
        seen.add(n.id);
        out.push({ n, depth });
        for (const x of po) if (x.via === n.id) add(x, depth + 1);
      };
      for (const n of po) if (!n.via || !ids.has(n.via)) add(n, 0);
      for (const n of po) add(n, 0);
      m.set("People", out);
    }
    return [...m];
  });

  const open = $derived([...app.project.findings].filter((f) => f.status === "open" && f.severity !== "info" && f.severity !== "pass").sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity)));
  const areas = $derived(AREAS.map((a) => {
    const ns = all.filter((n) => areaOf(n.kind) === a.id), bad = ns.reduce((k, n) => k + n.problems.length, 0);
    return { a, ns, bad, sev: SEVERITIES.find((v) => ns.some((n) => n.problems[0]?.sev === v)), check: atlas.claims.filter((c) => c.area === a.id).length, first: (a.id === "people" ? ns : [...ns].sort((x, y) => Number(!!y.problems.length) - Number(!!x.problems.length))).slice(0, 5) };
  }));

  const tiles = $derived.by(() => {
    const p = app.project, on = runningJobs(p), next = on.map((j) => ({ j, t: nextRun(p, j.id) ?? Infinity })).sort((a, b) => a.t - b.t)[0]?.j;
    const signs = (p.traffic ?? []).filter((t) => t.state === "open").length;
    const things = careFor(atlas.data), none = things.filter((n) => !carerOf(atlas.data, n.id)).length;
    const leaks = atlas.possible.filter((x) => x.leak).length + open.filter((f) => /^(intel\.(breach|doc-meta|doc-place|generator|stale-contact|look)|domain\.|dns\.|mail\.|web\.|http\.|tls\.)/.test(f.source) && atlas.about(f).some((i) => i.area !== "net")).length;
    const n = (c: number, one: string, many: string) => `${c} ${c === 1 ? one : many}`;
    return [
      ["schedules", "clock", "Schedules", next ? `${on.length} on. ${nextText(p, next.id)}: ${next.label}` : "Keep everything up to date by itself"],
      ["traffic", "packet", "Unusual traffic", signs ? `${n(signs, "thing", "things")} to look at` : "Nothing unusual"],
      ["who", "person", "Who has what", none ? `${n(none, "thing has", "things have")} nobody looking after ${none === 1 ? "it" : "them"}` : things.length ? "Everything has somebody" : "Who looks after each device and account"],
      ["leaks", "eye", "What's leaking", leaks ? `${n(leaks, "thing", "things")} outsiders can learn or misuse` : "Nothing open"],
      ["leave", "check", "Someone leaving", "A checklist of what to take back"],
    ] as const;
  });
  function openTile(k: (typeof tiles)[number][0]) {
    if (k === "who") atlas.open({ k, by: "person" });
    else if (k === "leave") atlas.open({ k, p: "" });
    else atlas.open({ k });
  }

  // Two records Collect made that may be the same person or thing.
  const dups = $derived(I.duplicates(app.project).slice(0, 6));
  const ent = (id: string) => app.project.intelEntities?.find((e) => e.id === id);
  function merge(d: I.Candidate) {
    const a = ent(d.a), b = ent(d.b);
    if (!a || !b) return;
    if (a.type === b.type) return void atlas.change("Merged, both sources kept", (p) => I.merge(p, d.a, d.b));
    const person = a.type === "person" ? a : b, account = person === a ? b : a;
    const source = (app.project.intelSources ?? []).find((x) => x.id === account.facts[0]?.source) ?? (app.project.intelSources ?? [])[0];
    if (source) atlas.change("Linked as their account", (p) => I.link(p, p.intelEntities!.find((e) => e.id === person.id)!, p.intelEntities!.find((e) => e.id === account.id)!, "same person?", source, { verified: false }));
  }
  const clear = () => Object.assign(s, { q: "", filter: "home", by: "" });
</script>

<div class="page">
  {#if !home}<button class="btn plain backbtn" onclick={clear}><Icon name="chevronLeft" size={16} /> The full picture</button>{/if}
  <div class="head"><div class="titles"><h1>{area ? area.label : find ? find.label : "Everything"}</h1><span class="muted">{home || s.filter === "all" ? `${all.length} item${all.length === 1 ? "" : "s"} from ${used.filter((t) => t !== "you").length} tools, joined into one record each.` : area ? area.text : `${rows.length} of ${all.length} items`}</span></div>
    <button class="btn" onclick={() => { s.addFrom = s.addAt = null; s.sheet = "add"; }}><Icon name="plus" size={16} /> Add</button><button class="btn" aria-label="Export" onclick={() => (s.sheet = "export")}><Icon name="download" size={16} />{screen.phone ? "" : " Export"}</button></div>
  <label class="searchbox"><Icon name="search" size={17} /><input id="intel-q" bind:value={s.q} placeholder="Search names, addresses, ports, people…" aria-label="Search everything" /></label>
  {#if home}
    <h2>The full picture</h2>
    <div class="areas">
      {#each areas as { a, ns, bad, sev, check, first } (a.id)}
        <button class="card area" onclick={() => (s.filter = a.id)}><span class="area-t"><span class="ticon"><Icon name={a.icon} size={19} /></span><strong class="grow">{a.label}</strong><b>{ns.length}</b><Icon name="chevronRight" size={16} /></span>
          <span class="stack">{#each first as n (n.id)}<Avatar kind={n.kind} size={30} />{/each}{#if ns.length > 5}<i>+{ns.length - 5}</i>{/if}</span>
          <span class="muted small">{ns.length ? a.text : "Nothing yet"}</span>
          <span class="area-b">{#if bad}<span class="badge sev-{sev}">{bad} problem{bad > 1 ? "s" : ""}</span>{/if}{#if check}<span class="tocheck">{check} to check</span>{/if}{#if !bad && !check && ns.length}<span class="allgood"><Icon name="check" size={14} /> All confirmed</span>{/if}</span></button>
      {/each}
    </div>
    <div class="homecols">
      <section><div class="sec-head"><h2>Fix first</h2><button class="link small" onclick={() => app.go("findings")}>All {open.length}</button></div><div class="card flush">
        {#each open.slice(0, 4) as f (f.id)}{@const n = atlas.about(f)[0]}<button class="list-row" onclick={() => atlas.toFinding(f.id)}>{#if n}<Avatar kind={n.kind} size={36} />{/if}<span class="txt"><strong>{f.title}</strong><span class="sub">{n ? title(n) : f.target}</span></span><span class="badge sev-{f.severity}">{f.severity}</span></button>
        {:else}{#if atlas.possible.length}<button class="list-row" onclick={() => (app.intelSub = "analysis")}><span class="txt"><strong>Nothing open in Findings</strong><span class="sub">{atlas.possible.length} thing{atlas.possible.length === 1 ? "" : "s"} could be one</span></span><Icon name="chevronRight" size={16} /></button>{:else}<div class="fact">No problems found</div>{/if}{/each}</div></section>
      <section><div class="sec-head"><h2>To check</h2>{#if atlas.claims.length}<button class="link small" onclick={() => atlas.open({ k: "check" })}>All {atlas.claims.length}</button>{/if}</div><div class="card flush">
        {#each atlas.claims.slice(0, 4) as c (c.id)}{@const n = atlas.get(c.ids[0])}<button class="list-row" onclick={() => atlas.open({ k: "check" })}>{#if n}<Avatar kind={n.kind} size={36} />{/if}<span class="txt"><strong>{c.q}</strong><span class="sub">{c.why}</span></span><Icon name="chevronRight" size={16} /></button>{:else}<div class="fact">Everything is confirmed</div>{/each}</div></section>
    </div>
    {#if dups.length}
      <h2>Might be the same ({dups.length})</h2>
      <div class="claims">
        {#each dups as d (d.a + d.b)}
          {@const a = atlas.get(`e:${d.a}`)}{@const b = atlas.get(`e:${d.b}`)}
          {#if a && b}<div class="card claim"><div class="claim-h"><span class="pair"><Avatar kind={a.kind} size={36} /><Avatar kind={b.kind} size={36} /></span><div class="grow"><strong>{title(a)} and {title(b)}</strong><span class="muted small">{d.why.join(". ")}</span></div></div>
            <div class="row-btns"><button class="btn sm primary" onclick={() => merge(d)}>{ent(d.a)?.type === ent(d.b)?.type ? `Merge into ${title(a)}` : "Link as their account"}</button><button class="btn sm" onclick={() => atlas.dismiss(`dup:${d.a}:${d.b}`, "Kept apart")}>Different</button></div></div>{/if}
        {/each}
      </div>
    {/if}
    <h2>Keep it in order</h2>
    <div class="pbs">{#each tiles as [k, icon, t, d] (k)}<button class="card pb" onclick={() => openTile(k)}><span class="ticon"><Icon name={icon} size={19} /></span><span class="txt"><strong>{t}</strong><span class="muted small">{d}</span></span><Icon name="chevronRight" size={16} /></button>{/each}</div>
    <button class="btn" onclick={() => (s.filter = "all")}><Icon name="list" size={16} /> See all {all.length} as one list</button>
  {:else}
    <div class="filters"><div class="chips scroll-x">{#each chips as c (c.id)}<button class="chip" class:on={s.filter === c.id || (c.id === "all" && s.filter === "home")} onclick={() => (s.filter = c.id)}>{c.l} <span class="muted">{c.c}</span></button>{/each}</div>
      <div class="inline"><select class="sort" bind:value={s.by} aria-label="Found by"><option value="">Found by any tool</option>{#each used as t (t)}<option value={t}>{toolLabel(t)}</option>{/each}</select><select class="sort" bind:value={s.group} aria-label="Group by"><option value="kind">Group by type</option><option value="room">Group by room</option></select></div></div>
    {#each groups as [g, ns] (g)}
      <div class="sec-head"><h3>{g}</h3><span class="muted small">{ns.length}</span></div>
      <div class="card flush">{#each ns as { n, depth } (n.id)}{#if depth}<div class="under" style="--l:{Math.min(depth, 5)}"><Row {n} /></div>{:else}<Row {n} />{/if}{/each}</div>
    {:else}<div class="empty"><strong>Nothing matches</strong><span>Try fewer words, or clear the filters.</span><button class="btn" onclick={clear}>Clear filters</button></div>{/each}
  {/if}
</div>
