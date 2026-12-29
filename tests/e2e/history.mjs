// History: every tool's run is listed and opens with its saved results after the app was closed,
// in a stand-in for the desktop app (app.mjs).
//
//   node tests/e2e/history.mjs [dist]     (after npm run build)
import { agree, check, has, main, open, run, tab, TOOLS } from "./app.mjs";

const at = (page, hash) => page.evaluate((h) => (location.hash = h), hash);
const rows = (page) => main(page).locator("button.run");
/** A saved project, so the runs are written. */
async function project(delay, view) {
  const page = await open(delay, view);
  await at(page, "#/projects");
  await page.waitForTimeout(200);
  if (!(await page.getByRole("button", { name: /^Blank/ }).count())) await main(page).getByRole("button", { name: "New", exact: true }).click();
  await page.getByRole("button", { name: /^Blank/ }).click();
  await page.locator(".modal input").fill("Kept one");
  await page.keyboard.press("Enter");
  await main(page).getByText(/Find devices/).first().waitFor();
  return page;
}
/** Closes the app and opens it again. */
async function restart(page, hash) {
  await page.waitForTimeout(900); // saving the workspace waits for a pause
  await at(page, hash);
  await page.reload();
  await main(page).locator(".page").first().waitFor();
  const yes = main(page).getByText("Kept one").first();
  if ((await page.evaluate(() => location.hash)) === "#/projects") await yes.click();
  await at(page, hash);
}

async function tool([id, text, button]) {
  const page = await project(60);
  await at(page, `#/tools/${id}`);
  const input = main(page).locator("input.field").first();
  if (text) await input.fill(text);
  await main(page).getByRole("button", { name: button, exact: true }).first().click();
  if (text) await agree(page);
  await has(page, /10\.9\.8\.7/);
  await restart(page, "#/history");
  await rows(page).first().waitFor();
  const one = (await rows(page).count()) === 1;
  await rows(page).first().click();
  const back = (await has(page, /10\.9\.8\.7/)) && (await page.evaluate(() => location.hash)) === `#/tools/${id}`;
  const typed = !text || (await input.inputValue()) === text;
  const says = await has(page, /From today/);
  check(one && back && typed && says, `${id}: one run in History, opened with its results after a restart`);
  await main(page).getByRole("button", { name: "Close", exact: true }).click();
  check(!(await main(page).innerText()).match(/From today|10\.9\.8\.7:443/) && (!text || (await input.inputValue()) === ""), `${id}: Close goes back to what was there`);
  await page.close();
}

async function scans() {
  const page = await project(2500);
  await tab(page, "Scan");
  const scan = async (t) => {
    await page.fill("#scan-target", t);
    await main(page).getByRole("button", { name: /Start scan/ }).click();
    await agree(page);
  };
  await scan("192.168.1.9");
  await main(page).getByText("SSH").first().waitFor();
  await scan("192.168.1.10");
  await tab(page, "Findings");
  check((await page.locator("aside.side .run-dot").count()) === 1, "a dot on the Scan tab while it runs");
  const show = page.locator(".toast button", { hasText: "Show" });
  await show.waitFor();
  check(/Port scan of 192\.168\.1\.10 finished: 1 open port/.test(await page.locator(".toasts").innerText()), "a message when it ends on another tab");
  await show.click();
  check((await has(page, "SSH")) && !(await main(page).innerText()).includes("From today"), "Show opens the results");
  await page.fill("#scan-target", "half typed");
  await main(page).locator(".earlier button.run").first().click();
  await main(page).getByText(/From today/).waitFor();
  check((await page.inputValue("#scan-target")) === "192.168.1.9", "an earlier scan opens in place, with its target");
  await main(page).getByRole("button", { name: "Close", exact: true }).click();
  check((await page.inputValue("#scan-target")) === "half typed" && (await has(page, "SSH")), "Close brings back the results and what was typed");
  // Closing the app in the middle of a scan.
  await scan("192.168.1.11");
  await page.reload();
  await main(page).locator(".page").first().waitFor();
  await at(page, "#/projects");
  await main(page).getByText("Kept one").first().click();
  await main(page).getByText(/Find devices/).first().waitFor();
  await at(page, "#/history");
  await rows(page).first().waitFor();
  check((await rows(page).count()) === 3 && /Stopped/i.test(await rows(page).first().innerText()), "a scan cut off by closing the app is listed as stopped");
  await page.getByLabel("Search history").fill("1.9");
  check((await rows(page).count()) === 1, "search finds one run");
  await rows(page).first().click();
  await main(page).getByRole("button", { name: "Run again" }).click();
  await agree(page);
  await main(page).getByText(/Scanning…/).waitFor({ state: "hidden" });
  check((await has(page, "SSH")) && !(await main(page).innerText()).includes("From today"), "Run again runs it with the same settings");
  await main(page).getByRole("button", { name: "History", exact: true }).click();
  await page.getByLabel("Search history").fill("");
  check((await rows(page).count()) === 4, "the new run is listed too");
  await main(page).getByRole("button", { name: "Clear", exact: true }).click();
  await page.locator(".modal").getByRole("button", { name: "Clear" }).click();
  check(await has(page, "Nothing run yet"), "Clear empties it");
  await page.close();
}

