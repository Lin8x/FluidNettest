# Contributing to FluidNettest

Thanks for helping. Bug reports, ideas for checks and pull requests are all welcome.

## Getting started

```sh
npm ci
npm run fnt -- doctor
npm run dev
```

Before opening a pull request, run `npm run fnt -- check` and add a line to
`## [Unreleased]` in `CHANGELOG.md`.

## How the code fits together

- **Engine (`crates/fnt-core`)**: every check, in Rust, with no UI. One entry point,
  `tools::call(name, json)`, is used by the desktop and Android app (`src-tauri`), the server's
  Agent API (`server`) and the iOS app (through UniFFI, `ffi.rs`). Each module is one area:
  `ports.rs`, `discover.rs`, `dns.rs`, `tls.rs`, `http.rs`, `domain.rs`, `rdap.rs`, `ssh.rs`,
  `audit.rs`. Checks return `Check { id, title, severity, detail, fix }`.
- **App shell (`src-tauri`)**: Tauri 2 commands that call the engine, the SSH terminal, the
  encrypted workspace and the updater.
- **UI (`src/ui`)**: Svelte 5. `state.svelte.ts` owns the engagements, navigation and running
  tools (with the scope check); views are in `views/`, tool screens in `tools/`.
  Screens are taken down when you switch away, so inputs, progress and results go in a
  `session()` from `kept.svelte.ts` instead of `$state` (on iPhone: `@Kept` instead of `@State`).
- Every scan and tool run is listed in History with its results: connect the screen with
  `remember()` from `history.svelte.ts` and pass its `log()` to `app.run` or `app.record`. Leave
  passwords and keys out of what it saves.
- **Core (`src/core`)**: the engagement file format, CVSS, reports, and where a tool runs
  (native, Agent or browser).
- **Sync and backups (`src/sync`, `src/backup`)**: end-to-end encrypted sync and backups.
- **Server (`server`)**: sync, the Agent API and the web app in one binary.
- **iOS (`ios`)**: the native SwiftUI app.

## Adding a check

1. Add it to the right module in `crates/fnt-core/src` and return a `Check` with a stable `id`
   (for example `tls.expiring`), a plain-language `detail` and a `fix`.
2. Add a test next to it (`cargo test` in `crates/fnt-core`). Tests must not need the network.
3. New tools go in `TOOLS` and `call()` in `tools.rs`; mark them `active` if they send traffic to
   other machines, so the scope check covers them.
4. Audits stay read-only: never change anything on a server, and never print secret values.

## Design

The interface follows Apple's Human Interface Guidelines: clarity, deference
to content, system colors and typography, and standard controls. Keep new UI
consistent with the tokens in `src/ui/styles.css`. All artwork must be original.

Icons follow [docs/icons.md](docs/icons.md): Big Sur-style 3D for the app icon, feature tiles,
avatars and empty states, and flat 24 px glyphs like those in `Icon.svelte` for toolbars and actions.
Use `Tile.svelte` for a section and `Icon.svelte` for actions. Sources are in `design/icons/`, and
`./scripts/icons.sh` exports every size and format.

Every screen adapts to the window, in width and height, on every platform: the phone layout
wherever a window is narrow and tall, a side rail at medium widths and in short windows, the full
sidebar when wide, and the same features in all of them. Use the shared breakpoints and the
`data-width`, `data-height`, `data-nav` and `data-panes` attributes rather than your own media
queries. The standard and how to check it are in [docs/adaptive-layout.md](docs/adaptive-layout.md).

## License

By contributing you agree that your contributions are licensed under the
Apache License 2.0.
