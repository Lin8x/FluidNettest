"use strict";
// Unusual traffic: what a packet capture shows that deserves a look, in plain words. Every case is made up.

/** id, item, how serious, what was seen, why it matters, what could be innocent, what to do, sample packets, when. */
const TRAFFIC = [
  { id: "two", sel: "rt", sev: "high", icon: "ap", title: "Two devices say they are the router", why: "Someone could be placing themselves between your devices and the internet to read traffic.", maybe: "A backup router, or a router that was just replaced.", fix: "Find the device with the address ending 5A:07. If nobody knows it, disconnect it.", when: "Today, 21:18", pk: [["21:18:04", "ARP", "10.20.0.1 is at 3C:4A:92:10:7E:01"], ["21:18:05", "ARP", "10.20.0.1 is at 02:9F:C1:44:5A:07"], ["21:18:35", "ARP", "10.20.0.1 is at 02:9F:C1:44:5A:07"]] },
  { id: "beat", sel: "cam", sev: "high", icon: "clock", title: "Contacts the same outside address every 60 seconds", why: "Taken-over devices often check in like this, at a steady pace and with messages of the same size.", maybe: "The maker's own cloud service for watching the camera remotely.", fix: "Look up who runs 198.51.100.77. If it isn't the maker, block it and reset the camera.", when: "Today, 21:09", pk: [["21:07:12", "TLS", "10.20.0.70 → 198.51.100.77, 412 bytes"], ["21:08:12", "TLS", "10.20.0.70 → 198.51.100.77, 412 bytes"], ["21:09:12", "TLS", "10.20.0.70 → 198.51.100.77, 412 bytes"]] },
  { id: "clear", sel: "cam", sev: "high", icon: "key", title: "A password was sent without protection", why: "Anyone on the same network could read it. It went over Telnet.", maybe: "Rarely harmless, even if a colleague did it.", fix: "Turn Telnet off on the camera, and change the password that was sent.", when: "Today, 20:58", pk: [["20:58:41", "Telnet", "10.20.0.51 → 10.20.0.70, login: admin"], ["20:58:43", "Telnet", "10.20.0.51 → 10.20.0.70, password hidden"]] },
  { id: "knock", sel: "tab", sev: "medium", icon: "radar", title: "Tried 214 ports on backup-nas in 2 minutes", why: "That's how someone looks for a way in. A tablet has no reason to do it.", maybe: "A network app that someone installed on the tablet.", fix: "Ask who uses this tablet, and check its apps.", when: "Today, 21:02", pk: [["21:02:10", "TCP", "10.20.0.62 → 10.20.0.11, port 21"], ["21:02:10", "TCP", "10.20.0.62 → 10.20.0.11, port 22"], ["21:02:11", "TCP", "10.20.0.62 → 10.20.0.11, port 23"]] },
  { id: "names", sel: "fd1", sev: "low", icon: "search", title: "Asks a different server for website names", why: "Unwanted software sometimes changes this to send people to fake websites.", maybe: "Someone chose another DNS service on purpose.", fix: "Check the DNS setting on this computer.", when: "Today, 20:57", pk: [["20:57:30", "DNS", "10.20.0.51 → 192.0.2.53, mail.birchwood-dental.example"]] },
];
const LIVE_ONE = { id: "big", sel: "tv", sev: "medium", icon: "upload", title: "Is sending far more than usual", why: "1.8 GB left this TV in 10 minutes. It normally sends almost nothing.", maybe: "A large software report or a shared screen.", fix: "Unplug it from the network, then check what's installed on it.", when: "Just now", pk: [["now", "TLS", "10.20.0.80 → 203.0.113.190, 1.8 GB so far"]] };
const LOOKS_FOR = ["Two devices with one address", "Steady check-ins with an outside address", "Passwords sent without protection", "One device trying many ports", "Unexpected DNS servers", "Unusually large uploads", "Devices never seen before"];

