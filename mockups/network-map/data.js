"use strict";
// Made-up sample data for the network map mockup. Every name, address and result is invented.

// kind: [label, art or null, icon, tile colors, group title]
const KINDS = {
  internet: ["Internet", null, "globe", ["#5ac8fa", "#007aff"]],
  isp: ["Internet connection", null, "cloud", ["#64d2ff", "#0a84ff"]],
  router: ["Router", "router", "ap", ["#ffb340", "#ff9500"]],
  firewall: ["Firewall", null, "shield", ["#ff8a80", "#ff3b30"]],
  switch: ["Switch", null, "ethernet", ["#ffb340", "#e07b00"]],
  ap: ["Access point", null, "wifi", ["#ffb340", "#ff9500"]],
  server: ["Server", "server", "server", ["#5eb0ff", "#007aff"], "Servers and storage"],
  nas: ["Network storage", "server", "drive", ["#5eb0ff", "#007aff"], "Servers and storage"],
  computer: ["Computer", "laptop", "server", ["#aeaeb2", "#8e8e93"], "Computers"],
  phone: ["Phone or tablet", "phone", "phone", ["#d48cf5", "#af52de"], "Phones and tablets"],
  printer: ["Printer", "printer", "doc", ["#6fd3e3", "#30b0c7"], "Printers, cameras and TVs"],
  camera: ["Camera", "camera", "camera", ["#ff8a80", "#ff3b30"], "Printers, cameras and TVs"],
  tv: ["TV", "tv", "grid", ["#8e8cf0", "#5856d6"], "Printers, cameras and TVs"],
  iot: ["Smart device", "plug", "plug", ["#6fdc8c", "#34c759"], "Smart devices"],
  domain: ["Domain", null, "globe", ["#6fd3e3", "#30b0c7"]],
  site: ["Website or server name", null, "globe", ["#6fd3e3", "#30b0c7"]],
  cloudsvc: ["Cloud service", null, "cloud", ["#6fd3e3", "#30b0c7"]],
  cert: ["Certificate", null, "cert", ["#6fd3e3", "#30b0c7"]],
  person: ["Person", null, "person", ["#8e8cf0", "#5856d6"]],
  doc: ["Document", null, "doc", ["#8e8cf0", "#5856d6"]],
  account: ["Social or online account", null, "account", ["#ff9ec4", "#e0457b"]],
  email: ["Email address", null, "envelope", ["#ff9ec4", "#e0457b"]],
  org: ["Company", null, "org", ["#c7a98b", "#94704a"]],
  place: ["Place", null, "place", ["#c7a98b", "#94704a"]],
  vehicle: ["Vehicle", null, "vehicle", ["#c7a98b", "#94704a"]],
  interest: ["Financial interest", null, "interest", ["#c7a98b", "#94704a"]],
  tech: ["Technology", null, "tech", ["#6fd3e3", "#30b0c7"]],
  photo: ["Photo", null, "image", ["#8e8cf0", "#5856d6"]],
  message: ["Email message", null, "envelope", ["#8e8cf0", "#5856d6"]],
  other: ["Something else", null, "info", ["#aeaeb2", "#8e8e93"]],
  note: ["Note", null, "note", ["#ffe27a", "#ffcc00"]],
};
const INFRA = ["internet", "isp", "router", "firewall", "switch", "ap"];
const LAYER = { domain: "web", site: "web", cloudsvc: "web", cert: "web", tech: "web", account: "social", email: "social", org: "company", place: "company", vehicle: "company", interest: "company", person: "people", doc: "people", photo: "people", message: "people", other: "company", note: "note" };
const layerOf = (n) => LAYER[n.kind] || "net";

