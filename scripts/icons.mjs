// Exports icons from design/icons/ (see docs/icons.md). Run it through ./scripts/icons.sh.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import { VARIANTS, composeIcon, monoIcon, objectArt, parseIcon } from "../design/icons/compose.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "design/icons");
const read = (p) => fs.readFileSync(p, "utf8");
const svgs = (dir) => fs.readdirSync(path.join(SRC, dir)).filter((f) => f.endsWith(".svg")).map((f) => f.slice(0, -4));
const config = JSON.parse(read(path.join(SRC, "icons.json")));

export const png = (svg, width) => new Resvg(svg, { fitTo: { mode: "width", value: width }, font: { loadSystemFonts: false } }).render().asPng();

/** Windows .ico with one PNG per size. */
export function ico(images) {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let at = head.length;
  images.forEach(([size, data], i) => {
    const o = 6 + 16 * i;
    head[o] = head[o + 1] = size === 256 ? 0 : size;
    head.writeUInt16LE(1, o + 4);
    head.writeUInt16LE(32, o + 6);
    head.writeUInt32LE(data.length, o + 8);
    head.writeUInt32LE(at, o + 12);
    at += data.length;
  });
  return Buffer.concat([head, ...images.map(([, d]) => d)]);
}

/** macOS .icns with every size from 16 to 1024 px. */
export function icns(render) {
  const parts = [["icp4", 16], ["ic11", 32], ["icp5", 32], ["ic12", 64], ["ic07", 128], ["ic13", 256], ["ic08", 256], ["ic14", 512], ["ic09", 512], ["ic10", 1024]].map(([type, size]) => {
    const d = render(size);
    const h = Buffer.alloc(8);
    h.write(type, 0, "latin1");
    h.writeUInt32BE(d.length + 8, 4);
    return Buffer.concat([h, d]);
  });
  const body = Buffer.concat(parts);
  const h = Buffer.alloc(8);
  h.write("icns", 0, "latin1");
  h.writeUInt32BE(body.length + 8, 4);
  return Buffer.concat([h, body]);
}

/** A wide picture: the icon beside the app's name. */
function wide(source, w, h, iconH) {
  const word = read(path.join(SRC, "wordmark.svg"));
  const [, vw] = word.match(/viewBox="0 0 (\d+)/).map(Number);
  const d = word.match(/id="wordmark" d="([^"]+)"/)[1];
  const icon = composeIcon(source, { size: iconH }).replace("<svg ", `<svg x="${w * 0.05}" y="${(h - iconH) / 2}" `);
  const x = w * 0.05 + iconH * 1.02;
  const k = (w * 0.94 - x) / vw;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#F2F4F7"/>${icon}<path fill="#1D1D1F" transform="translate(${x} ${h / 2 - 64 * k}) scale(${k})" d="${d}"/></svg>`;
}

const cap = (s) => s[0].toUpperCase() + s.slice(1);

