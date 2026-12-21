// The adaptive layout: the app picks its layout from the space the window actually has, width
// and height, and follows it live as the window changes. It never looks at the device type.
// The sizes live in breakpoints.json, the one place every screen (and the iOS app and the
// mockup) switches at. The rules are in docs/adaptive-layout.md.
//
// CSS reads the result from attributes on <html>:
//   data-width   compact | medium | expanded | large   (narrow and tall ... very wide)
//   data-height  regular | short | very-short
//   data-nav     bottom | rail | sidebar               (where the navigation is)
//   data-panes   1 | 2 | 3                             (how many panes fit side by side)
//   data-keyboard  present while the on-screen keyboard is open
// and from --vvh, the height that is visible above the keyboard.
import BP from "./breakpoints.json";

export const BREAKPOINTS = BP;

export type WidthClass = "compact" | "medium" | "expanded" | "large";
export type HeightClass = "regular" | "short" | "very-short";
export type Nav = "bottom" | "rail" | "sidebar";

export interface Layout {
  width: WidthClass;
  height: HeightClass;
  nav: Nav;
  panes: 1 | 2 | 3;
  /** The phone layout: bottom navigation, one pane, bottom sheets, larger touch targets. */
  phone: boolean;
}

/** The layout for a window of w × h CSS px. Pure, so tests and the mockup can use the same rules. */
export function classify(w: number, h: number): Layout {
  const tall = h > 0 && w / h <= BP.phoneAspect;
  const width: WidthClass = w < BP.width.medium || (tall && w < BP.width.expanded) ? "compact" : w < BP.width.expanded ? "medium" : w < BP.width.large ? "expanded" : "large";
  const height: HeightClass = h < BP.height.veryShort ? "very-short" : h < BP.height.short ? "short" : "regular";
  const nav: Nav = width === "compact" ? "bottom" : w < BP.sidebar || (height !== "regular" && w < BP.sidebarWhenShort) ? "rail" : "sidebar";
  const content = w - (nav === "bottom" ? 0 : nav === "rail" ? BP.railWidth : BP.sidebarWidth);
  const panes = content >= BP.threePaneMin ? 3 : content >= BP.paneMin ? 2 : 1;
  return { width, height, nav, panes, phone: width === "compact" };
}

export const screen = $state<Layout & { w: number; h: number; keyboard: boolean }>({ ...classify(1280, 800), w: 1280, h: 800, keyboard: false });

const hasWindow = typeof window !== "undefined" && typeof document !== "undefined";

function editableFocused() {
  const el = document.activeElement as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}

let baseW = 0;
let baseH = 0;
let switchTimer: ReturnType<typeof setTimeout> | undefined;

/** Reads the window size and updates the attributes. Exported for tests. */
export function measure() {
  if (!hasWindow) return;
  const w = window.innerWidth;
  const inner = window.innerHeight;
  const visible = window.visualViewport?.height ?? inner;
  // The on-screen keyboard shrinks the visible height (and on some systems the window) without
  // the width changing. Keep the layout picked for the full height then, so the navigation
  // doesn't jump around while typing; the keyboard only hides the bottom bar and lifts sheets.
  if (w !== baseW) {
    baseW = w;
    baseH = inner;
  }
  const keyboard = editableFocused() && baseH - Math.min(visible, inner) > 120;
  if (!keyboard) baseH = inner;
  const h = keyboard ? baseH : inner;
  const next = classify(w, h);

  const root = document.documentElement;
  root.style.setProperty("--vvh", `${Math.round(visible)}px`);
  const changed = next.width !== screen.width || next.height !== screen.height || next.nav !== screen.nav || next.panes !== screen.panes;
  if (changed && root.dataset.width) {
    // A short, gentle fade while the arrangement changes (none with Reduce motion: see styles.css).
    root.dataset.switching = "";
    clearTimeout(switchTimer);
    switchTimer = setTimeout(() => delete root.dataset.switching, 260);
  }
  root.dataset.width = next.width;
  root.dataset.height = next.height;
  root.dataset.nav = next.nav;
  root.dataset.panes = String(next.panes);
  if (keyboard) root.dataset.keyboard = "";
  else delete root.dataset.keyboard;
  Object.assign(screen, next, { w, h, keyboard });
}

if (hasWindow) {
  measure();
  let frame = 0;
  const later = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(measure);
  };
  window.addEventListener("resize", later);
  window.visualViewport?.addEventListener("resize", later);
  window.addEventListener("orientationchange", later);
  document.addEventListener("focusin", later);
  document.addEventListener("focusout", () => setTimeout(later, 50));
}
