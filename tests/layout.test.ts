// The adaptive layout: every window shape gets its layout, and the breakpoints named in
// src/ui/breakpoints.json are the ones the iOS app and the mockup use.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import BP from "../src/ui/breakpoints.json";
import { classify } from "../src/ui/layout.svelte";

describe("classify", () => {
  const cases: [string, number, number, string, string, string, number][] = [
    ["phone portrait", 390, 844, "compact", "regular", "bottom", 1],
    ["desktop window dragged narrow", 520, 900, "compact", "regular", "bottom", 1],
    ["tall narrow window wider than 600", 640, 1200, "compact", "regular", "bottom", 1],
    ["small tablet / half-screen", 768, 1024, "medium", "regular", "rail", 2],
    ["unfolded foldable", 673, 841, "medium", "regular", "rail", 1],
    ["laptop", 1280, 800, "expanded", "regular", "sidebar", 2],
    ["ultrawide", 2560, 1080, "large", "regular", "sidebar", 3],
    ["phone landscape", 844, 390, "expanded", "short", "rail", 2],
    ["small phone landscape", 667, 375, "medium", "very-short", "rail", 1],
    ["split screen top and bottom", 1280, 340, "expanded", "very-short", "sidebar", 2],
    ["short laptop window", 1440, 500, "expanded", "short", "sidebar", 2],
  ];
  for (const [name, w, h, width, height, nav, panes] of cases)
    it(`${name} (${w}×${h})`, () => expect(classify(w, h)).toEqual({ width, height, nav, panes, phone: width === "compact" }));

  it("widening moves from phone to tablet to desktop, in order", () => {
    const order = ["bottom", "rail", "sidebar"];
    let last = 0;
    for (let w = 320; w <= 2000; w += 10) {
      const n = order.indexOf(classify(w, 900).nav);
      expect(n).toBeGreaterThanOrEqual(last);
      last = n;
    }
    expect(last).toBe(2);
  });
});

describe("one set of breakpoints", () => {
  const flat = (o: Record<string, unknown>, out: Record<string, number> = {}) => {
    for (const [k, v] of Object.entries(o)) if (typeof v === "number") out[k] = v; else if (v && typeof v === "object") flat(v as Record<string, unknown>, out);
    return out;
  };
  const want = flat(BP);

  it("the iOS app uses the same numbers", () => {
    const swift = fs.readFileSync("ios/FluidNettest/Layout.swift", "utf8");
    for (const [k, v] of Object.entries(want)) expect(swift, k).toMatch(new RegExp(`static let ${k}: CGFloat = ${v}\\b`));
  });

  it("the mockup uses the same numbers", () => {
    const js = fs.readFileSync("mockups/app-overview/app.js", "utf8");
    const line = js.split("\n").find((l) => l.startsWith("const BP = "))!;
    expect(flat(JSON.parse(line.slice(11, -1).replace(/(\w+):/g, '"$1":')))).toEqual(want);
  });
});
