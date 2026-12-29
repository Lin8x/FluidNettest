"use strict";
// Schedules: one rule keeps everything up to date, and any tool can have its own times or be left out.

/** id, name, icon, what it does, which tools' results it renews. */
const JOBS = [
  ["Network", [["devices", "Find devices", "network", "New, changed and missing devices", ["devices"]], ["scan", "Port scan", "radar", "What each device leaves open", ["scan"]], ["wifi", "Wi‑Fi survey", "wifi", "Networks, access points and channels", ["wifi"]], ["trace", "Traceroute", "route", "The path out to the internet", ["trace"]], ["ping", "Ping", "bolt", "Which devices and sites are up, and how fast", []], ["chan", "Channel advisor", "wifi", "Crowded Wi‑Fi channels and what to change", []], ["bt", "Bluetooth scanner", "bluetooth", "Nearby devices and unknown trackers", []], ["speed", "Speed test", "speed", "Speed between this device and your Agent", []], ["traffic", "Unusual traffic", "packet", "Captures and checks traffic", ["capture"]]]],
  ["Problems", [["recheck", "Check findings again", "warning", "Tests open findings, and asks you to confirm the ones that look fixed", []], ["cve", "Vulnerability check", "bug", "Compares versions with newly known weaknesses", ["cve"]], ["web", "Websites and certificates", "lock", "Security settings and expiry dates", ["web", "tls"]], ["domain", "Domain and email", "envelope", "DNS records and email protection", ["domain", "dns"]], ["leak", "VPN and DNS leak test", "shield", "Whether traffic gets around the VPN", []], ["signin", "Default passwords and server audit", "terminal", "Signs in to devices", ["defcreds", "audit"]]]],
  ["Public information", [["social", "Social and online accounts", "account", "New pages, profiles and look-alikes", ["social"]], ["people", "Staff and roles", "person", "Team pages, work email and documents", ["collect", "docs"]], ["footprint", "Domain footprint", "globe", "New names, certificates and registrations", ["recon", "rdap"]], ["exposure", "Known breaches", "shield", "Work addresses in new breaches", ["breach"]]]],
  ["Report", [["report", "Make a new report", "doc", "Saves a fresh PDF in this project", []]]],
];
const ALLJOBS = JOBS.flatMap(([, js]) => js);
/** These never start just because everything else does. */
const SOLO = { signin: "Not included in Everything, because it signs in to devices", report: "Not included in Everything" };
const BASE = { mode: "daily", at: "02:00", days: [1, 2, 3, 4, 5], mins: 10, where: "agent", tell: "all" };
/** These look at what is around a device or between it and the Agent, so they always run on the device itself. */
const NEAR = ["wifi", "chan", "bt", "speed", "leak"];
const DAYN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const sch = (id) => D.sch?.[id] || (id === "traffic" && D.sched ? { ...D.sched, use: D.sched.on ? "own" : "" } : {});
const allOn = () => !!sch("*").on;
/** How a job runs: off, all (the same rule as everything) or own. */
function useOf(id) {
  if (id === "*") return allOn() ? "own" : "off";
  const u = sch(id).use;
  if (u === "own" || u === "off") return u;
  return allOn() && (u === "all" || !SOLO[id]) ? "all" : "off";
}
function rule(id) {
  const c = useOf(id) === "all" ? { ...BASE, ...sch("*") } : { ...BASE, ...(id === "traffic" ? { mode: "hourly", at: "09:00" } : {}), ...(id === "report" ? { mode: "monthly", at: "08:00" } : {}), ...sch(id) };
  if (NEAR.includes(id)) c.where = "here";
  return c;
}
function schedText(c, id) {
  const f = id === "traffic" ? `, for ${c.mins === 60 ? "1 hour" : c.mins + " minutes"}` : "";
  if (c.mode === "always") return "All the time";
  if (c.mode === "hourly") return "Every hour" + f;
  if (c.mode === "monthly") return `On the 1st of every month at ${c.at}${f}`;
  return `${c.mode === "daily" ? "Every day" : c.days.join() === "1,2,3,4,5" ? "Monday to Friday" : c.days.map((d) => DAYN[d].slice(0, 3)).join(", ")} at ${c.at}${f}`;
}
/** The next run as [order, text], counted from the mockup's own time: Tuesday 29 December, 21:30. */
function nextRun(c) {
  if (c.mode === "always") return [0, "Running now"];
  if (c.mode === "hourly") return [1320, "Next: today, 22:00"];
  const m = +c.at.slice(0, 2) * 60 + +c.at.slice(3);
  if (c.mode === "monthly") return [3 * 1440 + m, `Next: 1 January, ${c.at}`];
  for (let i = c.at > "21:30" ? 0 : 1; ; i++) { const d = (2 + i) % 7; if (c.mode === "daily" || c.days.includes(d)) return [i * 1440 + m, `Next: ${i === 0 ? "today" : i === 1 ? "tomorrow" : DAYN[d]}, ${c.at}`]; }
}
const running = () => ALLJOBS.filter(([id]) => useOf(id) !== "off");
const schedSum = () => { const n = running().length; return n ? `${n} of ${ALLJOBS.length} scheduled` : "Keep everything up to date by itself"; };

