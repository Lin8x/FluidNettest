<script lang="ts">
  // Everything about the selected item, line or group. The same panel beside the list, on the map,
  // over other pages and as a page of its own.
  import * as A from "../../../core/atlas";
  import { addDevice } from "../../../core/devices";
  import { day } from "../../../core/facts";
  import { fileSize } from "../../../core/files";
  import * as I from "../../../core/intel";
  import { AREAS, areaOf, isInfra, KINDS, layerOf, type Kind } from "../../../core/kinds";
  import { atlas, HOW, toolIcon, toolLabel } from "../../atlas.svelte";
  import { openHistoryRun } from "../../knowledge.svelte";
  import { intel } from "../../intel.svelte";
  import { app } from "../../state.svelte";
  import { openFile } from "../../files.svelte";
  import Icon from "../Icon.svelte";
  import Avatar from "./Avatar.svelte";
  import Row from "./Row.svelte";
  import Sure from "./Sure.svelte";
  import Via from "./Via.svelte";

  let { full = false, id = atlas.s.sel, onclose = () => atlas.select(null), onpick = (x: string) => atlas.select(x) }: { full?: boolean; id?: string | null; onclose?: () => void; onpick?: (id: string) => void } = $props();
  const uid = $props.id();
  const s = $derived(atlas.s);
  const locked = $derived(s.locked);
  const c = $derived(atlas.conn(id));
  const box = $derived(atlas.box(id));
  const n = $derived(c || box ? undefined : atlas.get(id));
  const ents = $derived(n ? (app.project.intelEntities ?? []).filter((e) => n.refs.includes(`e:${e.id}`)) : []);
  const e = $derived(ents[0]);

  const net = $derived(!!n && layerOf(n.kind) === "net");
  const kids = $derived(n ? atlas.data.items.filter((x) => x.via === n.id && x.kind !== "person") : []);
  const claims = $derived(n ? A.claimsFor(atlas.claims, n.id).length : 0);
  const traffic = $derived(n ? (app.project.traffic ?? []).filter((t) => t.state === "open" && atlas.trafficItem(t)?.id === n.id) : []);
  const files = $derived(n ? (app.project.files ?? []).filter((f) => n.refs.includes(f.item)) : []);
  const facts = $derived(n ? A.factsOf(n) : []);
  const suggestions = $derived(n ? atlas.possible.filter((x) => x.item === n.id) : []);
  // One line per tool and time.
  const runs = $derived(n ? n.from.filter((f, i) => f.tool !== "you" && n.from.findIndex((x) => x.tool === f.tool && x.at === f.at && x.source === f.source) === i) : []);
  const rooms = $derived([...new Set(atlas.data.items.map((x) => x.room).filter((x): x is string => !!x))]);

  /** Connections of one item, by area, each saying how we know. */
  const rels = $derived.by(() => {
    if (!n) return [];
    const rows: { x: A.Item; l: string; how: A.How; own?: boolean; why?: string; sel: string }[] = [];
    if (n.kind === "person") {
      const boss = atlas.get(n.via);
      if (boss) rows.push({ x: boss, l: "Reports to", how: n.how, own: n.own, why: n.own ? "" : n.why, sel: `t:${n.id}` });
      for (const k of atlas.data.items) if (k.via === n.id && k.kind === "person") rows.push({ x: k, l: "Manages", how: k.how, own: k.own, why: k.own ? "" : k.why, sel: `t:${k.id}` });
    }
    for (const k of atlas.data.links) {
      if (k.a !== n.id && k.b !== n.id) continue;
      const x = atlas.get(k.a === n.id ? k.b : k.a);
      if (x) rows.push({ x, l: k.a === n.id ? k.label : A.backWord(k.label), how: k.how, own: k.own, why: k.own ? "" : k.why, sel: `k:${k.id}` });
    }
    return AREAS.map((a) => ({ a, rows: rows.filter((r) => areaOf(r.x.kind) === a.id) })).filter((g) => g.rows.length);
  });

  const at = (t: number) => new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  function openFrom(f: A.Src) {
    if (f.source) {
      intel.sheetArg = f.source;
      intel.sheet = "source";
    } else void openHistoryRun(f.run, f.tool, n?.ip ?? n?.name);
  }
  function asDevice() {
    if (!n) return;
    const name = n.ip ?? n.name;
    const r = addDevice(app.project.devices ?? [], name);
    app.project.devices = r.devices;
    if (e) e.device = r.device.id;
    app.touch();
    app.toast(r.existed ? "Already in Devices" : `Added ${name} to Devices`, "success");
  }
  function verify() {
    atlas.change("Marked as verified", (p) => {
      for (const x of ents) {
        const y = p.intelEntities?.find((q) => q.id === x.id);
        if (y) y.verified = true;
      }
      I.log(p, "Verified by you", n!.name, "marked verified");
    });
  }
  function sheet(k: "capture" | "scope" | "roe") {
    intel.sheetArg = e?.id ?? null;
    intel.sheet = k;
  }
  async function del() {
    if (!n) return;
    if (n.entity && !(await app.confirm(`Delete ${A.title(n)}?`, "Its facts and connections go too. Their sources stay in the log. You can undo this.", "Delete", undefined, true))) return;
    atlas.remove(n.id);
    onclose();
  }
