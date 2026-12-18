"use strict";
// FluidNettest Intel mockup: the OSINT and intelligence workspace inside a project.
// It only simulates the app. Every company, person, address, plate and result below is made up
// (example domains, documentation IP ranges). Not app code, never shipped. See mockups/README.md.

const ICONS = {
  search: "M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5L20 20",
  close: "M6 6l12 12M18 6L6 18",
  layers: "M12 4l8.5 4.5L12 13 3.5 8.5zM3.5 12.5L12 17l8.5-4.5M3.5 16.5L12 21l8.5-4.5",
  radar: "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 7.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM12 12l5.5-5.5",
  packet: "M4 7l8-3.5L20 7v10l-8 3.5L4 17zM4 7l8 3.5L20 7M12 10.5v10",
  grid: "M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z",
  warning: "M12 4l9 16H3zM12 10v4.5M12 17.3v.2",
  gear: "M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM12 3l1.4 2.3 2.6-.6.6 2.6L19 8.6l-1 2.4 1 2.4-2.4 1.3-.6 2.6-2.6-.6L12 21l-1.4-2.3-2.6.6-.6-2.6L5 15.4l1-2.4-1-2.4 2.4-1.3.6-2.6 2.6.6z",
  graph: "M6 6.5a2 2 0 1 1 0 .1zM18 5a2 2 0 1 1 0 .1zM12 13a2.5 2.5 0 1 1 0 .1zM5.5 19a2 2 0 1 1 0 .1zM18.5 18.5a2 2 0 1 1 0 .1zM7.5 7.5l3 4M16.5 6.5l-3 5M10 14.5l-3 3.2M14 14.5l3 2.8",
  list: "M8.5 6.5h11M8.5 12h11M8.5 17.5h11M4.5 6.5h.2M4.5 12h.2M4.5 17.5h.2",
  play: "M8 5.5v13l10.5-6.5z",
  clock: "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 7.5V12l3 2",
  bulb: "M9 18h6M10 21h4M12 3a6 6 0 0 1 3.5 10.9c-.6.5-1 1.2-1 2V16h-5v-.1c0-.8-.4-1.5-1-2A6 6 0 0 1 12 3z",
  shield: "M12 3.5l7.5 3v5.5c0 4.5-3.2 7.6-7.5 8.5-4.3-.9-7.5-4-7.5-8.5V6.5z",
  check: "M5 12.5l4.5 4.5L19 7.5",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  fit: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5",
  chevronRight: "M9.5 6l6 6-6 6",
  chevronLeft: "M14.5 6l-6 6 6 6",
  info: "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 11v5.5M12 7.6v.2",
  doc: "M6 3.5h8l4 4v13H6zM14 3.5v4h4",
  upload: "M12 15V4M7.5 8.5L12 4l4.5 4.5M5 19.5h14",
  download: "M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14",
  lock: "M6.5 11h11v9h-11zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  sparkle: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z",
  merge: "M6 4v5a4 4 0 0 0 4 4h8M6 20v-5M14.5 9.5L18 13l-3.5 3.5",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  ban: "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM6 6l12 12",
  history: "M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5v3.7h3.7M12 8v4.5l3 1.8",
  edit: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  eye: "M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z",
  // entity types
  org: "M4 20.5V8l8-4.5L20 8v12.5M4 20.5h16M9 20.5v-5h6v5M8 10h.2M12 10h.2M16 10h.2",
  person: "M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4.5 20.5c1-3.6 4-5.5 7.5-5.5s6.5 1.9 7.5 5.5",
  account: "M4 5h16v14H4zM9 10a2 2 0 1 1 0 .1zM6.5 16c.6-1.6 1.4-2.4 2.5-2.4s1.9.8 2.5 2.4M14 10h3.5M14 13h3.5",
  email: "M3.5 6.5h17v11h-17zM3.5 7l8.5 6.5L20.5 7",
  domain: "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM3.5 12h17M12 3.5c2.6 2.3 3.6 5.3 3.6 8.5s-1 6.2-3.6 8.5c-2.6-2.3-3.6-5.3-3.6-8.5s1-6.2 3.6-8.5z",
  ip: "M4 4.5h16v6H4zM4 13.5h16v6H4zM7.5 7.5h.2M7.5 16.5h.2M11 7.5h6M11 16.5h6",
  cert: "M5 4h14v11H5zM8 8h8M8 11h5M14 15l-1.5 5 2.5-1.5 2.5 1.5L16 15",
  vehicle: "M3.5 15.5V11l2-4.5h10l3.5 4.5h1.5v4.5zM7 18a1.8 1.8 0 1 1 0-.1zM17 18a1.8 1.8 0 1 1 0-.1zM5.5 11h13",
  interest: "M4 19.5h16M6 16.5v-5M10 16.5v-8M14 16.5v-6M18 16.5v-10",
  doc2: "M6 3.5h8l4 4v13H6zM14 3.5v4h4M9 12h6M9 15.5h6",
  place: "M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11zM12 7.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z",
  tech: "M8 8h8v8H8zM10 4v4M14 4v4M10 16v4M14 16v4M4 10h4M4 14h4M16 10h4M16 14h4",
  exposure: "M12 3.5l7.5 3v5.5c0 4.5-3.2 7.6-7.5 8.5-4.3-.9-7.5-4-7.5-8.5V6.5zM12 9v4M12 15.8v.2",
};
const ic = (n, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n] || ICONS.info}"/></svg>`;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/* ------------------------------------------------------------------ Made-up data */

const TYPES = {
  org: ["Organization", "org"], person: ["Person", "person"], account: ["Online account", "account"], email: ["Email address", "email"],
  domain: ["Domain", "domain"], ip: ["IP address", "ip"], cert: ["Certificate", "cert"], vehicle: ["Vehicle", "vehicle"],
  interest: ["Financial interest", "interest"], doc: ["Document", "doc2"], place: ["Place", "place"], tech: ["Technology", "tech"], exposure: ["Exposure", "exposure"],
};

const PROJECT = {
  name: "Birchwood Dental", client: "Birchwood Dental Group",
  scope: ["10.20.0.0/24", "*.birchwood-dental.example"], exclude: [],
  auth: { by: "Theo Lindqvist, practice owner", doc: "Statement of work BD-2026-11, section 4 (OSINT and social engineering)", from: "1 Dec 2026", to: "31 Jan 2027" },
};

// Provenance: where each fact came from. Grades use the Admiralty system: source reliability A to F,
// information credibility 1 to 6.
const SOURCES = {
  S1: { name: "DNS records for birchwood-dental.example", collector: "DNS", mode: "passive", at: "15 Dec 2026 09:02", sha: "a3f9e1c07b52d4e8", grade: "A1", url: "dns://birchwood-dental.example" },
  S2: { name: "Certificate transparency logs", collector: "Certificate transparency", mode: "passive", at: "15 Dec 2026 09:03", sha: "71bd0e44c9a2f316", grade: "A1", url: "ct-log query: %.birchwood-dental.example" },
  S3: { name: "RDAP record for birchwood-dental.example", collector: "RDAP", mode: "passive", at: "15 Dec 2026 09:03", sha: "0c6e2f9ab18d7745", grade: "A2", url: "rdap: domain/birchwood-dental.example" },
  S4: { name: "Company website, About us and Team pages", collector: "Website crawl", mode: "active", at: "15 Dec 2026 09:11", sha: "d2e81a0f5c3b9674", grade: "B2", url: "https://www.birchwood-dental.example/about/team" },
  S5: { name: "Company registry filing, annual return 2024 (PDF)", collector: "Manual import", mode: "manual", at: "15 Dec 2026 10:40", sha: "5f0a93c7e2d16b48", grade: "A1", url: "registry.example/filings/BH-0042-2024.pdf" },
  S6: { name: "Professional profile of Mara Okafor (screenshot)", collector: "Manual capture", mode: "manual", at: "15 Dec 2026 11:05", sha: "9b4c27e0d1a85f63", grade: "B2", url: "profiles.example/in/mara-okafor" },
  S7: { name: "Public code host account @mokafor-dev", collector: "Code hosting", mode: "passive", at: "15 Dec 2026 11:20", sha: "e7a1d45b0c93f282", grade: "C3", url: "code.example/mokafor-dev" },
  S8: { name: "Breach exposure service, domain search", collector: "Breach exposure", mode: "passive", at: "15 Dec 2026 11:31", sha: "4c8f12a9e6b07d35", grade: "B2", url: "breach-api: domain birchwood-dental.example" },
  S9: { name: "Metadata of new-patient-form.pdf", collector: "Document metadata", mode: "active", at: "15 Dec 2026 09:14", sha: "b05e9d3a7f21c468", grade: "A1", url: "https://www.birchwood-dental.example/forms/new-patient-form.pdf" },
  S10: { name: "Photo on the company's public social page (image analysis: text in image)", collector: "Manual capture + image analysis", mode: "manual", at: "16 Dec 2026 14:22", sha: "36d7f0b1e9c4a852", grade: "B2", url: "social.example/birchwooddental/photos/1182" },
  S11: { name: "Professional profile of Jonas Weber (screenshot)", collector: "Manual capture", mode: "manual", at: "16 Dec 2026 14:40", sha: "8e2a6c19f4d07b53", grade: "B2", url: "profiles.example/in/jonas-weber-it" },
  S12: { name: "TLS check on portal.birchwood-dental.example:443", collector: "TLS (in scope)", mode: "active", at: "15 Dec 2026 09:06", sha: "f1c3b8e72a0d6945", grade: "A1", url: "tls://portal.birchwood-dental.example:443" },
  S13: { name: "TXT record copperline-verify=… on birchwood-dental.example", collector: "DNS", mode: "passive", at: "15 Dec 2026 09:02", sha: "2d9e4f6a1b8c0375", grade: "A3", url: "dns://birchwood-dental.example TXT" },
};