const SCHED = { on: false, mode: "hourly", at: "09:00", days: [1, 2, 3, 4, 5], mins: 10, where: "agent", tell: "all" };
const sched = () => ({ ...SCHED, ...D.sched });
const DAYN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
function schedText(c) {
  if (c.mode === "always") return "All the time";
  if (c.mode === "hourly") return `Every hour, for ${c.mins} minutes`;
  const wd = c.days.join() === "1,2,3,4,5", names = c.days.map((d) => DAYN[d].slice(0, 3)).join(", ");
  return `${c.mode === "daily" ? "Every day" : wd ? "Monday to Friday" : names} at ${c.at}, for ${c.mins} minutes`;
}
/** The next run, counted from the mockup's own time: Tuesday, 21:30. */
function nextRun(c) {
  if (c.mode === "always") return "Running now";
  if (c.mode === "hourly") return "Next: today, 22:00";
  for (let i = c.at > "21:30" ? 0 : 1; i < 9; i++) { const d = (2 + i) % 7; if (c.mode === "daily" || c.days.includes(d)) return `Next: ${i === 0 ? "today" : i === 1 ? "tomorrow" : DAYN[d]}, ${c.at}`; }
}
function schedCard() {
  const c = sched(), sel = (k, l, o) => `<label><span class="lbl">${l}</span><select class="field" data-ts="${k}" id="ts-${k}">${o.map(([v, x]) => `<option value="${v}" ${String(c[k]) === String(v) ? "selected" : ""}>${x}</option>`).join("")}</select></label>`;
  return `<div class="card sched"><label class="opt"><span class="txt"><strong>Check on a schedule</strong><span class="sub">${c.on ? `${schedText(c)}. ${nextRun(c)}.` : "Capture and check by itself, and tell you when it finds something"}</span></span><input class="switch" type="checkbox" data-ts="on" id="ts-on" ${c.on ? "checked" : ""}></label>
    ${c.on ? `<div class="sgrid">${sel("mode", "How often", [["always", "All the time"], ["hourly", "Every hour"], ["daily", "Every day"], ["weekly", "On chosen days"]])}
      ${c.mode === "daily" || c.mode === "weekly" ? `<label><span class="lbl">Start at</span><input class="field" type="time" data-ts="at" id="ts-at" value="${c.at}"></label>` : ""}
      ${c.mode !== "always" ? sel("mins", "Capture for", [[5, "5 minutes"], [10, "10 minutes"], [30, "30 minutes"], [60, "1 hour"]].filter(([v]) => c.mode !== "hourly" || v < 60)) : ""}
      ${sel("where", "Capture on", [["agent", "Your Agent"], ["here", "This device"]])}
      ${sel("tell", "Tell me about", [["all", "Every new sign"], ["high", "Serious ones only"], ["none", "Nothing, just list them"]])}</div>
      ${c.mode === "weekly" ? `<div class="chips" role="group" aria-label="Days">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<button class="chip ${c.days.includes(d) ? "on" : ""}" aria-pressed="${c.days.includes(d)}" data-act="trDay" data-v="${d}">${DAYN[d].slice(0, 3)}</button>`).join("")}</div>` : ""}
      <p class="muted small">${c.where === "agent" ? "Your Agent keeps checking while this device is off." : "Runs while FluidNettest is open. A check missed while it was closed runs when you open it again."} It only checks this client's network, and keeps only the packets behind a sign.</p>` : ""}</div>`;
}
function trafficBind(e) {
  const k = e.target.dataset.ts, v = k === "on" ? e.target.checked : k === "mins" ? +e.target.value : e.target.value;
  if (e.type !== "change" || !v && k !== "on") return;
  const c = { ...sched(), [k]: v };
  if (c.mode === "hourly" && c.mins > 30) c.mins = 30;
  change(() => (D.sched = c), k === "on" ? (v ? "Schedule is on" : "Schedule is off") : undefined); render();
}

const caught = () => [...(D.live ? [LIVE_ONE] : []), ...TRAFFIC].filter((t) => node(t.sel));
const trState = (id) => ((D.made || []).some((f) => f.key === "tr:" + id) ? "finding" : (D.normal || []).includes(id) ? "normal" : "open");
const openTraffic = () => (isEmpty() ? [] : caught().filter((t) => trState(t.id) === "open"));

function trafficCard(t) {
  const n = node(t.sel), show = S.sheet?.pk === t.id;
  return `<div class="card claim" id="tr-${t.id}"><div class="claim-h">${avatar(n, 40)}<div class="grow"><span class="muted small">${esc(title(n))} · ${esc(t.when)}</span><strong>${t.title}</strong><span class="muted small">${t.why}</span></div><span class="badge sev-${t.sev}">${t.sev}</span></div>
    <div class="fixit"><strong>Could be harmless</strong><span>${t.maybe}</span></div><div class="fixit"><strong>What to do</strong><span>${t.fix}</span></div>
    ${show ? `<div class="pkl">${t.pk.map((p) => `<div><span>${p[0]}</span><b>${p[1]}</b><span>${esc(p[2])}</span></div>`).join("")}</div>` : ""}
    <div class="row-btns"><button class="btn sm primary" data-act="trFinding" data-id="${t.id}">${ic("plus")} Add to Findings</button><button class="btn sm" data-act="trNormal" data-id="${t.id}">It's normal</button><button class="btn sm" aria-expanded="${show}" data-act="trPackets" data-id="${t.id}">${show ? "Hide packets" : "See packets"}</button><button class="btn sm plain" data-act="peek" data-id="${n.id}">See device</button></div></div>`;
}
function trafficPage(s) {
  const all = caught(), open = openTraffic(), rest = all.filter((t) => !open.includes(t));
  return fullPage("Unusual traffic", `<div class="titles"><h1>${open.length ? `${open.length} thing${open.length > 1 ? "s" : ""} to look at` : "Nothing unusual"}</h1><span class="muted">From packet capture. These are signs, not proof, so check each one before you act.</span></div>
    <div class="card watch"><span class="c-dot ${S.watching ? "on" : ""}">${ic("packet")}</span><div class="grow"><strong>${S.watching ? "Watching now" : "Not watching"}</strong><span class="muted small">${S.watching ? "New signs appear here as they happen." : "Last capture: today, 20:55 to 21:25, 48,210 packets"}</span></div>${S.watching ? `<button class="btn" data-act="watch">Stop</button>` : `<button class="btn primary" data-act="watch">${ic("play")} Watch</button>`}<button class="btn" data-act="stub" data-t="Opens a .pcap or .pcapng file and checks it the same way">Open a file</button></div>
    ${schedCard()}
    <div class="claims">${open.map(trafficCard).join("")}</div>
    ${rest.length ? `<h2>Dealt with</h2><div class="card flush">${rest.map((t) => `<div class="list-row">${avatar(node(t.sel), 32)}<span class="txt"><strong>${t.title}</strong><span class="sub">${esc(title(node(t.sel)))} · ${trState(t.id) === "normal" ? "Normal for this device, so it won't be reported again" : "In Findings"}</span></span>${trState(t.id) === "normal" ? `<button class="btn sm" data-act="trBack" data-id="${t.id}">Undo</button>` : `<button class="btn sm" data-act="toFinding" data-id="tr:${t.id}">Open</button>`}</div>`).join("")}</div>` : ""}
    <h2>What it looks for</h2><div class="card"><div class="chips">${LOOKS_FOR.map((x) => `<span class="chip still">${x}</span>`).join("")}</div><p class="muted small">Scans you run with this app are left out.</p></div>
    <div class="card note info">${ic("info")}<div><strong>It may not see everything</strong><div class="muted small">It only sees traffic that reaches this device or your Agent. To check the whole network, capture on the router or on a switch port that copies all traffic, or open a file from there.</div></div></div>`);
}
const TRAFFIC_ACT = {
  traffic(d) { S.sheet = { k: "traffic", back: S.sheet?.k === "item" ? backHere() : null }; render(); if (d.id) document.getElementById("tr-" + d.id)?.scrollIntoView({ block: "center" }); },
  watch() {
    S.watching = !S.watching; render();
    if (S.watching && !D.live) setTimeout(() => { if (!S.watching || D.live) return; D.live = true; toast("New: waiting-room-tv is sending far more than usual"); }, 2000);
  },
  trDay(d) {
    const c = sched(), v = +d.v, days = c.days.includes(v) ? c.days.filter((x) => x !== v) : [...c.days, v].sort();
    if (!days.length) return toast("Keep at least one day");
    change(() => (D.sched = { ...c, days })); render();
  },
  trPackets(d) { S.sheet.pk = S.sheet.pk === d.id ? "" : d.id; render(); },
  trNormal(d) { change(() => (D.normal = [...(D.normal || []), d.id]), "Marked as normal for this device"); },
  trBack(d) { change(() => (D.normal = D.normal.filter((x) => x !== d.id)), "Back on the list"); },
  trFinding(d) { const t = caught().find((x) => x.id === d.id); change(() => (D.made = [...(D.made || []), { key: "tr:" + t.id, sev: t.sev, title: `${title(node(t.sel))}: ${t.title[0].toLowerCase()}${t.title.slice(1)}`, sel: t.sel, src: "Packet capture", what: t.why, fix: t.fix }]), "Added to Findings with its packets"); },
};
