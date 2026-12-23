# Working on FluidNettest

Notes for Claude and other agents working in this repo. The code layout is in
[CONTRIBUTING.md](CONTRIBUTING.md) and [docs/development.md](docs/development.md).

## Stack

- **Engine**: Rust (`crates/fnt-core`), shared by every app and the server.
- **Desktop and Android**: Tauri 2 (`src-tauri`) with a Svelte 5 UI (`src/ui`).
- **iOS and iPadOS**: native SwiftUI (`ios`), engine through UniFFI.
- **Server**: Rust, axum and SQLite (`server`), which also hosts the web app.
- **Design**: Apple's Human Interface Guidelines, with the tokens in `src/ui/styles.css`
  (see Design in [CONTRIBUTING.md](CONTRIBUTING.md)).
- **Adaptive layout**: the layout follows the window (width and height), never the device type,
  with one set of breakpoints in `src/ui/breakpoints.json`. Follow
  [docs/adaptive-layout.md](docs/adaptive-layout.md) for every screen, and check new screens with
  `node tests/e2e/layout.mjs` and the mockups' screen-size switch.
- **Icons**: macOS Big Sur-style 3D, original art, exported from `design/icons/` by
  `./scripts/icons.sh`. Follow [docs/icons.md](docs/icons.md) for every app icon, feature tile,
  avatar and empty state. Offer at least 8 concepts and let Dan pick before settling an app icon.

## Scripts

All dev scripts are in `scripts/` and listed in [scripts/README.md](scripts/README.md).
The one this guide relies on:

- `./scripts/mockup-status.sh [name...]`: shows which UI mockups in `mockups/` are current,
  draft, superseded or stale. Exits 1 when any is stale.

## UI/UX mockups first (approve before building)

- Before building any new or reworked screen, flow or layout, make an interactive HTML
  prototype (a clickable mockup), and test it with Dan until Dan approves the UI/UX. Only
  then build the real screens.
- The mockup:
  - is a plain web page with no framework: `index.html`, one stylesheet (for example
    `styles.css`, or a name that fits the app such as `tv.css`), and `app.js`
  - only simulates the app: the screens, navigation, states (empty, loading, error) and key
    interactions, including keyboard, remote or touch input where the app uses them
  - is published as a Claude Artifact, which gives Dan a shareable link to click through
  - uses made-up people and data only
- The real app keeps its own stack on each platform (see Stack above). The mockup is a
  reference, not app code, and is never shipped.
- Work with Dan on it:
  - share the link and walk Dan through what to try
  - change it from Dan's feedback and republish to the same link
  - repeat until Dan clearly says it's approved, and record the approval
- Keep every mockup in the repo as a reference, in `mockups/<name>/`:
  - `index.html`, the stylesheet, `app.js`, and any screenshots
  - `mockup.json` with: the artifact link, status (draft / approved / superseded), approval
    date, the app version and commit it was approved at, the real source files and screens it
    stands for (paths or globs), and short notes on decisions Dan made
  - [mockups/README.md](mockups/README.md) lists all mockups and explains this process
- Keep mockups current:
  - when you build the real screen, list its files in `mockup.json`
  - if the real UI changes later, update the mockup to match (and republish it), or mark it
    superseded with a pointer to its replacement
- `./scripts/mockup-status.sh` shows which mockups are current and which are stale (see
  Scripts). Run it before using any mockup as a reference.
  - If a mockup is stale, check the real app instead of trusting the mockup, and offer to
    update it.
  - Also say when a mockup looks dated next to current design conventions for its platform
    (for example Material 3, Apple HIG or Fluent), and offer a refresh.