/** The fields of one rule. */
function schedFields(id) {
  const c = rule(id), tr = id === "traffic", sel = (k, l, o) => `<label><span class="lbl">${l}</span><select class="field" data-ts="${k}" data-job="${id}" id="ts-${id}-${k}">${o.map(([v, x]) => `<option value="${v}" ${String(c[k]) === String(v) ? "selected" : ""}>${x}</option>`).join("")}</select></label>`;
  return `<div class="sgrid">${sel("mode", "How often", [...(tr ? [["always", "All the time"]] : []), ["hourly", "Every hour"], ["daily", "Every day"], ["weekly", "On chosen days"], ["monthly", "Every month"]])}
      ${["daily", "weekly", "monthly"].includes(c.mode) ? `<label><span class="lbl">Start at</span><input class="field" type="time" data-ts="at" data-job="${id}" id="ts-${id}-at" value="${c.at}"></label>` : ""}
      ${tr && c.mode !== "always" ? sel("mins", "Capture for", [[5, "5 minutes"], [10, "10 minutes"], [30, "30 minutes"], [60, "1 hour"]].filter(([v]) => c.mode !== "hourly" || v < 60)) : ""}
      ${NEAR.includes(id) ? "" : sel("where", "Run on", [["agent", "Your Agent"], ["here", "This device"]])}
      ${sel("tell", "Tell me about", id === "report" ? [["all", "Every new report"], ["none", "Nothing"]] : [["all", tr ? "Every new sign" : "All changes"], ["high", tr ? "Serious ones only" : "New problems only"], ["none", "Nothing"]])}</div>
    ${c.mode === "weekly" ? `<div class="chips" role="group" aria-label="Days">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<button class="chip ${c.days.includes(d) ? "on" : ""}" aria-pressed="${c.days.includes(d)}" data-act="schDay" data-id="${id}" data-v="${d}">${DAYN[d].slice(0, 3)}</button>`).join("")}</div>` : ""}
    <p class="muted small">${c.where === "agent" ? "Your Agent keeps going while this device is off." : "Runs while FluidNettest is open. A run missed while it was closed starts when you open it again."}${tr ? " It keeps only the packets behind a sign." : ""}</p>`;
}
const schedSwitch = (id, t, sub) => `<label class="opt"><span class="txt"><strong>${t}</strong><span class="sub">${sub}</span></span><input class="switch" type="checkbox" data-ts="on" data-job="${id}" id="ts-${id}-on" ${useOf(id) !== "off" ? "checked" : ""}></label>`;
/** Switch and settings of one job, on its own page or opened in the list. */
function jobBody(id) {
  const u = useOf(id);
  if (u === "off") return "";
  return `${allOn() ? `<div class="seg" role="group" aria-label="When it runs">${[["all", "Same as everything"], ["own", "Its own times"]].map(([v, l]) => `<button class="${u === v ? "on" : ""}" aria-pressed="${u === v}" data-act="schUse" data-id="${id}" data-v="${v}">${l}</button>`).join("")}</div>` : ""}${u === "own" ? schedFields(id) : ""}`;
}
const jobSub = (id) => { const u = useOf(id), c = rule(id); return u === "off" ? "" : `${schedText(c, id)}. ${nextRun(c)[1]}.`; };
const SCHED_SUB = { traffic: "Capture and check by itself, and tell you when it finds something", recheck: "Test open findings again by itself" };
const schedCard = (id = "traffic") => `<div class="card sched">${schedSwitch(id, id === "traffic" ? "Check on a schedule" : "Run on a schedule", jobSub(id) || SCHED_SUB[id] || "Run by itself, and tell you what changed")}${jobBody(id)}<button class="link small" data-act="schedules" data-id="${id}">All schedules</button></div>`;
/** One line saying when a tool runs next, or nothing when it isn't scheduled. */
const schedLine = (id) => (useOf(id) === "off" ? "" : `<span class="sline">${ic("clock")}${schedText(rule(id), id)}</span>`);

/** The Tools tab: every tool with its schedule. */
function scrTools() {
  return `<div class="page"><div class="head"><div class="titles"><h1>Tools</h1><span class="muted">A clock shows the tools that run by themselves.</span></div></div>
    <button class="card pb" data-act="schedules"><span class="ticon">${ic("clock")}</span><span class="txt"><strong>Schedules</strong><span class="muted small">${schedSum()}</span></span>${ic("chevronRight")}</button>
    ${JOBS.filter(([g]) => g !== "Report").map(([g, js]) => `<div class="jgrp"><h2>${g}</h2><div class="card flush">${js.filter(([id]) => id !== "recheck").map(([id, l, i, d]) => `<button class="list-row" id="tool-${id}" data-act="${id === "traffic" ? "traffic" : "tool"}" data-id="${id === "traffic" ? "" : id}"><span class="ticon">${ic(i)}</span><span class="txt"><strong>${l}</strong><span class="sub">${d}</span>${schedLine(id)}</span>${ic("chevronRight")}</button>`).join("")}</div></div>`).join("")}
    <div class="card note info">${ic("info")}<div>In the app, tools keep the layout they have now. This only shows where their schedule goes. Tools used by hand aren't listed.</div></div></div>`;
}
/** One tool's page: its schedule, and what it found last. */
function toolPage(s) {
  const [id, l, , d, ts] = ALLJOBS.find((x) => x[0] === s.id);
  const got = isEmpty() ? [] : D.nodes.filter((n) => n.from.some((f) => ts.includes(f[0])));
  return fullPage(l, `<div class="head"><div class="titles"><h1>${l}</h1><span class="muted">${d}</span></div><button class="btn primary" data-act="schNow" data-id="${id}">${ic("play")} Run now</button></div>
    ${schedCard(id)}
    <div class="jgrp"><h2>Last results</h2><div class="card flush">${got.map((n) => { const f = n.from.find((x) => ts.includes(x[0])); return `<button class="list-row" data-act="peek" data-id="${n.id}">${avatar(n, 32)}<span class="txt"><strong>${esc(title(n))}</strong><span class="sub">${esc(f[1])}${f[2][0] ? ` · ${esc(f[2][0].join(": "))}` : ""}</span></span>${ic("chevronRight")}</button>`; }).join("") || `<div class="fact">Not run in this project yet</div>`}</div></div>`);
}

