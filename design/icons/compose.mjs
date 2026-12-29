// Turns one layered icon source (design/icons/app/<name>.svg) into any shape the platforms need.
// Pure string work with no imports, so the exporter and the mockup use the same code.

/** Apple's icon grid: a 1024 canvas with an 824 px body, corner radius 185.4. */
const GRID = { canvas: 1024, body: 824, radius: 185.4 };

/** Backgrounds for the alternate icons. `null` keeps the icon's own colors. */
const VARIANTS = [
  { id: "default", name: "Default", bg: null },
  { id: "dark", name: "Dark", bg: ["#4A4F5A", "#121419"] },
  { id: "light", name: "Light", bg: ["#F7F9FB", "#C2CBD7"] },
  { id: "minimal", name: "Minimal", bg: null, mono: true },
  { id: "ocean", name: "Ocean", bg: ["#5CC8FF", "#0A57D0"] },
  // 0.7.0 shipped this one as Lagoon, in teal. The default is teal now, so it's green; the id stays for saved choices.
  { id: "lagoon", name: "Forest", bg: ["#7BE38B", "#0E8A4A"] },
  { id: "sunset", name: "Sunset", bg: ["#FFB25E", "#E23D5B"] },
  { id: "violet", name: "Violet", bg: ["#C08BFF", "#5B2BD0"] },
];

/** A rounded square with continuous corners, w px wide at x, y. */
function squircle(x, y, w, r) {
  const f = (n) => +n.toFixed(2);
  const a = [1.52866498, 1.08849296, 0.86840694, 0.63149379, 0.37282383, 0.16905956, 0.07491139].map((k) => k * r);
  // One corner, from its start on one edge to its end on the next, in local axes.
  const corner = [[a[0], 0], [a[1], 0], [a[2], 0], [a[3], a[6]], [a[4], a[5]], [a[5], a[4]], [a[6], a[3]], [0, a[2]], [0, a[1]], [0, a[0]]];
  const at = {
    tr: ([p, q]) => [x + w - p, y + q],
    br: ([p, q]) => [x + w - q, y + w - p],
    bl: ([p, q]) => [x + p, y + w - q],
    tl: ([p, q]) => [x + q, y + p],
  };
  let d = "";
  for (const k of ["tr", "br", "bl", "tl"]) {
    const p = corner.map((c) => at[k](c).map(f).join(" "));
    d += `${d ? "L" : "M"}${p[0]}C${p[1]} ${p[2]} ${p[3]}C${p[4]} ${p[5]} ${p[6]}C${p[7]} ${p[8]} ${p[9]}`;
  }
  return d + "Z";
}

/** The parts of a source file. */
function parseIcon(src) {
  const layer = (id) => {
    const m = src.match(new RegExp(`<g id="${id}"[^>]*>([\\s\\S]*?)</g><!-- /${id} -->`));
    if (!m) throw new Error(`the source has no "${id}" layer`);
    return m[1].trim();
  };
  const bg = src.match(/id="bg"[^>]*>\s*<stop[^>]*stop-color="([^"]+)"[^>]*>\s*<stop[^>]*stop-color="([^"]+)"/);
  if (!bg) throw new Error('the source has no "bg" gradient with two colors');
  return {
    title: src.match(/<title>(.*?)<\/title>/)?.[1] ?? "",
    defs: src.match(/<defs>([\s\S]*?)<\/defs>/)?.[1].trim() ?? "",
    bg: [bg[1], bg[2]],
    background: layer("background"),
    object: layer("object"),
    small: layer("small"),
    mono: layer("mono"),
  };
}

const luma = (hex) => [1, 3, 5].reduce((s, i, k) => s + parseInt(hex.slice(i, i + 2), 16) * [0.299, 0.587, 0.114][k], 0);

/**
 * One finished SVG.
 * shape: "mac" (Big Sur grid, margin and shadow), "full" (square, for iOS, stores and maskable),
 *        "circle" (round), "squircle" (fills the canvas), "windows" (fills it, with a larger object), "object" (no background), "background"
 * detail: "full", or "small" for 16 to 32 px
 * scale: size of the object layer (0.667 fits Android's 108 dp layers)
 */