async function devices() {
  const page = await project(60, { width: 390, height: 844 });
  await main(page).getByRole("button", { name: /Find devices/ }).first().click();
  await agree(page);
  await main(page).getByText("kept.lan").first().waitFor();
  await restart(page, "#/history");
  await rows(page).first().click();
  check((await has(page, /From today/)) && (await has(page, "kept.lan")), "Find devices: opens with the devices it found");
  await page.close();
}

async function secrets() {
  const page = await project(60);
  await at(page, "#/tools/http");
  await main(page).getByLabel("URL").fill("https://dan:hunter2@kept.example/?token=hunter2&page=2");
  await main(page).getByLabel("Headers").fill("Authorization: Bearer hunter2\nAccept: text/html");
  await main(page).getByLabel("Body").fill("password=hunter2");
  await main(page).getByRole("button", { name: "Send", exact: true }).click();
  await agree(page);
  await has(page, /10\.9\.8\.7/);
  await restart(page, "#/history");
  await rows(page).first().click();
  await main(page).getByText(/From today/).waitFor();
  const got = [await main(page).getByLabel("URL").inputValue(), await main(page).getByLabel("Headers").inputValue(), await main(page).getByLabel("Body").inputValue()].join("|");
  check(got === "https://kept.example/?token=&page=2|Accept: text/html|" && !(await main(page).getByRole("button", { name: "Run again" }).count()), "HTTP request: sign-in details aren't saved");
  await page.close();
}

async function quick() {
  const page = await open(60);
  await at(page, "#/tools/ping");
  await main(page).locator("input.field").first().fill("kept.example");
  await main(page).getByRole("button", { name: "Ping", exact: true }).click();
  await agree(page);
  await has(page, /10\.9\.8\.7/);
  const saved = await page.evaluate(async () => (await new Promise((ok) => { const r = indexedDB.open("fluidnettest-runs", 1); r.onsuccess = () => { const q = r.result.transaction("heads").objectStore("heads").count(); q.onsuccess = () => ok(q.result); }; })));
  await at(page, "#/history");
  check(saved === 0 && (await rows(page).count()) === 1, "a quick test's runs are listed but not saved");
  await page.close();
}

async function others() {
  const page = await project(60);
  await page.route("https://api.pwnedpasswords.com/**", (r) => r.fulfill({ body: "0".repeat(35) + ":1", headers: { "access-control-allow-origin": "*" } }));
  await at(page, "#/hosts");
  await main(page).getByRole("button", { name: /Add login/ }).first().click();
  await page.fill("#h-name", "nas");
  await page.fill("#h-addr", "192.168.1.20");
  await main(page).getByRole("button", { name: "Save", exact: true }).click();
  await at(page, "#/audit");
  await main(page).getByRole("button", { name: "Run audit" }).click();
  await agree(page);
  await has(page, /Debian/);
  await at(page, "#/tools/breach");
  await main(page).getByLabel("Password", { exact: true }).fill("hunter2");
  await main(page).getByRole("button", { name: "Check", exact: true }).click();
  await has(page, /Not found in any/);
  await restart(page, "#/history");
  await rows(page).first().waitFor();
  const text = await main(page).innerText();
  check(/a password/.test(text) && !text.includes("hunter2"), "password check: listed without the password");
  await rows(page).nth(1).click();
  check((await has(page, /Debian 10\.9\.8\.7/)) && (await has(page, /From today/)), "server audit: opens with its results");
  await page.close();
}

// The activity list of 0.8 and older moves to History.
async function older() {
  const page = await project(60);
  await page.waitForTimeout(900);
  await page.evaluate(() => {
    const w = JSON.parse(localStorage.getItem("test.workspace"));
    w.history = [{ id: "old1", tool: "ports", target: "192.168.1.3", time: Date.now() - 86400000, ok: true, summary: "4 open ports" }];
    delete w.runsKey;
    localStorage.setItem("test.workspace", JSON.stringify(w));
  });
  await page.reload();
  await main(page).locator(".page").first().waitFor();
  await restart(page, "#/history");
  check((await has(page, "4 open ports")) && (await page.evaluate(() => JSON.parse(localStorage.getItem("test.workspace")).history.length)) === 0, "activity from older versions is in History");
  await rows(page).first().click();
  check((await has(page, /from before results were saved/)) && !(await main(page).getByRole("button", { name: "Run again" }).count()), "and says it has no saved results");
  await page.close();
}

await run([scans, devices, secrets, quick, others, older, ...TOOLS.map((t) => () => tool(t))]);
