<script lang="ts" module>
  /** Each site's own search page. Opened in the person's browser; the app reads nothing from it. */
  const SITES: [string, (q: string) => string][] = [
    ["Facebook", (q) => `https://www.facebook.com/search/top/?q=${q}`],
    ["Instagram", (q) => `https://www.instagram.com/explore/search/keyword/?q=${q}`],
    ["LinkedIn", (q) => `https://www.linkedin.com/search/results/all/?keywords=${q}`],
    ["X", (q) => `https://x.com/search?q=${q}&f=user`],
    ["TikTok", (q) => `https://www.tiktok.com/search/user?q=${q}`],
    ["YouTube", (q) => `https://www.youtube.com/results?search_query=${q}`],
    ["Reddit", (q) => `https://www.reddit.com/search/?q=${q}&type=people`],
    ["GitHub", (q) => `https://github.com/search?q=${q}&type=users`],
    ["Review site", (q) => `https://www.trustpilot.com/search?query=${q}`],
  ];
  /** Usernames people often use, from their name. */
  export function nameIdeas(name: string, person: boolean): string[] {
    const w = name.replace(/^(dr|prof|mr|mrs|ms)\.? /i, "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/\s+/).filter(Boolean), a = w[0], z = w.at(-1)!;
    return w.length < 2 ? [] : person ? [`${a} ${z}`, `${a}.${z}`, `${a}${z}`, `${a[0]}${z}`, `${a[0]}.${z}`] : [w.join(" "), w.join("-"), w.join("."), w.join("")];
  }
</script>

<script lang="ts">
  // Find accounts: searches with each site's own search in your browser. You look, and save what's right.
  import { untrack } from "svelte";
  import { title } from "../../../core/atlas";
  import * as I from "../../../core/intel";
  import { openExternal } from "../../../backup/env";
  import { atlas } from "../../atlas.svelte";
  import { intel } from "../../intel.svelte";
  import { session } from "../../kept.svelte";
  import { app } from "../../state.svelte";
  import Icon from "../Icon.svelte";
  import Row from "./Row.svelte";
  let { of }: { of: string } = $props();
  interface SiteRow { st: "" | "open" | "no" | "saved"; url: string; personal: boolean; err: string; id: string }
  const s = untrack(() => session(app.projectId, `find ${of}`, () => ({ q: atlas.name(of), ran: "", err: "", rows: {} as Record<string, SiteRow> })));
  const choices = $derived(atlas.data.items.filter((n) => n.kind === "org" || (n.kind === "person" && !n.gone)));
  const who = $derived(atlas.get(of)), person = $derived(who?.kind === "person");
  const has = $derived(who ? atlas.data.items.filter((n) => n.kind === "account" && atlas.data.links.some((l) => (l.a === who.id && l.b === n.id) || (l.b === who.id && l.a === n.id))) : []);
  const personalNo = $derived(person ? intel.refused("account", { person: who!.name, personal: true }) : "");
  function search(q = s.q) {
    s.q = q;
    const v = q.trim();
    s.err = v ? "" : "Type a name or username first.";
    if (v !== s.ran) s.rows = Object.fromEntries(SITES.map(([n]) => [n, { st: "", url: "", personal: false, err: "", id: "" }]));
    s.ran = v;
    if (v) (I.log(app.project, "Searched by you", v, `For ${who ? title(who) : "nobody"}`), app.touch());
  }
  function open(site: string, make: (q: string) => string) {
    s.rows[site].st = s.rows[site].st === "saved" ? "saved" : "open";
    void openExternal(make(encodeURIComponent(s.ran)));
  }
  async function save(site: string) {
    const r = s.rows[site], v = r.url.trim();
    r.err = !v ? "Paste the profile's link or its username." : intel.refused("account", { person: person ? who!.name : undefined, personal: r.personal });
    if (r.err) return;
    const link = /^https?:\/\//i.test(v) ? v : /^[\w-]+(\.[\w-]+)+\//.test(v) ? `https://${v}` : "";
    const id = await intel.capture({ type: "account", label: link ? link.replace(/[?#].*$/, "").replace(/\/+$/, "") : v, sub: link ? undefined : site, url: link, text: "", grade: "B2", verified: true, owner: who?.id, link: r.personal ? "personal account" : person ? "work profile" : "company page", personal: r.personal });
    if (id) Object.assign(r, { st: "saved", id });
  }
</script>

<div class="findbox"><label class="lbl" for="find-of">Whose accounts?</label>
  <select class="field" id="find-of" value={who?.id ?? ""} onchange={(e) => atlas.swap({ k: "find", of: e.currentTarget.value })}>{#if !who}<option value="">Not linked to anyone</option>{/if}{#each choices as n (n.id)}<option value={n.id}>{title(n)}{n.sub ? `, ${n.sub}` : ""}</option>{/each}</select>
  <label class="lbl" for="find-q">Name or username</label>
  <form class="findq" onsubmit={(e) => { e.preventDefault(); search(); }}><label class="searchbox"><Icon name="search" size={17} /><input id="find-q" bind:value={s.q} placeholder="Name or @username" autocomplete="off" autocapitalize="off" aria-label="Name or username" /></label><button class="btn primary">Search</button></form>
  {#if who && nameIdeas(who.name, person).length}<div class="chips"><span class="muted small">Also try</span>{#each nameIdeas(who.name, person) as x (x)}<button class="chip" class:on={x === s.ran} onclick={() => search(x)}>{x}</button>{/each}</div>{/if}
</div>
{#if s.err}<div class="card note err" role="alert"><Icon name="warning" /><div>{s.err}</div></div>{/if}
{#if personalNo}<div class="card note info"><Icon name="shield" /><div class="grow">Work profiles only. {personalNo}</div><button class="btn sm" onclick={() => (intel.sheet = "roe")}>Rules</button></div>{/if}
{#if has.length}<h2>Already saved</h2><div class="card flush">{#each has as n (n.id)}<Row {n} slim onpick={(id) => atlas.open({ k: "item", id })} />{/each}</div>{/if}
{#if s.ran}
  <h2>Look on</h2>
  <div class="card flush">
    {#each SITES as [site, make] (site)}
      {@const r = s.rows[site]}
      <div class="frow {r.st}"><div class="frow-h"><span class="txt"><strong>{site}</strong><span class="sub">{r.st === "saved" ? `Saved as ${atlas.name(`e:${r.id}`)}` : r.st === "no" ? "Not there" : r.st === "open" ? "Opened. Found the right one?" : `Search for “${s.ran}”`}</span></span>{#if r.st === "saved"}<Icon name="check" />{:else}<button class="btn sm" onclick={() => open(site, make)}>{r.st ? "Open again" : "Open"}</button>{/if}</div>
        {#if r.st === "open"}
          <div class="frow-b"><input class="field" bind:value={r.url} placeholder="Paste its link or username" aria-label="{site} link or username" autocapitalize="off" />{#if person}<select class="field" value={r.personal ? "personal" : "work"} onchange={(e) => (r.personal = e.currentTarget.value === "personal")} aria-label="Kind of account"><option value="work">Work profile</option><option value="personal">Personal account</option></select>{/if}<button class="btn primary" onclick={() => save(site)}>Save</button><button class="btn" onclick={() => (r.st = "no")}>Not there</button></div>
          {#if r.err}<div class="card note err" role="alert"><Icon name="warning" /><div class="grow">{r.err}</div><button class="btn sm" onclick={() => (intel.sheet = "roe")}>Rules</button></div>{/if}
        {/if}</div>
    {/each}
  </div>
  <p class="muted small">Each site opens in your own browser with its own search. The app doesn't sign in or copy anything. You decide what's the right person and save it.</p>
{/if}
