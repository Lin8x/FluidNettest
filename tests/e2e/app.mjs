// The web build running with a stand-in for the desktop app's engine that answers slowly, for the
// tests that click through the app (keep.mjs, history.mjs).
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const dist = path.resolve(process.argv[2]?.startsWith("--") ? path.join(repo, "dist") : (process.argv[2] ?? path.join(repo, "dist")));
let failed = false;
export const check = (cond, m) => (cond ? console.log(`\x1b[32m✓\x1b[0m ${m}`) : (console.log(`\x1b[31m✗\x1b[0m ${m}`), (failed = true)));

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
export const TOOLS = [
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

/** Opens a quick test, or the first project of `workspace` when there is one. */
export async function open(delay, view = { width: 1280, height: 800 }, workspace = null, saved = {}) {
  const page = await browser.newPage({ viewport: view });
  page.setDefaultTimeout(6_000);
  page.on("pageerror", (e) => check(false, `page error: ${e.message}`));
  await page.addInitScript(
    ({ ANSWERS, delay, workspace, saved }) => {
      for (const [k, v] of Object.entries(saved)) localStorage.setItem(k, v);
      let cb = 0;
      if (workspace && !localStorage.getItem("test.workspace")) localStorage.setItem("test.workspace", workspace);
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
          if (cmd === "workspace_save") return void localStorage.setItem("test.workspace", args.data);
          if (cmd === "workspace_load") return localStorage.getItem("test.workspace");
          if (cmd === "secrets_load") return {};
          if (cmd === "term_open") return "SHA256:kept";
          if (cmd !== "tool") return null;
          if (!slow.has(args.name)) await new Promise((r) => setTimeout(r, delay));
          if (!(args.name in ANSWERS)) throw new Error("not in this test");
          return structuredClone(ANSWERS[args.name]);
        },
      };
    },
    { ANSWERS, delay, saved, workspace: workspace && JSON.stringify(workspace) },
  );
  await page.goto(workspace ? `${url}#/overview` : url);
  if (!workspace) await page.getByRole("button", { name: "Quick test" }).first().click();
  await page.locator("main.content .page").first().waitFor();
  return page;
}
export const tab = (page, name) => page.locator("aside.side .nav-item, nav.tabbar .tab").filter({ hasText: name }).filter({ visible: true }).first().click();
export const main = (page) => page.locator("main.content");
export const agree = async (page) => {
  const yes = page.getByRole("button", { name: /Yes, add to scope|I'm authorized/ });
  await yes.click({ timeout: 700 }).catch(() => {});
};
export const has = (page, text) => main(page).getByText(text).first().waitFor({ timeout: 6000 }).then(() => true, () => false);

/** Runs the jobs four at a time, so the waits overlap, then ends the test. */
export async function run(jobs) {
  await Promise.all(
    [0, 1, 2, 3].map(async () => {
      for (let j = jobs.shift(); j; j = jobs.shift()) await j().catch((e) => check(false, String(e.message ?? e)));
    }),
  );
  await browser.close();
  server.kill();
  process.exit(failed ? 1 : 0);
}