// scope: in (domain/IP scope), passive (found from an in-scope name; passive collection only),
// out (outside scope: saved as a lead, nothing collected), pin (person in the RoE's people rules),
// pout (person not covered: name only).
let ENTS = [
  { id: "org1", t: "org", label: "Birchwood Dental Group", sub: "The client", conf: ["A1", 97], ver: true, scope: "in", first: "2019-03", x: 470, y: 300,
    attrs: [["Legal name", "Birchwood Dental Group Ltd", "S5"], ["Website", "www.birchwood-dental.example", "S4"], ["Staff listed", "6 on the Team page", "S4"], ["Parent", "Birchwood Holdings Ltd", "S5"]] },
  { id: "org2", t: "org", label: "Birchwood Holdings Ltd", sub: "Parent company", conf: ["A1", 95], ver: true, scope: "in", first: "2019-01", x: 300, y: 470,
    attrs: [["Registry no.", "BH-0042", "S5"], ["Directors", "Theo Lindqvist", "S5"], ["Owns", "Birchwood Dental Group Ltd (100%)", "S5"]] },
  { id: "org3", t: "org", label: "Copperline IT", sub: "Likely IT provider", conf: ["B3", 62], ver: false, scope: "out", first: "2023-07", x: 760, y: 150,
    attrs: [["Seen as", "copperline-verify= TXT record on the client's domain", "S13"], ["Employs", "Jonas Weber since Jul 2023", "S11"]] },
  { id: "dom1", t: "domain", label: "birchwood-dental.example", sub: "Main domain", conf: ["A1", 99], ver: true, scope: "in", first: "2019-03", x: 620, y: 300,
    attrs: [["Registrar", "Example Registrar Inc.", "S3"], ["Created", "12 Mar 2019", "S3"], ["Tech contact", "Jonas Weber (j.weber@birchwood-dental.example)", "S3"], ["MX", "Microsoft 365", "S1"], ["DMARC", "p=none", "S1"]] },
  { id: "dom2", t: "domain", label: "www.birchwood-dental.example", sub: "Website", conf: ["A1", 99], ver: true, scope: "in", first: "2019-04", x: 760, y: 420,
    attrs: [["A", "10.20.0.12 (via proxy)", "S1"], ["Runs", "WordPress 6.2", "S4"]] },
  { id: "dom3", t: "domain", label: "portal.birchwood-dental.example", sub: "Patient portal", conf: ["A1", 99], ver: true, scope: "in", first: "2024-02", x: 770, y: 255,
    attrs: [["First seen", "Certificate logged 2 Feb 2024", "S2"], ["A", "203.0.113.40", "S1"], ["TLS", "TLS 1.2 and 1.3, valid to 2 Feb 2027", "S12"]] },
  { id: "dom5", t: "domain", label: "birchwood-smiles.example", sub: "Old brand? Outside scope", conf: ["B3", 55], ver: false, scope: "out", first: "2024-02", x: 930, y: 170,
    attrs: [["Seen as", "Extra name on the portal's certificate", "S2"]] },
  { id: "ip1", t: "ip", label: "203.0.113.40", sub: "Portal host", conf: ["A1", 98], ver: true, scope: "passive", first: "2024-02", x: 920, y: 300,
    attrs: [["Network", "203.0.113.0/24, Example Hosting", "S1"], ["Reverse DNS", "vm-40.hosting.example", "S1"]] },
  { id: "cert1", t: "cert", label: "Certificate for portal", sub: "Names 2 domains", conf: ["A1", 99], ver: true, scope: "in", first: "2024-02", x: 880, y: 70,
    attrs: [["Names", "portal.birchwood-dental.example, birchwood-smiles.example", "S2"], ["Issuer", "Example CA R3", "S12"], ["Valid", "2 Nov 2026 to 2 Feb 2027", "S12"]] },
  { id: "tech1", t: "tech", label: "Microsoft 365", sub: "Mail and sign-in", conf: ["A2", 92], ver: true, scope: "in", first: "2020-06", x: 610, y: 470,
    attrs: [["Seen as", "MX record and SPF include", "S1"]] },
  { id: "tech2", t: "tech", label: "WordPress 6.2", sub: "Out of date", conf: ["A2", 90], ver: true, scope: "in", first: "2023-03", x: 900, y: 470,
    attrs: [["Seen as", "Generator tag on the home page", "S4"]] },
  { id: "p1", t: "person", label: "Mara Okafor", sub: "IT manager", conf: ["B2", 90], ver: true, scope: "pin", first: "2022-05", pii: true, x: 320, y: 170,
    attrs: [["Role", "IT manager since May 2022", "S4"], ["Work email", "m.okafor@birchwood-dental.example", "S4"], ["Profile", "Professional network, lists the same role", "S6"]] },
  { id: "p2", t: "person", label: "Theo Lindqvist", sub: "Practice owner", conf: ["A1", 96], ver: true, scope: "pin", first: "2019-01", pii: true, x: 230, y: 330,
    attrs: [["Role", "Practice owner, signs the SOW", "S4"], ["Director", "Birchwood Holdings Ltd since Jan 2019", "S5"]] },
  { id: "p3", t: "person", label: "Jonas Weber", sub: "Former IT contractor", conf: ["B2", 84], ver: true, scope: "pin", first: "2021-01", pii: true, x: 610, y: 120,
    attrs: [["Role", "IT contractor for Birchwood, Jan 2021 to Jun 2023", "S11"], ["Now", "Copperline IT, since Jul 2023", "S11"], ["Still listed", "Technical contact on the domain", "S3"]] },
  { id: "p4", t: "person", label: "Jun Park", sub: "Front desk · name only", conf: ["B2", 80], ver: true, scope: "pout", first: "2024-09", pii: true, x: 380, y: 430,
    attrs: [["Role", "Front desk (Team page)", "S4"]] },
  { id: "p5", t: "person", label: "mokafor", sub: "Document author", conf: ["A1", 90], ver: true, scope: "pin", first: "2025-03", pii: true, x: 150, y: 120,
    attrs: [["Seen as", "Author field of new-patient-form.pdf", "S9"]] },
  { id: "em1", t: "email", label: "m.okafor@birchwood-dental.example", sub: "Work email", conf: ["A1", 95], ver: true, scope: "in", first: "2022-05", x: 350, y: 60,
    attrs: [["Seen on", "Team page", "S4"], ["Pattern", "first initial.lastname", "S4"]] },
  { id: "em2", t: "email", label: "t.lindqvist@birchwood-dental.example", sub: "From the email pattern", conf: ["C3", 70], ver: false, scope: "in", first: "2026-12", x: 90, y: 330,
    attrs: [["Inferred from", "Pattern first initial.lastname, seen on 2 known addresses", "S4"]] },
  { id: "acc1", t: "account", label: "@mokafor-dev", sub: "Code host account", conf: ["C3", 58], ver: false, scope: "pin", first: "2021-08", pii: true, x: 170, y: 230,
    attrs: [["Bio", "IT in a dental practice", "S7"], ["Public repos", "3 (scripts, dotfiles, a printer config)", "S7"]] },
  { id: "acc2", t: "account", label: "Mara's professional profile", sub: "Work profile", conf: ["B2", 88], ver: true, scope: "pin", first: "2022-05", pii: true, x: 480, y: 70,
    attrs: [["Lists", "IT manager at Birchwood Dental Group", "S6"]] },
  { id: "exp1", t: "exposure", label: "Email in a 2023 breach", sub: "Quillforum dataset", conf: ["B2", 85], ver: true, scope: "in", first: "2023-04", x: 470, y: 160,
    attrs: [["Address", "m.okafor@birchwood-dental.example", "S8"], ["Exposed", "Email, username, bcrypt password hash", "S8"], ["Note", "No password values are fetched or stored", "S8"]] },
  { id: "doc1", t: "doc", label: "new-patient-form.pdf", sub: "Leaks a username", conf: ["A1", 99], ver: true, scope: "in", first: "2025-03", x: 960, y: 560,
    attrs: [["Author", "mokafor", "S9"], ["Made with", "Word 2016", "S9"], ["Created", "4 Mar 2025", "S9"]] },
  { id: "veh1", t: "vehicle", label: "Company van BD-482-K", sub: "Owned by the client", conf: ["B2", 74], ver: true, scope: "in", first: "2025-06", x: 470, y: 580,
    attrs: [["Plate", "BD-482-K (read from a photo)", "S10"], ["Livery", "Birchwood Dental logo", "S10"], ["Use", "Physical assessment: parking and deliveries", "S10"]] },
  { id: "int1", t: "interest", label: "60% of Birchwood Holdings", sub: "Public filing", conf: ["A1", 95], ver: true, scope: "in", first: "2019-01", pii: true, x: 120, y: 470,
    attrs: [["Holder", "Theo Lindqvist", "S5"], ["Interest", "60% of shares, director", "S5"]] },
  { id: "place1", t: "place", label: "Main office", sub: "12 Example Road", conf: ["A1", 95], ver: true, scope: "in", first: "2019-03", x: 640, y: 580,
    attrs: [["Address", "12 Example Road, Sampletown", "S4"], ["Also in", "Registry filing", "S5"]] },
];

// [from, to, label, verified, sinceMonth, untilMonth, source, conflict]
let EDGES = [
  ["org1", "dom1", "owns", true, "2019-03", null, "S3"],
  ["dom1", "dom2", "subdomain", true, "2019-04", null, "S1"],
  ["dom1", "dom3", "subdomain", true, "2024-02", null, "S2"],
  ["dom3", "ip1", "resolves to", true, "2024-02", null, "S1"],
  ["dom3", "cert1", "presents", true, "2024-02", null, "S12"],
  ["cert1", "dom5", "also names", true, "2024-02", null, "S2"],
  ["dom5", "org1", "old brand?", false, "2024-02", null, "S2"],
  ["dom1", "tech1", "mail", true, "2020-06", null, "S1"],
  ["dom2", "tech2", "runs", true, "2023-03", null, "S4"],
  ["dom2", "doc1", "hosts", true, "2025-03", null, "S9"],
  ["org1", "p1", "IT manager", true, "2022-05", null, "S4"],
  ["org1", "p2", "owner", true, "2019-01", null, "S4"],
  ["org1", "p4", "front desk", true, "2024-09", null, "S4"],
  ["org1", "p3", "contractor", true, "2021-01", "2023-06", "S11"],
  ["p3", "dom1", "tech contact", true, "2021-02", null, "S3", true],
  ["p3", "org3", "works at", true, "2023-07", null, "S11"],
  ["org1", "org3", "IT provider?", false, "2023-07", null, "S13"],
  ["p1", "em1", "uses", true, "2022-05", null, "S4"],
  ["p2", "em2", "probably uses", false, "2026-12", null, "S4"],
  ["p1", "acc1", "same username?", false, "2021-08", null, "S7"],
  ["p1", "acc2", "profile", true, "2022-05", null, "S6"],
  ["em1", "exp1", "found in", true, "2023-04", null, "S8"],
  ["doc1", "p5", "author", true, "2025-03", null, "S9"],
  ["org1", "veh1", "owns", true, "2025-06", null, "S10"],
  ["p2", "int1", "holds", true, "2019-01", null, "S5"],
  ["int1", "org2", "in", true, "2019-01", null, "S5"],
  ["org2", "org1", "parent of", true, "2019-03", null, "S5"],
  ["org1", "place1", "based at", true, "2019-03", null, "S4"],
];

const DUPES = [
  { a: "p1", b: "p5", score: 86, why: ["Username mokafor matches her email m.okafor", "Same employer's website hosts the document", "No conflicting facts"] },
  { a: "p1", b: "acc1", score: 58, why: ["Username mokafor-dev", "Bio says IT in a dental practice", "No email or photo in common"], link: true },
];

