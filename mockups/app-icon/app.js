"use strict";
{
  const $ = (id) => document.getElementById(id);
  const uri = (svg) => "data:image/svg+xml," + encodeURIComponent(svg);
  const parsed = Object.fromEntries(Object.entries(ART.app).map(([k, v]) => [k, parseIcon(v)]));
  const icon = (name, o) => uri(composeIcon(parsed[name], o));
  const TEXT = {
    "radar-scope": ["A real radar scope: steel rim, dark glass, and one contact in red. It holds up best on every color."],
    "radar-day": ["The same scope with a bright face, in the Fluid family's blue. Friendlier, and less like a radar room."],
    "radar-screen": ["No rim: the whole icon is the radar screen. The simplest, but its lines are thin on the colored versions."],
    "loupe-network": ["The icon in 0.7.0: fewer and larger nodes, with the problem glowing red."],
    "loupe-water": ["The same network seen through water, in the Fluid family's blue."],
    "loupe-radar": ["Loupe and Sonar in one: a radar scope inside the lens, with one contact in red."],
    "loupe-ping": ["One ping under the lens. The boldest and simplest, and the clearest at 16 px."],
    droplet: ["A network inside a drop of water: the Fluid name and the Nettest job in one object.", "droplet"],
    sonar: ["A radar scope with a metal rim, sweeping for devices. It's the closest to today's icon.", "sonar"],
    ripple: ["One ping, spreading out. The simplest shape here, and the clearest at 16 px.", "ripple"],
    lighthouse: ["A lighthouse sweeping the dark for whatever is out there. The most distinctive outline.", "lighthouse"],
    mesh: ["Three devices around one hub. Colorful, and reads as a network straight away.", "mesh"],
    shield: ["A steel shield with a live pulse: security first, with monitoring built in.", "shield"],
    loupe: ["A magnifier on a network with one node flagged red: find the problem.", "loupe"],
    globe: ["A glass globe with linked nodes. Broad, and says internet more than local network.", "globe"],
    port: ["The Ethernet port you plug into, with gold contacts and link lights.", "port"],
    plug: ["A clear network plug with its real wire colors. The most hands-on of the set.", "plug"],
    router: ["A friendly router with its lights on. Familiar to anyone with home internet.", "router"],
    gauge: ["A test instrument with its needle in the warning zone. Says testing more than network.", "gauge"],
  };
  const NAMES = Object.keys(TEXT);
  const TAKES = NAMES.filter((n) => n.startsWith("radar-"));
  const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem("fnt-icon-" + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem("fnt-icon-" + k, JSON.stringify(v)); } catch { /* private window */ } } };

  const PLATFORMS = {
    android: ["Android", "Your Home screen shows the new icon after a few seconds. Some launchers move it, so you may need to put it back."],
    ios: ["iPhone", "iOS shows a short message when the icon changes. The default follows your Home Screen's dark and tinted settings; the others keep their own colors."],
    mac: ["Mac", "The Dock shows this icon while FluidNettest is open. Finder and Launchpad keep the default, because macOS has no setting for it."],
    windows: ["Windows", "Changes the window and taskbar icon while FluidNettest is open. The Start menu and pinned shortcuts keep the default, because Windows can't switch those."],
    linux: ["Linux", "Changes the window icon while FluidNettest is open. The app menu keeps the default, and so do docks that take their icon from it, such as GNOME's."],
    web: ["Web", "Changes the browser tab only. Browsers can't switch the icon of an installed web app; use the desktop or phone app for that."],
  };
  const SIZES = { narrow: "Narrow", medium: "Medium", wide: "Wide" };
  const s = { sel: "radar-scope", variant: "default", stars: store.get("stars", []).filter((n) => NAMES.includes(n)), platform: "android", size: innerWidth < 900 ? "narrow" : "wide", theme: "light", screen: "settings", cat: innerWidth < 900 ? null : "general", chosen: "default", toast: "" };

  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z"/></svg>';
  const title = (n) => parsed[n].title;

  const cards = (names) => names.map((n) => `<div class="concept"><button class="pick" data-sel="${n}"><img src="${icon(n)}" alt="" width="256" height="256">${title(n)}</button><button class="star" data-star="${n}" aria-label="Star ${title(n)}"><span>${STAR}</span></button></div>`).join("");
  $("takes").innerHTML = cards(TAKES);
  $("concepts").innerHTML = cards(NAMES.filter((n) => !TAKES.includes(n)));

  function drawChoices() {
    for (const b of document.querySelectorAll("[data-sel]")) b.setAttribute("aria-pressed", b.dataset.sel === s.sel);
    for (const b of document.querySelectorAll("[data-star]")) b.setAttribute("aria-pressed", s.stars.includes(b.dataset.star));
    $("picks").innerHTML = s.stars.length
      ? `<div class="imgs">${s.stars.map((n) => `<img src="${icon(n)}" alt="${title(n)}">`).join("")}</div><button data-copy>Copy my picks</button>`
      : `<span>Star the ones you like, then send me their names.</span>`;
  }

  const PX = [16, 24, 32, 48, 64, 128];
  function drawDetail() {
    const v = s.variant;
    const at = (px) => `<img class="${px === 128 ? "xl" : ""}" src="${icon(s.sel, { variant: v, detail: px <= 32 ? "small" : "full" })}" width="${px}" height="${px}" alt="${px} px">`;
    const full = icon(s.sel, { variant: v, shape: "squircle" });
    const round = icon(s.sel, { variant: v, shape: "circle" });
    const mono = (color, bg, r) => `<div class="sh" style="background:${bg};border-radius:${r}"><img src="${uri(monoIcon(parsed[s.sel], { color, scale: 0.86 }))}" alt=""></div>`;
    const dark = icon(s.sel, { shape: "squircle", variant: v === "minimal" ? v : "default", bg: ["#4A4F5A", "#121419"] });
    const sh = (src) => `<div class="sh"><img src="${src}" alt=""></div>`;
    const figs = [
      [sh(icon(s.sel, { variant: v })), "Mac, Linux"], [sh(icon(s.sel, { variant: v, shape: "windows" })), "Windows"], [sh(full), "iPhone, iPad"], [sh(round), "Android round"], [sh(full), "Android squircle"],
      [sh(dark), "iPhone dark"], [mono("#ffffff", "linear-gradient(#3b3b40,#0c0c0e)", "18px"), "iPhone tinted"], [mono("#0a3a73", "#cfe0fb", "50%"), "Android themed"], [mono("#2e3436", "#ffffff", "8px"), "Linux symbolic"],
    ];
    $("detail").innerHTML = `
      <div class="hero"><img src="${icon(s.sel, { variant: v })}" alt="${title(s.sel)} icon" width="512" height="512">
        <div><h2>${title(s.sel)}</h2><p>${TEXT[s.sel][0]}</p>
        <h3>Versions people can choose in Settings</h3>
        <div class="variants">${VARIANTS.map((x) => `<button data-variant="${x.id}" aria-pressed="${x.id === v}"><img src="${icon(s.sel, { variant: x.id })}" alt="">${x.name}</button>`).join("")}</div></div></div>
      <div class="two"><div><h3>Real sizes</h3>
        <div class="grounds">${["#ffffff", "#1c1c1e", "linear-gradient(90deg,#ff9a5a,#d6457a 50%,#4a5fd0)"].map((g) => `<div class="ground" style="background:${g}">${PX.map(at).join("")}</div>`).join("")}</div>
        <div class="keys">${PX.map((p) => `<span class="${p === 128 ? "xl" : ""}" style="width:${Math.max(p, 20)}px">${p}</span>`).join("")}</div></div>
      <div><h3>Every platform's shape</h3><div class="shapes">${figs.map(([a, b]) => `<figure>${a}<figcaption>${b}</figcaption></figure>`).join("")}</div></div></div>`;
  }

  // In-app pieces: colored tiles for sections, flat glyphs for everything small.
  const glyph = (n, size = 20) => `<svg class="fl" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ART.glyphs[n]}"/></svg>`;
  let uid = 0;
  function tile(n, color, size = 34) {
    const [a, b] = ART.config.tiles[color];
    const id = `t${uid++}`;
    return `<svg class="tile" width="${size}" height="${size}" viewBox="0 0 34 34" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><linearGradient id="${id}r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".65"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient></defs><path d="${squircle(0.5, 0.5, 33, 7.6)}" fill="url(#${id})"/><path d="${squircle(1, 1, 32, 7.3)}" fill="none" stroke="url(#${id}r)"/><g transform="translate(6.2 6.2) scale(.9)" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.1"><path d="${ART.glyphs[n]}" stroke="#000" stroke-opacity=".22" transform="translate(0 1)"/><path d="${ART.glyphs[n]}" stroke="#fff"/></g></svg>`;
  }
  // Avatars and empty states reuse the icon objects, without the background.
  function art(n) {
    if (ART.app[n]) return icon(n, { shape: "object" });
    return uri(objectArt(ART.objects[n]));
  }
  const avatar = (n, color) => { const [a, b] = ART.config.tiles[color]; return `<svg class="tile" width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><defs><linearGradient id="v${++uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><circle cx="22" cy="22" r="22" fill="url(#v${uid})"/><image href="${art(n)}" x="2" y="2" width="40" height="40"/></svg>`; };

  const SETTINGS = [["general", "General", "gear", "Appearance, app icon, terminal"], ["alerts", "Notifications and background", "pulse", "Alerts, battery and data"], ["agent", "Agent and sync", "cloud", "Your Agent, linked devices"], ["backups", "Backups", "save", "Where and when, restore"], ["security", "Security and privacy", "lock", "App lock, encryption"], ["integrations", "Integrations", "plug", "Cloudflare, Proxmox, UniFi"], ["about", "About and updates", "info", "Version, licenses"]];
  const TOOLS = [["Wireless", ["Wi‑Fi survey", "wifi"], ["Channel advisor", "chart"], ["Bluetooth scanner", "bluetooth"]], ["Traffic", ["Packet capture", "packet"], ["Speed test", "speed"], ["VPN and DNS leak test", "shield"]], ["Reachability", ["Ping", "bolt"], ["Traceroute / MTR", "route"], ["Wake-on-LAN", "power"]], ["Web and TLS", ["TLS and certificate", "lock"], ["Website security", "globe"], ["HTTP request", "upload"]], ["DNS and domains", ["DNS lookup", "search"], ["Domain and email", "envelope"], ["Whois / RDAP", "info"]], ["Passwords and vulnerabilities", ["Password breach check", "key"], ["Default credentials", "user"], ["Vulnerability check", "bug"]], ["Measure and calculate", ["Subnet calculator", "list"], ["Ruler", "ruler"]]];
  const DEVICES = [["Front desk router", "10.20.0.1", "router", "orange"], ["Reception laptop", "10.20.0.24", "laptop", "gray"], ["Mara's phone", "10.20.0.31", "phone", "purple"], ["Office printer", "10.20.0.40", "printer", "teal"], ["Backup server", "10.20.0.10", "server", "blue"], ["Door camera", "10.20.0.52", "camera", "red"]];
  const NAV = [["devices", "Devices", "layers"], ["tools", "Tools", "grid"], ["empty", "Empty states", "archive"], ["settings", "Settings", "gear"]];

  function pane(cat) {
    const head = s.size === "wide" ? "" : `<button class="back" data-cat="">${glyph("chevronLeft", 18)}Settings</button>`;
    if (cat !== "general") return `${head}<div class="cardx"><p class="note" style="border:0">This page doesn't change. Open General to try the icon picker.</p></div>`;
    const p = PLATFORMS[s.platform];
    return `${head}<h5 style="margin-top:0">Appearance</h5><div class="cardx"><div class="r"><span><strong>Theme</strong></span><div class="seg" style="background:var(--fill)"><button data-theme="light" aria-pressed="${s.theme === "light"}" style="${s.theme === "light" ? "background:var(--el)" : ""}">Light</button><button data-theme="dark" aria-pressed="${s.theme === "dark"}" style="${s.theme === "dark" ? "background:var(--fill)" : ""}">Dark</button></div></div></div>
      <h5>App icon</h5><div class="cardx">
      <div class="iconset" role="radiogroup" aria-label="App icon">${VARIANTS.map((v) => `<button role="radio" aria-checked="${v.id === s.chosen}" data-choose="${v.id}"><img src="${icon(s.sel, { variant: v.id })}" alt="">${v.name}</button>`).join("")}</div>
      <p class="note">${p[1]}</p></div>`;
  }
  function screen() {
    if (s.screen === "tools") return `<h4>Tools</h4>${TOOLS.map(([g, ...list]) => `<h5>${g}</h5><div class="cardx cols">${list.map(([t, i]) => `<button class="r" data-flat>${tile(i, ART.config.sections.tools[g])}<span><strong>${t}</strong></span>${glyph("chevronRight", 16)}</button>`).join("")}</div>`).join("")}`;
    if (s.screen === "devices") return `<h4>Devices</h4><div class="cardx cols">${DEVICES.map(([n, ip, a, c]) => `<div class="r">${avatar(a, c)}<span><strong>${n}</strong><small>${ip}</small></span>${glyph("more", 18)}</div>`).join("")}</div>`;
    if (s.screen === "empty") return `<h4>Empty states</h4><div class="cols" style="gap:12px">${[["folder", "No projects yet", "Start one for each client, site or homelab.", "New project"], ["sonar", "Nothing scanned yet", "Scan your network to see what's on it.", "Find devices"], ["shield", "No findings", "Problems you find or import show up here.", "Run a check"], ["loupe", "No results", "No device matches “prnter”.", "Clear search"]].map(([a, t, d, b]) => `<div class="cardx empty"><img src="${art(a)}" alt=""><strong>${t}</strong><p>${d}</p><button class="go" data-flat>${b}</button></div>`).join("")}</div>`;
    const list = `<div class="cardx">${SETTINGS.map(([id, t, i, d]) => `<button class="r ${s.size === "wide" && (s.cat ?? "general") === id ? "on" : ""}" data-cat="${id}">${tile(i, ART.config.sections.settings[id])}<span><strong>${t}</strong><small>${d}</small></span>${s.size === "wide" ? "" : glyph("chevronRight", 16)}</button>`).join("")}</div>`;
    if (s.size === "wide") return `<h4>Settings</h4><div class="panes set"><div>${list}</div><div>${pane(s.cat ?? "general")}</div></div>`;
    return s.cat ? `<h4>${SETTINGS.find((x) => x[0] === s.cat)[1]}</h4>${pane(s.cat)}` : `<h4>Settings</h4>${list}`;
  }
  function drawApp(keep) {
    const f = $("frame");
    const top = keep ? (f.querySelector(".scr")?.scrollTop ?? 0) : 0;
    uid = 0;
    f.className = `frame ${s.size} ${s.theme}`;
    f.innerHTML = `<nav class="nav" aria-label="App"><div class="brand"><img src="${icon(s.sel, { variant: s.chosen, detail: "small" })}" width="28" height="28" alt=""><span>FluidNettest</span></div>${NAV.map(([id, t, i]) => `<button data-screen="${id}" ${s.screen === id ? 'aria-current="page"' : ""}>${glyph(i, 22)}${t}</button>`).join("")}</nav><div class="scr">${screen()}</div>${s.toast ? `<div class="toast" role="status">${s.toast}</div>` : ""}`;
    f.querySelector(".scr").scrollTop = top;
    const seg = (id, map, cur, key) => ($(id).innerHTML = Object.entries(map).map(([k, v]) => `<button data-${key}="${k}" aria-pressed="${k === cur}">${Array.isArray(v) ? v[0] : v}</button>`).join(""));
    seg("platforms", PLATFORMS, s.platform, "platform");
    seg("sizes", SIZES, s.size, "size");
    seg("themes", { light: "Light", dark: "Dark" }, s.theme, "theme");
  }
  let timer;
  function toast(t) { s.toast = t; clearTimeout(timer); timer = setTimeout(() => { s.toast = ""; document.querySelector(".toast")?.remove(); }, 2600); }

  document.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.sel) { s.sel = d.sel; s.variant = "default"; s.chosen = "default"; drawChoices(); drawDetail(); drawApp(true); }
    else if (d.star) { s.stars = s.stars.includes(d.star) ? s.stars.filter((n) => n !== d.star) : [...s.stars, d.star]; store.set("stars", s.stars); drawChoices(); }
    else if (d.variant) { s.variant = d.variant; drawDetail(); document.querySelector(`[data-variant="${d.variant}"]`).focus(); }
    else if ("copy" in d) {
      const t = `My icon picks: ${s.stars.map(title).join(", ")}`;
      try { await navigator.clipboard.writeText(t); b.textContent = "Copied"; } catch { b.replaceWith(Object.assign(document.createElement("span"), { textContent: t })); }
    }
    else if (d.platform) { s.platform = d.platform; drawApp(true); }
    else if (d.size) { s.size = d.size; drawApp(); }
    else if (d.theme) { s.theme = d.theme; drawApp(true); }
    else if (d.screen) { s.toast = ""; s.screen = d.screen; if (s.size !== "wide") s.cat = null; drawApp(); }
    else if ("cat" in d) { s.cat = d.cat || null; drawApp(); }
    else if (d.choose) {
      s.chosen = d.choose;
      const name = VARIANTS.find((v) => v.id === d.choose).name;
      toast(s.platform === "web" ? `Tab icon changed to ${name}` : `App icon changed to ${name}`);
      drawApp(true);
      document.querySelector(`[data-choose="${d.choose}"]`)?.focus();
    }
  });
  document.addEventListener("keydown", (e) => {
    const b = e.target.closest?.("[data-choose]");
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!b || !step) return;
    e.preventDefault();
    const all = [...document.querySelectorAll("[data-choose]")];
    all[(all.indexOf(b) + step + all.length) % all.length].click();
  });

  drawChoices();
  drawDetail();
  drawApp();
}
