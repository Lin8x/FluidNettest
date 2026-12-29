"use strict";
// Your changes, with undo and redo, are kept between visits. The app keeps them in the project file;
// this mockup uses the browser's own storage, and works without it where a browser blocks it.
const KEEP = "fnt-network-map-14", STEPS = 1000;

/** What changed between two saved states, as [where, what was there, what's there now]. Far smaller than two whole copies. */
function patch(a, b) {
  let i = 0, j = 0;
  const n = Math.min(a.length, b.length);
  while (i < n && a[i] === b[i]) i++;
  while (j < n - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return [i, a.slice(i, a.length - j), b.slice(i, b.length - j)];
}
const unpatch = (b, [i, was, now]) => b.slice(0, i) + was + b.slice(i + now.length);
/** A chain of states, each stored as the way back from the one after it. */
function pack(now, list) { let cur = now; return [...list].reverse().map((s) => { const p = patch(s, cur); cur = s; return p; }); }
function unpack(now, ps) { let cur = now; return ps.map((p) => (cur = unpatch(cur, p))).reverse(); }

let keepTimer = 0;
function keepNow() {
  clearTimeout(keepTimer); keepTimer = 0;
  const now = JSON.stringify(D);
  // If the browser's storage is full, the oldest steps go first.
  for (let n = STEPS; n >= 1; n = Math.floor(n / 2)) try { return localStorage.setItem(KEEP, JSON.stringify({ now, past: pack(now, past.slice(-n)), future: pack(now, future.slice(-n)) })); } catch {}
}
function keepSoon() { if (!keepTimer) keepTimer = setTimeout(keepNow, 500); }
function bringBack() {
  try {
    const k = JSON.parse(localStorage.getItem(KEEP));
    if (!k) return;
    const d = JSON.parse(k.now), p = unpack(k.now, k.past), f = unpack(k.now, k.future);
    D = d; past = p; future = f;
  } catch {}
}
addEventListener("pagehide", () => keepTimer && keepNow());
