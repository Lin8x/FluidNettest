<script lang="ts">
  // The Intel graph: entities as nodes, links as lines (solid verified, dashed inferred, red when
  // they contradict another fact), shown as of a month. Drag nodes, drag the background to pan,
  // zoom with the buttons or the wheel. Positions are saved on the entity once moved.
  import * as I from "../../core/intel";
  import { app } from "../state.svelte";
  import { intel } from "../intel.svelte";
  import Icon, { PATHS } from "./Icon.svelte";

  let { asOfMonth, typeFilter = "", showInferred = true, query = "" }: { asOfMonth: string; typeFilter?: string; showInferred?: boolean; query?: string } = $props();

  const p = $derived(app.project);
  const view = $derived(I.asOf(p, asOfMonth));
  const ents = $derived(view.ents.filter((e) => (!typeFilter || e.type === typeFilter) && (showInferred || e.verified)));
  const ids = $derived(new Set(ents.map((e) => e.id)));
  const links = $derived(view.links.filter((l) => ids.has(l.a) && ids.has(l.b) && (showInferred || l.verified)));
  const conflicted = $derived(new Set(I.contradictions(p).flatMap((c) => c.links)));
  const flagged = $derived(new Set(I.suggestions(p).map((s) => s.entity)));

  // Layout: a small force simulation for entities that haven't been placed yet.
  let pos = $state<Record<string, { x: number; y: number }>>({});
  $effect(() => {
    const all = p.intelEntities ?? [];
    const missing = all.filter((e) => e.x === undefined && !pos[e.id]);
    if (!missing.length) return;
    const P: Record<string, { x: number; y: number; vx: number; vy: number; fixed: boolean }> = {};
    all.forEach((e, i) => {
      const placed = e.x !== undefined ? { x: e.x, y: e.y! } : pos[e.id];
      const a = i * 2.39996;
      const r = 40 + 18 * Math.sqrt(i);
      P[e.id] = placed ? { ...placed, vx: 0, vy: 0, fixed: true } : { x: 520 + r * Math.cos(a), y: 320 + r * Math.sin(a), vx: 0, vy: 0, fixed: false };
    });
    const L = (p.intelLinks ?? []).filter((l) => P[l.a] && P[l.b]);
    const list = Object.values(P);
    for (let it = 0; it < 260; it++) {
      const cool = 1 - it / 260;
      for (let i = 0; i < list.length; i++)
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i], b = list[j];
          let dx = a.x - b.x, dy = a.y - b.y;
          const d2 = Math.max(dx * dx + dy * dy, 100);
          const f = 9000 / d2;
          dx *= f / Math.sqrt(d2);
          dy *= f / Math.sqrt(d2);
          a.vx += dx; a.vy += dy; b.vx -= dx; b.vy -= dy;
        }
      for (const l of L) {
        const a = P[l.a], b = P[l.b];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const f = (d - 150) * 0.04;
        a.vx += (dx / d) * f; a.vy += (dy / d) * f; b.vx -= (dx / d) * f; b.vy -= (dy / d) * f;
      }
      for (const n of list) {
        n.vx += (520 - n.x) * 0.004;
        n.vy += (320 - n.y) * 0.004;
        if (!n.fixed) {
          n.x += Math.max(-30, Math.min(30, n.vx * cool));
          n.y += Math.max(-30, Math.min(30, n.vy * cool));
        }
        n.vx = n.vy = 0;
      }
    }
    const next = { ...pos };
    for (const e of missing) next[e.id] = { x: Math.round(P[e.id].x), y: Math.round(P[e.id].y) };
    pos = next;
  });
  const at = (e: I.IntelEntity) => (e.x !== undefined ? { x: e.x, y: e.y! } : (pos[e.id] ?? { x: 520, y: 320 }));
  const byId = $derived(new Map(ents.map((e) => [e.id, e])));

  let vb = $state({ x: 0, y: 0, w: 1040, h: 640 });
  export function fit() {
    const pts = ents.map(at);
    if (!pts.length) return void (vb = { x: 0, y: 0, w: 1040, h: 640 });
    const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y);
    const [x0, x1, y0, y1] = [Math.min(...xs) - 80, Math.max(...xs) + 80, Math.min(...ys) - 60, Math.max(...ys) + 80];
    vb = { x: x0, y: y0, w: Math.max(760, x1 - x0), h: Math.max(480, y1 - y0) };
  }
  export function zoom(z: number) {
    const cx = vb.x + vb.w / 2, cy = vb.y + vb.h / 2;
    vb = { w: vb.w * z, h: vb.h * z, x: cx - (vb.w * z) / 2, y: cy - (vb.h * z) / 2 };
  }
  let fitted = false;
  $effect(() => {
    if (!fitted && ents.length && Object.keys(pos).length) {
      fitted = true;
      fit();
    }
  });

  let svg = $state<SVGSVGElement>();
  let drag: null | { id?: string; dx: number; dy: number; sx: number; sy: number; vb: typeof vb; moved: boolean } = null;
  const toSvg = (x: number, y: number) => {
    const pt = svg!.createSVGPoint();
    pt.x = x;
    pt.y = y;
    return pt.matrixTransform(svg!.getScreenCTM()!.inverse());
  };
  function down(ev: PointerEvent) {
    const g = (ev.target as Element).closest("[data-node]") as HTMLElement | null;
    const q = toSvg(ev.clientX, ev.clientY);
    const id = g?.dataset.node;
    const e = id ? byId.get(id) : undefined;
    drag = { id, dx: e ? q.x - at(e).x : 0, dy: e ? q.y - at(e).y : 0, sx: ev.clientX, sy: ev.clientY, vb: { ...vb }, moved: false };
    svg!.setPointerCapture(ev.pointerId);
  }
  function move(ev: PointerEvent) {
    if (!drag) return;
    if (Math.abs(ev.clientX - drag.sx) + Math.abs(ev.clientY - drag.sy) > 4) drag.moved = true;
    if (!drag.moved) return;
    if (drag.id) {
      const e = byId.get(drag.id)!;
      const q = toSvg(ev.clientX, ev.clientY);
      e.x = Math.round(q.x - drag.dx);
      e.y = Math.round(q.y - drag.dy);
    } else {
      const s = drag.vb.w / (svg!.clientWidth || 1);
      vb = { ...vb, x: drag.vb.x - (ev.clientX - drag.sx) * s, y: drag.vb.y - (ev.clientY - drag.sy) * s };
    }
  }
  function up() {
    if (!drag) return;
    if (!drag.moved && drag.id) intel.open(drag.id);
    else if (!drag.moved) intel.open(null);
    else if (drag.id) app.touch();
    drag = null;
  }
  function wheel(ev: WheelEvent) {
    if (!ev.ctrlKey && !ev.metaKey) return;
    ev.preventDefault();
    zoom(ev.deltaY > 0 ? 1.1 : 0.9);
  }
  const q = $derived(query.trim().toLowerCase());
  const match = (e: I.IntelEntity) => !q || `${e.label} ${e.sub ?? ""}`.toLowerCase().includes(q);
  const short = (s: string) => (s.length > 26 ? s.slice(0, 25) + "…" : s);