const COLLECTORS = [
  { id: "dns", name: "DNS records", text: "A, AAAA, MX, TXT, NS, CAA, SPF and DMARC for in-scope names", mode: "passive", tech: "T1590.002", status: "ready" },
  { id: "ct", name: "Certificate transparency", text: "Names on public certificates, which finds subdomains and other domains", mode: "passive", tech: "T1596.003", status: "ready" },
  { id: "rdap", name: "RDAP and Whois", text: "Registrar, dates and contacts for domains and IP networks", mode: "passive", tech: "T1596.002", status: "ready" },
  { id: "sub", name: "Subdomain guessing", text: "Tries common names against the client's DNS servers", mode: "active", tech: "T1590.002", status: "ready" },
  { id: "web", name: "Website crawl", text: "Team pages, contacts, technologies and linked files on in-scope sites", mode: "active", tech: "T1594", status: "ready" },
  { id: "meta", name: "Document metadata", text: "Authors, usernames, software and dates in PDFs and Office files", mode: "passive", tech: "T1591.002", status: "ready" },
  { id: "pattern", name: "Email pattern", text: "Works out the address format from known addresses; results are marked inferred", mode: "passive", tech: "T1589.002", status: "ready" },
  { id: "breach", name: "Breach exposure", text: "Which in-scope addresses appear in known breaches. Never fetches passwords", mode: "passive", tech: "T1589.001", status: "key" },
  { id: "code", name: "Code hosting", text: "Public repositories and accounts that mention in-scope domains", mode: "passive", tech: "T1593.003", status: "ready" },
  { id: "registry", name: "Company registry", text: "Import filings: directors, owners, addresses, holdings", mode: "manual", tech: "T1591", status: "ready" },
  { id: "capture", name: "Manual capture", text: "Save a page you looked at yourself: URL, text and screenshot, hashed on save", mode: "manual", tech: "T1593.001", status: "ready" },
  { id: "image", name: "Image analysis", text: "Text in images (signs, badges, plates) and photo metadata, on this device", mode: "passive", tech: "T1592", status: "ready" },
  { id: "personal", name: "Personal accounts of staff", text: "Off: the rules of engagement don't allow personal (non-work) accounts", mode: "manual", tech: "T1593.001", status: "roe" },
];

const PLAYBOOKS = [
  { id: "foot", name: "Domain footprint", text: "DNS, certificates, RDAP, subdomains, TLS on what's found", icon: "domain",
    steps: [["DNS records for birchwood-dental.example", "done", "14 records, 1 new TXT"], ["Certificate transparency", "done", "2 names, 1 new"], ["birchwood-smiles.example", "skip", "Outside scope: saved as a lead, nothing collected"], ["RDAP for 2 domains", "done", "Tech contact unchanged"], ["Subdomain guessing", "done", "No new names"], ["TLS on portal.birchwood-dental.example", "done", "Valid to 2 Feb 2027"], ["Ports on 203.0.113.40", "skip", "Not in the IP scope: active checks need it added"]] },
  { id: "people", name: "Staff and roles (work)", text: "Team pages, email pattern, document authors, work profiles", icon: "person",
    steps: [["Website crawl: Team and Contact pages", "done", "6 people, 2 addresses"], ["Email pattern", "done", "first initial.lastname (2 of 2 known addresses)"], ["Document metadata on linked files", "done", "1 username"], ["Jun Park", "skip", "Not covered by the people rules: name only"], ["Work profiles", "wait", "Manual: capture them yourself"]] },
  { id: "exposure", name: "Exposure review", text: "Breaches, code leaks and file metadata for the client's domains", icon: "exposure",
    steps: [["Breach exposure for birchwood-dental.example", "done", "1 address in 1 breach"], ["Code hosting search", "done", "1 account, 0 secrets in public code"], ["Document metadata", "done", "1 file leaks a username"]] },
  { id: "phys", name: "Physical assessment prep", text: "Offices, company vehicles, badges and signs in public photos", icon: "vehicle",
    steps: [["Addresses from registry and website", "done", "1 office"], ["Image analysis on captured photos", "done", "1 plate, 1 sign"], ["Personal vehicles of staff", "skip", "Not allowed by the rules of engagement"]] },
];

const ATTCK = [
  ["T1589.001", "Credentials", ["exp1"]], ["T1589.002", "Email addresses", ["em1", "em2"]], ["T1589.003", "Employee names", ["p1", "p2", "p3", "p4"]],
  ["T1590.002", "DNS", ["dom1", "dom2", "dom3"]], ["T1591.002", "Business relationships", ["org2", "org3"]], ["T1591.004", "Identify roles", ["p1", "p3"]],
  ["T1592.002", "Software", ["tech1", "tech2"]], ["T1593.001", "Social media", ["acc2"]], ["T1593.003", "Code repositories", ["acc1"]],
  ["T1594", "Victim-owned websites", ["dom2", "doc1"]], ["T1596.003", "Digital certificates", ["cert1"]], ["T1596.002", "WHOIS", ["dom1"]],
  ["T1598", "Phishing for information", []], ["T1597", "Closed sources", []],
];

const SUGGESTIONS = [
  { id: "f1", title: "Former contractor is still the domain's technical contact", sev: "medium", ent: "p3", text: "Jonas Weber left in June 2023 but is still the RDAP technical contact for birchwood-dental.example. Whoever controls that contact can often move or reset the domain.", fix: "Change the technical contact to a role address the practice controls, and review registrar access." },
  { id: "f2", title: "Staff email address in a public breach", sev: "medium", ent: "exp1", text: "m.okafor@birchwood-dental.example is in the 2023 Quillforum breach with a password hash. If the password was reused, Microsoft 365 could be at risk.", fix: "Make sure the password was changed and multi-factor sign-in is on for this account." },
  { id: "f3", title: "Website runs an out-of-date WordPress", sev: "low", ent: "tech2", text: "The generator tag shows WordPress 6.2, which no longer gets security fixes.", fix: "Update WordPress and its plugins, and remove the generator tag." },
  { id: "f4", title: "Public documents leak internal usernames", sev: "info", ent: "doc1", text: "new-patient-form.pdf names its author as mokafor, which shows the username format.", fix: "Remove metadata from documents before publishing them." },
];

const AUDIT = [
  ["16 Dec 14:40", "Manual capture", "profiles.example/in/jonas-weber-it", "saved, SHA-256 8e2a6c19…"],
  ["16 Dec 14:22", "Image analysis", "photo 1182 (captured)", "1 plate, on this device"],
  ["15 Dec 11:31", "Breach exposure", "birchwood-dental.example", "1 address"],
  ["15 Dec 09:14", "Playbook: Domain footprint", "birchwood-dental.example", "5 run, 2 skipped (scope)"],
  ["15 Dec 09:03", "Blocked", "birchwood-smiles.example", "outside scope"],
];

