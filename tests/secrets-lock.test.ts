import { beforeEach, describe, expect, it } from "vitest";
import { AppLock, type Storage } from "../src/lock/lock";

class Mem implements Storage {
  m = new Map<string, string>();
  getItem = (k: string) => this.m.get(k) ?? null;
  setItem = (k: string, v: string) => void this.m.set(k, v);
  removeItem = (k: string) => void this.m.delete(k);
  clear = () => this.m.clear();
}
const ls = new Mem();
(globalThis as { localStorage?: Storage }).localStorage = ls;
const FAST = () => ({ memoryKiB: 1024, iterations: 1, parallelism: 1 });

describe("saved passwords and keys under the app lock", () => {
  beforeEach(() => ls.clear());

  it("are sealed under the lock, unreadable while locked, and plain again when it's off", async () => {
    const env = await import("../src/backup/env");
    const lock = new AppLock(new Mem(), async () => {}, Date.now, FAST);
    env.setSecretsLock(lock);
    await env.secrets.set("host:h1", "password", "hunter2-very-secret");
    await lock.enable("pin", "2468");
    await env.resealSecrets();
    const stored = ls.getItem("fluidnettest.secrets")!;
    expect(stored).not.toContain("hunter2");
    expect(stored).toContain("__fluidnettest_locked__");

    lock.lock();
    env.forgetSecrets();
    await expect(env.secrets.get("host:h1", "password")).rejects.toThrow(/locked/);
    expect((await lock.unlock("2468")).ok).toBe(true);
    expect(await env.secrets.get("host:h1", "password")).toBe("hunter2-very-secret");

    await env.resealSecrets();
    lock.disable();
    await env.resealSecrets();
    expect(ls.getItem("fluidnettest.secrets")).toContain("hunter2-very-secret");
  });
});
