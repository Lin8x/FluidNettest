<script lang="ts">
  // Ruler: measure from a photo. Put something of known size in the shot (a card, a sheet of
  // paper, a door), mark its ends, then measure anything on the same flat surface. The iPhone app
  // measures live with the camera (ARKit) instead.
  import { app } from "../state.svelte";
  import { session } from "../kept.svelte";
  import { newId, type MeasureRec } from "../../core/wifi";
  import Icon from "../components/Icon.svelte";

  const REFS: [string, string, number][] = [
    ["card", "Bank card, long side (85.6 mm)", 0.0856],
    ["a4", "A4 paper, long side (297 mm)", 0.297],
    ["letter", "US Letter, long side (11 in)", 0.2794],
    ["door-w", "Interior door, width (about 0.8 m)", 0.8],
    ["door-h", "Interior door, height (about 2.03 m)", 2.03],
    ["tile", "Floor tile (30 cm)", 0.3],
    ["custom", "Something else…", 0],
  ];
  type Mode = "distance" | "path" | "area" | "height";
  interface Shape { id: string; mode: Mode; pts: { x: number; y: number }[]; done: boolean }

  const kept = session(app.projectId, "ruler", () => ({
    img: null as { url: string; w: number; h: number } | null,
    refKind: "card",
    custom: 1,
    ref: [] as { x: number; y: number }[],
    mode: "distance" as Mode,
    shapes: [] as Shape[],
  }));
  let svg = $state<SVGSVGElement>();

  const refLen = $derived(kept.refKind === "custom" ? Number(kept.custom) || 0 : REFS.find((r) => r[0] === kept.refKind)![2]);
  const pxPerM = $derived(kept.ref.length === 2 && refLen > 0 ? Math.hypot(kept.ref[1].x - kept.ref[0].x, kept.ref[1].y - kept.ref[0].y) / refLen : 0);
  const step = $derived(!kept.img ? "photo" : kept.ref.length < 2 ? "ref" : "measure");
  const r = $derived(kept.img ? Math.max(kept.img.w, kept.img.h) / 140 : 4);
  const saved = $derived(app.project.measurements ?? []);

  async function pick(e: Event) {
    const f = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    const i = new Image();
    i.onload = () => {
      kept.img = { url, w: i.naturalWidth, h: i.naturalHeight };
      kept.ref = [];
      kept.shapes = [];
    };
    i.onerror = () => app.toast("That file isn't an image this device can open.", "error");
    i.src = url;
  }
  function at(e: PointerEvent) {
    const m = svg?.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }
  function tap(e: PointerEvent) {
    const p = at(e);
    if (!p) return;
    if (step === "ref") {
      kept.ref = kept.ref.length >= 2 ? [p] : [...kept.ref, p];
      return;
    }
    const cur = kept.shapes[kept.shapes.length - 1];
    if (!cur || cur.done) {
      kept.shapes = [...kept.shapes, { id: newId(), mode: kept.mode, pts: [p], done: false }];
      return;
    }
    cur.pts.push(p);
    if ((cur.mode === "distance" || cur.mode === "height") && cur.pts.length === 2) cur.done = true;
    kept.shapes = [...kept.shapes];
  }
  function finish() {
    const cur = kept.shapes[kept.shapes.length - 1];
    if (!cur || cur.done) return;
    if (cur.pts.length < (cur.mode === "area" ? 3 : 2)) kept.shapes = kept.shapes.slice(0, -1);
    else cur.done = true;
    kept.shapes = [...kept.shapes];
  }
  const len = (pts: { x: number; y: number }[], closed = false) => {
    let s = 0;
    for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (closed && pts.length > 2) s += Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y);
    return s / pxPerM;
  };
  const area = (pts: { x: number; y: number }[]) => Math.abs(pts.reduce((a, p, i) => { const q = pts[(i + 1) % pts.length]; return a + p.x * q.y - q.x * p.y; }, 0) / 2) / (pxPerM * pxPerM);
  const value = (s: Shape) => (s.mode === "area" ? area(s.pts) : len(s.pts));
  const show = (s: Shape) => (s.mode === "area" ? `${value(s).toFixed(2)} m² (edge ${len(s.pts, true).toFixed(2)} m)` : fmtLen(value(s)));
  function fmtLen(m: number) {
    return m < 1 ? `${(m * 100).toFixed(1)} cm` : `${m.toFixed(2)} m`;
  }
  async function save(s: Shape) {
    const name = await app.ask("Name this measurement", "For example Kitchen wall, or Office, door to window.");
    if (name === null) return;
    const rec: MeasureRec = { id: newId(), name: name || `${s.mode[0].toUpperCase()}${s.mode.slice(1)} ${saved.length + 1}`, kind: s.mode, value: value(s), time: Date.now(), note: "From a photo" };
    app.project.measurements = [rec, ...(app.project.measurements ?? [])];
    app.touch();
    app.toast("Saved to the project", "success");
  }
  function remove(id: string) {
    app.project.measurements = (app.project.measurements ?? []).filter((m) => m.id !== id);
    app.touch();
  }
  const fmtRec = (m: MeasureRec) => (m.kind === "area" ? `${m.value.toFixed(2)} m²` : fmtLen(m.value));
</script>

<p class="muted">Measure distances, heights, paths and room areas from a photo. Put something of known size in the shot, on the same wall or floor as what you measure, and take the photo straight on. On iPhone, the app measures live with the camera instead.</p>