const MONTHS = [];
for (let y = 2019; y <= 2026; y++) for (let m = 1; m <= 12; m++) MONTHS.push(`${y}-${String(m).padStart(2, "0")}`);
const MNAME = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const fmtMonth = (m) => `${MNAME[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;

/* ------------------------------------------------------------------ State */

const S = {
  frame: innerWidth < 760 ? "phone" : "desktop",
  theme: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
  roe: true, tab: "intel", sub: "graph", sel: "p3",
  asOf: MONTHS.length - 1, inferred: true, typeFilter: null, query: "",
  vb: { x: 0, y: 0, w: 1040, h: 640 }, sheet: null, toasts: [], run: null, merged: [], dismissed: [],
  findings: [], report: { intel: true, redact: true }, ai: false, aiText: null, sheetEnt: null, scanTarget: "",
  scopeAdds: [], roeCats: { infra: true, org: true, staffWork: true, staffPersonal: false, finance: true, vehicles: true, physical: true },
};
// Phones start zoomed on the middle of the graph so labels can be read.
const fitBox = () => (S.frame === "phone" || innerWidth < 760 ? { x: 230, y: 40, w: 560, h: 640 } : { x: 0, y: 0, w: 1040, h: 640 });
S.vb = fitBox();
const byId = (id) => ENTS.find((e) => e.id === id);
const isPhone = () => S.frame === "phone" || innerWidth < 760;

function toast(text, kind = "success") {
  const t = { id: Math.random(), text, kind };
  S.toasts.push(t);
  render();
  setTimeout(() => { S.toasts = S.toasts.filter((x) => x !== t); render(); }, 2600);
}

/* ------------------------------------------------------------------ Bits */

const confCls = (p) => (p >= 85 ? "c-hi" : p >= 65 ? "c-md" : "c-lo");
const confWord = (p) => (p >= 85 ? "Confirmed" : p >= 65 ? "Probable" : "Possible");
const confTag = (c) => `<span class="conf ${confCls(c[1])}" title="Admiralty grade ${c[0]}: source reliability ${c[0][0]}, information credibility ${c[0][1]}">${confWord(c[1])} · ${c[0]} · ${c[1]}%</span>`;
const verTag = (v) => (v ? `<span class="vtag ver">Verified</span>` : `<span class="vtag inf">Inferred</span>`);
const scopeTag = (e) =>
  ({ in: "", passive: `<span class="vtag oos" title="Found from an in-scope name. Passive collection only until it's in scope">Passive only</span>`, out: `<span class="vtag oos">Outside scope</span>`, pin: "", pout: `<span class="vtag oos">Name only</span>` })[e.scope] || "";
const piiTag = (e) => (e.pii ? `<span class="vtag pii" title="Personal data: redacted in reports unless you choose otherwise, deleted with the project's intel">Personal data</span>` : "");
const entIcon = (e, size = "") => `<span class="ticon ent t-${e.t}" ${size}>${ic(TYPES[e.t][1])}</span>`;

function visible(e) {
  const asOf = MONTHS[S.asOf];
  if (S.merged.includes(e.id)) return false;
  if (e.first > asOf) return false;
  if (S.typeFilter && e.t !== S.typeFilter) return false;
  if (!S.inferred && !e.ver) return false;
  return true;
}

/* ------------------------------------------------------------------ Graph */

function graphSvg() {
  const asOf = MONTHS[S.asOf];
  const vis = new Set(ENTS.filter(visible).map((e) => e.id));
  const q = S.query.trim().toLowerCase();
  const match = (e) => !q || e.label.toLowerCase().includes(q) || e.sub.toLowerCase().includes(q);
  const sel = S.sel;
  const near = new Set([sel]);
  EDGES.forEach((d) => { if (d[0] === sel) near.add(d[1]); if (d[1] === sel) near.add(d[0]); });
  const map = (id) => (S.merged.includes(id) ? "p1" : id);
  const edges = EDGES.filter((d) => vis.has(map(d[0])) && vis.has(map(d[1])) && d[4] <= asOf && (S.inferred || d[3]))
    .map((d) => {
      const a = byId(map(d[0])), b = byId(map(d[1]));
      const ended = d[5] && d[5] < asOf;
      const hl = d[0] === sel || d[1] === sel;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      return `<line class="e ${d[3] ? "" : "inf"} ${ended ? "old" : ""} ${hl ? "hl" : ""} ${d[7] ? "conflict" : ""}" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>` +
        (hl || S.vb.w < 800 ? `<text class="elbl" x="${mx}" y="${my - 3}">${esc(d[2])}${ended ? ` (to ${fmtMonth(d[5])})` : ""}</text>` : "");
    }).join("");
  const nodes = ENTS.filter((e) => vis.has(e.id)).map((e) => {
    const dim = (q && !match(e)) ? "dim" : "";
    const oos = e.scope === "out" || e.scope === "pout" ? "oos" : "";
    const ring = SUGGESTIONS.some((s) => s.ent === e.id && !S.dismissed.includes(s.id)) ? `<circle class="ring" r="26"/>` : "";
    return `<g class="n t-${e.t} ${e.id === sel ? "sel" : ""} ${oos} ${dim}" data-node="${e.id}" transform="translate(${e.x},${e.y})" tabindex="0" role="button" aria-label="${esc(e.label)}">
      ${ring}<circle class="b" r="20"/><path transform="translate(-10,-10) scale(.833)" d="${ICONS[TYPES[e.t][1]]}"/>
      <text y="36">${esc(e.label.length > 26 ? e.label.slice(0, 25) + "…" : e.label)}</text><text class="s" y="48">${esc(e.sub)}</text></g>`;
  }).join("");
  const v = S.vb;
  return `<svg class="graph" id="graph" viewBox="${v.x} ${v.y} ${v.w} ${v.h}" preserveAspectRatio="xMidYMid meet">${edges}${nodes}</svg>`;
}

function graphView() {
  const types = [...new Set(ENTS.map((e) => e.t))];
  return `<div class="ws"><div class="canvas">
    ${graphSvg()}
    <div class="gtools">
      <div class="searchbox" style="min-height:30px;background:var(--elevated);box-shadow:var(--shadow-sm);width:190px">${ic("search")}<input id="gq" placeholder="Find in graph  /" value="${esc(S.query)}" aria-label="Find in graph"></div>
      <select class="chip" id="tsel" data-act="tf" aria-label="Show one type"><option value="">All types</option>${types.map((t) => `<option value="${t}" ${S.typeFilter === t ? "selected" : ""}>${TYPES[t][0]}</option>`).join("")}</select>
      <button class="chip ${S.inferred ? "on" : ""}" data-act="toggleInf" title="Show or hide inferred links and entities">${S.inferred ? ic("check") : ""} Inferred</button>
    </div>
    <div class="legend"><span><i></i> Verified link</span><span><i class="d"></i> Inferred link</span><span><i class="r"></i> Contradiction</span><span><svg width="22" height="14"><circle cx="11" cy="7" r="5.5" fill="none" stroke="var(--red)" stroke-width="1.6"/></svg> Possible finding</span><span><svg width="22" height="14"><circle cx="11" cy="7" r="5.5" fill="none" stroke="var(--gray)" stroke-width="1.6" stroke-dasharray="2 2"/></svg> Outside scope</span></div>
    <div class="gzoom"><button data-act="zoom" data-z=".8" aria-label="Zoom in">${ic("plus")}</button><button data-act="zoom" data-z="1.25" aria-label="Zoom out">${ic("minus")}</button><button data-act="fit" aria-label="Fit">${ic("fit")}</button></div>
    <div class="timebar">${ic("clock")}<span class="hide-phone muted">As of</span><input type="range" id="asof" min="0" max="${MONTHS.length - 1}" value="${S.asOf}" aria-label="Show the graph as it was on a date"><strong>${fmtMonth(MONTHS[S.asOf])}</strong>${S.asOf < MONTHS.length - 1 ? `<button class="btn sm plain" data-act="now">Now</button>` : ""}</div>
  </div>${isPhone() ? "" : `<aside class="inspector">${inspector(byId(S.sel))}</aside>`}</div>`;
}

/* ------------------------------------------------------------------ Inspector */

function inspector(e) {
  if (!e) return `<div class="empty"><div class="big">${ic("graph")}</div><strong>Pick something in the graph</strong>Its facts, where each one came from and what you can do with it show here.</div>`;
  const edges = EDGES.filter((d) => d[0] === e.id || d[1] === e.id);
  const sug = SUGGESTIONS.filter((s) => s.ent === e.id && !S.dismissed.includes(s.id) && !S.findings.includes(s.id));
  const acts = [];
  if ((e.t === "domain" || e.t === "ip") && e.scope === "in") acts.push(`<button class="btn sm" data-act="sendScan" data-e="${e.id}">${ic("radar")} Scan</button>`, `<button class="btn sm" data-act="toolToast" data-x="TLS check">${ic("lock")} TLS</button>`, `<button class="btn sm" data-act="toolToast" data-x="Added to Devices">${ic("plus")} Add as device</button>`);
  if (e.scope === "passive" || e.scope === "out") acts.push(`<button class="btn sm" data-act="askScope" data-e="${e.id}">${ic("shield")} Ask to add to scope</button>`);
  if (e.scope === "pout") acts.push(`<button class="btn sm" data-act="sheet" data-s="roe">${ic("shield")} People rules</button>`);
  if (e.t === "person" && e.scope === "pin") acts.push(`<button class="btn sm" data-act="runOn" data-e="${e.id}">${ic("play")} Collect (work identity)</button>`);
  acts.push(`<button class="btn sm" data-act="sheet" data-s="capture" data-e="${e.id}">${ic("plus")} Add evidence</button>`);
  acts.push(`<button class="btn sm" data-act="newFinding" data-e="${e.id}">${ic("warning")} Create finding</button>`);
  if (!e.ver) acts.push(`<button class="btn sm" data-act="verify" data-e="${e.id}">${ic("check")} Mark verified</button>`);
  return `<div class="ent-head">${entIcon(e)}<div class="grow"><h2>${esc(e.label)}</h2><div class="muted small">${TYPES[e.t][0]} · ${esc(e.sub)}</div></div></div>
    <div class="chips">${confTag(e.conf)}${verTag(e.ver)}${scopeTag(e)}${piiTag(e)}</div>
    ${e.scope === "out" ? `<div class="card note warn">${ic("ban")}<div class="small">Outside the project's scope. FluidNettest saved it as a lead and won't collect anything about it until it's in scope.</div></div>` : ""}
    ${e.scope === "passive" ? `<div class="card note info">${ic("info")}<div class="small">Found from an in-scope name, but this address isn't in the scope. Passive lookups only; scans and other active checks need it added.</div></div>` : ""}
    ${e.scope === "pout" ? `<div class="card note warn">${ic("ban")}<div class="small">The rules of engagement don't cover this person. Only the name and role from the client's own website are kept. Nothing else is collected.</div></div>` : ""}
    ${sug.map((s) => `<div class="card note err">${ic("warning")}<div class="grow small"><strong>${esc(s.title)}</strong><br>${esc(s.text)}<div class="row-btns" style="margin-top:6px"><button class="btn sm primary" data-act="makeFinding" data-f="${s.id}">Create finding</button><button class="btn sm plain" data-act="dismiss" data-f="${s.id}">Not an issue</button></div></div></div>`).join("")}
    <div class="row-btns">${acts.join("")}</div>
    <div class="sec-head"><h3>Facts</h3><span class="muted small">${e.attrs.length} with sources</span></div>
    <div class="card flush">${e.attrs.map((a) => { const s = SOURCES[a[2]]; return `<div class="attr"><div class="top"><span class="k">${esc(a[0])}</span><span class="v">${esc(a[1])}</span></div><div class="prov"><span class="mode ${s.mode}">${s.mode}</span><span>${esc(s.collector)}</span><span>${esc(s.at)}</span><span title="Admiralty grade">${s.grade}</span><button data-act="source" data-s="${a[2]}">Source</button></div></div>`; }).join("")}</div>
    <div class="sec-head"><h3>Links</h3><span class="muted small">${edges.length}</span></div>
    <div class="card flush">${edges.map((d) => { const o = byId(d[0] === e.id ? d[1] : d[0]); return `<button class="list-row" style="min-height:46px" data-act="select" data-e="${o.id}">${entIcon(o, 'style="width:28px;height:28px;border-radius:8px"')}<span class="txt"><strong style="font-size:13px">${esc(o.label)}</strong><span class="sub">${esc(d[2])} · ${d[3] ? "verified" : "inferred"} · ${fmtMonth(d[4])}${d[5] ? ` to ${fmtMonth(d[5])}` : ""}${d[7] ? " · contradicts another fact" : ""}</span></span>${ic("chevronRight")}</button>`; }).join("")}</div>
    <div class="muted small">First seen ${fmtMonth(e.first)}. In the report: ${S.report.intel ? (e.pii && S.report.redact ? "yes, personal data redacted" : "yes") : "no"}.</div>`;
}

/* ------------------------------------------------------------------ Entities */

function entitiesView() {
  const rows = ENTS.filter((e) => !S.merged.includes(e.id) && (!S.query || (e.label + e.sub).toLowerCase().includes(S.query.toLowerCase())) && (!S.typeFilter || e.t === S.typeFilter));
  const dupes = DUPES.filter((d) => !S.merged.includes(d.b) && !S.dismissed.includes(d.b));
  return `<div class="ws"><div class="canvas" style="overflow-y:auto"><div class="page" style="max-width:none">
    <div class="head"><div class="titles"><h1>Entities</h1><p class="lead">${rows.length} people, organizations, accounts and assets. Every fact has a source and a grade.</p></div>
      <button class="btn" data-act="sheet" data-s="capture">${ic("plus")} Add</button><button class="btn hide-phone" data-act="sheet" data-s="import">${ic("upload")} Import</button></div>
    <div class="searchbox">${ic("search")}<input id="eq" placeholder="Search names, emails, domains, plates…" value="${esc(S.query)}" aria-label="Search entities"></div>
    ${dupes.length ? `<div class="card intel-card"><div class="sec-head"><h3>${ic("merge")} Might be the same (${dupes.length})</h3><span class="muted small">Nothing merges without you</span></div>
      ${dupes.map((d) => { const a = byId(d.a), b = byId(d.b); return `<div class="dup"><div class="side-b"><strong>${esc(a.label)}</strong><span class="sub">${esc(a.sub)}</span></div>${ic("link")}<div class="side-b"><strong>${esc(b.label)}</strong><span class="sub">${esc(b.sub)}</span></div></div>
        <div class="why"><span><strong>${d.score}% match</strong></span>${d.why.map((w) => `<span>${esc(w)}</span>`).join("")}</div>
        <div class="row-btns">${d.link ? `<button class="btn sm primary" data-act="linkDup" data-b="${d.b}">Link as her account</button>` : `<button class="btn sm primary" data-act="merge" data-b="${d.b}">Merge into ${esc(a.label)}</button>`}<button class="btn sm" data-act="dismissDup" data-b="${d.b}">Different</button><button class="btn sm plain" data-act="select" data-e="${d.b}">Look closer</button></div>`; }).join('<hr style="border:0;border-top:.5px solid var(--separator);margin:2px 0">')}</div>` : ""}
    <div class="card flush tbl-wrap"><table class="ents"><thead><tr><th>Name</th><th class="hide-phone">Type</th><th>Confidence</th><th class="hide-phone">Sources</th><th class="hide-phone">First seen</th></tr></thead><tbody>
      ${rows.map((e) => `<tr class="${e.id === S.sel ? "on" : ""}" data-act="select" data-e="${e.id}"><td><div class="inline"><span class="tdot t-${e.t}"></span><div style="display:flex;flex-direction:column"><strong>${esc(e.label)}</strong><span class="muted small">${esc(e.sub)} ${e.ver ? "" : "· inferred"} ${e.scope === "out" || e.scope === "pout" ? "· " + (e.scope === "out" ? "outside scope" : "name only") : ""}</span></div></div></td><td class="hide-phone">${TYPES[e.t][0]}</td><td>${confTag(e.conf)}</td><td class="hide-phone">${new Set(e.attrs.map((a) => a[2])).size}</td><td class="hide-phone">${fmtMonth(e.first)}</td></tr>`).join("")}
    </tbody></table></div>
  </div></div>${isPhone() ? "" : `<aside class="inspector">${inspector(byId(S.sel))}</aside>`}</div>`;
}

/* ------------------------------------------------------------------ Collect */

function collectView() {
  const r = S.run;
  return `<div class="content"><div class="page">
    <div class="head"><div class="titles"><h1>Collect</h1><p class="lead">Playbooks run collectors in order and only against what the scope and the rules of engagement allow. Anything else is saved as a lead, never touched.</p></div></div>
    ${!S.roe ? gateCard() : ""}
    <h2>Playbooks</h2>
    <div class="tool-grid">${PLAYBOOKS.map((p) => `<button class="tool-tile" data-act="run" data-p="${p.id}" ${S.roe ? "" : "disabled"}><span class="ticon">${ic(p.icon)}</span><strong>${p.name}</strong><span class="sub">${p.text}</span></button>`).join("")}</div>
    ${r ? runCard(r) : ""}
    <div class="sec-head"><h2>Collectors</h2><button class="btn sm plain" data-act="toolToast" data-x="Opens the collector folder: drop in a collector manifest (WASM or a script) to add your own">${ic("plus")} Add a collector</button></div>
    <div class="card flush">${COLLECTORS.map((c) => `<div class="coll"><span class="ticon ${c.status === "roe" ? "planned" : ""}">${ic(c.mode === "manual" ? "edit" : c.mode === "active" ? "radar" : "search")}</span><div class="txt"><div class="inline" style="flex-wrap:wrap"><strong>${c.name}</strong><span class="mode ${c.mode}">${c.mode}</span><span class="mini">${c.tech}</span></div><span class="sub">${c.text}</span></div>
      ${c.status === "ready" ? `<span class="ok">Ready</span>` : c.status === "key" ? `<button class="btn sm" data-act="toolToast" data-x="API key saved in the encrypted vault">Add API key</button>` : `<button class="btn sm" data-act="sheet" data-s="roe">Rules</button>`}</div>`).join("")}</div>
    <div class="card note info">${ic("info")}<div class="small"><strong>Passive</strong> collectors only ask third parties (DNS, certificate logs, registries). <strong>Active</strong> ones touch the client's systems and go through the same scope check as scans. <strong>Manual</strong> means you look yourself and save what you saw; FluidNettest never signs in to or scrapes social networks.</div></div>
    <div class="sec-head"><h2>Collection log</h2><button class="btn sm plain" data-act="toolToast" data-x="Log exported with SHA-256 hashes">${ic("download")} Export</button></div>
    <div class="card audit">${AUDIT.map((a) => `<div><b>${a[0]}</b> · ${esc(a[1])} · ${esc(a[2])} · ${esc(a[3])}</div>`).join("")}</div>
  </div></div>`;
}

function runCard(r) {
  const p = PLAYBOOKS.find((x) => x.id === r.id);
  const steps = r.on ? [[`Website crawl for ${byId(r.on).label}`, "done", "Role unchanged"], ["Work profiles", "wait", "Manual: capture them yourself"], ["Personal accounts", "skip", "Not allowed by the rules of engagement"]] : p.steps;
  const shown = steps.slice(0, r.n);
  const done = r.n >= steps.length;
  return `<div class="card flush"><div class="opt"><div class="txt"><strong>${r.on ? "Collect: " + esc(byId(r.on).label) : p.name}</strong><span class="sub">${done ? `Done · ${steps.filter((s) => s[1] === "done").length} ran, ${steps.filter((s) => s[1] === "skip").length} skipped by scope or rules` : `Running step ${r.n + 1} of ${steps.length}…`}</span></div>${done ? `<button class="btn sm" data-act="sub" data-s="graph">See in graph</button>` : `<span class="spinner"></span>`}</div>
    <div class="progress" style="margin:0 14px 8px"><span style="width:${(r.n / steps.length) * 100}%"></span></div>
    ${shown.map((s) => `<div class="step ${s[1]}"><span class="st">${ic(s[1] === "done" ? "check" : s[1] === "skip" ? "ban" : "clock")}</span><span class="txt"><strong>${esc(s[0])}</strong><span class="sub">${esc(s[2])}</span></span></div>`).join("")}</div>`;
}

function gateCard() {
  return `<div class="card note warn">${ic("shield")}<div class="grow"><strong>Set the rules of engagement first</strong><div class="small muted" style="margin:2px 0 8px">Intel collection needs who authorized it, the scope, which kinds of information are allowed and how long to keep it. Until then you can only add notes by hand.</div><button class="btn sm primary" data-act="sheet" data-s="roe">Set rules of engagement</button></div></div>`;
}

/* ------------------------------------------------------------------ Timeline */

function timelineView() {
  const items = [];
  ENTS.forEach((e) => items.push({ when: e.first, text: `${TYPES[e.t][0]} first seen: ${e.label}`, e, src: e.attrs[0][2] }));
  EDGES.filter((d) => d[5]).forEach((d) => items.push({ when: d[5], text: `${byId(d[1]).label}'s ${d[2]} role ends`, e: byId(d[1]), src: d[6] }));
  items.push({ when: "2023-07", text: "Contradiction: Jonas Weber works at Copperline IT, but is still the technical contact for birchwood-dental.example", e: byId("p3"), conflict: true, src: "S3" });
  items.sort((a, b) => b.when.localeCompare(a.when));
  let year = "";
  return `<div class="content"><div class="page">
    <div class="head"><div class="titles"><h1>Timeline</h1><p class="lead">When each thing appeared, changed or ended, from the dates in its sources. Pick one to open it.</p></div></div>
    <div class="tl">${items.map((it) => { const y = it.when.slice(0, 4); const head = y !== year ? `<div class="tl-year">${(year = y)}</div>` : ""; return `${head}<button class="tl-item t-${it.e.t} ${it.conflict ? "conflict" : ""}" style="border:0;background:none;text-align:left;cursor:pointer;color:inherit;width:100%" data-act="select" data-e="${it.e.id}"><span class="when">${fmtMonth(it.when)}</span><strong>${esc(it.text)}</strong><span class="muted small">${esc(SOURCES[it.src].name)} · ${SOURCES[it.src].grade}</span></button>`; }).join("")}</div>
  </div></div>`;
}

