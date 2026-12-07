// The backup and export file format. The full specification is in docs/backup-format.md.
//
// A plain backup is the lab itself (a .fnt project file), as backups always were. A compressed or
// encrypted backup is a small JSON envelope, so it goes through every destination as text. Format
// 3, written from 0.1.5 on:
//
//   {
//     "format": "fluidnettest-backup", "version": 3,
//     "compression": "gzip" | "none",
//     "encryption": null | {
//       "alg": "XChaCha20-Poly1305", "kdf": "argon2id",
//       "memoryKiB": 262144, "iterations": n, "parallelism": 1, "salt": base64 (16 bytes),
//       "fileSalt": base64 (32 bytes), "nonce": base64 (24 bytes), "keyId": 16 hex digits
//     },
//     "sha256": hex of the lab before compression (plain archives only),
//     "size": bytes of the lab, "created": ISO time, "app": version,
//     "data": base64 of the (compressed, then encrypted) lab
//   }
//
// Keys: Argon2id turns the passphrase into a root key. HKDF-SHA256 with a random per-file salt
// turns the root key into the file's own data key, so no two files share a key, and separately
// into the key ID, which lets the app say "wrong passphrase" before it tries to decrypt. Every
// header field is authenticated as associated data.
//
// FluidNettest starts at format 3 (the format it shares with its sibling apps). A file without
// "format": "fluidnettest-backup" is a plain engagement file. Newer versions are refused with a
// message to update. Writers always write the newest format, so old files migrate on next write.

import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";

export const ARCHIVE_FORMAT = "fluidnettest-backup";
export const ARCHIVE_VERSION = 3;

export interface ArchiveOptions {
  compress: boolean;
  /** Encrypts with a key derived from this passphrase. */
  password?: string | null;
  /** Reuses one Argon2id run for many files (a backup run of every lab). */
  keys?: KeySession;
}

export interface KdfParams {
  memoryKiB: number;
  iterations: number;
  parallelism: number;
}

interface EncV3 {
  alg: "XChaCha20-Poly1305";
  kdf: "argon2id";
  memoryKiB: number;
  iterations: number;
  parallelism: number;
  salt: string;
  fileSalt: string;
  nonce: string;
  keyId: string;
}

interface Envelope {
  format: typeof ARCHIVE_FORMAT;
  version: number;
  compression: "gzip" | "none";
  encryption: null | EncV3;
  sha256?: string;
  size: number;
  created: string;
  app: string;
  data: string;
}

export class PasswordNeeded extends Error {
  constructor() {
    super("This file is encrypted. Enter its passphrase to open it.");
  }
}

/** 256 MiB on desktop. Iterations are tuned on each device so a key takes about a second (see KeySession). */
export const KDF_MEMORY_KIB = 262144;
/** 64 MiB on phones and in browsers, where 256 MiB can stall or crash the app. More passes make up the time. */
export const KDF_MEMORY_KIB_LIGHT = 65536;
const MIN_ITERATIONS = 2;
const TARGET_MS = 1000;
const ITER_KEY = "fluidnettest.kdfIterations";

/** The Argon2id memory this device uses for new keys: 64 MiB on Android, iOS and the web app, else 256 MiB. */
export function deviceKdfMemoryKiB(): number {
  if (typeof window === "undefined") return KDF_MEMORY_KIB;
  const native = "__TAURI_INTERNALS__" in window;
  const mobile = /Android|iPhone|iPad|iPod/i.test(globalThis.navigator?.userAgent ?? "");
  return native && !mobile ? KDF_MEMORY_KIB : KDF_MEMORY_KIB_LIGHT;
}

const maxIterations = (memoryKiB: number) => (memoryKiB < KDF_MEMORY_KIB ? 16 : 10);
const iterKey = (memoryKiB: number) => (memoryKiB === KDF_MEMORY_KIB ? ITER_KEY : `${ITER_KEY}.${memoryKiB}`);
/** Refuse absurd settings in a file, so a crafted header can't hang or crash the app. */
const MAX_FILE_MEMORY_KIB = 4 * 1024 * 1024;
const MAX_FILE_ITERATIONS = 64;

const enc = new TextEncoder();
const dec = new TextDecoder();

export function b64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function unb64(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");

async function sha256(bytes: Uint8Array): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes as BufferSource)));
}

/** Compares two strings in time that depends only on their length. */
export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function pipe(bytes: Uint8Array, t: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(t);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Argon2id (hash-wasm), returning the raw 32-byte key. The caller wipes it. */
export async function argon2idRaw(password: string | Uint8Array, salt: Uint8Array, p: KdfParams): Promise<Uint8Array> {
  const { argon2id } = await import("hash-wasm");
  return argon2id({ password, salt, memorySize: p.memoryKiB, iterations: p.iterations, parallelism: p.parallelism, hashLength: 32, outputType: "binary" });
}

/** HKDF-SHA256 (WebCrypto). */
export async function hkdf(ikm: Uint8Array, salt: Uint8Array, info: string, length: number): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey("raw", ikm as BufferSource, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: salt as BufferSource, info: enc.encode(info) }, k, length * 8));
}

