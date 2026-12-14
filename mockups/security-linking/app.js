"use strict";
// FluidNettest clickable mockup: app lock (PIN or password), linking devices to your server and
// two-step sign-in. It only simulates the app; every name, address, code and key is made up.
// Not app code, never shipped. See mockups/README.md.
const ICONS = {"sidebar": "M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM9 5v14M5.5 8.5h1.5M5.5 11h1.5","inspector": "M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM15 5v14M17 8.5h1.5M17 11h1.5","cursor": "M6 3.5l12 7.2-5.3 1.3 3.2 5.6-2.2 1.3-3.2-5.6L6.8 17z","cable": "M5 19c0-6 3-7 7-7s7-1 7-7M3.5 17.5l3 3M17.5 3.5l3 3","note": "M5 4h14v11l-5 5H5zM14 20v-5h5M8 9h8M8 12.5h5","trash": "M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5","envelope": "M3.5 6.5h17v11h-17zM3.5 7l8.5 6.5L20.5 7","play": "M8 5.5v13l10.5-6.5z","pause": "M8 5.5v13M16 5.5v13","step": "M6 5.5v13l9-6.5zM18 5.5v13","back": "M18 5.5v13L9 12zM6 5.5v13","start": "M20.5 6.5v11L13 12zM12.5 6.5v11L5 12zM3.5 6v12","reset": "M5 12a7 7 0 1 0 2.1-5M5 4.5v4h4","forward": "M3.5 6.5v11l8-5.5zM12 6.5v11l8-5.5z","clock": "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 7.5V12l3 2","plus": "M12 5v14M5 12h14","minus": "M5 12h14","folder": "M3.5 7V18a1 1 0 0 0 1 1h15a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1h-8L9.5 5.5H4.5a1 1 0 0 0-1 1z","save": "M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6","undo": "M9 6L4.5 10.5 9 15M5 10.5h9a5 5 0 0 1 0 10h-3","redo": "M15 6l4.5 4.5L15 15M19 10.5h-9a5 5 0 0 0 0 10h3","gear": "M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM12 3l1.4 2.3 2.6-.6.6 2.6L19 8.6l-1 2.4 1 2.4-2.4 1.3-.6 2.6-2.6-.6L12 21l-1.4-2.3-2.6.6-.6-2.6L5 15.4l1-2.4-1-2.4 2.4-1.3.6-2.6 2.6.6z","search": "M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5L20 20","close": "M6 6l12 12M18 6L6 18","power": "M12 3.5v8M7.2 6.6a7 7 0 1 0 9.6 0","terminal": "M3.5 5h17v14h-17zM7 9.5l3 2.5-3 2.5M12.5 15h4.5","chevronDown": "M6 9.5l6 6 6-6","chevronRight": "M9.5 6l6 6-6 6","filter": "M4 6h16M7 12h10M10 18h4","info": "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 11v5.5M12 7.6v.2","history": "M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5v3.7h3.7M12 8v4.5l3 1.8","download": "M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14","upload": "M12 15V4M7.5 8.5L12 4l4.5 4.5M5 19.5h14","zoomIn": "M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5L20 20M10.5 8v5M8 10.5h5","zoomOut": "M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5L20 20M8 10.5h5","fit": "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5","doc": "M6 3.5h8l4 4v13H6zM14 3.5v4h4","sparkle": "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z","globe": "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM3.5 12h17M12 3.5c2.6 2.3 3.6 5.3 3.6 8.5s-1 6.2-3.6 8.5c-2.6-2.3-3.6-5.3-3.6-8.5s1-6.2 3.6-8.5z","network": "M12 4v5M6 15v-3h12v3M4 15h4v5H4zM10 15h4v5h-4zM16 15h4v5h-4zM10 4h4v5h-4z","keyboard": "M3 7h18v10H3zM6.5 10h1M10 10h1M13.5 10h1M17 10h1M7.5 14h9","check": "M5 12.5l4.5 4.5L19 7.5","warning": "M12 4l9 16H3zM12 10v4.5M12 17.3v.2","copy": "M8.5 8.5h11v11h-11zM15.5 8.5v-4h-11v11h4","duplicate": "M8.5 8.5h11v11h-11zM15.5 8.5v-4h-11v11h4M14 12v4M12 14h4","lock": "M6.5 11h11v9h-11zM8.5 11V8a3.5 3.5 0 0 1 7 0v3","wifi": "M4 9.5a11 11 0 0 1 16 0M7 12.8a6.5 6.5 0 0 1 10 0M10 16a2.5 2.5 0 0 1 4 0M12 19v.2","list": "M8.5 6.5h11M8.5 12h11M8.5 17.5h11M4.5 6.5h.2M4.5 12h.2M4.5 17.5h.2","eye": "M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z","layers": "M12 4l8.5 4.5L12 13 3.5 8.5zM3.5 12.5L12 17l8.5-4.5M3.5 16.5L12 21l8.5-4.5","book": "M4 5.5c2.7-1 5.3-1 8 .5 2.7-1.5 5.3-1.5 8-.5v13c-2.7-1-5.3-1-8 .5-2.7-1.5-5.3-1.5-8-.5zM12 6v13","graduation": "M12 5l9.5 4.5L12 14 2.5 9.5zM6.5 11.5V16c1.5 1.5 3.4 2.2 5.5 2.2s4-.7 5.5-2.2v-4.5M21.5 9.5V15","arrows": "M4 8.5h15M15.5 5l3.5 3.5-3.5 3.5M20 15.5H5M8.5 12L5 15.5 8.5 19","github": "M9 19c-4 1.3-4-2-5.6-2.5M15 21v-3.4a3 3 0 0 0-.8-2.3c2.8-.3 5.6-1.4 5.6-6.1a4.7 4.7 0 0 0-1.3-3.3 4.4 4.4 0 0 0-.1-3.3s-1-.3-3.4 1.3a11.6 11.6 0 0 0-6 0C6.6 2.3 5.6 2.6 5.6 2.6a4.4 4.4 0 0 0-.1 3.3 4.7 4.7 0 0 0-1.3 3.3c0 4.7 2.8 5.8 5.6 6.1a3 3 0 0 0-.8 2.3V21","cloud": "M7 18.5h10.5a4 4 0 0 0 .6-8 6 6 0 0 0-11.6-1A4.5 4.5 0 0 0 7 18.5z","server": "M4 4.5h16v6H4zM4 13.5h16v6H4zM7.5 7.5h.2M7.5 16.5h.2M11 7.5h6M11 16.5h6","drive": "M3.5 13.5l2.5-8h12l2.5 8v5h-17zM3.5 13.5h17M7 16h.2M10 16h.2","share": "M4 6.5h16v9H4zM9 19.5h6M12 15.5v4M8 11h.2M12 11h.2M16 11h.2","bolt": "M13 3L5 13.5h6L10 21l8-10.5h-6z","key": "M14.5 4a5.5 5.5 0 1 1-4.9 8L4 17.6V20h2.4v-1.8h1.8v-1.8H10l1.5-1.5A5.5 5.5 0 0 1 14.5 4zM16 7.5h.2","calendar": "M4.5 6h15v14h-15zM4.5 10h15M8.5 3.5V7M15.5 3.5V7","refresh": "M19 12a7 7 0 1 1-2.1-5M19 4.5v4h-4","radar": "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 7.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM12 12l5.5-5.5","grid": "M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z","chevronLeft": "M14.5 6l-6 6 6 6","ethernet": "M4 6.5h16v10H4zM8 16.5v3M16 16.5v3M7.5 10h9M7.5 13h9","phone": "M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2"};
Object.assign(ICONS, {
  shield: "M12 3.5l7.5 3v5.5c0 4.5-3.2 7.6-7.5 8.5-4.3-.9-7.5-4-7.5-8.5V6.5z",
  user: "M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4.5 20.5c1-3.6 4-5.5 7.5-5.5s6.5 1.9 7.5 5.5",
  edit: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2zM16 16h2v2h-2z",
  finger: "M8 20c-1-2-1.5-4.5-1.5-7a5.5 5.5 0 0 1 11 0M12 13v2c0 2 .5 4 1.5 5.5M9.5 20.5c-.5-1.5-.5-3.5-.5-5.5v-2a3 3 0 0 1 6 0M17.5 15.5c0 1.5-.2 3-.5 4.5",
  backspace: "M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7zM12 9.5l5 5M17 9.5l-5 5",
});
const ic = (n, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n] || ICONS.info}"/></svg>`;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/* ------------------------------------------------------------------ Made-up data */

const PIN = "2468";
const PASSWORD = "orbit-lantern-2026";
const COMMON = ["password", "password1234", "123456789012", "qwertyuiopas", "letmein12345", "iloveyou1234", "000000", "111111", "123456", "1234", "0000"];
const RECOVERY_WORDS = "harbor velvet ninety prism lantern oyster civic meadow tundra fabric orbit quiver".split(" ");
const RECOVERY_CODES = ["7KQ2-M9XD", "P4TR-82WN", "ZC6H-JQ5E", "R8VB-3LMA", "W2NY-T7FK", "H5DS-9QPC", "E3XU-6GZR", "M7LC-4BVT", "Q9FA-2HWJ", "B6KP-8NXS"];
const TOTP_KEY = "JBSW Y3DP EHPK 3PXP QK4M 7ZTA";
const SERVER = { name: "lab-server", host: "lab.home.arpa", lan: "192.168.50.20", vpn: "100.84.12.7", port: 8443, fp: "3F:A2:91:0C:7E:55:B8:14:62:D9:AF:03:CE:71:28:9B:44:E0:1D:6A:93:F8:2C:B5:07:6E:C1:58:3A:D4:89:F2", code: "K7QM-4XRT", match: "482 913" };
const NEARBY = [
  { name: "lab-server", kind: "FluidNettest server 0.1.3", addr: "192.168.50.20:8443", self: true },
  { name: "nas-box", kind: "FluidNettest Agent 0.1.2", addr: "192.168.50.31:8443" },
];

