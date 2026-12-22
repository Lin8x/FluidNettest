<script lang="ts">
  // A floor plan in metres, with a heatmap and what's on it (walls, access points, survey points).
  // Tap or click gives the spot in metres; access points can be dragged; zoom with the buttons,
  // the mouse wheel with Ctrl/⌘, or two fingers.
  import type { PlanAp, SurveyPoint, Wall, WifiFloor } from "../../core/wifi";
  import { MATERIALS } from "../../core/wifi";
  import Icon from "./Icon.svelte";

  interface Props {
    floor: WifiFloor;
    /** A heatmap image (data: URL) stretched over the floor. */
    heat?: string | null;
    points?: SurveyPoint[];
    aps?: PlanAp[];
    walls?: Wall[];
    /** The point or access point picked. */
    selected?: string | null;
    /** A line being drawn (wall or scale). */
    draft?: { x1: number; y1: number; x2: number; y2: number } | null;
    /** Spot being measured right now. */
    busyAt?: { x: number; y: number } | null;
    /** A walked path. */
    path?: { x: number; y: number }[];
    /** A place to point out (an issue). */
    mark?: { x: number; y: number } | null;
    cursor?: string;
    label?: string;
    ontap?: (x: number, y: number) => void;
    onmove?: (x: number, y: number) => void;
    onpick?: (id: string, kind: "point" | "ap" | "wall") => void;
    ondrag?: (id: string, x: number, y: number) => void;
  }
  let { floor, heat = null, points = [], aps = [], walls = [], selected = null, draft = null, busyAt = null, path = [], mark = null, cursor = "crosshair", label = "Floor plan", ontap, onmove, onpick, ondrag }: Props = $props();

  let zoom = $state(1);
  let svg = $state<SVGSVGElement>();
  let dragging: string | null = null;
  let moved = false;
  const pinch = new Map<number, { x: number; y: number }>();
  let pinchStart = 0;
  let zoomStart = 1;

  const r = $derived(Math.max(floor.w, floor.h) / 90);
  const at = (e: PointerEvent | MouseEvent) => {
    const m = svg?.getScreenCTM();
    if (!svg || !m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: Math.max(0, Math.min(floor.w, p.x)), y: Math.max(0, Math.min(floor.h, p.y)) };
  };
  function down(e: PointerEvent) {
    pinch.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.size === 2) {
      const [a, b] = [...pinch.values()];
      pinchStart = Math.hypot(a.x - b.x, a.y - b.y);
      zoomStart = zoom;
      dragging = null;
      return;
    }
    const t = (e.target as Element).closest("[data-id]") as HTMLElement | null;
    moved = false;
    if (t && t.dataset.kind === "ap" && ondrag) {
      dragging = t.dataset.id!;
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    }
  }
  function move(e: PointerEvent) {
    if (pinch.has(e.pointerId)) pinch.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.size === 2) {
      const [a, b] = [...pinch.values()];
      zoom = Math.max(1, Math.min(6, (zoomStart * Math.hypot(a.x - b.x, a.y - b.y)) / Math.max(1, pinchStart)));
      return;
    }
    const p = at(e);
    if (!p) return;
    if (dragging) {
      moved = true;
      ondrag?.(dragging, p.x, p.y);
    } else onmove?.(p.x, p.y);
  }
  function up(e: PointerEvent) {
    const wasPinch = pinch.size === 2;
    pinch.delete(e.pointerId);
    if (wasPinch) return;
    const id = dragging;
    dragging = null;
    if (id && moved) return;
    const t = (e.target as Element).closest("[data-id]") as HTMLElement | null;
    if (t && onpick) return onpick(t.dataset.id!, t.dataset.kind as "point" | "ap" | "wall");
    const p = at(e);
    if (p) ontap?.(p.x, p.y);
  }
  function wheel(e: WheelEvent) {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    zoom = Math.max(1, Math.min(6, zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
  }
  const grid = $derived.by(() => {
    const step = floor.w > 60 ? 10 : floor.w > 25 ? 5 : 1;
    const xs: number[] = [];
    const ys: number[] = [];
    for (let x = step; x < floor.w; x += step) xs.push(x);
    for (let y = step; y < floor.h; y += step) ys.push(y);
    return { xs, ys, step };
  });
  const wallColor = (m: string) => ({ glass: "#5ac8fa", wood: "#a2845e", concrete: "#636366", metal: "#3a3a3c", lead: "#8e44ad", brick: "#b5523b", outer: "#48484a" })[m] ?? "#8e8e93";
</script>

<div class="mapwrap">
  <div class="scroller" onwheel={wheel}>
    <div class="zoomed" style="width:{zoom * 100}%">
      <svg
        bind:this={svg}
        viewBox="0 0 {floor.w} {floor.h}"
        role="application"
        aria-label={label}
        style="cursor:{cursor}; aspect-ratio:{floor.w} / {floor.h}"
        onpointerdown={down}
        onpointermove={move}
        onpointerup={up}
        onpointercancel={(e) => { pinch.delete(e.pointerId); dragging = null; }}
      >
        <rect x="0" y="0" width={floor.w} height={floor.h} class="paper" />
        {#if floor.image}
          <image href={floor.image} x="0" y="0" width={floor.w} height={floor.h} preserveAspectRatio="none" />
        {:else}
          {#each grid.xs as x (x)}<line class="grid" x1={x} y1="0" x2={x} y2={floor.h} />{/each}
          {#each grid.ys as y (y)}<line class="grid" x1="0" y1={y} x2={floor.w} y2={y} />{/each}
        {/if}
        {#if heat}<image href={heat} x="0" y="0" width={floor.w} height={floor.h} preserveAspectRatio="none" class="heat" />{/if}
        {#each walls as w (w.id)}
          <line x1={w.x1} y1={w.y1} x2={w.x2} y2={w.y2} stroke={wallColor(w.m)} stroke-width={r * (w.id === selected ? 1.4 : 0.9)} stroke-linecap="round" data-id={w.id} data-kind="wall" class="wall" class:sel={w.id === selected}><title>{MATERIALS[w.m]?.name}</title></line>
        {/each}
        {#if draft}<line x1={draft.x1} y1={draft.y1} x2={draft.x2} y2={draft.y2} class="draft" stroke-width={r * 0.7} />{/if}
        {#if path.length > 1}<polyline points={path.map((p) => `${p.x},${p.y}`).join(" ")} class="path" stroke-width={r * 0.5} />{/if}
        {#each points as p, i (p.id)}
          <g data-id={p.id} data-kind="point" class="pt" class:sel={p.id === selected}>
            <circle cx={p.x} cy={p.y} r={r * (p.id === selected ? 1.5 : 1)} />
            {#if p.speed}<circle cx={p.x} cy={p.y} r={r * 0.4} class="sp" />{/if}
            <title>Point {i + 1}</title>
          </g>
        {/each}
        {#each aps as a (a.id)}
          <g data-id={a.id} data-kind="ap" class="ap" class:sel={a.id === selected} transform="translate({a.x} {a.y})">
            <circle r={r * 2.2} />
            <path d="M{-r} {-r * 0.1}a{r * 1.4} {r * 1.4} 0 0 1 {r * 2} 0M{-r * 0.5} {r * 0.5}a{r * 0.7} {r * 0.7} 0 0 1 {r} 0" fill="none" stroke-width={r * 0.35} />
            <text y={r * 4.2} font-size={r * 2.2} text-anchor="middle">{a.label}</text>
          </g>
        {/each}
        {#if busyAt}<circle cx={busyAt.x} cy={busyAt.y} r={r * 2} class="busy" stroke-width={r * 0.5} />{/if}
        {#if mark}<circle cx={mark.x} cy={mark.y} r={r * 4} class="mark" stroke-width={r * 0.5} />{/if}
      </svg>
    </div>
  </div>
  <div class="zoom">
    <button class="zbtn" aria-label="Zoom in" onclick={() => (zoom = Math.min(6, zoom * 1.4))}><Icon name="plus" size={18} /></button>
    <button class="zbtn" aria-label="Zoom out" disabled={zoom <= 1} onclick={() => (zoom = Math.max(1, zoom / 1.4))}><Icon name="minus" size={18} /></button>
  </div>
  <span class="scale">{floor.w.toFixed(1)} × {floor.h.toFixed(1)} m</span>
</div>

<style>
  .mapwrap { position: relative; border-radius: var(--r-md, 10px); overflow: hidden; background: var(--elevated); box-shadow: var(--shadow-sm); }
  .scroller { overflow: auto; max-height: min(70vh, calc(var(--vvh, 100vh) - 220px)); overscroll-behavior: contain; }
  .zoomed { min-width: 100%; }
  svg { display: block; width: 100%; height: auto; touch-action: pan-x pan-y; user-select: none; -webkit-user-select: none; }
  .paper { fill: #fff; }
  :global([data-theme="dark"]) .paper { fill: #e9e9ee; }
  .grid { stroke: #d1d1d6; stroke-width: 0.03; }
  .heat { opacity: 0.85; image-rendering: auto; }
  .wall { cursor: pointer; }
  .wall.sel { filter: drop-shadow(0 0 0.15px #0a84ff); }
  .draft { stroke: #0a84ff; stroke-dasharray: 0.4 0.3; }
  .path { fill: none; stroke: #0a84ff; opacity: 0.6; }
  .pt circle { fill: #1c1c1e; stroke: #fff; stroke-width: 0.06; cursor: pointer; }
  .pt .sp { fill: #fff; stroke: none; }
  .pt.sel circle:first-child { fill: #0a84ff; }
  .ap circle { fill: #0a84ff; stroke: #fff; stroke-width: 0.1; }
  .ap path { stroke: #fff; }
  .ap text { fill: #1c1c1e; font-weight: 600; paint-order: stroke; stroke: #fff; stroke-width: 0.15; }
  .ap.sel circle { fill: #ff9f0a; }
  .ap { cursor: grab; }
  .busy { fill: none; stroke: #0a84ff; animation: pulse 1s ease-in-out infinite; }
  .mark { fill: none; stroke: #ff3b30; stroke-dasharray: 0.5 0.3; }
  @keyframes pulse { 50% { opacity: 0.3; } }
  .zoom { position: absolute; right: 8px; top: 8px; display: flex; flex-direction: column; gap: 4px; }
  .zbtn { width: 34px; height: 34px; border-radius: 9px; border: 0; background: var(--elevated); color: var(--label); box-shadow: var(--shadow-sm); display: grid; place-items: center; cursor: pointer; }
  .zbtn:disabled { opacity: 0.4; }
  .scale { position: absolute; left: 8px; bottom: 8px; font-size: 11px; padding: 2px 6px; border-radius: 6px; background: color-mix(in srgb, var(--elevated) 85%, transparent); color: var(--secondary); }
  @media (prefers-reduced-motion: reduce) { .busy { animation: none; } }
</style>
