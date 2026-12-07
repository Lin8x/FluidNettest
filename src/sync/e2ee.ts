// End-to-end encryption for sync: the server stores and relays ops but can't read their values.
//
// Every device derives the same 256-bit sync key from the account's sync passphrase with Argon2id
// and a salt made from the server and account name, so nothing secret is ever sent. New accounts
// use 64 MiB and 4 passes, which phones and browsers can run (SYNC_KDF); accounts made before
// v0.1.3 keep 256 MiB and 3 passes (SYNC_KDF_V1). A device picks the one the account's existing
// changes were sealed with (resolveSyncKey), so both kinds keep working. Each op's value is sealed with XChaCha20-Poly1305 under a fresh random nonce; the op's ID,
// lab, entity, key, field and clock are bound as associated data, so the server can't move a
// value to another field or replay it elsewhere. Every sealed value carries an algorithm/version
// tag and the key ID, so the scheme can be upgraded later and a wrong passphrase is detected.
//
// What the server can still see: which records and fields change and when (not their contents).

import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";
import { argon2idRaw, b64, hkdf, unb64 } from "../backup/archive";
import type { Transport } from "./engine";
import type { Op } from "./ops";

export const E2EE_TAG = "fnt-e2ee/1";
export const E2EE_ALG = "XChaCha20-Poly1305";
/** Every device must use the same settings for an account, so they're fixed rather than tuned per device. */
export const SYNC_KDF = { memoryKiB: 65536, iterations: 4, parallelism: 1 };
/** Accounts made before v0.1.3. */
export const SYNC_KDF_V1 = { memoryKiB: 262144, iterations: 3, parallelism: 1 };

export interface SyncKey {
  id: string;
  key: Uint8Array;
}

interface Sealed {
  $e: typeof E2EE_TAG;
  alg: string;
  kid: string;
  n: string;
  c: string;
}

const enc = new TextEncoder();
const dec = new TextDecoder();
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");

export async function keyFromBytes(key: Uint8Array): Promise<SyncKey> {
  return { id: hex(await hkdf(key, new Uint8Array(0), "fluidnettest sync key id", 8)), key };
}

/** Derives the sync key. Slow on purpose (about a second). */
export async function deriveSyncKey(passphrase: string, server: string, account: string, kdf = SYNC_KDF): Promise<SyncKey> {
  const salt = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(`fluidnettest-sync|${server.toLowerCase()}|${account.toLowerCase()}`))).slice(0, 16);
  return keyFromBytes(await argon2idRaw(passphrase, salt, kdf));
}

/**
 * Derives the sync key for an account that may already have changes on the server. `sampleKid`
 * returns the key ID one existing change was sealed with (or null for a new, empty account). The
 * old 256 MiB key is only derived when the account was made with it. If neither matches, the
 * current key is returned and sync reports the wrong passphrase as before.
 */
export async function resolveSyncKey(
  passphrase: string,
  server: string,
  account: string,
  sampleKid: () => Promise<string | null>,
  kdf = { current: SYNC_KDF, v1: SYNC_KDF_V1 },
): Promise<SyncKey> {
  const [k, kid] = await Promise.all([deriveSyncKey(passphrase, server, account, kdf.current), sampleKid().catch(() => null)]);
  if (!kid || kid === k.id) return k;
  const old = await deriveSyncKey(passphrase, server, account, kdf.v1);
  if (old.id === kid) {
    k.key.fill(0);
    return old;
  }
  old.key.fill(0);
  return k;
}

/** The key ID a pulled op was sealed with, if it was sealed. */
export function sealedKid(op: Op | undefined): string | null {
  return op && isSealed(op.value) ? op.value.kid : null;
}

const aad = (op: Op) => enc.encode([E2EE_TAG, op.id, op.lab, op.entity, op.key, op.field, op.hlc, op.node].join("|"));

export function isSealed(v: unknown): v is Sealed {
  return !!v && typeof v === "object" && (v as Sealed).$e === E2EE_TAG;
}

export function sealOp(op: Op, k: SyncKey): Op {
  const nonce = crypto.getRandomValues(new Uint8Array(24));
  const plain = enc.encode(JSON.stringify(op.value ?? null));
  const c = xchacha20poly1305(k.key, nonce, aad(op)).encrypt(plain);
  const sealed: Sealed = { $e: E2EE_TAG, alg: E2EE_ALG, kid: k.id, n: b64(nonce), c: b64(c) };
  return { ...op, value: sealed };
}

export class WrongSyncKey extends Error {
  constructor() {
    super("This device's sync passphrase doesn't match the one your other devices used. Sign out of sync and sign in again with the right passphrase.");
  }
}

export function openOp(op: Op, k: SyncKey): Op {
  if (!isSealed(op.value)) {
    // Never accept plain values from the server: they could be injected by the server itself.
    throw new Error(`Sync refused an unencrypted change (${op.entity}.${op.field}).`);
  }
  const s = op.value;
  if (s.alg !== E2EE_ALG) throw new Error(`Sync can't read ${s.alg}. Update FluidNettest on this device.`);
  if (s.kid !== k.id) throw new WrongSyncKey();
  let plain: Uint8Array;
  try {
    plain = xchacha20poly1305(k.key, unb64(s.n), aad(op)).decrypt(unb64(s.c));
  } catch {
    throw new Error("A synced change was altered or damaged, so it was refused.");
  }
  return { ...op, value: JSON.parse(dec.decode(plain)) };
}

/** Wraps a transport so everything pushed is sealed and everything pulled is opened. */
export function encrypted(t: Transport, k: SyncKey): Transport {
  return {
    push: (ops) => t.push(ops.map((o) => sealOp(o, k))),
    pull: async (since) => {
      const r = await t.pull(since);
      return { ...r, ops: r.ops.map((o) => openOp(o, k)) };
    },
  };
}
