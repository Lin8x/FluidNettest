import { describe, expect, it } from "vitest";
import fs from "node:fs";
// @ts-expect-error plain JavaScript, shared with the mockup
import { composeIcon, parseIcon, squircle } from "../design/icons/compose.mjs";
// @ts-expect-error plain JavaScript build script
import { exportAll, ico, icns } from "../scripts/icons.mjs";
import { TOOL_GROUPS } from "../src/ui/nav";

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
    expect(files.get("src-tauri/icons/icon.ico")!.readUInt16LE(4)).toBe(9);
    const mac = files.get("src-tauri/icons/icon.icns")!;
    expect(mac.toString("latin1", 0, 4)).toBe("icns");
    expect(mac.readUInt32BE(4)).toBe(mac.length);
  }, 60_000);

  it("writes 256 px as 0 in an .ico, as the format asks", () => {
    expect(ico([[256, Buffer.from("x")]])[6]).toBe(0);
    expect(icns(() => Buffer.from("x")).length).toBe(8 + 10 * 9);
  });
});