const TOOLS = {
  devices: ["Find devices", "network"], scan: ["Port scan", "radar"], wifi: ["Wi‑Fi survey", "wifi"], trace: ["Traceroute", "route"],
  tls: ["TLS and certificate", "lock"], dns: ["DNS lookup", "search"], rdap: ["Whois / RDAP", "info"], recon: ["Passive recon", "eye"],
  web: ["Website security", "globe"], domain: ["Domain and email", "envelope"], defcreds: ["Default credentials", "user"], audit: ["Server audit", "terminal"],
  cve: ["Vulnerability check", "bug"], collect: ["Collect: staff and roles", "person"], docs: ["Collect: document details", "doc"], social: ["Collect: online accounts", "account"], breach: ["Collect: known breaches", "shield"], capture: ["Packet capture", "packet"], you: ["You", "edit"],
};

// from: what each tool said, newest first: [tool, when, [[fact, value]…]]
// via: what it connects through; how: sure (confirmed) or guess (assumed); own: you set it, not a tool
const SEED = () => ({
  nodes: [
    { id: "inet", kind: "internet", name: "Internet", from: [] },
    { id: "isp", kind: "isp", name: "203.0.113.48", sub: "Harbor Fiber", via: "inet", how: "sure", from: [
      ["trace", "Today, 20:41", [["Path out", "2 hops to Harbor Fiber"]]], ["rdap", "Today, 20:38", [["Provider", "Harbor Fiber"], ["Network", "203.0.113.0/24"]]], ["devices", "Today, 20:31", [["Public address", "203.0.113.48"]]]] },
    { id: "rt", kind: "router", name: "gateway", ip: "10.20.0.1", via: "isp", how: "sure", room: "Back office", from: [
      ["trace", "Today, 20:41", [["Role", "First hop to the internet"]]], ["scan", "Today, 20:35", [["Open ports", "53 DNS, 80 HTTP, 443 HTTPS"]]], ["devices", "Today, 20:31", [["Address", "10.20.0.1"], ["MAC", "3C:4A:92:10:7E:01"], ["Maker", "Northwind Networks"]]]] },
    { id: "ap1", kind: "ap", name: "Front desk AP", ip: "10.20.0.2", via: "rt", how: "guess", room: "Reception", from: [
      ["wifi", "Yesterday, 16:10", [["Networks", "Birchwood-Staff, Birchwood-Guest"], ["Channels", "6 and 44"]]], ["devices", "Today, 20:31", [["Address", "10.20.0.2"], ["MAC", "3C:4A:92:22:10:A0"], ["Maker", "Northwind Networks"]]]] },
    { id: "ap2", kind: "ap", name: "Treatment AP", ip: "10.20.0.3", via: "rt", how: "guess", room: "Treatment rooms", from: [
      ["wifi", "Yesterday, 16:10", [["Networks", "Birchwood-Staff, Birchwood-Guest"], ["Channels", "11 and 100"]]], ["devices", "Today, 20:31", [["Address", "10.20.0.3"], ["MAC", "3C:4A:92:22:10:C4"], ["Maker", "Northwind Networks"]]]] },
    { id: "srv", kind: "server", name: "files-01", ip: "10.20.0.10", via: "rt", how: "guess", room: "Back office", from: [
      ["tls", "Today, 20:44", [["Certificate", "portal.birchwood-dental.example"]]], ["cve", "Today, 20:40", [["Known weaknesses", "None for the versions found"]]], ["scan", "Today, 20:35", [["Open ports", "443 HTTPS, 445 SMB, 3389 Remote Desktop"], ["System", "Windows Server"]]], ["devices", "Today, 20:31", [["Address", "10.20.0.10"], ["MAC", "18:C0:4D:7A:3B:10"], ["Maker", "Ferro Systems"]]]],
      problems: [["medium", "Remote Desktop is open to the whole network", "Port scan"]] },
    { id: "nas", kind: "nas", name: "backup-nas", ip: "10.20.0.11", via: "rt", how: "guess", room: "Back office", from: [
      ["audit", "Today, 20:52", [["System", "Larkspur OS 7.2"], ["Disk", "71% full"]]], ["scan", "Today, 20:35", [["Open ports", "22 SSH, 445 SMB, 2375 Docker API"], ["System", "Larkspur OS 7.1"]]], ["devices", "Today, 20:31", [["Address", "10.20.0.11"], ["MAC", "00:11:32:AB:5C:11"], ["Maker", "Larkspur Storage"]]]],
      problems: [["high", "Docker API open without a password", "Port scan"]] },
    { id: "xray", kind: "computer", name: "imaging-pc", ip: "10.20.0.40", via: "rt", how: "guess", room: "Treatment rooms", from: [
      ["scan", "Today, 20:35", [["Open ports", "445 SMB"], ["System", "Windows"]]], ["devices", "Today, 20:31", [["Address", "10.20.0.40"], ["MAC", "18:C0:4D:11:92:40"], ["Maker", "Ferro Systems"]]]] },
    { id: "fd1", kind: "computer", name: "frontdesk-1", ip: "10.20.0.51", via: "rt", how: "guess", room: "Reception", from: [
      ["docs", "Today, 21:05", [["Seen in", "brochure-2026.pdf"]]], ["scan", "Today, 20:35", [["Open ports", "None"]]], ["devices", "Today, 20:31", [["Address", "10.20.0.51"], ["MAC", "18:C0:4D:11:92:51"], ["Maker", "Ferro Systems"]]]] },
    { id: "me", kind: "computer", name: "This computer", ip: "10.20.0.88", via: "ap1", how: "sure", room: "", from: [
      ["wifi", "Today, 20:30", [["Connected to", "Birchwood-Staff on Front desk AP"], ["Signal", "−52 dBm"]]], ["devices", "Today, 20:31", [["Address", "10.20.0.88"]]]] },
    { id: "tab", kind: "phone", name: "tablet-room2", ip: "10.20.0.62", via: "rt", how: "guess", room: "Treatment rooms", from: [["devices", "Today, 20:31", [["Address", "10.20.0.62"], ["MAC", "Randomized"]]]] },
    { id: "desk", kind: "phone", name: "desk-phone", ip: "10.20.0.61", via: "rt", how: "guess", room: "Reception", from: [
      ["scan", "Today, 20:35", [["Open ports", "80 HTTP, 5060 SIP"]]], ["devices", "Today, 20:31", [["Address", "10.20.0.61"], ["Maker", "Quillmark"]]]] },
    { id: "pr", kind: "printer", name: "printer-office", ip: "10.20.0.31", via: "rt", how: "guess", room: "Back office", from: [
      ["scan", "Today, 20:35", [["Open ports", "80 HTTP, 631 Printing, 9100 Raw printing"]]], ["devices", "Today, 20:31", [["Address", "10.20.0.31"], ["MAC", "A4:5D:36:02:88:31"], ["Maker", "Quillmark"]]]] },
    { id: "cam", kind: "camera", name: "cam-entrance", ip: "10.20.0.70", via: "rt", how: "guess", room: "Reception", from: [
      ["defcreds", "Today, 20:48", [["Factory password", "Still works"]]], ["scan", "Today, 20:35", [["Open ports", "23 Telnet, 80 HTTP, 554 Video"]]], ["devices", "Today, 20:31", [["Address", "10.20.0.70"], ["MAC", "9C:8E:CD:0A:55:70"], ["Maker", "Owlwatch"]]]],
      problems: [["critical", "Factory password still works", "Default credentials"], ["high", "Telnet is open", "Port scan"]] },
    { id: "tv", kind: "tv", name: "waiting-room-tv", ip: "10.20.0.80", via: "rt", how: "guess", room: "Reception", from: [["devices", "Today, 20:31", [["Address", "10.20.0.80"], ["MAC", "F0:99:B6:3C:21:80"], ["Maker", "Vistabright"]]]] },

    { id: "dom", kind: "domain", name: "birchwood-dental.example", from: [
      ["domain", "Today, 20:58", [["Email protection", "DMARC only monitors (p=none)"]]], ["rdap", "Today, 20:38", [["Registrar", "Sample Names Ltd"], ["Expires", "14 Aug 2027"]]], ["dns", "Today, 20:37", [["Records", "9 records"]]]],
      problems: [["medium", "Others can send mail as this domain", "Domain and email"]] },
    { id: "www", kind: "site", name: "www", full: "www.birchwood-dental.example", ip: "198.51.100.24", from: [
      ["web", "Today, 20:56", [["Grade", "B, 2 things to improve"]]], ["dns", "Today, 20:37", [["Address", "198.51.100.24"]]]] },
    { id: "portal", kind: "site", name: "portal", full: "portal.birchwood-dental.example", ip: "203.0.113.48", from: [
      ["tls", "Today, 20:44", [["Certificate", "Expires in 23 days"]]], ["recon", "Today, 20:39", [["Found in", "Public certificate logs"]]], ["dns", "Today, 20:39", [["Address", "203.0.113.48"]]]],
      problems: [["medium", "Certificate expires in 23 days", "TLS and certificate"]] },
    { id: "mail", kind: "cloudsvc", name: "Mail provider", sub: "Postbox Cloud", from: [["dns", "Today, 20:37", [["Mail server", "mx.postbox-cloud.example"]]]] },

    { id: "cms", kind: "tech", name: "Siteleaf CMS 6.2", from: [["collect", "Today, 21:02", [["Seen on", "www.birchwood-dental.example"]]]] },
    { id: "ortho", kind: "domain", name: "birchwood-ortho.example", sub: "Outside the scope", lead: true, from: [["recon", "Today, 20:39", [["Found in", "The same certificate as the main site"]]]] },

    { id: "co", kind: "org", name: "Birchwood Dental", sub: "The client", from: [["collect", "Today, 21:02", [["Phone", "555 0142"], ["Address", "12 Birchwood Lane"]]]] },
    { id: "hold", kind: "org", name: "Birchwood Holdings", sub: "Parent company", from: [["you", "Today, 21:20", [["Seen in", "Company register"]]]] },
    { id: "prop", kind: "interest", name: "Falk Properties", sub: "Director", from: [["you", "Today, 21:22", [["Role", "Director"], ["Seen in", "Public filing, 2025"]]]] },
    { id: "office", kind: "place", name: "Main office", sub: "12 Birchwood Lane", from: [["collect", "Today, 21:02", [["Address", "12 Birchwood Lane"], ["Seen on", "Contact page"]]]] },
    { id: "van", kind: "vehicle", name: "Company van", sub: "White, with logo", from: [["you", "Today, 21:25", [["Seen at", "Main office"]]]] },

    { id: "fb", kind: "account", name: "Birchwood Dental", sub: "Facebook", from: [["social", "Today, 21:10", [["Address", "facebook.example/birchwood-dental"], ["Linked from", "www.birchwood-dental.example"]]]] },
    { id: "ig", kind: "account", name: "@birchwood.dental", sub: "Instagram", from: [["social", "Today, 21:10", [["Address", "instagram.example/birchwood.dental"], ["Linked from", "www.birchwood-dental.example"]]]] },
    { id: "li", kind: "account", name: "Birchwood Dental", sub: "LinkedIn", from: [["social", "Today, 21:10", [["Address", "linkedin.example/company/birchwood-dental"], ["Linked from", "www.birchwood-dental.example"]]]] },
    { id: "rev", kind: "account", name: "Reviews page", sub: "Review site", from: [["social", "Today, 21:10", [["Linked from", "www.birchwood-dental.example"]]]] },
    { id: "fake", kind: "account", name: "Birchwood Offers", sub: "Facebook", from: [["you", "Today, 21:16", [["Address", "facebook.example/birchwood-offers"], ["Linked from", "Nowhere on the client's site"]]]],
      problems: [["medium", "May be a fake page using the client's name", "Collect"]] },
    { id: "limara", kind: "account", name: "Mara Ellison", sub: "LinkedIn, work profile", from: [["social", "Today, 21:10", [["Address", "linkedin.example/in/mara-ellison"], ["Role", "Practice manager"]]]] },

    { id: "em1", kind: "email", name: "info@", full: "info@birchwood-dental.example", from: [["collect", "Today, 21:02", [["Seen on", "Contact page"]]]] },
    { id: "em2", kind: "email", name: "m.ellison@", full: "m.ellison@birchwood-dental.example", from: [["breach", "Today, 21:12", [["Known breaches", "2, newest in 2024"]]], ["collect", "Today, 21:02", [["Seen on", "Team page"]]]],
      problems: [["medium", "In 2 known breaches", "Known breaches"]] },
    { id: "em3", kind: "email", name: "l.ortiz@", full: "l.ortiz@birchwood-dental.example", sub: "From the name pattern", from: [["collect", "Today, 21:02", [["Worked out from", "The pattern of 2 known addresses"]]]] },

    // For people, via is who they report to.
    { id: "ines", kind: "person", name: "Dr. Ines Falk", sub: "Owner, dentist", from: [["collect", "Today, 21:02", [["Role", "Owner, dentist"], ["Seen on", "Team page"]]]] },
    { id: "mara", kind: "person", name: "Mara Ellison", sub: "Practice manager", via: "ines", how: "sure", why: "The team page says so.", from: [["collect", "Today, 21:02", [["Role", "Practice manager"], ["Work email", "m.ellison@birchwood-dental.example"]]]] },
    { id: "sam", kind: "person", name: "Sam Okoro", sub: "Hygienist", via: "ines", how: "guess", from: [["collect", "Today, 21:02", [["Role", "Hygienist"]]]] },
    { id: "lena", kind: "person", name: "Lena Ortiz", sub: "Receptionist", via: "mara", how: "guess", from: [["collect", "Today, 21:02", [["Role", "Receptionist"]]]] },
    { id: "theo", kind: "person", name: "Theo Brandt", sub: "IT contractor", via: "mara", how: "guess", from: [["collect", "Today, 21:02", [["Role", "IT contractor"]]]] },
    { id: "pdf", kind: "doc", name: "brochure-2026.pdf", from: [["docs", "Today, 21:05", [["Author", "mellison"], ["Made on", "FRONTDESK-1"], ["Made with", "Leaflet Writer 11"]]]] },
  ],
  links: [
    { id: "l1", a: "portal", b: "isp", label: "Points to", how: "sure", why: "DNS gives portal the same public address this network uses." , tool: "dns" },
    { id: "l2", a: "portal", b: "srv", label: "Served by", how: "sure", why: "The certificate seen from the internet is the same one files-01 shows inside the network.", tool: "tls" },
    { id: "l3", a: "dom", b: "www", label: "Name in", how: "sure", why: "Found with a DNS lookup.", tool: "dns" },
    { id: "l4", a: "dom", b: "portal", label: "Name in", how: "sure", why: "Found in public certificate logs.", tool: "recon" },
    { id: "l5", a: "dom", b: "mail", label: "Mail goes to", how: "sure", why: "The domain's MX record.", tool: "dns" },
    { id: "l6", a: "pdf", b: "fd1", label: "Made on", how: "sure", why: "The computer name saved inside the PDF matches this device's name.", tool: "docs" },
    { id: "l7", a: "pdf", b: "mara", label: "Written by", how: "guess", why: "The author name “mellison” looks like Mara Ellison's email name.", tool: "docs" },
    { id: "l8", a: "mara", b: "fd1", label: "Probably uses", how: "guess", why: "Mara seems to have made a document on this computer.", tool: "docs" },
    { id: "c1", a: "co", b: "dom", label: "Owns", how: "sure", why: "The registration record names the company.", tool: "rdap" },
    { id: "c2", a: "hold", b: "co", label: "Owns", how: "sure", why: "Written in the company register." },
    { id: "c3", a: "ines", b: "prop", label: "Director of", how: "sure", why: "Named in a public filing." },
    { id: "c4", a: "co", b: "office", label: "Office", how: "sure", why: "The address on the contact page.", tool: "collect" },
    { id: "c5", a: "co", b: "van", label: "Owns", how: "guess", why: "It has the company's logo on it." },
    { id: "c6", a: "ines", b: "co", label: "Owner of", how: "sure", why: "The team page says so.", tool: "collect" },
    { id: "s1", a: "co", b: "fb", label: "Company page", how: "sure", why: "The company's website links to it.", tool: "social" },
    { id: "s2", a: "co", b: "ig", label: "Company page", how: "sure", why: "The company's website links to it.", tool: "social" },
    { id: "s3", a: "co", b: "li", label: "Company page", how: "sure", why: "The company's website links to it.", tool: "social" },
    { id: "s4", a: "co", b: "rev", label: "Company page", how: "sure", why: "The company's website links to it.", tool: "social" },
    { id: "s5", a: "fake", b: "co", label: "Uses the name of", how: "guess", why: "It uses the company's name, but the company's website doesn't link to it.", tool: "social" },
    { id: "s6", a: "mara", b: "limara", label: "Work profile", how: "guess", why: "Same name, role and company.", tool: "social" },
    { id: "s7", a: "sam", b: "ig", label: "Posts on", how: "guess", why: "Posts there are signed “Sam”.", tool: "social" },
    { id: "e1", a: "co", b: "em1", label: "Contact address", how: "sure", why: "It's on the contact page.", tool: "collect" },
    { id: "e2", a: "mara", b: "em2", label: "Uses", how: "sure", why: "It's next to Mara's name on the team page.", tool: "collect" },
    { id: "e3", a: "lena", b: "em3", label: "Probably uses", how: "guess", why: "Worked out from the pattern of other addresses.", tool: "collect" },
    { id: "w1", a: "www", b: "cms", label: "Built with", how: "sure", why: "The website's pages say so.", tool: "collect" },
    { id: "w2", a: "dom", b: "ortho", label: "Same certificate", how: "guess", why: "Both names are on one public certificate.", tool: "recon" },
    { id: "m1", a: "theo", b: "srv", label: "Looks after", how: "sure", own: true },
    { id: "m2", a: "theo", b: "nas", label: "Looks after", how: "sure", own: true },
    { id: "m3", a: "theo", b: "portal", label: "Can sign in to", how: "sure", own: true },
    { id: "m4", a: "mara", b: "mail", label: "Admin of", how: "sure", own: true },
    { id: "m5", a: "lena", b: "fb", label: "Can post on", how: "sure", own: true },
  ],
  pos: {},
  hidden: [],
  dismissed: [],
});

