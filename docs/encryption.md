# Encryption

FluidNettest keeps your engagements on your devices. Where data is stored or sent, it's encrypted
with well-known building blocks. **FluidNettest has not had an independent security audit**; the
design is described here so anyone can review it.

## Sync (end to end)

- **Key:** your sync passphrase goes through **Argon2id** (64 MiB memory, 4 passes) with a salt
  made from the server address and account name. Every device with the same passphrase derives the
  same 256-bit key, so these settings are fixed for the account rather than tuned per device, and
  are sized so phones and browsers can run them in about a second. Accounts made before v0.1.3 use
  256 MiB and 3 passes; a device checks which key the account's existing changes were sealed with
  and uses that one, so older accounts keep working. The passphrase and key never leave the device.
- **Values:** every change is sealed with **XChaCha20-Poly1305** under a fresh random 192-bit nonce.
  The change's ID, engagement, record, field, clock and device are bound as associated data, so the
  server can't move a value to another field or replay it elsewhere.
- **Versioning:** each sealed value carries an algorithm tag (`fnt-e2ee/1`) and a key ID, so a wrong
  passphrase is detected and the scheme can be upgraded later.
- **What the server sees:** which records and fields change and when, and the account name. Not the
  names, addresses, findings, notes or anything else you typed. Unencrypted values coming from the
  server are refused.
- **On the device:** the derived key is stored sealed with the device key (below).
- **Merging:** hybrid logical clocks, a durable outbox and tombstones; the newer change wins and
  the other one is kept for you to choose.

The test suite checks that the server's stored data never contains the engagement in plain text
(`tests/e2ee.test.ts`, `tests/e2e/sync.mjs`).

## Backups

Backups can be compressed and encrypted (format 3): Argon2id turns the passphrase into a root key
(256 MiB in the desktop app; 64 MiB on Android, iPhone and in the browser, where 256 MiB can stall
or crash the app). The number of passes is tuned on each device so it takes about a second, and
the memory and passes are written in the header, so any device can open a backup made on another; HKDF-SHA256 with a random per-file salt gives each file its own XChaCha20-Poly1305 key,
and a separate key ID. Every header field is authenticated. See [backup-format.md](backup-format.md).

## Saved credentials and the workspace

- **Desktop:** SSH passwords and keys and the workspace are sealed with a key kept in the OS
  keychain (macOS Keychain, Windows Credential Manager, Secret Service on Linux).
- **Android:** stored in the app's private storage, sealed with a key in a private file. Moving
  that key into the Android Keystore is planned.
- **Browser:** sealed with a non-extractable WebCrypto key kept in IndexedDB.
- **iPhone:** stored with iOS data protection (unreadable while the device is locked).

Credentials are never synced and never included in reports.

## Not done yet

- Post-quantum hybrid key exchange (X25519 + ML-KEM) for device keys. Sync today uses a symmetric
  key from your passphrase, which isn't affected by the known quantum attacks on key exchange, but
  a weak passphrase is the weak point: use a long one.