/** Every file for one icon, as [path in the repo, contents]. */
export function exportAll(source, alternates = config.alternates) {
  const icon = parseIcon(source);
  const files = [];
  const put = (p, data) => files.push([p, data]);
  // 16 to 32 px use the simpler drawing.
  const app = (size, o = {}) => png(composeIcon(icon, { detail: size <= 32 ? "small" : "full", ...o }), size);

  // Windows has no margin of its own on the grid: the Mac shape's empty border makes the icon look small.
  const win = (size, o = {}) => app(size, { shape: "windows", ...o });

  // Desktop: macOS, Windows, Linux
  const T = "src-tauri/icons";
  for (const [name, size] of [["32x32", 32], ["64x64", 64], ["128x128", 128], ["128x128@2x", 256], ["icon", 512]]) put(`${T}/${name}.png`, app(size));
  put(`${T}/icon.icns`, icns((s) => app(s)));
  put(`${T}/icon.ico`, ico([32, 16, 20, 24, 30, 36, 40, 48, 60, 64, 72, 80, 96, 128, 256].map((s) => [s, win(s)])));
  for (const s of [30, 44, 71, 89, 107, 142, 150, 284, 310]) put(`${T}/Square${s}x${s}Logo.png`, win(s));
  put(`${T}/StoreLogo.png`, win(50));
  // The open window's title bar (16 px and up) and taskbar button (24 px and up), at every display scale
  for (const v of ["default", ...alternates]) put(`${T}/windows/${v}.ico`, ico([16, 20, 24, 32, 40, 48, 64, 96].map((s) => [s, win(s, { variant: v })])));
  const H = "packaging/linux/icons/hicolor";
  for (const s of [16, 22, 24, 32, 48, 64, 128, 256, 512]) put(`${H}/${s}x${s}/apps/fluidnettest.png`, app(s));
  put(`${H}/scalable/apps/fluidnettest.svg`, composeIcon(icon));
  put(`${H}/symbolic/apps/fluidnettest-symbolic.svg`, monoIcon(icon, { color: "#2e3436", scale: 1.2, size: 16 }));

  // Android: 108 dp layers (the middle 72 dp show), a themed layer, and older square and round icons
  const R = "src-tauri/gen/android/app/src/main/res";
  const adaptive = (v) => {
    const n = v === "default" ? "ic_launcher" : `ic_launcher_${v}`;
    // Most alternates only change the background, so they share the default's foreground.
    const front = (variant) => composeIcon(icon, { shape: "object", variant, scale: 2 / 3 });
    const layer = (svg) => svg.slice(svg.indexOf("</defs>"));
    const own = v === "default" || layer(front(v)) !== layer(front("default"));
    const f = own ? n : "ic_launcher";
    for (const [d, k] of [["mdpi", 1], ["hdpi", 1.5], ["xhdpi", 2], ["xxhdpi", 3], ["xxxhdpi", 4]]) {
      if (own) put(`${R}/mipmap-${d}/${n}_foreground.png`, png(front(v), 108 * k));
      put(`${R}/mipmap-${d}/${n}_background.png`, png(composeIcon(icon, { shape: "background", variant: v }), 108 * k));
      if (v === "default") put(`${R}/mipmap-${d}/ic_launcher_monochrome.png`, png(monoIcon(icon, { scale: 2 / 3 }), 108 * k));
      put(`${R}/mipmap-${d}/${n}.png`, png(composeIcon(icon, { variant: v }), 48 * k));
      put(`${R}/mipmap-${d}/${n}_round.png`, png(composeIcon(icon, { shape: "circle", variant: v }), 48 * k));
    }
    const xml = `<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@mipmap/${n}_background" />\n    <foreground android:drawable="@mipmap/${f}_foreground" />\n    <monochrome android:drawable="@mipmap/ic_launcher_monochrome" />\n</adaptive-icon>\n`;
    put(`${R}/mipmap-anydpi-v26/${n}.xml`, xml);
    put(`${R}/mipmap-anydpi-v26/${n}_round.xml`, xml);
  };
  ["default", ...alternates].forEach(adaptive);
  put(`${R}/drawable-xhdpi/tv_banner.png`, png(wide(icon, 320, 180, 116), 320));

  // iOS and iPadOS: the system rounds the corners and adds the dark background itself
  const X = "ios/FluidNettest/Assets.xcassets";
  const info = { author: "xcode", version: 1 };
  const json = (o) => JSON.stringify(o, null, 2) + "\n";
  const look = (value) => ({ appearances: [{ appearance: "luminosity", value }] });
  for (const v of ["default", ...alternates]) {
    const set = `${X}/${v === "default" ? "AppIcon" : `AppIcon-${cap(v)}`}.appiconset`;
    const one = (filename, extra = {}) => ({ ...extra, filename, idiom: "universal", platform: "ios", size: "1024x1024" });
    put(`${set}/icon-1024.png`, png(composeIcon(icon, { shape: "full", variant: v }), 1024));
    const images = [one("icon-1024.png")];
    // Only the default follows Dark Mode: a color someone picked should stay that color.
    if (v === "default") {
      put(`${set}/icon-1024-dark.png`, png(composeIcon(icon, { shape: "object", bg: ["#4A4F5A", "#121419"] }), 1024));
      images.push(one("icon-1024-dark.png", look("dark")));
      put(`${set}/icon-1024-tinted.png`, png(monoIcon(icon, { color: "#FFFFFF" }).replace("<g ", '<rect width="1024" height="1024" fill="#000000"/><g '), 1024));
      images.push(one("icon-1024-tinted.png", look("tinted")));
    }
    put(`${set}/Contents.json`, json({ images, info }));
    // The picker's pictures: an app can't show its own icon sets.
    put(`${X}/IconPreview-${v}.imageset/icon.png`, app(192, { variant: v }));
    put(`${X}/IconPreview-${v}.imageset/Contents.json`, json({ images: [{ filename: "icon.png", idiom: "universal" }], info }));
  }

  // Web and PWA
  put("public/favicon.svg", composeIcon(icon, { detail: "small" }));
  put("public/icon.svg", composeIcon(icon));
  put("public/icons/icon-192.png", win(192));
  put("public/icons/icon-512.png", win(512));
  put("public/icons/maskable-512.png", png(composeIcon(icon, { shape: "full", scale: 0.86 }), 512));
  put("public/icons/apple-touch-icon.png", png(composeIcon(icon, { shape: "full" }), 180));
  for (const v of ["default", ...alternates]) put(`public/icons/app/${v}.png`, app(256, { variant: v }));

  // The desktop apps switch the dock and window icon to these.
  for (const v of ["default", ...alternates]) put(`src-tauri/icons/app/${v}.png`, app(512, { variant: v }));

  // Avatars and empty states
  for (const n of [...new Set([...config.art.empty, ...config.art.devices])]) {
    const at = ["objects", "app"].map((d) => path.join(SRC, d, `${n}.svg`)).find((p) => fs.existsSync(p));
    put(`public/art/${n}.svg`, objectArt(read(at), 256));
  }

  // Stores and social
  put("docs/images/store/google-play-512.png", png(composeIcon(icon, { shape: "full" }), 512));
  put("docs/images/store/app-store-1024.png", png(composeIcon(icon, { shape: "full" }), 1024));
  put("docs/images/banner.svg", wide(icon, 960, 240, 200));
  put("docs/images/store/social-1280x640.png", png(wide(icon, 1280, 640, 400), 1280));
  return files;
}

