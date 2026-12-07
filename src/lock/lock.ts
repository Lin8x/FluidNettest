// App lock: a PIN or a password that also protects the data on this device.
//
// A random 256-bit data key seals the workspace (XChaCha20-Poly1305) on top of the existing
// keychain or device-key layer. The data key is wrapped twice: by a key that Argon2id derives from
// the PIN or password, and by one derived from 12 recovery words. Unlocking is unwrapping, so a
// wrong PIN is simply a failed authentication check, the same work whatever was typed. Changing
// the PIN re-wraps the data key; the old PIN keeps working until the new one is saved.
//
// Wrong tries are counted here (5 misses: wait 30 s, doubling every 5 up to 15 min) and an optional
// erase runs on the 10th. These only slow down someone at the screen; the real protection against
// a copied disk is Argon2id plus the keychain or device key underneath.

import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";
import { argon2idRaw, b64, deviceKdfParams, hkdf, unb64, type KdfParams } from "../backup/archive";

export type LockKind = "pin" | "password";
export type LockAfter = "0" | "1" | "5" | "start";

export const LOCK_FORMAT = "fluidnettest-lock";
export const LOCKED_FORMAT = "fluidnettest-locked";
const VERSION = 1;
const ALG = "XChaCha20-Poly1305";
const KEY = "fluidnettest.lock";
export const WIPE_AT = 10;
export const WARN_FROM = 7;

interface Wrapped {
  kdf: KdfParams;
  salt: string;
  n: string;
  c: string;
}

export interface LockConfig {
  format: typeof LOCK_FORMAT;
  version: number;
  kind: LockKind;
  keyId: string;
  secret: Wrapped;
  recovery: Wrapped;
  wipe: boolean;
  after: LockAfter;
  wrong: number;
  until: number;
}

export interface Storage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

/** 256 short everyday words, 8 bits each: 12 of them are 96 bits, stretched by Argon2id. */
export const WORDS = [
  "able", "acid", "aged", "also", "area", "army", "away", "baby", "back", "ball", "band", "bank",
  "base", "bath", "bear", "beat", "bell", "belt", "bird", "blow", "blue", "boat", "body", "bone",
  "book", "boot", "born", "boss", "bowl", "bulk", "burn", "bush", "busy", "cafe", "cage", "cake",
  "call", "calm", "camp", "card", "care", "cart", "case", "cash", "cast", "cell", "chef", "chip",
  "city", "clay", "club", "coal", "coat", "code", "coin", "cold", "cook", "cool", "copy", "corn",
  "cost", "crew", "crop", "cube", "cure", "dark", "data", "date", "dawn", "deal", "deck", "deep",
  "deer", "desk", "dial", "diet", "dish", "dock", "door", "dove", "draw", "drum", "duck", "dust",
  "duty", "earn", "east", "easy", "echo", "edge", "exit", "face", "fact", "fair", "farm", "fast",
  "fern", "file", "film", "fire", "fish", "five", "flag", "flat", "flow", "foam", "fold", "folk",
  "food", "foot", "fork", "form", "fort", "four", "frog", "fuel", "full", "game", "gate", "gear",
  "gift", "girl", "glad", "glow", "goal", "gold", "golf", "good", "gown", "grid", "grin", "gulf",
  "hair", "half", "hall", "hand", "harp", "hawk", "heat", "herb", "hero", "hill", "hint", "home",
  "hook", "hope", "horn", "host", "hour", "huge", "idea", "iron", "isle", "jade", "jazz", "jump",
  "jury", "keen", "keep", "kind", "king", "kite", "knee", "knot", "lake", "lamp", "land", "lane",
  "last", "lava", "lawn", "leaf", "left", "lens", "life", "lift", "lime", "line", "lion", "list",
  "loaf", "lock", "loft", "long", "loop", "lord", "luck", "lung", "mail", "main", "mall", "mango",
  "maple", "mask", "meal", "meat", "melt", "menu", "mild", "milk", "mint", "mist", "mode", "moon",
  "moss", "moth", "move", "mule", "nail", "name", "navy", "neck", "nest", "news", "next", "nice",
  "nine", "node", "noon", "nose", "note", "oak", "oars", "oath", "open", "oval", "oven", "owl",
  "pace", "pack", "page", "palm", "park", "path", "peak", "pear", "pine", "pink", "pipe", "plan",
  "play", "plum", "poem", "pond", "pool", "port", "pose", "quiz", "race", "rain", "ramp", "rare",
  "reed", "rice", "ring", "road",];

