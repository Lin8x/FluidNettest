# Icons

Project standard (from Dan, 23 Dec 2026). Every icon in FluidNettest, and in the other Fluid apps,
follows it: macOS Big Sur-style 3D, original art, one family.

## Choosing an app icon

- Show lots of options first: at least 8 original concepts, in different ideas and color schemes, in
  a mockup. Refine the ones Dan likes, and record the choice in `mockup.json`.
- The choices are in [mockups/app-icon](../mockups/app-icon/). Dan chose the
  **Scope** radar, so `radar-scope` is the app icon (`"app"` in `design/icons/icons.json`). 0.7.0 had
  the `loupe-network` magnifier.

## The style

- A rounded square (squircle) on Apple's icon grid, with the same shape and padding for every icon:
  an 824 px body on a 1024 px canvas. `design/icons/compose.mjs` draws it, so no icon draws its own.
- One front-facing object with real depth: soft gradients, gentle light from the top, subtle
  highlights and a soft drop shadow.
- Rich but simple: one clear idea per icon, readable at a glance, no text.
- Original art only. Follow the Big Sur look, but never copy Apple's or anyone else's icons.
- A matching set across all the Fluid apps, so they look like one family.

## Alternate app icons

- Settings → General → App icon (under Appearance) offers several: the default, dark, light, minimal and a few
  colors. They're the same object on another background, listed in `VARIANTS` in `compose.mjs`.
- Switching uses the platform's own way: activity aliases on Android, alternate icons on iOS and
  iPadOS, and the dock and window icon on macOS, Windows and Linux.
- Where a platform can't switch the icon, or only partly, the app says so next to the option.
- Android's launcher aliases are in `AndroidManifest.xml`. Never rename `.MainActivity`, the default
  one: it was the activity's name before 0.7, so home screen icons from older versions keep working.
- An alternate's id is saved on people's devices, so never rename or reuse one. Change its label
  instead (`"labels"` in `icons.json`): `lagoon` is shown as Forest.
- A new alternate goes in `VARIANTS`, `icons.json`, the manifest, `NativePlugin.kt`, `icon.rs` and
  `Icons.swift`. `tests/icons.test.ts` fails if one is missing.

## Formats

| Platform | What it needs |
| --- | --- |
| Android | Adaptive icon (separate foreground and background), a monochrome layer for themed icons, a round version, a TV banner |
| iOS, iPadOS | Light, dark and tinted versions, plus the alternate icons |
| macOS | `.icns` on the Big Sur grid, every size up to 1024 px |
| Windows | `.ico` with every size from 16 to 256 px, plus Start menu tiles. No empty border: the Mac grid's margin makes the icon look small in the taskbar |
| Linux | SVG, PNGs in the hicolor sizes, a symbolic (one-color) version |
| Web, PWA | Favicon, maskable and standard manifest icons, an Apple touch icon |
| Stores, README | Store listing icons, the README logo, social preview art |

Icons must be readable at every size. 16 to 32 px use a simpler drawing with the same shape and
colors and no fine detail. Check them on light, dark and colored backgrounds.

## Icons inside the app

- **Features and settings** use the same look: a white glyph on a small colored squircle tile with a
  soft gradient. One color per section, the same in every Fluid app. The colors are in
  `design/icons/icons.json`.
- **Small toolbar, tab and action icons** stay flat and simple, from the platform's own set
  (Material Symbols on Android, SF Symbols on Apple, Fluent on Windows), so they stay sharp.
- **Built-in avatars and empty states** follow the same 3D style. They reuse the objects in
  `design/icons/app/` and `design/icons/objects/` without the background.

## Sources and export

`design/icons/` holds everything; nothing is resized by hand.

| File | What it is |
| --- | --- |
| `app/<name>.svg` | One app icon, 1024 × 1024, in four layers |
| `objects/<name>.svg` | Avatars and empty states, one `object` layer |
| `icons.json` | The chosen icon, its alternates, and the tile colors |
| `compose.mjs` | The shared shape, light, shadow and variants |
| `wordmark.svg` | The app's name as outlines, for the TV banner and social art |

The layers in an app icon:

- `background`: fills the whole square, using the gradient named `bg`. Variants swap its two colors.
- `object`: the 3D object. Keep it inside a circle of 900 px, so round Android icons don't cut it.
  Light details drawn straight on the background use a gradient named `ink`, which turns dark on
  pale backgrounds.
- `small`: the simpler drawing for 16 to 32 px.
- `mono`: one color, `#000`, for themed, tinted and symbolic icons.

```sh
./scripts/icons.sh list                 # the icon sources
./scripts/icons.sh --try droplet        # every file for one concept, in release/icons/
./scripts/icons.sh mockup               # refresh the mockup after changing a source
./scripts/icons.sh                      # the chosen icon, into the app
```

`tests/icons.test.ts` checks the sources and exported sizes. `node tests/e2e/icons.mjs` takes
screenshots of the icon picker and the app icon at its real sizes, in `release/icon-shots/`.
