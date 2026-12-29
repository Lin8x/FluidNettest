"use strict";
// The Collect page of the mockup: what it may look for, one tap to look, and what it found.
// Everything here is simulated with made-up results.

const CATS = [
  ["infrastructure", "Websites and servers", "Domains, addresses, certificates, technology"],
  ["organization", "The company", "Owners, partners, offices"],
  ["staffWork", "Staff at work", "Names, roles, work email and work profiles"],
  ["staffPersonal", "Staff, personal accounts", "Only people who agreed in writing"],
  ["finance", "Public financial interests", "Directorships and shareholdings"],
  ["vehicles", "Company vehicles", "Never personal ones"],
];
/** What Collect can find: [kinds, label, icon, category, how it's found]. */
const FINDS = [
  [["account"], "Social and online accounts", "account", "staffWork", "Links on the website, or saved by you"],
  [["person"], "People and roles", "person", "staffWork", "Team pages and documents"],
  [["email"], "Email addresses", "envelope", "staffWork", "Website, and the usual name pattern"],
  [["breach"], "Known breaches", "shield", "staffWork", "Which addresses were in one. Never passwords"],
  [["org"], "Companies and partners", "org", "organization", "Registrations and public records"],
  [["place"], "Offices and places", "place", "organization", "Contact pages"],
  [["interest"], "Financial interests", "interest", "finance", "Public filings, saved by you"],
  [["vehicle"], "Company vehicles", "vehicle", "vehicles", "Saved by you"],
  [["domain", "site"], "Domains and subdomains", "globe", "infrastructure", "DNS and public certificate logs"],
  [["isp"], "Addresses and networks", "server", "infrastructure", "DNS and registration records"],
  [["tech", "cloudsvc"], "Technology and services", "tech", "infrastructure", "Website pages and DNS"],
  [["doc"], "Documents", "doc", "infrastructure", "Author, computer and software inside files"],
];
const ofFind = (kinds) => (kinds[0] === "breach" ? (n) => n.kind === "email" && !!n.problems : (n) => kinds.includes(n.kind));

const now = () => "Just now";
/** Steps: [text, category, result]. adds: what turns up the first time it's run. */
const PLAYBOOKS = {
  social: { icon: "account", title: "Social and online accounts", text: "Company pages, staff work profiles and look-alikes", isNew: true, steps: [
      ["Links on birchwood-dental.example", "organization", "4 company pages linked"], ["Links in documents and email signatures", "organization", "1 more page"], ["Look-alike pages using the company's name", "organization", "1 possible fake, already saved"], ["Work profiles of 5 people", "staffWork", "1 work profile"], ["Personal accounts", "staffPersonal", "Nobody has agreed in writing yet"]],
    adds: () => [[{ id: "yt", kind: "account", name: "Birchwood Dental TV", sub: "YouTube", how: "guess", isNew: true, from: [["social", now(), [["Address", "youtube.example/@birchwood-dental"], ["Linked from", "brochure-2026.pdf"]]]] }, "co", "Company page", "guess", "Linked from the company's brochure."]] },
  people: { icon: "person", title: "Staff and roles", text: "Team pages, work email and documents", steps: [
      ["Pages of www.birchwood-dental.example", "organization", "14 pages, 3 addresses, 1 file"], ["Details inside brochure-2026.pdf", "organization", "Author mellison, made on FRONTDESK-1"], ["Email name pattern", "staffWork", "first letter.last name (2 of 2 match)"]],
    adds: () => [[{ id: "em4", kind: "email", name: "t.brandt@", full: "t.brandt@birchwood-dental.example", sub: "From the name pattern", how: "guess", isNew: true, from: [["collect", now(), [["Worked out from", "The pattern of 2 known addresses"]]]] }, "theo", "Probably uses", "guess", "Worked out from the pattern of other addresses."]] },
  footprint: { icon: "globe", title: "Domain footprint", text: "DNS, certificates and who runs what", steps: [
      ["DNS records", "infrastructure", "9 records"], ["Public certificate logs", "infrastructure", "4 names, 1 other domain"], ["birchwood-ortho.example", "lead", "Outside the scope. Saved as a lead, not touched"], ["Registration record", "infrastructure", "Sample Names Ltd, expires 14 Aug 2027"], ["What each name points to", "infrastructure", "3 addresses"]],
    adds: () => [[{ id: "book", kind: "site", name: "booking", full: "booking.birchwood-dental.example", ip: "198.51.100.31", isNew: true, from: [["recon", now(), [["Found in", "Public certificate logs"]]], ["dns", now(), [["Address", "198.51.100.31"]]]] }, "dom", "Name in", "sure", "Found in public certificate logs."]] },
  exposure: { icon: "shield", title: "Known breaches", text: "Work addresses that were in a public breach", steps: [["Work addresses in known breaches", "staffWork", "1 address in 2 breaches"]], adds: () => [] },
};
const COLLECTORS = [
  ["DNS", "asks others", "Records of names in scope"], ["Certificate logs", "asks others", "Subdomains on public certificates"], ["Registration records", "asks others", "Who registered a domain or network"],
  ["Website pages", "visits the site", "Team pages, addresses, account links, files"], ["Document details", "visits the site", "Author, computer, software and dates"], ["Email pattern", "works it out", "How work addresses are built"],
  ["Known breaches", "asks others", "Needs your Have I Been Pwned key"], ["Saved by you", "by hand", "Anything you looked at yourself"],
];

