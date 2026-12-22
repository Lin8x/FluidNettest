// Turns a heatmap grid into an image the floor plan can show (and a report can embed).
import { colorFor, gridSize, meets, rampAt, RAMP_DIFF, type Cell, type Viz, type WifiFloor } from "../core/wifi";

export interface HeatOpts {
  colorBlind?: boolean;
  /** Only colour the places that miss the threshold. */
  onlyBad?: boolean;
  threshold?: number;
}

function toUrl(gw: number, gh: number, fill: (k: number) => [number[], number]): string {
  const c = document.createElement("canvas");
  c.width = gw;
  c.height = gh;
  const ctx = c.getContext("2d");
  if (!ctx) return "";
  const img = ctx.createImageData(gw, gh);
  for (let k = 0; k < gw * gh; k++) {
    const [rgb, a] = fill(k);
    img.data[k * 4] = rgb[0];
    img.data[k * 4 + 1] = rgb[1];
    img.data[k * 4 + 2] = rgb[2];
    img.data[k * 4 + 3] = a;
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL("image/png");
}

export function heatUrl(floor: WifiFloor, cells: Cell[], v: Viz, o: HeatOpts = {}): string {
  const [gw, gh] = gridSize(floor);
  return toUrl(gw, gh, (k) => {
    const c = cells[k];
    if (!c || c.val === null) return [[0, 0, 0], 0];
    const ok = meets(v, c.val, o.threshold);
    return [colorFor(v, c.val, o.colorBlind), Math.round((o.onlyBad && ok ? 0 : 170) * c.conf)];
  });
}

/** Difference of two surveys: blue where `a` is better than `b`, red where worse. */
export function diffUrl(floor: WifiFloor, a: Cell[], b: Cell[], v: Viz): string {
  const [gw, gh] = gridSize(floor);
  const span = v.cats ? 1 : Math.max(10, (v.hi - v.lo) / 4);
  return toUrl(gw, gh, (k) => {
    const x = a[k];
    const y = b[k];
    if (!x || !y || x.val === null || y.val === null || v.cats) return [[0, 0, 0], 0];
    const d = (Number(x.val) - Number(y.val)) * (v.lower ? -1 : 1);
    return [rampAt(RAMP_DIFF, 0.5 + d / (2 * span)), Math.round(180 * Math.min(x.conf, y.conf))];
  });
}

/** A floor plan with a heatmap on it, as one image for reports. */
export async function compose(floor: WifiFloor, heat: string, width = 1200): Promise<string> {
  const h = Math.round((width * floor.h) / floor.w);
  const c = document.createElement("canvas");
  c.width = width;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, width, h);
  const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  if (floor.image) ctx.drawImage(await load(floor.image), 0, 0, width, h);
  ctx.globalAlpha = 0.85;
  ctx.imageSmoothingEnabled = true;
  if (heat) ctx.drawImage(await load(heat), 0, 0, width, h);
  ctx.globalAlpha = 1;
  const sx = width / floor.w;
  ctx.lineCap = "round";
  for (const w of floor.walls) {
    ctx.strokeStyle = "#48484a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w.x1 * sx, w.y1 * sx);
    ctx.lineTo(w.x2 * sx, w.y2 * sx);
    ctx.stroke();
  }
  return c.toDataURL("image/jpeg", 0.85);
}

/** Reads an image file and scales it to at most `max` pixels on its long side. */
export async function loadPlanImage(file: File, max = 1600): Promise<{ url: string; w: number; h: number }> {
  const src = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("That file isn't an image this device can open.")); i.src = src; });
    const s = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * s);
    c.height = Math.round(img.height * s);
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return { url: c.toDataURL("image/jpeg", 0.82), w: c.width, h: c.height };
  } finally {
    URL.revokeObjectURL(src);
  }
}
