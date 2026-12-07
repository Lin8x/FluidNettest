// Sync test in real browsers: two "devices" sign in to the server binary with the same sync
// passphrase, and the engagement made on the first one opens, decrypted, on the second. Run after npm run build and
// cargo build --release --manifest-path server/Cargo.toml:  node tests/e2e/sync.mjs
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const bin = ["server/target/release/fluidnettest-server", "server/target/debug/fluidnettest-server"].map((p) => path.resolve(p)).find((p) => fs.existsSync(p));
const data = fs.mkdtempSync(path.join(os.tmpdir(), "fnt-sync-"));
const port = 20000 + Math.floor(Math.random() * 20000);
const url = `http://127.0.0.1:${port}/`;
const server = spawn(bin, ["serve"], { env: { ...process.env, FNT_DATA: data, FNT_LISTEN: `127.0.0.1:${port}`, FNT_WEB_DIR: path.resolve("dist"), FNT_UPDATE: "off" }, stdio: "ignore" });
let failed = false;
const check = (cond, m) => (cond ? console.log(`\x1b[32m✓\x1b[0m ${m}`) : (console.log(`\x1b[31m✗\x1b[0m ${m}`), (failed = true)));

async function settings(page) {
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.locator(".page").getByRole("button", { name: /^Agent and sync/ }).click();
}
async function signIn(page, how) {
  await settings(page);
  await page.getByLabel("Name", { exact: true }).fill("dana");
  await page.getByLabel("Password", { exact: true }).fill("correct horse");
  await page.getByLabel("Sync passphrase").fill("tangerine bicycle orbit");
  await page.getByRole("button", { name: how, exact: true }).click();
}

for (let i = 0; i < 50 && !(await fetch(url + "readyz").then((r) => r.ok).catch(() => false)); i++) await new Promise((r) => setTimeout(r, 100));
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
try {
  const errors = [];
  const a = await (await browser.newContext()).newPage();
  a.on("pageerror", (e) => errors.push(e.message));
  await a.goto(url);
  const labName = "Office audit";
  // The app opens on Projects: make a blank project, then fill in its scope page.
  await a.getByRole("button", { name: /^Blank/ }).click();
  await a.locator(".modal input").fill(labName);
  await a.locator(".modal").getByRole("button", { name: "OK" }).click();
  await a.getByRole("button", { name: /Scope and report/ }).first().click();
  await a.locator("#e-name").fill(labName);
  await a.locator("#e-client").fill("Secret client name");
  await signIn(a, "Create account");
  await a.getByText("Up to date", { exact: true }).or(a.getByText(/waiting to send/)).waitFor({ timeout: 20000 });
  check(true, "device A signs up");
  await a.getByText("Up to date", { exact: true }).waitFor({ timeout: 20000 });
  check(true, `device A synced “${labName}”`);
  check(await a.getByText("(this device)").isVisible(), "linked devices list shows this device");
  const raw = fs.readdirSync(data, { recursive: true }).filter((f) => fs.statSync(path.join(data, String(f))).isFile()).map((f) => fs.readFileSync(path.join(data, String(f))).toString("latin1")).join("");
  check(!raw.includes("Secret client name") && !raw.includes(labName), "the server's data never contains the engagement in plain text");

  const b = await (await browser.newContext()).newPage();
  b.on("pageerror", (e) => errors.push(e.message));
  await b.goto(url);
  await signIn(b, "Sign in");
  await b.getByText("Up to date", { exact: true }).waitFor({ timeout: 20000 });
  check((await b.locator(".group .row", { hasText: "Last seen" }).count()) === 2, "both devices are linked");
  const synced = b.locator(".rec", { hasText: labName });
  await synced.waitFor({ timeout: 10000 });
  check(true, "the engagement shows under Synced engagements on device B");
  await synced.getByRole("button", { name: "Open" }).click();
  await b.waitForFunction((n) => document.title.includes(n), labName);
  await b.getByRole("button", { name: /Scope and report/ }).first().click();
  check((await b.locator("#e-client").inputValue()) === "Secret client name", `device B opened and decrypted “${labName}”`);
  check(errors.length === 0, `no page errors${errors.length ? ": " + errors.join("; ") : ""}`);
} catch (e) {
  console.error(e);
  failed = true;
} finally {
  await browser.close();
  server.kill();
  fs.rmSync(data, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
