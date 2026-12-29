"use strict";
// How sure we are, in plain words. A person or a file is never "assumed": single statements about them
// are, such as who wrote a file. This lists those statements, asks about them and groups them by area.

const isFile = (n) => ["doc", "photo", "message"].includes(n.kind);
const AREAS = [["people", "person", "People", "Who works there and who they answer to"], ["net", "network", "Network", "Devices and what they connect to"], ["web", "globe", "Websites", "Domains, servers and technology"], ["social", "account", "Accounts and email", "Company pages, profiles and addresses"], ["files", "doc", "Files", "Documents, photos and emails"], ["company", "org", "Company", "Owners, offices and vehicles"]];
const areaOf = (n) => (isFile(n) ? "files" : layerOf(n) === "note" ? "" : layerOf(n));
const areaName = (id) => AREAS.find((a) => a[0] === id)[2];

/** Questions, by what the line means. */
const ASK = {
  "Written by": (a, b) => `Did ${b} write ${a}?`, "Probably uses": (a, b) => `Does ${a} use ${b}?`, Uses: (a, b) => `Does ${a} use ${b}?`, Owns: (a, b) => `Does ${a} own ${b}?`,
  "Uses the name of": (a, b) => `Is “${a}” posing as ${b}?`, "Work profile": (a, b, y) => `Is this ${(y.sub || "online").split(",")[0]} profile ${a}'s?`, "Posts on": (a, b) => `Does ${a} post as ${b}?`, "Same certificate": (a, b) => `Does ${b} also belong to the client?`,
};
/** Every assumption still open: { id, area, q, why, xs, ids }. Devices with the same guess are one question. */
function openClaims() {
  const out = [], nets = new Map(), skip = (id) => D.dismissed.includes("q:" + id);
  for (const n of D.nodes) {
    if (n.how !== "guess" || !node(n.via)) continue;
    if (n.kind === "person") out.push({ id: "t:" + n.id, area: "people", q: `Does ${title(n)} report to ${title(node(n.via))}?`, why: n.own ? "You marked this as assumed." : "Guessed from their job titles.", xs: [n], ids: [n.id, n.via] });
    else nets.set(n.via, [...(nets.get(n.via) || []), n]);
  }
  for (const l of D.links) {
    if (l.how !== "guess") continue;
    const a = node(l.a), b = node(l.b), any = (f) => f(a) || f(b);
    if (!a || !b) continue;
    out.push({ id: l.id, area: any(isFile) ? "files" : any((x) => areaOf(x) === "social") ? "social" : any((x) => x.kind === "person") ? "people" : any((x) => areaOf(x) === "company") ? "company" : any((x) => areaOf(x) === "web") ? "web" : "net", q: ASK[l.label]?.(title(a), title(b), b) || `Is ${title(a)} connected to ${title(b)}? (${l.label})`, why: l.why || "Worked out from other facts.", xs: [l], ids: [a.id, b.id] });
  }
  for (const [via, xs] of nets) out.push({ id: "n:" + via, area: "net", q: xs.length > 1 ? `Do these ${xs.length} devices connect straight to ${title(node(via))}?` : `Does ${title(xs[0])} connect straight to ${title(node(via))}?`, why: "They answer on the same network, but a scan can't see the cable or Wi‑Fi in between.", list: xs.length > 1 ? xs.map((x) => title(x)).join(", ") : "", xs, ids: [...xs.map((x) => x.id), via] });
  return out.filter((c) => !skip(c.id));
}
const claimsFor = (id) => openClaims().filter((c) => c.ids.includes(id) && !(c.id.startsWith("n:") && c.id === "n:" + id));

