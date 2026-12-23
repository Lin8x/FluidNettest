// Screenshots of the icon picker on every platform, and every app icon at its real sizes.
// It uses the mockup until the picker is built in the app.
//
//   node tests/e2e/icons.mjs [--out DIR]     (default out: release/icon-shots)
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { mockupArt } from "../../scripts/icons.mjs";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const at = process.argv.indexOf("--out");
const out = path.resolve(at >= 0 ? process.argv[at + 1] : path.join(repo, "release/icon-shots"));
fs.mkdirSync(out, { recursive: true });

let failed = false;
const check = (cond, m) => { console.log(`${cond ? "\x1b[32m✓" : "\x1b[31m✗"}\x1b[0m ${m}`); if (!cond) failed = true; };

check(fs.readFileSync(path.join(repo, "mockups/app-icon/art.js"), "utf8") === mockupArt(), "the mockup matches design/icons (if not: ./scripts/icons.sh mockup)");

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
try {
  for (const [shape, width, height] of [["wide", 1280, 900], ["narrow", 390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(repo, "mockups/app-icon/index.html")).href);
    if (shape === "narrow") await page.locator('#frame [data-cat="general"]').click();
    for (const p of ["android", "ios", "mac", "windows", "linux", "web"]) {
      await page.locator(`[data-platform="${p}"]`).click();
      await page.locator('[data-choose="dark"]').click();
      const on = await page.locator('[data-choose][aria-checked="true"]').allInnerTexts();
      const note = await page.locator("#frame .iconset + .note").innerText();
      check(on.length === 1 && on[0].trim() === "Dark" && note.length > 20, `${shape} ${p}: picks Dark, with a note about the platform`);
      await page.locator("#frame").screenshot({ path: path.join(out, `picker-${shape}-${p}.png`) });
    }
    if (shape === "wide") {
      for (const name of await page.locator("[data-sel]").evaluateAll((l) => l.map((b) => b.dataset.sel))) {
        await page.locator(`[data-sel="${name}"]`).click();
        const wrong = await page.locator(".ground img").evaluateAll((l) => l.filter((i) => !i.complete || !i.naturalWidth || Math.round(i.getBoundingClientRect().width) !== Number(i.getAttribute("width"))).length);
        check(!wrong, `${name}: drawn at its real sizes on light, dark and color`);
        await page.locator(".grounds").screenshot({ path: path.join(out, `sizes-${name}.png`) });
      }
    }
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(over <= 0 && !errors.length, `${shape}: fits the window, no errors${errors.length ? ` (${errors[0]})` : ""}`);
    await page.close();
  }
} finally {
  await browser.close();
}
console.log(`Screenshots in ${path.relative(process.cwd(), out) || "."}`);
process.exit(failed ? 1 : 0);