/** The sources and compose code as one plain script, so the mockup works from a file or a link. */
export function mockupArt() {
  const glyphs = Object.fromEntries([...read(path.join(ROOT, "src/ui/components/Icon.svelte")).matchAll(/^ {4}(\w+): "([^"]+)",$/gm)].map((m) => [m[1], m[2]]));
  const load = (dir) => Object.fromEntries(svgs(dir).map((n) => [n, read(path.join(SRC, dir, `${n}.svg`))]));
  const code = read(path.join(SRC, "compose.mjs")).replace(/^export .*$/m, "");
  return `// Made by ./scripts/icons.sh mockup from design/icons/. Don't edit it here.\n${code}\nconst ART = ${JSON.stringify({ app: load("app"), objects: load("objects"), glyphs, config }, null, 1).replaceAll("</", "<\\/")};\n`;
}

function main(args) {
  const names = svgs("app");
  if (args[0] === "list") return console.log(names.map((n) => `${n}${n === config.app ? "  (the app icon)" : ""}`).join("\n"));
  if (args[0] === "mockup") {
    fs.writeFileSync(path.join(ROOT, "mockups/app-icon/art.js"), mockupArt());
    return console.log("✓ mockups/app-icon/art.js");
  }
  const opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
  const trial = opt("--try");
  const name = trial ?? config.app;
  if (!name) throw new Error('No app icon is chosen yet. Set "app" in design/icons/icons.json, or use --try NAME.');
  if (!names.includes(name)) throw new Error(`No icon named ${name}. Choose from: ${names.join(", ")}`);
  const out = path.resolve(trial ? (opt("--out") ?? path.join(ROOT, "release/icons")) : ROOT);
  if (trial && out === ROOT) throw new Error("--try never writes into the app. Pick another folder.");
  const files = exportAll(read(path.join(SRC, "app", `${name}.svg`)));
  for (const [p, data] of files) {
    fs.mkdirSync(path.dirname(path.join(out, p)), { recursive: true });
    fs.writeFileSync(path.join(out, p), data);
  }
  console.log(`✓ ${files.length} files for "${name}" in ${path.relative(process.cwd(), out) || "."}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error(`✗ ${e.message}`);
    process.exit(1);
  }
}