function claimCard(c) {
  const net = c.id.startsWith("n:"), ns = net ? [c.xs[0], node(c.id.slice(2))] : c.ids.map(node);
  return `<div class="card claim"><div class="claim-h"><span class="pair">${ns.map((n) => avatar(n, 36)).join("")}</span><div class="grow"><strong>${esc(c.q)}</strong><span class="muted small">${esc(c.why)}</span>${c.list ? `<span class="muted small">${esc(c.list)}</span>` : ""}</div></div>
    <div class="row-btns"><button class="btn sm primary" data-act="claimYes" data-id="${esc(c.id)}">${ic("check")} Yes</button>${net ? `<button class="btn sm" data-act="claimMap" data-id="${esc(c.xs[0].id)}">No, fix it on the map</button>` : `<button class="btn sm" data-act="claimNo" data-id="${esc(c.id)}">No</button>`}<button class="btn sm plain" data-act="claimSkip" data-id="${esc(c.id)}">Not sure</button></div></div>`;
}
const MEANING = `<div class="card meaning"><div><span class="how sure">Confirmed</span><p>Something shows it directly, such as the team page naming someone's boss, or you said so.</p></div><div><span class="how guess">Assumed</span><p>The app worked it out from a clue, such as a file's author “mellison” looking like Mara Ellison. It could be wrong.</p></div></div>`;
/** To check: every assumption as a yes or no question, by area. */
function checkPage(s) {
  const all = openClaims(), of = s.of && node(s.of), cs = of ? claimsFor(s.of) : all;
  return fullPage("To check", `<div class="head"><div class="titles"><h1>${cs.length ? `${cs.length} thing${cs.length === 1 ? "" : "s"} to check` : "Nothing left to check"}</h1><span class="muted">${of ? `About ${esc(title(of))}. ` : ""}People, files and devices themselves are real finds. Only how they're connected can be assumed.</span></div></div>${MEANING}
    ${AREAS.map(([id, , l]) => { const x = cs.filter((c) => c.area === id); return x.length ? `<h2>${l}</h2><div class="claims">${x.map(claimCard).join("")}</div>` : ""; }).join("")}
    ${of && all.length > cs.length ? `<button class="btn" data-act="check">See all ${all.length}</button>` : ""}${cs.length ? "" : `<div class="row-btns"><button class="btn primary" data-act="closeSheet">Done</button></div>`}`);
}

/** The first thing you see in Everything: six areas, what needs fixing and what needs checking. */
function homeHtml() {
  const all = listed(), cs = openClaims(), bad = all.flatMap((n) => probs(n).map((p) => [n, p])).sort((a, b) => SEV.indexOf(a[1][0]) - SEV.indexOf(b[1][0]));
  return `<h2>The full picture</h2><div class="areas">${AREAS.map(([id, icon, l, d]) => {
    const ns = all.filter((n) => areaOf(n) === id), p = ns.reduce((k, n) => k + probs(n).length, 0), q = cs.filter((c) => c.area === id).length;
    const first = id === "people" ? ns : [...ns].sort((a, b) => !!probs(b).length - !!probs(a).length);
    return `<button class="card area" data-act="set" data-k="filter" data-v="${id}"><span class="area-t"><span class="ticon">${ic(icon)}</span><strong class="grow">${l}</strong><b>${ns.length}</b>${ic("chevronRight")}</span><span class="stack">${first.slice(0, 5).map((n) => avatar(n, 30)).join("")}${ns.length > 5 ? `<i>+${ns.length - 5}</i>` : ""}</span><span class="muted small">${ns.length ? d : "Nothing yet"}</span><span class="area-b">${p ? `<span class="badge sev-${worstOf(ns)}">${p} problem${p > 1 ? "s" : ""}</span>` : ""}${q ? `<span class="tocheck">${q} to check</span>` : ""}${!p && !q && ns.length ? `<span class="allgood">${ic("check")} All confirmed</span>` : ""}</span></button>`;
  }).join("")}</div>
    <div class="homecols"><section><div class="sec-head"><h2>Fix first</h2><button class="link small" data-act="tab" data-v="findings">All ${bad.length}</button></div><div class="card flush">${bad.slice(0, 4).map(([n, p]) => `<button class="list-row" data-act="toFinding" data-id="${probKey(n, n.problems.indexOf(p))}">${avatar(n, 36)}<span class="txt"><strong>${esc(p[1])}</strong><span class="sub">${esc(title(n))}</span></span><span class="badge sev-${p[0]}">${p[0]}</span></button>`).join("") || `<div class="fact">No problems found</div>`}</div></section>
    <section><div class="sec-head"><h2>To check</h2>${cs.length ? `<button class="link small" data-act="check">All ${cs.length}</button>` : ""}</div><div class="card flush">${cs.slice(0, 4).map((c) => `<button class="list-row" data-act="check">${avatar(node(c.ids[0]), 36)}<span class="txt"><strong>${esc(c.q)}</strong><span class="sub">${esc(c.why)}</span></span>${ic("chevronRight")}</button>`).join("") || `<div class="fact">Everything is confirmed</div>`}</div></section></div>`;
}
const SEV = ["critical", "high", "medium", "low"];
const worstOf = (ns) => SEV.find((s) => ns.some((n) => worst(n) === s));

