<script lang="ts">
  // The network map: draws itself from what the tools found. Locked, dragging moves the view and a
  // tap shows details; unlocked, everything can be moved, connected and deleted.
  import { tick, untrack } from "svelte";
  import { listed, searchText, type Item } from "../../../core/atlas";
  import { isInfra, layerOf } from "../../../core/kinds";
  import { arrKey, computeLayout, curve, freeze, GRID, reorder, snap as toGrid, tidy, type Arrangement, type LayoutInput, type Pos } from "../../../core/maplayout";
  import { atlas, type Layer } from "../../atlas.svelte";
  import { updateAll, updating } from "../../update.svelte";
  import { screen } from "../../layout.svelte";
  import { app } from "../../state.svelte";
  import Icon, { PATHS } from "../Icon.svelte";
  import Details from "./Details.svelte";
  import MapDraw from "./MapDraw.svelte";

  let { side }: { side: boolean } = $props();
  const s = $derived(atlas.s);
  let svg = $state<SVGSVGElement>(), w = $state(0), h = $state(0), pop = $state(false);
  const tall = $derived(w ? w < 560 : screen.phone);
  const nodes = $derived(atlas.data.items.filter((n) => !n.hidden && (layerOf(n.kind) === "note" || s.show[layerOf(n.kind) as Layer])));
  const id = $derived(arrKey(tall, s.group));
  const saved = $derived.by(() => {
    const a = app.project.mapArr?.find((x) => x.id === id);
    return a ? ($state.snapshot(a) as Arrangement) : undefined;
  });
  /** What a drag has done so far; saved as one step when it ends. */
  let moving = $state.raw<Arrangement | null>(null);
  const input = $derived<LayoutInput>({ nodes, via: (x) => atlas.get(x)?.via, tall, group: s.group, arr: moving ?? saved });
  const L = $derived(computeLayout(input));
  $effect.pre(() => {
    atlas.arrId = id;
    atlas.layout = L;
  });
  const links = $derived(atlas.data.links.filter((l) => L.pos[l.a] && L.pos[l.b] && (s.allLinks || s.sel === `k:${l.id}` || s.sel === l.a || s.sel === l.b)));

  // ------------------------------------------------------------ the view

  const v = $derived(s.view ?? { k: 1, x: 0, y: 0, tall });
  function fit() {
    if (!w || !h) return;
    const W = L.x1 - L.x0, H = L.y1 - L.y0, top = screen.height === "regular" ? 14 : 6;
    // On a phone the outline fills the width and scrolls down, rather than shrinking until it can't be read.
    const k = tall ? Math.min(1.1, (w - 20) / W) : Math.max(0.42, Math.min(1.25, (w - 32) / W, (h - top * 2) / H));
    s.view = { k, tall, auto: true, x: (w - W * k) / 2 - L.x0 * k, y: tall || H * k > h ? top - L.y0 * k : (h - H * k) / 2 - L.y0 * k };
  }
  // Fits itself until you move the view; then it only starts over when the window's shape changes.
  // Details opening beside it take some width, but what you just tapped stays where it is.
  let win = "";
  $effect(() => {
    void [L.x0, L.x1, L.y0, L.y1, w, h];
    untrack(() => {
      const now = `${innerWidth} ${innerHeight} ${L.x0} ${L.x1} ${L.y0} ${L.y1}`, same = now === win && !!s.view;
      if (w) win = now;
      if (!moving && (!s.view || s.view.tall !== tall || (s.view.auto && !same))) fit();
    });
  });
  function zoomBy(f: number, cx = w / 2, cy = h / 2) {
    const k = Math.max(0.2, Math.min(2.5, v.k * f)), r = k / v.k;
    s.view = { k, tall, x: cx - (cx - v.x) * r, y: cy - (cy - v.y) * r };
  }
  const lineAt = (sel: string | null) => {
    const c = atlas.conn(sel);
    return !c ? null : c.link ? curve(L, nodes, c.a, c.b) : L.lines.find((l) => l.sel === sel);
  };
  /** Moves the map just enough to show what is selected. */
  async function reveal(sel: string) {
    await tick();
    const l = lineAt(sel), p = l ? { x: l.m[0], y: l.m[1] } : L.pos[sel];
    if (!p || !w) return;
    const x = p.x * v.k + v.x, y = p.y * v.k + v.y, H = h * (sheet && screen.height === "regular" ? 0.45 : 1), W = w - (sheet && screen.height !== "regular" ? 310 : 0);
    const dx = x < 60 ? 60 - x : x > W - 60 ? W - 60 - x : 0, dy = y < 50 ? 50 - y : y > H - 60 ? H - 60 - y : 0;
    if (dx || dy) s.view = { ...v, auto: false, x: v.x + dx, y: v.y + dy };
  }
  const sheet = $derived(!!s.sel && !side);
  $effect(() => {
    const sel = s.sel;
    if (sel && w) untrack(() => void reveal(sel));
  });

  // ------------------------------------------------------------ what stands out

  /** What the selection touches, so everything else can step back. */
  const focus = $derived.by(() => {
    if (wire) return null;
    const q = s.mq.trim().toLowerCase();
    if (q) return new Set(nodes.filter((n) => searchText(n).includes(q)).map((n) => n.id));
    const sel = s.sel;
    if (!sel) return null;
    const c = atlas.conn(sel);
    if (c) return new Set([c.a, ...(c.box ? c.box.ids : [c.b])]);
    const b = L.boxes.find((x) => x.key === sel);
    if (b) return new Set([...b.ids, ...(b.parent ? [b.parent] : [])]);
    const n = atlas.get(sel);
    if (!n) return null;
    const out = new Set([sel]);
    for (const k of atlas.data.links) if (k.a === sel || k.b === sel) out.add(k.a).add(k.b);
    if (n.via) out.add(n.via);
    if (isInfra(n.kind) || n.kind === "person") for (const x of nodes) if (x.via === sel) out.add(x.id);
    return out.size > 1 ? out : null;
  });

  // ------------------------------------------------------------ pointer

  interface Drag {
    x: number;
    y: number;
    touch: boolean;
    v: { x: number; y: number };
    n?: string;
    line?: string;
    g?: string;
    pull?: string;
    end?: "s" | "e";
    bin?: boolean;
    hold?: string;
    moved: boolean;
    from?: Pos;
    home?: { x: number; y: number; w: number; h: number };
    pinch?: number;
  }
  let drag: Drag | null = null;
  let wire = $state.raw<{ from: [number, number]; to: [number, number]; over?: string } | null>(null);
  let dragging = $state(false);
  const pts = new Map<number, [number, number]>();
  const at = (cx: number, cy: number) => {
    const r = svg!.getBoundingClientRect();
    return { x: cx - r.left, y: cy - r.top };
  };
  const world = (e: PointerEvent) => {
    const p = at(e.clientX, e.clientY);
    return { x: (p.x - v.x) / v.k, y: (p.y - v.y) / v.k };
  };
  /** The item under a point; anywhere on its picture or name counts. */
  const under = (p: { x: number; y: number }, not?: string) => nodes.filter((n) => n.id !== not && n.kind !== "note" && L.pos[n.id]).map((n) => [n.id, Math.hypot(L.pos[n.id].x - p.x, L.pos[n.id].y + 12 - p.y)] as const).filter((x) => x[1] < 48).sort((a, b) => a[1] - b[1])[0]?.[0];

  function down(e: PointerEvent) {
    if (e.button) return;
    try {
      svg!.setPointerCapture(e.pointerId);
    } catch { /* already up */ }
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) {
      stop();
      const [a, b] = [...pts.values()];
      drag = { x: 0, y: 0, touch: true, v: { x: v.x, y: v.y }, moved: true, pinch: Math.hypot(a[0] - b[0], a[1] - b[1]) };
      return;
    }
    const has = (k: string) => (e.target as Element).closest?.(`[data-${k}]`)?.getAttribute(`data-${k}`) ?? undefined;
    const n = has("n"), g = has("g"), touch = e.pointerType === "touch";
    // With a finger, a group moves by its title bar, so you can still slide the map from inside a group.
    const hold = s.locked ? undefined : (n ?? (g && (!touch || has("grip")) ? g : undefined));
    drag = { x: e.clientX, y: e.clientY, touch, v: { x: v.x, y: v.y }, n, line: has("l"), g, pull: has("pull"), end: has("end") as "s" | "e" | undefined, bin: !!has("bin"), hold, moved: false };
  }
  function stop() {
    moving = null;
    wire = null;
    dragging = false;
  }
  function move(e: PointerEvent) {
    if (!drag || !pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (drag.pinch) {
      if (pts.size < 2) return;
      const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      zoomBy(d / drag.pinch, m.x, m.y);
      drag.pinch = d;
      return;
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if ((!drag.moved && Math.hypot(dx, dy) < (drag.touch ? 9 : 4)) || drag.bin) return;
    if (drag.pull || drag.end) {
      const p = world(e), c = drag.end ? atlas.conn(s.sel) : null, l = drag.end ? lineAt(s.sel) : null;
      if (drag.end && (!c || !l)) return;
      drag.moved = true;
      const from: [number, number] = drag.pull ? [L.pos[drag.pull].x, L.pos[drag.pull].y] : drag.end === "s" ? l!.e : l!.s;
      const over = under(p, drag.pull ?? (drag.end === "s" ? c!.b : c!.a)), q = over ? L.pos[over] : p;
      wire = { from, to: [q.x, q.y], over };
      return;
    }
    if (!drag.hold) {
      drag.moved = true;
      s.view = { k: v.k, tall, x: drag.v.x + dx, y: drag.v.y + dy };
      return;
    }
    if (!drag.moved) {
      drag.moved = true;
      const b = L.boxes.find((x) => x.key === drag!.hold), home = b ? undefined : L.inBox.get(drag.hold);
      drag.from = b ? { x: b.x, y: b.y } : { ...L.pos[drag.hold] };
      // Where its group is, to be able to put it back in.
      drag.home = home && { x: home.x, y: home.y, w: home.w, h: home.h };
      dragging = true;
      // The rest of the view holds still while something moves.
      if (s.view) s.view = { ...s.view, auto: false };
    }
    const a = moving ?? freeze(L, saved), grid = s.grid && !e.altKey;
    // m: put there by hand, so Tidy up leaves it about here.
    const q: Pos = { x: toGrid(drag.from!.x + dx / v.k, grid), y: toGrid(drag.from!.y + dy / v.k, grid), m: 1 };
    moving = drag.n ? { ...a, n: { ...a.n, [drag.n]: q } } : { ...a, b: { ...a.b, [drag.hold]: q } };
  }
  function up(e: PointerEvent) {
    pts.delete(e.pointerId);
    const d = drag, line = wire, a = moving;
    drag = null;
    if (!d || d.pinch || e.type === "pointercancel") return stop();
    if (!d.moved) {
      stop();
      if (d.bin) return atlas.cut();
      if (d.pull || d.end) return;
      return atlas.select(d.n ? (s.sel === d.n ? null : d.n) : (d.line ?? d.g ?? null));
    }
    if (d.pull) {
      stop();
      if (line?.over) return atlas.join(d.pull, line.over);
      const p = line?.to ?? [0, 0];
      Object.assign(s, { addFrom: d.pull, addAt: { x: toGrid(p[0]), y: toGrid(p[1]) }, sheet: "add" });
      return;
    }
    if (d.end) {
      stop();
      if (!line?.over) return app.toast("Drop the end on an item to move the line there");
      return atlas.moveEnd(s.sel!, d.end, line.over);
    }
    if (d.hold && a) {
      let next = a;
      const n = d.n ? atlas.get(d.n) : undefined;
      // Dropped back inside its own group: it takes the nearest place in it.
      if (n && d.home && !isInfra(n.kind)) {
        const p = a.n[n.id];
        if (p.x > d.home.x && p.x < d.home.x + d.home.w && p.y > d.home.y && p.y < d.home.y + d.home.h) next = reorder({ ...input, arr: a }, n.id, p);
      }
      atlas.arrange(`${n ? atlas.name(n.id) : (L.boxes.find((b) => b.key === d.hold)?.label ?? "Group")} moved`, next);
    }
    stop();
  }
  function wheel(e: WheelEvent) {
    e.preventDefault();
    const p = at(e.clientX, e.clientY);
    zoomBy(Math.exp(-e.deltaY * 0.0015), p.x, p.y);
  }
  $effect(() => {
    // Svelte's own wheel listeners are passive, which would scroll the page too.
    svg?.addEventListener("wheel", wheel, { passive: false });
    return () => svg?.removeEventListener("wheel", wheel);
  });

  // ------------------------------------------------------------ actions

  function lock() {
    s.locked = !s.locked;
    s.rename = false;
  }
  function tidyUp() {
    if (!saved) return;
    if (!atlas.arrange("Lined up, close to where you put things", tidy({ ...input, arr: saved }), false)) app.toast("Already lined up");
  }
  function autoLayout() {
    pop = false;
    s.view = null;
    atlas.arrange("The app's own layout. Your items and lines stayed.", null, false);
  }
  const guess = $derived(nodes.filter((n) => n.how === "guess" && !n.own && !isInfra(n.kind) && n.kind !== "phone" && atlas.get(n.via)?.kind === "router"));
  const tip = $derived(!s.locked && !saved && !s.sel && !pop && guess.length >= 4 && !app.project.intelDismissed?.includes("switch") && !atlas.data.items.some((n) => n.kind === "switch"));
  const small = $derived(screen.phone || screen.height !== "regular" || screen.nav === "rail" || (!!s.sel && side));
  const hidden = $derived(atlas.data.items.filter((n) => n.hidden).length);
  const off = $derived(Object.values(s.show).filter((x) => !x).length + (hidden ? 1 : 0));
  const LAYERS: [Layer, string][] = [["net", "Network"], ["web", "Websites"], ["people", "People and files"], ["social", "Accounts and email"], ["company", "Company"]];
  const steps = (n = 0) => `${n} step${n === 1 ? "" : "s"} kept`;

  function key(e: KeyboardEvent) {
    const t = e.target as Element;
    if (app.view !== "intel" || app.depth || s.sheet || app.palette || app.confirmBox || document.querySelector(".sheet-scrim") || /INPUT|SELECT|TEXTAREA/.test(t.tagName)) return;
    if (e.key === "Escape" && pop) return void ((pop = false), e.stopImmediatePropagation());
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const n = t.getAttribute?.("data-n");
    if (n && (e.key === "Enter" || e.key === " ")) return void (e.preventDefault(), atlas.select(s.sel === n ? null : n));
    if (e.key === "f") return fit();
    if (e.key === "e") return lock();
    if (e.key === "+" || e.key === "=") return zoomBy(1.25);
    if (e.key === "-") return zoomBy(0.8);
    if (s.locked) return;
    if (e.key === "g") return void (s.grid = !s.grid);
    if ((e.key === "Delete" || e.key === "Backspace") && s.sel) {
      const x = atlas.get(s.sel);
      if (atlas.conn(s.sel)) atlas.cut();
      else if (x && atlas.canRemove(x)) atlas.remove(x.id);
      else if (x && x.kind !== "internet") atlas.hide(x.id);
      return;
    }
    const step = ({ ArrowLeft: [-GRID, 0], ArrowRight: [GRID, 0], ArrowUp: [0, -GRID], ArrowDown: [0, GRID] } as Record<string, [number, number]>)[e.key], who = n ?? atlas.get(s.sel)?.id;
    if (step && who && L.pos[who]) {
      e.preventDefault();
      const a = freeze(L, saved), p = L.pos[who];
      atlas.arrange(`${atlas.name(who)} moved`, { ...a, n: { ...a.n, [who]: { x: toGrid(p.x + step[0], s.grid), y: toGrid(p.y + step[1], s.grid), m: 1 } } });
    }
  }
  const selItem = $derived<Item | undefined>(atlas.get(s.sel));
  const selLine = $derived(s.locked ? null : lineAt(s.sel)), selConn = $derived(atlas.conn(s.sel));
</script>

<svelte:window onkeydown={key} />

{#snippet end(p: [number, number], k: "s" | "e")}<g class="hd end" data-end={k}><circle class="hit" cx={p[0]} cy={p[1]} r="16" /><circle cx={p[0]} cy={p[1]} r="7.5" /></g>{/snippet}

<div class="mapwrap" class:locked={s.locked}>
  <div class="mtool"><div class="mt-s">
    <button class="btn sm {s.locked ? 'primary' : 'tog on'}" onclick={lock} title={s.locked ? "The map is locked. Unlock it to move and change things (E)" : "Lock the map again (E)"}><Icon name={s.locked ? "lock" : "unlock"} size={15} /> {s.locked ? "Edit map" : "Lock map"}</button>
    {#if !s.locked}
      <button class="btn sm" onclick={() => { s.addFrom = s.addAt = null; s.sheet = "add"; }}><Icon name="plus" size={15} /> Add</button>
      <button class="btn sm" aria-label="Undo" title="Undo (Ctrl+Z). {steps(app.project.mapUndo?.past.length)}, also after you close the app" disabled={!atlas.canUndo} onclick={() => atlas.undo()}><Icon name="undo" size={15} /></button>
      <button class="btn sm" aria-label="Redo" title="Redo (Ctrl+Shift+Z). {steps(app.project.mapUndo?.future.length)}" disabled={!atlas.canRedo} onclick={() => atlas.redo()}><Icon name="redo" size={15} /></button>
      <button class="btn sm tog" class:on={s.grid} aria-pressed={s.grid} title="Snap to grid (G). Hold Alt to place freely once." onclick={() => (s.grid = !s.grid)}><Icon name="grid" size={15} /> Grid {s.grid ? "on" : "off"}</button>
      <button class="btn sm" title="Straighten what you moved, close to where you put it" disabled={!saved} onclick={tidyUp}><Icon name="sparkle" size={15} /> {small ? "Tidy" : "Tidy up"}</button>
      <button class="btn sm" title="Forget where you put things and use the layout the app would choose. Your items and lines stay." disabled={!saved} onclick={autoLayout}><Icon name="reset" size={15} /> {small ? "Auto" : "Auto layout"}</button>
    {/if}
    <span class="grow"></span>
    <label class="searchbox sm"><Icon name="search" size={14} /><input id="map-q" bind:value={s.mq} oninput={() => (s.sel = null)} placeholder="Find on map" aria-label="Find on map" /></label>
    <button class="btn sm" aria-label="Update" title="Finds devices again and adds what's new" disabled={updating()} onclick={updateAll}>{#if updating()}<span class="spinner"></span>{:else}<Icon name="refresh" size={15} />{/if}{small ? "" : updating() ? " Updating" : " Update"}</button>
    <button class="btn sm" aria-label="Export" title="Export" onclick={() => (s.sheet = "export")}><Icon name="download" size={15} /></button>
  </div>
  <button class="btn sm tog" class:on={pop} aria-expanded={pop} onclick={() => (pop = !pop)}><Icon name="layers" size={15} /> Show{#if off}&nbsp;<span class="offn">{off} off</span>{/if}</button></div>
  <div class="mcanvas" bind:clientWidth={w} bind:clientHeight={h}>
    <svg class="mapsvg" class:moving={dragging} role="group" aria-label="Network map" bind:this={svg} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}>
      {#if s.grid && !s.locked}<defs><pattern id="atlas-dots" class="dotpat" width={GRID} height={GRID} patternUnits="userSpaceOnUse" x={-GRID / 2} y={-GRID / 2}><circle cx={GRID / 2} cy={GRID / 2} r="1.1" /></pattern></defs>{/if}
      <g transform="translate({v.x} {v.y}) scale({v.k})">
        {#if s.grid && !s.locked}<rect class="dots" x="-9009" y="-9009" width="18018" height="18018" fill="url(#atlas-dots)" />{/if}
        <MapDraw {L} {nodes} {links} sel={s.sel} {focus} problems={s.problems} allLinks={s.allLinks} drop={wire?.over} />
        {#if !s.locked && !dragging}
          {#if selItem && selItem.kind !== "note" && L.pos[selItem.id]}
            {@const p = L.pos[selItem.id]}
            {#each [[0, -36], [37, 0], [-37, 0]] as [x, y] (x)}<g class="hd pull" data-pull={selItem.id}><circle class="hit" cx={p.x + x} cy={p.y + y} r="15" /><circle cx={p.x + x} cy={p.y + y} r="7.5" /><path d="M{p.x + x - 3.5} {p.y + y}h7M{p.x + x} {p.y + y - 3.5}v7" /></g>{/each}
          {:else if selLine && selConn}
            {@const by = selLine.m[1] + (selConn.link ? 27 : 0)}
            {@render end(selLine.s, "s")}{#if !selConn.box}{@render end(selLine.e, "e")}{/if}
            <g class="hd bin" data-bin="1" role="button" tabindex="-1" aria-label="Delete this line"><title>Delete this line</title><circle class="hit" cx={selLine.m[0]} cy={by} r="18" /><circle cx={selLine.m[0]} cy={by} r="13" /><path transform="translate({selLine.m[0] - 8.4} {by - 8.4}) scale(.7)" d={PATHS.trash} /></g>
          {/if}
        {/if}
        {#if wire}<path class="wire" d="M{wire.from.join(' ')}L{wire.to.join(' ')}" />{/if}
      </g>
    </svg>
    {#if !listed(atlas.data).some((n) => L.pos[n.id])}<div class="empty tallbox"><strong>Nothing to show</strong><span>Everything is turned off under Show, or hidden.</span></div>{/if}
    {#if pop}
      <div class="mpop card" role="group" aria-label="What to show">
        {#each LAYERS as [k, l] (k)}<label class="opt"><span class="txt"><strong>{l}</strong></span><input class="switch" type="checkbox" bind:checked={s.show[k]} onchange={() => (s.sel = null)} /></label>{/each}
        <label class="opt"><span class="txt"><strong>Problems</strong></span><input class="switch" type="checkbox" bind:checked={s.problems} /></label>
        <label class="opt"><span class="txt"><strong>All connections</strong><span class="sub">Not only those of the selected item</span></span><input class="switch" type="checkbox" bind:checked={s.allLinks} /></label>
        <label class="opt"><span class="txt"><strong>Group devices</strong></span><select class="sort" value={s.group} onchange={(e) => { s.group = e.currentTarget.value as typeof s.group; s.view = null; s.sel = null; }}><option value="kind">By type</option><option value="room">By room</option></select></label>
        {#if hidden}<button class="btn sm" onclick={() => atlas.unhideAll()}><Icon name="eye" size={15} /> Show {hidden} hidden item{hidden > 1 ? "s" : ""}</button>{/if}
      </div>
    {/if}
    {#if tip}<div class="mtip card"><Icon name="ethernet" /><span class="grow"><strong>Is there a switch here?</strong> {guess.length} devices may share one.</span><button class="btn sm primary" onclick={() => atlas.addSwitch(guess[0].via!)}>Add it</button><button class="icon-btn" aria-label="No switch" onclick={() => atlas.dismiss("switch", "No switch")}><Icon name="close" size={16} /></button></div>{/if}
    <div class="mzoom"><button aria-label="Zoom out" onclick={() => zoomBy(0.8)}><Icon name="minus" size={15} /></button><button title="Fit everything (F)" aria-label="Fit everything" onclick={fit}>{Math.round(v.k * 100)}%</button><button aria-label="Zoom in" onclick={() => zoomBy(1.25)}><Icon name="plus" size={15} /></button></div>
    <button class="mkey" title="What these mean, and what to check" onclick={() => atlas.open({ k: "check" })}><span class="how sure">Confirmed</span><span class="how guess">Assumed</span><span class="how sure own">Set by you</span></button>
    {#if sheet}<aside class="msheet" aria-label="Details"><Details /></aside>{/if}
  </div>
</div>