const COMMON = new Set([
  "password", "password1", "password12", "password123", "password1234", "passw0rd", "123456789012", "1234567890ab", "qwertyuiop", "qwertyuiopas",
  "letmein", "letmein12345", "iloveyou", "iloveyou1234", "admin", "administrator", "welcome", "welcome12345", "monkey", "dragon", "football",
  "baseball", "sunshine", "princess", "trustno1", "abc123", "abcdefghijkl", "aaaaaaaaaaaa", "changeme", "changeme1234", "fluidnettest",
]);
const COMMON_PINS = new Set(["1234", "0000", "1111", "1212", "7777", "1004", "2000", "4444", "2222", "6969", "9999", "3333", "5555", "6666", "1122", "1313", "8888", "4321", "2001", "1010", "123456", "000000", "111111", "121212", "654321", "12345678"]);

export interface RuleCheck {
  count: string;
  /** The rule not met yet, in plain words; empty when the value can be saved. */
  need: string;
  ok: boolean;
  weak: boolean;
  max: number;
}

/** PIN: 4 to 12 digits. Password: 12 to 64 characters, not a common one. */
export function rules(kind: LockKind, v: string): RuleCheck {
  const n = [...v].length;
  if (kind === "pin") {
    const digits = /^\d*$/.test(v);
    const need = !digits ? "Digits only" : n < 4 ? `${4 - n} more digit${4 - n === 1 ? "" : "s"}` : n > 12 ? "12 digits at most" : COMMON_PINS.has(v) ? "That's one of the most common PINs. Pick another." : "";
    const weak = !need && (/^(\d)\1+$/.test(v) || "01234567890".includes(v) || "09876543210".includes(v));
    return { count: `${n} / 12 digits`, need, ok: !need, weak, max: 12 };
  }
  const common = COMMON.has(v.toLowerCase());
  const need = n < 12 ? `${12 - n} more character${12 - n === 1 ? "" : "s"}` : n > 64 ? "64 characters at most" : common ? "That's one of the most common passwords. Pick another." : "";
  const weak = !need && (/^[a-z]+$/i.test(v) || /^\d+$/.test(v) || new Set(v).size < 6);
  return { count: `${n} / 64 characters`, need, ok: !need, weak, max: 64 };
}

export function newRecoveryWords(): string[] {
  return [...crypto.getRandomValues(new Uint8Array(12))].map((b) => WORDS[b]);
}

/** Accepts any spacing, case and commas. Returns the canonical phrase, or null if a word is unknown. */
export function normalizeWords(text: string): string | null {
  const w = text.toLowerCase().split(/[\s,.;]+/).filter(Boolean);
  if (w.length !== 12 || w.some((x) => !WORDS.includes(x))) return null;
  return w.join(" ");
}

const enc = new TextEncoder();
const dec = new TextDecoder();
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
const aad = (part: string) => enc.encode(`${LOCK_FORMAT}|${VERSION}|${part}`);

async function wrap(dataKey: Uint8Array, secret: string, part: string, kdf: KdfParams): Promise<Wrapped> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const kek = await argon2idRaw(secret, salt, kdf);
  const n = crypto.getRandomValues(new Uint8Array(24));
  const c = xchacha20poly1305(kek, n, aad(part)).encrypt(dataKey);
  kek.fill(0);
  return { kdf, salt: b64(salt), n: b64(n), c: b64(c) };
}

async function unwrap(w: Wrapped, secret: string, part: string): Promise<Uint8Array | null> {
  const kek = await argon2idRaw(secret, unb64(w.salt), w.kdf);
  try {
    return xchacha20poly1305(kek, unb64(w.n), aad(part)).decrypt(unb64(w.c));
  } catch {
    return null;
  } finally {
    kek.fill(0);
  }
}

const keyIdOf = async (k: Uint8Array) => hex(await hkdf(k, new Uint8Array(0), "fluidnettest-lock key id", 8));

export type UnlockResult = { ok: true } | { ok: false; wrong: number; waitMs: number; wiped: boolean };

export class AppLock {
  private key: Uint8Array | null = null;

  constructor(
    private store: Storage,
    /** Erases this device's app data (the optional 10th-try erase). */
    private onWipe: () => Promise<void> = async () => {},
    private now: () => number = Date.now,
    /** Argon2id settings for new wraps (tests pass small ones). */
    private kdf: () => KdfParams = deviceKdfParams,
  ) {}

  config(): LockConfig | null {
    try {
      const c = JSON.parse(this.store.getItem(KEY) ?? "null") as LockConfig | null;
      return c?.format === LOCK_FORMAT && c.version === VERSION ? c : null;
    } catch {
      return null;
    }
  }
  private save(c: LockConfig) {
    this.store.setItem(KEY, JSON.stringify(c));
  }

  get enabled() {
    return !!this.config();
  }
  get unlocked() {
    return !this.enabled || !!this.key;
  }
  /** Milliseconds until the next try is allowed. */
  waitLeft(): number {
    return Math.max(0, (this.config()?.until ?? 0) - this.now());
  }