const NEW_DEVICE = { id: "new1", kind: "phone", name: "tablet-room3", ip: "10.20.0.63", via: "rt", how: "guess", room: "", isNew: true, from: [["devices", "Just now", [["Address", "10.20.0.63"], ["MAC", "Randomized"]]]] };

// What the facts add up to when tools are put side by side.
const INSIGHTS = [
  { id: "i4", icon: "account", tone: "warn", sel: "fake", title: "“Birchwood Offers” may be a fake page", text: "It uses the client's name on Facebook, but the client's website doesn't link to it.", from: "Online accounts and Website pages" },
  { id: "i1", icon: "link", tone: "warn", sel: "l2", title: "The public site “portal” runs on files-01", text: "Same certificate outside and inside, so files-01 can be reached from the internet.", from: "TLS, DNS and Port scan" },
  { id: "i2", icon: "warning", tone: "bad", sel: "cam", title: "cam-entrance is the weakest spot", text: "Its factory password still works and Telnet is open.", from: "Default credentials and Port scan" },
  { id: "i3", icon: "compare", tone: "info", sel: "nas", title: "Two tools disagree about backup-nas", text: "Port scan says version 7.1, Server audit says 7.2. The audit is newer and signed in, so it wins.", from: "Port scan and Server audit" },
];
const ADDABLE = ["switch", "ap", "router", "firewall", "server", "computer", "phone", "printer", "camera", "tv", "iot", "cloudsvc", "person", "account", "email", "org", "place", "vehicle", "doc", "note"];