/* ------------------------------------------------------------------ Analysis */

function analysisView() {
  const sug = SUGGESTIONS.filter((s) => !S.dismissed.includes(s.id));
  return `<div class="content"><div class="page">
    <div class="head"><div class="titles"><h1>Analysis</h1><p class="lead">What the facts add up to: possible findings, contradictions, coverage against MITRE ATT&amp;CK reconnaissance, and competing explanations.</p></div></div>
    <h2>Possible findings (${sug.filter((s) => !S.findings.includes(s.id)).length})</h2>
    <div class="card flush">${sug.map((s) => `<div class="coll"><span class="badge sev-${s.sev}">${s.sev}</span><div class="txt"><strong>${esc(s.title)}</strong><span class="sub">${esc(s.text)}</span></div>${S.findings.includes(s.id) ? `<span class="ok">In Findings</span>` : `<div class="row-btns"><button class="btn sm primary" data-act="makeFinding" data-f="${s.id}">Create finding</button><button class="btn sm plain" data-act="select" data-e="${s.ent}">Show</button></div>`}</div>`).join("")}</div>
    <h2>Contradictions (1)</h2>
    <div class="card note err">${ic("warning")}<div class="grow"><strong>Jonas Weber left in June 2023 but is still the domain's technical contact</strong><div class="small muted">Professional profile (B2, Dec 2026) says he moved to Copperline IT in July 2023. The RDAP record (A2, Dec 2026) still lists him. Either the record is stale, or Copperline IT runs the practice's IT, which the TXT record also hints at.</div><div class="row-btns" style="margin-top:8px"><button class="btn sm" data-act="select" data-e="p3">Open Jonas Weber</button><button class="btn sm" data-act="ach">Weigh it</button></div></div></div>
    <h2 id="ach">Competing explanations: who runs the practice's IT?</h2>
    <div class="card tbl-wrap"><table class="ach"><thead><tr><th>Evidence</th><th>Grade</th><th style="text-align:center">In-house (Mara)</th><th style="text-align:center">Copperline IT</th></tr></thead><tbody>
      ${[["Team page lists Mara Okafor as IT manager", "B2", "C", "N"], ["copperline-verify= TXT record on the domain", "A3", "I", "C"], ["Former contractor now at Copperline is still tech contact", "A2", "N", "C"], ["Mara's documents and code show hands-on admin work", "B2", "C", "N"], ["No Copperline name on the website", "B2", "C", "I"]].map((r) => `<tr><td>${r[0]}</td><td class="mono">${r[1]}</td><td class="m ${r[2]}">${{ C: "Fits", I: "Against", N: "–" }[r[2]]}</td><td class="m ${r[3]}">${{ C: "Fits", I: "Against", N: "–" }[r[3]]}</td></tr>`).join("")}
      <tr><td><strong>Least evidence against</strong></td><td></td><td class="m I">1</td><td class="m I">1</td></tr></tbody></table>
      <p class="small muted" style="margin:8px 0 0">Analysis of competing hypotheses: both stay open. Most likely both: Mara runs day-to-day IT, Copperline IT holds some admin access. Ask the client, and add it to the social engineering plan.</p></div>
    <h2>MITRE ATT&amp;CK reconnaissance coverage</h2>
    <div class="attck">${ATTCK.map((t) => `<button class="tech ${t[2].length ? "has" : ""}" data-act="${t[2].length ? "select" : "noop"}" data-e="${t[2][0] || ""}"><span class="id">${t[0]}</span><strong>${t[1]}</strong><span class="n">${t[2].length ? `${t[2].length} item${t[2].length > 1 ? "s" : ""}` : "Nothing yet"}</span></button>`).join("")}</div>
    <h2>Assistant</h2>
    <div class="card ai intel-card">${S.ai ? `<div class="inline">${ic("sparkle")}<strong class="grow">Local model · llama-3.2-8b on this computer</strong><span class="ok">Nothing leaves this device</span></div>
      ${S.aiText ? `<div class="out2">${S.aiText}</div><div class="small muted">Each claim links to the facts it rests on. The assistant can't add facts to the graph; you decide what to keep.</div>` : `<div class="row-btns"><button class="btn sm primary" data-act="ask" data-q="sum">Summarize the attack surface</button><button class="btn sm" data-act="ask" data-q="phish">Pretexts for the phishing test</button><button class="btn sm" data-act="ask" data-q="gaps">What's missing?</button></div>`}`
      : `<div class="inline">${ic("sparkle")}<div class="grow"><strong>Optional: analysis with a local AI model</strong><div class="small muted">Summaries, gaps and pretext ideas from this project's graph, using a model on your computer or your Agent (Ollama or LM Studio). Off until you turn it on; nothing is sent to a cloud service.</div></div><button class="btn sm" data-act="aiOn">Turn on</button></div>`}</div>
  </div></div>`;
}

/* ------------------------------------------------------------------ Rules of engagement */

function roeBody() {
  const c = S.roeCats;
  const cats = [
    ["infra", "Infrastructure", "Domains, certificates, DNS, IP networks, technologies"],
    ["org", "Organization", "Company details, parent and partner companies, offices, suppliers"],
    ["staffWork", "Staff, work identity", "Names, roles, work email and work profiles of people the rules below cover"],
    ["staffPersonal", "Staff, personal accounts", "Personal social media and accounts. Needs each person's written consent"],
    ["finance", "Public financial interests", "Directorships and shareholdings in public filings"],
    ["vehicles", "Company vehicles", "Vehicles owned by the client. Personal vehicles are never collected"],
    ["physical", "Physical", "Office photos, signs, badges, entrances"],
  ];
  return `<div class="card flush"><div class="kv"><span class="k">Authorized by</span><span class="v">${esc(PROJECT.auth.by)}<span class="sub">${esc(PROJECT.auth.doc)}</span></span></div>
    <div class="kv"><span class="k">Window</span><span class="v">${PROJECT.auth.from} to ${PROJECT.auth.to}<span class="sub">Collectors stop outside these dates</span></span></div>
    <div class="kv"><span class="k">Scope</span><span class="v mono" style="font-size:13px">${[...PROJECT.scope, ...S.scopeAdds].join(", ")}<span class="sub">Shared with Scan and every tool</span></span></div></div>
    <h3>Allowed information</h3>
    <div class="card flush">${cats.map((k) => `<label class="cat"><span class="txt"><strong>${k[1]}</strong><span class="sub">${k[2]}</span></span><input type="checkbox" class="switch" id="cat-${k[0]}" data-act="cat" data-c="${k[0]}" ${c[k[0]] ? "checked" : ""}></label>`).join("")}</div>
    <h3>People covered</h3>
    <div class="card flush"><div class="kv"><span class="k">Rule</span><span class="v">Staff named on the client's own website or filings<span class="sub">Mara Okafor, Theo Lindqvist</span></span></div><div class="kv"><span class="k">Rule</span><span class="v">Technical and admin contacts in registry records<span class="sub">Jonas Weber</span></span></div><div class="kv"><span class="k">Not covered</span><span class="v">Everyone else: name and role only<span class="sub">Jun Park</span></span></div></div>
    <h3>Keeping it</h3>
    <div class="card flush"><div class="kv"><span class="k">Storage</span><span class="v">Encrypted in the project file, like findings<span class="sub">Same key as the workspace and sync</span></span></div><div class="kv"><span class="k">Delete</span><span class="v">Intel 90 days after the window ends<span class="sub">Findings and the report stay</span></span></div><div class="kv"><span class="k">Reports</span><span class="v">Personal data redacted by default</span></div></div>`;
}

/* ------------------------------------------------------------------ Other project tabs (short) */

function overviewView() {
  const open = SUGGESTIONS.filter((s) => !S.dismissed.includes(s.id) && !S.findings.includes(s.id)).length;
  return `<div class="content"><div class="page">
    <div class="head"><div class="titles"><h1>${PROJECT.name}</h1><p class="lead">${PROJECT.client} · client engagement</p></div></div>
    <div class="card flush"><div class="kv"><span class="k">Scope</span><span class="v mono" style="font-size:13px">${[...PROJECT.scope, ...S.scopeAdds].join(", ")}</span></div><div class="kv"><span class="k">Authorized</span><span class="v">${esc(PROJECT.auth.by)}<span class="sub">${PROJECT.auth.from} to ${PROJECT.auth.to}</span></span></div></div>
    <div class="card intel-card"><div class="sec-head"><h3>${ic("graph")} Intel</h3><button class="btn sm plain" data-act="tab" data-t="intel">Open</button></div>
      <div class="tiles"><div class="tile"><strong>${ENTS.length - S.merged.length}</strong><span>entities</span></div><div class="tile"><strong>${Object.keys(SOURCES).length}</strong><span>sources</span></div><div class="tile ${open ? "bad" : ""}"><strong>${open}</strong><span>possible findings</span></div></div>
      <div class="small muted">Latest: Jonas Weber's profile captured, 16 Dec 14:40. 2 leads outside scope.</div></div>
    <div class="card note info">${ic("info")}<div class="small">The rest of Overview, Scan, Capture and Tools are unchanged; see the app-overview mockup.</div></div>
  </div></div>`;
}

function findingsView() {
  const fs = SUGGESTIONS.filter((s) => S.findings.includes(s.id));
  return `<div class="content"><div class="page">
    <div class="head"><div class="titles"><h1>Findings</h1><p class="lead">Findings from scans, tools and Intel, in one list and one report.</p></div><button class="btn" data-act="sheet" data-s="report">${ic("doc")} Report</button></div>
    <div class="card flush">
      <div class="coll"><span class="badge sev-high">high</span><div class="txt"><strong>Remote Desktop open to the internet</strong><span class="sub">10.20.0.30:3389 · Port scan</span></div></div>
      ${fs.map((s) => `<div class="coll"><span class="badge sev-${s.sev}">${s.sev}</span><div class="txt"><strong>${esc(s.title)}</strong><span class="sub">${esc(byId(s.ent).label)} · Intel · evidence: ${new Set(byId(s.ent).attrs.map((a) => a[2])).size} sources with SHA-256</span></div><button class="btn sm plain" data-act="openIntel" data-e="${s.ent}">In Intel</button></div>`).join("")}
      ${fs.length ? "" : `<div class="coll"><span class="ticon planned">${ic("graph")}</span><div class="txt"><strong>Nothing from Intel yet</strong><span class="sub">Create findings from Intel's Analysis tab or from any entity</span></div></div>`}
    </div></div></div>`;
}

function scanView() {
  const t = S.scanTarget;
  return `<div class="content"><div class="page"><div class="head"><div class="titles"><h1>Scan</h1><p class="lead">Sent from Intel, with the scope already checked.</p></div></div>
    <label class="lbl" for="scant">Targets</label><input class="field mono" id="scant" value="${esc(t)}">
    ${t ? `<div class="card note info">${ic("check")}<div class="small">${esc(t)} is in scope (*.birchwood-dental.example). Results link back to the entity in Intel.</div></div>` : ""}
    <div class="card note info">${ic("info")}<div class="small">The Scan screen itself is unchanged; see the app-overview mockup.</div></div></div></div>`;
}

/* ------------------------------------------------------------------ Sheets */

function sheetHtml() {
  const s = S.sheet;
  if (!s) return "";
  let body = "";
  if (s === "roe") body = `<h2>Rules of engagement</h2><p>What Intel may collect in this project, and about whom. Every collector checks these before it runs.</p>${roeBody()}<div class="actions"><button class="btn primary" data-act="saveRoe">Save</button></div>`;
  else if (s === "source") { const src = SOURCES[S.sheetEnt]; body = `<h2>Source</h2><div class="card flush"><div class="kv"><span class="k">What</span><span class="v">${esc(src.name)}</span></div><div class="kv"><span class="k">Where</span><span class="v mono" style="font-size:12px">${esc(src.url)}</span></div><div class="kv"><span class="k">Collector</span><span class="v">${esc(src.collector)} <span class="sub">${src.mode}</span></span></div><div class="kv"><span class="k">Saved</span><span class="v">${src.at}</span></div><div class="kv"><span class="k">Grade</span><span class="v">${src.grade}<span class="sub">Source reliability ${src.grade[0]} (A reliable to F can't judge), credibility ${src.grade[1]} (1 confirmed to 6 can't judge)</span></span></div><div class="kv"><span class="k">SHA-256</span><span class="v mono" style="font-size:12px">${src.sha}…<span class="sub">The saved copy hasn't changed since it was collected</span></span></div></div><div class="actions"><button class="btn" data-act="toolToast" data-x="Opens the saved copy (raw response or screenshot)">${ic("eye")} Saved copy</button><button class="btn" data-act="toolToast" data-x="Regrading is logged">${ic("edit")} Regrade</button><button class="btn primary" data-act="close">Done</button></div>`; }
  else if (s === "capture") { const e = S.sheetEnt && byId(S.sheetEnt); body = `<h2>Add evidence</h2><p>Save something you found yourself. It's hashed when you save it, so later changes would show.</p>
      <div class="form"><label class="lbl" for="cap-url">Where you saw it</label><input class="field" id="cap-url" placeholder="https://… or a description">
      <label class="lbl" for="cap-what">What it says</label><textarea class="field" id="cap-what" placeholder="The fact, in your words or pasted"></textarea>
      <label class="lbl" for="cap-file">Screenshot or file</label><input class="field" style="padding-top:10px" type="file" id="cap-file">
      <div class="grid2"><div><label class="lbl" for="cap-ent">About</label><select class="field" id="cap-ent">${ENTS.map((x) => `<option ${e && x.id === e.id ? "selected" : ""}>${esc(x.label)}</option>`).join("")}<option>New entity…</option></select></div>
      <div><label class="lbl" for="cap-grade">Grade</label><select class="field" id="cap-grade"><option>B2 Usually reliable, probably true</option><option>A1 Reliable, confirmed</option><option>C3 Fairly reliable, possibly true</option><option>F6 Can't judge</option></select></div></div>
      <label class="cat" style="padding:6px 0"><span class="txt"><strong>Verified fact</strong><span class="sub">Off means it's shown as inferred, with a dashed link</span></span><input type="checkbox" class="switch" id="cap-ver" checked></label></div>
      <div class="actions"><button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="saveCap">Save evidence</button></div>`; }
  else if (s === "import") body = `<h2>Import</h2><p>Bring in entities and links from other tools. Imported facts keep their source and start as inferred until you check them.</p><div class="card flush">${[["STIX 2.1 bundle", ".json"], ["Graph exchange (GraphML)", ".graphml"], ["Spreadsheet", ".csv"], ["Company registry filing", ".pdf"]].map((f) => `<button class="list-row" data-act="toolToast" data-x="Imported (simulated)"><span class="ticon">${ic("upload")}</span><span class="txt"><strong>${f[0]}</strong><span class="sub">${f[1]}</span></span>${ic("chevronRight")}</button>`).join("")}</div><div class="actions"><button class="btn primary" data-act="close">Done</button></div>`;
  else if (s === "scope") { const e = byId(S.sheetEnt); body = `<h2>Ask to add to scope</h2><p>${esc(e.label)} isn't in this project's scope. Send this to the person who authorized the test, then add it once they agree.</p><textarea class="field" id="scope-msg" style="min-height:150px">Hi Theo,\n\nWhile mapping Birchwood Dental's public footprint we found ${e.label} (${e.sub.toLowerCase()}). ${e.scope === "passive" ? "It hosts the patient portal." : "It shares a certificate with the patient portal."} It isn't in the current scope (SOW BD-2026-11).\n\nMay we add it to the test? We'd run the same checks as for your other systems.</textarea><div class="actions"><button class="btn" data-act="toolToast" data-x="Copied">Copy text</button><button class="btn" data-act="close">Later</button><button class="btn primary" data-act="addScope" data-e="${e.id}">They agreed: add to scope</button></div>`; }
  else if (s === "finding") { const f = SUGGESTIONS.find((x) => x.id === S.sheetEnt) || { title: "", sev: "medium", text: "", fix: "", ent: S.sheetEntE }; const e = byId(f.ent); body = `<h2>New finding</h2><div class="form"><label class="lbl" for="nf-t">Title</label><input class="field" id="nf-t" value="${esc(f.title)}"><label class="lbl" for="nf-d">What we found</label><textarea class="field" id="nf-d">${esc(f.text)}</textarea><label class="lbl" for="nf-f">Fix</label><textarea class="field" id="nf-f" style="min-height:60px">${esc(f.fix)}</textarea>
      <div class="card flush"><div class="kv"><span class="k">Target</span><span class="v">${esc(e.label)}</span></div><div class="kv"><span class="k">Evidence</span><span class="v">${new Set(e.attrs.map((a) => a[2])).size} sources, with grades and SHA-256<span class="sub">${e.pii ? "Personal data is redacted in the report" : "Copied into the finding"}</span></span></div></div></div>
      <div class="actions"><button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="saveFinding" data-f="${f.id || ""}">Create finding</button></div>`; }
  else if (s === "report") body = `<h2>Report</h2><p>The engagement report, with an intelligence section from Intel.</p>
      <label class="cat" style="padding:4px 0"><span class="txt"><strong>Intelligence section</strong><span class="sub">Summary, key entities, how they were found, ATT&amp;CK coverage</span></span><input type="checkbox" class="switch" id="rep-intel" data-act="rep" data-k="intel" ${S.report.intel ? "checked" : ""}></label>
      <label class="cat" style="padding:4px 0"><span class="txt"><strong>Redact personal data</strong><span class="sub">Names become roles; emails and profiles are hidden</span></span><input type="checkbox" class="switch" id="rep-redact" data-act="rep" data-k="redact" ${S.report.redact ? "checked" : ""}></label>
      ${S.report.intel ? `<div class="rep"><h4>Intelligence summary</h4><p>Public sources show ${ENTS.length - S.merged.length} entities across infrastructure, staff and the parent company. ${S.findings.length} findings come from this work.</p><table><tr><th>Entity</th><th>Type</th><th>Grade</th><th>Source</th></tr>${["p1", "p3", "dom3", "exp1", "veh1"].map((id) => { const e = byId(id); const name = e.pii && S.report.redact ? `<span class="redact">${esc(e.label)}</span> (${esc(e.sub)})` : esc(e.label); return `<tr><td>${name}</td><td>${TYPES[e.t][0]}</td><td>${e.conf[0]}</td><td>${esc(SOURCES[e.attrs[0][2]].collector)}</td></tr>`; }).join("")}</table><h4>Method</h4><p>PTES intelligence gathering and NIST SP 800-115 review techniques. Passive collection first; active collection only against the agreed scope. Collection log attached.</p></div>` : ""}
      <div class="actions"><button class="btn" data-act="toolToast" data-x="Exported as Markdown, HTML, CSV or JSON">${ic("download")} Export</button><button class="btn primary" data-act="close">Done</button></div>`;
  else if (s === "entity") body = `<div class="inspector-body">${inspector(byId(S.sel))}</div><div class="actions"><button class="btn primary" data-act="close">Done</button></div>`;
  return `<div class="scrim center" data-act="scrim"><div class="sheet ${s === "report" || s === "roe" || s === "entity" ? "wide" : ""}" role="dialog" aria-modal="true"><div class="grab"></div>${body}</div></div>`;
}

