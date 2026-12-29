"use strict";
// For whoever runs the place: who has what, what outsiders can learn, and what to take back when someone leaves.

const CARE = "Looks after", GIVES = [CARE, "Uses", "Can sign in to", "Admin of", "Can post on"];
const PARTS = [["Looks after", [CARE]], ["Uses", ["Uses", "Probably uses"]], ["Can get into", ["Can sign in to", "Admin of", "Can post on"]]];
const staff = () => D.nodes.filter((n) => n.kind === "person");
const has = (p, labels) => D.links.filter((l) => l.a === p.id && labels.includes(l.label) && node(l.b));
/** Things that need somebody responsible: devices, websites and accounts of the client. */
const careFor = () => D.nodes.filter((n) => !n.lead && n.id !== "inet" && n.id !== "fake" && n.kind !== "email" && n.id !== "limara" && ["net", "web", "social"].includes(areaOf(n)));
const carer = (id) => D.links.find((l) => l.b === id && l.label === CARE);
const people = (cur, none) => `<option value="">${none}</option>${staff().filter((p) => !p.gone).map((p) => `<option value="${p.id}" ${p.id === cur ? "selected" : ""}>${esc(p.name)}</option>`).join("")}`;
const pill = (n, tail = "") => `<button class="chip" data-act="peek" data-id="${n.id}">${avatar(n, 20)} ${esc(title(n))}${tail}</button>`;

function whoPage(s) {
  const by = s.by || "person", things = careFor(), none = things.filter((n) => !carer(n.id));
  const person = (p) => `<div class="card whoc"><div class="who-h">${avatar(p, 44)}<div class="grow"><strong>${esc(p.name)}</strong><span class="muted small">${esc(p.sub || "No role yet")}${node(p.via) ? ` · reports to ${esc(node(p.via).name)}` : ""}</span></div>${p.gone ? `<span class="tocheck">Left</span>` : `<button class="btn sm" data-act="leave" data-id="${p.id}">If they leave</button>`}</div>
    ${PARTS.map(([t, ls]) => { const x = has(p, ls); return `<div class="who-r"><span class="k">${t}</span><div class="chips">${x.map((l) => pill(node(l.b), l.how === "guess" ? ` <span class="muted">assumed</span>` : "")).join("") || `<span class="muted small">Nothing noted</span>`}</div></div>`; }).join("")}
    ${p.gone ? "" : s.give === p.id ? `<div class="give"><select class="field" id="g-l" data-mg="gl" aria-label="How">${GIVES.map((g) => `<option ${g === s.gl ? "selected" : ""}>${g}</option>`).join("")}</select><select class="field" id="g-b" data-mg="gb" aria-label="What"><option value="">Choose a device, site or account</option>${careFor().map((n) => `<option value="${n.id}">${esc(title(n))}${n.kind === "account" ? `, ${esc(n.sub)}` : ""}</option>`).join("")}</select><button class="btn" data-act="give" data-id="">Cancel</button></div>` : `<button class="btn sm" style="align-self:flex-start" data-act="give" data-id="${p.id}">${ic("plus")} Add</button>`}</div>`;
  const thing = (n) => `<div class="list-row">${avatar(n, 34)}<span class="txt"><strong>${esc(title(n))}</strong><span class="sub">${esc(kindName(n))}${n.sub ? ` · ${esc(n.sub)}` : ""}</span></span><select class="field care ${carer(n.id) ? "" : "none"}" id="c-${n.id}" data-mg="care" data-id="${n.id}" aria-label="Who looks after ${esc(title(n))}">${people(carer(n.id)?.a, "Nobody yet")}</select></div>`;
  return fullPage("Who has what", `<div class="titles"><h1>Who has what</h1><span class="muted">${staff().length} people. ${none.length ? `${none.length} of ${things.length} things have nobody looking after them.` : "Everything has somebody looking after it."}</span></div>
    <div class="seg-tabs" role="group" aria-label="View">${[["person", "By person"], ["thing", "By device, site or account"]].map(([v, l]) => `<button class="${by === v ? "on" : ""}" aria-pressed="${by === v}" data-act="whoBy" data-v="${v}">${l}</button>`).join("")}</div>
    ${by === "person" ? `<div class="claims">${staff().map(person).join("")}</div>` : [["Nobody looks after these", none], ["Looked after", things.filter((n) => carer(n.id))]].map(([t, ns]) => (ns.length ? `<div class="sec-head"><h2>${t} (${ns.length})</h2>${ns === none && ns.length > 1 ? `<select class="sort" id="c-all" data-mg="all" aria-label="Give all of these to">${people("", "Give all to…")}</select>` : ""}</div><div class="card flush">${ns.map(thing).join("")}</div>` : "")).join("")}
    <p class="muted small">Scans can't see who has a password or who is responsible, so you note that here. It stays in this project.</p>`);
}

