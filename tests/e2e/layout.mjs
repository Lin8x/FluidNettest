// Adaptive layout test: the web build at every window shape (narrow and tall, medium, wide, very
// wide, short and wide, very short), a drag from full screen down to phone size and back, and the
// mockup's screen-size switch. Saves a screenshot of every screen at every shape.
//
//   node tests/e2e/layout.mjs [dist] [--out DIR]     (after npm run build; default out: release/layout)
//
// Fails if a shape gets the wrong layout, anything is wider than the window, the main content
// gets less than most of the height, or a layout change loses the screen, typing or scroll.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const args = process.argv.slice(2);
const outAt = args.indexOf("--out");
const out = path.resolve(outAt >= 0 ? args[outAt + 1] : path.join(repo, "release/layout"));
const dist = path.resolve(args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--out") ?? path.join(repo, "dist"));
fs.mkdirSync(out, { recursive: true });

// The shapes Dan's spec names. Sizes in CSS px.
const SHAPES = [
  { id: "narrow-tall", w: 390, h: 844, width: "compact", height: "regular", nav: "bottom" },
  { id: "medium", w: 768, h: 1024, width: "medium", height: "regular", nav: "rail" },
  { id: "wide", w: 1280, h: 800, width: "expanded", height: "regular", nav: "sidebar" },
  { id: "very-wide", w: 2560, h: 1080, width: "large", height: "regular", nav: "sidebar" },
  { id: "short-wide", w: 844, h: 390, width: "expanded", height: "short", nav: "rail" },
  { id: "very-short", w: 1280, h: 340, width: "expanded", height: "very-short", nav: "sidebar" },
];
const SCREENS = ["overview", "scan", "tools", "capture", "wifi", "intel", "findings", "history", "settings", "projects"];

const ok = (m) => console.log(`\x1b[32m✓\x1b[0m ${m}`);
let failed = false;
const check = (cond, m) => (cond ? ok(m) : (console.log(`\x1b[31m✗\x1b[0m ${m}`), (failed = true)));

const port = 20000 + Math.floor(Math.random() * 20000);
const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", dist], { stdio: "ignore" });
const url = `http://127.0.0.1:${port}/`;
await new Promise((r) => setTimeout(r, 800));
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});

const state = (page) =>
  page.evaluate(() => {
    const d = document.documentElement.dataset;
    const box = (s) => {
      const el = document.querySelector(s);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return getComputedStyle(el).display === "none" ? null : { w: r.width, h: r.height };
    };
    const content = document.querySelector("main.content");
    return {
      width: d.width,
      height: d.height,
      nav: d.nav,
      side: box("aside.side"),
      tabbar: box("nav.tabbar"),
      topbar: box("header.mobile-bar"),
      contentH: content?.getBoundingClientRect().height ?? 0,
      overflowX: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth,
      contentOverflowX: content ? content.scrollWidth - content.clientWidth : 0,
      hash: location.hash,
    };
  });

async function openQuickTest(page) {
  await page.goto(url);
  await page.getByRole("button", { name: "Quick test" }).first().click();
  await page.locator("main.content .page").first().waitFor();
}
async function show(page, view) {
  await page.evaluate((v) => (location.hash = `#/${v}`), view);
  await page.waitForTimeout(250);
}

