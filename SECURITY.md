# Security

## Reporting a vulnerability

Please report security problems privately through
[GitHub's private vulnerability reporting](https://github.com/Lin8x/FluidNettest/security/advisories/new),
not in a public issue. Include what you found, how to reproduce it, and the version.

You'll get an answer within a week. Fixes go into a new release as soon as possible, with credit
if you'd like it.

## Supported versions

Only the latest release gets security fixes. The app updates itself, so please stay on it.

## Release signing

Official releases are built only by the GitHub Actions release workflow and signed there.
The signing keys live in GitHub secrets and an offline backup, never in the repository or in
release files.

- `SHA256SUMS` is signed with the OpenPGP key **FluidNettest Releases** `<lin8x.github@gmail.com>`.
  Its fingerprint is `5463 1E72 51A0 433E 548A  85B1 4736 D458 AAF5 3B0A` (also in [docs/release-key.fingerprint](docs/release-key.fingerprint),
  [docs/verify.md](docs/verify.md) and keys.openpgp.org).
- Desktop updates also carry a Tauri updater signature (minisign).
- The Android app is signed with the certificate in [docs/android-cert.sha256](docs/android-cert.sha256).
- Container images are signed with Sigstore cosign (keyless) and have an SBOM and provenance.

How to check any of these: [docs/verify.md](docs/verify.md).

## What the app does to stay safe

- Updates are fetched only over HTTPS and installed only after both signatures check out. A
  backup of your data is taken first and restored if the update fails.
- No telemetry. Update checks send no personal data ([docs/privacy.md](docs/privacy.md)).
- SSH audits are read-only, Docker secrets are reported by name only, and active checks outside an engagement's scope need explicit confirmation. The Agent is admin-only by default, can be limited to networks with `FNT_AGENT_ALLOW`, refuses to run tools on the server itself, and logs every run.
- Backups are encrypted by default (XChaCha20-Poly1305, Argon2id at 256 MiB on desktop and
  64 MiB on phones and in browsers, tuned to about a second, a
  separate key per file, an algorithm/version/key-ID header). Destination passwords and keys stay
  on the device, encrypted under a master key in the OS keychain (desktop) or a non-extractable
  browser key. Formats: [docs/backup-format.md](docs/backup-format.md).
- The sync server stores Argon2id password hashes and only hashes of device tokens, rate-limits
  sign-ins, trusts proxy headers only from `FNT_TRUSTED_PROXIES`, and runs as a non-root user in
  an image with no shell. Run it behind HTTPS.
- Dependencies are kept up to date by Dependabot, and each release has an SBOM.

## Encryption status

What the encryption standard in this project covers today, and what's still to do:

| Area | Status |
| --- | --- |
| Backups at rest | Done: XChaCha20-Poly1305, Argon2id (256 MiB desktop, 64 MiB mobile and web), key per file, versioned header. |
| Saved credentials | Done on desktop and browser. Android: app-private storage only; Android Keystore wrapping is planned. |
| Workspace on the device (engagements, hosts, findings) | Desktop: sealed with a key in the OS keychain. Browser: sealed with a non-extractable key. iPhone: iOS data protection. Android: app-private storage; Keystore wrapping planned. `.fnt` exports are plain JSON you choose to share. |
| Sync | End to end encrypted: XChaCha20-Poly1305 with a key from your sync passphrase (Argon2id 64 MiB, or 256 MiB for accounts made before v0.1.3); the server can't read engagements. Post-quantum hybrid device keys (X25519 + ML-KEM-768) are planned. Linked devices can be revoked. See [docs/encryption.md](docs/encryption.md). |
| Network | HTTPS everywhere. The desktop app's own HTTP client uses rustls (TLS 1.2 and 1.3) without post-quantum key exchange; browsers use their own TLS, which in current Chrome, Edge and Firefox already prefers X25519MLKEM768. |
| Release signing | Ed25519 OpenPGP key, minisign updater signatures, keyless cosign. A post-quantum signature (ML-DSA) will be added alongside once OpenPGP PQC tooling is widely available. |
| Review | No third-party cryptographic review yet, so nothing here is described as audited. |