/** What an outsider can learn or misuse, each with how to fix it. Work information only. */
const LEAKS = [
  ["em2", "medium", "m.ellison@ was in 2 known breaches", "Her old passwords may be known to others.".replace("Her", "Mara's"), "Change that password everywhere it was used, and turn on two-step sign-in."],
  ["dom", "medium", "Anyone can send email that looks like yours", "The domain only watches for fake mail, it doesn't block it.", "Set the DMARC policy to quarantine, then to reject once real mail still arrives."],
  ["fake", "medium", "A Facebook page may be posing as the company", "Customers could be tricked by its offers.", "Report the page to Facebook, and link your real pages on your website."],
  ["pdf", "low", "brochure-2026.pdf gives away a name and a computer", "It shows “mellison” and “FRONTDESK-1” to anyone who downloads it.", "Save it again without its properties, and replace the file on the website."],
  ["cms", "low", "The website shows which software version it runs", "That helps someone look for known weaknesses.", "Hide the version, and keep Siteleaf CMS up to date."],
  ["doc2", "low", "price-list.docx gives away two staff usernames", "It shows “lortiz” and “mellison”.", "Remove the author details before you share it."],
  ["photo1", "low", "open-day.jpg shows where it was taken", "The place is saved inside the photo.", "Remove the location before you post it."],
];
const leaks = () => LEAKS.filter((l) => node(l[0]));
const openLeaks = () => leaks().filter((l) => !(D.fixed || []).includes(l[0]));
function leaksPage() {
  const open = openLeaks(), done = leaks().filter((l) => !open.includes(l));
  return fullPage("What's leaking", `<div class="titles"><h1>${open.length ? `${open.length} thing${open.length > 1 ? "s" : ""} to close` : "Nothing left to close"}</h1><span class="muted">What someone outside can learn or misuse about the company.${done.length ? ` ${done.length} of ${leaks().length} fixed.` : ""}</span></div>
    <div class="claims">${open.map(([id, sev, t, why, fix]) => `<div class="card claim"><div class="claim-h">${avatar(node(id), 36)}<div class="grow"><strong>${t}</strong><span class="muted small">${why}</span></div><span class="badge sev-${sev}">${sev}</span></div><div class="fixit"><strong>How to fix it</strong><span>${fix}</span></div>
      <label class="fixer"><span class="muted small">Who fixes it</span><select class="field" id="x-${id}" data-mg="fixer" data-id="${id}">${people((D.fixer || {})[id], "Nobody yet")}</select></label><div class="row-btns"><button class="btn sm primary" data-act="fixed" data-id="${id}">${ic("check")} Mark as fixed</button><button class="btn sm" data-act="peek" data-id="${id}">See details</button></div></div>`).join("")}</div>
    ${done.length ? `<h2>Fixed</h2><div class="card flush">${done.map(([id, , t]) => `<div class="list-row">${ic("check")}<span class="txt"><strong>${t}</strong><span class="sub">Marked by you. The next Collect checks it again.</span></span><button class="btn sm" data-act="unfix" data-id="${id}">Reopen</button></div>`).join("")}</div>` : ""}`);
}

/** Everything to take back or hand over when one person leaves, worked out from what they have. */
function leaveList(p) {
  const out = [];
  for (const k of D.nodes.filter((n) => n.kind === "person" && n.via === p.id)) out.push(["boss:" + k.id, k, `Choose who ${k.name} reports to`, "boss"]);
  for (const l of D.links.filter((x) => x.a === p.id)) {
    const n = node(l.b), t = n && title(n);
    if (!n) continue;
    if (l.label === CARE) out.push([l.id, n, `Give ${t} to someone else`, "care"]);
    else if (n.kind === "email") out.push([l.id, n, `Close ${t}, or forward it`]);
    else if (l.label === "Work profile") out.push([l.id, n, `Ask them to update their ${n.sub.split(",")[0]} profile`]);
    else if (PARTS[2][1].includes(l.label)) out.push([l.id, n, `Remove their access to ${t}`]);
    else if (areaOf(n) === "net") out.push([l.id, n, `Get back ${t}, or sign them out of it`]);
    else if (l.label === "Posts on") out.push([l.id, n, `Change the password of ${t}`]);
  }
  return out;
}
function leavePage(s) {
  const p = node(s.p), list = leaveList(p), off = D.off?.[p.id] || [], left = list.filter((x) => !off.includes(x[0])).length;
  return fullPage("Someone leaving", `<label class="lbl" for="lv">Who is leaving?</label><select class="field" id="lv" data-mg="lv">${staff().map((x) => `<option value="${x.id}" ${x.id === p.id ? "selected" : ""}>${esc(x.name)}${x.sub ? `, ${esc(x.sub)}` : ""}</option>`).join("")}</select>
    <div class="titles"><h1>${p.gone ? `${esc(p.name)} has left` : list.length ? `${list.length - left} of ${list.length} done` : "Nothing to take back"}</h1><span class="muted">${list.length ? "Worked out from what's noted for them. Add anything that's missing in Who has what." : "Nothing is noted for them yet. Add it in Who has what."}</span></div>
    ${list.length ? `<div class="card flush">${list.map(([id, n, t, pick]) => `<div class="list-row lv ${off.includes(id) ? "off" : ""}"><input type="checkbox" class="tick" id="k-${id}" data-mg="tick" data-id="${id}" ${off.includes(id) ? "checked" : ""}><label class="txt" for="k-${id}"><strong>${esc(t)}</strong></label>${pick ? `<select class="field care" id="h-${id}" data-mg="hand" data-id="${id}" aria-label="${esc(t)}"><option value="">Choose…</option>${staff().filter((x) => x !== p && !x.gone && !(pick === "boss" && isBelow(x.id, n.id)) && x !== n).map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join("")}</select>` : avatar(n, 30)}</div>`).join("")}</div>` : ""}
    <div class="row-btns">${p.gone ? "" : `<button class="btn primary" data-act="gone" data-id="${p.id}" ${left ? "disabled" : ""}>Mark as left</button>`}<button class="btn" data-act="who">Who has what</button></div>`);
}

