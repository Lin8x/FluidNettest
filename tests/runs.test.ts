import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const KEY = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));
/** The module as after starting the app again. */
async function start(projects: string[] | null = ["a", "b"], key = KEY) {
  vi.resetModules();
  const m = await import("../src/ui/runs.svelte");
  await m.openRuns(key, projects);
  return m;
}
const raw = (store: string) =>
  new Promise<{ id: string; data: string }[]>((ok, no) => {
    const open = indexedDB.open("fluidnettest-runs", 1);
    open.onerror = () => no(open.error);
    open.onsuccess = () => {
      const r = open.result.transaction(store).objectStore(store).getAll();
      r.onsuccess = () => (open.result.close(), ok(r.result));
    };
  });
/** Waits for the writes (reading a result waits for them). */
const saved = (m: Awaited<ReturnType<typeof start>>) => m.loadResult("none");

beforeEach(() => new Promise<void>((ok) => (indexedDB.deleteDatabase("fluidnettest-runs").onsuccess = () => ok())));

describe("saved runs", () => {
  it("keeps a run with its results, encrypted, after a restart", async () => {
    let m = await start();
    const id = m.startRun("a", { tool: "scan", target: "nas.example", args: { target: "nas.example" } });
    expect(m.listRuns("a")[0]).toMatchObject({ id, status: "running", ended: null });
    m.endRun(id, "ok", "1 open port", [{ port: 22 }]);
    await saved(m);
    expect(JSON.stringify([await raw("heads"), await raw("results")])).not.toMatch(/nas\.example|port/);
    m = await start();
    expect(m.listRuns("a")).toMatchObject([{ id, project: "a", tool: "scan", target: "nas.example", args: { target: "nas.example" }, status: "ok", summary: "1 open port" }]);
    expect(await m.loadResult(id)).toEqual([{ port: 22 }]);
    expect(m.listRuns("b")).toEqual([]);
  });

  it("marks a run as stopped when the app closed before it ended", async () => {
    let m = await start();
    const id = m.startRun("a", { tool: "ping" });
    await saved(m);
    m = await start();
    expect(m.find(id)).toMatchObject({ status: "stopped" });
    expect(await m.loadResult(id)).toBeNull();
  });

  it("keeps the last 200 of each project, and never drops one that is running", async () => {
    let m = await start();
    const long = m.startRun("a", { tool: "trace" });
    const other = m.startRun("b", { tool: "ping" });
    for (let i = 0; i < 205; i++) m.endRun(m.startRun("a", { tool: "ping" }), "ok", String(i), i);
    expect(m.listRuns("a")).toHaveLength(m.KEEP + 1);
    expect(m.find(long)).toBeTruthy();
    m.endRun(other, "ok", "");
    await saved(m);
    expect(await raw("results")).toHaveLength(m.KEEP);
    m = await start();
    expect(m.find(other)).toBeTruthy();
  });

  it("writes a quick test only once it's kept as a project", async () => {
    const m = await start();
    m.holdRuns("a");
    const id = m.startRun("a", { tool: "dns" });
    m.endRun(id, "ok", "2 records", ["x"]);
    await saved(m);
    expect(await raw("heads")).toEqual([]);
    expect(await m.loadResult(id)).toEqual(["x"]);
    m.keepRuns("a");
    await saved(m);
    expect(await raw("results")).toHaveLength(1);
  });

  it("removes runs with their project, when cleared, and when their project is gone at start", async () => {
    let m = await start();
    const add = (p: string) => (m.endRun(m.startRun(p, { tool: "dns" }), "ok", "", 1), m.listRuns(p)[0].id);
    add("a");
    const live = m.startRun("a", { tool: "scan" });
    const b = add("b");
    m.clearRuns("a");
    expect(m.listRuns("a").map((r) => r.id)).toEqual([live]);
    m.forgetRuns("a");
    m.endRun(live, "ok", "late", 1); // its project was deleted meanwhile
    await saved(m);
    expect((await raw("heads")).map((r) => r.id)).toEqual([b]);
    m = await start([]);
    await saved(m);
    expect([...(await raw("heads")), ...(await raw("results"))]).toEqual([]);
  });

  it("deletes nothing when the projects couldn't be read", async () => {
    let m = await start();
    m.endRun(m.startRun("a", { tool: "dns" }), "ok", "", 1);
    await saved(m);
    m = await start(null);
    await saved(m);
    expect(await raw("heads")).toHaveLength(1);
  });
});
