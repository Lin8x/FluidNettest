"use strict";
// Timeline, Analysis and Findings. All three read the same items as Everything and the Map.

/* ------------------------------------------------------------------ Findings: every problem in one place */
/** A problem shares its key with What's leaking where both show it, so fixing it in one place fixes it in both. */
const probKey = (n, i) => (LEAKS.some((l) => l[0] === n.id) ? n.id : `${n.id}:${i}`);
const statusOf = (key) => ((D.fixed || []).includes(key) ? "fixed" : (D.fstat || {})[key] || "open");
const probs = (n) => (n.problems || []).filter((p, i) => statusOf(probKey(n, i)) === "open");
const TELL = {
  "Factory password still works": ["Anyone on the network can sign in to the camera and watch or change it.", "Set a new password on the camera, then run Default credentials again."],
  "Telnet is open": ["Telnet sends passwords without protection, so others on the network can read them.", "Turn Telnet off in the camera's settings."],
  "Docker API open without a password": ["Anyone on the network can take over the backup storage through port 2375.", "Turn off the open Docker port, or require certificates for it."],
  "Remote Desktop is open to the whole network": ["Any device can try to sign in to files-01.", "Allow Remote Desktop only from the computers that need it."],
  "Certificate expires in 23 days": ["After that, visitors to the portal see a security warning.", "Renew the certificate, and turn on automatic renewal."],
};
function findings() {
  const out = [];
  for (const n of D.nodes) (n.problems || []).forEach((p, i) => { const key = probKey(n, i), l = LEAKS.find((x) => x[0] === n.id); out.push({ key, sev: p[0], title: p[1], sel: n.id, src: p[2], what: TELL[p[1]]?.[0] || l?.[3] || "", fix: TELL[p[1]]?.[1] || l?.[4] || "" }); });
  for (const f of D.made || []) out.push(f);
  return out.map((f) => ({ ...f, status: statusOf(f.key) })).sort((a, b) => SEV.indexOf(a.sev) - SEV.indexOf(b.sev));
}
const STATUS = [["open", "Open"], ["fixed", "Fixed"], ["accepted", "Risk accepted"], ["false", "Not a problem"], ["all", "All"]];
function findingHtml(f) {
  const n = node(f.sel), cap = TRAFFIC.concat(LIVE_ONE).find((t) => f.key === "tr:" + t.id), ev = n && !cap ? n.from.filter((x) => x[0] !== "you").slice(0, 3) : [];
  return `<div class="fd" id="fd"><div class="who-h"><span class="badge sev-${f.sev}">${f.sev}</span><span class="grow"></span>${f.own || cap ? `<button class="btn sm danger" data-act="delFinding">${ic("trash")} Delete</button>` : ""}</div>
    ${f.own ? `<label class="lbl" for="f-t">Title</label><input class="field" id="f-t" data-mg="ftitle" value="${esc(f.title)}">` : `<h2>${esc(f.title)}</h2>`}
    ${n ? `<button class="card list-row slim" data-act="peek" data-id="${n.id}">${avatar(n, 32)}<span class="txt"><strong>${esc(title(n))}</strong><span class="sub">${kindName(n)}${n.room ? ` · ${esc(n.room)}` : ""}</span></span>${ic("chevronRight")}</button>` : ""}
    ${f.what ? `<div><h3>What's wrong</h3><p>${esc(f.what)}</p></div>` : ""}${f.fix ? `<div class="fixit"><strong>How to fix it</strong><span>${esc(f.fix)}</span></div>` : ""}
    <div class="fgrid"><label><span class="lbl">Status</span><select class="field" id="f-s" data-mg="fstatus" data-id="${f.key}">${STATUS.slice(0, 4).map(([v, l]) => `<option value="${v}" ${v === f.status ? "selected" : ""}>${l}</option>`).join("")}</select></label><label><span class="lbl">Who fixes it</span><select class="field" id="f-w" data-mg="fixer" data-id="${f.key}">${people((D.fixer || {})[f.key], "Nobody yet")}</select></label></div>
    ${cap ? `<div><h3>Proof</h3><div class="pkl">${cap.pk.map((p) => `<div><span>${p[0]}</span><b>${p[1]}</b><span>${esc(p[2])}</span></div>`).join("")}</div></div>` : ""}${ev.length ? `<div><h3>Proof</h3><div class="card flush">${ev.map((x) => `<button class="list-row slim" data-act="run" data-t="${x[0]}" data-w="${x[1]}"><span class="ticon sm">${ic(TOOLS[x[0]][1])}</span><span class="txt"><strong>${TOOLS[x[0]][0]}</strong><span class="sub">${esc(x[1])}${x[2][0] ? ` · ${esc(x[2][0].join(": "))}` : ""}</span></span>${ic("chevronRight")}</button>`).join("")}</div></div>` : ""}
    <div class="row-btns">${f.status === "open" ? `<button class="btn primary" data-act="fstat" data-id="${f.key}" data-v="fixed">${ic("check")} Mark as fixed</button>` : `<button class="btn" data-act="fstat" data-id="${f.key}" data-v="open">Reopen</button>`}${n ? `<button class="btn" data-act="onMap" data-id="${n.id}">${ic("network")} Show on map</button>` : ""}</div><span class="muted small">From ${esc(f.src)}</span></div>`;
}
function scrFindings() {
  const all = findings(), st = S.fst || "open", q = (S.fq || "").toLowerCase(), two = sidePane();
  const list = all.filter((f) => (st === "all" || f.status === st) && (!q || (f.title + title(node(f.sel) || { name: "", kind: "note" })).toLowerCase().includes(q)));
  const cur = all.find((f) => f.key === S.fsel) || (two ? list[0] : null);
  if (cur && !two) return `<button class="btn plain backbtn" data-act="finding" data-id="">${ic("chevronLeft")} Findings</button>${findingHtml(cur)}`;
  const sum = SEV.map((s) => [s, all.filter((f) => f.status === "open" && f.sev === s).length]).filter((x) => x[1]);
  return `<div class="head"><div class="titles"><h1>Findings</h1><span class="muted">${sum.length ? `Open: ${sum.map(([s, c]) => `${c} ${s}`).join(", ")}` : "Nothing open"}</span>${useOf("recheck") === "off" ? "" : `<span class="sline">${ic("clock")}Checked again: ${schedText(rule("recheck"), "recheck").toLowerCase()}</span>`}</div><button class="btn" data-act="schedules" data-id="recheck" aria-label="Check findings again on a schedule">${ic("clock")}${phone() ? "" : " Schedule"}</button><button class="btn primary" data-act="newFinding">${ic("plus")} New finding</button></div>
    <div class="chips scroll-x">${STATUS.map(([v, l]) => `<button class="chip ${v === st ? "on" : ""}" data-act="set" data-k="fst" data-v="${v}">${l} <span class="muted">${v === "all" ? all.length : all.filter((f) => f.status === v).length}</span></button>`).join("")}</div>
    <label class="searchbox">${ic("search")}<input id="fq" data-bind="fq" value="${esc(S.fq || "")}" placeholder="Search findings" aria-label="Search findings"></label>
    ${list.length ? `<div class="${two ? "fsplit" : ""}"><div class="card flush">${list.map((f) => { const w = node((D.fixer || {})[f.key]); return `<button class="list-row ${two && cur === f ? "sel" : ""}" data-act="finding" data-id="${f.key}"><span class="sevbar ${f.sev}"></span><span class="txt"><strong>${esc(f.title)}</strong><span class="sub">${esc(node(f.sel) ? title(node(f.sel)) : "No item")}${w ? ` · ${esc(w.name)} fixes it` : ""}</span></span><span class="badge sev-${f.sev}">${f.sev}</span>${two ? "" : ic("chevronRight")}</button>`; }).join("")}</div>${two && cur ? `<div class="card">${findingHtml(cur)}</div>` : ""}</div>` : `<div class="empty"><strong>${q ? "Nothing matches" : `Nothing ${st === "open" ? "open" : "here"}`}</strong><span>${st === "open" && !q ? "Problems from any tool show up here." : "Try another status or fewer words."}</span></div>`}`;
}

/* ------------------------------------------------------------------ Timeline: what happened, newest first */
/** Older dates that were written inside what the tools found. */
const DATED = [["3 Dec 2026", "doc", "price-list.docx was changed", "doc2", "docs"], ["18 Nov 2026", "doc", "price-list.docx was made", "doc2", "docs"], ["12 Sep 2026", "image", "open-day.jpg was taken at the main office", "photo1", "docs"], ["2025", "interest", "Dr. Ines Falk was named director of Falk Properties", "prop", "you"], ["2024", "shield", "m.ellison@ was in the newest of 2 breaches", "em2", "breach"]];
const TKINDS = [["all", "All"], ["found", "Found"], ["changed", "Changed"], ["bad", "Problems"], ["traffic", "Traffic"], ["you", "By you"]];
function events() {
  const runs = new Map(), out = [];
  for (const n of D.nodes) for (const [t, when] of n.from) { const k = t + "|" + when; runs.set(k, [...(runs.get(k) || []), n]); }
  for (const [k, ns] of runs) { const [t, when] = k.split("|"); out.push({ kind: t === "you" ? "you" : "found", when, icon: TOOLS[t][1], title: t === "you" ? `You added ${ns.length} item${ns.length > 1 ? "s" : ""}` : `${TOOLS[t][0]}: ${ns.length} item${ns.length > 1 ? "s" : ""}`, ns, run: t === "you" ? "" : t }); }
  for (const n of D.nodes) {
    for (const [k, v] of factsOf(n)) { const o = v.find((x) => x.v !== v[0].v); if (o && k !== "Seen on") out.push({ kind: "changed", when: v[0].when, icon: "compare", title: `${title(n)}: ${k.toLowerCase()} is now ${v[0].v}`, sub: `It was ${o.v}, from ${TOOLS[o.t][0]}`, ns: [n] }); }
    (n.problems || []).forEach((p, i) => { const run = n.from.find((f) => TOOLS[f[0]][0] === p[2]) || n.from[0]; out.push({ kind: "bad", when: run[1], icon: "warning", sev: p[0], title: p[1], sub: statusOf(probKey(n, i)) === "fixed" ? "Fixed now" : "", ns: [n], find: probKey(n, i) }); });
  }
  for (const t of caught()) out.push({ kind: "traffic", when: t.when, icon: t.icon, sev: t.sev, title: t.title, sub: { normal: "Marked as normal", finding: "In Findings", open: "" }[trState(t.id)], ns: [node(t.sel)], tr: t.id });
  for (const [when, icon, t, id] of DATED) if (node(id)) out.push({ kind: "found", when, icon, title: t, ns: [node(id)], old: true });
  const rank = (w) => (w === "Just now" ? 1e6 : w.startsWith("Today") ? 5e5 + +w.slice(7).replace(":", "") : w.startsWith("Yesterday") ? 1e5 + +w.slice(11).replace(":", "") : (Date.parse(w) || 0) / 1e9);
  return out.sort((a, b) => rank(b.when) - rank(a.when));
}
function scrTimeline() {
  const all = events(), f = S.tkind || "all", ev = all.filter((e) => f === "all" || e.kind === f), days = new Map();
  for (const e of ev) { const d = e.old ? "Earlier, from dates inside what was found" : /^(Just|Today)/.test(e.when) ? "Today" : "Yesterday"; days.set(d, [...(days.get(d) || []), e]); }
  return `<div class="page"><div class="titles"><h1>Timeline</h1><span class="muted">What was found, what changed and what went wrong, newest first.</span></div>
    <div class="chips scroll-x">${TKINDS.map(([v, l]) => `<button class="chip ${v === f ? "on" : ""}" data-act="set" data-k="tkind" data-v="${v}">${l} <span class="muted">${v === "all" ? all.length : all.filter((e) => e.kind === v).length}</span></button>`).join("")}</div>
    ${[...days].map(([d, es]) => `<h2>${d}</h2><ol class="tline">${es.map((e) => `<li class="${e.kind}${e.sev ? ` s-${e.sev}` : ""}"><span class="t-when">${esc(e.when.replace("Today, ", "").replace("Yesterday, ", ""))}</span><span class="t-dot">${ic(e.icon)}</span><div class="card t-card"><div class="t-h"><strong class="grow">${esc(e.title)}</strong>${e.sev ? `<span class="badge sev-${e.sev}">${e.sev}</span>` : e.kind === "changed" ? `<span class="tocheck">Changed</span>` : ""}</div>${e.sub ? `<span class="muted small">${esc(e.sub)}</span>` : ""}
      <div class="chips">${e.ns.slice(0, 4).map((n) => `<button class="chip" data-act="sel" data-id="${n.id}">${avatar(n, 20)} ${esc(title(n))}</button>`).join("")}${e.ns.length > 4 ? `<span class="muted small t-more">and ${e.ns.length - 4} more</span>` : ""}${e.run ? `<button class="btn sm plain" data-act="run" data-t="${e.run}" data-w="${esc(e.when)}">Open the results</button>` : e.find ? `<button class="btn sm plain" data-act="toFinding" data-id="${e.find}">Open the finding</button>` : e.tr ? `<button class="btn sm plain" data-act="traffic" data-id="${e.tr}">Look at it</button>` : ""}</div></div></li>`).join("")}</ol>`).join("") || `<div class="empty"><strong>Nothing here yet</strong><button class="btn" data-act="set" data-k="tkind" data-v="all">Show all</button></div>`}</div>`;
}

/* ------------------------------------------------------------------ Analysis: what it all adds up to */
const SUGGEST = ["pdf", "cms", "doc2", "photo1"];
/** What hasn't been looked at: [done?, name, what it tells you, button, action]. */
const COVER = () => { const k = (x) => D.nodes.some((n) => n.kind === x), t = (x) => D.nodes.some((n) => n.from.some((f) => f[0] === x)); return [[k("person"), "Names, roles and work email", "Collect: staff and roles"], [t("dns") && t("rdap"), "Domains and who runs them", "DNS and Whois"], [t("scan"), "Devices and open ports", "Port scan"], [k("tech"), "Website software", "Website pages"], [k("account"), "Company pages online", "Collect: online accounts"], [t("breach"), "Known breaches", "Collect: known breaches"], [node("photo1"), "Photos the company shares", "Not looked at yet", "Read a file", "goRead"], [true, "Traffic that reaches this device", "Packet capture"]]; };
const ANSWERS = [
  ["Sum it up", [["The camera ", "cam", " is the weakest spot: its factory password still works. "], ["The backup storage ", "nas", " can be taken over by anyone on the network. "], ["From outside, ", "portal", " leads straight to "], ["", "srv", ", so keep both up to date."]]],
  ["What should I do first?", [["1. Change the password of ", "cam", " and turn off Telnet. "], ["2. Close the Docker port on ", "nas", ". "], ["3. Change the password behind ", "em2", ", which was in 2 breaches."]]],
  ["What's still unknown?", [["Nobody has confirmed who made ", "pdf", ". "], ["It's also not clear whether ", "ortho", " belongs to the client. "], ["And ", "tab", " has no name for who uses it."]]],
];
function scrAnalysis() {
  const ins = INSIGHTS.filter((i) => !D.dismissed.includes(i.id) && i.id !== "i3"), made = (D.made || []).map((f) => f.key);
  const sug = LEAKS.filter((l) => SUGGEST.includes(l[0]) && node(l[0]) && !made.includes(l[0]) && !D.dismissed.includes("f:" + l[0]) && statusOf(l[0]) === "open");
  const clash = D.nodes.flatMap((n) => factsOf(n).filter(([k, v]) => k === "System" && v.some((x) => x.v !== v[0].v)).map(([k, v]) => [n, k, v])).filter(([n, k]) => !D.dismissed.includes(`c:${n.id}${k}`));
  const cov = COVER(), done = cov.filter((c) => c[0]).length, a = ANSWERS[S.ans];
  return `<div class="page"><div class="titles"><h1>Analysis</h1><span class="muted">What all the results add up to, and what's still missing.</span></div>
    ${ins.length ? `<h2>Worth knowing</h2><div class="insights">${ins.map((i) => `<div class="card ins ${i.tone}"><div class="ins-t">${ic(i.icon)}<strong>${i.title}</strong></div><p>${i.text}</p><span class="who">From ${i.from}</span><div class="row-btns"><button class="btn sm" data-act="onMap" data-id="${i.sel}">Show on map</button><button class="btn sm plain" data-act="dismiss" data-id="${i.id}">Dismiss</button></div></div>`).join("")}</div>` : ""}
    <h2>Could be a finding (${sug.length})</h2>${sug.length ? `<div class="claims">${sug.map(([id, sev, t, why]) => `<div class="card claim"><div class="claim-h">${avatar(node(id), 36)}<div class="grow"><strong>${t}</strong><span class="muted small">${why}</span></div><span class="badge sev-${sev}">${sev}</span></div><div class="row-btns"><button class="btn sm primary" data-act="makeFinding" data-id="${id}">${ic("plus")} Add to Findings</button><button class="btn sm" data-act="sel" data-id="${id}">See details</button><button class="btn sm plain" data-act="dismiss" data-id="f:${id}">Not an issue</button></div></div>`).join("")}</div>` : `<div class="card muted">Nothing new to suggest.</div>`}
    <h2>Doesn't match (${clash.length})</h2>${clash.map(([n, k, v]) => { const o = v.find((x) => x.v !== v[0].v); return `<div class="card claim"><div class="claim-h">${avatar(n, 36)}<div class="grow"><strong>Two tools disagree about ${esc(title(n))}</strong><span class="muted small">The newer answer is used until you choose.</span></div></div><div class="versus">${[v[0], o].map((x, i) => `<div><strong>${esc(x.v)}</strong><span class="muted small">${TOOLS[x.t][0]}, ${esc(x.when)}${i ? "" : " · newer"}</span><button class="btn sm" data-act="settle" data-id="${n.id}" data-k="${k}" data-v="${esc(x.v)}">Use this</button></div>`).join("")}</div></div>`; }).join("") || `<div class="card muted">Everything agrees.</div>`}
    <h2>What's been looked at (${done} of ${cov.length})</h2><div class="card flush">${cov.map(([ok, t, by, b, act]) => `<div class="list-row cov ${ok ? "seen" : ""}"><span class="c-dot">${ok ? ic("check") : ""}</span><span class="txt"><strong>${t}</strong><span class="sub">${ok && b ? "Read a file" : by}</span></span>${!ok && b ? `<button class="btn sm" data-act="${act}" data-t="Opens Packet capture in Tools">${b}</button>` : ""}</div>`).join("")}</div>
    <h2>Ask about it</h2><div class="card askbox"><div class="chips">${ANSWERS.map((x, i) => `<button class="chip ${S.ans === i ? "on" : ""}" data-act="ask" data-v="${i}">${x[0]}</button>`).join("")}</div>${a ? `<p class="answer">${a[1].map(([x, id, y]) => `${x}<button class="link" data-act="sel" data-id="${id}">${esc(node(id) ? title(node(id)) : "a removed item")}</button>${y || ""}`).join("")}</p>` : ""}<span class="muted small">Optional. Uses an AI model you run yourself, and only the facts in this project. Names link to where each answer came from.</span></div></div>`;
}

const INSIGHT_ACT = {
  finding(d) { S.fsel = d.id || null; render(); const c = document.getElementById("content"); if (c && !sidePane()) c.scrollTop = 0; },
  toFinding(d) { Object.assign(S, { tab: "findings", sheet: null, sel: null, fst: statusOf(d.id), fq: "", fsel: d.id }); render(); },
  fstat(d) { change(() => { D.fixed = (D.fixed || []).filter((x) => x !== d.id); (D.fstat ||= {})[d.id] = d.v; if (d.v === "fixed") D.fixed.push(d.id); if (sidePane()) S.fsel = null; }, d.v === "open" ? "Open again" : `Marked as ${STATUS.find((s) => s[0] === d.v)[1].toLowerCase()}`); },
  newFinding() { const key = "own" + Date.now(); S.fsel = key; S.fst = "open"; S.fq = ""; change(() => (D.made = [...(D.made || []), { key, own: true, sev: "low", title: "New finding", sel: "", src: "you", what: "", fix: "" }]), "Finding added"); document.getElementById("f-t")?.select(); },
  delFinding() { const k = S.fsel || findings().filter((f) => (S.fst || "open") === "all" || f.status === (S.fst || "open"))[0]?.key; S.fsel = null; change(() => (D.made = D.made.filter((f) => f.key !== k)), "Finding deleted"); },
  makeFinding(d) { const l = LEAKS.find((x) => x[0] === d.id); change(() => (D.made = [...(D.made || []), { key: l[0], sev: l[1], title: l[2], sel: l[0], src: "Analysis", what: l[3], fix: l[4] }]), "Added to Findings"); },
  settle(d) { change(() => { node(d.id).from.forEach((f) => { f[2] = f[2].map(([k, v]) => [k, k === d.k ? d.v : v]); }); }, `Using ${d.v}`); },
  ask(d) { S.ans = S.ans === +d.v ? null : +d.v; render(); },
  goRead() { S.sub = "collect"; COLLECT_ACT.readDoc(); },
};