try {
  // 1. Every shape gets its layout, and every screen fits it.
  for (const s of SHAPES) {
    const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, serviceWorkers: "block" });
    const page = await ctx.newPage();
    await openQuickTest(page);
    const st = await state(page);
    check(st.width === s.width && st.height === s.height && st.nav === s.nav, `${s.id} ${s.w}×${s.h}: ${st.width}/${st.height}, navigation ${st.nav}`);
    if (s.nav === "bottom") check(!!st.tabbar && !!st.topbar && !st.side, `${s.id}: bottom tab bar and top bar, no sidebar`);
    else check(!st.tabbar && !st.topbar && !!st.side && (s.nav === "rail" ? st.side.w < 100 : st.side.w > 200), `${s.id}: ${s.nav} on the side (${Math.round(st.side?.w ?? 0)} px)`);
    const bad = [];
    for (const v of SCREENS) {
      await show(page, v);
      const t = await state(page);
      if (t.overflowX > 1 || t.contentOverflowX > 1) bad.push(`${v} is ${Math.max(t.overflowX, t.contentOverflowX)} px too wide`);
      if (await page.getByText("This screen ran into a problem").count()) bad.push(`${v} failed to draw`);
      if (t.contentH < s.h * 0.6) bad.push(`${v}: content gets ${Math.round(t.contentH)} of ${s.h} px`);
      await page.screenshot({ path: path.join(out, `${s.id}-${v}.png`) });
    }
    // Nothing important off-screen: every navigation item can be reached without scrolling.
    const navOff = await page.evaluate(() => [...document.querySelectorAll(document.documentElement.dataset.nav === "bottom" ? "nav.tabbar .tab" : "aside.side .nav-item")].filter((el) => el.getBoundingClientRect().bottom > innerHeight + 1).length);
    if (navOff) bad.push(`${navOff} navigation items below the window`);
    check(!bad.length, `${s.id}: ${SCREENS.length} screens fit, content keeps most of the height${bad.length ? ` (${bad.join("; ")})` : ""}`);
    await ctx.close();
  }

  // 2. Drag a window from full screen down to phone size and back: right at every step, and the
  // open screen, the text being typed and the scroll position survive every switch.
  {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, serviceWorkers: "block" });
    const page = await ctx.newPage();
    await openQuickTest(page);
    await show(page, "settings");
    await page.getByLabel("Search settings").fill("backup");
    const steps = [];
    for (let i = 0; i <= 24; i++) steps.push([Math.round(1920 - (1920 - 360) * (i / 24)), Math.round(1080 - (1080 - 640) * (i / 24))]);
    const bad = [];
    const seen = new Set();
    for (const [w, h] of [...steps, ...steps.slice().reverse()]) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(60);
      const t = await state(page);
      seen.add(t.nav);
      if (t.overflowX > 1 || t.contentOverflowX > 1) bad.push(`${w}×${h} too wide`);
      if (!t.hash.startsWith("#/settings")) bad.push(`${w}×${h} left Settings`);
      if ((await page.getByLabel("Search settings").inputValue()) !== "backup") bad.push(`${w}×${h} lost the search text`);
    }
    check(!bad.length && seen.size === 3, `drag 1920×1080 → 360×640 → back: bottom, rail and sidebar, nothing lost${bad.length ? ` (${bad.slice(0, 4).join("; ")})` : ""}`);

    // Heights: the same width from tall to very short.
    const hb = [];
    for (let h = 1000; h >= 300; h -= 50) {
      await page.setViewportSize({ width: 1280, height: h });
      await page.waitForTimeout(60);
      const t = await state(page);
      if (t.overflowX > 1 || t.contentOverflowX > 1) hb.push(`1280×${h} too wide`);
      if (t.contentH < h * 0.6) hb.push(`1280×${h}: content ${Math.round(t.contentH)} px`);
    }
    check(!hb.length, `drag 1280×1000 → 1280×300: content keeps most of the height${hb.length ? ` (${hb.slice(0, 4).join("; ")})` : ""}`);

    // Scroll position across a switch.
    await page.setViewportSize({ width: 1280, height: 500 });
    await show(page, "tools");
    await page.locator("main.content").evaluate((el) => el.scrollTo(0, 200));
    const before = await page.locator("main.content").evaluate((el) => el.scrollTop);
    await page.setViewportSize({ width: 900, height: 500 });
    await page.waitForTimeout(100);
    const after = await page.locator("main.content").evaluate((el) => el.scrollTop);
    check(before > 0 && Math.abs(after - before) < 40 && (await state(page)).nav === "rail", `scroll position kept from sidebar to rail (${before} → ${after})`);

    // Reduce motion: the switch is instant.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForTimeout(30);
    const anim = await page.locator(".main").first().evaluate((el) => getComputedStyle(el).animationName);
    check(anim === "none", "Reduce motion: layout changes without animating");
    await ctx.close();
  }

  // 3. The mockup's screen-size switch covers the same shapes.
  {
    const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
    const page = await ctx.newPage();
    await page.goto(pathToFileURL(path.join(repo, "mockups/app-overview/index.html")).href + "#s-overview");
    for (const s of SHAPES) {
      await page.locator(`[data-act="mk"][data-k="size"][data-t="${s.id}"]`).click();
      await page.waitForTimeout(150);
      const d = await page.locator(".mk-frame .app").first().evaluate((el) => ({ ...el.dataset }));
      const off = await page.evaluate(() => {
        const f = document.querySelector(".mk-frame").getBoundingClientRect();
        return [...document.querySelectorAll(".mk-frame .tabbar .tab, .mk-frame .side .nav-item")].filter((el) => getComputedStyle(el).display !== "none" && el.getBoundingClientRect().bottom > f.bottom + 1).length;
      });
      check(d.width === s.width && d.height === s.height && d.nav === s.nav && !off, `mockup ${s.id}: ${d.width}/${d.height}, navigation ${d.nav}${off ? `, ${off} items below the frame` : ""}`);
      await page.screenshot({ path: path.join(out, `mockup-${s.id}.png`) });
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  server.kill();
}
console.log(`Screenshots in ${path.relative(process.cwd(), out) || "."}`);
process.exit(failed ? 1 : 0);