/* ------------------------------------------------------------------ Shell */

const TABS = [["overview", "Overview", "layers"], ["scan", "Scan", "radar"], ["capture", "Capture", "packet"], ["tools", "Tools", "grid"], ["intel", "Intel", "graph"], ["findings", "Findings", "warning"]];
const SUBS = [["graph", "Graph", "graph"], ["entities", "Entities", "list"], ["collect", "Collect", "play"], ["timeline", "Timeline", "clock"], ["analysis", "Analysis", "bulb"]];

function body() {
  if (S.tab === "overview") return overviewView();
  if (S.tab === "findings") return findingsView();
  if (S.tab === "scan") return scanView();
  if (S.tab !== "intel") return `<div class="content"><div class="page"><div class="empty"><div class="big">${ic(TABS.find((t) => t[0] === S.tab)[2])}</div><strong>${TABS.find((t) => t[0] === S.tab)[1]}</strong>Unchanged by this mockup. See the app-overview mockup.</div></div></div>`;
  const gate = `<button class="gate-pill gate ${S.roe ? "" : "off"}" data-act="sheet" data-s="roe">${ic("shield")} ${S.roe ? (isPhone() ? "Rules set" : "Rules of engagement set · scope enforced") : "Rules of engagement needed"}</button>`;
  const sub = `<nav class="subnav" aria-label="Intel">${SUBS.map((s) => `<button class="${S.sub === s[0] ? "on" : ""}" data-act="sub" data-s="${s[0]}">${ic(s[2])} ${s[1]}</button>`).join("")}${gate}</nav>`;
  if (!S.roe && S.sub !== "collect") return sub + `<div class="content"><div class="page"><div class="empty"><div class="big">${ic("shield")}</div><strong>Intel needs rules of engagement</strong>Say who authorized open-source collection, which kinds of information are allowed, which people are covered and how long to keep it. Collection runs only inside those rules and the project's scope.<button class="btn primary" style="margin-top:6px" data-act="sheet" data-s="roe">Set rules of engagement</button></div></div></div>`;
  const v = { graph: graphView, entities: entitiesView, collect: collectView, timeline: timelineView, analysis: analysisView }[S.sub]();
  return sub + v;
}

