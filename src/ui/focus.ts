/** Focuses an element once it's on screen (the autofocus attribute is unreliable in sheets). */
export function focusOnMount(el: HTMLElement, on: boolean | undefined = true) {
  if (on === false) return;
  requestAnimationFrame(() => el.focus());
}

/** Keeps the keyboard inside a page that covers the app, and gives the focus back after. */
export function trapFocus(el: HTMLElement) {
  const before = document.activeElement as HTMLElement | null;
  const inside = () => [...el.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((x) => !(x as HTMLButtonElement).disabled && x.offsetParent !== null);
  const key = (e: KeyboardEvent) => {
    if (e.key !== "Tab") return;
    const all = inside(), first = all[0], last = all[all.length - 1];
    if (!first) return;
    if (e.shiftKey && document.activeElement === first) (e.preventDefault(), last.focus());
    else if (!e.shiftKey && document.activeElement === last) (e.preventDefault(), first.focus());
  };
  el.addEventListener("keydown", key);
  requestAnimationFrame(() => !el.contains(document.activeElement) && inside()[0]?.focus({ preventScroll: true }));
  return {
    destroy() {
      el.removeEventListener("keydown", key);
      if (before?.isConnected) before.focus({ preventScroll: true });
    },
  };
}
