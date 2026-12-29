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
  [["doc", "photo", "message"], "Files", "doc", "infrastructure", "Documents, photos and emails, and what's inside them"],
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
    <div class="sec-head"><h2>Look for</h2><button class="link small" data-act="schedules" data-id="social" ${none ? "disabled" : ""}>Schedule</button></div>
    <div class="pbs">${Object.entries(PLAYBOOKS).map(([id, p]) => `<button class="card pb" data-act="runOne" data-v="${id}" ${dis}><span class="ticon">${ic(p.icon)}</span><span class="txt"><strong>${p.title}</strong><span class="muted small">${p.text}</span>${schedLine(id)}</span>${p.isNew ? `<span class="badge newb">New</span>` : ""}</button>`).join("")}</div>
    <div class="sec-head"><h2>Add it yourself</h2></div>
    <div class="pbs"><button class="card pb" data-act="findSheet" ${none ? "disabled" : ""}><span class="ticon">${ic("search")}</span><span class="txt"><strong>Find accounts by name</strong><span class="muted small">Search a person or username on social networks</span></span><span class="badge newb">New</span></button><button class="card pb" data-act="saveSheet" ${none ? "disabled" : ""}><span class="ticon">${ic("save")}</span><span class="txt"><strong>Save something you found</strong><span class="muted small">A social account, person, place, vehicle and more</span></span></button><button class="card pb" data-act="readDoc" ${none ? "disabled" : ""}><span class="ticon">${ic("doc")}</span><span class="txt"><strong>Read a file</strong><span class="muted small">A document, photo or email: who made it, when and where</span></span></button></div>
    <div class="sec-head"><h2>What it can find</h2><span class="muted small">Tap one to see what's there</span></div>
    <div class="finds">${FINDS.map(([ks, l, i, c, how], x) => { const n = none ? 0 : D.nodes.filter(ofFind(ks)).length, off = !S.cats[c]; return `<button class="card find ${off ? "off" : ""}" data-act="showFind" data-v="${x}" ${n ? "" : "disabled"}><span class="ticon">${ic(i)}</span><span class="txt"><strong>${l}</strong><span class="muted small">${off ? "Off in the rules" : how}</span></span><b>${n}</b></button>`; }).join("")}</div>
    <button class="sec-btn" aria-expanded="${S.more}" data-act="more">${ic(S.more ? "chevronDown" : "chevronRight")} How it looks, and the log</button>
    ${S.more ? `<div class="card flush">${COLLECTORS.map(([n, m, t]) => `<div class="list-row slim"><span class="txt"><strong>${n}</strong><span class="sub">${t}</span></span><span class="muted small">${m}</span>${n === "Known breaches" ? `<button class="btn sm" data-act="stub" data-t="Opens the key, kept in this device's keychain">Key</button>` : ""}</div>`).join("")}</div>
      <p class="muted small">It never signs in to a social network, never copies pages from one and never contacts anyone. Names outside the scope are saved as leads and left alone.</p>
      <div class="card flush log">${(none ? [] : S.log).slice(0, 14).map(([w, t, n, ok]) => `<div class="list-row slim"><span class="txt"><strong>${esc(t)}</strong><span class="sub">${esc(n)}</span></span><span class="muted small">${ok ? w : "Skipped"}</span></div>`).join("") || `<div class="foundh muted">Nothing yet.</div>`}</div>` : ""}</div>`;
}

const SAVE_KINDS = ["account", "person", "email", "org", "place", "vehicle", "interest", "doc", "photo", "other"];
/** Anything can own what you save: a person, the company, a device, a website, or something not listed yet. */
function ownerOptions(cur) {
  const o = (v, l) => `<option value="${v}" ${v === cur ? "selected" : ""}>${esc(l)}</option>`;
  const group = (l, f) => `<optgroup label="${l}">${D.nodes.filter(f).map((n) => o(n.id, title(n))).join("")}</optgroup>`;
  return group("Company", (n) => layerOf(n) === "company") + group("People", (n) => n.kind === "person") + group("Devices", (n) => layerOf(n) === "net" && n.id !== "inet") + group("Websites and technology", (n) => layerOf(n) === "web") + `<optgroup label="Other">${o("+other", "Someone or something else…")}${o("", "Not sure yet")}</optgroup>`;
}
const PLATFORMS = ["Facebook", "Instagram", "LinkedIn", "X", "TikTok", "YouTube", "Reddit", "GitHub", "Review site", "Other"];
/** Made-up files that Add photos or files picks, one per tap: [name, icon, type and size]. */
const ATTACH = [["profile-screenshot.png", "image", "Photo · 412 KB"], ["front-desk.mp4", "play", "Video · 8.2 MB"], ["supplier-contract.pdf", "doc", "Document · 96 KB"], ["voicemail.m4a", "play", "Sound · 310 KB"]];
const fileRow = (x, end = "") => `<div class="list-row"><span class="ticon sm">${ic(x[1])}</span><span class="txt"><strong>${x[0]}</strong><span class="sub">${x[2]}</span></span>${end}</div>`;
function collectSheet(s, wrap) {
  if (s.k === "rules") return wrap("What you're allowed to look for", `<div class="card flush inner">${CATS.map(([id, l, d]) => `<label class="opt"><span class="txt"><strong>${l}</strong><span class="sub">${d}</span></span><input class="switch" type="checkbox" data-cat="${id}" id="cat-${id}" ${S.cats[id] ? "checked" : ""}></label>`).join("")}</div>
    ${S.cats.staffPersonal ? `<h3>Who agreed in writing?</h3><div class="card flush inner">${covered().map((n) => `<label class="opt"><span class="txt"><strong>${esc(n.name)}</strong></span><input class="switch" type="checkbox" data-consent="${n.id}" id="con-${n.id}" ${S.consent.includes(n.id) ? "checked" : ""}></label>`).join("")}</div>` : ""}
    <p class="muted small">Allowed by Dr. Ines Falk, contract BD-114, until 31 Jan 2027. Collected data is deleted 90 days later.</p><div class="actions"><button class="btn primary" data-act="closeSheet">Done</button></div>`);
  const f = s.f, isAcc = f.kind === "account", who = node(f.of)?.kind === "person" || f.of === "+other";
  return wrap("Save something you found", `<div class="addgrid">${SAVE_KINDS.map((k) => `<button class="${f.kind === k ? "on" : ""}" aria-pressed="${f.kind === k}" data-act="saveKind" data-v="${k}">${avatar({ kind: k }, 40)}<span>${KINDS[k][0]}</span></button>`).join("")}</div>
    ${isAcc ? `<label class="lbl" for="f-sub">Where</label><select class="field" id="f-sub" data-f="sub">${PLATFORMS.map((p) => `<option ${p === f.sub ? "selected" : ""}>${p}</option>`).join("")}</select>` : ""}
    <label class="lbl" for="f-name">${isAcc ? "Account name" : "Name"}</label><input class="field ${s.err && !f.name.trim() ? "bad" : ""}" id="f-name" data-f="name" value="${esc(f.name)}" placeholder="${isAcc ? "@name" : KINDS[f.kind][0]}">
    <label class="lbl" for="f-url">Link (optional)</label><input class="field" id="f-url" data-f="url" value="${esc(f.url)}" placeholder="https://">
    <label class="lbl" for="f-of">Belongs to</label><select class="field" id="f-of" data-f="of">${ownerOptions(f.of)}</select>
    ${f.of === "+other" ? `<label class="lbl" for="f-other">Who or what is it?</label><input class="field" id="f-other" data-f="other" value="${esc(f.other || "")}" placeholder="A supplier, a former employee, a project…">` : ""}
    ${isAcc && who ? `<label class="opt"><span class="txt"><strong>It's their personal account</strong><span class="sub">Not used for work</span></span><input class="switch" type="checkbox" data-f="personal" id="f-personal" ${f.personal ? "checked" : ""}></label>` : ""}
    <span class="lbl">Files (optional)</span>${f.files.length ? `<div class="card flush inner">${f.files.map((x, i) => fileRow(x, `<button class="icon-btn" aria-label="Remove ${x[0]}" data-act="dropFile" data-v="${i}">${ic("close")}</button>`)).join("")}</div>` : ""}
    <button class="btn" data-act="addFile" ${f.files.length === ATTACH.length ? "disabled" : ""}>${ic("plus")} Add photos or files</button><span class="muted small">Photos, screenshots, video, sound, emails, documents or any other file.</span>
    <label class="lbl" for="f-note">Notes (optional)</label><textarea class="field" id="f-note" data-f="note" placeholder="Where you found it, and why it matters">${esc(f.note)}</textarea>
    ${s.err ? `<div class="card note err">${ic("warning")}<div class="grow">${s.err}</div></div>` : ""}
    <div class="actions"><button class="btn" data-act="closeSheet">Cancel</button><button class="btn primary" data-act="saveIt">Save</button></div>`);
}

const fullPage = (t, body) => `<section class="fullpage${document.querySelector(".fullpage") ? " still" : ""}" role="dialog" aria-modal="true" aria-label="${t}"><header class="fp-bar"><button class="btn plain" data-act="closeSheet">${ic("chevronLeft")} ${{ item: "Details", who: "Who has what", leaks: "What's leaking", traffic: "Unusual traffic", schedules: "Schedules", tool: (ALLJOBS.find((x) => x[0] === S.sheet?.back?.id) || [])[1] }[S.sheet?.back?.k] || ({ findings: "Findings", tools: "Tools" }[S.tab]) || SUBS.find((x) => x[0] === S.sub)[2]}</button><strong>${t}</strong><button class="icon-btn" aria-label="Close" data-act="closeSheet">${ic("close")}</button></header><div class="fp-body" id="fpbody"><div class="page">${body}</div></div></section>`;
/** Made-up files to try: [button, what's inside]. */
const SAMPLES = {
  doc: { label: "Document", id: "doc2", kind: "doc", name: "price-list.docx", facts: [["Author", "lortiz"], ["Last changed by", "mellison"], ["Made with", "Inkwell Office 16"], ["Created", "18 Nov 2026"], ["Changed", "3 Dec 2026"]], to: ["lena", "Written by", "The author name “lortiz” looks like Lena Ortiz's email name."] },
  photo: { label: "Photo", id: "photo1", kind: "photo", name: "open-day.jpg", facts: [["Taken", "12 Sep 2026, 14:20"], ["Camera", "Lumora P7 phone"], ["Place", "12 Birchwood Lane"], ["Changed with", "Not edited"]], to: ["office", "Taken at", "The place saved in the photo is the office address."], leak: "This photo tells anyone who has it where it was taken." },
  message: { label: "Email", id: "msg1", kind: "message", name: "invoice-offer.eml", facts: [["From", "billing@birchwood-ortho.example"], ["To", "info@birchwood-dental.example"], ["Sent", "1 Dec 2026, 08:12"], ["Sender check", "Failed (SPF and DKIM)"]], to: ["em1", "Sent to", "It's the address in the To line."], leak: "The sender checks failed, so this may be a fake sender." },
};
/** Read a file: a page of its own over the whole app, from choosing the file to what was in it. */
function readPage(s) {
  const f = SAMPLES[s.file || "doc"], n = node(f.id), done = s.step === "done" && n;
  const rel = done ? D.links.filter((l) => l.a === n.id || l.b === n.id) : [];
  const body = s.step === "busy" ? `<div class="empty tallbox"><span class="spinner big"></span><strong>Reading ${f.name}</strong><span>The file stays on this device.</span></div>`
    : !done ? `<div class="empty tallbox droparea"><span class="big">${ic("doc")}</span><strong>Choose a file to read</strong><span>See who made it, with what, when and where.</span><button class="btn primary lg" data-act="pickDoc" data-v="doc">${ic("folder")} Choose a file</button>
        <div class="fmts"><span>${ic("doc")} PDF, Word, Excel, PowerPoint</span><span>${ic("image")} JPEG, PNG, HEIC, TIFF</span><span>${ic("play")} Video and sound</span><span>${ic("envelope")} Email (EML, MSG)</span><span>${ic("list")} Text, CSV and more</span></div>
        <div class="chips"><span class="muted small">Try a sample</span>${Object.entries(SAMPLES).map(([id, x]) => `<button class="chip" data-act="pickDoc" data-v="${id}">${x.label}</button>`).join("")}</div></div>`
    : `<div class="fp-title">${avatar(n, 60)}<div class="grow"><h1>${esc(n.name)}</h1><span class="muted">${s.fresh ? "Saved to Everything and the Map" : "Already saved, nothing new in it"}</span></div></div>
      ${f.leak ? `<div class="card note warn">${ic("warning")}<div>${f.leak}</div></div>` : ""}
      <h2>What's in it</h2><div class="card flush facts">${factsOf(n).map(([k, v]) => `<div class="fact"><span class="k">${esc(k)}</span><div class="v"><span>${esc(v[0].v)}</span></div></div>`).join("")}</div>
      ${rel.length ? `<h2>What it points to</h2><div class="card flush">${rel.map((l) => { const x = node(l.a === n.id ? l.b : l.a); return `<button class="list-row" data-act="fromRead" data-id="${x.id}">${avatar(x, 40)}<span class="txt"><strong>${esc(title(x))}</strong><span class="sub">${esc(l.label)} · ${howText[l.how].toLowerCase()}. ${esc(l.why || "")}</span></span>${ic("chevronRight")}</button>`; }).join("")}</div>` : ""}
      <div class="row-btns"><button class="btn primary" data-act="closeSheet">Done</button><button class="btn" data-act="readMap" data-id="${n.id}">${ic("network")} Show on map</button><button class="btn" data-act="readDoc">Read another</button></div>`;
  return fullPage("Read a file", body);
}
/** Why the rules don't allow saving this, or "". */
function refused(f) {
  const who = node(f.of);
  if (f.of === "+other" && !(f.other || "").trim()) return "Say who or what it belongs to, or choose Not sure yet.";
  if (f.kind === "account" && f.personal && f.of === "+other") return "Personal accounts can only be saved for people in the rules who agreed in writing.";
  return f.kind === "account" && f.personal && who?.kind === "person" && !personalOk(who.id) ? `${esc(who.name)} hasn't agreed to this in writing, so it can't be saved. You can change that in the rules.` : "";
}
function storeFound(f) {
  const id = "s" + Date.now(), extra = f.of === "+other" ? { id: "o" + id, kind: "other", name: f.other.trim(), from: [["you", "Just now", []]] } : null, who = extra || node(f.of);
  const n = { id, kind: f.kind, name: f.name.trim(), sub: f.kind === "account" ? f.sub : "", how: "sure", own: true, files: f.files || [], from: [["you", "Just now", [...(f.url ? [["Address", f.url]] : []), ...(f.note?.trim() ? [["Notes", f.note.trim()]] : [])]]] };
  change(() => { if (extra) D.nodes.push(extra); D.nodes.push(n); if (who) D.links.push({ id: "k" + id, a: who.id, b: id, label: f.kind === "account" ? (f.personal ? "Personal account" : who.kind === "person" ? "Work profile" : who.kind === "org" ? "Company page" : "Account of") : "Connected", how: "sure", own: true }); if (!arr()) S.view = null; });
  S.log.unshift(["Just now", `Saved by you: ${n.name}`, KINDS[f.kind][0], true]);
  return id;
}
/** Usernames people often use, from their name and their work address. */
function nameIdeas(n) {
  const w = n.name.replace(/^Dr\.? /, "").toLowerCase().split(/\s+/), a = w[0], z = w.at(-1);
  return w.length < 2 ? [] : n.kind === "person" ? [`${a} ${z}`, `${a}.${z}`, `${a}${z}`, `${a[0]}${z}`, `${a[0]}.${z}`] : [w.join(" "), w.join("-"), w.join("."), w.join("")];
}
/** Find accounts: searches with each site's own search in your browser; you look, and save what's right. */
function findPage(s) {
  const f = s.f, who = node(f.of), person = who.kind === "person";
  const has = D.nodes.filter((n) => n.kind === "account" && (D.links.some((l) => (l.a === who.id && l.b === n.id) || (l.b === who.id && l.a === n.id))));
  const row = (p) => {
    const w = s.rows[p] || {}, head = `<span class="txt"><strong>${p}</strong><span class="sub">${w.st === "saved" ? `Saved as ${esc(node(w.id)?.name || "")}` : w.st === "no" ? "Not there" : w.st === "open" ? "Opened. Found the right one?" : `Search for “${esc(s.ran)}”`}</span></span>`;
    return `<div class="frow ${w.st || ""}"><div class="frow-h">${head}${w.st === "saved" ? ic("check") : `<button class="btn sm" data-act="findOpen" data-v="${p}">${w.st ? "Open again" : "Open"}</button>`}</div>
      ${w.st === "open" ? `<div class="frow-b"><input class="field" id="u-${p}" data-f="url:${p}" value="${esc(f["url:" + p])}" placeholder="Paste its link or username" aria-label="${p} link or username">${person ? `<select class="field" id="t-${p}" data-f="kind:${p}" aria-label="Kind of account"><option value="work">Work profile</option><option value="personal" ${f["kind:" + p] === "personal" ? "selected" : ""}>Personal account</option></select>` : ""}<button class="btn primary" data-act="findSave" data-v="${p}">Save</button><button class="btn" data-act="findNo" data-v="${p}">Not there</button></div>${w.err ? `<div class="card note err">${ic("warning")}<div class="grow">${w.err}</div><button class="btn sm" data-act="rules">Rules</button></div>` : ""}` : ""}</div>`;
  };
  return fullPage("Find accounts", `<div class="findbox"><label class="lbl" for="f-of">Whose accounts?</label><select class="field" id="f-of" data-f="of">${D.nodes.filter((n) => n.id === "co" || n.kind === "person").map((n) => `<option value="${n.id}" ${n.id === f.of ? "selected" : ""}>${esc(title(n))}${n.sub ? `, ${esc(n.sub)}` : ""}</option>`).join("")}</select>
      <label class="lbl" for="f-q">Name or username</label><div class="findq"><label class="searchbox">${ic("search")}<input id="f-q" data-f="q" value="${esc(f.q)}" placeholder="Name or @username" autocomplete="off"></label><button class="btn primary" data-act="findRun">Search</button></div>
      <div class="chips"><span class="muted small">Also try</span>${nameIdeas(who).map((v) => `<button class="chip ${v === s.ran ? "on" : ""}" data-act="findTry" data-v="${esc(v)}">${esc(v)}</button>`).join("")}</div></div>
    ${s.err ? `<div class="card note err">${ic("warning")}<div>${s.err}</div></div>` : ""}
    ${person && !personalOk(who.id) ? `<div class="card note info">${ic("shield")}<div class="grow">Work profiles only. ${esc(who.name)} hasn't agreed in writing to personal accounts.</div><button class="btn sm" data-act="rules">Rules</button></div>` : ""}
    ${has.length ? `<h2>Already saved</h2><div class="card flush">${has.map((n) => rowHtml(n, true).replace('data-act="sel"', 'data-act="fromRead"')).join("")}</div>` : ""}
    ${s.ran ? `<h2>Look on</h2><div class="card flush">${PLATFORMS.filter((p) => p !== "Other").map(row).join("")}</div><p class="muted small">Each site opens in your own browser with its own search. The app doesn't sign in or copy anything. You decide what's the right person and save it.</p>` : ""}`);
}
const COLLECT_ACT = {
  readMap(d) { S.sheet = null; ACT.onMap({ id: d.id }); },
  runAll() { startRun(Object.keys(PLAYBOOKS)); }, runOne(d) { startRun([d.v]); },
  closeRun() { S.run = null; render(); },
  stopRun() { clearTimeout(runTimer); S.run.steps = S.run.steps.filter((s) => ["done", "skip"].includes(s.state)); S.run.done = true; render(); },
  rules() { S.sheet = { k: "rules", back: backHere() }; render(); },
  more() { S.more = !S.more; render(); },
  open(d) { select(d.id); },
  showFind(d) { S.sub = "all"; S.sel = null; S.filter = "f:" + d.v; S.q = ""; S.by = ""; render(); },
  saveSheet() { S.sheet = { k: "save", f: { kind: "account", sub: "Facebook", name: "", url: "", of: "co", personal: false, files: [], note: "" } }; render(); },
  addFile() { const f = S.sheet.f; f.files.push(ATTACH.find((x) => !f.files.includes(x))); render(); },
  dropFile(d) { S.sheet.f.files.splice(+d.v, 1); render(); },
  saveKind(d) { S.sheet.f.kind = d.v; S.sheet.err = ""; render(); },
  saveIt() {
    const s = S.sheet, f = s.f;
    s.err = !f.name.trim() ? "Give it a name first." : refused(f);
    if (s.err) { render(); return document.querySelector(".sheet .note.err")?.scrollIntoView({ block: "nearest" }); }
    S.sheet = null;
    const id = storeFound(f);
    S.run = null;
    select(id);
    toast(`${KINDS[f.kind][0]} saved`, true);
  },
  findSheet(d) { const of = d.id || "co", n = node(of), back = backHere(); S.sel = null; S.sheet = { k: "find", back, f: { of, q: n.name }, ran: "", rows: {} }; render(); if (!d.id) document.getElementById("f-q")?.select(); },
  findTry(d) { S.sheet.f.q = d.v; COLLECT_ACT.findRun(); },
  findRun() { const s = S.sheet, v = s.f.q.trim(); s.err = v ? "" : "Type a name or username first."; if (v !== s.ran) s.rows = {}; s.ran = v; if (v) S.log.unshift(["Just now", `Searched by you: ${v}`, `For ${title(node(s.f.of))}`, true]); render(); },
  findOpen(d) { S.sheet.rows[d.v] = { st: "open" }; render(); toast(`Mockup only: ${d.v} opens in your browser, searching for “${S.sheet.ran}”`); },
  findNo(d) { S.sheet.rows[d.v] = { st: "no" }; render(); },
  findSave(d) {
    const s = S.sheet, w = s.rows[d.v], url = (s.f["url:" + d.v] || "").trim();
    const f = { kind: "account", sub: d.v, of: s.f.of, url, personal: s.f["kind:" + d.v] === "personal", name: url.replace(/[?#].*$/, "").replace(/\/+$/, "").split("/").pop() };
    w.err = !f.name ? "Paste the profile's link or its username." : refused(f);
    if (!w.err) { w.id = storeFound(f); w.st = "saved"; }
    render();
  },
  readDoc() { S.sel = null; S.sheet = { k: "read", step: "pick" }; render(); },
  pickDoc(d) {
    const sheet = (S.sheet = { k: "read", step: "busy", file: d.v }), f = SAMPLES[d.v];
    render();
    setTimeout(() => {
      if (S.sheet !== sheet) return; // closed meanwhile
      sheet.fresh = record([[{ id: f.id, kind: f.kind, name: f.name, isNew: true, from: [["docs", now(), f.facts]] }, f.to[0], f.to[1], f.kind === "doc" ? "guess" : "sure", f.to[2]]]).length > 0;
      if (sheet.fresh) S.log.unshift(["Just now", `Details inside ${f.name}`, f.facts[0].join(" "), true]);
      sheet.step = "done";
      render();
    }, 900);
  },
  fromRead(d) { S.sheet = null; select(d.id); },
};
