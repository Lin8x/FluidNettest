import { describe, expect, it } from "vitest";
import { MemoryStore, SyncEngine, type Transport } from "../src/sync/engine";
import { deriveSyncKey, encrypted, openOp, sealOp, isSealed, WrongSyncKey, E2EE_TAG } from "../src/sync/e2ee";
import type { Op } from "../src/sync/ops";
import type { ProjectFile } from "../src/core/project";

const FAST = { memoryKiB: 1024, iterations: 1, parallelism: 1 };

class FakeServer {
  log: Op[] = [];
  transport(): Transport {
    return {
      push: async (ops) => void this.log.push(...ops),
      pull: async (since) => ({ ops: this.log.slice(since), next: this.log.length }),
    };
  }
}

const engagement = (secret: string): ProjectFile => ({
  format: "fluidnettest",
  version: 1,
  name: "Client X",
  created: "2026-01-01T00:00:00Z",
  modified: "2026-01-01T00:00:00Z",
  scope: { include: ["10.0.0.0/24"], exclude: [] },
  authorization: null,
  hosts: [{ id: "h1", name: "db", address: "10.0.0.5", port: 22, user: "root", auth: "key", notes: secret }],
  findings: [],
  notes: [],
});

describe("end-to-end encrypted sync", () => {
  it("syncs between devices while the server only sees sealed values", async () => {
    const s = new FakeServer();
    const ka = await deriveSyncKey("correct horse battery staple", "https://srv", "dan", FAST);
    const kb = await deriveSyncKey("correct horse battery staple", "https://srv", "Dan", FAST);
    expect(kb.id).toBe(ka.id);
    let n = 0;
    const a = new SyncEngine(new MemoryStore(), encrypted(s.transport(), ka), "A", null, () => `A-${++n}`);
    const b = new SyncEngine(new MemoryStore(), encrypted(s.transport(), kb), "B", null, () => `B-${++n}`);
    await a.commit("L", engagement("vault password is under the desk"));
    await a.sync();
    await b.sync();
    expect((await b.project("L"))!.hosts[0].notes).toBe("vault password is under the desk");
    const wire = JSON.stringify(s.log);
    for (const plain of ["vault password", "Client X", "10.0.0.5", "root"]) expect(wire).not.toContain(plain);
    expect(s.log.every((o) => isSealed(o.value))).toBe(true);
  });

  it("detects a different passphrase, a moved value and a plain value from the server", async () => {
    const k = await deriveSyncKey("correct horse battery staple", "https://srv", "dan", FAST);
    const other = await deriveSyncKey("another passphrase entirely", "https://srv", "dan", FAST);
    const op: Op = { id: "o1", lab: "L", entity: "host", key: "h1", field: "notes", value: "secret", hlc: "000000000000001-0000-A", node: "A" };
    const sealed = sealOp(op, k);
    expect(openOp(sealed, k).value).toBe("secret");
    expect(() => openOp(sealed, other)).toThrow(WrongSyncKey);
    expect(() => openOp({ ...sealed, field: "user" }, k)).toThrow(/altered/);
    expect(() => openOp({ ...sealed, lab: "L2" }, k)).toThrow(/altered/);
    expect(() => openOp(op, k)).toThrow(/unencrypted/);
    expect((sealed.value as { $e: string }).$e).toBe(E2EE_TAG);
  });
});
