// Schedules: a tool that runs by itself while the app is open, and jobs handed to a stand-in
// Agent, whose answers land in the project the next time the app looks.
//
//   node tests/e2e/schedule.mjs [dist]     (after npm run build)
import { check, open, run, tab } from "./app.mjs";
import { office } from "./office.mjs";

const AGENT = "https://agent.example";
const has = (page, text, timeout = 5000) => page.getByText(text).filter({ visible: true }).first().waitFor({ timeout }).then(() => true, () => false);
const net = { primary: "eth0", local_ip: "10.20.0.5", cidr: "10.20.0.0/24", gateway: "10.20.0.1", dns: [], private_dns: "", ssid: "", kind: "ethernet", hostname: "agent", interfaces: [] };
const hour = 3_600_000;

const jobs = [];
jobs.push(async () => {
  const p = office();
  // Yesterday's run was missed while the app was closed.
  p.projects[0].jobs = [{ id: "web", use: "own", mode: "daily", at: "00:00", since: Date.now() - 48 * hour, tell: "none" }];
  const page = await open(20, { width: 1280, height: 800 }, p);
  await page.waitForFunction(() => window.calls.includes("http_review"), null, { timeout: 25_000 });
  check(true, "a missed run starts after the app opens");
  await page.waitForTimeout(1500);
  check(!(await page.getByText(/finished/).count()), "a run nobody watched stays quiet when told to");
  const n = await page.evaluate(() => window.calls.filter((x) => x === "ports" || x === "default_creds").length);
  check(n === 0, "nothing else starts");
  await tab(page, "Tools");
  check(await has(page, /1 tool runs by itself/), "Tools says how many run by themselves");
  await page.getByRole("button", { name: /^Port scan/ }).click();
  await page.getByRole("checkbox", { name: "Run on a schedule" }).click();
  check(await has(page, /Every day at 02:00/), "a tool's own switch puts it on a schedule");
  await page.getByRole("button", { name: "All schedules" }).click();
  check(await has(page, "2 running by themselves"), "Schedules lists both");
  await page.close();
});
jobs.push(async () => {
  const p = office(), sent = [], gone = [];
  p.projects[0].jobs = [
    { id: "scan", use: "own", mode: "daily", at: "02:00", where: "agent", since: 1 },
    { id: "ping", use: "own", mode: "hourly", where: "agent", since: 1 },
    { id: "signin", use: "own", mode: "daily", at: "02:00", where: "agent", since: Date.now(), device: "other" },
  ];
  const page = await open(20, { width: 1280, height: 800 }, p, { "fluidnettest.sync": JSON.stringify({ server: AGENT, token: "test", device: "d", user: "ann", admin: true }) });
  await page.route(`${AGENT}/**`, async (r) => {
    const q = r.request(), path = new URL(q.url()).pathname.replace("/api/v1/agent/", "");
    const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    const json = (body, status = 200) => r.fulfill({ status, headers, json: body });
    if (q.method() === "OPTIONS") return r.fulfill({ status: 204, headers });
    if (path === "tools/network_info") return json(net);
    if (q.method() === "PUT") return sent.push(q.postDataJSON()), json({ ok: true });
    if (q.method() === "DELETE") return gone.push(path), json({ ok: true });
    if (path === "results") return json({ results: gone.length ? [] : [{ seq: 7, project: "office", job: "scan", at: Date.now() - 6 * hour }] });
    if (path === "results/7") return json({ ended: Date.now() - 6 * hour + 60_000, calls: [{ tool: "ports", args: { targets: ["10.20.0.21"] }, result: [{ host: "10.20.0.21", ip: "10.20.0.21", port: 5900, open: true, service: "VNC", banner: "", ms: 3 }] }] });
    return json({ error: "no such thing" }, 404);
  });
  for (let i = 0; i < 50 && !gone.length; i++) await page.waitForTimeout(500);
  check(sent.length === 1, "the plan is sent to the Agent once");
  const b = sent[0] ?? { jobs: [] }, scan = b.jobs.find((j) => j.id === "scan");
  check(b.jobs.map((j) => j.id).sort().join() === "ping,scan", "only jobs the Agent may run are sent, never signing in to devices");
  check(scan?.local && b.net?.gateway === "10.20.0.1" && scan.calls[0].args.targets.every((t) => t.startsWith("10.20.0.")), "scans are tied to the project's network and scope");
  check(new Date(b.until).getFullYear() === 2027 && b.offsets.length > 0, "the plan ends with the client's permission");
  check(gone.includes("results/7"), "the Agent forgets an answer once the app has it");
  await tab(page, "Intel");
  await page.locator("nav.subnav button").filter({ hasText: "Timeline" }).click();
  check(await has(page, /VNC|5900/), "what the Agent found is in the Timeline");
  await page.close();
});
await run(jobs);
