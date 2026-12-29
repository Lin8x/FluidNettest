import { describe, expect, it } from "vitest";
import fs from "node:fs";
// @ts-expect-error plain JavaScript, shared with the mockup
import { VARIANTS, composeIcon, parseIcon, squircle } from "../design/icons/compose.mjs";
// @ts-expect-error plain JavaScript build script
import { exportAll, ico, icns } from "../scripts/icons.mjs";
import { TOOL_GROUPS } from "../src/ui/nav";
import { deviceArt, iconHost, iconName } from "../src/ui/icons";

const dir = "design/icons/app";
const names = fs.readdirSync(dir).filter((f) => f.endsWith(".svg"));
const read = (f: string) => fs.readFileSync(`${dir}/${f}`, "utf8");
const pngSize = (b: Buffer) => [b.readUInt32BE(16), b.readUInt32BE(20)];

describe("icon sources", () => {
  it.each(names)("%s has every layer, no text and nothing linked in", (f) => {
    const p = parseIcon(read(f));
    for (const k of ["background", "object", "small", "mono"]) expect(p[k].length).toBeGreaterThan(0);
    expect(read(f)).not.toMatch(/<text|<image|href=/);
    // Android recolors this layer, so it holds black only.
    expect(p.mono).not.toMatch(/#(?!000")[0-9a-f]{3,6}/i);
  });

  it("puts every icon on the same grid", () => {
    const shape = squircle(100, 100, 824, 185.4);
    for (const f of names) expect(composeIcon(read(f))).toContain(`<clipPath id="fx-shape"><path d="${shape}"/>`);
  });

  it("gives every tool category a tile color", () => {
    const c = JSON.parse(fs.readFileSync("design/icons/icons.json", "utf8"));
    for (const g of TOOL_GROUPS) expect(c.tiles[c.sections.tools[g]]).toHaveLength(2);
    for (const t of Object.values(c.sections.settings) as string[]) expect(c.tiles[t]).toHaveLength(2);
  });
});

describe("icon export", () => {
  it("makes every platform's files at the right size", () => {
    const files = new Map<string, Buffer>(exportAll(read("sonar.svg"), ["dark"]));
    const size = (p: string) => pngSize(files.get(p)!);
    const res = "src-tauri/gen/android/app/src/main/res";
    expect(size(`${res}/mipmap-xxxhdpi/ic_launcher_foreground.png`)).toEqual([432, 432]);
    expect(size(`${res}/mipmap-mdpi/ic_launcher_dark_background.png`)).toEqual([108, 108]);
    expect(size(`${res}/drawable-xhdpi/tv_banner.png`)).toEqual([320, 180]);
    expect(size("docs/images/store/social-1280x640.png")).toEqual([1280, 640]);
    expect(size("ios/FluidNettest/Assets.xcassets/AppIcon-Dark.appiconset/icon-1024.png")).toEqual([1024, 1024]);
    expect(size("packaging/linux/icons/hicolor/22x22/apps/fluidnettest.png")).toEqual([22, 22]);
    expect(files.get("src-tauri/icons/icon.ico")!.readUInt16LE(4)).toBe(15);
    const mac = files.get("src-tauri/icons/icon.icns")!;
    expect(mac.toString("latin1", 0, 4)).toBe("icns");
    expect(mac.readUInt32BE(4)).toBe(mac.length);
  }, 60_000);

  it("writes 256 px as 0 in an .ico, as the format asks", () => {
    expect(ico([[256, Buffer.from("x")]])[6]).toBe(0);
    expect(icns(() => Buffer.from("x")).length).toBe(8 + 10 * 9);
  });
});

describe("app icon setting", () => {
  const config = JSON.parse(fs.readFileSync("design/icons/icons.json", "utf8"));
  const aliases = ["default", ...config.alternates] as string[];

  it("offers the same icons on every platform", () => {
    const manifest = fs.readFileSync("src-tauri/gen/android/app/src/main/AndroidManifest.xml", "utf8");
    const kotlin = fs.readFileSync("src-tauri/plugins/fnt-native/android/src/main/java/io/github/lin8x/fluidnettest/fntnative/NativePlugin.kt", "utf8");
    const swift = fs.readFileSync("ios/FluidNettest/Views/Icons.swift", "utf8");
    const list = aliases.map((a) => `"${a}"`).join(", ");
    expect(kotlin).toContain(`listOf(${list})`);
    expect(swift).toContain(`[${list}]`);
    for (const a of aliases) {
      const cap = a[0].toUpperCase() + a.slice(1);
      expect(manifest).toContain(`android:name=".${a === "default" ? "MainActivity" : `Icon${cap}`}"`);
      expect(fs.existsSync(`public/icons/app/${a}.png`)).toBe(true);
      expect(fs.existsSync(`ios/FluidNettest/Assets.xcassets/${a === "default" ? "AppIcon" : `AppIcon-${cap}`}.appiconset/icon-1024.png`)).toBe(true);
    }
    expect(manifest.match(/android:enabled="true"/g)).toHaveLength(1);
  });

  it("uses the same tile colors on iPhone", () => {
    const swift = fs.readFileSync("ios/FluidNettest/Views/Icons.swift", "utf8");
    for (const [name, [a, b]] of Object.entries(config.tiles) as [string, string[]][]) expect(swift).toContain(`case .${name}: (0x${a.slice(1)}, 0x${b.slice(1)})`);
  });

  it("ships files that match the sources", () => {
    const files = exportAll(read(`${config.app}.svg`)) as [string, Buffer | string][];
    const stale = files.filter(([p, d]) => !fs.existsSync(p) || !fs.readFileSync(p).equals(Buffer.from(d as string)));
    expect(stale.map(([p]) => p), "run ./scripts/icons.sh").toEqual([]);
  }, 60_000);

  it("knows the picture for each kind of device the engine names", () => {
    const engine = fs.readFileSync("crates/fnt-core/src/discover.rs", "utf8");
    for (const kind of ["Printer", "Router or network gear", "Raspberry Pi", "Computer", "NAS", "Hypervisor", "Phone or tablet", "Media / TV", "Smart home / IoT"]) {
      expect(engine).toContain(`"${kind}"`);
      expect(fs.existsSync(`public/art/${deviceArt({ kind })?.art}.svg`), kind).toBe(true);
    }
    expect(deviceArt({ kind: "" })).toBeNull();
  });

  it("shows the same name for each icon everywhere", () => {
    const swift = fs.readFileSync("ios/FluidNettest/Views/Icons.swift", "utf8");
    const { labels } = JSON.parse(fs.readFileSync("design/icons/icons.json", "utf8"));
    for (const v of VARIANTS) expect(iconName(v.id)).toBe(v.name);
    for (const [id, label] of Object.entries(labels)) expect(swift).toContain(`name == "${id}" ? "${label}"`);
  });

  it("fills the canvas on Windows, without the Mac grid's margin", () => {
    const source = read("radar-scope.svg");
    const tile = (shape: string, detail = "full") => composeIcon(source, { shape, detail });
    const edge = `<path d="${squircle(0, 0, 1024, (185.4 / 824) * 1024)}"/>`;
    for (const detail of ["full", "small"]) expect(tile("windows", detail)).toContain(edge);
    expect(tile("mac")).not.toContain(edge);
  });

  it("names the platform it runs on", () => {
    expect(iconHost("X11; Linux", true, true)).toBe("android");
    expect(iconHost("Macintosh; Intel Mac OS X", true, false)).toBe("mac");
    expect(iconHost("Windows NT 10.0", true, false)).toBe("windows");
    expect(iconHost("X11; Linux x86_64", true, false)).toBe("linux");
    expect(iconHost("Windows NT 10.0", false, false)).toBe("web");
  });
});
