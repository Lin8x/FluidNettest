// Nothing is lost by going to another screen: every tool, the port scan, Find devices, the server
// audit and an SSH terminal are started, left while they run, and looked at again. The web build
// runs with a stand-in for the desktop app's engine that answers slowly.
//
//   node tests/e2e/keep.mjs [dist]     (after npm run build)
import { agree, check, has, main, open, run, tab, TOOLS } from "./app.mjs";

async function tool([id, text, button]) {
  const page = await open(1500);
  await page.evaluate((t) => (location.hash = `#/tools/${t}`), id);
  const input = main(page).locator("input.field").first();
  if (text) await input.fill(text);
  await main(page).getByRole("button", { name: button, exact: true }).first().click();
  if (text) await agree(page);
  await tab(page, "Findings");
  await main(page).getByRole("heading", { name: "Findings" }).waitFor();
  await tab(page, "Tools");
  const back = (await page.evaluate(() => location.hash)) === `#/tools/${id}`;
  const typed = !text || (await input.inputValue()) === text;
  check(back && typed && (await has(page, /10\.9\.8\.7/)), `${id}: left while running; back at the tool${text ? ", with what was typed" : ""} and its result`);
  await page.close();
}

async function scan() {
  const page = await open(2500);
  await tab(page, "Scan");
  await page.fill("#scan-target", "192.168.1.9");
  await main(page).getByRole("button", { name: /Start scan/ }).click();
  await agree(page);
  await tab(page, "Findings");
  await page.waitForTimeout(1200);
  await tab(page, "Scan");
  check(/Scanning… [1-9]/.test(await main(page).innerText()), "port scan: still running, with its time, after another tab");
  check((await page.inputValue("#scan-target")) === "192.168.1.9", "port scan: the target is still there");
  await tab(page, "Tools");
  await page.waitForTimeout(2000);
  await tab(page, "Scan");
  check(await has(page, "SSH"), "port scan: finished on another tab, results shown");
  await page.close();
}

// A run started in one project never lands in another.
async function projects() {
  const page = await open(1500);
  const list = () => page.evaluate(() => (location.hash = "#/projects"));
  const make = async (name) => {
    await list();
    await page.waitForTimeout(150);
    if (!(await page.getByRole("button", { name: /^Blank/ }).count())) await main(page).getByRole("button", { name: "New", exact: true }).click();
    await page.getByRole("button", { name: /^Blank/ }).click();
    await page.locator(".modal input").fill(name);
    await page.keyboard.press("Enter");
    await main(page).getByText(/Find devices/).first().waitFor();
  };
  const ping = () => page.evaluate(() => (location.hash = "#/tools/ping"));
  const input = main(page).locator("input.field").first();
  await make("Kept one");
  await ping();
  await input.fill("kept.example");
  await main(page).getByRole("button", { name: "Ping", exact: true }).click();
  await agree(page);
  await make("Kept two");
  await page.waitForTimeout(1600);
  await ping();
  check((await input.inputValue()) === "" && !(await main(page).innerText()).includes("10.9.8.7"), "two projects: nothing shows up in the other one");
  await list();
  await main(page).getByText("Kept one").first().click();
  await main(page).getByText(/Find devices/).first().waitFor();
  await ping();
  check((await input.inputValue()) === "kept.example" && (await has(page, /10\.9\.8\.7/)), "two projects: the run finished in the one it was started in");
  await page.close();
}

async function devices() {
  const page = await open(1500, { width: 390, height: 844 });
  await main(page).getByRole("button", { name: /Find devices/ }).first().click();
  await agree(page);
  await tab(page, "Scan");
  await page.waitForTimeout(1800);
  await tab(page, "Overview");
  check(await has(page, "kept.lan"), "Find devices: finished on another tab, device in the list");
  await page.close();
}

async function hosts() {
  const page = await open(1500);
  await page.evaluate(() => (location.hash = "#/hosts"));
  await main(page).getByRole("button", { name: /Add login/ }).first().click();
  await page.fill("#h-name", "nas");
  await page.fill("#h-addr", "192.168.1.20");
  await tab(page, "Findings");
  await tab(page, "Overview");
  check((await page.inputValue("#h-addr")) === "192.168.1.20", "saved logins: a half-filled form is still there");
  await main(page).getByRole("button", { name: "Save", exact: true }).click();
  await main(page).getByRole("button", { name: "Terminal" }).click();
  await main(page).getByText(/Connected/).waitFor();
  await tab(page, "Findings");
  await tab(page, "Overview");
  const calls = await page.evaluate(() => window.calls);
  check((await has(page, /Connected/)) && (await main(page).locator(".xterm").count()) === 1 && calls.filter((c) => c === "term_open").length === 1 && !calls.includes("term_close"), "SSH terminal: the same connection after another tab");
  await main(page).getByRole("button", { name: "Close" }).click();
  await page.waitForTimeout(100);
  check((await page.evaluate(() => window.calls)).includes("term_close"), "SSH terminal: Close ends it");
  await page.evaluate(() => (location.hash = "#/audit"));
  await main(page).getByRole("button", { name: "Run audit" }).click();
  await agree(page);
  await tab(page, "Findings");
  await tab(page, "Overview");
  check(await has(page, /Debian 10\.9\.8\.7/), "server audit: finished after leaving, results shown");
  await page.close();
}

async function mtr() {
  const page = await open(100);
  await page.evaluate(() => (location.hash = "#/tools/trace"));
  await main(page).locator("input.field").first().fill("kept.example");
  await main(page).getByRole("checkbox").check();
  await main(page).getByRole("button", { name: "Trace", exact: true }).click();
  await agree(page);
  await tab(page, "Findings");
  await page.waitForTimeout(2600);
  await tab(page, "Tools");
  const runs = Number(/· (\d+) runs/.exec(await main(page).innerText())?.[1] ?? 0);
  check(runs >= 2, `MTR kept adding runs on another tab (${runs})`);
  await main(page).getByRole("button", { name: "Stop" }).click();
  check(await main(page).getByRole("button", { name: "Trace", exact: true }).waitFor({ timeout: 4000 }).then(() => true, () => false), "MTR: Stop still works after coming back");
  await page.close();
}

await run([scan, projects, devices, hosts, mtr, ...TOOLS.map((t) => () => tool(t))]);