<div class="toolbar-row">
  <label class="btn primary"><Icon name="camera" size={16} /> {kept.img ? "Another photo" : "Take or pick a photo"}<input type="file" accept="image/*" capture="environment" hidden onchange={pick} /></label>
  {#if kept.img}
    <select class="field" bind:value={kept.refKind} aria-label="Reference" onchange={() => (kept.ref = [])}>{#each REFS as [id, label] (id)}<option value={id}>{label}</option>{/each}</select>
    {#if kept.refKind === "custom"}<label class="muted">Length (m) <input class="field" type="number" min="0.01" step="0.01" style="width:90px" bind:value={kept.custom} /></label>{/if}
  {/if}
</div>
{#if kept.img}
  {#if step === "measure"}
    <div class="toolbar-row">
      <div class="segmented" role="tablist" aria-label="Measure">
        {#each [["distance", "ruler", "Distance"], ["height", "height", "Height"], ["path", "path", "Path"], ["area", "area", "Room"]] as [id, icon, label] (id)}
          <button role="tab" aria-selected={kept.mode === id} class:on={kept.mode === id} onclick={() => { finish(); kept.mode = id as Mode; }}><Icon name={icon} size={14} /> {label}</button>
        {/each}
      </div>
      {#if kept.shapes.length && !kept.shapes[kept.shapes.length - 1].done}<button class="btn sm" onclick={finish}>Done</button>{/if}
      <button class="btn sm" onclick={() => (kept.ref = [])}>Mark the reference again</button>
    </div>
  {/if}
  <p class="hint">{step === "ref" ? `Tap both ends of the ${REFS.find((x) => x[0] === kept.refKind)![1].split(",")[0].toLowerCase()}.` : kept.mode === "path" || kept.mode === "area" ? "Tap each corner, then Done." : "Tap both ends."}</p>
  <div class="photo">
    <svg bind:this={svg} viewBox="0 0 {kept.img.w} {kept.img.h}" onpointerup={tap} role="application" aria-label="Photo to measure">
      <image href={kept.img.url} x="0" y="0" width={kept.img.w} height={kept.img.h} />
      {#if kept.ref.length}<polyline points={kept.ref.map((p) => `${p.x},${p.y}`).join(" ")} class="ref" stroke-width={r * 0.6} />{#each kept.ref as p, i (i)}<circle cx={p.x} cy={p.y} r={r} class="refpt" />{/each}{/if}
      {#each kept.shapes as s (s.id)}
        {#if s.mode === "area" && s.pts.length > 2}<polygon points={s.pts.map((p) => `${p.x},${p.y}`).join(" ")} class="area" stroke-width={r * 0.5} />{:else}<polyline points={s.pts.map((p) => `${p.x},${p.y}`).join(" ")} class="line" stroke-width={r * 0.5} />{/if}
        {#each s.pts as p, i (i)}<circle cx={p.x} cy={p.y} r={r * 0.8} class="pt" />{/each}
        {#if s.pts.length > 1 && pxPerM}
          {@const c = s.pts.reduce((a, p) => ({ x: a.x + p.x / s.pts.length, y: a.y + p.y / s.pts.length }), { x: 0, y: 0 })}
          <text x={c.x} y={c.y - r * 2} font-size={r * 3.5} text-anchor="middle" class="lbl">{show(s)}</text>
        {/if}
      {/each}
    </svg>
  </div>
  {#if kept.shapes.some((s) => s.done)}
    <div class="card flush">
      {#each kept.shapes.filter((s) => s.done) as s (s.id)}
        <div class="list-row"><Icon name={s.mode === "area" ? "area" : s.mode === "path" ? "path" : s.mode === "height" ? "height" : "ruler"} size={16} /><span class="grow">{show(s)}</span><button class="btn sm" onclick={() => save(s)}>Save</button><button class="btn sm" aria-label="Remove" onclick={() => (kept.shapes = kept.shapes.filter((x) => x.id !== s.id))}><Icon name="close" size={14} /></button></div>
      {/each}
    </div>
    <p class="muted small">Accuracy is a few percent when the reference and what you measure are on the same flat surface, facing the camera.</p>
  {/if}
{/if}

<h2>Saved in this project</h2>
<div class="card flush">
  {#each saved as m (m.id)}
    <div class="list-row"><Icon name={m.kind === "area" ? "area" : m.kind === "path" ? "path" : m.kind === "height" ? "height" : "ruler"} size={16} /><span class="grow">{m.name}<br /><span class="small muted">{new Date(m.time).toLocaleDateString()}{m.note ? ` · ${m.note}` : ""}</span></span><strong class="mono">{fmtRec(m)}</strong><button class="btn sm" aria-label="Delete" onclick={() => remove(m.id)}><Icon name="trash" size={14} /></button></div>
  {:else}<div class="empty small">Nothing saved yet. Saved measurements sync with the project and can set a floor plan's scale.</div>{/each}
</div>

<style>
  .photo { border-radius: 10px; overflow: hidden; background: #000; }
  svg { display: block; width: 100%; height: auto; max-height: 70vh; touch-action: manipulation; cursor: crosshair; }
  .ref { stroke: #ff9f0a; fill: none; }
  .refpt { fill: #ff9f0a; stroke: #fff; stroke-width: 1; }
  .line { stroke: #0a84ff; fill: none; }
  .area { stroke: #0a84ff; fill: rgba(10, 132, 255, 0.2); }
  .pt { fill: #0a84ff; stroke: #fff; stroke-width: 1; }
  .lbl { fill: #fff; font-weight: 700; paint-order: stroke; stroke: rgba(0, 0, 0, 0.75); stroke-width: 3px; }
  .hint { margin: 0; font-size: 13px; color: var(--secondary); }
  .flush { padding: 0; }
  label.btn { cursor: pointer; }
</style>
