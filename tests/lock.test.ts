import { describe, expect, it } from "vitest";
import { AppLock, normalizeWords, rules, WORDS, type Storage } from "../src/lock/lock";

const FAST = () => ({ memoryKiB: 1024, iterations: 1, parallelism: 1 });
class Mem implements Storage {
  m = new Map<string, string>();
  getItem = (k: string) => this.m.get(k) ?? null;
  setItem = (k: string, v: string) => void this.m.set(k, v);
  removeItem = (k: string) => void this.m.delete(k);
}
const make = (store = new Mem(), clock = { t: 1_000_000 }, onWipe = async () => {}) => ({ lock: new AppLock(store, onWipe, () => clock.t, FAST), store, clock });

describe("PIN and password rules", () => {
  it("counts and says which rule isn't met yet", () => {
    expect(rules("pin", "12")).toMatchObject({ count: "2 / 12 digits", need: "2 more digits", ok: false });
    expect(rules("pin", "1234").need).toMatch(/most common/);
    expect(rules("pin", "2468")).toMatchObject({ ok: true, need: "" });
    expect(rules("pin", "12a4").need).toBe("Digits only");
    expect(rules("pin", "1".repeat(13)).ok).toBe(false);
    expect(rules("pin", "5555555").weak).toBe(true);
    expect(rules("password", "short")).toMatchObject({ count: "5 / 64 characters", need: "7 more characters" });
    expect(rules("password", "password1234").need).toMatch(/most common/);
    expect(rules("password", "abcdefghijklmnop")).toMatchObject({ ok: true, weak: true });
    expect(rules("password", "orbit-lantern-2026")).toMatchObject({ ok: true, weak: false, count: "18 / 64 characters" });
    expect(rules("password", "x".repeat(65)).ok).toBe(false);
  });

  it("reads recovery words with any spacing and case", () => {
    expect(WORDS).toHaveLength(256);
    expect(new Set(WORDS).size).toBe(256);
    const w = WORDS.slice(0, 12);
    expect(normalizeWords(`  ${w.join(",  ").toUpperCase()} `)).toBe(w.join(" "));
    expect(normalizeWords(w.slice(0, 11).join(" "))).toBeNull();
    expect(normalizeWords([...w.slice(0, 11), "xyzzy"].join(" "))).toBeNull();
  });
});

describe("app lock", () => {
  it("seals data that only the PIN or the recovery words open", async () => {
    const { lock, store } = make();
    const words = await lock.enable("pin", "2468");
    expect(words).toHaveLength(12);
    const sealed = lock.seal('{"secret":"client X"}');
    expect(sealed).not.toContain("client X");
    expect(AppLock.isSealed(sealed)).toBe(true);
    expect(JSON.stringify([...store.m.values()])).not.toContain("2468");

    // A fresh start: locked until unlocked.
    const again = make(store).lock;
    expect(again.unlocked).toBe(false);
    expect(() => again.open(sealed)).toThrow(/locked/);
    expect((await again.unlock("1357")).ok).toBe(false);
    expect((await again.unlock("2468")).ok).toBe(true);
    expect(again.open(sealed)).toBe('{"secret":"client X"}');

    const third = make(store).lock;
    expect(await third.recover("wrong words here")).toBe(false);
    expect(await third.recover(words.join(" "))).toBe(true);
    expect(third.open(sealed)).toBe('{"secret":"client X"}');
  });

  it("rejects tampered data", async () => {
    const { lock } = make();
    await lock.enable("password", "orbit-lantern-2026");
    const s = JSON.parse(lock.seal("hello"));
    s.keyId = "0000000000000000";
    expect(() => lock.open(JSON.stringify(s))).toThrow();
  });

  it("keeps the old PIN working until a new one is saved, then only the new one", async () => {
    const { lock, store } = make();
    await lock.enable("pin", "2468");
    const sealed = lock.seal("data");
    await lock.change("password", "orbit-lantern-2026");
    const b = make(store).lock;
    expect((await b.unlock("2468")).ok).toBe(false);
    expect((await b.unlock("orbit-lantern-2026")).ok).toBe(true);
    expect(b.open(sealed)).toBe("data"); // re-wrapped, not re-encrypted
    expect(b.config()!.kind).toBe("password");
  });

  it("waits after 5 wrong tries, doubling, and resets after a right one", async () => {
    const { lock, clock } = make();
    await lock.enable("pin", "2468");
    lock.lock();
    for (let i = 1; i <= 4; i++) expect(await lock.unlock("0000")).toMatchObject({ ok: false, wrong: i, waitMs: 0 });
    expect(await lock.unlock("0000")).toMatchObject({ ok: false, wrong: 5, waitMs: 30_000 });
    expect(await lock.unlock("2468")).toMatchObject({ ok: false, waitMs: 30_000 }); // even the right PIN waits
    clock.t += 30_000;
    for (let i = 6; i <= 9; i++) await lock.unlock("0000");
    expect(await lock.unlock("0000")).toMatchObject({ wrong: 10, waitMs: 60_000 });
    clock.t += 60_000;
    expect((await lock.unlock("2468")).ok).toBe(true);
    expect(lock.config()!.wrong).toBe(0);
  });

  it("erases on the 10th wrong try only when that's turned on", async () => {
    let wiped = 0;
    const { lock, clock } = make(new Mem(), { t: 0 }, async () => void wiped++);
    await lock.enable("pin", "2468");
    lock.setOptions({ wipe: true });
    lock.lock();
    let r;
    for (let i = 1; i <= 10; i++) {
      r = await lock.unlock("0000");
      clock.t += 60 * 60 * 1000;
    }
    expect(r).toMatchObject({ ok: false, wiped: true });
    expect(wiped).toBe(1);
    expect(lock.enabled).toBe(false);
  });

  it("passes data through untouched when the lock is off, and stops sealing when turned off", async () => {
    const { lock } = make();
    expect(lock.seal("plain")).toBe("plain");
    expect(lock.open("plain")).toBe("plain");
    await lock.enable("pin", "2468");
    expect(lock.seal("x")).not.toBe("x");
    lock.disable();
    expect(lock.seal("x")).toBe("x");
  });
});
