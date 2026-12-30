// Clicks through Intel with a made-up office (office.mjs): Everything, the Map and its editing,
// Collect, Timeline, Analysis, the full pages and Findings, on a wide window and a phone.
//
//   node tests/e2e/intel.mjs [dist] [--out DIR]     (after npm run build)
import fs from "node:fs";
import { check, main, open, run, tab } from "./app.mjs";
import { office } from "./office.mjs";

const at = process.argv.indexOf("--out"), out = at > 0 ? process.argv[at + 1] : "";
if (out) fs.mkdirSync(out, { recursive: true });
const shot = (page, name) => (out ? page.screenshot({ path: `${out}/${name}.png` }) : null);
const VIEWS = [["wide", { width: 1280, height: 800 }], ["phone", { width: 390, height: 844 }]];
const sub = (page, name) => page.locator("nav.subnav button").filter({ hasText: name }).click();
const has = (page, text) => page.getByText(text).filter({ visible: true }).first().waitFor({ timeout: 5000 }).then(() => true, () => false);
const go = async (page) => {
  await tab(page, "Intel");
  await page.locator(".atlas.intel").waitFor();
};
const fits = (page) => page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) <= innerWidth + 1 && [...document.querySelectorAll(".wsmain.scrolls, .fp-body, main.content")].every((e) => e.scrollWidth <= e.clientWidth + 1));

const jobs = [];
for (const [name, view] of VIEWS) {
  jobs.push(async () => {
    const page = await open(20, view, office());
    await go(page);
    check(await has(page, "The full picture"), `${name}: Everything opens with the full picture`);
    await shot(page, `${name}-everything`);
    check(await fits(page), `${name}: Everything fits the window`);
    await page.getByRole("button", { name: /See all/ }).click();
    await shot(page, `${name}-list`);
    await main(page).locator(".list-row").filter({ hasText: "cam-entrance" }).first().click();
    check(await has(page, "Factory password still works"), `${name}: an item's details show its problems`);
    await shot(page, `${name}-details`);
    await page.keyboard.press("Escape");
    for (const s of ["Collect", "Timeline", "Analysis"]) {
      await sub(page, s);
      await page.waitForTimeout(150);
      await shot(page, `${name}-${s.toLowerCase()}`);
      check(await fits(page), `${name}: ${s} fits the window`);
    }
    await page.close();
  });
  jobs.push(async () => {
    const page = await open(20, view, office());
    await go(page);
    await sub(page, "Everything");
    for (const [tile, title] of [["Schedules", "schedules"], ["Unusual traffic", "traffic"], ["Who has what", "who"], ["What's leaking", "leaks"], ["Someone leaving", "leave"]]) {
      await main(page).locator(".pb").filter({ hasText: tile }).click();
      await page.locator(".fullpage").waitFor();
      await page.waitForTimeout(250);
      await shot(page, `${name}-${title}`);
      check(await fits(page), `${name}: ${tile} opens and fits`);
      await page.goBack();
      await page.locator(".fullpage").waitFor({ state: "detached" });
    }
    await tab(page, "Findings");
    check(await has(page, "Open: 1 critical, 1 high, 1 medium"), `${name}: Findings sums up what is open`);
    await shot(page, `${name}-findings`);
    check(await fits(page), `${name}: Findings fits the window`);
    await main(page).locator(".list-row").filter({ hasText: "Remote Desktop" }).click();
    check(await has(page, "May be fixed"), `${name}: a finding says when it may be fixed`);
    await shot(page, `${name}-finding`);
    await page.close();
  });
  jobs.push(async () => {
    const page = await open(20, view, office());
    await go(page);
    await sub(page, "Map");
    const node = (t) => page.locator(".mapsvg .nd").filter({ hasText: t }).first();
    await node("gateway").waitFor();
    await shot(page, `${name}-map`);
    const box = async (t) => node(t).locator(".ring").boundingBox();
    const drag = async (a, dx, dy) => {
      const b = await box(a), x = b.x + b.width / 2, y = b.y + b.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 4 });
      await page.mouse.move(x + dx, y + dy, { steps: 4 });
      await page.mouse.up();
      await page.waitForTimeout(80);
    };
    const g0 = await box("gateway"), c0 = await box("files-01");
    await drag("gateway", 40, 20);
    const g1 = await box("gateway"), c1 = await box("files-01");
    check(Math.abs(g1.x - g0.x - 40) < 2 && Math.abs(c1.x - c0.x - 40) < 2, `${name}: a locked map only slides`);
    await page.getByRole("button", { name: "Edit map" }).click();
    await drag("gateway", 60, 0);
    const g2 = await box("gateway"), c2 = await box("files-01");
    check(Math.abs(g2.x - g1.x) > 30 && Math.abs(c2.x - c1.x) < 2, `${name}: with Edit map, one item moves and the rest stays`);
    await shot(page, `${name}-map-edit`);
    await page.keyboard.press("Control+z");
    await page.waitForTimeout(80);
    check(Math.abs((await box("gateway")).x - g1.x) < 2, `${name}: undo puts it back`);
    await page.keyboard.press("Control+Shift+z");
    await page.waitForTimeout(80);
    check(Math.abs((await box("gateway")).x - g2.x) < 2, `${name}: redo moves it again`);
    await page.getByRole("button", { name: /^Tidy/ }).click();
    await page.getByRole("button", { name: /^Auto/ }).click();
    await page.waitForTimeout(100);
    check(Math.abs((await box("gateway")).x - g1.x) < 60, `${name}: Tidy up and Auto layout run`);
    if (name === "wide") {
      // Connect the camera to the printer's... a person to a computer, by pulling a line.
      await node("Priya Nair").click();
      await page.locator("[data-pull]").first().waitFor();
      await page.waitForTimeout(120);
      const h = await page.locator("[data-pull] circle.hit").first().boundingBox(), to = await box("reception-pc");
      await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
      await page.mouse.down();
      await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
      await page.mouse.up();
      check(await has(page, /Priya Nair connected to reception-pc/), `${name}: pulling a line connects two items`);
      await shot(page, `${name}-map-joined`);
      await page.keyboard.press("Delete");
      check(await has(page, "Line deleted"), `${name}: Delete removes the selected line`);
    }
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await page.locator(".addgrid button").filter({ hasText: "Switch" }).click();
    check(await has(page, "Switch added"), `${name}: something can be added by hand`);
    await shot(page, `${name}-map-added`);
    check(await fits(page), `${name}: the map fits the window`);
    await page.waitForTimeout(1500);
    await page.reload();
    await page.locator("main.content .page").first().waitFor();
    await go(page);
    await sub(page, "Map");
    await page.getByRole("button", { name: "Edit map" }).click();
    check(await page.getByRole("button", { name: "Undo" }).isEnabled(), `${name}: undo still works after closing the app`);
    await page.close();
  });
}
await run(jobs);