const covered = () => D.nodes.filter((n) => n.kind === "person");
const personalOk = (id) => S.cats.staffPersonal && S.consent.includes(id);
function record(items) {
  const fresh = items.filter(([n]) => !node(n.id));
  if (fresh.length) change(() => { for (const [n, to, label, how, why] of fresh) { D.nodes.push(n); if (node(to)) D.links.push({ id: "k" + n.id, a: to, b: n.id, label, how, why, tool: n.from[0][0] }); } if (!arr()) S.view = null; });
  return fresh.map(([n]) => n.id);
}
let runTimer = null;
function startRun(ids) {
  if (S.run && !S.run.done) return;
  S.run = { ids, steps: ids.flatMap((p) => PLAYBOOKS[p].steps.map(([t, c, note], i) => ({ p, t, c, note, state: "wait", first: !i }))), done: false, found: [] };
  const tick = () => {
    const r = S.run;
    if (!r) return;
    const cur = r.steps.find((s) => s.state === "run");
    if (cur) {
      const off = cur.c === "lead" || (cur.c === "staffPersonal" ? !S.cats.staffPersonal || !S.consent.length : !S.cats[cur.c]);
      cur.state = off ? "skip" : "done";
      if (off && cur.c !== "lead") cur.note = cur.c === "staffPersonal" && S.cats.staffPersonal ? "Nobody has agreed in writing yet" : "Off in the rules";
      else if (cur.c === "staffPersonal") cur.note = `${S.consent.length} agreed. Save theirs by hand`;
      const last = !r.steps.some((s) => s.p === cur.p && (s.state === "wait" || s.state === "run"));
      if (last && r.steps.some((s) => s.p === cur.p && s.state === "done")) r.found.push(...record(PLAYBOOKS[cur.p].adds().filter(([n]) => S.cats[n.kind === "account" ? "organization" : n.kind === "email" ? "staffWork" : "infrastructure"])));
      S.log.unshift(["Just now", cur.t, cur.note, !off]);
    }
    const next = r.steps.find((s) => s.state === "wait");
    if (next) { next.state = "run"; runTimer = setTimeout(tick, 520); } else r.done = true;
    if (S.tab === "intel" && S.sub === "collect") render();
  };
  clearTimeout(runTimer);
  tick();
}