</script>

{#snippet how(x: { how: A.How; own?: boolean })}<span class="how {x.how}" class:own={x.own}>{HOW[x.how]}{x.own ? " by you" : ""}</span>{/snippet}
{#snippet closer()}{#if !full}<button class="icon-btn" aria-label="Close details" onclick={onclose}><Icon name="close" size={17} /></button>{/if}{/snippet}
{#snippet unlock()}<button class="btn" onclick={() => (s.locked = false)}><Icon name="unlock" size={16} /> Unlock to edit</button>{/snippet}

{#if c}
  {@const l = c.link}
  {@const person = !l && c.items[0].kind === "person"}
  {@const low = l ? "" : c.box ? c.box.label : atlas.name(c.b)}
  {@const xs = l ? [l] : c.items}
  <div class="d-head"><span class="ticon"><Icon name="link" /></span><div class="grow"><strong>{l ? l.label : `${low} ${person ? "reports to" : "to"} ${atlas.name(c.a)}`}</strong>{@render how({ how: xs.every((x) => x.how === "sure") ? "sure" : "guess", own: xs.every((x) => x.own) })}</div>{@render closer()}</div>
  {#if l && locked}<div class="ends"><button class="btn sm" onclick={() => onpick(l.a)}>{atlas.name(l.a)}</button><Icon name="chevronDown" size={14} /><button class="btn sm" onclick={() => onpick(l.b)}>{atlas.name(l.b)}</button></div>{/if}
  {#if l?.why}<div class="card note info"><Icon name={l.tool ? toolIcon(l.tool) : "info"} /><div>{l.why}</div></div>{/if}
  {#if locked}{@render unlock()}
  {:else}
    {#if l}
      {#each [["s", "From", l.a], ["e", "To", l.b]] as const as [end, label, cur] (end)}
        <label class="lbl" for="{uid}{end}">{label}</label>
        <select class="field" id="{uid}{end}" value={cur} onchange={(ev) => atlas.moveEnd(id!, end, ev.currentTarget.value)}>{#each atlas.data.items.filter((x) => x.kind !== "note") as x (x.id)}<option value={x.id}>{A.title(x)}</option>{/each}</select>
      {/each}
      <label class="lbl" for="{uid}w">What the line means</label>
      <input class="field" id="{uid}w" value={l.label} onchange={(ev) => atlas.editLink(l, { label: ev.currentTarget.value.trim() || "Connected" }, "Line renamed", true)} />
      <Sure items={[]} link={l} why={l.how === "sure" ? "A tool confirmed this." : "Worked out from other facts, not proven."} />
    {:else}<Via items={c.items} many={c.items.length > 1} />{/if}
    <button class="btn danger" onclick={() => atlas.cut(id)}><Icon name="trash" size={16} /> Delete this line</button>
    {#if app.intelSub === "map"}<span class="small muted">You can also drag either end of the line to another item.</span>{/if}
  {/if}
{:else if box}
  {@const ns = box.ids.map(atlas.get).filter((x): x is A.Item => !!x)}
  <div class="d-head"><span class="ticon"><Icon name="grid" /></span><div class="grow"><strong>{box.label}</strong><span class="muted small">{ns.length} item{ns.length === 1 ? "" : "s"}</span></div>{@render closer()}</div>
  {#if box.parent && box.key !== "g:web" && ns.length}<Via items={ns} many />{/if}
  <div class="card flush">{#each ns as x (x.id)}<Row n={x} slim {onpick} />{/each}</div>
{:else if n}
  {@const editable = !locked && n.id !== A.INTERNET}
  <div class="d-head">
    <Avatar kind={n.kind} size={46} />
    <div class="grow"><strong>{A.title(n)}</strong><span class="muted small">{A.kindName(n)}{n.sub ? ` · ${n.sub}` : ""}{n.mine ? " · added by you" : ""}</span></div>
    {#if editable && !n.mine}<button class="icon-btn" aria-label="Rename or change type" title="Rename or change type" aria-pressed={s.rename} onclick={() => (s.rename = !s.rename)}><Icon name="edit" size={17} /></button>{/if}
    {#if !full}<button class="icon-btn" aria-label="Open full page" title="Open full page" onclick={() => atlas.open({ k: "item", id: n.id })}><Icon name="expand" size={17} /></button>{/if}
    {@render closer()}
  </div>
  {#if editable && (s.rename || n.mine)}
    <label class="lbl" for="{uid}n">{n.kind === "note" ? "Text" : "Name"}</label>
    <input class="field" id="{uid}n" data-name value={n.name} placeholder={A.kindName(n)} oninput={(ev) => atlas.edit(n.id, "name", ev.currentTarget.value)} />
    {#if n.kind === "person"}<label class="lbl" for="{uid}r">Role</label><input class="field" id="{uid}r" value={n.sub ?? ""} placeholder="Not set" oninput={(ev) => atlas.edit(n.id, "sub", ev.currentTarget.value)} />{/if}
    {#if net}
      <label class="lbl" for="{uid}k">Type</label>
      <select class="field" id="{uid}k" value={n.kind} onchange={(ev) => atlas.edit(n.id, "kind", ev.currentTarget.value)}>{#each (Object.keys(KINDS) as Kind[]).filter((k) => layerOf(k) === "net" && k !== "internet") as k (k)}<option value={k}>{KINDS[k].label}</option>{/each}</select>
      {#if n.mine && !n.device}<label class="lbl" for="{uid}i">Address (optional)</label><input class="field mono" id="{uid}i" value={n.ip ?? ""} placeholder="192.168.1.x" onchange={(ev) => atlas.edit(n.id, "ip", ev.currentTarget.value.trim())} /><span class="muted small">With an address, later scans fill in the rest and won't add it twice.</span>{/if}
    {/if}
  {/if}
  {#if n.lead}
    <div class="card note info"><Icon name="info" /><div class="grow">A lead outside this project's scope. Nothing on it was checked.</div></div>
    {#if e && (e.type === "domain" || e.type === "ip")}<button class="btn sm" onclick={() => sheet("scope")}>Add to the scope</button>{/if}
  {:else if e?.scope === "passive"}<div class="card note info"><Icon name="info" /><div>Found from {e.via}, which is in scope, but this address isn't. Only public lookups are used on it.</div></div>
  {:else if e?.scope === "pout"}<div class="card note warn"><Icon name="shield" /><div class="grow">The Collect rules don't cover this person. Only the name and role are kept.</div><button class="btn sm" onclick={() => sheet("roe")}>Rules</button></div>{/if}
  {#each traffic as t (t.id)}
    <button class="card tochk" onclick={() => atlas.open({ k: "traffic", id: t.id })}><Icon name="packet" /><span class="grow"><strong>{t.title}</strong><span class="muted small">Unusual traffic, {at(t.at)}</span></span><Icon name="chevronRight" size={16} /></button>
  {/each}
  {#if n.problems.length}
    <div class="card flush">{#each n.problems as p (p.id)}<button class="list-row" onclick={() => atlas.toFinding(p.id)}><span class="badge sev-{p.sev}">{p.sev}</span><span class="txt"><strong>{p.title}</strong></span><Icon name="chevronRight" size={16} /></button>{/each}</div>
  {/if}
  {#each suggestions.slice(0, 4) as x (x.id)}
    <div class="card claim"><div class="claim-h"><div class="grow"><strong>{x.title}</strong><span class="muted small">{x.detail}</span></div><span class="badge sev-{x.severity}">{x.severity}</span></div><div class="row-btns"><button class="btn sm primary" onclick={() => atlas.makeFinding(x)}><Icon name="plus" size={15} /> Add to Findings</button><button class="btn sm plain" onclick={() => atlas.dismiss(x.id, "Not an issue")}>Not an issue</button></div></div>
  {/each}
  {#if claims}<button class="card tochk" onclick={() => atlas.open({ k: "check", of: n.id })}><Icon name="info" /><span class="grow"><strong>{claims} thing{claims > 1 ? "s" : ""} assumed here</strong><span class="muted small">Check with a yes or no</span></span><Icon name="chevronRight" size={16} /></button>{/if}
  {#if (net && n.id !== A.INTERNET) || (n.kind === "person" && !locked)}<Via items={[n]} />{/if}
  {#if net && n.id !== A.INTERNET}
    {#if locked}{#if n.room}<div class="card flush facts"><div class="fact"><span class="k">Room</span><div class="v"><span>{n.room}</span></div></div></div>{/if}
    {:else}<label class="lbl" for="{uid}o">Room</label><input class="field" id="{uid}o" list="{uid}l" value={n.room ?? ""} placeholder="Not set" onchange={(ev) => atlas.edit(n.id, "room", ev.currentTarget.value.trim())} /><datalist id="{uid}l">{#each rooms as r (r)}<option value={r}></option>{/each}</datalist>{/if}
  {/if}
  {#if facts.length}
    <section class="ds"><h3>What we know</h3><div class="card flush facts">
      {#each facts as [k, v] (k)}
        <div class="fact"><span class="k">{k}</span><div class="v"><span>{v[0].v}</span>{#each v.slice(1).filter((x, i, l) => x.v !== v[0].v && l.findIndex((y) => y.v === x.v) === i) as x (x.v)}<span class="old">{x.v} · {toolLabel(x.tool)}, older</span>{/each}<span class="who">{[...new Set(v.map((x) => toolLabel(x.tool)))].join(", ")}</span></div></div>
      {/each}
    </div></section>
  {/if}
  {#each rels as g (g.a.id)}
    <section class="ds"><h3>{g.a.label}</h3><div class="card flush">
      {#each g.rows as y (y.sel)}
        <button class="list-row slim rel" onclick={() => onpick(locked ? y.x.id : y.sel)}><Avatar kind={y.x.kind} size={30} /><span class="txt"><strong>{A.title(y.x)}</strong><span class="sub">{y.l}</span><span class="sub why">{@render how(y)}{#if y.why}<span>{y.why}</span>{/if}</span></span><Icon name="chevronRight" size={16} /></button>
      {/each}
    </div></section>
  {/each}
  {#if kids.length}<section class="ds"><h3>Behind it</h3><div class="card flush">{#each kids as x (x.id)}<Row n={x} slim {onpick} />{/each}</div></section>{/if}
  {#if files.length}
    <section class="ds"><h3>Attached files</h3><div class="card flush">
      {#each files as f (f.id)}<button class="list-row" onclick={() => openFile(f)}><span class="ticon sm"><Icon name={f.type.startsWith("image/") ? "image" : /^(video|audio)\//.test(f.type) ? "play" : "doc"} size={16} /></span><span class="txt"><strong>{f.name}</strong><span class="sub">{fileSize(f.size)}{f.data ? "" : " · kept on the device that added it"}</span></span><Icon name="download" size={16} /></button>{/each}
    </div></section>
  {/if}
  {#if runs.length}
    <section class="ds"><h3>Where this came from</h3><div class="card flush">
      {#each runs as f, i (i)}<button class="list-row slim" onclick={() => openFrom(f)}><span class="ticon sm"><Icon name={toolIcon(f.tool)} size={16} /></span><span class="txt"><strong>{toolLabel(f.tool)}</strong><span class="sub">{at(f.at)}</span></span><Icon name="chevronRight" size={16} /></button>{/each}
    </div></section>
  {/if}
  {#if e}
    <section class="ds"><h3>Notes</h3><textarea class="field" rows="3" aria-label="Notes" value={e.note} placeholder="Anything worth remembering" onchange={(ev) => { e.note = ev.currentTarget.value; app.touch(); }}></textarea>
      <span class="muted small">First seen {e.first}. {I.confidenceWord(e.confidence)} (grade {e.grade}){e.verified ? ", verified" : ""}. {app.project.intelRoe?.inReport ? (e.pii && app.project.intelRoe.redact ? "In the report with personal data hidden." : "In the report.") : "Not in the report."}</span></section>
  {/if}
  {#if !locked && n.kind !== "note"}
    <label class="lbl" for="{uid}j">Connect to</label>
    <select class="field" id="{uid}j" value="" onchange={(ev) => ev.currentTarget.value && atlas.join(n.id, ev.currentTarget.value)}><option value="">{app.intelSub === "map" ? "Choose an item, or drag from a + on the map" : "Choose an item"}</option>{#each atlas.data.items.filter((x) => x.id !== n.id && x.kind !== "note") as x (x.id)}<option value={x.id}>{A.title(x)}</option>{/each}</select>
  {/if}
  <div class="row-btns">
    {#if (n.kind === "person" && !n.gone) || n.kind === "org"}<button class="btn" onclick={() => atlas.open({ k: "find", of: n.id })}><Icon name="search" size={16} /> Find accounts</button>{/if}
    {#if app.intelSub !== "map" || app.view !== "intel" || full}<button class="btn" onclick={() => atlas.onMap(n.id)}><Icon name="network" size={16} /> Show on map</button>{/if}
    {#if n.ip && (net || !n.lead) && n.id !== A.INTERNET}<button class="btn" onclick={() => app.go("scan", { target: n.ip })}><Icon name="radar" size={16} /> Scan</button>{/if}
    {#if !n.lead && (n.kind === "domain" || n.kind === "site") && !n.ip}<button class="btn" onclick={() => app.go("scan", { target: n.name })}><Icon name="radar" size={16} /> Scan</button><button class="btn" onclick={() => app.go("tools", { tool: "tls", target: n.name })}><Icon name="lock" size={16} /> TLS</button>{/if}
    {#if n.device}<button class="btn" onclick={() => app.go("device", { device: n.device })}>Open device</button>
    {:else if !n.lead && n.kind !== "domain" && (n.ip || n.kind === "site") && !n.mine && n.kind !== "isp"}<button class="btn" onclick={asDevice}><Icon name="plus" size={16} /> Add as device</button>{/if}
    {#if e}<button class="btn" onclick={() => sheet("capture")}><Icon name="plus" size={16} /> Add evidence</button>{#if !e.verified}<button class="btn" onclick={verify}><Icon name="check" size={16} /> Mark verified</button>{/if}{/if}
    {#if n.kind !== "note" && n.id !== A.INTERNET}<button class="btn" onclick={() => atlas.newFinding(n)}><Icon name="warning" size={16} /> Create finding</button>{/if}
    {#if locked}{#if n.id !== A.INTERNET}{@render unlock()}{/if}
    {:else}
      {#if atlas.canRemove(n)}<button class="btn danger" onclick={del}><Icon name="trash" size={16} /> Delete</button>{/if}
      {#if n.id !== A.INTERNET && app.intelSub === "map" && !n.mine}<button class="btn" onclick={() => { atlas.hide(n.id); onclose(); }}><Icon name="eye" size={16} /> Hide from map</button>{/if}
    {/if}
  </div>
{:else}
  <div class="empty"><strong>Nothing selected</strong><span>Pick something to see what every tool knows about it.</span></div>
{/if}