const PLAT = { android: "Android", ios: "iPhone", desktop: "Desktop", browser: "Server admin (web)" };
const BIO = { android: "fingerprint or face", ios: "Face ID", desktop: "Touch ID or Windows Hello", browser: "" };

/* ------------------------------------------------------------------ State */

const S = {
  platform: "android",
  theme: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
  force: "live",
  view: "security",
  sheet: null,
  toasts: [],
  mkOpen: false,
  lock: { on: true, mode: "pin", bio: true, after: "5", wipe: false, wrong: 0, until: 0, entry: "", shake: false, unlocked: false, msg: "" },
  set: null, // { kind, step: "enter" | "confirm" | "recovery", first, val, err }
  link: { addr: "", checked: false, how: "account", nearby: null, f: { name: "", pw: "", pp: "", dev: "Pixel 8", code: "" }, method: null, step: "choose", picked: null, typed: { addr: "", code: "", fp: "" }, err: "", name: "Pixel 8", asked: false, testing: 0 },
  devices: [
    { id: 1, name: "Pixel 8", type: "Android", seen: "Now", conn: "lan", status: "ok", me: true },
    { id: 2, name: "desktop-studio", type: "Linux desktop", seen: "2 hours ago", conn: "lan", status: "ok" },
    { id: 3, name: "iPad", type: "iPadOS", seen: "Yesterday", conn: "vpn", status: "ok" },
    { id: 4, name: "Browser on work laptop", type: "Web", seen: "12 days ago", conn: "net", status: "stale" },
  ],
  admin: { step: "signin", pass: "", code: "", remember: true, keep: true, twofa: false, setup: null, err: "", tries: 0, nearbyOn: true, pending: null, qrAt: Date.now() },
};
const isPhone = () => S.platform === "android" || S.platform === "ios";
const bioName = () => BIO[S.platform];

/* ------------------------------------------------------------------ Helpers */

function toast(text, kind = "") {
  const t = { id: Math.random(), text, kind };
  S.toasts = [...S.toasts.slice(-1), t];
  render();
  setTimeout(() => { S.toasts = S.toasts.filter((x) => x !== t); render(); }, 2600);
}
function sw(act, on, dis = false) {
  return `<input type="checkbox" class="switch" data-act="${act}" ${on ? "checked" : ""} ${dis ? "disabled" : ""}>`;
}
function optRow(title, sub, control, first = false) {
  return `<label class="opt" ${first ? "" : 'style="border-top:.5px solid var(--separator)"'}><span class="txt"><span>${title}</span>${sub ? `<span class="sub">${sub}</span>` : ""}</span>${control}</label>`;
}
// Approved in draft 1 but not in the real app yet (see mockup.json).
const planned = () => `<span class="soon" title="Approved, not built yet">Planned</span>`;
function head(title, sub = "", backAct = "") {
  return `<div class="head">${backAct ? `<button class="icon-btn" data-act="${backAct}" aria-label="Back">${ic("chevronLeft")}</button>` : ""}<div class="titles"><h1>${title}</h1>${sub ? `<span class="muted">${sub}</span>` : ""}</div></div>`;
}
const errorCard = (text, act, label = "Try again") => `<div class="card note err">${ic("warning")}<div class="grow"><span>${text}</span><div class="row-btns" style="margin-top:8px"><button class="btn sm" data-act="${act}">${label}</button></div></div></div>`;
const loading = (text) => `<div class="card"><div class="inline"><span class="spinner"></span><span class="muted">${text}</span></div></div>`;
function fakeQr(seed) {
  // A made-up pattern with finder squares, not a real code.
  let x = seed * 9301 + 49297, cells = "";
  for (let r = 0; r < 25; r++) for (let c = 0; c < 25; c++) {
    const inFinder = (a, b) => r >= a && r < a + 7 && c >= b && c < b + 7;
    let on;
    if (inFinder(0, 0) || inFinder(0, 18) || inFinder(18, 0)) {
      const rr = r < 7 ? r : r - 18, cc = c < 7 ? c : c - 18;
      on = rr === 0 || rr === 6 || cc === 0 || cc === 6 || (rr >= 2 && rr <= 4 && cc >= 2 && cc <= 4);
    } else { x = (x * 9301 + 49297) % 233280; on = x / 233280 > 0.52; }
    cells += `<i class="${on ? "b" : ""}"></i>`;
  }
  return `<div class="qr" role="img" aria-label="QR code (example only)">${cells}</div>`;
}
const pill = (conn) => ({ lan: `<span class="pill lan">LAN</span>`, vpn: `<span class="pill vpn">VPN · Tailscale</span>`, net: `<span class="pill net">Internet</span>` })[conn];

/* Rules shared by setting and unlocking. */
function rules(kind, v) {
  if (kind === "pin") {
    const n = v.length;
    return { count: `${n} / 12 digits`, need: n < 4 ? `${4 - n} more digit${4 - n === 1 ? "" : "s"}` : "", ok: n >= 4 && n <= 12, max: 12 };
  }
  const n = v.length;
  const common = COMMON.includes(v.toLowerCase());
  const weak = n >= 12 && !common && (/^[a-z]+$/i.test(v) || /^\d+$/.test(v) || new Set(v).size < 6);
  return { count: `${n} / 64 characters`, need: n < 12 ? `${12 - n} more character${12 - n === 1 ? "" : "s"}` : common ? "That's one of the most common passwords. Pick another." : "", ok: n >= 12 && n <= 64 && !common, weak, max: 64 };
}
function strength(v) {
  if (!v) return 0;
  let s = v.length >= 12 ? 2 : 1;
  if (/[^a-z0-9]/i.test(v) && /\d/.test(v)) s++;
  if (v.length >= 16) s++;
  return Math.min(4, s);
}

/* ------------------------------------------------------------------ Settings › Security and privacy */