function appHtml() {
  const phone = isPhone();
  const side = phone ? "" : `<aside class="side"><div class="brand"><span class="logo">${ic("radar")}</span>FluidNettest</div>
    <button class="proj-switch"><span class="ticon">${ic("layers")}</span><span class="txt"><strong>${PROJECT.name}</strong><span class="sub">Client engagement</span></span></button>
    <div class="side-group">${TABS.map((t) => `<button class="nav-item ${S.tab === t[0] ? "on" : ""}" data-act="tab" data-t="${t[0]}">${ic(t[2])} ${t[1]}${t[0] === "intel" ? `<span class="count">${SUGGESTIONS.filter((s) => !S.dismissed.includes(s.id) && !S.findings.includes(s.id)).length}</span>` : ""}</button>`).join("")}</div>
    <div class="side-foot"><button class="nav-item">${ic("gear")} Settings</button></div></aside>`;
  const top = phone ? `<div class="appbar"><button class="icon-btn" aria-label="Projects">${ic("chevronLeft")}</button><span class="ttl">${S.tab === "intel" ? "Intel" : TABS.find((t) => t[0] === S.tab)[1]}</span><button class="icon-btn" aria-label="Settings">${ic("gear")}</button></div>` : "";
  const tabbar = phone ? `<nav class="tabbar">${TABS.map((t) => `<button class="tab ${S.tab === t[0] ? "on" : ""}" data-act="tab" data-t="${t[0]}"><span class="pill">${ic(t[2])}</span>${t[1]}</button>`).join("")}</nav>` : "";
  return `<div class="app">${side}<div class="main">${top}${body()}${tabbar}</div>${sheetHtml()}<div class="toasts">${S.toasts.map((t) => `<div class="toast ${t.kind}">${ic(t.kind === "error" ? "warning" : "check")}${esc(t.text)}</div>`).join("")}</div></div>`;
}