const keyIdOf = async (root: Uint8Array) => hex(await hkdf(root, new Uint8Array(0), "fluidnettest-backup v3 key id", 8));
const dataKeyOf = (root: Uint8Array, fileSalt: Uint8Array) => hkdf(root, fileSalt, "fluidnettest-backup v3 data key", 32);

function storedIterations(memoryKiB: number): number {
  const fallback = memoryKiB < KDF_MEMORY_KIB ? 4 : 3;
  try {
    const n = Number(globalThis.localStorage?.getItem(iterKey(memoryKiB)));
    return n >= MIN_ITERATIONS && n <= maxIterations(memoryKiB) ? n : fallback;
  } catch {
    return fallback;
  }
}

/** Argon2id settings for a new key on this device: its memory size, tuned to about a second. */
export function deviceKdfParams(): KdfParams {
  const memoryKiB = deviceKdfMemoryKiB();
  return { memoryKiB, iterations: storedIterations(memoryKiB), parallelism: 1 };
}

/**
 * Root keys derived from one passphrase, kept only as long as a backup run or a restore needs
 * them. Call wipe() when done. Writing uses one Argon2id salt for the whole session; every file
 * still gets its own data key from its own random file salt.
 */
export class KeySession {
  private roots = new Map<string, Uint8Array>();
  readonly salt = crypto.getRandomValues(new Uint8Array(16));
  readonly params: KdfParams;

  constructor(
    private password: string,
    params?: Partial<KdfParams>,
  ) {
    const memoryKiB = params?.memoryKiB ?? deviceKdfMemoryKiB();
    this.params = { memoryKiB, iterations: storedIterations(memoryKiB), parallelism: 1, ...params };
  }

  async root(salt: Uint8Array, p: KdfParams): Promise<Uint8Array> {
    const id = `${b64(salt)}/${p.memoryKiB}/${p.iterations}/${p.parallelism}`;
    const hit = this.roots.get(id);
    if (hit) return hit;
    const t0 = performance.now();
    const r = await argon2idRaw(this.password, salt, p);
    // Tune the next sessions on this device toward about a second at this device's memory size.
    if (p.memoryKiB === deviceKdfMemoryKiB() && p === this.params) {
      const per = (performance.now() - t0) / p.iterations;
      const next = Math.min(maxIterations(p.memoryKiB), Math.max(MIN_ITERATIONS, Math.round(TARGET_MS / Math.max(per, 1))));
      try {
        globalThis.localStorage?.setItem(iterKey(p.memoryKiB), String(next));
      } catch {
        /* no storage */
      }
    }
    this.roots.set(id, r);
    return r;
  }

  wipe() {
    for (const r of this.roots.values()) r.fill(0);
    this.roots.clear();
    this.password = "";
  }
}

function aadV3(env: Pick<Envelope, "version" | "compression" | "size">, e: EncV3): Uint8Array {
  // Every header field that changes how the file is read, in a fixed order.
  return enc.encode(
    [ARCHIVE_FORMAT, env.version, env.compression, env.size, e.alg, e.kdf, e.memoryKiB, e.iterations, e.parallelism, e.salt, e.fileSalt, e.nonce, e.keyId].join("|"),
  );
}

/** True when the text is a compressed or encrypted backup (not a plain lab). */
export function isArchive(text: string): boolean {
  if (!text.trimStart().startsWith("{")) return false;
  const head = text.slice(0, 200);
  return head.includes(`"${ARCHIVE_FORMAT}"`);
}

export function isEncrypted(text: string): boolean {
  if (!isArchive(text)) return false;
  try {
    return !!(JSON.parse(text) as Envelope).encryption;
  } catch {
    return false;
  }
}

/** What a backup's header says, without decrypting it (for checking before a restore). */
export function describeArchive(text: string): { version: number; encrypted: boolean; alg: string | null; keyId: string | null; created: string | null } | null {
  if (!isArchive(text)) return null;
  try {
    const env = JSON.parse(text) as Envelope;
    const e = env.encryption as (EncV3 & { cipher?: string }) | null;
    return { version: env.version, encrypted: !!e, alg: e ? (e.alg ?? e.cipher) : null, keyId: e?.keyId ?? null, created: env.created ?? null };
  } catch {
    return null;
  }
}

