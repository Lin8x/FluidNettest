# Building from source

## What you need

- Node.js 20+ and npm.
- For the desktop app: Rust (stable) and the
  [Tauri prerequisites](https://tauri.app/start/prerequisites/) (on Debian/Ubuntu:
  `sudo apt install libwebkit2gtk-4.1-dev libgtk-3-dev librsvg2-dev patchelf`).
- Android: JDK 17+, the Android SDK and NDK (`ANDROID_HOME`, `NDK_HOME`).
- iOS: a Mac with Xcode 16+ and `brew install xcodegen`.
- Docker, for the container image and the backup integration tests.

`./scripts/doctor.sh` checks all of this, and whether release signing is set up.

## Common tasks

```sh
./scripts/setup.sh                 # install dependencies
./scripts/dev.sh                   # desktop app with hot reload (web | server | android | ios)
./scripts/test.sh                  # unit tests;  ./scripts/test.sh all  for everything this machine can run
./scripts/lint.sh                  # types, rustfmt, clippy, shell, JSON and YAML
./scripts/format.sh                # rustfmt both crates
./scripts/build.sh <target>        # see below
./scripts/clean.sh                 # remove build output
```

| `build.sh` target | Output |
| --- | --- |
| `web` | `dist/`, the static web app |
| `app` | desktop installers for this machine in `src-tauri/target/release/bundle/` |
| `deb` `rpm` `appimage` `dmg` `msi` `nsis` | one installer type |
| `release` | the release files for this machine with their final names, in `release/` |
| `server` | `server/target/release/fluidnettest-server` |
| `docker` | the image `fluidnettest:local` |
| `android` | `release/FluidNettest.apk` (signed with a debug key unless the release keystore is set) |
| `ios` | `release/FluidNettest-iOS.ipa`, unsigned |
| `ios-xcode` | `release/FluidNettest-iOS-Xcode.zip`, see [BUILD-iOS.md](BUILD-iOS.md) |

## Layout

```
crates/fnt-core/   the engine (Rust): every check and tool, shared by all apps and the server
src/core/          engagement format, CVSS, reports, where a tool runs
src/ui/            the Svelte interface (views, tool screens, components)
src/sync/          end-to-end encrypted sync: clocks, operations, outbox, merge, server client
src/backup/        backup destinations, the backup file format, schedules
src/update/        in-app updates, migrations, rollback
src/i18n/          translations (English ships today)
src-tauri/         desktop and Android shell (Rust, Tauri 2): commands, SSH terminal, vault
ios/               native iOS/iPadOS app (SwiftUI, engine through UniFFI)
server/            sync, the Agent API and the web host (Rust, axum, SQLite)
packaging/         package manager templates, AltStore source, NAS templates, PWA launcher
scripts/           dev and release scripts
tests/             unit tests (Vitest), browser tests (tests/e2e), installer tests
```

## Releasing

1. Once: the maintainer runs `./scripts/keys.sh` to create the release, updater and Android keys,
   store them as GitHub secrets and publish the public parts.
2. Add your changes under `## [Unreleased]` in [CHANGELOG.md](../CHANGELOG.md).
3. `./scripts/release.sh patch` (or `minor`, `major`, `x.y.z`, or `x.y.z-beta.1` for the beta
   channel). It runs the checks, bumps the version, dates the changelog, makes a signed tag and
   pushes it.
4. The [Release workflow](../.github/workflows/release.yml) builds every platform, signs
   `SHA256SUMS`, signs and attests everything, publishes the release, the image and the
   package manifests.

## macOS and iPhone builds

Paused since 29 December 2026: CI and releases build Windows, Linux, Android, the web app and the
server for Windows and Linux. The code stays, and 0.8.0 is the last version with macOS and iPhone
downloads. To resume:

1. In `.github/workflows/ci.yml` and `release.yml`, undo every line marked "Paused", and add `ios`
   back to `needs` of the `publish` job.
2. Set `APPLE.paused` to `false` in `scripts/release-assets.mjs`, and remove the pinned macOS
   version from `scripts/install.sh`.
3. Point the macOS and iPhone links in `README.md` and `docs/` at the latest release again.