/** Connections of one item, by area, each saying how we know. */
function relHtml(n) {
  const rows = [];
  if (n.kind === "person") {
    if (node(n.via)) rows.push({ x: node(n.via), l: "Reports to", how: n.how, own: n.own, why: n.own ? "" : n.why || "Guessed from their job titles.", sel: "t:" + n.id });
    for (const k of D.nodes.filter((x) => x.via === n.id && x.kind === "person")) rows.push({ x: k, l: "Manages", how: k.how, own: k.own, why: k.own ? "" : k.why || "Guessed from their job titles.", sel: "t:" + k.id });
  }
  for (const k of D.links) if (k.a === n.id || k.b === n.id) { const x = node(k.a === n.id ? k.b : k.a); if (x) rows.push({ x, l: k.a === n.id ? k.label : BACK[k.label] || `${k.label} (from there)`, how: k.how, own: k.own, why: k.own ? "" : k.why, sel: k.id }); }
  return AREAS.map(([id, , l]) => { const r = rows.filter((x) => areaOf(x.x) === id); return r.length ? `<section class="ds"><h3>${l}</h3><div class="card flush">${r.map((y) => `<button class="list-row slim rel" data-act="sel" data-id="${S.locked ? y.x.id : y.sel}">${avatar(y.x, 30)}<span class="txt"><strong>${esc(title(y.x))}</strong><span class="sub">${esc(y.l)}</span><span class="sub why">${howChip(y)}${y.why ? `<span>${esc(y.why)}</span>` : ""}</span></span>${ic("chevronRight")}</button>`).join("")}</div></section>` : ""; }).join("");
}
/** The same line, read from its other end. */
const BACK = { "Written by": "Wrote", "Made on": "Made here", "Probably uses": "Probably used by", Uses: "Used by", Owns: "Owned by", "Owner of": "Owner", "Director of": "Director", Office: "Office of", "Company page": "Company page of", "Work profile": "Work profile of", "Personal account": "Personal account of", "Contact address": "Contact address of", "Uses the name of": "Name used by", "Posts on": "Posted on by", "Points to": "Pointed to by", "Served by": "Serves", "Name in": "Part of", "Mail goes to": "Handles mail for", "Built with": "Used by", "Same certificate": "Same certificate as", "Taken at": "Photo taken here", "Sent to": "Received", Connected: "Connected", "Looks after": "Looked after by", "Can sign in to": "Can sign in", "Admin of": "Admin", "Can post on": "Can post here" };

const popSheet = () => { const b = S.sheet?.back; if (b) S.sel = b.id || null; S.sheet = b || null; };
const backHere = () => (S.sheet?.k === "item" ? { k: "item", id: S.sel, back: S.sheet.back } : S.sheet && ["find", "check"].includes(S.sheet.k) ? S.sheet : null);
const FACT_ACT = {
  check(d) { S.sheet = { k: "check", of: d.id || "", back: backHere()?.k === "item" ? backHere() : null }; render(); },
  claimYes(d) { const c = openClaims().find((x) => x.id === d.id); change(() => c.xs.forEach((x) => { keepAuto(x); x.how = "sure"; }), "Confirmed by you"); },
  claimNo(d) { const c = openClaims().find((x) => x.id === d.id), x = c.xs[0]; change(() => { if (x.a) D.links = D.links.filter((l) => l !== x); else { keepAuto(x); x.via = undefined; if (!arr()) S.view = null; } }, "Removed that connection"); },
  claimSkip(d) { change(() => D.dismissed.push("q:" + d.id), "Left as assumed"); },
  claimMap(d) { S.sheet = null; ACT.onMap(d); },
  bigger() { S.sheet = { k: "item" }; render(); },
};