  /** Turns the lock on. Returns the recovery words, shown once. */
  async enable(kind: LockKind, secret: string): Promise<string[]> {
    if (!rules(kind, secret).ok) throw new Error(rules(kind, secret).need);
    const words = newRecoveryWords();
    const key = crypto.getRandomValues(new Uint8Array(32));
    const c: LockConfig = {
      format: LOCK_FORMAT, version: VERSION, kind, keyId: await keyIdOf(key),
      secret: await wrap(key, secret, "secret", this.kdf()), recovery: await wrap(key, words.join(" "), "recovery", this.kdf()),
      wipe: this.config()?.wipe ?? false, after: this.config()?.after ?? "5", wrong: 0, until: 0,
    };
    this.key = key;
    this.save(c);
    return words;
  }

  /** New PIN or password (the lock must be unlocked). The old one works until this returns. */
  async change(kind: LockKind, secret: string) {
    const c = this.config();
    if (!c || !this.key) throw new Error("Unlock first.");
    if (!rules(kind, secret).ok) throw new Error(rules(kind, secret).need);
    this.save({ ...c, kind, secret: await wrap(this.key, secret, "secret", this.kdf()) });
  }

  /** New recovery words; the old ones stop working. */
  async newRecoveryWords(): Promise<string[]> {
    const c = this.config();
    if (!c || !this.key) throw new Error("Unlock first.");
    const words = newRecoveryWords();
    this.save({ ...c, recovery: await wrap(this.key, words.join(" "), "recovery", this.kdf()) });
    return words;
  }

  /** Turns the lock off (the caller re-saves the data without the lock layer). */
  disable() {
    this.store.removeItem(KEY);
    this.key?.fill(0);
    this.key = null;
  }

  setOptions(o: Partial<Pick<LockConfig, "wipe" | "after">>) {
    const c = this.config();
    if (c) this.save({ ...c, ...o });
  }

  /** Forgets the data key until the next unlock. */
  lock() {
    if (!this.enabled) return;
    this.key?.fill(0);
    this.key = null;
  }

  async unlock(secret: string): Promise<UnlockResult> {
    const c = this.config();
    if (!c) return { ok: true };
    const waitMs = this.waitLeft();
    if (waitMs) return { ok: false, wrong: c.wrong, waitMs, wiped: false };
    const key = await unwrap(c.secret, secret, "secret");
    return this.settle(key);
  }

  /** Unlocks with the recovery words (doesn't count as a wrong try when they're mistyped). */
  async recover(text: string): Promise<boolean> {
    const c = this.config();
    const phrase = normalizeWords(text);
    if (!c || !phrase) return false;
    const key = await unwrap(c.recovery, phrase, "recovery");
    if (!key) return false;
    await this.settle(key);
    return true;
  }

  private async settle(key: Uint8Array | null): Promise<UnlockResult> {
    const c = this.config()!;
    if (key && (await keyIdOf(key)) === c.keyId) {
      this.key = key;
      this.save({ ...c, wrong: 0, until: 0 });
      return { ok: true };
    }
    const wrong = c.wrong + 1;
    if (c.wipe && wrong >= WIPE_AT) {
      this.disable();
      await this.onWipe();
      return { ok: false, wrong, waitMs: 0, wiped: true };
    }
    const until = wrong % 5 === 0 ? this.now() + Math.min(15 * 60, 30 * 2 ** (wrong / 5 - 1)) * 1000 : 0;
    this.save({ ...c, wrong, until });
    return { ok: false, wrong, waitMs: until ? until - this.now() : 0, wiped: false };
  }

  /** Seals text with the data key when the lock is on; returns it unchanged when it's off. */
  seal(text: string): string {
    const c = this.config();
    if (!c) return text;
    if (!this.key) throw new Error("FluidNettest is locked.");
    const n = crypto.getRandomValues(new Uint8Array(24));
    const head = { format: LOCKED_FORMAT, version: VERSION, alg: ALG, keyId: c.keyId };
    const ct = xchacha20poly1305(this.key, n, enc.encode(JSON.stringify(head))).encrypt(enc.encode(text));
    return JSON.stringify({ ...head, n: b64(n), c: b64(ct) });
  }

  static isSealed(text: string | null): boolean {
    return !!text && text.startsWith(`{"format":"${LOCKED_FORMAT}"`);
  }

  /** Opens text sealed by seal(); plain text passes through. */
  open(text: string): string {
    if (!AppLock.isSealed(text)) return text;
    if (!this.key) throw new Error("FluidNettest is locked.");
    const s = JSON.parse(text) as { format: string; version: number; alg: string; keyId: string; n: string; c: string };
    if (s.alg !== ALG || s.version !== VERSION) throw new Error(`Unknown lock format ${s.alg} v${s.version}. Update FluidNettest.`);
    const head = { format: s.format, version: s.version, alg: s.alg, keyId: s.keyId };
    return dec.decode(xchacha20poly1305(this.key, unb64(s.n), enc.encode(JSON.stringify(head))).decrypt(unb64(s.c)));
  }
}