</script>

<div class="wrap">
  <svg bind:this={svg} class="graph" viewBox="{vb.x} {vb.y} {vb.w} {vb.h}" role="application" aria-label="Relationship graph" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onwheel={wheel}>
    {#each links as l (l.id)}
      {@const a = byId.get(l.a)!}
      {@const b = byId.get(l.b)!}
      {@const hl = l.a === intel.sel || l.b === intel.sel}
      <line class="e" class:inf={!l.verified} class:old={l.ended} class:hl class:bad={conflicted.has(l.id)} x1={at(a).x} y1={at(a).y} x2={at(b).x} y2={at(b).y} />
      {#if hl}<text class="el" x={(at(a).x + at(b).x) / 2} y={(at(a).y + at(b).y) / 2 - 3}>{l.label}{l.until ? ` (to ${l.until})` : ""}</text>{/if}
    {/each}
    {#each ents as e (e.id)}
      <g class="n t-{e.type}" class:sel={e.id === intel.sel} class:oos={e.scope === "out" || e.scope === "pout"} class:dim={!match(e)} data-node={e.id} transform="translate({at(e).x},{at(e).y})" tabindex="0" role="button" aria-label="{I.TYPE_INFO[e.type].label}: {e.label}" onkeydown={(ev) => (ev.key === "Enter" || ev.key === " ") && intel.open(e.id)}>
        {#if flagged.has(e.id)}<circle class="ring" r="26" />{/if}
        <circle class="b" r="20" />
        <path transform="translate(-10,-10) scale(.833)" d={PATHS[I.TYPE_INFO[e.type].icon]} />
        <text y="36">{short(e.label)}</text>
        {#if e.sub}<text class="s" y="48">{short(e.sub)}</text>{/if}
      </g>
    {/each}
  </svg>
  <div class="zoom">
    <button class="btn icon" aria-label="Zoom in" onclick={() => zoom(0.8)}><Icon name="plus" /></button>
    <button class="btn icon" aria-label="Zoom out" onclick={() => zoom(1.25)}><Icon name="minus" /></button>
    <button class="btn icon" aria-label="Fit" onclick={fit}><Icon name="fit" /></button>
  </div>
  <div class="legend muted small">
    <span><i></i> Verified</span><span><i class="d"></i> Inferred</span><span><i class="r"></i> Contradiction</span><span><b class="ring2"></b> Possible finding</span><span><b class="oos2"></b> Outside scope</span>
  </div>
</div>

<style>
  .wrap { position: relative; flex: 1; min-height: 320px; display: flex; }
  .graph { flex: 1; width: 100%; height: 100%; min-height: 320px; background: var(--elevated, var(--card)); border-radius: 12px; touch-action: none; cursor: grab; user-select: none; }
  .e { stroke: var(--tertiary, #999); stroke-width: 1.4; }
  .e.inf { stroke-dasharray: 5 4; }
  .e.old { opacity: 0.35; }
  .e.hl { stroke: var(--accent); stroke-width: 2.4; }
  .e.bad { stroke: var(--red, #ff3b30); }
  .el { font-size: 9px; fill: var(--secondary); text-anchor: middle; paint-order: stroke; stroke: var(--elevated, #fff); stroke-width: 3px; }
  .n { cursor: pointer; outline: none; }
  .n .b { fill: var(--elevated, #fff); stroke: var(--tc); stroke-width: 2; }
  .n.sel .b, .n:focus-visible .b { stroke-width: 4; }
  .n path { fill: none; stroke: var(--tc); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  .n.oos { opacity: 0.7; }
  .n.oos .b { stroke: var(--gray, #8e8e93); stroke-dasharray: 3 3; }
  .n.oos path { stroke: var(--gray, #8e8e93); }
  .n.dim { opacity: 0.18; }
  .n text { font-size: 11px; fill: var(--label); text-anchor: middle; paint-order: stroke; stroke: var(--elevated, #fff); stroke-width: 3px; }
  .n text.s { font-size: 9.5px; fill: var(--secondary); }
  .ring { fill: none; stroke: var(--red, #ff3b30); stroke-width: 2; }
  .zoom { position: absolute; right: 10px; bottom: 10px; display: flex; flex-direction: column; gap: 4px; }
  .legend { position: absolute; left: 10px; bottom: 10px; display: flex; flex-wrap: wrap; gap: 4px 10px; background: color-mix(in srgb, var(--elevated, #fff) 92%, transparent); padding: 6px 10px; border-radius: 10px; max-width: calc(100% - 80px); }
  .legend span { display: inline-flex; align-items: center; gap: 5px; }
  .legend i { width: 20px; border-top: 1.6px solid var(--tertiary, #999); }
  .legend i.d { border-top-style: dashed; }
  .legend i.r { border-top-color: var(--red, #ff3b30); }
  .legend b { width: 10px; height: 10px; border-radius: 50%; border: 1.6px solid var(--red, #ff3b30); }
  .legend b.oos2 { border: 1.6px dashed var(--gray, #8e8e93); }
  :global(.t-org) { --tc: #007aff; } :global(.t-person) { --tc: #af52de; } :global(.t-account) { --tc: #ff2d55; } :global(.t-email) { --tc: #ff9500; }
  :global(.t-domain) { --tc: #30b0c7; } :global(.t-ip) { --tc: #5856d6; } :global(.t-cert) { --tc: #34c759; } :global(.t-vehicle) { --tc: #a2845e; }
  :global(.t-interest) { --tc: #b8860b; } :global(.t-doc) { --tc: #8e8e93; } :global(.t-place) { --tc: #ff6b00; } :global(.t-tech) { --tc: #00a6a6; }
  :global(.t-exposure) { --tc: #ff3b30; } :global(.t-note) { --tc: #8e8e93; }
</style>