function schedPage() {
  const on = running(), next = on.map(([id, l]) => [nextRun(rule(id)), l]).sort((a, b) => a[0][0] - b[0][0])[0];
  const row = ([id, l, i, d]) => { const u = useOf(id), open = S.schOpen === id;
    return `<div class="jrow" id="job-${id}"><div class="jhead"><button class="jmain" aria-expanded="${open}" data-act="schOpen" data-id="${id}"><span class="ticon">${ic(i)}</span><span class="txt"><strong>${l}</strong><span class="sub">${jobSub(id) || d}</span></span>${ic(open ? "chevronDown" : "chevronRight")}</button><input class="switch" type="checkbox" aria-label="${l} on a schedule" data-ts="on" data-job="${id}" id="ts-${id}-on" ${u !== "off" ? "checked" : ""}></div>
      ${open ? `<div class="jbody"><p class="muted small">${d}.${SOLO[id] ? ` ${SOLO[id]}.` : ""}</p>${useOf(id) === "all" && NEAR.includes(id) ? `<p class="muted small">Runs on this device, while FluidNettest is open.</p>` : ""}${jobBody(id)}<div class="row-btns"><button class="btn sm" data-act="schNow" data-id="${id}">${ic("play")} Run now</button></div></div>` : ""}</div>`; };
  return fullPage("Schedules", `<div class="titles"><h1>${on.length ? `${on.length} running by ${on.length > 1 ? "themselves" : "itself"}` : "Nothing is scheduled"}</h1><span class="muted">${next ? `${next[0][1] === "Running now" ? "Running now" : next[0][1]}: ${next[1]}` : "Turn on everything at once, or only what you want."}</span></div>
    <div class="card sched">${schedSwitch("*", "Keep everything up to date", allOn() ? jobSub("*") : "One schedule for every tool below")}${allOn() ? schedFields("*") : ""}</div>
    ${JOBS.map(([g, js]) => `<div class="jgrp"><h2>${g}</h2><div class="card flush">${js.map(row).join("")}</div></div>`).join("")}
    <p class="muted small">Not here: tools you use by hand, such as the ruler, NFC reader, calculator, HTTP request and Wake-on-LAN.</p>
    <div class="card note info">${ic("info")}<div><strong>What happens after each run</strong><div class="muted small">New results go to Everything, the Map, the Timeline and Findings. What you changed or placed yourself stays. Runs only happen on this client's network, follow your Collect rules, and stop on 31 Jan 2027, when the client's permission ends.</div></div></div>`);
}
/** Saves part of a job's rule as one undo step. */
function setSch(id, c, text) { change(() => (D.sch = { ...D.sch, [id]: { ...sch(id), ...c } }), text); render(); }
function schedBind(e) {
  const { ts: k, job: id } = e.target.dataset, v = k === "on" ? e.target.checked : k === "mins" ? +e.target.value : e.target.value;
  if (e.type !== "change" || !v && k !== "on") return;
  const name = id === "*" ? "Everything" : ALLJOBS.find((j) => j[0] === id)[1];
  if (k === "on" && id === "*") return setSch("*", { on: v }, v ? "Everything now keeps itself up to date" : "Everything is off, except what has its own times");
  if (k === "on") { S.schOpen = v ? id : ""; return setSch(id, { use: v ? (allOn() ? "all" : "own") : allOn() ? "off" : "" }, `${name}: ${v ? "on a schedule" : "schedule off"}`); }
  const c = { [k]: v };
  if (id === "traffic" && (k === "mode" ? v : rule(id).mode) === "hourly" && (k === "mins" ? v : rule(id).mins) > 30) c.mins = 30;
  setSch(id, c);
}
const SCHED_ACT = {
  tool(d) { S.sheet = { k: "tool", id: d.id, back: null }; render(); },
  schedules(d) {
    const back = ["traffic", "tool"].includes(S.sheet?.k) ? { ...S.sheet } : backHere();
    S.schOpen = d.id || (d.t && ALLJOBS.find((j) => j[4].includes(d.t))?.[0]) || ""; S.sheet = { k: "schedules", back }; render();
    if (S.schOpen) document.getElementById("job-" + S.schOpen)?.scrollIntoView({ block: "center" });
  },
  schOpen(d) { S.schOpen = S.schOpen === d.id ? "" : d.id; render(); },
  schUse(d) { if (useOf(d.id) === d.v) return; setSch(d.id, d.v === "own" ? { ...rule(d.id), use: "own" } : { use: "all" }); },
  schDay(d) {
    const c = rule(d.id), v = +d.v, days = c.days.includes(v) ? c.days.filter((x) => x !== v) : [...c.days, v].sort();
    if (!days.length) return toast("Keep at least one day");
    setSch(d.id, { days });
  },
  schNow(d) { const j = ALLJOBS.find((x) => x[0] === d.id); toast(`${j[1]} is running. Results land in ${d.id === "report" ? "Files" : "Everything"}.`); },
};
