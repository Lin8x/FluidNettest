// Nothing is lost by going to another screen: every tool, the port scan, Find devices, the server
// audit and an SSH terminal are started, left while they run, and looked at again. The web build
// runs with a stand-in for the desktop app's engine that answers slowly.
//
//   node tests/e2e/keep.mjs [dist]     (after npm run build)
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const dist = path.resolve(process.argv[2] ?? path.join(repo, "dist"));
let failed = false;
const check = (cond, m) => (cond ? console.log(`\x1b[32m✓\x1b[0m ${m}`) : (console.log(`\x1b[31m✗\x1b[0m ${m}`), (failed = true)));

const port = 20000 + Math.floor(Math.random() * 20000);
const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", dist], { stdio: "ignore" });
const url = `http://127.0.0.1:${port}/`;
await new Promise((r) => setTimeout(r, 800));
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});

const checks = [{ id: "x", title: "Kept check", severity: "low", detail: "d" }];
const ANSWERS = {
  ports: [{ host: "192.168.1.9", ip: "192.168.1.9", port: 22, open: true, service: "SSH", ms: 3 }],
  discover: { targets: "192.168.1.0/24", scanned: 254, devices: [{ ip: "192.168.1.77", hostname: "kept.lan", mac: "", vendor: "", ports: [80], services: [], ms: 1, via: [], kind: "" }] },
  ping: { host: "a", ip: "10.9.8.7", port: 443, times: [1], sent: 1, received: 1, min: 1, avg: 1, max: 1 },
  dns: [{ name: "a", type: "A", ms: 1, records: [{ name: "a", type: "A", ttl: 60, data: "10.9.8.7" }] }],
  http_review: { url: "a", final_url: "https://10.9.8.7/", status: 200, hops: [], headers: [], tech: [], score: 80, grade: "B", checks },
  http: { url: "a", status: 200, reason: "OK", version: "HTTP/2", headers: [], body: "10.9.8.7", truncated: false, bytes: 8, ms: 1 },
  domain: { domain: "a", mx: ["10.9.8.7"], ns: [], spf: null, dmarc: null, dkim: [], mta_sts: null, tls_rpt: null, caa: [], dnssec: true, checks },
  traceroute: { host: "a", ip: "10.9.8.7", hops: [{ ttl: 1, ip: "10.9.8.7", times: [1] }], reached: true },
  leak_test: { vpn: null, ipv4: { ip: "10.9.8.7", owner: "o", country: "" }, ipv6: null, resolvers: [], checks },
  default_creds: { hits: [], safe: ["10.9.8.7"], skipped: [] },
  vuln_match: { matches: [], rules: 1 },
  bt_scan: [{ address: "10.9.8.7", name: "Kept", rssi: -50, companies: [], services: [] }],
  wifi_scan: [{ ssid: "10.9.8.7", bssid: "aa", band: "2.4", channel: 6, signal: -50, connected: true }],
  cell_info: { operator: "10.9.8.7", country: "", sim: "", cells: [] },
  nfc_read: { id: "10.9.8.7", techs: ["NfcA"] },
  intel_ct: { domain: "a", names: ["10.9.8.7.example"] },
  oui: { vendor: "10.9.8.7" },
  wol: { message: "Sent" },
  audit_server: { host: "a", fingerprint: "SHA256:kept", os: "Debian 10.9.8.7", kernel: "6", uptime_days: 1, root: true, updates: 0, security_updates: 0, listeners: [], services: [], failed: [], disks: [], docker: false, score: 90, grade: "A", checks },
  network_info: { primary: "eth0", local_ip: "192.168.1.5", cidr: "192.168.1.0/24", gateway: "192.168.1.1", dns: [], private_dns: "", ssid: "", kind: "ethernet", hostname: "me", interfaces: [] },
};
// Tools on the Tools screen: [id, what to type, the button]. All answer with 10.9.8.7.
const TOOLS = [
  ["ping", "kept.example", "Ping"],
  ["dns", "kept.example", "Look up"],
  ["web", "https://kept.example", "Review site"],
  ["http", "https://kept.example", "Send"],
  ["domain", "kept.example", "Check domain"],
  ["trace", "kept.example", "Trace"],
  ["leak", "", "Run leak test"],
  ["recon", "kept.example", "Look up"],
  ["defcreds", "192.168.1.8", "Check"],
  ["bt", "", "Start scanning"],
  ["chan", "", "Scan channels"],
  ["cell", "", "Read cell info"],
  ["nfc", "", "Read a tag"],
];

async function open(delay, view = { width: 1280, height: 800 }) {
  const page = await browser.newPage({ viewport: view });
  page.setDefaultTimeout(10_000);
  page.on("pageerror", (e) => check(false, `page error: ${e.message}`));
  await page.addInitScript(
    ({ ANSWERS, delay }) => {
      let cb = 0;
      window.calls = [];
      const slow = new Set(["network_info", "public_ip", "local_networks"]);
      window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} };
      window.__TAURI_INTERNALS__ = {
        metadata: { currentWindow: { label: "main" }, currentWebview: { label: "main" } },
        transformCallback: (f) => ((window[`_${++cb}`] = f), cb),
        unregisterCallback() {},
        convertFileSrc: (x) => x,
        async invoke(cmd, args) {
          window.calls.push(cmd === "tool" ? args.name : cmd);
          if (cmd === "plugin:event|listen") return ++cb;
          if (cmd === "secrets_load") return {};
          if (cmd === "term_open") return "SHA256:kept";
          if (cmd !== "tool") return null;
          if (!slow.has(args.name)) await new Promise((r) => setTimeout(r, delay));
          if (!(args.name in ANSWERS)) throw new Error("not in this test");
          return structuredClone(ANSWERS[args.name]);
        },
      };
    },
    { ANSWERS, delay },
  );
  await page.goto(url);
  await page.getByRole("button", { name: "Quick test" }).first().click();
  await page.locator("main.content .page").first().waitFor();
  return page;
}
const tab = (page, name) => page.locator("aside.side .nav-item, nav.tabbar .tab").filter({ hasText: name }).filter({ visible: true }).first().click();
const main = (page) => page.locator("main.content");
const agree = async (page) => {
  const yes = page.getByRole("button", { name: /Yes, add to scope|I'm authorized/ });
  await yes.click({ timeout: 700 }).catch(() => {});
};
const has = (page, text) => main(page).getByText(text).first().waitFor({ timeout: 6000 }).then(() => true, () => false);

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

const jobs = [scan, projects, devices, hosts, mtr, ...TOOLS.map((t) => () => tool(t))];
// Four at a time, so the waits overlap.
await Promise.all(
  [0, 1, 2, 3].map(async () => {
    for (let j = jobs.shift(); j; j = jobs.shift()) await j().catch((e) => check(false, String(e.message ?? e)));
  }),
);
await browser.close();
server.kill();
process.exit(failed ? 1 : 0);