function composeIcon(source, { shape = "mac", variant = "default", detail = "full", scale = 1, size = 1024, bg = null } = {}) {
  const p = typeof source === "string" ? parseIcon(source) : source;
  const v = VARIANTS.find((x) => x.id === variant);
  if (!v) throw new Error(`no variant "${variant}"`);
  const colors = bg ?? v.bg ?? p.bg;
  const pale = (luma(colors[0]) + luma(colors[1])) / 2 > 175;
  // A gradient called "ink" is for light details drawn straight on the background: dark on a pale one.
  const own = pale ? p.defs.replace(/(<linearGradient id="ink"[^>]*>)[\s\S]*?(<\/linearGradient>)/, `$1<stop offset="0" stop-color="#5A6675"/><stop offset="1" stop-color="#2D3744"/>$2`) : p.defs;
  const defs = own.replace(/(<linearGradient id="bg"[^>]*>)[\s\S]*?(<\/linearGradient>)/, `$1<stop offset="0" stop-color="${colors[0]}"/><stop offset="1" stop-color="${colors[1]}"/>$2`);
  const small = detail === "small";
  const ink = pale ? "#1D2733" : "#FFFFFF";
  const mono = `<g fill="${ink}">${p.mono.replaceAll("#000", ink)}</g>`;
  const art = v.mono ? mono : small ? p.small : p.object;
  // Windows adds its own space around icons and shows them smaller than a Mac does, so fill the tile.
  if (shape === "windows" && (!small || v.mono)) scale *= 1.15;
  const inner = scale === 1 ? art : `<g transform="translate(${512 * (1 - scale)} ${512 * (1 - scale)}) scale(${scale})">${art}</g>`;
  const object = small || v.mono ? inner : `<g filter="url(#fx-lift)">${inner}</g>`;
  const back = `${p.background}<rect width="1024" height="1024" fill="url(#fx-light)"/>`;
  const shared =
    `<radialGradient id="fx-light" cx=".5" cy="0" r=".9"><stop offset="0" stop-color="#FFFFFF" stop-opacity="${small ? 0.12 : 0.28}"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="fx-rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".6"/><stop offset=".35" stop-color="#FFFFFF" stop-opacity=".08"/><stop offset="1" stop-color="#000000" stop-opacity=".18"/></linearGradient>` +
    `<filter id="fx-lift" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="${22 * scale}" stdDeviation="${20 * scale}" flood-color="#000000" flood-opacity=".34"/></filter>` +
    `<filter id="fx-ground" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="12" stdDeviation="12" flood-color="#000000" flood-opacity=".3"/></filter>`;
  let body;
  if (shape === "background") body = back;
  else if (shape === "object") body = object;
  else if (shape === "full") body = back + object;
  else {
    // The small version uses more of the canvas so it stays readable at 16 px.
    const w = shape === "mac" ? (small ? 928 : GRID.body) : 1024;
    const at = (1024 - w) / 2;
    const d = shape === "circle" ? "M512 0A512 512 0 0 1 512 1024A512 512 0 0 1 512 0Z" : squircle(at, at, w, (GRID.radius / GRID.body) * w);
    const k = w / 1024;
    body =
      (shape === "mac" && !small ? `<path d="${d}" fill="${colors[1]}" filter="url(#fx-ground)"/>` : "") +
      `<clipPath id="fx-shape"><path d="${d}"/></clipPath><g clip-path="url(#fx-shape)"><g transform="translate(${at} ${at}) scale(${k})">${back}${object}</g>` +
      (small ? "" : `<path d="${d}" fill="none" stroke="url(#fx-rim)" stroke-width="8"/>`) +
      `</g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="${size}" height="${size}"><defs>${defs}${shared}</defs>${body}</svg>`;
}

/** An avatar or empty-state picture: only the object and its shadow, no background. */
function objectArt(source, size = 512) {
  const object = source.match(/<g id="object">([\s\S]*?)<\/g><!-- \/object -->/)?.[1];
  if (!object) throw new Error('the source has no "object" layer');
  const defs = source.match(/<defs>([\s\S]*?)<\/defs>/)?.[1].trim() ?? "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="${size}" height="${size}"><defs>${defs}<filter id="fx-lift" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="22" stdDeviation="20" flood-color="#000000" flood-opacity=".34"/></filter></defs><g filter="url(#fx-lift)">${object.trim()}</g></svg>`;
}

/** The one-color version, for themed (Android), tinted (iOS) and symbolic (Linux) icons. */
function monoIcon(source, { color = "#000000", scale = 1, size = 1024 } = {}) {
  const p = typeof source === "string" ? parseIcon(source) : source;
  const t = scale === 1 ? "" : ` transform="translate(${512 * (1 - scale)} ${512 * (1 - scale)}) scale(${scale})"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="${size}" height="${size}"><g fill="${color}"${t}>${p.mono.replaceAll("#000", color)}</g></svg>`;
}

export { GRID, VARIANTS, squircle, parseIcon, composeIcon, monoIcon, objectArt };