function scrSecurity() {
  const L = S.lock;
  const kindName = L.mode === "pin" ? "PIN" : "password";
  let out = head("Security and privacy", "", "toSettings");
  if (S.force === "loading") return out + loading("Checking how this device protects its keys…");
  if (S.force === "error") return out + errorCard("Your system keychain is locked, so FluidNettest can't read its master key. Unlock your keychain and try again.", "retry");
  out += `<h3 class="set-sub" style="margin:0">App lock</h3><div class="card flush">
    ${optRow("Lock FluidNettest", L.on ? `Asks for your ${kindName}${L.bio && bioName() ? ` or ${bioName()}` : ""}` : "Anyone who can open this device can open your projects", sw("toggleLock", L.on), true)}`;
  if (L.on) {
    out += `<div class="opt" style="border-top:.5px solid var(--separator)"><span class="txt"><span>Unlock with</span><span class="sub">${L.mode === "pin" ? "4 to 12 digits on a number pad" : "12 to 64 letters, numbers and symbols"}</span></span><div class="seg">${[["pin", "PIN"], ["password", "Password"]].map(([k, l]) => `<button class="${L.mode === k ? "on" : ""}" data-act="switchKind" data-t="${k}">${l}</button>`).join("")}</div></div>
    <button class="list-row" data-act="setSecret" data-t="${L.mode}" style="border-top:.5px solid var(--separator)"><span class="txt"><strong style="font-weight:400;font-size:14px">Change ${kindName}</strong><span class="sub">Your current ${kindName} keeps working until you save a new one</span></span>${ic("chevronRight")}</button>
    ${bioName() ? optRow(`Unlock with ${bioName()} ${planned()}`, `On top of your ${kindName}, which still works`, sw("toggleBio", L.bio)) : ""}
    <div class="opt" style="border-top:.5px solid var(--separator)"><span class="txt"><span>Lock</span><span class="sub">${isPhone() ? "When you leave the app" : "When the window is in the background"}</span></span><select class="field" style="width:auto;min-height:34px" data-act="lockAfter">${[["0", "Right away"], ["1", "After 1 minute"], ["5", "After 5 minutes"], ["start", "Only when the app starts"]].map(([v, l]) => `<option value="${v}" ${L.after === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
    ${optRow("Erase app data after 10 wrong tries", "Off by default. Warns from the 7th try. Backups on your server or other destinations aren't touched", sw("toggleWipe", L.wipe))}`;
  }
  out += `</div>`;
  if (L.on) out += `<div class="card note info">${ic("lock")}<span>Saved SSH passwords and keys, and your backup logins, are sealed under your ${kindName} too.</span></div>`;
  if (L.on) out += `<div class="card flush"><div class="list-row" style="cursor:default"><span class="ticon">${ic("key")}</span><span class="txt"><strong>Recovery words</strong><span class="sub">12 words that unlock your data if you forget your ${kindName}. Made 6 Dec 2026.</span></span><button class="btn sm" data-act="showWords">Show</button></div></div>
    <div class="row-btns"><button class="btn" data-act="tryLock">${ic("lock")} Try the lock screen</button></div>`;
  out += `<h3 class="set-sub" style="margin:0">Privacy</h3><div class="card flush">
    ${optRow("Send crash reports", "Off by default. Reports leave out addresses, hosts and findings", sw("noop", false), true)}
    ${optRow("Check for updates", "Sends no personal data", sw("noop", true))}</div>
    <div class="card note info">${ic("lock")}<span>Logins, keys and projects are encrypted with XChaCha20‑Poly1305. The master key is held by ${S.platform === "android" ? "Android Keystore (StrongBox where the phone has it)" : S.platform === "ios" ? "the Secure Enclave" : "your system's keychain"}${L.on ? `, and your ${kindName} wraps it, so without the ${kindName} or the recovery words nobody can read them` : ""}.</span></div>
    <div class="row-btns"><button class="btn" data-act="toast" data-t="Diagnostics copied, with no addresses, names or keys">Copy diagnostics</button></div>`;
  return out;
}

/* ------------------------------------------------------------------ Set or change a PIN or password */

function scrSetSecret() {
  const st = S.set;
  const kindName = st.kind === "pin" ? "PIN" : "password";
  let out = head(st.step === "recovery" ? "Save your recovery words" : st.step === "confirm" ? `Type your ${kindName} again` : `${S.lock.secretSet ? "New" : "Choose a"} ${kindName}`, "", "cancelSet");
  if (st.step === "recovery") {
    return out + `<p class="lead">If you forget your ${kindName}, these 12 words are the only other way into your projects on this device. Write them down and keep them somewhere safe. FluidNettest can't show them to anyone else, and can't reset your ${kindName} without them.</p>
      <div class="codes">${RECOVERY_WORDS.map((w, i) => `<span><span class="muted">${i + 1}.</span> ${w}</span>`).join("")}</div>
      <div class="row-btns"><button class="btn" data-act="toast" data-t="Copied. Paste them somewhere safe, then clear your clipboard">${ic("copy")} Copy</button></div>
      <button class="btn primary lg" data-act="finishSet">I've saved them</button>`;
  }
  const v = st.val;
  const r = rules(st.kind, v);
  const confirm = st.step === "confirm";
  const s = strength(v);
  out += `<p class="lead">${confirm ? "So a typo doesn't lock you out." : st.kind === "pin" ? "4 to 12 digits. Avoid birthdays and repeats like 1111." : "12 to 64 characters. A few unrelated words with a number or symbol works well."}${S.lock.secretSet && !confirm ? ` Your current ${kindName} keeps working until you save this one.` : ""}</p>`;
  if (st.kind === "pin" && isPhone()) {
    out += `<div class="dots ${st.err ? "shake" : ""}" style="margin:8px 0">${Array.from({ length: Math.max(4, v.length) }, (_, i) => `<span class="${i < v.length ? "on" : ""}"></span>`).join("")}</div>`;
  } else {
    out += `<input class="field mono" type="password" id="secret" data-bind="set" value="${esc(v)}" maxlength="${r.max}" ${st.kind === "pin" ? 'inputmode="numeric" pattern="[0-9]*"' : ""} autocomplete="new-password" aria-label="${kindName}">`;
  }
  out += `<div class="counter"><span>${r.count}</span><span class="${confirm ? "" : r.need ? "need" : r.ok ? "met" : ""}">${confirm ? "" : r.need || (r.ok ? "Long enough" : "")}</span></div>`;
  if (st.kind === "password" && !confirm) out += `<div class="meter s${s}"><span></span><span></span><span></span><span></span></div><span class="small ${r.weak ? "warn-text" : "muted"}">${!v ? "Strength" : r.weak ? "Weak: it's long enough, but easy to guess. Mix in other words, numbers or symbols." : ["", "Weak", "Fair", "Good", "Strong"][s]}</span>`;
  if (st.err) out += `<span class="err-text" role="alert">${st.err}</span>`;
  if (st.kind === "pin" && isPhone()) out += numpad("setKey", "setDel", confirm ? "Save" : "Next", confirm ? v.length > 0 : r.ok);
  else out += `<button class="btn primary lg" data-act="setNext" ${confirm ? (v ? "" : "disabled") : r.ok ? "" : "disabled"}>${confirm ? "Save" : "Next"}</button>`;
  return out;
}
function numpad(keyAct, delAct, okLabel, okOn, extra = "") {
  return `<div class="numpad" style="margin-top:8px">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-act="${keyAct}" data-t="${n}" aria-label="${n}">${n}</button>`).join("")}
    ${extra || `<button class="txt" data-act="setNext" ${okOn ? "" : "disabled"}>${okLabel}</button>`}<button data-act="${keyAct}" data-t="0" aria-label="0">0</button><button class="txt" data-act="${delAct}" aria-label="Delete">${ic("backspace")}</button></div>`;
}

/* ------------------------------------------------------------------ Lock screen */

function scrLock() {
  const L = S.lock;
  const kindName = L.mode === "pin" ? "PIN" : "password";
  const waiting = L.until > Date.now();
  const left = Math.ceil((L.until - Date.now()) / 1000);
  let note = "";
  if (waiting) note = `<span class="tries warn">Too many wrong tries. Try again in ${left >= 60 ? Math.ceil(left / 60) + " min" : left + " s"}.</span><button class="btn sm plain" data-act="skipWait">Mockup: skip the wait</button>`;
  else if (L.wipe && L.wrong >= 6) note = `<span class="tries warn">${10 - L.wrong} ${10 - L.wrong === 1 ? "try" : "tries"} before FluidNettest erases its data on this device</span>`;
  else if (L.wrong) { const untilWait = 5 - (L.wrong % 5); note = `<span class="tries">${L.msg || `Wrong ${kindName}.`} ${untilWait} ${untilWait === 1 ? "try" : "tries"} before a wait.</span>`; }
  let input;
  if (L.mode === "pin" && isPhone()) input = `<div class="dots ${L.shake ? "shake" : ""}">${Array.from({ length: Math.max(4, L.entry.length) }, (_, i) => `<span class="${i < L.entry.length ? "on" : ""}"></span>`).join("")}</div>${note}` +
    numpad("lockKey", "lockDel", "OK", true, bioName() && L.bio ? `<button class="txt" data-act="bio" aria-label="Unlock with ${bioName()}" ${waiting ? "disabled" : ""}>${ic("finger")}</button>` : `<button class="txt" disabled></button>`).replace(/data-act="lockKey"/g, waiting ? 'data-act="lockKey" disabled' : 'data-act="lockKey"');
  else input = `<input class="field ${L.shake ? "shake" : ""}" style="max-width:320px" type="password" id="unlock" data-bind="lock" value="${esc(L.entry)}" placeholder="${L.mode === "pin" ? "PIN" : "Password"}" ${L.mode === "pin" ? 'inputmode="numeric"' : ""} ${waiting ? "disabled" : ""} aria-label="${kindName}">
    <span class="counter" style="width:100%;max-width:320px"><span>${L.mode === "pin" ? `${L.entry.length} / 12 digits` : `${L.entry.length} / 64 characters`}</span><span class="muted small">Enter to unlock</span></span>${note}
    <div class="row-btns"><button class="btn primary" data-act="unlock" ${waiting ? "disabled" : ""}>Unlock</button>${bioName() && L.bio ? `<button class="btn" data-act="bio" ${waiting ? "disabled" : ""}>${ic("finger")} ${S.platform === "desktop" ? "Touch ID" : bioName()}</button>` : ""}</div>`;
  return `<div class="lock"><span class="logo">${ic("radar")}</span><h1>FluidNettest is locked</h1><span class="muted">Enter your ${kindName}${L.bio && bioName() ? ` or use ${bioName()}` : ""}</span>${input}<button class="btn sm plain" data-act="forgot">Forgot your ${kindName}?</button></div>`;
}

/* ------------------------------------------------------------------ Link this device to a server */

const TEST_STEPS = (k) => [
  ["Find the server", k === "type" ? `${SERVER.host}:${SERVER.port} (your domain)` : `${SERVER.lan}:${SERVER.port} on your Wi‑Fi`],
  ["Secure connection", "TLS 1.3, certificate matches 3F:A2:91…D4:89:F2"],
  ["Device key", "This device's own key was accepted"],
  ["Sync", "End-to-end encrypted, up to date"],
];
function testSteps(n, method, fail = false) {
  return `<div class="card flush steps">${TEST_STEPS(method).map(([t, d], i) => {
    const state = fail && i === 1 ? "bad" : i < n ? "ok" : i === n ? "run" : "wait";
    const mark = state === "ok" ? ic("check") : state === "bad" ? ic("close") : state === "run" ? `<span class="spinner"></span>` : "";
    return `<div class="st ${state}"><span class="mark">${mark}</span><span class="grow"><strong style="font-weight:500">${t}</strong>${i < n || state === "bad" ? `<div class="muted small">${state === "bad" ? "The certificate doesn't match the one you linked. FluidNettest stopped here." : d}</div>` : ""}</span></div>`;
  }).join("")}</div>`;
}
function scrLink() {
  const k = S.link;
  const guide = `<span class="muted small">On ${SERVER.name}: open its admin page › Link a device. Then here: Settings › Agent and sync › Link to a server › pick a way › test › done.</span>`;
  if (k.step === "choose") {
    // As in the real app: one form in Settings › Agent and sync.
    const f = k.f;
    let out = head("Link to a server", "Settings › Agent and sync", "toSettings") + `<p class="lead">Connect to your FluidNettest server to sync your projects end to end encrypted and use it as an always-on Agent. The server can't read your projects.</p><div class="form">
      <label class="small muted" for="l-addr">Server</label>
      <div class="inline"><input class="field mono grow" id="l-addr" data-bind="link.addr" value="${esc(k.addr)}" placeholder="lab.example.com" autocomplete="off" spellcheck="false"><button class="btn" data-act="linkCheck" ${k.addr ? "" : "disabled"}>Check</button>${S.platform === "browser" ? "" : `<button class="btn" data-act="linkFind">Find nearby</button>`}</div>`;
    if (k.nearby === "looking") out += `<div class="inline muted small"><span class="spinner"></span> Looking on this network…</div>`;
    else if (k.nearby) out += `<div class="card flush">${NEARBY.map((n, i) => `<button class="list-row" data-act="pickNearbyReal" data-t="${i}"><span class="ticon">${ic("server")}</span><span class="txt"><strong>${n.name}</strong><span class="sub"><span class="mono">${n.addr}</span> · ${n.kind.replace("FluidNettest ", "")}</span></span>${ic("chevronRight")}</button>`).join("")}</div><span class="muted small">Picking one fills in its address. ${planned()} Comparing a code with the server first.</span>`;
    if (/^http:\/\//i.test(k.addr) && !/^http:\/\/(localhost|127\.)/i.test(k.addr)) out += `<span class="err-text">Plain http:// on your network: anyone on it could see your sign-in. Use the server's https:// address if it has one.</span>`;
    if (k.checked) {
      out += `<span class="muted small">FluidNettest server 0.2.0 · new accounts allowed</span>
        <label class="small muted">Link with</label><div class="seg">${[["account", "Name and password"], ["code", "Use a pairing code"]].map(([v, l]) => `<button class="${k.how === v ? "on" : ""}" data-act="linkHow" data-t="${v}">${l}</button>`).join("")}</div>`;
      if (k.how === "code") {
        if (S.platform !== "browser") out += `<button class="btn" style="align-self:flex-start" data-act="linkMethod" data-t="qr">${ic("qr")} Scan QR code</button>`;
        out += `<label class="small muted" for="l-code">Pairing code</label><input class="field mono" id="l-code" data-bind="link.f.code" value="${esc(f.code)}" placeholder="XXXX-XXXX" style="text-transform:uppercase;max-width:200px" autocomplete="one-time-code">
          <span class="muted small">On a device that's already linked: Settings › Agent and sync › Link another device. A code works once, for 10 minutes.</span>`;
      } else {
        out += `<label class="small muted" for="l-name">Name</label><input class="field" id="l-name" data-bind="link.f.name" value="${esc(f.name)}" autocomplete="username">
          <label class="small muted" for="l-pw">Password</label><input class="field" id="l-pw" type="password" data-bind="link.f.pw" value="${esc(f.pw)}">`;
      }
      out += `<label class="small muted" for="l-pp">Sync passphrase</label><input class="field" id="l-pp" type="password" data-bind="link.f.pp" value="${esc(f.pp)}">
        <span class="muted small">Use the same passphrase on every device. It never leaves this device and can't be recovered. At least 12 characters (${f.pp.length} now).</span>
        <label class="small muted" for="l-dev">This device</label><input class="field" id="l-dev" data-bind="link.f.dev" value="${esc(f.dev)}">
        ${k.err ? `<span class="err-text" role="alert">${k.err}</span>` : ""}
        <div class="row-btns">${k.how === "code" ? `<button class="btn primary" data-act="linkReal">Link this device</button>` : `<button class="btn" data-act="linkReal">Create account</button><button class="btn primary" data-act="linkReal">Sign in</button>`}<button class="btn" data-act="fillReal">Mockup: fill in</button></div>`;
    }
    out += `</div><h3 class="set-sub" style="margin:8px 0 0">Approved, not built yet</h3><div class="card flush">
      ${[["nearby", "radar", "Find nearby with a code to compare", "Both screens show the same 6 digits before linking"], ["type", "keyboard", "Certificate fingerprint", "Pin the server's certificate when typing the address"], ["name", "refresh", "Connection test", "Checks each step after linking"]].map(([m, i, t, d]) => `<button class="list-row" data-act="linkMethod" data-t="${m}"><span class="ticon">${ic(i)}</span><span class="txt"><strong>${t}</strong><span class="sub">${d}</span></span>${planned()}${ic("chevronRight")}</button>`).join("")}</div>`;
    return out;
  }
  if (k.step === "nearby") {
    let out = head(`Find nearby ${planned()}`, `On Wi‑Fi “Maplehouse” · the code-compare version`, "linkBack");
    if (S.force === "error") return out + errorCard(S.platform === "ios" ? "FluidNettest doesn't have Local Network access, so it can't look for servers. Turn it on in Settings › Privacy › Local Network." : "This device isn't on a Wi‑Fi or wired network, so there's nothing nearby to find.", "retry", S.platform === "ios" ? "Open Settings" : "Try again");
    if (S.force === "empty") return out + `<div class="card"><div class="empty"><span class="big">${ic("radar")}</span><strong>No servers found</strong><span>Find nearby only works on the same network as the server. Check that “Let devices find this server” is on in its admin page, and that your firewall allows UDP 5353 and TCP ${SERVER.port}.</span><div class="row-btns"><button class="btn sm" data-act="retry">Look again</button><button class="btn sm" data-act="linkMethod" data-t="type">Type it in</button></div></div></div>`;
    out += `<div class="inline muted small"><span class="spinner"></span> Looking… Only private addresses are listed.</div><div class="card flush">${(S.force === "loading" ? [] : NEARBY).map((n, i) => `<button class="list-row" data-act="pickNearby" data-t="${i}"><span class="ticon">${ic("server")}</span><span class="txt"><strong>${n.name}</strong><span class="sub">${n.kind} · <span class="mono">${n.addr}</span></span></span>${ic("chevronRight")}</button>`).join("")}</div>`;
    return out;
  }
  if (k.step === "match") {
    const n = NEARBY[k.picked];
    return head(`Compare the code ${planned()}`, "", "linkBack") + `<p class="lead">${esc(n.name)} now shows a code too. If it's the same as this one, press <strong>Connect</strong> on ${esc(n.name)}. If it's different, someone else may be answering for it, so press <strong>Not this one</strong>.</p>
      <div class="card"><div class="match">${SERVER.match}</div></div>
      <div class="inline muted"><span class="spinner"></span>Waiting for ${esc(n.name)}… expires in 4:58</div>
      <span class="muted small">Mockup: answer on the server's page on the right${isPhone() ? "" : " (or below on narrow screens)"}.</span>`;
  }
  if (k.step === "declined") return head("Not linked", "", "linkBack") + `<div class="card note warn">${ic("warning")}<div class="grow"><strong>${SERVER.name} turned this down</strong><div class="muted small">Nothing was linked. If the codes matched and this was a mistake, try again.</div><div class="row-btns" style="margin-top:8px"><button class="btn sm" data-act="linkMethod" data-t="nearby">Try again</button></div></div></div>`;
  if (k.step === "camera") {
    if (!k.asked) return head("Scan QR code", "", "linkBack") + `<div class="card" style="display:flex;flex-direction:column;gap:10px"><strong>Allow FluidNettest to take pictures?</strong><span class="muted small">${S.platform === "ios" ? "FluidNettest uses the camera only to scan the code on your server's admin page." : "Only while you scan. Nothing is recorded or saved."}</span><div class="row-btns"><button class="btn primary" data-act="allowCam">${S.platform === "ios" ? "OK" : "While using the app"}</button><button class="btn" data-act="denyCam">Don't allow</button></div></div>`;
    if (k.err) return head("Scan QR code", "", "linkBack") + errorCard(k.err, "allowCam", "Scan again");
    return head("Scan QR code", "", "linkBack") + `<div class="cam"><div class="frame"></div><span class="hint">Point at the code on ${SERVER.name}'s admin page</span></div><div class="row-btns"><button class="btn primary" data-act="scanOk">Mockup: scan the code</button><button class="btn" data-act="scanOld">Mockup: scan an expired code</button></div><button class="btn sm plain" style="align-self:flex-start" data-act="linkMethod" data-t="type">Type it in instead</button>`;
  }
  if (k.step === "type") {
    const t = k.typed;
    const plain = /^http:\/\//i.test(t.addr.trim());
    return head(`Certificate fingerprint ${planned()}`, "Today: type the address in the Server field", "linkBack") + `<p class="lead">On ${SERVER.name}'s admin page, open Link a device. Each line there has a Copy button.</p><div class="form">
      <label class="small muted" for="t-addr">Address</label><input class="field mono" id="t-addr" data-bind="typed.addr" value="${esc(t.addr)}" placeholder="lab.home.arpa:8443 or 192.168.50.20:8443" autocomplete="off" spellcheck="false">
      ${plain ? `<span class="err-text">Plain http:// isn't allowed for linking, because the connection couldn't be checked. Use https:// or just the address.</span>` : `<span class="muted small">Any host and port: your LAN, a VPN such as Tailscale, or your own domain.</span>`}
      <label class="small muted" for="t-code">Pairing code</label><input class="field mono" id="t-code" data-bind="typed.code" value="${esc(t.code)}" placeholder="XXXX-XXXX" autocomplete="one-time-code" spellcheck="false" style="text-transform:uppercase">
      <span class="muted small">Works once, for 10 minutes.</span>
      <label class="small muted" for="t-fp">Certificate fingerprint (optional)</label><input class="field mono" id="t-fp" data-bind="typed.fp" value="${esc(t.fp)}" placeholder="SHA-256, with or without colons or spaces" spellcheck="false">
      <span class="muted small">Needed for addresses without a public certificate. Leave it empty for a domain behind a reverse proxy.</span>
      ${k.err ? `<span class="err-text" role="alert">${k.err}</span>` : ""}
      <div class="row-btns"><button class="btn primary" data-act="typedGo" ${t.addr && t.code && !plain ? "" : "disabled"}>Connect</button><button class="btn" data-act="fillTyped">Mockup: fill in</button></div></div>`;
  }
  if (k.step === "name") return head(`Name and test ${planned()}`, "Today the device name is a field in the form", "linkBack") + `<p class="lead">So you can tell it apart in the list of linked devices.</p><input class="field" data-bind="link.name" value="${esc(k.name)}"><button class="btn primary lg" data-act="linkTest">Link and test</button>`;
  if (k.step === "test") return head("Testing the connection", "", "") + testSteps(k.testing, k.method) + (k.testing >= 4 ? `<div class="card note info">${ic("check")}<div class="grow"><strong>Linked to ${SERVER.name}</strong><div class="muted small">Your projects now sync end to end encrypted. If the connection drops, changes wait here (“Queued · sends when you're back online”).</div></div></div><button class="btn primary lg" data-act="linkDone">Done</button>` : "");
  return "";
}

/* ------------------------------------------------------------------ Linked devices */

function scrDevices() {
  let out = head("Linked devices", `Linked to ${SERVER.name} · ${SERVER.host}`, "toSettings");
  if (S.force === "loading") return out + loading("Loading your devices…");
  if (S.force === "error") return out + `<div class="card note err">${ic("warning")}<div class="grow"><strong>${SERVER.name}'s certificate changed</strong><div class="muted small">FluidNettest stopped connecting and sent nothing. If you reinstalled or moved the server, link it again. If you didn't, someone may be intercepting the connection.</div><div class="row-btns" style="margin-top:8px"><button class="btn sm primary" data-act="relink">Link again</button><button class="btn sm" data-act="toast" data-t="Expected 3F:A2:91…D4:89:F2, got 8C:11:E4…07:5B:2D">Show fingerprints</button></div></div></div>`;
  if (S.force === "empty") return out + `<div class="card"><div class="empty"><span class="big">${ic("phone")}</span><strong>Only this device so far</strong><span>Link a phone, computer or browser to sync your projects between them.</span><button class="btn sm primary" data-act="toLink">Link another device</button></div></div>`;
  out += `<div class="card flush">${S.devices.map((d) => `<button class="list-row" data-act="devSheet" data-id="${d.id}"><span class="ticon">${ic(d.type === "Web" ? "globe" : d.type.includes("desktop") ? "terminal" : "phone")}</span><span class="txt"><strong>${esc(d.name)}${d.me ? ` <span class="muted small" style="font-weight:400">this device</span>` : ""}</strong><span class="sub">${d.type} · last seen ${d.seen}</span></span>${pill(d.conn)}${d.status === "stale" ? `<span class="pill">Not seen lately</span>` : ""}${ic("chevronRight")}</button>`).join("")}</div>
    <div class="row-btns"><button class="btn" data-act="toLink">${ic("plus")} Link another device</button><button class="btn danger" data-act="revokeAll">Sign out all other devices</button></div>
    <span class="muted small">Each device has its own key. Removing one cuts it off right away and rotates the sync keys, so it can't read anything new.</span>`;
  return out;
}
function devSheet(d) {
  const t = S.sheet.testing;
  return `<div class="grab"></div><h2 style="margin:0">${esc(d.name)}</h2>
    <div class="form"><label class="small muted" for="d-name">Name</label><input class="field" id="d-name" data-bind="devname" value="${esc(d.name)}"></div>
    <div class="card flush"><div class="kv"><span class="k">Type</span><span class="v">${d.type}</span></div><div class="kv"><span class="k">Last seen</span><span class="v">${d.seen}</span></div><div class="kv"><span class="k">Connection</span><span class="v">${{ lan: "Your network (LAN)", vpn: "VPN (Tailscale)", net: "Internet, through your domain" }[d.conn]}</span></div><div class="kv"><span class="k">Status</span><span class="v">${d.status === "ok" ? `<span class="ok">Connected</span>` : "Not seen for 12 days"}</span></div></div>
    ${t != null ? testSteps(t, d.conn === "net" ? "type" : "nearby") : ""}
    <span class="muted small">${planned()} Renaming and testing a device. Today the list shows each device's name and last seen, with Remove.</span>
    <div class="row-btns"><button class="btn" data-act="devTest">${ic("refresh")} Test connection</button><button class="btn" data-act="devSave">Save name</button>${d.me ? "" : `<button class="btn danger" data-act="devRevoke" data-id="${d.id}">${ic("trash")} Remove</button>`}</div>
    <button class="btn primary" data-act="closeSheet">Done</button>`;
}

/* ------------------------------------------------------------------ Server admin page (web) */

function linkPanel(compact = false) {
  const A = S.admin;
  const k = S.link;
  const req = k.step === "match" ? `<div class="card note warn" style="flex-direction:column;gap:6px">${ic("phone")}<strong>${esc(k.name)} wants to link</strong><span class="muted small">Android phone at 192.168.50.44. Does it show this code?</span><div class="match" style="font-size:28px">${SERVER.match}</div><div class="row-btns"><button class="btn primary" data-act="approve">Connect</button><button class="btn" data-act="decline">Not this one</button></div><span class="muted small">Expires in 4:58. Ignored requests just expire.</span></div>` : "";
  const qrPart = `<div class="card" style="display:flex;flex-direction:column;gap:10px"><h3>Scan with the app</h3>${fakeQr(A.qrAt % 97)}<span class="muted small" style="text-align:center">A new code every 10 minutes, usable once. Example only.</span><button class="btn sm" style="align-self:center" data-act="newCode">${ic("refresh")} New code</button></div>`;
  const typed = `<div class="card flush">${[["Address", `${SERVER.host}:${SERVER.port}`], ["Also", `${SERVER.lan}:${SERVER.port} (LAN) · ${SERVER.vpn}:${SERVER.port} (Tailscale)`], ["Pairing code", SERVER.code], ["Fingerprint", SERVER.fp.slice(0, 23) + "…"]].map(([kk, v]) => `<div class="kv"><span class="k">${kk}</span><span class="v mono" style="font-size:13px">${v}</span>${kk === "Also" ? "" : `<button class="btn sm" data-act="toast" data-t="${kk} copied">${ic("copy")}</button>`}</div>`).join("")}</div>`;
  if (compact) return `${req}${req ? "" : qrPart}${req ? "" : typed}`;
  return `${req}<div class="grid2" style="display:grid;grid-template-columns:auto 1fr;gap:14px;align-items:start">${qrPart}<div style="display:flex;flex-direction:column;gap:10px"><h3 style="margin:0">Or type it in</h3>${typed}<div class="card flush">${optRow("Let devices find this server", `Announces ${SERVER.name} on your network (mDNS, UDP 5353). Never includes codes or keys`, sw("toggleNearby", A.nearbyOn), true)}</div></div></div>`;
}
function scrAdmin() {
  const A = S.admin;
  const title = `<div class="inline" style="gap:10px"><span class="logo">${ic("server")}</span><div><strong style="font-size:17px">${SERVER.name}</strong><div class="muted small">FluidNettest server 0.1.3</div></div></div>`;
  if (A.step === "signin" || A.step === "code" || A.step === "setupcode") {
    let body;
    if (A.step === "setupcode") body = `<h2 style="margin:0">First sign-in</h2><p class="lead">Enter the one-time setup code. It's in the server's log when it starts for the first time (<span class="mono">docker compose logs fluidnettest</span>).</p><input class="field mono" placeholder="XXXX-XXXX-XXXX" data-bind="admin.code"><button class="btn primary" data-act="setupCodeOk">Continue</button><button class="btn sm plain" data-act="adminStep" data-t="signin">Back</button>`;
    else if (A.step === "signin") body = `<h2 style="margin:0">Sign in</h2><div class="form"><label class="small muted" for="a-pass">Admin password</label><input class="field" id="a-pass" type="password" data-bind="admin.pass" value="${esc(A.pass)}" autocomplete="current-password"><span class="counter"><span>${A.pass.length} / 64 characters</span><span class="muted">Mockup password: ${PASSWORD}</span></span>
      <label class="inline small"><input type="checkbox" data-act="toggleKeep" ${A.keep ? "checked" : ""}> Keep me signed in for 30 days</label>
      ${A.err ? `<span class="err-text" role="alert">${A.err}</span>` : ""}
      <button class="btn primary" data-act="adminSignIn">Sign in</button></div><span class="muted small">On the server itself, <span class="mono">localhost</span> opens without a password. First time here? <button class="link btn sm plain" data-act="adminStep" data-t="setupcode">Use the setup code</button></span>`;
    else body = `<h2 style="margin:0">Two-step sign-in</h2><p class="lead">Enter the 6-digit code from your authenticator app.</p><input class="field mono" style="font-size:22px;letter-spacing:.3em;text-align:center" maxlength="6" inputmode="numeric" autocomplete="one-time-code" data-bind="admin.code" value="${esc(A.code)}" placeholder="000000">
      <label class="inline small"><input type="checkbox" data-act="toggleRemember" ${A.remember ? "checked" : ""}> Don't ask again on this browser for 30 days</label>
      ${A.err ? `<span class="err-text" role="alert">${A.err}</span>` : ""}<button class="btn primary" data-act="adminCode">Verify</button><button class="btn sm plain" data-act="toast" data-t="Enter one of your 10 recovery codes instead. Each works once.">Use a recovery code</button><span class="muted small">Mockup: any 6 digits except 000000 work. A code can't be used twice.</span>`;
    return `<div class="page" style="max-width:420px;padding-top:40px">${title}<div class="card form" style="gap:12px">${body}</div><span class="muted small">Locked out? On the server run <span class="mono">fluidnettest-server admin reset-2fa</span>. See docs/self-hosting.md.</span></div>`;
  }
  if (A.step === "setup") return scrTotpSetup();
  let out = `<div class="page">${title}<div class="inline small muted">Signed in · <button class="btn sm plain" data-act="toast" data-t="Signed out every other browser">Sign out other browsers</button><button class="btn sm plain" data-act="adminOut">Sign out</button></div>`;
  out += `<h2>Link a device</h2>${linkPanel()}`;
  out += `<h2>Linked devices</h2><div class="card flush">${S.devices.map((d) => `<div class="list-row" style="cursor:default"><span class="txt"><strong>${esc(d.name)}</strong><span class="sub">${d.type} · last seen ${d.seen}</span></span>${pill(d.conn)}<button class="btn sm danger" data-act="devRevoke" data-id="${d.id}">Remove</button></div>`).join("")}</div>`;
  out += `<h2>Two-step sign-in</h2><div class="card flush">${A.twofa ? `<div class="kv"><span class="k">Status</span><span class="v"><span class="ok">On, with an authenticator app</span></span></div><div class="kv"><span class="k">Recovery codes</span><span class="v">8 of 10 left</span><button class="btn sm" data-act="toast" data-t="New recovery codes made. The old ones no longer work.">Make new ones</button></div><div class="kv"><span class="k"></span><span class="v"></span><button class="btn sm danger" data-act="toast" data-t="Mockup: asks for your password and a code first">Turn off</button></div>` : `<div class="list-row" style="cursor:default"><span class="txt"><strong>Off</strong><span class="sub">Ask for a code from an authenticator app when someone signs in to this page. Linked devices use their own keys and are never asked.</span></span><button class="btn sm primary" data-act="totpStart">Set up</button></div>`}</div></div>`;
  return out;
}
function scrTotpSetup() {
  const st = S.admin.setup;
  let body;
  if (st.step === "scan") body = `<p class="lead">Scan this with an authenticator app (Aegis, 2FAS, Google Authenticator, 1Password…).</p>${fakeQr(7)}<span class="muted small" style="text-align:center">Can't scan? Enter this key:</span><div class="keygroups">${TOTP_KEY}</div><div class="row-btns" style="justify-content:center"><button class="btn sm" data-act="toast" data-t="Key copied">${ic("copy")} Copy key</button></div>
    <label class="small muted" for="t-code">Then enter the 6-digit code it shows</label><input class="field mono" id="t-code" style="font-size:22px;letter-spacing:.3em;text-align:center" maxlength="6" inputmode="numeric" data-bind="setupcode" value="${esc(st.code)}" placeholder="000000">${st.err ? `<span class="err-text">${st.err}</span>` : ""}
    <div class="row-btns"><button class="btn primary" data-act="totpVerify">Turn on</button><button class="btn" data-act="totpCancel">Not now</button></div>`;
  else body = `<p class="lead">If you lose your phone, each of these codes signs you in once. Keep them somewhere safe. They're stored only as hashes, so they can't be shown again.</p><div class="codes">${RECOVERY_CODES.map((c) => `<span>${c}</span>`).join("")}</div><div class="row-btns"><button class="btn" data-act="toast" data-t="Codes copied">${ic("copy")} Copy</button><button class="btn" data-act="toast" data-t="fluidnettest-recovery-codes.txt saved">${ic("download")} Download</button></div><button class="btn primary" data-act="totpDone">I've saved them</button>`;
  return `<div class="page" style="max-width:460px"><h2 style="margin:0">${st.step === "scan" ? "Set up two-step sign-in" : "Save your recovery codes"}</h2><div class="card form" style="gap:12px">${body}</div></div>`;
}

/* ------------------------------------------------------------------ Settings root (trimmed to this mockup) */

function scrSettings() {
  return head("Settings") + `<p class="muted small" style="margin:0">Only the parts this mockup covers. The rest of Settings is in the app-overview mockup.</p>
  <h3 class="set-sub" style="margin:0">Agent and sync</h3><div class="card flush">
    <button class="list-row" data-act="toLink"><span class="ticon">${ic("link")}</span><span class="txt"><strong>Link to a server</strong><span class="sub">Server address, Find nearby, pairing code or QR code</span></span>${ic("chevronRight")}</button>
    <button class="list-row" data-act="go" data-t="devices"><span class="ticon">${ic("phone")}</span><span class="txt"><strong>Linked devices</strong><span class="sub">${S.devices.length} devices on ${SERVER.name}</span></span>${ic("chevronRight")}</button></div>
  <h3 class="set-sub" style="margin:0">Security and privacy</h3><div class="card flush">
    <button class="list-row" data-act="go" data-t="security"><span class="ticon">${ic("lock")}</span><span class="txt"><strong>App lock, encryption, privacy</strong><span class="sub">${S.lock.on ? `Locked with a ${S.lock.mode === "pin" ? "PIN" : "password"}` : "App lock is off"}</span></span>${ic("chevronRight")}</button></div>`;
}

/* ------------------------------------------------------------------ Frame */

const VIEWS = {
  settings: scrSettings, security: scrSecurity, set: scrSetSecret, lock: scrLock, link: scrLink, devices: scrDevices,
  // Not in the real server yet: today the app's own settings show the pairing code, QR code and two-step setup.
  admin: () => `<div class="card note warn">${ic("info")}<span>${planned()} A separate admin page on the server. Today, show a QR code or pairing code from a linked device (Settings › Agent and sync › Link another device), and set up two-step sign-in there too.</span></div>` + scrAdmin(),
};

function screenHtml() {
  if (S.platform === "browser") return scrAdmin();
  if (S.view === "lock") return scrLock();
  return `<div class="page">${VIEWS[S.view]()}</div>`;
}
function sheetHtml() {
  if (!S.sheet) return "";
  const d = S.devices.find((x) => x.id === S.sheet.id);
  if (S.sheet.kind === "words") return `<div class="scrim" data-act="closeSheet"><div class="sheet" data-stop="1"><div class="grab"></div><h2 style="margin:0">Recovery words</h2><p class="lead">Mockup: the app asks for your ${S.lock.mode === "pin" ? "PIN" : "password"} or ${bioName() || "password"} before showing these.</p><div class="codes">${RECOVERY_WORDS.map((w, i) => `<span><span class="muted">${i + 1}.</span> ${w}</span>`).join("")}</div><button class="btn" data-act="toast" data-t="New recovery words made. The old ones no longer work.">Make new words</button><button class="btn primary" data-act="closeSheet">Done</button></div></div>`;
  if (S.sheet.kind === "forgot") return `<div class="scrim" data-act="closeSheet"><div class="sheet" data-stop="1"><div class="grab"></div><h2 style="margin:0">Forgot your ${S.lock.mode === "pin" ? "PIN" : "password"}?</h2><p class="lead">Enter your 12 recovery words to unlock, then choose a new one.</p><textarea class="field mono" rows="3" style="padding:10px" placeholder="harbor velvet ninety …"></textarea><button class="btn primary" data-act="recoverOk">Unlock</button><span class="muted small">No recovery words? Erase the app's data on this device and restore from a backup or sync. Your server and backups aren't touched.</span><button class="btn danger" data-act="toast" data-t="Mockup: asks you to type ERASE first">Erase and start over</button></div></div>`;
  if (S.sheet.kind === "revokeAll") return `<div class="scrim" data-act="closeSheet"><div class="sheet" data-stop="1"><div class="grab"></div><h2 style="margin:0">Sign out all other devices?</h2><p class="lead">${S.devices.length - 1} devices lose access right away. Their projects stay on them, but they stop syncing until you link them again. The sync keys are rotated.</p><button class="btn danger lg" data-act="revokeAllOk">Sign out ${S.devices.length - 1} devices</button><button class="btn" data-act="closeSheet">Cancel</button></div></div>`;
  return d ? `<div class="scrim" data-act="closeSheet"><div class="sheet" data-stop="1">${devSheet(d)}</div></div>` : "";
}
function frameHtml() {
  const toasts = `<div class="toasts">${S.toasts.map((t) => `<div class="toast ${t.kind}">${ic(t.kind === "error" ? "warning" : "check")}${esc(t.text)}</div>`).join("")}</div>`;
  const inner = `<div class="content">${screenHtml()}</div>${sheetHtml()}${toasts}`;
  if (isPhone()) return `<div class="phone"><div class="screen"><div class="statusbar"><span>9:41</span><span class="icons">${ic("wifi")}</span></div>${inner}<div class="navpill"><span></span></div></div></div>`;
  const url = S.platform === "browser" ? `https://${SERVER.host}:${SERVER.port}/admin` : "FluidNettest";
  return `<div class="window" style="width:min(${S.platform === "browser" ? 980 : 860}px, calc(100vw - 32px))"><div class="titlebar"><span class="dots"><span></span><span></span><span></span></span><span class="ttl ${S.platform === "browser" ? "mono" : ""}">${url}</span></div><div class="main" style="position:relative;min-height:0;flex:1;display:flex;flex-direction:column">${inner}</div></div>`;
}
function otherHtml() {
  if (S.platform === "browser" || S.view !== "link" || !["match", "camera", "type", "nearby"].includes(S.link.step)) return "";
  return `<div class="other"><div class="mk-help"><h3>Meanwhile, on ${SERVER.name}</h3><span class="muted small">Its admin page in a browser (Settings › Link a device). Here so you can try both sides.</span></div>${linkPanel(true)}</div>`;
}
function helpHtml() {
  const tips = {
    security: ["Turn the app lock on or off, switch between PIN and Password", "Change it: type it twice; the old one keeps working until you save", "Try a short PIN, a common password like <kbd>password1234</kbd>, or a long all-letters one", "Turn on “Erase app data after 10 wrong tries”, then try the lock screen"],
    set: ["Watch the counter and the rule that isn't met yet", "Type a different value the second time to see the mismatch"],
    lock: [`The PIN is <kbd>${PIN}</kbd>, the password <kbd>${PASSWORD}</kbd>`, "Get it wrong 5 times for a 30 s wait (it doubles up to 15 min)", "With the erase option on, the warning starts at the 7th try", "Try “Forgot your PIN?”"],
    link: ["This is the real form: type an address and press Check, or press Find nearby and pick lab-server", "Use a pairing code, then Scan QR code: it fills in the server and the code", "Try an <kbd>http://</kbd> address to see the warning", "The Planned rows at the bottom open the approved designs that aren't built yet"],
    devices: ["Tap a device: rename, test the connection, remove", "State › Error shows what happens when the server's certificate changes", "State › Empty: only this device"],
    settings: ["Pick a section"],
    admin: ["Sign in with the mockup password, then any 6-digit code once two-step is on", "Set up two-step sign-in and save the recovery codes", "Link a device shows the QR code and details to type in"],
  }[S.platform === "browser" ? "admin" : S.view] || [];
  return `<div class="mk-help"><h3>What to try</h3><ol>${tips.map((t) => `<li>${t}</li>`).join("")}</ol><p class="muted small" style="margin:8px 0 0">All names, addresses, codes and keys are made up.</p></div>`;
}
function barHtml() {
  const seg = (act, cur, items) => `<div class="seg">${items.map(([k, l]) => `<button class="${cur === k ? "on" : ""}" data-act="${act}" data-t="${k}">${l}</button>`).join("")}</div>`;
  return `<div class="mk-bar"><strong>FluidNettest</strong><span class="mk-tag">Mockup · draft 2 (matches the app)</span>
    <span class="mk-group">Device ${seg("platform", S.platform, Object.entries(PLAT))}</span>
    ${S.platform === "browser" ? "" : `<span class="mk-group">Screen ${seg("go", S.view === "set" ? "security" : S.view, [["settings", "Settings"], ["security", "Security"], ["lock", "Lock screen"], ["link", "Link"], ["devices", "Linked devices"]])}</span>`}
    <span class="mk-group">State ${seg("force", S.force, [["live", "Live"], ["loading", "Loading"], ["empty", "Empty"], ["error", "Error"]])}</span>
    <span class="mk-group">Theme ${seg("theme", S.theme, [["light", "Light"], ["dark", "Dark"]])}</span></div>`;
}
let focusId = null, focusPos = null;
function render() {
  const a = document.activeElement;
  if (a && a.id) { focusId = a.id; focusPos = a.selectionStart; } else focusId = null;
  document.documentElement.dataset.theme = S.theme;
  const root = document.getElementById("mockup");
  root.innerHTML = barHtml() + `<div class="mk-stage">${frameHtml()}${otherHtml()}${helpHtml()}</div>`;
  if (focusId) { const el = document.getElementById(focusId); if (el) { el.focus(); try { el.setSelectionRange(focusPos, focusPos); } catch {} } }
  if (S.lock.shake || (S.set && S.set.err)) setTimeout(() => { S.lock.shake = false; }, 400);
}
ICONS.link = "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1";

/* ------------------------------------------------------------------ Actions */

function wrongTry() {
  const L = S.lock;
  L.wrong++;
  L.entry = "";
  L.shake = true;
  L.msg = `Wrong ${L.mode === "pin" ? "PIN" : "password"}.`;
  if (L.wipe && L.wrong >= 10) {
    L.wrong = 0; L.until = 0;
    toast("Mockup: after 10 wrong tries, FluidNettest erases its data on this device and starts fresh", "error");
    return;
  }
  if (L.wrong % 5 === 0) L.until = Date.now() + Math.min(15 * 60, 30 * 2 ** (L.wrong / 5 - 1)) * 1000;
}
function tryUnlock(v) {
  const L = S.lock;
  if (v === (L.mode === "pin" ? PIN : PASSWORD)) { L.wrong = 0; L.entry = ""; L.msg = ""; S.view = "security"; toast("Unlocked", "success"); }
  else { wrongTry(); render(); }
}
function startTest(after) {
  S.link.testing = 0;
  const tick = () => { S.link.testing++; render(); if (S.link.testing < 4) setTimeout(tick, 600); else if (after) after(); };
  setTimeout(tick, 600);
}

const ACT = {
  platform: (t) => { S.platform = t; S.sheet = null; if (t === "browser") S.view = "admin"; else if (S.view === "admin") S.view = "settings"; if (!isPhone() && S.lock.mode === "pin") S.lock.entry = ""; },
  go: (t) => { S.view = t; S.sheet = null; if (t === "link") S.link.step = "choose"; if (t === "lock") { S.lock.entry = ""; } },
  force: (t) => { S.force = t; },
  theme: (t) => { S.theme = t; },
  toSettings: () => { S.view = "settings"; },
  retry: () => { S.force = "live"; },
  noop: () => {},
  toast: (t) => toast(t),
  toggleLock: () => { if (S.lock.on) { S.lock.on = false; toast("App lock is off"); } else ACT.setSecret(S.lock.mode); },
  switchKind: (t) => { if (t !== S.lock.mode) ACT.setSecret(t); },
  setSecret: (t) => { S.set = { kind: t, step: "enter", first: "", val: "", err: "" }; S.view = "set"; },
  toggleBio: () => { S.lock.bio = !S.lock.bio; },
  toggleWipe: () => { S.lock.wipe = !S.lock.wipe; toast(S.lock.wipe ? "On: the 10th wrong try erases this device's FluidNettest data" : "Off"); },
  showWords: () => { S.sheet = { kind: "words" }; },
  tryLock: () => { S.view = "lock"; S.lock.entry = ""; },
  cancelSet: () => { S.view = "security"; S.set = null; },
  setKey: (t) => { const st = S.set; if (st.val.length < 12) st.val += t; st.err = ""; },
  setDel: () => { S.set.val = S.set.val.slice(0, -1); },
  setNext: () => {
    const st = S.set;
    if (st.step === "enter") { if (!rules(st.kind, st.val).ok) return; st.first = st.val; st.val = ""; st.step = "confirm"; st.err = ""; }
    else if (st.step === "confirm") {
      if (st.val !== st.first) { st.err = `They don't match. Type the ${st.kind === "pin" ? "PIN" : "password"} again, or go back to change it.`; st.val = ""; return; }
      st.step = "recovery";
    }
  },
  finishSet: () => { const st = S.set; S.lock.on = true; S.lock.mode = st.kind; S.lock.secretSet = true; S.set = null; S.view = "security"; toast(`${st.kind === "pin" ? "PIN" : "Password"} saved. Your data key was re-wrapped with it.`, "success"); },
  lockKey: (t) => { const L = S.lock; if (L.until > Date.now() || L.entry.length >= 12) return; L.entry += t; if (L.entry.length === PIN.length) setTimeout(() => tryUnlock(L.entry), 150); },
  lockDel: () => { S.lock.entry = S.lock.entry.slice(0, -1); },
  unlock: () => tryUnlock(S.lock.entry),
  bio: () => { toast(`Mockup: ${bioName()} would ask here`); setTimeout(() => { S.lock.wrong = 0; S.view = "security"; render(); }, 900); },
  skipWait: () => { S.lock.until = 0; },
  forgot: () => { S.sheet = { kind: "forgot" }; },
  recoverOk: () => { S.sheet = null; S.lock.wrong = 0; S.lock.until = 0; ACT.setSecret(S.lock.mode); toast("Unlocked with your recovery words. Choose a new one."); },
  closeSheet: () => { S.sheet = null; },
  toLink: () => { S.view = "link"; S.link.step = "choose"; S.link.err = ""; },
  linkCheck: () => { S.link.checked = true; S.link.err = ""; },
  linkFind: () => { S.link.nearby = "looking"; render(); setTimeout(() => { S.link.nearby = "found"; render(); }, 900); },
  pickNearbyReal: (t) => { const n = NEARBY[+t]; S.link.addr = `https://${n.addr}`; S.link.nearby = null; S.link.checked = true; },
  linkHow: (t) => { S.link.how = t; S.link.err = ""; },
  fillReal: () => { const f = S.link.f; f.name = "dana"; f.pw = "correct horse battery"; f.pp = "tangerine bicycle orbit"; if (S.link.how === "code") f.code = SERVER.code; },
  linkReal: () => {
    const k = S.link, f = k.f;
    if (f.pp.length < 12) { k.err = "The sync passphrase needs at least 12 characters."; return; }
    if (k.how === "code" ? f.code.replace(/[^A-Z0-9]/gi, "").length !== 8 : !f.name || !f.pw) { k.err = k.how === "code" ? "Enter the 8-character pairing code." : "Enter your name and password."; return; }
    ACT.linkDone();
  },
  relink: () => { S.force = "live"; ACT.toLink(); },
  linkMethod: (t) => { const k = S.link; k.method = t; k.err = ""; k.step = t === "qr" ? "camera" : t; k.asked = false; S.force = "live"; },
  linkBack: () => { const k = S.link; k.step = k.step === "match" || k.step === "declined" ? "nearby" : k.step === "name" ? (k.method === "qr" ? "camera" : k.method) : "choose"; },
  pickNearby: (t) => { S.link.picked = +t; S.link.step = "match"; },
  approve: () => { if (S.platform === "browser") { toast("Linked. Pixel 8 can now sync."); return; } S.link.step = "name"; toast(`${SERVER.name}: Pixel 8 approved`); },
  decline: () => { if (S.platform === "browser") return toast("Turned down"); S.link.step = "declined"; },
  allowCam: () => { S.link.asked = true; S.link.err = ""; },
  denyCam: () => { S.link.step = "type"; toast("No camera access. Type it in instead, or allow the camera in Settings."); },
  scanOk: () => { const k = S.link; k.step = "choose"; k.addr = `https://${SERVER.host}:${SERVER.port}`; k.checked = true; k.how = "code"; k.f.code = SERVER.code; toast("Scanned: server and pairing code filled in"); },
  scanOld: () => { S.link.err = `This code has expired (codes last 10 minutes and work once). Press New code on ${SERVER.name}'s admin page, then scan again.`; },
  fillTyped: () => { Object.assign(S.link.typed, { addr: `${SERVER.host}:${SERVER.port}`, code: SERVER.code, fp: "" }); S.link.err = ""; },
  typedGo: () => {
    const t = S.link.typed;
    const fp = t.fp.replace(/[^0-9a-f]/gi, "").toUpperCase();
    if (/^AAAA/i.test(t.code)) S.link.err = "That pairing code has expired or was already used. Make a new one on the server.";
    else if (fp && fp !== SERVER.fp.replace(/:/g, "")) S.link.err = "The server's certificate doesn't match that fingerprint, so nothing was sent. Check that you typed the address of your server.";
    else { S.link.err = ""; S.link.step = "name"; }
  },
  linkTest: () => { S.link.step = "test"; startTest(); },
  linkDone: () => { S.view = "devices"; S.link.step = "choose"; toast(`Linked to ${SERVER.name}`, "success"); },
  devSheet: (t, el) => { S.sheet = { kind: "dev", id: +el.dataset.id, testing: null }; },
  devTest: () => { const sh = S.sheet; sh.testing = 0; const tick = () => { if (S.sheet !== sh) return; sh.testing++; render(); if (sh.testing < 4) setTimeout(tick, 500); }; setTimeout(tick, 500); },
  devSave: () => { const d = S.devices.find((x) => x.id === S.sheet.id); if (S.sheet.name) d.name = S.sheet.name; S.sheet = null; toast("Renamed on every linked device"); },
  devRevoke: (t, el) => { const d = S.devices.find((x) => x.id === +el.dataset.id); S.devices = S.devices.filter((x) => x !== d); S.sheet = null; toast(`${d.name} removed. It was cut off right away and the sync keys were rotated.`); },
  revokeAll: () => { S.sheet = { kind: "revokeAll" }; },
  revokeAllOk: () => { S.devices = S.devices.filter((d) => d.me); S.sheet = null; toast("Every other device was signed out"); },
  adminStep: (t) => { S.admin.step = t; S.admin.err = ""; },
  setupCodeOk: () => { S.admin.step = "in"; toast("Welcome. Set an admin password next (mockup skips this)."); },
  toggleKeep: () => { S.admin.keep = !S.admin.keep; },
  toggleRemember: () => { S.admin.remember = !S.admin.remember; },
  adminSignIn: () => {
    const A = S.admin;
    if (A.pass !== PASSWORD) { A.tries++; A.err = A.tries >= 5 ? "Too many tries from this address. Wait 1 minute." : "That password isn't right."; A.pass = ""; return; }
    A.err = ""; A.pass = ""; A.tries = 0; A.step = A.twofa ? "code" : "in";
  },
  adminCode: () => { const A = S.admin; if (!/^\d{6}$/.test(A.code) || A.code === "000000") { A.err = "That code isn't right, or was already used. Codes change every 30 seconds."; return; } A.err = ""; A.code = ""; A.step = "in"; },
  adminOut: () => { S.admin.step = "signin"; },
  toggleNearby: () => { S.admin.nearbyOn = !S.admin.nearbyOn; toast(S.admin.nearbyOn ? "Devices on your network can find this server" : "Hidden. Link with a QR code or type it in."); },
  newCode: () => { S.admin.qrAt = Date.now(); toast("New code. The old one no longer works."); },
  totpStart: () => { S.admin.setup = { step: "scan", code: "", err: "" }; S.admin.step = "setup"; },
  totpVerify: () => { const st = S.admin.setup; if (!/^\d{6}$/.test(st.code) || st.code === "000000") { st.err = "That code doesn't match. Check the time on your phone is set automatically."; return; } st.step = "codes"; },
  totpCancel: () => { S.admin.step = "in"; },
  totpDone: () => { S.admin.twofa = true; S.admin.step = "in"; toast("Two-step sign-in is on", "success"); },
};

/* ------------------------------------------------------------------ Events */

const BIND = {
  set: (v) => { S.set.val = S.set.kind === "pin" ? v.replace(/\D/g, "").slice(0, 12) : v.slice(0, 64); S.set.err = ""; },
  lock: (v) => { S.lock.entry = S.lock.mode === "pin" ? v.replace(/\D/g, "").slice(0, 12) : v.slice(0, 64); },
  "typed.addr": (v) => { S.link.typed.addr = v; S.link.err = ""; },
  "typed.code": (v) => { S.link.typed.code = v.toUpperCase(); S.link.err = ""; },
  "typed.fp": (v) => { S.link.typed.fp = v; S.link.err = ""; },
  "link.name": (v) => { S.link.name = v; },
  "link.addr": (v) => { S.link.addr = v; S.link.checked = false; },
  "link.f.code": (v) => { S.link.f.code = v.toUpperCase(); S.link.err = ""; },
  "link.f.name": (v) => { S.link.f.name = v; S.link.err = ""; },
  "link.f.pw": (v) => { S.link.f.pw = v; S.link.err = ""; },
  "link.f.pp": (v) => { S.link.f.pp = v; S.link.err = ""; },
  "link.f.dev": (v) => { S.link.f.dev = v; },
  "admin.pass": (v) => { S.admin.pass = v; },
  "admin.code": (v) => { S.admin.code = v.replace(/\D/g, "").slice(0, 6); },
  setupcode: (v) => { S.admin.setup.code = v.replace(/\D/g, "").slice(0, 6); S.admin.setup.err = ""; },
  devname: (v) => { S.sheet.name = v; },
};
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el) return;
  if (el.classList.contains("scrim") && e.target.closest("[data-stop]")) return;
  if (el.tagName === "SELECT") return;
  const fn = ACT[el.dataset.act];
  if (!fn) return;
  if (el.type === "checkbox") e.preventDefault();
  fn(el.dataset.t, el);
  render();
});
document.addEventListener("change", (e) => {
  if (e.target.dataset.act === "lockAfter") { S.lock.after = e.target.value; toast("Saved"); render(); }
});
document.addEventListener("input", (e) => {
  const b = BIND[e.target.dataset.bind];
  if (b) { b(e.target.value); render(); }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && S.sheet) { S.sheet = null; render(); return; }
  if (S.view === "lock" && S.platform !== "browser") {
    if (e.key === "Enter") { ACT.unlock(); render(); return; }
    if (isPhone() && S.lock.mode === "pin" && /^\d$/.test(e.key)) { ACT.lockKey(e.key); render(); return; }
    if (isPhone() && S.lock.mode === "pin" && e.key === "Backspace") { ACT.lockDel(); render(); return; }
  }
  if (S.view === "set" && S.set && S.set.step !== "recovery") {
    if (e.key === "Enter") { ACT.setNext(); render(); return; }
    if (isPhone() && S.set.kind === "pin" && /^\d$/.test(e.key)) { ACT.setKey(e.key); render(); return; }
    if (isPhone() && S.set.kind === "pin" && e.key === "Backspace") { ACT.setDel(); render(); return; }
  }
  if (S.platform === "browser" && e.key === "Enter" && e.target.dataset.bind) {
    const m = { "admin.pass": "adminSignIn", "admin.code": S.admin.step === "code" ? "adminCode" : "setupCodeOk", setupcode: "totpVerify" }[e.target.dataset.bind];
    if (m) { ACT[m](); render(); }
  }
  if (e.key === "Enter" && e.target.dataset.bind?.startsWith("typed.")) { ACT.typedGo(); render(); }
});
setInterval(() => { if (S.view === "lock" && S.lock.until > Date.now() - 1000) render(); }, 1000);
render();