/** The three ways in, on the first page of Everything. */
function manageHtml() {
  const things = careFor(), none = things.filter((n) => !carer(n.id)).length, x = openLeaks().length;
  return `<h2>Keep it in order</h2><div class="pbs">${[["schedules", "clock", "Schedules", schedSum()], ["traffic", "packet", "Unusual traffic", openTraffic().length ? `${openTraffic().length} things to look at` : "Nothing unusual"], ["who", "person", "Who has what", none ? `${none} things have nobody looking after them` : "Everything has somebody"], ["leaks", "eye", "What's leaking", x ? `${x} things outsiders can learn or misuse` : "Nothing open"], ["leave", "check", "Someone leaving", "A checklist of what to take back"]].map(([a, i, t, d]) => `<button class="card pb" data-act="${a}"><span class="ticon">${ic(i)}</span><span class="txt"><strong>${t}</strong><span class="muted small">${d}</span></span>${ic("chevronRight")}</button>`).join("")}</div>`;
}
const MANAGE_ACT = {
  who() { S.sheet = { k: "who" }; render(); }, whoBy(d) { S.sheet.by = d.v; render(); }, give(d) { S.sheet.give = d.id; S.sheet.gl = CARE; render(); },
  leaks() { S.sheet = { k: "leaks" }; render(); },
  fixed(d) { change(() => (D.fixed = [...(D.fixed || []), d.id]), "Marked as fixed"); }, unfix(d) { change(() => (D.fixed = D.fixed.filter((x) => x !== d.id))); render(); },
  leave(d) { S.sheet = { k: "leave", p: d.id || "theo", back: S.sheet?.k === "who" ? S.sheet : null }; render(); },
  gone(d) { change(() => { const p = node(d.id); p.gone = true; D.links = D.links.filter((l) => !(l.a === p.id && [...GIVES, "Probably uses", "Posts on"].includes(l.label))); }, `${node(d.id).name} marked as left`); },
  peek(d) { const back = S.sheet; S.sel = d.id; S.sheet = { k: "item", back }; render(); },
};
function setCarer(id, p) {
  D.links = D.links.filter((l) => !(l.b === id && l.label === CARE));
  if (p) D.links.push({ id: "m" + Date.now() + id, a: p, b: id, label: CARE, how: "sure", own: true });
}
/** The drop-downs and ticks on these pages. */
function manageBind(el) {
  const s = S.sheet, v = el.value, id = el.dataset.id, k = el.dataset.mg;
  if (k === "gl") s.gl = v;
  if (k === "gb" && v) { const p = s.give; s.give = ""; return change(() => { if (s.gl === CARE) setCarer(v, p); else if (!D.links.some((l) => l.a === p && l.b === v && l.label === s.gl)) D.links.push({ id: "m" + Date.now(), a: p, b: v, label: s.gl, how: "sure", own: true }); }, `Added to ${node(p).name}`); }
  if (k === "care") return change(() => setCarer(id, v), v ? `${node(v).name} looks after ${title(node(id))}` : "Nobody looks after it now");
  if (k === "all" && v) return change(() => careFor().filter((n) => !carer(n.id)).forEach((n) => setCarer(n.id, v)), `${node(v).name} looks after all of them`);
  if (k === "fixer") return change(() => (D.fixer = { ...D.fixer, [id]: v }), v ? `${node(v).name} fixes this` : "Nobody assigned");
  if (k === "fstatus") return INSIGHT_ACT.fstat({ id, v });
  if (k === "ftitle") return change(() => (D.made.find((f) => f.key === (S.fsel || findings().find((x) => x.own).key)).title = v || "New finding")), render();
  if (k === "lv") s.p = v;
  if (k === "tick") return change(() => { const o = (D.off ||= {}); o[s.p] = (o[s.p] || []).filter((x) => x !== id); if (el.checked) o[s.p].push(id); }), render();
  if (k === "hand" && v) return change(() => { if (id.startsWith("boss:")) setVia([id.slice(5)], v); else setCarer(linkOf(id).b, v); }, `Handed to ${node(v).name}`);
  render();
}
