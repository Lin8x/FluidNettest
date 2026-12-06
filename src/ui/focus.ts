/** Focuses an element once it's on screen (the autofocus attribute is unreliable in sheets). */
export function focusOnMount(el: HTMLElement, on: boolean | undefined = true) {
  if (on === false) return;
  requestAnimationFrame(() => el.focus());
}
