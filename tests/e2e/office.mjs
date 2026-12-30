// A made-up office for the tests of Intel: devices, a website, people, accounts and problems.
const H = 3_600_000, now = Date.now(), at = (h) => now - h * H, month = new Date(now).toISOString().slice(0, 7);
let n = 0;
const id = () => `x${String(++n).padStart(15, "0")}`;
const dev = (ip, hostname, kind, vendor, ports = [], more = {}) => ({ id: `dev${ip.split(".")[3]}`, ip, mac: `02:00:00:00:00:${Number(ip.split(".")[3]).toString(16).padStart(2, "0")}`, hostname, kind, vendor, ports, services: [], links: [], firstSeen: at(72), lastSeen: at(2), known: true, ...more });
const src = { id: "src1", at: at(5), name: "https://birchwood.example/team", url: "https://birchwood.example/team", collector: "Website crawl", mode: "active", grade: "B2", copy: "Team", sha256: "00" };
const ent = (key, type, label, facts = {}, more = {}) => ({ id: key, type, label, facts: Object.entries(facts).map(([k, value]) => ({ key: k, value, source: src.id })), verified: true, grade: "B2", confidence: 70, scope: "in", first: month, created: at(5), ...more });
const link = (a, b, label, verified = true) => ({ id: id(), a, b, label, since: month, source: src.id, verified });
const fact = (tool, target, list, more = {}) => ({ id: `${tool}|${target}`, tool, target, at: at(2), list, ...more });
const finding = (key, title, severity, target, source, more = {}) => ({ id: key, title, severity, status: "open", target, detail: `${title}. Others on the network can use it.`, fix: "Change it, then check again.", source, evidence: [], created: at(2), updated: at(2), ...more });

export const office = () => ({
  format: "fluidnettest-workspace",
  version: 1,
  current: "office",
  history: [],
  projects: [{
    format: "fluidnettest", version: 1, name: "Birchwood Dental", client: "Birchwood Dental", kind: "client", view: { id: "office" }, created: new Date(at(80)).toISOString(), modified: new Date(at(1)).toISOString(), hosts: [], notes: [],
    scope: { include: ["10.20.0.0/24", "*.birchwood.example", "birchwood.example"], exclude: [] },
    devices: [
      dev("10.20.0.1", "gateway", "Router or network gear", "NetCo"), dev("10.20.0.10", "files-01", "Server", "Dell", [445, 3389]), dev("10.20.0.12", "backup-nas", "NAS", "Synology", [2375, 5000]),
      dev("10.20.0.21", "reception-pc", "Computer", "HP"), dev("10.20.0.22", "dr-falk-pc", "Computer", "HP"), dev("10.20.0.23", "xray-pc", "Computer", "Dell"), dev("10.20.0.24", "office-laptop", "Computer", "Lenovo"),
      dev("10.20.0.31", "printer-front", "Printer", "Brother", [9100]), dev("10.20.0.41", "cam-entrance", "IP camera", "CamCo", [23, 80]), dev("10.20.0.42", "cam-back", "IP camera", "CamCo", [80]),
      dev("10.20.0.51", "", "Phone or tablet", "Apple", [], { known: false, isNew: true, firstSeen: at(2) }), dev("10.20.0.52", "waiting-tv", "TV or media player", "LG"),
    ],
    toolFacts: [
      fact("net", "10.20.0.1", [["Role", "Way out to the internet"], ["Range", "10.20.0.0/24"]]), fact("net", "203.0.113.20", [["Public address", "Yes"], ["Provider", "Example Fiber"]]),
      fact("scan", "10.20.0.41", [["Open ports", "23 Telnet, 80 HTTP"], ["System", "CamCo 4"]], { checks: [{ id: "port.23", title: "Telnet is open on 10.20.0.41", severity: "high", detail: "Telnet sends passwords in clear text.", fix: "Turn Telnet off." }] }),
      fact("scan", "10.20.0.12", [["Open ports", "2375 Docker, 5000 HTTP"], ["System", "DSM 7.1"]], { was: [["Open ports", "5000 HTTP", at(30)]] }), fact("audit", "10.20.0.12", [["System", "DSM 7.2"], ["Grade", "C"]], { at: at(1) }),
      fact("tls", "birchwood.example", [["Certificate", "abab"], ["Expires", "20 Jan 2027"]]),
    ],
    findings: [finding("f1", "Factory password still works", "critical", "10.20.0.41", "defcreds.default", { evidence: [{ tool: "Default credentials", time: at(2), text: "admin works", sha256: "ab".repeat(32) }] }), finding("f2", "Docker API open without a password", "high", "10.20.0.12", "port.2375"), finding("f3", "Remote Desktop is open", "medium", "10.20.0.10", "port.3389", { gone: at(1) }), finding("f4", "Old certificate", "low", "birchwood.example", "tls.old", { status: "fixed" })],
    intelRoe: { authorizedBy: "Contract 12", basis: "", from: "", to: "2027-06-30", categories: ["infrastructure", "organization", "staffWork"], people: ["Ines Falk", "Mark Ellison", "Priya Nair"], consent: [], retentionDays: 90, inReport: true, redact: false, at: at(80) },
    intelSources: [src], intelLog: [], intelDismissed: [],
    intelEntities: [ent("org", "org", "Birchwood Dental", {}, { sub: "The client" }), ent("falk", "person", "Ines Falk", { Role: "Owner" }, { sub: "Owner", pii: true }), ent("mark", "person", "Mark Ellison", { Role: "Office manager" }, { sub: "Office manager", pii: true }), ent("priya", "person", "Priya Nair", { Role: "Receptionist" }, { sub: "Receptionist", pii: true }), ent("tom", "person", "Tom Reyes", { Role: "Dental assistant" }, { sub: "Dental assistant", pii: true }),
      ent("fb", "account", "https://facebook.com/birchwooddental", {}, {}), ent("fake", "account", "https://facebook.com/birchwoodoffers", {}, {}), ent("em", "email", "m.ellison@birchwood.example"), ent("dom", "domain", "birchwood.example"), ent("portal", "domain", "portal.birchwood.example"), ent("other", "domain", "ortho.example", {}, { scope: "out" }),
      ent("pdf", "doc", "price-list.pdf", { Author: "mellison", Created: "2026-11-18" }), ent("office1", "place", "12 Birch Lane"), ent("cms", "tech", "WordPress 6.4", { "Seen as": "generator tag" })],
    intelLinks: [link("org", "dom", "website"), link("org", "fb", "company page"), link("fake", "org", "uses the name of", false), link("dom", "portal", "subdomain"), link("mark", "em", "work email"), link("pdf", "mark", "author", false), link("org", "office1", "address"), link("dom", "cms", "runs"), link("portal", "other", "also names", false), link("dom", "pdf", "hosts")],
    traffic: [{ id: "beacon|10.20.0.42", kind: "beacon", who: "10.20.0.42", peer: "198.51.100.9", sev: "medium", title: "Steady check-ins with an outside address", why: "It contacts the same address every 60 seconds.", maybe: "Many cameras do this for their app.", fix: "Check what the address is.", at: at(1), first: at(1), packets: [[at(1), "TCP", "10.20.0.42 > 198.51.100.9"]], state: "open" }],
  }],
});