function scrCollect() {
  const none = isEmpty(), busy = S.run && !S.run.done, dis = none || busy ? "disabled" : "";
  const on = CATS.filter(([id]) => S.cats[id]).length;
  const rules = none
    ? `<div class="card note warn">${ic("shield")}<div class="grow"><strong>First, say what you're allowed to look for</strong><div class="muted small">Who agreed to it, until when, and which kinds of information.</div></div><button class="btn sm primary" data-act="live">Set the rules</button></div>`
    : `<button class="card rules" data-act="rules"><span class="ticon">${ic("shield")}</span><span class="txt grow"><strong>Allowed by Dr. Ines Falk until 31 Jan 2027</strong><span class="muted small">${on} of ${CATS.length} kinds of information · ${covered().length} people · birchwood-dental.example</span></span><span class="link">Change</span></button>`;
  const r = S.run;
  const run = !r || none ? "" : `<div class="card flush" id="run"><div class="runhead"><div class="grow"><strong>${r.ids.length > 1 ? "Collecting everything" : PLAYBOOKS[r.ids[0]].title}</strong><div class="muted small">${r.done ? `Done. ${r.steps.filter((s) => s.state === "done").length} checked, ${r.steps.filter((s) => s.state === "skip").length} skipped by the rules` : `Step ${r.steps.findIndex((s) => s.state === "run") + 1} of ${r.steps.length}`}</div></div>${r.done ? `<button class="icon-btn" aria-label="Close" data-act="closeRun">${ic("close")}</button>` : `<button class="btn sm" data-act="stopRun">Stop</button>`}</div>
      ${r.done ? "" : `<div class="progress"><span style="width:${Math.round(100 * r.steps.filter((s) => ["done", "skip"].includes(s.state)).length / r.steps.length)}%"></span></div>`}
      ${r.done ? (r.found.filter(node).length ? `<div class="foundh"><strong>${r.found.filter(node).length} new</strong><button class="btn sm" data-act="onMap" data-id="${r.found.filter(node)[0]}">${ic("network")} Show on map</button></div>${r.found.map(node).filter(Boolean).map((n) => rowHtml(n, true).replace('data-act="sel"', 'data-act="open"')).join("")}` : `<div class="foundh muted">Nothing new since last time.</div>`) : ""}
      <div class="steps">${r.steps.map((s) => `<div class="step ${s.state}">${s.state === "run" ? `<span class="spinner"></span>` : ic(s.state === "done" ? "check" : s.state === "skip" ? "ban" : "clock")}<span class="txt"><strong>${esc(s.t)}</strong>${["done", "skip"].includes(s.state) ? `<span class="muted small">${esc(s.note)}</span>` : ""}</span></div>`).join("")}</div></div>`;
  return `<div class="page collect"><div class="head"><div class="titles"><h1>Collect</h1><span class="muted">Finds public information about the client. It all lands in Everything and on the Map.</span></div><button class="btn primary" data-act="runAll" ${dis}>${busy ? `<span class="spinner"></span> Collecting` : `${ic("radar")} Collect all`}</button></div>
    ${rules}${run}
    <div class="sec-head"><h2>Look for</h2></div>
    <div class="pbs">${Object.entries(PLAYBOOKS).map(([id, p]) => `<button class="card pb" data-act="runOne" data-v="${id}" ${dis}><span class="ticon">${ic(p.icon)}</span><span class="txt"><strong>${p.title}</strong><span class="muted small">${p.text}</span></span>${p.isNew ? `<span class="badge newb">New</span>` : ""}</button>`).join("")}</div>
    <div class="sec-head"><h2>Add it yourself</h2></div>
    <div class="pbs"><button class="card pb" data-act="saveSheet" ${none ? "disabled" : ""}><span class="ticon">${ic("save")}</span><span class="txt"><strong>Save something you found</strong><span class="muted small">A social account, person, place, vehicle and more</span></span></button><button class="card pb" data-act="readDoc" ${none ? "disabled" : ""}><span class="ticon">${ic("doc")}</span><span class="txt"><strong>Read a document</strong><span class="muted small">Who made it, on which computer and when</span></span></button></div>
    <div class="sec-head"><h2>What it can find</h2><span class="muted small">Tap one to see what's there</span></div>
    <div class="finds">${FINDS.map(([ks, l, i, c, how], x) => { const n = none ? 0 : D.nodes.filter(ofFind(ks)).length, off = !S.cats[c]; return `<button class="card find ${off ? "off" : ""}" data-act="showFind" data-v="${x}" ${n ? "" : "disabled"}><span class="ticon">${ic(i)}</span><span class="txt"><strong>${l}</strong><span class="muted small">${off ? "Off in the rules" : how}</span></span><b>${n}</b></button>`; }).join("")}</div>
    <button class="sec-btn" aria-expanded="${S.more}" data-act="more">${ic(S.more ? "chevronDown" : "chevronRight")} How it looks, and the log</button>
    ${S.more ? `<div class="card flush">${COLLECTORS.map(([n, m, t]) => `<div class="list-row slim"><span class="txt"><strong>${n}</strong><span class="sub">${t}</span></span><span class="muted small">${m}</span>${n === "Known breaches" ? `<button class="btn sm" data-act="stub" data-t="Opens the key, kept in this device's keychain">Key</button>` : ""}</div>`).join("")}</div>
      <p class="muted small">It never signs in to a social network, never copies pages from one and never contacts anyone. Names outside the scope are saved as leads and left alone.</p>
      <div class="card flush log">${(none ? [] : S.log).slice(0, 14).map(([w, t, n, ok]) => `<div class="list-row slim"><span class="txt"><strong>${esc(t)}</strong><span class="sub">${esc(n)}</span></span><span class="muted small">${ok ? w : "Skipped"}</span></div>`).join("") || `<div class="foundh muted">Nothing yet.</div>`}</div>` : ""}</div>`;
}