/** Builds a backup file. Without compression or a passphrase, it's the lab unchanged. */
export async function pack(lab: string, o: ArchiveOptions, app = typeof __APP_VERSION__ === "undefined" ? "dev" : __APP_VERSION__): Promise<string> {
  if (!o.compress && !o.password) return lab;
  const plain = enc.encode(lab);
  let body = o.compress ? await pipe(plain, new CompressionStream("gzip")) : plain;
  let encryption: EncV3 | null = null;
  const env = { version: ARCHIVE_VERSION, compression: (o.compress ? "gzip" : "none") as Envelope["compression"], size: plain.length };
  if (o.password) {
    const own = !o.keys;
    const keys = o.keys ?? new KeySession(o.password);
    try {
      const root = await keys.root(keys.salt, keys.params);
      const fileSalt = crypto.getRandomValues(new Uint8Array(32));
      const nonce = crypto.getRandomValues(new Uint8Array(24));
      encryption = { alg: "XChaCha20-Poly1305", kdf: "argon2id", ...keys.params, salt: b64(keys.salt), fileSalt: b64(fileSalt), nonce: b64(nonce), keyId: await keyIdOf(root) };
      const key = await dataKeyOf(root, fileSalt);
      try {
        body = xchacha20poly1305(key, nonce, aadV3(env, encryption)).encrypt(body);
      } finally {
        key.fill(0);
      }
    } finally {
      if (own) keys.wipe();
    }
  }
  const out: Envelope = {
    format: ARCHIVE_FORMAT,
    ...env,
    encryption,
    // A checksum of the plaintext would let someone confirm a guess at an encrypted lab, and
    // the authentication tag already covers it.
    ...(encryption ? {} : { sha256: await sha256(plain) }),
    created: new Date().toISOString(),
    app,
    data: b64(body),
  };
  return JSON.stringify(out);
}

const WRONG = "Wrong passphrase, or the file was changed or damaged.";

async function decryptV3(env: Envelope, e: EncV3, body: Uint8Array, password: string, keys?: KeySession): Promise<Uint8Array> {
  if (e.alg !== "XChaCha20-Poly1305" || e.kdf !== "argon2id") throw new Error(`Unknown encryption ${e.alg}/${e.kdf}.`);
  const p = { memoryKiB: e.memoryKiB, iterations: e.iterations, parallelism: e.parallelism };
  const own = !keys;
  const session = keys ?? new KeySession(password);
  try {
    const root = await session.root(unb64(e.salt), p);
    if (!constantTimeEqual(await keyIdOf(root), String(e.keyId))) throw new Error("Wrong passphrase.");
    const key = await dataKeyOf(root, unb64(e.fileSalt));
    try {
      return xchacha20poly1305(key, unb64(e.nonce), aadV3(env, e)).decrypt(body);
    } catch {
      throw new Error(WRONG);
    } finally {
      key.fill(0);
    }
  } finally {
    if (own) session.wipe();
  }
}

/** Reads any backup file back into the lab's text. Checks the checksum or authentication tag. */
export async function unpack(text: string, password?: string | null, keys?: KeySession): Promise<string> {
  if (!isArchive(text)) return text;
  let env: Envelope;
  try {
    env = JSON.parse(text);
  } catch {
    throw new Error("This backup file is damaged (it isn't valid JSON).");
  }
  if (!Number.isInteger(env.version) || env.version < 3) throw new Error("This backup file is damaged (unknown format version).");
  if (env.version > ARCHIVE_VERSION) throw new Error(`This backup was made by a newer FluidNettest (format ${env.version}). Update the app to open it.`);
  let body = unb64(env.data);
  if (env.encryption) {
    if (!password) throw new PasswordNeeded();
    const e = env.encryption as EncV3;
    if (!(e.memoryKiB > 0 && e.memoryKiB <= MAX_FILE_MEMORY_KIB && e.iterations > 0 && e.iterations <= MAX_FILE_ITERATIONS && e.parallelism > 0 && e.parallelism <= 16))
      throw new Error("This backup file is damaged (its key settings are out of range).");
    body = await decryptV3(env, e, body, password, keys);
  } else if (typeof env.sha256 !== "string") {
    throw new Error("This backup file is damaged (it has no checksum).");
  }
  if (env.compression === "gzip") body = await pipe(body, new DecompressionStream("gzip"));
  else if (env.compression !== "none") throw new Error(`Unknown compression ${env.compression}.`);
  if (typeof env.sha256 === "string" && (await sha256(body)) !== env.sha256) throw new Error("This backup is damaged: its checksum doesn't match.");
  if (body.length !== env.size) throw new Error("This backup is damaged: its size doesn't match.");
  return dec.decode(body);
}

/** The file name for a backup: .fnt for plain labs, .fntbackup for compressed or encrypted ones. */
export function archiveName(path: string, o: ArchiveOptions): string {
  if (!o.compress && !o.password) return path;
  return /\.fnt$/i.test(path) ? path.replace(/\.fnt$/i, ".fntbackup") : path.endsWith(".fntbackup") ? path : `${path}.fntbackup`;
}