function render() {
  document.documentElement.dataset.theme = S.theme;
  const gq = document.activeElement?.id;
  const seg = (k, v, opts) => `<span class="seg">${opts.map((o) => `<button class="${v === o[0] ? "on" : ""}" data-act="mk" data-k="${k}" data-v="${o[0]}">${o[1]}</button>`).join("")}</span>`;
  const bar = `<div class="mk-bar"><strong>FluidNettest · Intel</strong><span class="mk-tag">Mockup · approved</span>
    ${innerWidth >= 760 ? `<span class="mk-group">Frame ${seg("frame", S.frame, [["desktop", "Desktop"], ["phone", "Phone"]])}</span>` : ""}
    <span class="mk-group">Theme ${seg("theme", S.theme, [["light", "Light"], ["dark", "Dark"]])}</span>
    <span class="mk-group">Start ${seg("roe", S.roe ? "set" : "none", [["set", "Rules set"], ["none", "No rules yet"]])}</span></div>`;
  const help = `<div class="mk-help"><h3>What to try</h3><ol>
    <li>Click people and domains in the <b>graph</b>. Facts show their source, grade and SHA-256. Drag nodes; zoom with the buttons.</li>
    <li>Drag the <b>As of</b> slider back to 2022: Jonas Weber's contractor link is current, later ones vanish.</li>
    <li>Open <b>birchwood-smiles.example</b> and <b>Jun Park</b>: outside scope or the people rules, so nothing is collected.</li>
    <li><b>Collect</b> → run <b>Domain footprint</b>: skipped steps say why.</li>
    <li><b>Entities</b>: merge the two Mara Okafors.</li>
    <li><b>Analysis</b>: create a finding, weigh the contradiction, turn on the local assistant.</li>
    <li>Then check <b>Findings → Report</b> with and without redaction, and <b>Overview</b>.</li>
    <li>Switch <b>Start</b> to <b>No rules yet</b> for the empty state.</li></ol>
    <p class="small muted">Keys: <span class="kbd">1</span>–<span class="kbd">5</span> switch Intel views, <span class="kbd">/</span> search, <span class="kbd">Esc</span> close. All names, places and data are made up.</p></div>`;
  let frame;
  if (innerWidth < 760) frame = `<div class="full"><div class="screen">${appHtml()}</div></div>`;
  else if (S.frame === "desktop") frame = `<div class="window"><div class="titlebar"><span class="dots"><span></span><span></span><span></span></span><span class="ttl">${PROJECT.name} · FluidNettest</span></div>${appHtml()}</div>`;
  else frame = `<div class="phone"><div class="screen"><div class="statusbar"><span>9:41</span><span></span></div>${appHtml()}<div class="navpill"><span></span></div></div></div>`;
  document.body.classList.toggle("narrow", innerWidth < 760);
  document.getElementById("mockup").innerHTML = bar + (innerWidth < 760 ? frame : `<div class="mk-stage">${frame}${help}</div>`);
  if (gq === "gq" || gq === "eq") { const el = document.getElementById(gq); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }
}

/* ------------------------------------------------------------------ Events */

const ANSWERS = {
  sum: `The practice's exposure comes mostly from people and handovers, not servers. A former contractor still controls the domain's technical contact<sup data-act="select" data-e="p3">1</sup>, the IT manager's work address is in a 2023 breach<sup data-act="select" data-e="exp1">2</sup>, and a public form reveals the username format<sup data-act="select" data-e="doc1">3</sup>. The patient portal shares a certificate with an older domain outside scope<sup data-act="select" data-e="dom5">4</sup>.`,
  phish: `Grounded in collected facts only: a "domain renewal" notice to the practice owner referencing the registrar<sup data-act="select" data-e="dom1">1</sup>; an "IT handover" message that appears to come from Copperline IT<sup data-act="select" data-e="org3">2</sup>; a Microsoft 365 sign-in prompt for staff<sup data-act="select" data-e="tech1">3</sup>. Check each against the agreed social engineering scope before use.`,
  gaps: `Not yet known: who holds admin access at Copperline IT<sup data-act="select" data-e="org3">1</sup>, whether t.lindqvist@ is a real address<sup data-act="select" data-e="em2">2</sup>, and where the portal's host is managed<sup data-act="select" data-e="ip1">3</sup>. Ask the client to add 203.0.113.40 to scope before any active check.`,
};

function act(d, el) {
  switch (d.act) {
    case "mk": if (d.k === "roe") S.roe = d.v === "set"; else S[d.k] = d.v; if (d.k === "frame") S.vb = fitBox(); break;
    case "tab": S.tab = d.t; break;
    case "sub": S.sub = d.s; break;
    case "select":
      if (!d.e) return;
      S.sel = d.e; S.query = S.sub === "graph" ? S.query : S.query;
      if (S.tab !== "intel") S.tab = "intel";
      if (!["graph", "entities"].includes(S.sub)) S.sub = "graph";
      S.sheet = isPhone() ? "entity" : null;
      break;
    case "openIntel": S.tab = "intel"; S.sub = "graph"; S.sel = d.e; break;
    case "tf": S.typeFilter = (el && el.tagName === "SELECT" ? el.value : d.t) || null; break;
    case "toggleInf": S.inferred = !S.inferred; break;
    case "now": S.asOf = MONTHS.length - 1; break;
    case "zoom": { const z = Number(d.z), v = S.vb; const cx = v.x + v.w / 2, cy = v.y + v.h / 2; v.w *= z; v.h *= z; v.x = cx - v.w / 2; v.y = cy - v.h / 2; break; }
    case "fit": S.vb = fitBox(); break;
    case "sheet": S.sheet = d.s; S.sheetEnt = d.e || null; break;
    case "source": S.sheet = "source"; S.sheetEnt = d.s; break;
    case "close": S.sheet = null; break;
    case "scrim": if (el.classList.contains("scrim")) S.sheet = null; else return; break;
    case "saveRoe": S.sheet = null; S.roe = true; toast("Rules of engagement saved and logged"); return;
    case "cat": S.roeCats[d.c] = el.checked; if (d.c === "staffPersonal" && el.checked) toast("Personal accounts need each person's written consent: add it to the authorization", "error"); return;
    case "saveCap": S.sheet = null; toast("Evidence saved · SHA-256 c41f9a02…"); return;
    case "askScope": S.sheet = "scope"; S.sheetEnt = d.e; break;
    case "addScope": { const e = byId(d.e); S.scopeAdds.push(e.label); e.scope = "in"; S.sheet = null; toast(`${e.label} added to scope; the change is logged with the approval`); return; }
    case "sendScan": S.scanTarget = byId(d.e).label; S.tab = "scan"; S.sheet = null; break;
    case "toolToast": toast(d.x); return;
    case "verify": { const e = byId(d.e); e.ver = true; e.conf = [e.conf[0][0] + "2", Math.max(e.conf[1], 85)]; EDGES.forEach((x) => { if (x[0] === e.id || x[1] === e.id) x[3] = true; }); toast("Marked verified by you, with your note in the log"); return; }
    case "newFinding": S.sheet = "finding"; S.sheetEnt = (SUGGESTIONS.find((s) => s.ent === d.e) || {}).id || null; S.sheetEntE = d.e; break;
    case "makeFinding": S.sheet = "finding"; S.sheetEnt = d.f; break;
    case "saveFinding": if (d.f && !S.findings.includes(d.f)) S.findings.push(d.f); S.sheet = null; toast("Finding created with its evidence · see Findings"); return;
    case "dismiss": S.dismissed.push(d.f); toast("Marked as not an issue"); return;
    case "merge": S.merged.push(d.b); EDGES.forEach((x) => { if (x[1] === d.b) x[1] = "p1"; }); byId("p1").attrs.push(["Username", "mokafor (document author)", "S9"]); if (S.sel === d.b) S.sel = "p1"; toast("Merged. Both sources kept; undo from the log"); return;
    case "linkDup": S.dismissed.push(d.b); toast("Kept as her account, link still marked inferred"); return;
    case "dismissDup": S.dismissed.push(d.b); toast("Kept separate"); return;
    case "run": S.run = { id: d.p, n: 0 }; tick(); break;
    case "runOn": S.tab = "intel"; S.sub = "collect"; S.sheet = null; S.run = { id: "people", on: d.e, n: 0 }; tick(); break;
    case "rep": S.report[d.k] = el.checked; break;
    case "aiOn": S.ai = true; break;
    case "ask": S.aiText = ANSWERS[d.q]; break;
    case "ach": document.getElementById("ach")?.scrollIntoView({ behavior: "smooth" }); return;
    case "noop": return;
    default: return;
  }
  render();
}

function tick() {
  const r = S.run;
  const len = r.on ? 3 : PLAYBOOKS.find((p) => p.id === r.id).steps.length;
  if (r.n >= len) return;
  setTimeout(() => { if (S.run !== r) return; r.n++; render(); tick(); }, 550);
}

document.addEventListener("click", (ev) => {
  const n = ev.target.closest("[data-node]");
  if (n && !dragMoved) { act({ act: "select", e: n.dataset.node }); return; }
  const el = ev.target.closest("[data-act]");
  if (!el || el.tagName === "INPUT" || el.tagName === "SELECT") return;
  act(el.dataset, el);
});
document.addEventListener("change", (ev) => { const el = ev.target; if (el.dataset?.act) act(el.dataset, el); });
document.addEventListener("input", (ev) => {
  const el = ev.target;
  if (el.id === "asof") { S.asOf = Number(el.value); render(); document.getElementById("asof")?.focus(); }
  if (el.id === "gq" || el.id === "eq") { S.query = el.value; render(); }
});
document.addEventListener("keydown", (ev) => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
  if (ev.key === "Escape") { if (S.sheet) { S.sheet = null; render(); } else if (typing) document.activeElement.blur(); return; }
  if (typing) return;
  if (ev.key === "Enter" && document.activeElement?.dataset?.node) { act({ act: "select", e: document.activeElement.dataset.node }); return; }
  if (S.tab === "intel" && /^[1-5]$/.test(ev.key)) { S.sub = SUBS[Number(ev.key) - 1][0]; render(); }
  if (ev.key === "/") { ev.preventDefault(); if (S.sub !== "graph" && S.sub !== "entities") { S.sub = "entities"; render(); } document.getElementById("gq")?.focus() || document.getElementById("eq")?.focus(); }
});

// Drag nodes and pan the graph.
let drag = null, dragMoved = false;
const toSvg = (svg, x, y) => { const p = svg.createSVGPoint(); p.x = x; p.y = y; return p.matrixTransform(svg.getScreenCTM().inverse()); };
document.addEventListener("pointerdown", (ev) => {
  const svg = ev.target.closest("#graph");
  if (!svg) return;
  dragMoved = false;
  const n = ev.target.closest("[data-node]");
  const p = toSvg(svg, ev.clientX, ev.clientY);
  drag = n ? { node: byId(n.dataset.node), dx: p.x - byId(n.dataset.node).x, dy: p.y - byId(n.dataset.node).y } : { pan: true, sx: ev.clientX, sy: ev.clientY, vb: { ...S.vb }, scale: S.vb.w / svg.clientWidth };
});
document.addEventListener("pointermove", (ev) => {
  if (!drag) return;
  const svg = document.getElementById("graph");
  if (!svg) return;
  if (drag.node) { const p = toSvg(svg, ev.clientX, ev.clientY); const nx = p.x - drag.dx, ny = p.y - drag.dy; if (Math.abs(nx - drag.node.x) + Math.abs(ny - drag.node.y) > 1) dragMoved = true; drag.node.x = nx; drag.node.y = ny; }
  else { const dx = ev.clientX - drag.sx, dy = ev.clientY - drag.sy; if (Math.abs(dx) + Math.abs(dy) > 3) dragMoved = true; S.vb.x = drag.vb.x - dx * drag.scale; S.vb.y = drag.vb.y - dy * drag.scale; }
  if (dragMoved) { svg.outerHTML = graphSvg(); document.getElementById("graph").classList.add("drag"); }
});
document.addEventListener("pointerup", () => { if (drag && dragMoved) { drag = null; setTimeout(() => (dragMoved = false), 0); render(); } drag = null; });
addEventListener("resize", render);

render();
