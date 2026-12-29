# Adaptive layout

Project standard (from Dan's spec, 21 Dec 2026): FluidNettest scales in both directions, width
and height. Every new or changed screen must follow it.

## The rules

- **The layout follows the window, not the device.** The app picks its layout from the space it
  actually has, both width and height, and updates live as that space changes. It never assumes
  "this is a phone" or "this is a desktop" from the device type, platform or user agent.
- **The phone layout appears wherever it fits.** A narrow and tall window (roughly phone-shaped,
  around 9:16, or under about 600 px/dp/pt wide) gets the phone layout: bottom navigation,
  single-pane screens, bottom sheets and larger touch targets. That happens on any platform: a
  desktop window dragged narrow, a browser tab on a split screen, a tablet in Slide Over, a folded
  foldable, the web app on a phone. Dragging the window wider moves smoothly back to the tablet
  and then the desktop layout, with no reload and nothing lost.
- **Every shape has a layout:**

  | Shape | Examples | Layout |
  | --- | --- | --- |
  | Narrow and tall | Phones in portrait, narrow windows | One pane, bottom navigation |
  | Medium | Small tablets, unfolded foldables, half-screen windows | Side rail; list and detail side by side where they fit |
  | Wide | Tablets in landscape, laptops, desktops | Full sidebar, two or three panes, more columns |
  | Very wide | Ultrawide monitors, TVs | More panes or columns, content kept at a readable width |
  | Short and wide | Phones in landscape, short laptop windows, docked windows | Navigation on the side, smaller headers and toolbars, the content keeps most of the height |
  | Very short | Split screen top and bottom | Secondary panels and decorations hide first; everything still scrolls and stays usable |

- **Height counts as much as width.** Toolbars, headers, keyboards and bottom sheets adapt to the
  available height. Nothing important is pushed off-screen or hidden behind the on-screen keyboard.
- **Same app, same features in every layout.** Each layout can do everything the others can; only
  the arrangement changes. Nothing is removed because the window is small (a panel that doesn't
  fit opens as a sheet instead).
- **Smooth switching.** Changing layout keeps the open screen, the selection, the scroll position
  and anything being typed. Changes animate gently, or instantly when Reduce motion is on, with no
  flicker or jump.
- **Built once, adapting everywhere.** One adaptive layout system per platform using its size
  classes or breakpoints, not separate phone and desktop apps. The breakpoints are named in one
  shared place so every screen switches at the same sizes.

## Breakpoints

Named once in [`src/ui/breakpoints.json`](../src/ui/breakpoints.json), in CSS px (Android dp, iOS
points). [`ios/FluidNettest/Layout.swift`](../ios/FluidNettest/Layout.swift) and the mockup
([`mockups/app-overview/app.js`](../mockups/app-overview/app.js)) carry copies;
`tests/layout.test.ts` fails if they drift apart.

| Name | Value | Meaning |
| --- | --- | --- |
| `width.medium` | 600 | Narrower than this is the phone layout |
| `phoneAspect` | 0.6 | Width ÷ height at or below this (about 9:16) is phone-shaped, up to `width.expanded` |
| `width.expanded` | 840 | Wide from here |
| `width.large` | 1600 | Very wide from here |
| `height.short` | 560 | Shorter than this is short |
| `height.veryShort` | 380 | Shorter than this is very short |
| `sidebar` | 1000 | The full sidebar from this width; a side rail below it |
| `sidebarWhenShort` | 1200 | In short windows the rail is used up to this width |
| `paneMin`, `threePaneMin` | 680, 1360 | Content width (window minus navigation) for two and three panes |
| `railWidth`, `sidebarWidth` | 76, 236 | Navigation widths |

`classify(width, height)` in [`src/ui/layout.svelte.ts`](../src/ui/layout.svelte.ts) turns a
window size into:

- `width`: `compact` · `medium` · `expanded` · `large`
- `height`: `regular` · `short` · `very-short`
- `nav`: `bottom` (compact width) · `rail` (below `sidebar`, or short and below `sidebarWhenShort`) · `sidebar`
- `panes`: 1, 2 or 3, from the width left for content

## How each platform does it

- **Desktop, Android, browser and the web app (Svelte):** `layout.svelte.ts` measures the window
  on load and on every resize, and sets `data-width`, `data-height`, `data-nav`, `data-panes` and
  `data-keyboard` on `<html>` plus `--vvh`, the height visible above the on-screen keyboard. CSS
  styles each layout with those attributes (`:root[data-width="compact"] …`), never with its own
  `@media (max-width: …)`. Svelte code that must choose a structure reads `screen` from the same
  module (`screen.panes >= 2`). The sidebar, rail, top bar and tab bar are always in the page and
  only shown or hidden, so a switch never remounts the open screen. While the keyboard is open the
  layout keeps the height it had, the tab bar steps aside and sheets fit above the keyboard.
- **iOS and iPadOS (SwiftUI):** `Layout.swift` has the same breakpoints and `AdaptiveLayout(size:)`
  with the same rules. `AdaptiveRoot` measures the window and puts the layout in the environment
  (`@Environment(\.adaptiveLayout)`); the tab view uses `.sidebarAdaptable` so the system moves
  between bottom tabs and a sidebar as the window changes.

## Checking it

- Drag a desktop or browser window from full screen down to phone width and height and back.
  Every screen must look right at every step.
- `node tests/e2e/keep.mjs` checks that runs, results and inputs survive a change of screen, and
  `node tests/e2e/history.mjs` that they can be opened again from History.
- `node tests/e2e/layout.mjs` (after `npm run build`, also part of `./scripts/test.sh all`) opens
  the web build at narrow and tall, medium, wide, very wide, short and wide, and very short, and
  saves a screenshot of every screen to `release/layout/`. It fails if a shape gets the wrong
  layout, anything is wider than the window, a navigation item is off-screen, the content gets
  less than most of the height, or a drag across every layout loses the screen, typed text or the
  scroll position. It also clicks through the mockup's screen-size switch.
- The [app-overview mockup](../mockups/app-overview/) has a **Screen size** switch with the same six
  shapes, and its frame can be dragged to any size in between.