const SAVE_KINDS = ["account", "person", "email", "org", "place", "vehicle", "interest", "doc"];
const PLATFORMS = ["Facebook", "Instagram", "LinkedIn", "X", "TikTok", "YouTube", "Reddit", "GitHub", "Review site", "Other"];
function collectSheet(s, wrap) {
  if (s.k === "rules") return wrap("What you're allowed to look for", `<div class="card flush inner">${CATS.map(([id, l, d]) => `<label class="opt"><span class="txt"><strong>${l}</strong><span class="sub">${d}</span></span><input class="switch" type="checkbox" data-cat="${id}" id="cat-${id}" ${S.cats[id] ? "checked" : ""}></label>`).join("")}</div>
    ${S.cats.staffPersonal ? `<h3>Who agreed in writing?</h3><div class="card flush inner">${covered().map((n) => `<label class="opt"><span class="txt"><strong>${esc(n.name)}</strong></span><input class="switch" type="checkbox" data-consent="${n.id}" id="con-${n.id}" ${S.consent.includes(n.id) ? "checked" : ""}></label>`).join("")}</div>` : ""}
    <p class="muted small">Allowed by Dr. Ines Falk, contract BD-114, until 31 Jan 2027. Collected data is deleted 90 days later.</p><div class="actions"><button class="btn primary" data-act="closeSheet">Done</button></div>`);
  const f = s.f, isAcc = f.kind === "account", who = node(f.of)?.kind === "person";
  return wrap("Save something you found", `<div class="addgrid">${SAVE_KINDS.map((k) => `<button class="${f.kind === k ? "on" : ""}" aria-pressed="${f.kind === k}" data-act="saveKind" data-v="${k}">${avatar({ kind: k }, 40)}<span>${KINDS[k][0]}</span></button>`).join("")}</div>
    ${isAcc ? `<label class="lbl" for="f-sub">Where</label><select class="field" id="f-sub" data-f="sub">${PLATFORMS.map((p) => `<option ${p === f.sub ? "selected" : ""}>${p}</option>`).join("")}</select>` : ""}
    <label class="lbl" for="f-name">${isAcc ? "Account name" : "Name"}</label><input class="field ${s.err && !f.name.trim() ? "bad" : ""}" id="f-name" data-f="name" value="${esc(f.name)}" placeholder="${isAcc ? "@name" : KINDS[f.kind][0]}">
    <label class="lbl" for="f-url">Link (optional)</label><input class="field" id="f-url" data-f="url" value="${esc(f.url)}" placeholder="https://">
    <label class="lbl" for="f-of">Belongs to</label><select class="field" id="f-of" data-f="of">${D.nodes.filter((n) => n.id === "co" || n.kind === "person").map((n) => `<option value="${n.id}" ${n.id === f.of ? "selected" : ""}>${esc(title(n))}</option>`).join("")}</select>
    ${isAcc && who ? `<label class="opt"><span class="txt"><strong>It's their personal account</strong><span class="sub">Not used for work</span></span><input class="switch" type="checkbox" data-f="personal" id="f-personal" ${f.personal ? "checked" : ""}></label>` : ""}
    ${s.err ? `<div class="card note err">${ic("warning")}<div class="grow">${s.err}</div></div>` : ""}
    <div class="actions"><button class="btn" data-act="closeSheet">Cancel</button><button class="btn primary" data-act="saveIt">Save</button></div>`);
}

/** Read a document: a page of its own over the whole app, from choosing the file to what was in it. */
function readPage(s) {
  const n = node("doc2"), done = s.step === "done" && n;
  const rel = done ? D.links.filter((l) => l.a === n.id || l.b === n.id) : [];
  const body = s.step === "busy" ? `<div class="empty tallbox"><span class="spinner big"></span><strong>Reading price-list.docx</strong><span>The file stays on this device.</span></div>`
    : !done ? `<div class="empty tallbox droparea"><span class="big">${ic("doc")}</span><strong>Choose a document to read</strong><span>PDF, Word, Excel or PowerPoint. You'll see who made it, with what and when.</span><button class="btn primary lg" data-act="pickDoc">${ic("folder")} Choose a file</button><span class="muted small">Or drop one here. This mockup uses a sample file.</span></div>`
    : `<div class="fp-title">${avatar(n, 60)}<div class="grow"><h1>${esc(n.name)}</h1><span class="muted">${s.fresh ? "Saved to Everything and the Map" : "Already saved, nothing new in it"}</span></div></div>
      <h2>What's in it</h2><div class="card flush facts">${factsOf(n).map(([f, v]) => `<div class="fact"><span class="k">${esc(f)}</span><div class="v"><span>${esc(v[0].v)}</span></div></div>`).join("")}</div>
      ${rel.length ? `<h2>Who it points to</h2><div class="card flush">${rel.map((l) => { const x = node(l.a === n.id ? l.b : l.a); return `<button class="list-row" data-act="fromRead" data-id="${x.id}">${avatar(x, 40)}<span class="txt"><strong>${esc(title(x))}</strong><span class="sub">${esc(l.label)} · ${howText[l.how].toLowerCase()}. ${esc(l.why || "")}</span></span>${ic("chevronRight")}</button>`; }).join("")}</div>` : ""}
      <div class="row-btns"><button class="btn primary" data-act="closeSheet">Done</button><button class="btn" data-act="readMap">${ic("network")} Show on map</button><button class="btn" data-act="readDoc">Read another</button></div>`;
  return `<section class="fullpage" role="dialog" aria-modal="true" aria-label="Read a document"><header class="fp-bar"><button class="btn plain" data-act="closeSheet">${ic("chevronLeft")} Collect</button><strong>Read a document</strong><button class="icon-btn" aria-label="Close" data-act="closeSheet">${ic("close")}</button></header><div class="fp-body"><div class="page">${body}</div></div></section>`;
}
const COLLECT_ACT = {
  readMap() { S.sheet = null; ACT.onMap({ id: "doc2" }); },
  runAll() { startRun(Object.keys(PLAYBOOKS)); }, runOne(d) { startRun([d.v]); },
  closeRun() { S.run = null; render(); },
  stopRun() { clearTimeout(runTimer); S.run.steps = S.run.steps.filter((s) => ["done", "skip"].includes(s.state)); S.run.done = true; render(); },
  rules() { S.sheet = { k: "rules" }; render(); },
  more() { S.more = !S.more; render(); },
  open(d) { select(d.id); },
  showFind(d) { S.sub = "all"; S.sel = null; S.filter = "f:" + d.v; S.q = ""; S.by = ""; render(); },
  saveSheet() { S.sheet = { k: "save", f: { kind: "account", sub: "Facebook", name: "", url: "", of: "co", personal: false } }; render(); },
  saveKind(d) { S.sheet.f.kind = d.v; S.sheet.err = ""; render(); },
  saveIt() {
    const s = S.sheet, f = s.f, who = node(f.of);
    if (!f.name.trim()) { s.err = "Give it a name first."; return render(); }
    if (f.kind === "account" && f.personal && who?.kind === "person" && !personalOk(who.id)) { s.err = `${esc(who.name)} hasn't agreed to this in writing, so it can't be saved. You can change that in the rules.`; render(); return document.querySelector(".sheet .note.err")?.scrollIntoView({ block: "nearest" }); }
    const id = "s" + Date.now(), n = { id, kind: f.kind, name: f.name.trim(), sub: f.kind === "account" ? f.sub : "", how: "sure", own: true, from: [["you", "Just now", f.url ? [["Address", f.url]] : []]] };
    S.sheet = null;
    change(() => { D.nodes.push(n); if (f.of) D.links.push({ id: "k" + id, a: f.of, b: id, label: f.kind === "account" ? (f.personal ? "Personal account" : who.kind === "person" ? "Work profile" : "Company page") : "Connected", how: "sure", own: true }); if (!arr()) S.view = null; });
    S.log.unshift(["Just now", `Saved by you: ${n.name}`, KINDS[f.kind][0], true]);
    S.run = null;
    select(id);
    toast(`${KINDS[f.kind][0]} saved`, true);
  },
  readDoc() { S.sel = null; S.sheet = { k: "read", step: "pick" }; render(); },
  pickDoc() {
    const sheet = (S.sheet = { k: "read", step: "busy" });
    render();
    setTimeout(() => {
      if (S.sheet !== sheet) return; // closed meanwhile
      sheet.fresh = record([[{ id: "doc2", kind: "doc", name: "price-list.docx", isNew: true, from: [["docs", now(), [["Author", "lortiz"], ["Last changed by", "mellison"], ["Made with", "Inkwell Office 16"], ["Created", "18 Nov 2026"], ["Changed", "3 Dec 2026"]]]] }, "lena", "Written by", "guess", "The author name “lortiz” looks like Lena Ortiz's email name."]]).length > 0;
      if (sheet.fresh) S.log.unshift(["Just now", "Details inside price-list.docx", "Author lortiz", true]);
      sheet.step = "done";
      render();
    }, 900);
  },
  fromRead(d) { S.sheet = null; select(d.id); },
};
