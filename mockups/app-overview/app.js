"use strict";
// FluidNettest clickable mockup. It only simulates the app: every name, address and result
// below is made up. Not app code, never shipped. See mockups/README.md.
const ICONS = {"sidebar": "M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM9 5v14M5.5 8.5h1.5M5.5 11h1.5","inspector": "M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM15 5v14M17 8.5h1.5M17 11h1.5","cursor": "M6 3.5l12 7.2-5.3 1.3 3.2 5.6-2.2 1.3-3.2-5.6L6.8 17z","cable": "M5 19c0-6 3-7 7-7s7-1 7-7M3.5 17.5l3 3M17.5 3.5l3 3","note": "M5 4h14v11l-5 5H5zM14 20v-5h5M8 9h8M8 12.5h5","trash": "M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5","envelope": "M3.5 6.5h17v11h-17zM3.5 7l8.5 6.5L20.5 7","play": "M8 5.5v13l10.5-6.5z","pause": "M8 5.5v13M16 5.5v13","step": "M6 5.5v13l9-6.5zM18 5.5v13","back": "M18 5.5v13L9 12zM6 5.5v13","start": "M20.5 6.5v11L13 12zM12.5 6.5v11L5 12zM3.5 6v12","reset": "M5 12a7 7 0 1 0 2.1-5M5 4.5v4h4","forward": "M3.5 6.5v11l8-5.5zM12 6.5v11l8-5.5z","clock": "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 7.5V12l3 2","plus": "M12 5v14M5 12h14","minus": "M5 12h14","folder": "M3.5 7V18a1 1 0 0 0 1 1h15a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1h-8L9.5 5.5H4.5a1 1 0 0 0-1 1z","save": "M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6","undo": "M9 6L4.5 10.5 9 15M5 10.5h9a5 5 0 0 1 0 10h-3","redo": "M15 6l4.5 4.5L15 15M19 10.5h-9a5 5 0 0 0 0 10h3","gear": "M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM12 3l1.4 2.3 2.6-.6.6 2.6L19 8.6l-1 2.4 1 2.4-2.4 1.3-.6 2.6-2.6-.6L12 21l-1.4-2.3-2.6.6-.6-2.6L5 15.4l1-2.4-1-2.4 2.4-1.3.6-2.6 2.6.6z","search": "M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5L20 20","close": "M6 6l12 12M18 6L6 18","power": "M12 3.5v8M7.2 6.6a7 7 0 1 0 9.6 0","terminal": "M3.5 5h17v14h-17zM7 9.5l3 2.5-3 2.5M12.5 15h4.5","chevronDown": "M6 9.5l6 6 6-6","chevronRight": "M9.5 6l6 6-6 6","filter": "M4 6h16M7 12h10M10 18h4","info": "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 11v5.5M12 7.6v.2","history": "M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5v3.7h3.7M12 8v4.5l3 1.8","download": "M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14","upload": "M12 15V4M7.5 8.5L12 4l4.5 4.5M5 19.5h14","zoomIn": "M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5L20 20M10.5 8v5M8 10.5h5","zoomOut": "M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5L20 20M8 10.5h5","fit": "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5","doc": "M6 3.5h8l4 4v13H6zM14 3.5v4h4","sparkle": "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z","globe": "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM3.5 12h17M12 3.5c2.6 2.3 3.6 5.3 3.6 8.5s-1 6.2-3.6 8.5c-2.6-2.3-3.6-5.3-3.6-8.5s1-6.2 3.6-8.5z","network": "M12 4v5M6 15v-3h12v3M4 15h4v5H4zM10 15h4v5h-4zM16 15h4v5h-4zM10 4h4v5h-4z","keyboard": "M3 7h18v10H3zM6.5 10h1M10 10h1M13.5 10h1M17 10h1M7.5 14h9","check": "M5 12.5l4.5 4.5L19 7.5","warning": "M12 4l9 16H3zM12 10v4.5M12 17.3v.2","copy": "M8.5 8.5h11v11h-11zM15.5 8.5v-4h-11v11h4","duplicate": "M8.5 8.5h11v11h-11zM15.5 8.5v-4h-11v11h4M14 12v4M12 14h4","lock": "M6.5 11h11v9h-11zM8.5 11V8a3.5 3.5 0 0 1 7 0v3","wifi": "M4 9.5a11 11 0 0 1 16 0M7 12.8a6.5 6.5 0 0 1 10 0M10 16a2.5 2.5 0 0 1 4 0M12 19v.2","list": "M8.5 6.5h11M8.5 12h11M8.5 17.5h11M4.5 6.5h.2M4.5 12h.2M4.5 17.5h.2","eye": "M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z","layers": "M12 4l8.5 4.5L12 13 3.5 8.5zM3.5 12.5L12 17l8.5-4.5M3.5 16.5L12 21l8.5-4.5","book": "M4 5.5c2.7-1 5.3-1 8 .5 2.7-1.5 5.3-1.5 8-.5v13c-2.7-1-5.3-1-8 .5-2.7-1.5-5.3-1.5-8-.5zM12 6v13","graduation": "M12 5l9.5 4.5L12 14 2.5 9.5zM6.5 11.5V16c1.5 1.5 3.4 2.2 5.5 2.2s4-.7 5.5-2.2v-4.5M21.5 9.5V15","arrows": "M4 8.5h15M15.5 5l3.5 3.5-3.5 3.5M20 15.5H5M8.5 12L5 15.5 8.5 19","github": "M9 19c-4 1.3-4-2-5.6-2.5M15 21v-3.4a3 3 0 0 0-.8-2.3c2.8-.3 5.6-1.4 5.6-6.1a4.7 4.7 0 0 0-1.3-3.3 4.4 4.4 0 0 0-.1-3.3s-1-.3-3.4 1.3a11.6 11.6 0 0 0-6 0C6.6 2.3 5.6 2.6 5.6 2.6a4.4 4.4 0 0 0-.1 3.3 4.7 4.7 0 0 0-1.3 3.3c0 4.7 2.8 5.8 5.6 6.1a3 3 0 0 0-.8 2.3V21","cloud": "M7 18.5h10.5a4 4 0 0 0 .6-8 6 6 0 0 0-11.6-1A4.5 4.5 0 0 0 7 18.5z","server": "M4 4.5h16v6H4zM4 13.5h16v6H4zM7.5 7.5h.2M7.5 16.5h.2M11 7.5h6M11 16.5h6","drive": "M3.5 13.5l2.5-8h12l2.5 8v5h-17zM3.5 13.5h17M7 16h.2M10 16h.2","share": "M4 6.5h16v9H4zM9 19.5h6M12 15.5v4M8 11h.2M12 11h.2M16 11h.2","bolt": "M13 3L5 13.5h6L10 21l8-10.5h-6z","key": "M14.5 4a5.5 5.5 0 1 1-4.9 8L4 17.6V20h2.4v-1.8h1.8v-1.8H10l1.5-1.5A5.5 5.5 0 0 1 14.5 4zM16 7.5h.2","calendar": "M4.5 6h15v14h-15zM4.5 10h15M8.5 3.5V7M15.5 3.5V7","refresh": "M19 12a7 7 0 1 1-2.1-5M19 4.5v4h-4","radar": "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 7.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM12 12l5.5-5.5","grid": "M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z","chevronLeft": "M14.5 6l-6 6 6 6","ethernet": "M4 6.5h16v10H4zM8 16.5v3M16 16.5v3M7.5 10h9M7.5 13h9","phone": "M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2"};

Object.assign(ICONS, {
  bluetooth: "M7 7.5l10 9-5 4.5V3l5 4.5-10 9",
  antenna: "M12 10v10.5M9 20.5h6M8.5 6.5a5 5 0 0 0 0 7M15.5 6.5a5 5 0 0 1 0 7M6 4a8.5 8.5 0 0 0 0 12M18 4a8.5 8.5 0 0 1 0 12M12 8.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z",
  nfc: "M7 7.5c2 3 2 6 0 9M10.5 5c3 4.5 3 9.5 0 14M14 3.5c4 5.5 4 11.5 0 17",
  shield: "M12 3.5l7.5 3v5.5c0 4.5-3.2 7.6-7.5 8.5-4.3-.9-7.5-4-7.5-8.5V6.5z",
  pulse: "M3 12h4l2.5-6 4 12 2.5-6H21",
  chart: "M4 20V10M10 20V4M16 20v-7M21.5 20h-19",
  plug: "M9 3.5V8M15 3.5V8M6.5 8h11v3a5.5 5.5 0 0 1-11 0zM12 16.5v4",
  route: "M6 19a2 2 0 1 1 0-4 2 2 0 0 1 0 4zM18 9a2 2 0 1 1 0-4 2 2 0 0 1 0 4zM8 17h7.5a3 3 0 0 0 0-6h-7a3 3 0 0 1 0-6H16",
  speed: "M4.5 17a8.5 8.5 0 1 1 15 0M12 13.5l4-5M12 12.5a1.5 1.5 0 1 1 0 3",
  bug: "M8.5 8.5h7v6.5a3.5 3.5 0 0 1-7 0zM9.5 8.5a2.5 2.5 0 0 1 5 0M4.5 11h4M15.5 11h4M4.5 16h4M15.5 16h4M12 11v7",
  user: "M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4.5 20.5c1-3.6 4-5.5 7.5-5.5s6.5 1.9 7.5 5.5",
  packet: "M4 7l8-3.5L20 7v10l-8 3.5L4 17zM4 7l8 3.5L20 7M12 10.5v10",
  battery: "M3.5 8h15v8h-15zM20.5 10.5v3M6 10.5h5v3H6z",
});

const ic = (n, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n] || ICONS.info}"/></svg>`;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const soon = (v) => (v ? `<span class="soon" title="Planned for ${v}">Planned ${v}</span>` : "");

/* ------------------------------------------------------------------ Made-up data */

const NET = {
  ssid: "Maple-House-5G", kind: "Wi‑Fi", band: "5 GHz · channel 44", local: "192.168.50.23", prefix: 24,
  public: "203.0.113.48", owner: "Lakeside Fiber · NL", gateway: "192.168.50.1", dns: ["192.168.50.1", "9.9.9.9"],
  privateDns: "dns.example.net", cidr: "192.168.50.0/24", hostname: "this-phone",
  ifaces: [["wlan0", "192.168.50.23\nfe80::1c2b:7aff:fe11:9d04", "Randomized MAC"], ["rmnet0", "100.72.14.9", "Mobile data (standby)"]],
};

const SERVICES = { 21: "FTP", 22: "SSH", 23: "Telnet", 53: "DNS", 80: "HTTP", 443: "HTTPS", 445: "SMB", 554: "RTSP", 631: "IPP printing", 1883: "MQTT", 2375: "Docker API", 3306: "MySQL", 3389: "Remote Desktop", 5000: "NAS web admin", 5432: "PostgreSQL", 6379: "Redis", 8008: "Cast", 8009: "Cast (TLS)", 8123: "Home hub web", 9100: "Raw printing", 32400: "Media server" };
const BANNERS = { 22: "SSH-2.0-OpenSSH_9.6", 23: "BusyBox telnetd (login:)", 53: "dnsmasq-2.90", 80: "HTTP/1.1 200 OK · nginx", 443: "TLS 1.3 · self-signed certificate", 445: "SMB 3.1.1", 554: "RTSP/1.0 401 Unauthorized", 631: "CUPS 2.4", 1883: "MQTT 3.1.1 · no auth required", 2375: "Docker Engine API 27.3 (no TLS)", 3389: "RDP · NLA required", 5000: "HTTP/1.1 302 → /login", 8008: "HTTP/1.1 200 · cast", 8009: "TLS", 8123: "HTTP/1.1 200 · home hub", 9100: "PJL ready", 32400: "HTTP/1.1 401" };
const RISKY = {
  23: ["Telnet sends everything, passwords included, in clear text.", "high"],
  21: ["FTP sends passwords in clear text.", "medium"],
  2375: ["The Docker API without TLS gives anyone full control of the host.", "high"],
  6379: ["Redis is often exposed without a password.", "high"],
  3389: ["Remote Desktop open to the network is a common way in.", "medium"],
  445: ["SMB beyond the local network is risky.", "medium"],
  1883: ["MQTT without TLS often has no password.", "medium"],
};

const DEVICES = [
  { ip: "192.168.50.1", name: "gateway.lan", kind: "Router", vendor: "Northwind Networks", mac: "3C:4A:92:10:7E:01", ports: [53, 80, 443], svc: ["UPnP", "DNS"] },
  { ip: "192.168.50.10", name: "nas", kind: "NAS", vendor: "Larkspur Storage", mac: "00:11:32:AB:5C:10", ports: [22, 80, 443, 445, 2375, 5000, 32400], svc: ["SMB", "Docker", "mDNS"] },
  { ip: "192.168.50.14", name: "homeassistant", kind: "Smart home hub", vendor: "Pinecone Boards", mac: "DC:A6:32:44:19:0E", ports: [22, 1883, 8123], svc: ["mDNS", "MQTT"] },
  { ip: "192.168.50.23", name: "this-phone", kind: "Phone", vendor: "", mac: "", ports: [], svc: [], self: true },
  { ip: "192.168.50.31", name: "printer-office", kind: "Printer", vendor: "Quillmark", mac: "A4:5D:36:02:88:31", ports: [80, 443, 631, 9100], svc: ["IPP", "Bonjour"] },
  { ip: "192.168.50.40", name: "living-room-tv", kind: "TV", vendor: "Vistabright", mac: "F0:99:B6:3C:21:40", ports: [8008, 8009], svc: ["Cast", "UPnP"] },
  { ip: "192.168.50.52", name: "cam-porch", kind: "Camera", vendor: "Owlwatch", mac: "9C:8E:CD:0A:55:52", ports: [23, 80, 554], svc: ["RTSP"], isNew: true },
  { ip: "192.168.50.60", name: "desktop-studio", kind: "Computer", vendor: "Ferro Systems", mac: "18:C0:4D:7A:3B:60", ports: [22, 3389], svc: ["SSH"] },
  { ip: "192.168.50.77", name: "", kind: "", vendor: "Unknown vendor", mac: "52:1F:00:6E:C2:77", ports: [], svc: [] },
];

const PRESETS = [
  { id: "quick", title: "Quick", text: "Top 100 ports", time: "~5 s", ms: 3000, ports: null },
  { id: "web", title: "Web", text: "80, 443, 8080, 8443…", time: "~2 s", ms: 1800, ports: [80, 81, 443, 5000, 8000, 8008, 8080, 8123, 8443, 32400] },
  { id: "remote", title: "Remote access", text: "SSH, RDP, VNC, Telnet", time: "~2 s", ms: 1800, ports: [22, 23, 2222, 3389, 5900] },
  { id: "db", title: "Databases", text: "MySQL, Postgres, Redis…", time: "~2 s", ms: 1800, ports: [1433, 2375, 3306, 5432, 6379, 9200, 27017] },
  { id: "iot", title: "IoT and cameras", text: "RTSP, MQTT, UPnP…", time: "~2 s", ms: 1800, ports: [23, 80, 443, 554, 1883, 1900, 8008, 8009, 9100] },
  { id: "full", title: "Full", text: "All 65,535 ports", time: "1 to 4 min", ms: 6500, ports: null },
  { id: "custom", title: "Custom", text: "Your own list or range", time: "", ms: 2000, ports: [] },
];

let FINDINGS = [
  { id: 1, title: "Telnet open on cam-porch", target: "192.168.50.52:23", sev: "high", status: "open", cwe: "CWE-319", source: "Port scan", detail: "The camera accepts Telnet logins. Telnet sends the username and password in clear text, so anyone on the network can read them.", fix: "Turn off Telnet in the camera's settings, or update its firmware. Put cameras on their own network.", cvss: { AV: "A", AC: "L", PR: "N", UI: "N", C: "H", I: "H", A: "L" }, evidence: [["Port scan", "2026-12-05 21:14", "9f2c1a7e44b0d3c8", "23/tcp open telnet\nBanner: BusyBox telnetd (login:)"]] },
  { id: 2, title: "Docker API exposed without TLS", target: "nas:2375", sev: "high", status: "open", cwe: "CWE-306", source: "Port scan", detail: "Port 2375 answers Docker API calls with no TLS and no authentication.", fix: "Bind the Docker API to a Unix socket only, or require TLS client certificates on port 2376.", cvss: { AV: "A", AC: "L", PR: "N", UI: "N", C: "H", I: "H", A: "H" }, evidence: [["Port scan", "2026-12-05 21:14", "4b8a0c9d21e7f560", "2375/tcp open docker\nBanner: Docker Engine API 27.3 (no TLS)"]] },
  { id: 3, title: "Certificate expires in 23 days", target: "nas.home.arpa:443", sev: "medium", status: "open", cwe: "CWE-298", source: "TLS check", detail: "The certificate for nas.home.arpa expires on 29 December 2026.", fix: "Renew the certificate, or set up automatic renewal.", cvss: null, evidence: [] },
  { id: 4, title: "DMARC policy only monitors (p=none)", target: "maplehouse.example", sev: "medium", status: "open", cwe: "CWE-290", source: "Domain and email", detail: "Mail that fails SPF and DKIM is still delivered, so others can send mail as this domain.", fix: "Move the DMARC policy to p=quarantine, then p=reject.", cvss: null, evidence: [] },
  { id: 5, title: "SSH allows password login", target: "homeassistant:22", sev: "low", status: "fixed", cwe: "CWE-307", source: "Server audit", detail: "PasswordAuthentication was set to yes.", fix: "Use keys only: PasswordAuthentication no.", cvss: null, evidence: [] },
];

const HOSTS = [
  { id: "nas", name: "nas", address: "192.168.50.10", user: "admin", port: 22, auth: "key", fp: "SHA256:qX3f…9Lw", tags: ["storage", "docker"] },
  { id: "ha", name: "homeassistant", address: "192.168.50.14", user: "root", port: 22, auth: "password", fp: "", tags: ["smart home"] },
  { id: "vps", name: "vps-web", address: "vps.example.net", user: "deploy", port: 2222, auth: "key", fp: "SHA256:Mz81…pQe", tags: ["web", "public"] },
];

const PROJECTS = [
  { id: "homelab", name: "Homelab", client: "", scope: [], exclude: ["192.168.50.40"] },
  { id: "birchwood", name: "Birchwood Dental", client: "Birchwood Dental (client)", scope: ["10.20.0.0/24", "*.birchwood-dental.example"], exclude: [] },
  { id: "office", name: "Office network", client: "", scope: ["172.16.0.0/22"], exclude: [] },
];

const HISTORY = [
  ["21:14", "Port scan", "192.168.50.0/24", "Quick · 21 open ports, 3 risky"],
  ["21:02", "TLS check", "nas.home.arpa:443", "TLS 1.3 · expires in 23 days"],
  ["20:47", "DNS lookup", "maplehouse.example", "A, MX, TXT · 7 records"],
  ["20:31", "Find devices", "192.168.50.0/24", "9 devices"],
];

/* ------------------------------------------------------------------ Navigation */

const VIEWS = {
  network: { title: "My network", section: "network", icon: "wifi" },
  devices: { title: "Devices", section: "network", parent: "network", icon: "network" },
  scan: { title: "Port scan", section: "scan", icon: "radar" },
  tools: { title: "Tools", section: "tools", icon: "grid" },
  tool: { title: "Tool", section: "tools", parent: "tools" },
  project: { title: "Project", section: "project", icon: "doc" },
  findings: { title: "Findings", section: "project", parent: "project", icon: "warning" },
  finding: { title: "Finding", section: "project", parent: "findings" },
  hosts: { title: "Hosts and SSH", section: "project", parent: "project", icon: "terminal" },
  terminal: { title: "Terminal", section: "project", parent: "hosts" },
  audit: { title: "Server audit", section: "project", parent: "project", icon: "server" },
  monitor: { title: "Monitoring", section: "project", parent: "project", icon: "pulse", planned: "v0.3" },
  engagement: { title: "Scope and report", section: "project", parent: "project", icon: "doc" },
  settings: { title: "Settings", section: "settings", icon: "gear" },
  setting: { title: "Settings", section: "settings", parent: "settings" },
};
const TABS = [["network", "wifi", "Network"], ["scan", "radar", "Scan"], ["tools", "grid", "Tools"], ["project", "doc", "Project"], ["settings", "gear", "Settings"]];
const SIDEBAR = [
  ["Network", [["network", "wifi", "My network"], ["devices", "network", "Devices"]]],
  ["Scan", [["scan", "radar", "Port scan"], ["tools", "grid", "Tools"]]],
  ["Project", [["findings", "warning", "Findings"], ["hosts", "terminal", "Hosts and SSH"], ["audit", "server", "Server audit"], ["monitor", "pulse", "Monitoring"], ["engagement", "doc", "Scope and report"]]],
];

const SETTINGS_PAGES = [
  ["general", "gear", "General", "Appearance, public IP, background work"],
  ["agent", "cloud", "Agent and sync", "Your own server, end-to-end encrypted"],
  ["backups", "drive", "Backups", "Folders, cloud storage, schedules"],
  ["security", "lock", "Security and privacy", "App lock, vault, diagnostics"],
  ["integrations", "plug", "Integrations", "Cloudflare, Tailscale, Proxmox, Pi‑hole…", "v0.3"],
  ["about", "info", "About and updates", "Version, updates, verification"],
];

/* ------------------------------------------------------------------ Tools */

const PLAT = { android: "Android", ios: "iPhone / iPad", desktop: "Desktop", browser: "Browser (PWA)" };
const ALL = ["android", "ios", "desktop", "browser"];
const NOT_WEB = ["android", "desktop"];

const TOOLS = [
  { id: "ping", title: "Ping", text: "Is a host up, and how fast", group: "Reachability", icon: "bolt", ph: "Host or IP", def: "192.168.50.1", runs: ["android", "desktop", "ios"] },
  { id: "trace", title: "Traceroute / MTR", text: "Every hop to a host, with loss", group: "Reachability", icon: "route", ph: "Host or IP", def: "vps.example.net", planned: "v0.1.x", runs: NOT_WEB },
  { id: "wol", title: "Wake-on-LAN", text: "Turn on a sleeping device", group: "Reachability", icon: "power", ph: "MAC address or saved host", def: "18:C0:4D:7A:3B:60", runs: NOT_WEB },
  { id: "speed", title: "Speed test", text: "Against your own Agent, not a third party", group: "Reachability", icon: "speed", ph: "", planned: "v0.1.x", runs: ALL },
  { id: "tls", title: "TLS and certificate", text: "Expiry, protocols, chain", group: "Web and TLS", icon: "lock", ph: "host:port", def: "nas.home.arpa:443", runs: ALL },
  { id: "web", title: "Website security", text: "Headers, cookies, redirects", group: "Web and TLS", icon: "globe", ph: "https://…", def: "https://maplehouse.example", runs: ALL },
  { id: "http", title: "HTTP request", text: "Send a custom request", group: "Web and TLS", icon: "upload", ph: "https://…", def: "https://api.maplehouse.example/health", runs: ALL },
  { id: "dns", title: "DNS lookup", text: "A, AAAA, MX, TXT and more", group: "DNS and domains", icon: "search", ph: "Domain", def: "maplehouse.example", runs: ALL },
  { id: "domain", title: "Domain and email", text: "SPF, DKIM, DMARC, DNSSEC", group: "DNS and domains", icon: "envelope", ph: "Domain", def: "maplehouse.example", runs: ALL },
  { id: "rdap", title: "Whois / RDAP", text: "Owner, registrar, network", group: "DNS and domains", icon: "info", ph: "Domain or IP", def: "maplehouse.example", runs: ALL },
  { id: "recon", title: "Passive recon", text: "Subdomains from certificate logs, ASN ranges", group: "DNS and domains", icon: "eye", ph: "Domain", def: "maplehouse.example", planned: "v0.2", runs: ALL },
  { id: "subnet", title: "Subnet calculator", text: "Ranges, masks, host counts", group: "Calculators", icon: "list", ph: "CIDR", def: "192.168.50.0/24", runs: ALL },
  { id: "wifi", title: "Wi‑Fi survey", text: "Nearby networks, channels, look‑alikes", group: "Wireless and radio", icon: "wifi", ph: "", planned: "v0.2", runs: NOT_WEB },
  { id: "bt", title: "Bluetooth scanner", text: "Nearby devices and unknown trackers", group: "Wireless and radio", icon: "bluetooth", ph: "", planned: "v0.2", runs: NOT_WEB },
  { id: "cell", title: "Cellular", text: "Cell, band and signal", group: "Wireless and radio", icon: "antenna", ph: "", planned: "v0.2", runs: ["android"] },
  { id: "nfc", title: "NFC tag reader", text: "Read what a tag holds", group: "Wireless and radio", icon: "nfc", ph: "", planned: "v0.2", runs: ["android"] },
  { id: "traffic", title: "App traffic", text: "Which app talks to whom, trackers", group: "Traffic and privacy", icon: "arrows", ph: "", planned: "v0.2", runs: ["android"] },
  { id: "pcap", title: "Packet capture viewer", text: "Open .pcap / .pcapng files", group: "Traffic and privacy", icon: "packet", ph: "", planned: "v0.2", runs: ALL },
  { id: "leak", title: "VPN and DNS leak test", text: "Does traffic escape your VPN?", group: "Traffic and privacy", icon: "shield", ph: "", planned: "v0.2", runs: ALL },
  { id: "breach", title: "Password breach check", text: "Have I Been Pwned, k‑anonymity", group: "Passwords", icon: "key", ph: "Password", def: "", planned: "v0.2", runs: ALL },
  { id: "defcreds", title: "Default credentials", text: "Your devices with factory passwords", group: "Passwords", icon: "user", ph: "", planned: "v0.2", runs: NOT_WEB },
  { id: "cve", title: "Vulnerability feed", text: "Match service versions to CVEs, offline", group: "Vulnerabilities", icon: "bug", ph: "", planned: "v0.2", runs: ALL },
];
const toolById = (id) => TOOLS.find((t) => t.id === id);

/* ------------------------------------------------------------------ State */

const S = {
  route: { v: "network", a: null },
  stack: [],
  frame: "phone",
  platform: "android",
  theme: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
  appearance: "system",
  force: "live",
  palette: null,
  sheet: null,
  toasts: [],
  showAll: false,
  wifiName: false,
  discovering: false,
  devicesFound: true,
  devFilter: "",
  devView: "list",
  scan: { target: "192.168.50.1", preset: "quick", custom: "22,80,443", banners: true, status: "idle", pct: 0, t0: 0, run: null, recent: [] },
  tool: {},
  toolQ: "",
  findQ: "",
  findSev: "all",
  project: "homelab",
  audit: { host: "nas", tab: "server", status: "idle" },
  term: { host: null, lines: [], trusted: {} },
  agent: { connected: false, step: "server", url: "", pass: "" },
  update: { status: "idle", pct: 0, auto: true, every: "daily", when: "notify", channel: "stable" },
  prefs: { publicIp: true, wifiOnly: true, charging: false, fontSize: 14, appLock: false, crash: false, lockAfter: "5" },
  backups: [
    { id: 1, name: "Downloads folder", kind: "Local folder", where: "~/Backups/FluidNettest", sched: "Every day at 02:00", last: "Today 02:00", ok: true, on: true },
    { id: 2, name: "Nextcloud", kind: "WebDAV", where: "cloud.maplehouse.example", sched: "Every 6 hours", last: "Failed 2 times: 401 Unauthorized", ok: false, on: true },
  ],
  bdraft: null,
  scopeAsked: false,
};

const proj = () => PROJECTS.find((p) => p.id === S.project);
const projFindings = () => (S.project === "homelab" ? FINDINGS : []);
const openFindings = () => projFindings().filter((f) => f.status === "open");
const wide = () => window.innerWidth >= 760;
const layout = () => (S.frame === "desktop" && wide() ? "desktop" : "phone");
const usesAgent = () => S.platform === "ios" || S.platform === "browser";

/* ------------------------------------------------------------------ Helpers */

function go(v, a = null, opts = {}) {
  if (S.route.v === v && S.route.a === a) return;
  if (opts.tab) S.stack = [];
  else S.stack.push({ ...S.route });
  S.route = { v, a };
  S.scrollTop = 0;
  syncHash();
  render();
}
function back() {
  if (S.palette) { S.palette = null; return render(); }
  if (S.sheet) { S.sheet = null; return render(); }
  if (S.stack.length) S.route = S.stack.pop();
  else {
    const p = VIEWS[S.route.v].parent;
    if (p) S.route = { v: p, a: null };
    else if (S.route.v !== "network") S.route = { v: "network", a: null };
    else { toast("Back on the home screen closes the app"); return; }
  }
  syncHash();
  render();
}
function syncHash() {
  // Plain #names only (the artifact viewer passes no #/paths): #s-scan, #s-tool-dns, #s-setting-agent.
  const h = `#s-${S.route.v}${S.route.a ? "-" + S.route.a : ""}`;
  if (location.hash !== h) history.replaceState(null, "", h);
}
function toast(text, kind = "") {
  const t = { id: Math.random(), text, kind };
  S.toasts.push(t);
  render();
  setTimeout(() => { S.toasts = S.toasts.filter((x) => x !== t); render(); }, 2600);
}
function titleOf(r = S.route) {
  if (r.v === "tool") return toolById(r.a)?.title || "Tool";
  if (r.v === "finding") return "Finding";
  if (r.v === "terminal") return HOSTS.find((h) => h.id === r.a)?.name || "Terminal";
  if (r.v === "setting") return SETTINGS_PAGES.find((p) => p[0] === r.a)?.[2] || "Settings";
  return VIEWS[r.v].title;
}
function head(title, sub = "", actions = "") {
  const h1 = layout() === "desktop" ? `<h1>${title}</h1>` : "";
  if (!h1 && !sub && !actions) return "";
  return `<div class="head"><div class="titles">${h1}${sub ? `<span class="muted">${sub}</span>` : ""}</div>${actions}</div>`;
}
function emptyState(icon, title, text, action = "") {
  return `<div class="card"><div class="empty"><span class="big">${ic(icon)}</span><strong>${title}</strong><span>${text}</span>${action}</div></div>`;
}
function errorCard(text, retry = "retry") {
  return `<div class="card note err">${ic("warning")}<div class="grow"><strong>Something went wrong</strong><div class="muted">${text}</div><div style="margin-top:8px"><button class="btn sm" data-act="${retry}">${ic("refresh")} Try again</button></div></div></div>`;
}
function skeleton(rows = 4) {
  return `<div class="card flush">${Array.from({ length: rows }, (_, i) => `<div class="kv"><span class="skel" style="width:70px"></span><span class="skel" style="flex:1;max-width:${180 - i * 20}px"></span></div>`).join("")}</div>`;
}
const riskyPorts = (d) => d.ports.filter((p) => RISKY[p]);
const worst = (ports) => (ports.some((p) => RISKY[p]?.[1] === "high") ? "high" : "medium");
function where(t) {
  if (t.runs.includes(S.platform)) return `<span class="muted small">${ic("check")} Runs on this device</span>`;
  if (S.agent.connected) return `<span class="muted small">${ic("cloud")} Runs on your Agent (lab.home.arpa)</span>`;
  return `<span class="small" style="color:var(--orange-text)">${ic("info")} ${PLAT[S.platform]} can't run this. <button class="link" data-act="go" data-v="setting" data-a="agent">Connect an Agent</button></span>`;
}

/* ------------------------------------------------------------------ Screens */

function scrNetwork() {
  const f = S.force;
  const sub = `Project: ${proj().name}${usesAgent() && S.agent.connected ? " · seen from your Agent (lab.home.arpa)" : ""}`;
  const refresh = `<button class="icon-btn" aria-label="Refresh" title="Refresh" data-act="refreshNet">${f === "loading" ? '<span class="spinner"></span>' : ic("refresh")}</button>`;
  let out = head("My network", sub, refresh);
  if (usesAgent() && !S.agent.connected) {
    return out + `<div class="card note info">${ic("info")}<div><strong>${S.platform === "ios" ? "iOS doesn't let apps scan the network" : "A browser can't read your network or scan it"}</strong><div class="muted">Connect your own FluidNettest Agent (the Docker image) and this screen shows your network as the Agent sees it. ${S.platform === "browser" ? "Or install the app on this device." : ""}</div><div style="margin-top:10px" class="row-btns"><button class="btn primary sm" data-act="go" data-v="setting" data-a="agent">${ic("cloud")} Connect an Agent</button></div></div></div>` + scrNetworkTools();
  }
  if (f === "loading") return out + `<div class="card flush"><div class="conn"><span class="ticon">${ic("wifi")}</span><div class="grow"><strong>Reading your network…</strong></div></div></div>` + skeleton(5);
  if (f === "error") return out + errorCard("FluidNettest couldn't read this device's network settings. On Android this can happen while the VPN slot is being switched.");
  if (f === "empty") return out + emptyState("wifi", "No network found", "This device doesn't seem to be connected. Turn on Wi‑Fi or plug in a cable, then pull down to refresh.", `<button class="btn sm" data-act="toast" data-t="Opens the system's network settings">Open network settings</button>`);

  const ssid = S.platform === "android" && !S.wifiName ? "Wi‑Fi network" : NET.ssid;
  out += `<section class="card flush" aria-label="This device's network">
    <div class="conn"><span class="ticon">${ic("wifi")}</span><div class="grow" style="display:flex;flex-direction:column;gap:2px"><strong style="font-size:16px">${ssid}</strong><span class="ok">Connected · ${NET.band}</span>${S.platform === "android" && !S.wifiName ? `<button class="btn sm" style="align-self:flex-start;margin-top:4px" data-act="askWifi">Show Wi‑Fi name</button>` : ""}</div></div>
    <div class="kv"><span class="k">Local IP</span><span class="v mono"><span class="nw">${NET.local}<span class="muted">/${NET.prefix}</span></span></span><button class="btn sm" aria-label="Copy local IP" title="Copy" data-act="copy" data-t="local IP">${ic("copy")}</button></div>
    <div class="kv"><span class="k">Public IP</span><span class="v">${S.prefs.publicIp ? `<span class="mono nw">${NET.public}</span><span class="sub">${NET.owner}</span>` : `<span class="muted">Off · <button class="link" data-act="publicOn">Look it up</button></span>`}</span>${S.prefs.publicIp ? `<button class="btn sm" aria-label="Copy public IP" title="Copy" data-act="copy" data-t="public IP">${ic("copy")}</button>` : ""}</div>
    <div class="kv"><span class="k">Gateway</span><span class="v mono"><span class="nw">${NET.gateway}</span></span><button class="btn sm" data-act="scanTarget" data-t="${NET.gateway}">${ic("radar")} Scan</button></div>
    <div class="kv"><span class="k">DNS</span><span class="v mono">${NET.dns.join(", ")}<span class="sub">Private DNS: ${NET.privateDns}</span></span></div>
    <div class="kv"><span class="k">Network</span><span class="v mono"><span class="nw">${NET.cidr}</span><span class="sub">254 addresses</span></span></div>
    ${S.showAll ? `<div class="kv"><span class="k">Device name</span><span class="v mono">${NET.hostname}</span></div>` + NET.ifaces.map((i) => `<div class="kv"><span class="k">${i[0]}</span><span class="v mono small" style="white-space:pre-line">${i[1]}<span class="sub">${i[2]}</span></span></div>`).join("") : ""}
    <button class="more" data-act="toggleAll">${S.showAll ? "Fewer details" : "All interfaces and IPv6"}</button>
  </section>
  <div class="grid2">
    <button class="btn primary lg" data-act="findDevices" ${S.discovering ? "disabled" : ""}>${S.discovering ? '<span class="spinner"></span> Finding devices…' : ic("network") + " Find devices"}</button>
    <button class="btn lg" data-act="go" data-v="scan" data-tab="1">${ic("radar")} Scan ports</button>
  </div>`;
  const devs = S.devicesFound ? DEVICES : [];
  out += `<div class="sec-head"><h2>Devices ${devs.length ? `<span class="muted">${devs.length}</span>` : ""}</h2>${devs.length ? `<span class="muted small">Scanned 4 min ago</span>` : ""}</div>`;
  if (S.discovering) out += `<div class="card note">${'<span class="spinner"></span>'}<span>Looking for devices on ${NET.cidr}. This takes about 10 to 30 seconds.</span></div>`;
  else if (devs.length) {
    out += `<section class="card flush">${devs.slice(0, 5).map(devRow).join("")}<button class="more" data-act="go" data-v="devices">See all ${devs.length} devices</button></section>`;
  } else out += `<div class="card"><span class="muted">Not scanned yet. Find devices shows everything on ${NET.cidr}: names, vendors and open ports.</span></div>`;
  const of = openFindings();
  if (of.length) {
    const c = countSev(of);
    out += `<button class="card list-row" style="border:0" data-act="go" data-v="findings">${ic("warning")}<span class="txt"><strong>${of.length} open findings</strong><span class="sub">in ${proj().name}</span></span><span class="sev-row">${c}</span>${ic("chevronRight")}</button>`;
  }
  out += scrNetworkTools();
  out += `<h2>Recent activity</h2><section class="card flush">${HISTORY.map((h) => `<div class="list-row" style="cursor:default;min-height:48px"><span class="muted small" style="width:40px">${h[0]}</span><span class="txt"><strong style="font-size:14px">${h[1]} <span class="mono small muted">${h[2]}</span></strong><span class="sub">${h[3]}</span></span></div>`).join("")}</section>`;
  return out;
}
function scrNetworkTools() {
  return `<h2>Quick checks</h2><div class="chips">${["speed", "leak", "wifi", "trace"].map((id) => { const t = toolById(id); return `<button class="chip" data-act="go" data-v="tool" data-a="${id}">${ic(t.icon)} ${t.title}</button>`; }).join("")}</div>`;
}
function countSev(list) {
  const n = {};
  list.forEach((f) => (n[f.sev] = (n[f.sev] || 0) + 1));
  return ["critical", "high", "medium", "low"].filter((k) => n[k]).map((k) => `<span class="badge sev-${k}">${n[k]} ${k}</span>`).join("");
}
function devRow(d) {
  const r = riskyPorts(d);
  return `<button class="list-row" data-act="device" data-ip="${d.ip}">
    <span class="txt"><strong>${d.name || d.kind || d.ip}${d.self ? ' <span class="muted" style="font-weight:500">(this device)</span>' : ""}${d.isNew ? ' <span class="soon" style="color:var(--accent);background:var(--accent-soft)">New</span>' : ""}</strong>
    <span class="sub"><span class="mono">${d.ip}</span>${d.vendor ? " · " + d.vendor : ""}${d.ports.length ? ` · ${d.ports.length} open port${d.ports.length > 1 ? "s" : ""}` : ""}</span></span>
    ${r.length ? `<span class="badge sev-${worst(r)}">${r.length} risk${r.length > 1 ? "s" : ""}</span>` : ""}${ic("chevronRight")}</button>`;
}

function scrDevices() {
  let out = head("Devices", "Found by probing common ports and listening for mDNS and UPnP. No root needed.");
  if (usesAgent() && !S.agent.connected) return out + emptyState("network", "Needs an Agent here", `${PLAT[S.platform]} can't look for devices. Connect your Agent to see the devices on its network.`, `<button class="btn primary sm" data-act="go" data-v="setting" data-a="agent">Connect an Agent</button>`);
  out += `<div class="inline"><input class="field mono grow" id="dev-range" placeholder="${NET.cidr} (this network)" aria-label="Range"><button class="btn primary" data-act="findDevices">${S.discovering ? '<span class="spinner"></span>' : ""} Find devices</button></div>`;
  out += `<div class="seg-tabs" role="tablist"><button class="${S.devView === "list" ? "on" : ""}" data-act="devView" data-t="list">List</button><button class="${S.devView === "map" ? "on" : ""}" data-act="devView" data-t="map">Map ${soon("v0.3")}</button></div>`;
  if (S.force === "loading" || S.discovering) return out + `<div class="card note"><span class="spinner"></span><span>Looking for devices on ${NET.cidr}… found ${S.discovering ? Math.min(9, Math.floor((Date.now() - S.discT0) / 300)) : 0} so far.</span></div>` + skeleton(4);
  if (S.force === "error") return out + errorCard("The scan stopped because the network changed (Wi‑Fi switched to mobile data).", "findDevices");
  if (S.force === "empty" || !S.devicesFound) return out + emptyState("network", "No devices yet", `Tap Find devices to look for everything on ${NET.cidr}.`);
  if (S.devView === "map") return out + netMap();
  const q = S.devFilter.toLowerCase();
  const shown = DEVICES.filter((d) => !q || [d.ip, d.name, d.vendor, d.kind, ...d.ports].join(" ").toLowerCase().includes(q));
  out += `<div class="inline"><strong>${DEVICES.length} devices</strong><span class="muted small grow">of 254 addresses</span><button class="btn sm" data-act="toast" data-t="Saved devices-192.168.50.0-24.csv">Export CSV</button></div>
  <div class="searchbox">${ic("search")}<input id="dev-filter" data-bind="devFilter" data-live="1" placeholder="Filter by name, IP, vendor or port" value="${esc(S.devFilter)}"></div>`;
  out += `<section class="card flush">${shown.length ? shown.map((d) => `<button class="list-row" data-act="device" data-ip="${d.ip}"><span class="txt"><strong>${d.name || d.kind || "Unknown device"}${d.self ? ' <span class="muted" style="font-weight:500">(this device)</span>' : ""}${d.ip === NET.gateway ? ' <span class="muted" style="font-weight:500">(gateway)</span>' : ""}${d.isNew ? ' <span class="soon" style="color:var(--accent);background:var(--accent-soft)">New</span>' : ""}</strong><span class="sub"><span class="mono">${d.ip}</span>${d.kind && d.name ? " · " + d.kind : ""}${d.vendor ? " · " + d.vendor : ""}${d.mac ? ` · <span class="mono">${d.mac}</span>` : ""}</span>${d.ports.length ? `<span class="chips" style="gap:4px;margin-top:3px">${d.ports.map((p) => `<span class="mini ${RISKY[p] ? "risk" : ""}">${p}</span>`).join("")}${d.svc.map((s) => `<span class="mini" style="font-family:var(--font)">${s}</span>`).join("")}</span>` : ""}</span>${ic("chevronRight")}</button>`).join("") : `<div class="empty">No devices match “${esc(S.devFilter)}”.</div>`}</section>`;
  out += `<p class="muted small" style="margin:0">MAC addresses come from the system's neighbour table, which Android 10+ and iOS keep private. Run discovery from the desktop app or the Agent to see them.</p>`;
  return out;
}
function netMap() {
  const others = DEVICES.filter((d) => d.ip !== NET.gateway);
  const cx = 200, cy = 150, R = 115;
  const nodes = others.map((d, i) => { const a = (i / others.length) * Math.PI * 2 - Math.PI / 2; return { d, x: cx + R * Math.cos(a) * 1.35, y: cy + R * Math.sin(a) }; });
  return `<div class="planned-banner">${ic("sparkle")}<span><strong>Planned for v0.3.</strong> A live map from the Agent, with change detection: new devices glow until you mark them as known. Tap a device.</span></div>
  <svg class="map" viewBox="0 0 400 300" role="img" aria-label="Network map">${nodes.map((n) => `<line x1="${cx}" y1="${cy}" x2="${n.x}" y2="${n.y}"/>`).join("")}
  <circle class="gw" cx="${cx}" cy="${cy}" r="16" data-act="device" data-ip="${NET.gateway}"/><text x="${cx}" y="${cy + 30}" text-anchor="middle">gateway.lan</text>
  ${nodes.map((n) => `<circle class="${riskyPorts(n.d).length ? "risk" : ""}" cx="${n.x}" cy="${n.y}" r="${n.d.isNew ? 13 : 10}" data-act="device" data-ip="${n.d.ip}"/><text x="${n.x}" y="${n.y + 23}" text-anchor="middle">${n.d.name || n.d.ip}</text>`).join("")}</svg>`;
}

function scanHosts(target) {
  target = target.trim();
  if (target.endsWith("/24") || target === "192.168.50.0/24") return DEVICES.filter((d) => d.ports.length);
  const d = DEVICES.find((x) => x.ip === target || x.name === target || x.name + ".lan" === target);
  if (d) return [d];
  if (target === "nas.home.arpa") return [DEVICES[1]];
  if (target === "vps.example.net") return [{ ip: "198.51.100.20", name: "vps.example.net", ports: [80, 443, 2222] }];
  return [{ ip: target, name: target, ports: [] }];
}
function presetPorts(id, all) {
  const p = PRESETS.find((x) => x.id === id);
  if (id === "custom") return all.filter((x) => S.scan.custom.split(",").some((s) => { const [a, b] = s.trim().split("-").map(Number); return b ? x >= a && x <= b : x === a; }));
  return p.ports ? all.filter((x) => p.ports.includes(x)) : all;
}
function computeRun() {
  const hosts = scanHosts(S.scan.target);
  const rows = [];
  hosts.forEach((h) => presetPorts(S.scan.preset, h.ports).forEach((port) => rows.push({ host: h.name || h.ip, ip: h.ip, port })));
  return { target: S.scan.target, preset: PRESETS.find((p) => p.id === S.scan.preset).title, rows, hosts: new Set(rows.map((r) => r.host)).size, at: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) };
}
function scrScan() {
  const sc = S.scan;
  const chips = [["Router", NET.gateway], ["This device", NET.local], ["Whole network", NET.cidr], ["nas", "192.168.50.10"], ["vps-web", "vps.example.net"]];
  let out = head("Port scan");
  if (usesAgent() && !S.agent.connected) out += `<div class="card note warn">${ic("info")}<span>${PLAT[S.platform]} can't open raw connections to scan. Scans run on your Agent once it's connected. <button class="link" data-act="go" data-v="setting" data-a="agent">Connect an Agent</button></span></div>`;
  out += `<div class="form">
    <label class="lbl" for="scan-target">Target</label>
    <input id="scan-target" class="field mono" data-bind="scan.target" data-live="1" value="${esc(sc.target)}" placeholder="IP, name or range" autocapitalize="off" spellcheck="false">
    <div class="chips" role="group" aria-label="Suggested targets">${chips.map(([l, v]) => `<button class="chip ${sc.target === v ? "on" : ""}" data-act="scanChip" data-t="${v}">${l}</button>`).join("")}</div>
    <span class="lbl">What to scan</span>
    <div class="presets" role="radiogroup" aria-label="Ports to scan">${PRESETS.map((p) => `<button role="radio" aria-checked="${sc.preset === p.id}" class="preset ${sc.preset === p.id ? "on" : ""}" data-act="preset" data-t="${p.id}"><strong>${p.title}</strong><span>${p.text}</span></button>`).join("")}</div>
    ${sc.preset === "custom" ? `<input class="field mono" data-bind="scan.custom" value="${esc(sc.custom)}" placeholder="22,80,443 or 1-1024" aria-label="Ports">` : ""}
    <div class="card flush">
      <label class="opt"><span class="txt"><span>Identify services</span><span class="sub">Read what each port says</span></span><input type="checkbox" class="switch" data-bind="scan.banners" ${sc.banners ? "checked" : ""}></label>
      <div class="opt" style="border-top:.5px solid var(--separator)"><span class="txt"><span>Check versions against known CVEs ${soon("v0.2")}</span><span class="sub">Uses the offline vulnerability feed</span></span><input type="checkbox" class="switch" disabled></div>
      <div class="opt" style="border-top:.5px solid var(--separator)"><span class="txt"><span>Repeat on a schedule ${soon("v0.3")}</span><span class="sub">Runs on your Agent and alerts on changes</span></span><input type="checkbox" class="switch" disabled></div>
    </div>
    ${sc.status === "running"
      ? `<div class="card" style="display:flex;flex-direction:column;gap:8px"><div class="inline"><span class="spinner"></span><strong class="grow">Scanning ${esc(sc.target)}… ${Math.floor((Date.now() - sc.t0) / 1000)} s</strong><button class="btn sm danger" data-act="stopScan">Stop</button></div><div class="progress"><span style="width:${sc.pct}%"></span></div><span class="muted small">${sc.live.length} open so far${sc.live.length ? ": " + sc.live.slice(-4).map((r) => `<span class="mono">${r.host}:${r.port}</span>`).join(", ") : ""}</span></div>`
      : `<button class="btn primary lg" data-act="startScan">${ic("radar")} Start scan</button>`}
    <div class="inline small" style="flex-wrap:wrap">${S.platform === "browser" || S.platform === "ios" ? `<span class="muted">${ic("cloud")} Runs on your Agent</span>` : `<span class="muted">${ic("check")} Runs on this device</span>`}<span class="muted">· ${PRESETS.find((p) => p.id === sc.preset).time || "depends on the list"} per host</span>${sc.preset === "full" && sc.target.includes("/") ? `<span style="color:var(--orange-text)">· A full scan of a whole network takes a long time. Use Quick first.</span>` : ""}</div>
  </div>`;
  if (S.force === "error" || sc.status === "error") return out + errorCard(`Couldn't reach ${esc(sc.target)}: no route to host. Check the address, or that this device is on the same network.`, "startScan");
  if (S.force === "loading") return out + skeleton(3);
  const run = S.force === "empty" ? { ...(sc.run || computeRun()), rows: [], hosts: 0 } : sc.run;
  if (run && sc.status !== "running") out += scanResults(run);
  if (sc.recent.length > 1) out += `<h2>Recent scans</h2><div class="card flush">${sc.recent.map((r, i) => `<button class="list-row" style="min-height:46px" data-act="showRecent" data-i="${i}"><span class="txt"><strong class="mono" style="font-size:14px">${esc(r.target)}</strong></span><span class="muted small">${r.preset} · ${r.rows.length} open · ${r.at}</span></button>`).join("")}</div>`;
  return out;
}
function scanResults(run) {
  const risky = run.rows.filter((r) => RISKY[r.port]);
  let out = `<section class="form" id="results" aria-label="Results"><div class="inline"><div class="titles grow"><h2 class="mono" style="margin:0;font-size:19px">${esc(run.target)}</h2><span class="muted">${run.preset} scan · ${run.at}</span></div><button class="btn sm" data-act="importSheet">${ic("download")} Import Nmap</button></div>
  <div class="tiles"><div class="tile"><strong>${run.rows.length}</strong><span>open ports</span></div><div class="tile ${risky.length ? "bad" : ""}"><strong>${risky.length}</strong><span>risky</span></div><div class="tile"><strong>${run.hosts}</strong><span>hosts with open ports</span></div></div>`;
  out += risky.map((r) => `<div class="card risk-card"><div class="risk-head"><span class="badge sev-${RISKY[r.port][1]}">${RISKY[r.port][1]}</span><strong>${SERVICES[r.port] || "Port " + r.port} is open on ${r.host} (port ${r.port})</strong></div><span>${RISKY[r.port][0]} Close it, or limit it to trusted addresses.</span></div>`).join("");
  if (risky.length) out += `<button class="btn" style="align-self:flex-start" data-act="addFindings">${ic("warning")} Add ${risky.length === 1 ? "this" : `these ${risky.length}`} to findings</button>`;
  if (!run.rows.length) out += emptyState("radar", "No open ports found", "The host may be off, behind a firewall, or not listening on these ports. Try the Full preset.");
  const groups = {};
  run.rows.forEach((r) => (groups[r.host] = groups[r.host] || []).push(r));
  Object.entries(groups).forEach(([host, rows]) => {
    out += `<div class="inline" style="margin-top:4px"><h3 class="mono grow" style="margin:0">${host}</h3><button class="btn sm plain" data-act="toast" data-t="Saved ${host} to Hosts">Save host</button></div><div class="card flush">${rows.map((r) => `<div class="port"><span class="num">${r.port}</span><span class="svc"><strong>${SERVICES[r.port] || "Unknown"}</strong>${S.scan.banners && BANNERS[r.port] ? `<span class="banner">${BANNERS[r.port]}</span>` : ""}</span>${RISKY[r.port] ? `<span class="badge sev-${RISKY[r.port][1]}">${RISKY[r.port][1]}</span>` : ""}<span class="row-btns" style="margin-left:auto;gap:4px">${[80, 5000, 8123, 8008].includes(r.port) ? `<button class="btn sm" data-act="toast" data-t="Opens http://${r.host}:${r.port} in your browser">Open</button><button class="btn sm" data-act="go" data-v="tool" data-a="web">Review</button>` : ""}${[443, 8009].includes(r.port) ? `<button class="btn sm" data-act="go" data-v="tool" data-a="tls">Check TLS</button>` : ""}${r.port === 22 ? `<button class="btn sm" data-act="go" data-v="hosts">SSH</button>` : ""}</span></div>`).join("")}</div>`;
  });
  out += `<div class="row-btns"><button class="btn" data-act="startScan">Scan again</button><button class="btn" data-act="toast" data-t="Saved scan-${esc(run.target).replace(/[/.]/g, "-")}.csv">Export CSV</button></div></section>`;
  return out;
}

function scrTools() {
  const q = S.toolQ.toLowerCase();
  const list = TOOLS.filter((t) => !q || (t.title + " " + t.text + " " + t.group).toLowerCase().includes(q));
  const groups = [...new Set(list.map((t) => t.group))];
  let out = head("Tools", "Everything here also opens from search (Ctrl+K).");
  out += `<div class="searchbox">${ic("search")}<input id="tool-q" data-bind="toolQ" data-live="1" placeholder="Search tools" value="${esc(S.toolQ)}"></div>`;
  if (!list.length) return out + emptyState("search", "No tools match", `Nothing called “${esc(S.toolQ)}”. Try “dns”, “wifi” or “tls”.`);
  groups.forEach((g) => {
    out += `<h2>${g}</h2><div class="card flush">${list.filter((t) => t.group === g).map((t) => `<button class="list-row" data-act="go" data-v="tool" data-a="${t.id}"><span class="ticon ${t.planned ? "planned" : ""}">${ic(t.icon)}</span><span class="txt"><strong>${t.title}</strong><span class="sub">${t.text}${!t.runs.includes(S.platform) ? ` · ${S.agent.connected ? "via Agent" : "not on " + PLAT[S.platform]}` : ""}</span></span>${soon(t.planned)}${ic("chevronRight")}</button>`).join("")}</div>`;
  });
  return out;
}

function scrTool(id) {
  const t = toolById(id);
  const st = (S.tool[id] = S.tool[id] || { input: t.def || "", status: "idle", opt: null });
  let out = head(t.title, t.text);
  if (t.planned) out += `<div class="planned-banner">${ic("sparkle")}<span><strong>Planned for ${t.planned}.</strong> Not in the app yet. This screen shows how it would work, with made-up results.</span></div>`;
  out += `<div>${where(t)}</div>`;
  const runLabel = { wifi: "Start survey", bt: "Start scanning", traffic: "Start watching traffic", nfc: "Read a tag", pcap: "Open a capture file", leak: "Run leak test", speed: "Start test", cve: "Check my devices", defcreds: "Check my devices", cell: "Read cell info" }[id] || "Run";
  if (id === "dns") out += `<div class="chips">${["A", "AAAA", "MX", "TXT", "NS", "CAA", "All"].map((r) => `<button class="chip ${(st.opt || "All") === r ? "on" : ""}" data-act="toolOpt" data-id="dns" data-t="${r}">${r}</button>`).join("")}</div>`;
  if (id === "http") out += `<div class="chips">${["GET", "POST", "PUT", "HEAD"].map((r) => `<button class="chip ${(st.opt || "GET") === r ? "on" : ""}" data-act="toolOpt" data-id="http" data-t="${r}">${r}</button>`).join("")}</div>`;
  if (t.ph) out += `<div class="inline"><input class="field ${id === "breach" ? "" : "mono"} grow" id="tool-in" ${id === "breach" ? 'type="password"' : ""} data-bind="tool.${id}.input" ${id === "subnet" || id === "breach" ? 'data-live="1"' : ""} value="${esc(st.input)}" placeholder="${t.ph}" aria-label="${t.ph}"></div>`;
  if (id === "subnet") return out + subnetOut(st.input);
  if (id === "breach") return out + breachOut(st);
  out += `<button class="btn primary lg" data-act="runTool" data-id="${id}" ${st.status === "running" ? "disabled" : ""}>${st.status === "running" ? '<span class="spinner"></span> Working…' : runLabel}</button>`;
  if (S.force === "error" || st.status === "error") return out + errorCard(id === "wifi" ? "Android needs Location to be on to list Wi‑Fi networks. Turn it on in Quick Settings." : `No answer from ${esc(st.input || "the target")} within 5 seconds.`, "runTool");
  if (S.force === "loading" || st.status === "running") return out + skeleton(3);
  if (S.force === "empty") return out + emptyState(t.icon, "Nothing found", "The tool ran but found nothing to show.");
  if (st.status === "done") out += toolOut(id, st);
  return out;
}
function rowsCard(rows) {
  return `<div class="card flush">${rows.map(([k, v, s]) => `<div class="kv"><span class="k">${k}</span><span class="v">${v}${s ? `<span class="sub">${s}</span>` : ""}</span></div>`).join("")}</div>`;
}
function checksCard(rows) {
  const icon = { pass: ["check", "var(--green)"], warn: ["warning", "var(--orange)"], fail: ["warning", "var(--red)"], info: ["info", "var(--gray)"] };
  return `<div class="card flush">${rows.map(([s, t, d]) => `<div class="check"><span style="color:${icon[s][1]}">${ic(icon[s][0])}</span><span class="txt"><strong>${t}</strong>${d ? `<span>${d}</span>` : ""}</span>${s === "fail" || s === "warn" ? `<button class="btn sm" data-act="toast" data-t="Added to findings">Add to findings</button>` : ""}</div>`).join("")}</div>`;
}
function toolOut(id, st) {
  const v = esc(st.input);
  switch (id) {
    case "ping": return `<div class="tiles"><div class="tile"><strong>4/4</strong><span>replies</span></div><div class="tile"><strong>2.1 ms</strong><span>average</span></div><div class="tile"><strong>0%</strong><span>loss</span></div></div><div class="card"><div class="bars">${[1.8, 2.4, 1.9, 2.3].map((x) => `<span style="height:${x * 14}px"></span>`).join("")}</div></div><pre class="out">PING ${v}: 56 data bytes\n64 bytes from ${v}: seq=1 ttl=64 time=1.8 ms\n64 bytes from ${v}: seq=2 ttl=64 time=2.4 ms\n64 bytes from ${v}: seq=3 ttl=64 time=1.9 ms\n64 bytes from ${v}: seq=4 ttl=64 time=2.3 ms</pre>`;
    case "trace": return `<div class="card flush">${[["1", "gateway.lan", "192.168.50.1", "1.9 ms", "0%"], ["2", "—", "100.64.0.1", "8.4 ms", "0%"], ["3", "core1.lakeside.example", "198.51.100.1", "11.2 ms", "0%"], ["4", "ix-ams.example", "198.51.100.9", "14.8 ms", "12%"], ["5", v, "198.51.100.20", "15.1 ms", "0%"]].map((h) => `<div class="port"><span class="num" style="width:28px">${h[0]}</span><span class="svc"><strong>${h[1]}</strong><span class="banner">${h[2]}</span></span><span class="mono small">${h[3]}</span><span class="badge ${h[4] === "0%" ? "sev-pass" : "sev-medium"}">${h[4]} loss</span></div>`).join("")}</div>`;
    case "wol": return `<div class="card note info">${ic("check")}<span>Magic packet sent to <span class="mono">${v}</span> on ${NET.cidr} (port 9). The device usually wakes within 10 seconds. <button class="link" data-act="go" data-v="tool" data-a="ping">Ping it</button></span></div>`;
    case "speed": return `<div class="tiles"><div class="tile"><strong>412</strong><span>Mbps down</span></div><div class="tile"><strong>96</strong><span>Mbps up</span></div><div class="tile"><strong>9 ms</strong><span>latency · 2 ms jitter</span></div></div><p class="muted small" style="margin:0">Measured against your Agent at lab.home.arpa, so no third-party speed test sees your traffic.</p>`;
    case "tls": return `<div class="tiles"><div class="tile"><strong>A−</strong><span>grade</span></div><div class="tile bad"><strong>23</strong><span>days left</span></div><div class="tile"><strong>1.3</strong><span>best TLS</span></div></div>` + rowsCard([["Subject", `<span class="mono">nas.home.arpa</span>`], ["Issuer", "Maple House Internal CA"], ["Expires", "29 Dec 2026", "Renew soon"], ["Key", "ECDSA P‑256"]]) + checksCard([["pass", "TLS 1.3 supported"], ["pass", "TLS 1.0 and 1.1 are off"], ["warn", "Certificate expires in 23 days", "Set up automatic renewal"], ["info", "Chain ends at a private CA", "Fine for a homelab; browsers need the CA installed"]]);
    case "web": return checksCard([["pass", "HTTPS redirect", "http:// goes to https:// with 301"], ["pass", "Strict-Transport-Security", "max-age=31536000"], ["fail", "Content-Security-Policy missing", "Scripts from any site could run"], ["warn", "Cookie 'session' is not HttpOnly", "Scripts can read it"], ["pass", "X-Content-Type-Options: nosniff"], ["info", "Server: nginx/1.27", "Consider hiding the version"]]);
    case "http": return `<div class="inline"><span class="badge sev-pass">200 OK</span><span class="muted small">142 ms · 312 bytes · ${st.opt || "GET"}</span></div><pre class="out">HTTP/2 200\ncontent-type: application/json\nstrict-transport-security: max-age=31536000\ncache-control: no-store\n\n{\n  "status": "ok",\n  "version": "3.4.1",\n  "uptime": 864211\n}</pre>`;
    case "dns": return `<div class="card flush">${[["A", "203.0.113.80", "300"], ["AAAA", "2001:db8:40::80", "300"], ["MX", "10 mail.maplehouse.example", "3600"], ["TXT", "v=spf1 include:_spf.mailhost.example -all", "3600"], ["TXT", "v=DMARC1; p=none; rua=mailto:dmarc@maplehouse.example", "3600"], ["NS", "ns1.dnshost.example", "86400"], ["CAA", '0 issue "ca.example"', "3600"]].filter((r) => !st.opt || st.opt === "All" || r[0] === st.opt).map((r) => `<div class="port"><span class="num" style="width:52px;font-size:13px">${r[0]}</span><span class="svc"><span class="mono" style="font-size:13px">${r[1]}</span></span><span class="muted small">TTL ${r[2]}</span></div>`).join("")}</div><p class="muted small" style="margin:0">Asked over DNS‑over‑HTTPS (dns.example.net). DNSSEC: not signed.</p>`;
    case "domain": return checksCard([["pass", "SPF", "v=spf1 include:_spf.mailhost.example -all"], ["pass", "DKIM", "Selector s1 found, 2048-bit RSA"], ["warn", "DMARC is p=none", "Spoofed mail is still delivered. Move to quarantine, then reject"], ["fail", "DNSSEC is off", "Answers for this domain can be forged"], ["pass", "MTA-STS", "mode: enforce"]]);
    case "rdap": return rowsCard([["Registrar", "Example Registrar B.V."], ["Created", "14 Mar 2019"], ["Expires", "14 Mar 2027"], ["Status", "clientTransferProhibited"], ["Name servers", `<span class="mono">ns1.dnshost.example, ns2.dnshost.example</span>`], ["Network", `<span class="mono">203.0.113.0/24</span>`, "AS64500 · Lakeside Fiber"]]);
    case "recon": return `<div class="tiles"><div class="tile"><strong>14</strong><span>subdomains</span></div><div class="tile"><strong>2</strong><span>ASN ranges</span></div><div class="tile bad"><strong>3</strong><span>look forgotten</span></div></div><div class="card flush">${[["vpn.maplehouse.example", "Certificate log · 2025", 0], ["old-blog.maplehouse.example", "Certificate log · 2021 · still resolves", 1], ["staging.maplehouse.example", "Certificate log · 2024 · open to the internet", 1], ["mail.maplehouse.example", "MX record", 0], ["dev-nas.maplehouse.example", "Certificate log · 2022", 1]].map((r) => `<div class="list-row" style="cursor:default"><span class="txt"><strong class="mono" style="font-size:13px">${r[0]}</strong><span class="sub">${r[1]}</span></span>${r[2] ? '<span class="badge sev-medium">review</span>' : ""}</div>`).join("")}</div>`;
    case "wifi": return `<div class="card"><strong class="small">Channel use · 5 GHz</strong><div class="bars" style="margin-top:8px">${[1, 0, 3, 1, 4, 0, 0, 2, 1, 0, 0, 1].map((x, i) => `<span style="height:${6 + x * 8}px" class="${i === 4 ? "bad" : ""}"></span>`).join("")}</div><span class="muted small">Channel 44 is crowded (4 networks). Channel 149 is free.</span></div>
      <div class="card note warn">${ic("warning")}<span><strong>Look-alike network nearby.</strong> “Maple-House-5G ” (with a trailing space) is open and uses a different router. Don't join it.</span></div>
      <div class="card flush">${[["Maple-House-5G", "WPA3 · ch 44 · 5 GHz", 4, "Connected"], ["Maple-House-5G ", "Open · ch 6 · 2.4 GHz", 3, "Look-alike"], ["Neighbour-Guest", "WPA2 · ch 44 · 5 GHz", 2, ""], ["PrinterSetup-31", "Open · ch 11 · 2.4 GHz", 2, "Open"], ["CoffeeCorner", "WEP · ch 1 · 2.4 GHz", 1, "WEP is broken"]].map((n) => `<div class="list-row" style="cursor:default"><span class="signal s${n[2]}"><i></i><i></i><i></i><i></i></span><span class="txt"><strong>${n[0]}</strong><span class="sub">${n[1]}</span></span>${n[3] ? `<span class="badge ${n[3] === "Connected" ? "sev-pass" : "sev-medium"}">${n[3]}</span>` : ""}</div>`).join("")}</div>`;
    case "bt": return `<div class="card note warn">${ic("warning")}<span><strong>An unknown tracker has been near you for 40 minutes.</strong> It moved with you between two places. <button class="link" data-act="toast" data-t="Plays a sound on the tracker if it supports it">Play sound</button></span></div><div class="card flush">${[["Unknown tracker", "BLE · −58 dBm · seen 40 min", "Tracker"], ["Owlwatch Doorbell", "BLE · −71 dBm", ""], ["Buds Pro", "Classic · paired", ""], ["Thermo-Kitchen", "BLE · −80 dBm · sensor", ""]].map((n) => `<div class="list-row" style="cursor:default"><span class="ticon">${ic("bluetooth")}</span><span class="txt"><strong>${n[0]}</strong><span class="sub">${n[1]}</span></span>${n[2] ? `<span class="badge sev-high">${n[2]}</span>` : ""}</div>`).join("")}</div>`;
    case "cell": return rowsCard([["Network", "Example Mobile (204‑99)"], ["Type", "5G NSA · band n78"], ["Signal", "−96 dBm RSRP", "Fair"], ["Cell ID", `<span class="mono">0x1A2B3C4</span>`], ["Neighbours", "3 cells"]]);
    case "nfc": return rowsCard([["Type", "NTAG215 · 504 bytes"], ["UID", `<span class="mono">04:A2:19:7C:3B:51:80</span>`], ["Content", "URL: https://maplehouse.example/wifi"], ["Locked", "No, anyone can rewrite it"]]);
    case "traffic": return `<div class="card note info">${ic("info")}<span>Watching through Android's VPN slot on this phone only. Nothing leaves the device. Stop any time from the notification.</span></div><div class="card flush">${[["WeatherNow", "18 hosts · 6 trackers", "4.1 MB", 6], ["PhotoBox", "9 hosts · 1 tracker", "120 MB", 1], ["ChatterMe", "4 hosts", "12 MB", 0], ["FluidNettest", "1 host (your Agent)", "0.2 MB", 0]].map((a) => `<div class="list-row" style="cursor:default"><span class="ticon">${ic("phone")}</span><span class="txt"><strong>${a[0]}</strong><span class="sub">${a[1]} · ${a[2]}</span></span>${a[3] ? `<button class="btn sm" data-act="toast" data-t="Blocked ${a[3]} trackers for ${a[0]}">Block trackers</button>` : ""}</div>`).join("")}</div>`;
    case "pcap": return `<div class="inline"><strong class="grow mono small">capture-2026-12-05.pcapng</strong><span class="muted small">1,204 packets · 2.3 MB</span></div><div class="card flush">${[["0.000", "192.168.50.23", "192.168.50.1", "DNS", "Query A maplehouse.example"], ["0.012", "192.168.50.1", "192.168.50.23", "DNS", "Response A 203.0.113.80"], ["0.014", "192.168.50.23", "203.0.113.80", "TLS", "Client Hello (SNI maplehouse.example)"], ["0.052", "192.168.50.52", "192.168.50.10", "Telnet", "Login: admin (clear text!)"], ["0.090", "192.168.50.14", "192.168.50.255", "mDNS", "_home-hub._tcp.local"]].map((p) => `<div class="port"><span class="mono small" style="width:44px">${p[0]}</span><span class="svc"><strong class="small">${p[3]} · <span class="mono">${p[1]} → ${p[2]}</span></strong><span class="banner">${p[4]}</span></span>${p[3] === "Telnet" ? '<span class="badge sev-high">clear text</span>' : ""}</div>`).join("")}</div><button class="btn" style="align-self:flex-start" data-act="toast" data-t="Opens in Wireshark if it's installed">Open in Wireshark</button>`;
    case "leak": return checksCard([["pass", "Public IP is the VPN's", "198.51.100.77 · Example VPN"], ["fail", "DNS leaks to your ISP", "2 of 6 lookups went to 192.168.50.1, not the VPN's resolver"], ["pass", "No IPv6 leak", "IPv6 is blocked while the VPN is on"], ["pass", "WebRTC shows no local address"]]);
    case "defcreds": return checksCard([["fail", "cam-porch (192.168.50.52) accepts admin / admin", "Over Telnet. Change it in the camera's settings"], ["pass", "gateway.lan doesn't accept factory passwords"], ["pass", "printer-office doesn't accept factory passwords"], ["info", "nas wasn't tested", "Not in this project's scope"]]);
    case "cve": return `<div class="card note info">${ic("download")}<span>Feed downloaded 2 days ago · 186 MB · runs offline.</span></div>` + checksCard([["fail", "OpenSSH 9.6 on nas", "CVE-2024-6387 (regreSSHion) · fixed in 9.8"], ["warn", "dnsmasq 2.90 on gateway.lan", "1 medium CVE · update the router firmware"], ["pass", "nginx 1.27 on nas", "No known CVEs"]]);
    default: return "";
  }
}
function subnetOut(v) {
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)\/(\d+)$/.exec((v || "").trim());
  if (!m || m.slice(1, 5).some((x) => +x > 255) || +m[5] > 32) return `<div class="card note warn">${ic("info")}<span>Type a network like <span class="mono">10.0.0.0/22</span>.</span></div>`;
  const ip = m.slice(1, 5).reduce((a, x) => a * 256 + +x, 0), bits = +m[5];
  const mask = bits ? (0xffffffff << (32 - bits)) >>> 0 : 0;
  const net = (ip & mask) >>> 0, bc = (net | (~mask >>> 0)) >>> 0;
  const s = (n) => [24, 16, 8, 0].map((b) => (n >>> b) & 255).join(".");
  const hosts = bits >= 31 ? 2 ** (32 - bits) : 2 ** (32 - bits) - 2;
  return rowsCard([["Network", `<span class="mono">${s(net)}/${bits}</span>`], ["Mask", `<span class="mono">${s(mask)}</span>`], ["First host", `<span class="mono">${s(bits >= 31 ? net : net + 1)}</span>`], ["Last host", `<span class="mono">${s(bits >= 31 ? bc : bc - 1)}</span>`], ["Broadcast", `<span class="mono">${s(bc)}</span>`], ["Hosts", hosts.toLocaleString()]]);
}
function strength(p) {
  let s = 0;
  if (p.length >= 8) s++;
  if (p.length >= 12) s++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p) && /\d/.test(p)) s++;
  if (p.length >= 16 || /[^A-Za-z0-9]/.test(p)) s++;
  return Math.max(p ? 1 : 0, s);
}
function breachOut(st) {
  const p = st.input || "";
  const s = strength(p);
  const pwned = ["password", "123456", "admin", "letmein", "qwerty"].includes(p.toLowerCase());
  return `<div class="meter s${s}"><span></span><span></span><span></span><span></span></div><span class="muted small">${["Type a password to check it", "Weak", "Fair", "Good", "Strong"][s]}</span>
  ${p ? (pwned ? `<div class="card note err">${ic("warning")}<span><strong>Seen in 2,341,077 breaches.</strong> Don't use this password anywhere.</span></div>` : `<div class="card note info">${ic("check")}<span>Not found in known breaches.</span></div>`) : ""}
  <p class="muted small" style="margin:0">Only the first 5 characters of the password's SHA‑1 hash are sent, so the service never learns the password (k‑anonymity). Try “password”.</p>`;
}

function scrProject() {
  const of = openFindings();
  let out = head("Project", "Hosts, findings and reports are kept per project: a client, a site or your homelab.");
  out += `<div class="card form"><span class="muted small">Current project</span><div class="inline"><select class="field grow" data-bind="project" aria-label="Current project">${PROJECTS.map((p) => `<option value="${p.id}" ${p.id === S.project ? "selected" : ""}>${p.name}</option>`).join("")}</select><button class="btn" data-act="newProject">${ic("plus")} New</button></div></div>`;
  if (of.length) out += `<div class="sev-row">${countSev(of)}</div>`;
  const items = [["findings", "warning", "Findings", `${of.length} open · severity, CVSS, evidence`], ["hosts", "terminal", "Hosts and SSH", `${S.project === "homelab" ? HOSTS.length : 0} saved · terminal, commands, files`], ["audit", "server", "Server audit", "Read-only review of a server or its Docker"], ["monitor", "pulse", "Monitoring and alerts", "Uptime, certificates, new devices", "v0.3"], ["engagement", "doc", "Scope and report", "What you may test, notes, exports"]];
  out += `<div class="card flush">${items.map((i) => `<button class="list-row" data-act="go" data-v="${i[0]}"><span class="ticon ${i[4] ? "planned" : ""}">${ic(i[1])}</span><span class="txt"><strong>${i[2]}</strong><span class="sub">${i[3]}</span></span>${soon(i[4])}${ic("chevronRight")}</button>`).join("")}
  <button class="list-row" data-act="importSheet"><span class="ticon planned">${ic("download")}</span><span class="txt"><strong>Import results</strong><span class="sub">Nmap, Nessus, OpenVAS, ZAP, Burp, Nuclei</span></span>${soon("v0.2")}${ic("chevronRight")}</button></div>`;
  return out;
}

function scrFindings() {
  const all = projFindings();
  const q = S.findQ.toLowerCase();
  const list = all.filter((f) => (S.findSev === "all" || f.sev === S.findSev) && (!q || (f.title + f.target).toLowerCase().includes(q)));
  let out = head("Findings", proj().name, `<button class="btn primary" data-act="newFinding">${ic("plus")} New</button>`);
  if (layout() === "phone") out = `<div class="inline"><span class="muted grow">${proj().name}</span><button class="btn primary sm" data-act="newFinding">${ic("plus")} New finding</button></div>`;
  if (S.force === "loading") return out + skeleton(4);
  if (S.force === "error") return out + errorCard("Couldn't open this project's findings. The project file may be locked by another device.");
  if (S.force === "empty" || !all.length) return out + emptyState("check", "No findings yet", "Risky ports from a scan, failed audit checks and TLS problems can be added here with one tap. Or write one yourself.", `<button class="btn primary sm" data-act="newFinding">New finding</button>`);
  out += `<div class="searchbox">${ic("search")}<input id="find-q" data-bind="findQ" data-live="1" placeholder="Search findings" value="${esc(S.findQ)}"></div>
  <div class="chips">${["all", "critical", "high", "medium", "low"].map((s) => `<button class="chip ${S.findSev === s ? "on" : ""}" data-act="findSev" data-t="${s}">${s === "all" ? "All" : s[0].toUpperCase() + s.slice(1)}</button>`).join("")}</div>`;
  out += `<div class="card flush">${list.length ? list.map((f) => `<button class="list-row" data-act="go" data-v="finding" data-a="${f.id}"><span class="badge sev-${f.sev}" style="min-width:64px">${f.sev}</span><span class="txt"><strong style="${f.status !== "open" ? "text-decoration:line-through;opacity:.6" : ""}">${esc(f.title)}</strong><span class="sub"><span class="mono">${esc(f.target)}</span> · ${f.status === "open" ? "Open" : "Fixed"} · ${f.source}</span></span>${ic("chevronRight")}</button>`).join("") : `<div class="empty">No findings match.</div>`}</div>
  <div class="row-btns"><button class="btn sm" data-act="toast" data-t="Saved homelab-findings.csv">Export CSV</button><button class="btn sm" data-act="go" data-v="engagement">Make a report</button></div>`;
  return out;
}
const CVSS = [["AV", "Attack vector", [["N", "Network"], ["A", "Adjacent"], ["L", "Local"], ["P", "Physical"]]], ["AC", "Complexity", [["L", "Low"], ["H", "High"]]], ["PR", "Privileges", [["N", "None"], ["L", "Low"], ["H", "High"]]], ["UI", "User action", [["N", "None"], ["R", "Required"]]], ["C", "Confidentiality", [["H", "High"], ["L", "Low"], ["N", "None"]]], ["I", "Integrity", [["H", "High"], ["L", "Low"], ["N", "None"]]], ["A", "Availability", [["H", "High"], ["L", "Low"], ["N", "None"]]]];
function cvssScore(c) {
  if (!c) return null;
  const w = { AV: { N: 0.85, A: 0.62, L: 0.55, P: 0.2 }, AC: { L: 0.77, H: 0.44 }, PR: { N: 0.85, L: 0.62, H: 0.27 }, UI: { N: 0.85, R: 0.62 }, CIA: { H: 0.56, L: 0.22, N: 0 } };
  const iss = 1 - (1 - w.CIA[c.C]) * (1 - w.CIA[c.I]) * (1 - w.CIA[c.A]);
  const imp = 6.42 * iss, ex = 8.22 * w.AV[c.AV] * w.AC[c.AC] * w.PR[c.PR] * w.UI[c.UI];
  return imp <= 0 ? 0 : Math.ceil(Math.min(imp + ex, 10) * 10) / 10;
}
function scrFinding(id) {
  const f = FINDINGS.find((x) => x.id === +id);
  if (!f) return emptyState("warning", "Finding not found", "It may have been deleted.");
  const sc = cvssScore(f.cvss);
  return `${head(esc(f.title))}<div class="form">
  <label class="lbl" for="f-title">Title</label><input id="f-title" class="field" data-bind="finding.${f.id}.title" value="${esc(f.title)}">
  <div class="grid2"><div class="form"><label class="lbl" for="f-target">Target</label><input id="f-target" class="field mono" data-bind="finding.${f.id}.target" value="${esc(f.target)}"></div><div class="form"><label class="lbl" for="f-cwe">CWE</label><input id="f-cwe" class="field mono" data-bind="finding.${f.id}.cwe" value="${esc(f.cwe)}"></div></div>
  <div class="grid2"><div class="form"><label class="lbl" for="f-sev">Severity</label><select id="f-sev" class="field" data-bind="finding.${f.id}.sev" data-live="1">${["critical", "high", "medium", "low", "info"].map((s) => `<option ${s === f.sev ? "selected" : ""}>${s}</option>`).join("")}</select></div>
  <div class="form"><label class="lbl" for="f-status">Status</label><select id="f-status" class="field" data-bind="finding.${f.id}.status" data-live="1">${[["open", "Open"], ["fixed", "Fixed"], ["accepted", "Risk accepted"], ["false", "False positive"]].map(([k, l]) => `<option value="${k}" ${k === f.status ? "selected" : ""}>${l}</option>`).join("")}</select></div></div>
  <label class="lbl" for="f-detail">What's wrong</label><textarea id="f-detail" class="field" data-bind="finding.${f.id}.detail">${esc(f.detail)}</textarea>
  <label class="lbl" for="f-fix">How to fix it</label><textarea id="f-fix" class="field" data-bind="finding.${f.id}.fix">${esc(f.fix)}</textarea>
  <div class="card form"><div class="inline"><strong class="grow">CVSS 3.1 ${sc != null ? `<span class="badge sev-${sc >= 9 ? "critical" : sc >= 7 ? "high" : sc >= 4 ? "medium" : "low"}" style="margin-left:6px">${sc.toFixed(1)}</span>` : ""}</strong>${soon("CVSS 4.0 · v0.2")}</div>
  ${f.cvss ? `<div class="cvss">${CVSS.map(([k, l, opts]) => `<label>${l}<select data-bind="cvss.${f.id}.${k}" data-live="1">${opts.map(([v, t]) => `<option value="${v}" ${f.cvss[k] === v ? "selected" : ""}>${t}</option>`).join("")}</select></label>`).join("")}</div>` : `<button class="btn sm" style="align-self:flex-start" data-act="addCvss" data-id="${f.id}">Score it</button>`}</div>
  <h2>Evidence</h2>
  ${f.evidence.length ? `<div class="card flush">${f.evidence.map((e) => `<details style="padding:10px 16px"><summary>${e[0]} · ${e[1]} · <span class="mono small">SHA-256 ${e[2]}…</span></summary><pre class="out" style="margin-top:8px">${e[3]}</pre></details>`).join("")}</div>` : `<div class="card"><span class="muted">No evidence yet. Tool results added from a scan or check are attached here with their hash and time.</span></div>`}
  <div class="row-btns"><button class="btn sm" data-act="toast" data-t="Pick a file or screenshot to attach">${ic("plus")} Attach file</button><span class="grow"></span><button class="btn sm danger" data-act="delFinding" data-id="${f.id}">${ic("trash")} Delete</button></div>
  <span class="muted small">From ${f.source} · changes save automatically</span></div>`;
}

function scrHosts() {
  const hosts = S.project === "homelab" ? HOSTS : [];
  let out = head("Hosts and SSH", `Servers and devices you manage in ${proj().name}. Passwords and keys are encrypted on this device and never synced.`, `<button class="btn primary" data-act="addHost">${ic("plus")} Add host</button>`);
  if (layout() === "phone") out = `<p class="lead">Passwords and keys are encrypted on this device and never synced.</p><button class="btn primary" data-act="addHost">${ic("plus")} Add host</button>`;
  if (S.force === "empty" || !hosts.length) return out + emptyState("server", "No saved hosts", "Add a server or device to open a terminal, run commands or audit it. Hosts found by a scan can be saved with one tap.");
  if (S.force === "loading") return out + skeleton(3);
  if (S.force === "error") return out + errorCard("The vault is locked. Unlock FluidNettest to use saved passwords and keys.", "unlock");
  out += hosts.map((h) => `<div class="card form"><div class="inline"><span class="ticon">${ic("server")}</span><div class="grow"><strong>${h.name}</strong><div class="muted small mono">${h.user}@${h.address}${h.port !== 22 ? ":" + h.port : ""} · ${h.auth === "key" ? "key" : "password"}</div><div class="muted small">${h.fp ? "Host key " + h.fp : "Host key not seen yet"} · ${h.tags.join(", ")}</div></div></div>
  <div class="row-btns"><button class="btn sm" data-act="openTerm" data-id="${h.id}">${ic("terminal")} Terminal</button><button class="btn sm" data-act="runCmd" data-id="${h.id}">Run command</button><button class="btn sm" data-act="auditHost" data-id="${h.id}">Audit</button><button class="btn sm" data-act="toast" data-t="SFTP file browser is planned for v0.2">${ic("folder")} Files</button><button class="btn sm" data-act="toast" data-t="RDP and VNC launch are planned for v0.2">Remote desktop</button><button class="btn sm plain" data-act="addHost" data-id="${h.id}">Edit</button></div></div>`).join("");
  out += `<p class="muted small" style="margin:0">${S.platform === "browser" || S.platform === "ios" ? "Here, single commands run through your Agent. The interactive terminal is in the desktop and Android apps." : "Jump hosts, port forwards and saved snippets are in each host's Edit screen."}</p>`;
  return out;
}
function scrTerminal(id) {
  const h = HOSTS.find((x) => x.id === id);
  const t = S.term;
  return `<div class="inline"><span class="ok">${h.user}@${h.name}</span><span class="grow"></span><button class="btn sm" data-act="toast" data-t="Snippets: saved commands for this host">Snippets</button><button class="btn sm danger" data-act="closeTerm">Disconnect</button></div>
  <div class="term"><div class="lines">${t.lines.map((l) => (l.startsWith("$ ") ? `<span class="p">${esc(h.user)}@${esc(h.name)}</span>:~${esc(l)}` : esc(l))).join("\n")}</div>
  <form data-act-submit="termCmd"><span class="p">${esc(h.user)}@${esc(h.name)}</span>:~$<input id="term-in" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Command" placeholder="try: help"></form></div>
  ${layout() === "phone" ? `<div class="keybar">${["Esc", "Tab", "Ctrl", "↑", "↓", "←", "→", "|", "~", "/"].map((k) => `<button data-act="termKey" data-t="${k}">${k}</button>`).join("")}</div>` : ""}`;
}

function scrAudit() {
  const a = S.audit;
  const hosts = S.project === "homelab" ? HOSTS : [];
  let out = head("Server audit", "A read-only review of a Linux server or its Docker containers over SSH. Nothing is installed or changed.");
  if (layout() === "phone") out = `<p class="lead">A read-only review over SSH. Nothing is installed or changed on the server.</p>`;
  out += `<div class="inline"><select class="field grow" data-bind="audit.host" aria-label="Host">${S.platform === "desktop" ? `<option value="local">This computer</option>` : ""}${hosts.map((h) => `<option value="${h.id}" ${a.host === h.id ? "selected" : ""}>${h.name} (${h.user}@${h.address})</option>`).join("")}</select></div>
  <div class="seg-tabs"><button class="${a.tab === "server" ? "on" : ""}" data-act="auditTab" data-t="server">Server</button><button class="${a.tab === "docker" ? "on" : ""}" data-act="auditTab" data-t="docker">Docker</button><button class="${a.tab === "patch" ? "on" : ""}" data-act="auditTab" data-t="patch">Patches ${soon("v0.2")}</button></div>
  <button class="btn primary lg" data-act="runAudit" ${a.status === "running" ? "disabled" : ""}>${a.status === "running" ? '<span class="spinner"></span> Auditing… reading settings over SSH' : "Run audit"}</button>`;
  if (!hosts.length) return out + emptyState("server", "No hosts to audit", "Add a host first.", `<button class="btn sm" data-act="go" data-v="hosts">Add a host</button>`);
  if (S.force === "error" || a.status === "error") return out + errorCard("SSH login to nas failed: permission denied (publickey). Check the key in Hosts and SSH.", "runAudit");
  if (S.force === "loading" || a.status === "running") return out + skeleton(5);
  if (a.status !== "done" || S.force === "empty") return out + emptyState("server", "Not audited yet", "Pick a host and run the audit. It takes about 20 seconds.");
  if (a.tab === "docker") return out + `<div class="card"><strong>Docker 27.3</strong><div class="muted small">6 containers · 14 images · 2 compose projects</div></div>` + checksCard([["fail", "Docker API on tcp://0.0.0.0:2375 without TLS", "Anyone on the network controls this host"], ["warn", "2 containers run as root", "media-server, backup-agent"], ["warn", "Docker socket mounted into 'portal'", "The container can control Docker"], ["pass", "No privileged containers"], ["warn", "Secret in environment of 'db'", "POSTGRES_PASSWORD is set in plain text"]]) + `<h2>Containers</h2><div class="card flush">${[["media-server", "mediasrv:1.40", "running", "32400→32400"], ["portal", "portal:2.1", "running", "8080→80"], ["db", "postgres:16", "running", "—"], ["backup-agent", "restic:0.17", "exited", "—"]].map((c) => `<div class="list-row" style="cursor:default"><span class="txt"><strong>${c[0]}</strong><span class="sub mono">${c[1]} · ports ${c[3]}</span></span><span class="badge ${c[2] === "running" ? "sev-pass" : "sev-info"}">${c[2]}</span></div>`).join("")}</div>`;
  if (a.tab === "patch") return out + `<div class="planned-banner">${ic("sparkle")}<span><strong>Planned for v0.2.</strong> Pending updates across all hosts, with security updates first. One-click patching comes in v0.4.</span></div>` + rowsCard([["nas", "23 updates", "4 security"], ["homeassistant", "Up to date"], ["vps-web", "7 updates", "2 security · reboot needed"]]);
  return out + `<div class="tiles"><div class="tile"><strong>72</strong><span>hardening score</span></div><div class="tile bad"><strong>4</strong><span>security updates</span></div><div class="tile"><strong>41</strong><span>days up</span></div></div>
  <div class="card"><strong>Debian 12.8</strong> · 6.1.0-28-amd64<div class="muted small">23 updates (4 security) · connected as root</div></div>` + checksCard([["fail", "SSH allows root login with a password", "PermitRootLogin yes"], ["warn", "No firewall rules", "nftables is installed but empty"], ["pass", "Automatic security updates are on"], ["warn", "Disk /srv is 91% full"], ["pass", "No users with empty passwords"], ["info", "3 users can use sudo", "admin, backup, dan"]]) + `<h2>Listening services</h2><div class="card flush">${[["22", "sshd", "0.0.0.0"], ["80", "nginx", "0.0.0.0"], ["445", "smbd", "0.0.0.0"], ["2375", "dockerd", "0.0.0.0"], ["5432", "postgres", "127.0.0.1"]].map((s) => `<div class="port"><span class="num">${s[0]}</span><span class="svc"><strong>${s[1]}</strong><span class="banner">${s[2]}</span></span>${s[2] === "0.0.0.0" && RISKY[+s[0]] ? `<span class="badge sev-${RISKY[+s[0]][1]}">${RISKY[+s[0]][1]}</span>` : ""}</div>`).join("")}</div><div class="row-btns"><button class="btn" data-act="toast" data-t="Added 3 findings">Add failed checks to findings</button></div>`;
}

function scrMonitor() {
  let out = head("Monitoring and alerts", "Runs 24/7 on your Agent.");
  out += `<div class="planned-banner">${ic("sparkle")}<span><strong>Planned for v0.3.</strong> Uptime and certificate checks, SNMP and host metrics, alerts when something goes down or a new device joins. Needs the Agent, because phones and laptops sleep.</span></div>`;
  if (!S.agent.connected) out += `<div class="card note info">${ic("cloud")}<span>Monitoring runs on your Agent. <button class="link" data-act="go" data-v="setting" data-a="agent">Connect an Agent</button> to turn it on. Showing sample data below.</span></div>`;
  if (S.force === "empty") return out + emptyState("pulse", "No checks yet", "Add an uptime check for a website, a port or a ping target.", `<button class="btn primary sm" data-act="toast" data-t="Add check (planned)">Add check</button>`);
  const checks = [["maplehouse.example", "HTTPS · every 1 min", "up", "142 ms", [3, 3, 4, 3, 3, 5, 3, 3, 4, 3, 3, 3]], ["nas", "Ping · every 30 s", "up", "1.2 ms", [1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1]], ["vps-web:2222", "TCP · every 1 min", "down", "timeout", [3, 3, 3, 3, 3, 3, 0, 0, 0, 0, 0, 0]], ["nas.home.arpa:443", "Certificate · daily", "warn", "23 days left", [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2]]];
  out += `<div class="card flush">${checks.map((c) => `<div class="list-row" style="cursor:default"><span class="badge ${c[2] === "up" ? "sev-pass" : c[2] === "down" ? "sev-high" : "sev-medium"}" style="min-width:52px">${c[2]}</span><span class="txt"><strong class="mono" style="font-size:14px">${c[0]}</strong><span class="sub">${c[1]} · ${c[3]}</span></span><span class="bars" style="height:22px;width:72px">${c[4].map((x) => `<span class="${x ? "" : "bad"}" style="height:${x ? x * 5 : 22}px"></span>`).join("")}</span></div>`).join("")}</div>
  <h2>Alerts</h2><div class="card flush">${[["vps-web:2222 is down", "Since 05:52 · notified by push"], ["New device joined: cam-porch", "Yesterday 21:10 · Owlwatch"], ["Certificate for nas.home.arpa expires in 23 days", "Daily reminder"]].map((a) => `<div class="list-row" style="cursor:default"><span class="ticon">${ic("warning")}</span><span class="txt"><strong>${a[0]}</strong><span class="sub">${a[1]}</span></span></div>`).join("")}</div>`;
  return out;
}

function scrEngagement() {
  const p = proj();
  const authorized = S.project !== "homelab" || S.scopeAsked;
  let out = head("Scope and report", "", `<button class="btn sm" data-act="toast" data-t="Open a .fnt project file">${ic("folder")} Open file</button>`);
  out += `<div class="form"><label class="lbl" for="e-name">Name</label><input id="e-name" class="field" value="${esc(p.name)}"><label class="lbl" for="e-client">Client or site</label><input id="e-client" class="field" value="${esc(p.client)}" placeholder="Optional"></div>
  <h2>Scope</h2><p class="lead small">Networks and names you're authorized to test, one per line. Active tools ask before touching anything outside it.</p>
  <div class="grid2"><div class="form"><label class="lbl">In scope</label><textarea class="field mono" rows="4">${esc((S.project === "homelab" && S.scopeAsked ? ["192.168.50.0/24"] : p.scope).join("\n"))}</textarea></div><div class="form"><label class="lbl">Excluded</label><textarea class="field mono" rows="4">${esc(p.exclude.join("\n"))}</textarea></div></div>
  ${authorized ? `<div class="card note info">${ic("check")}<span class="grow">Authorized by <strong>${S.project === "homelab" ? "you (it's your own network)" : "R. Okafor, practice manager"}</strong> on 5 Dec 2026</span></div>` : `<div class="card note warn">${ic("warning")}<span class="grow">No authorization recorded.</span><button class="btn sm" data-act="authorize">Record authorization</button></div>`}
  <h2>Report</h2><div class="row-btns">${[["Markdown", "md"], ["HTML (print to PDF)", "html"], ["CSV", "csv"], ["Project file", "fnt"]].map(([l, e]) => `<button class="btn" data-act="toast" data-t="Saved ${p.id}.${e}">${l}</button>`).join("")}<button class="btn" data-act="toast" data-t="Report templates are planned for v0.2">${ic("doc")} Templates ${soon("v0.2")}</button></div>
  <div class="sec-head"><h2>Notes</h2><button class="btn sm" data-act="toast" data-t="Note added">${ic("plus")} Add note</button></div>
  <div class="card form"><input class="field" value="Router admin page"><textarea class="field">Default admin page is on :80 only. Ask before changing the firmware, the ISP manages it.</textarea></div>`;
  return out;
}

function scrSettings() {
  let out = head("Settings");
  out += `<div class="card flush">${SETTINGS_PAGES.map(([id, icon, t, s, pl]) => `<button class="list-row" data-act="go" data-v="setting" data-a="${id}"><span class="ticon ${pl ? "planned" : ""}">${ic(icon)}</span><span class="txt"><strong>${t}</strong><span class="sub">${s}</span></span>${id === "agent" && S.agent.connected ? '<span class="badge sev-pass">On</span>' : ""}${id === "about" && S.update.status === "available" ? '<span class="badge sev-open" style="background:var(--accent)">Update</span>' : ""}${soon(pl)}${ic("chevronRight")}</button>`).join("")}</div>
  <p class="muted small" style="text-align:center;margin:0">FluidNettest 0.1.1 · <span class="mono">Ctrl+,</span> opens settings</p>`;
  return out;
}
function sw(bind, on, dis = false) {
  return `<input type="checkbox" class="switch" data-bind="${bind}" data-live="1" ${on ? "checked" : ""} ${dis ? "disabled" : ""}>`;
}
function optRow(title, sub, control, first = false) {
  return `<label class="opt" ${first ? "" : 'style="border-top:.5px solid var(--separator)"'}><span class="txt"><span>${title}</span>${sub ? `<span class="sub">${sub}</span>` : ""}</span>${control}</label>`;
}
function scrSetting(id) {
  const P = S.prefs;
  const hd = head(SETTINGS_PAGES.find((p) => p[0] === id)[2]);
  if (id === "general") return hd + `<div class="card flush">
    <div class="opt"><span class="txt"><span>Appearance</span></span><div class="seg">${["system", "light", "dark"].map((t) => `<button class="${S.appearance === t ? "on" : ""}" data-act="appearance" data-t="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join("")}</div></div>
    ${optRow("Show my public IP address", "Asks a lookup service which address your traffic comes from", sw("prefs.publicIp", P.publicIp))}
    ${optRow("Background work only on Wi‑Fi", "Backups and sync on phones and tablets", sw("prefs.wifiOnly", P.wifiOnly))}
    ${optRow("Background work only while charging", "Phones and tablets", sw("prefs.charging", P.charging))}
    ${optRow("Terminal font size", "", `<input class="field" type="number" style="width:80px;min-height:36px" value="${P.fontSize}">`)}
    ${optRow(`Notifications ${soon("v0.3")}`, "Alerts from your Agent: UnifiedPush on Android, native on desktop, Web Push in the browser", sw("x", false, true))}
  </div><p class="muted small" style="margin:0">Language: English. Other languages can be added through the translation files.</p>`;
  if (id === "agent") return hd + scrAgent();
  if (id === "backups") return hd + scrBackups();
  if (id === "security") return hd + `<div class="card flush">
    ${optRow("Lock FluidNettest", "Ask for your fingerprint, face or passphrase when the app opens", sw("prefs.appLock", P.appLock), true)}
    ${P.appLock ? optRow("Lock after", "", `<select class="field" style="width:130px;min-height:36px" data-bind="prefs.lockAfter">${[["0", "Immediately"], ["1", "1 minute"], ["5", "5 minutes"], ["60", "1 hour"]].map(([v, l]) => `<option value="${v}" ${P.lockAfter === v ? "selected" : ""}>${l}</option>`).join("")}</select>`) : ""}
    ${optRow("Send crash reports", "Off by default. Reports leave out addresses, hosts and findings", sw("prefs.crash", P.crash))}
  </div>
  <h2>Vault</h2><div class="card note info">${ic("lock")}<span>Saved passwords, keys and projects are encrypted with XChaCha20‑Poly1305. The master key is held by ${S.platform === "android" ? "Android Keystore (StrongBox)" : S.platform === "ios" ? "the Secure Enclave" : S.platform === "desktop" ? "your system keychain" : "the browser, wrapped by your passphrase"}.</span></div>
  <div class="row-btns"><button class="btn" data-act="passSheet">Set an app passphrase</button><button class="btn" data-act="toast" data-t="Diagnostics copied, with no addresses or names">Copy diagnostics</button></div>
  <p class="muted small" style="margin:0">No telemetry. Update checks send no personal data.</p>`;
  if (id === "integrations") return hd + `<div class="planned-banner">${ic("sparkle")}<span><strong>Planned for v0.3.</strong> Connect the services you run, so their devices, tunnels and alerts show up in FluidNettest. Tokens are stored in the vault.</span></div>
  ${[["Networking", [["Cloudflare", "Tunnels, Access, DNS and Zero Trust review"], ["Tailscale", "Your tailnet's devices and ACLs"], ["WireGuard", "Peers, handshakes, config check"]]], ["Homelab", [["Proxmox VE", "Nodes, VMs and containers"], ["TrueNAS", "Pools, shares, alerts"], ["Unraid", "Array, Docker, VMs"], ["Pi‑hole", "Blocked queries per device"], ["UniFi", "Clients, APs and firewall rules"]]]].map(([g, items]) => `<h2>${g}</h2><div class="card flush">${items.map(([n, d]) => `<div class="list-row" style="cursor:default"><span class="ticon planned">${ic("plug")}</span><span class="txt"><strong>${n}</strong><span class="sub">${d}</span></span><button class="btn sm" disabled>Connect</button></div>`).join("")}</div>`).join("")}`;
  if (id === "about") return hd + scrAbout();
  return hd;
}
function scrAgent() {
  const a = S.agent;
  if (a.connected) return `<div class="card flush">
    <div class="kv"><span class="k">Account</span><span class="v">dan on lab.home.arpa</span></div>
    <div class="kv"><span class="k">Status</span><span class="v"><span class="ok">Synced, end-to-end encrypted</span></span></div>
    <div class="kv"><span class="k">Last synced</span><span class="v">Just now</span><button class="btn sm" data-act="toast" data-t="Synced">Sync now</button></div></div>
  <div class="card note warn">${ic("warning")}<div class="grow"><strong>1 change needs you</strong><div class="muted small">“Telnet open on cam-porch” was edited on two devices before they synced. The newer change was kept.</div><div class="row-btns" style="margin-top:8px"><button class="btn sm" data-act="toast" data-t="Kept this device's version">Keep</button><button class="btn sm" data-act="toast" data-t="Using the laptop's version">Use the laptop's</button></div></div></div>
  <h2>Linked devices</h2><div class="card flush">${[["this-phone (this device)", "Now"], ["desktop-studio", "2 hours ago"], ["Browser on work laptop", "12 days ago"]].map((d, i) => `<div class="list-row" style="cursor:default"><span class="txt"><strong>${d[0]}</strong><span class="sub">Last seen ${d[1]}</span></span><button class="btn sm danger" data-act="toast" data-t="${i ? "Removed. Its keys were revoked and rotated." : "Signed out"}">${i ? "Remove" : "Sign out"}</button></div>`).join("")}</div>
  <button class="btn" style="align-self:flex-start" data-act="agentOff">Turn off sync on this device</button>`;
  const s = strength(a.pass || "");
  return `<p class="lead">Connect to your own FluidNettest server (the Docker image). It runs tools for this device as an always-on Agent and syncs your projects. Projects are encrypted here with your sync passphrase before they're sent, so the server only stores data it can't read.</p>
  <div class="form"><label class="lbl" for="ag-url">Server</label><div class="inline"><input id="ag-url" class="field grow" data-bind="agent.url" value="${esc(a.url)}" placeholder="lab.home.arpa"><button class="btn" data-act="agentCheck">${a.step === "checking" ? '<span class="spinner"></span>' : "Check"}</button></div>
  ${S.force === "error" ? errorCard("Couldn't reach lab.home.arpa: the certificate isn't trusted. Use the server's real name, or add its CA to this device.", "agentCheck") : ""}
  ${a.step === "login" ? `<span class="muted small">${ic("check")} FluidNettest server 0.1.1 · TLS 1.3 with post-quantum key exchange · new accounts allowed</span>
  <label class="lbl">Name</label><input class="field" value="dan" autocomplete="off"><label class="lbl">Password</label><input class="field" type="password" value="hunter22hunter">
  <label class="lbl" for="ag-pp">Sync passphrase</label><input id="ag-pp" class="field" type="password" data-bind="agent.pass" data-live="1" value="${esc(a.pass)}" placeholder="At least 12 characters">
  <div class="meter s${s}"><span></span><span></span><span></span><span></span></div><span class="muted small">${["", "Weak", "Fair", "Good", "Strong"][s]} · Use the same passphrase on every device. It never leaves this device and can't be recovered.</span>
  <div class="row-btns"><button class="btn primary" data-act="agentLogin" ${(a.pass || "").length < 12 ? "disabled" : ""}>Sign in</button><button class="btn" data-act="toast" data-t="Opens your single sign-on page">Single sign-on</button></div>` : ""}
  </div>`;
}
function scrBackups() {
  const d = S.bdraft;
  if (d) {
    if (!d.kind) return `<button class="btn plain sm" style="align-self:flex-start" data-act="bdraft" data-t="cancel">${ic("chevronLeft")} Destinations</button><h2>Choose where to back up</h2><div class="presets">${[["Local folder", "folder"], ["S3 / MinIO / B2 / R2", "cloud"], ["Google Drive", "cloud"], ["OneDrive", "cloud"], ["Dropbox", "cloud"], ["iCloud Drive", "cloud"], ["WebDAV / Nextcloud", "server"], ["SFTP", "terminal"], ["SMB / NFS share", "drive"], ["FTP / FTPS", "upload"], ["HTTP PUT / POST", "globe"]].map(([k, i]) => `<button class="preset" data-act="bkind" data-t="${k}">${ic(i)}<strong>${k}</strong><span>${k === "iCloud Drive" && !["ios", "desktop"].includes(S.platform) ? "iPhone, iPad and Mac" : k === "SMB / NFS share" && S.platform === "browser" ? "Desktop app only" : "Test, then schedule"}</span></button>`).join("")}</div>`;
    return `<button class="btn plain sm" style="align-self:flex-start" data-act="bdraft" data-t="new">${ic("chevronLeft")} Choose another</button><h2>${d.kind}</h2>
    <div class="form"><label class="lbl">Name</label><input class="field" value="${d.kind}"><label class="lbl">Address</label><input class="field mono" placeholder="${d.kind.startsWith("S3") ? "https://s3.example.net · bucket" : "server or folder"}"><label class="lbl">Back up</label><select class="field"><option>Every day at 02:00</option><option>Every 6 hours</option><option>Weekly on Sunday</option><option>When I save</option><option>Custom (cron)</option></select>
    <div class="card flush">${optRow("Encrypt backups", "On by default. Uses your vault key; needed to restore", sw("x", true), true)}${optRow("Skip when nothing changed", "", sw("x", true))}${optRow("Only on Wi‑Fi and while charging", "Phones and tablets", sw("x", false))}</div>
    <label class="lbl">Keep</label><select class="field"><option>10 latest</option><option>30 latest</option><option>7 daily, 4 weekly, 12 monthly</option></select>
    <div class="row-btns"><button class="btn" data-act="btest">${d.testing ? '<span class="spinner"></span> Testing…' : "Test connection"}</button><button class="btn primary" data-act="bsave">Save</button></div>
    ${d.tested ? `<div class="card note info">${ic("check")}<span>Connected and wrote a test file. 48 GB free.</span></div>` : ""}</div>`;
  }
  if (S.force === "empty" || !S.backups.length) return emptyState("drive", "No backup destinations yet", "Add a folder, a network share, cloud storage or a server.", `<button class="btn primary sm" data-act="bdraft" data-t="new">${ic("plus")} Add destination</button>`);
  return `<p class="lead">Each destination has its own schedule. A run missed while the app was closed happens at the next launch.</p>
  <div class="card flush">${S.backups.map((b) => `<div class="list-row" style="cursor:default;flex-wrap:wrap"><span class="ticon">${ic(b.kind === "Local folder" ? "folder" : "cloud")}</span><span class="txt"><strong>${b.name}</strong><span class="sub">${b.kind} · ${b.sched}</span><span class="sub" style="color:${b.ok ? "var(--green-text)" : "var(--red-text)"}">${b.ok ? "Last backup: " : ""}${b.last}</span></span><button class="btn sm" data-act="backupNow" data-id="${b.id}">${b.running ? '<span class="spinner"></span>' : "Back up now"}</button><input type="checkbox" class="switch" ${b.on ? "checked" : ""} aria-label="Enabled"></div>`).join("")}</div>
  <div class="row-btns"><button class="btn primary" data-act="bdraft" data-t="new">${ic("plus")} Add destination</button><button class="btn" data-act="toast" data-t="Backing up to all destinations">Back up all now</button><button class="btn" data-act="restoreSheet">Restore…</button></div>`;
}
function scrAbout() {
  const u = S.update;
  const installed = { android: "APK from GitHub", ios: "AltStore (sideloaded .ipa)", desktop: "AppImage", browser: "Web app (PWA)" }[S.platform];
  let upd = "";
  if (u.status === "checking") upd = `<div class="inline"><span class="spinner"></span><span>Checking for updates…</span></div>`;
  else if (u.status === "none") upd = `<div class="inline">${ic("check")}<span>You're up to date. Last checked just now.</span></div>`;
  else if (u.status === "available") upd = `<div class="form"><strong>Version 0.2.0 is available</strong><div class="muted small">What's new: bottom tabs on phones, a network home screen with your IPs, and port scan presets.</div><button class="btn primary" style="align-self:flex-start" data-act="updateNow">${S.platform === "browser" ? "Reload to update" : S.platform === "ios" ? "Open AltStore" : "Update now"}</button></div>`;
  else if (u.status === "downloading") upd = `<div class="form"><span>Downloading 0.2.0… ${u.pct}%</span><div class="progress"><span style="width:${u.pct}%"></span></div></div>`;
  else if (u.status === "verifying") upd = `<div class="inline"><span class="spinner"></span><span>Checking the signature…</span></div>`;
  else if (u.status === "ready") upd = `<div class="form"><span class="ok">Signature matches the official FluidNettest key</span><span class="muted small">Your data was backed up first. If anything goes wrong, the previous version comes back.</span><button class="btn primary" style="align-self:flex-start" data-act="restartApp">${S.platform === "android" ? "Install" : "Restart now"}</button></div>`;
  else if (S.force === "error") upd = errorCard("Couldn't check for updates: GitHub didn't answer. Your current version keeps working.", "checkUpdate");
  return `<div class="card inline"><span class="logo" style="width:48px;height:48px;border-radius:12px">${ic("radar")}</span><div class="grow"><strong style="font-size:17px">FluidNettest</strong><div class="muted small">Version 0.1.1 · ${installed}</div></div></div>
  <div class="card form">${upd || `<span class="muted small">Last checked: today at 05:41</span>`}<div class="row-btns"><button class="btn" data-act="checkUpdate" ${u.status === "checking" ? "disabled" : ""}>Check for updates</button></div></div>
  <div class="card flush">
    ${optRow("Check for updates automatically", "", sw("update.auto", u.auto), true)}
    ${optRow("How often", "", `<select class="field" style="width:150px;min-height:36px" data-bind="update.every"><option value="daily">Every day</option><option value="weekly" ${u.every === "weekly" ? "selected" : ""}>Every week</option><option value="manual" ${u.every === "manual" ? "selected" : ""}>Only when I check</option></select>`)}
    ${optRow("When an update is found", "", `<select class="field" style="width:190px;min-height:36px" data-bind="update.when"><option value="notify">Tell me</option><option value="download" ${u.when === "download" ? "selected" : ""}>Download, then ask</option></select>`)}
    <div class="opt" style="border-top:.5px solid var(--separator)"><span class="txt"><span>Channel</span><span class="sub">Beta gets new features first and may have bugs</span></span><div class="seg">${["stable", "beta"].map((c) => `<button class="${u.channel === c ? "on" : ""}" data-act="channel" data-t="${c}">${c[0].toUpperCase() + c.slice(1)}</button>`).join("")}</div></div>
  </div>
  <h2>Is this copy genuine?</h2><div class="card note info">${ic("shield")}<div class="grow"><span class="ok">Matches the official FluidNettest key</span><div class="muted small mono" style="margin-top:4px">Release key 7A3F 19C2 0B8E 44D1 9F06  2C5B E871 3D0A 6F24 91BC</div><div class="muted small">${S.platform === "android" ? "APK certificate SHA-256 4E:21:…:9A:C7" : "Checked against SHA256SUMS.asc"}</div></div></div>
  <div class="row-btns"><button class="btn" data-act="toast" data-t="Reinstalling 0.1.0 after backing up your data">Reinstall previous version</button><button class="btn" data-act="toast" data-t="Opens github.com/Lin8x/FluidNettest">${ic("github")} Source code</button><button class="btn" data-act="toast" data-t="Diagnostics copied">Copy diagnostics</button></div>
  <p class="muted small" style="margin:0">Licensed under the Apache License 2.0. Update checks send no personal data.</p>`;
}

/* ------------------------------------------------------------------ Sheets and palette */

function sheetHtml() {
  const s = S.sheet;
  if (!s) return "";
  let body = "";
  if (s.kind === "scope") body = `<h2>Is this network yours to test?</h2><p>Scans send probes to <span class="mono">${esc(s.target)}</span>. Only scan networks you own or have written permission to test. FluidNettest will add it to “${proj().name}”'s scope and won't ask again.</p><div class="actions"><button class="btn" data-act="closeSheet">Cancel</button><button class="btn primary" data-act="scopeYes">Yes, it's mine. Scan it</button></div>`;
  if (s.kind === "wifi") body = `<h2>Show the Wi‑Fi name?</h2><p>Android only gives apps the Wi‑Fi name when they have location permission. FluidNettest uses it for nothing else, and never sends it anywhere.</p><div class="actions"><button class="btn" data-act="closeSheet">Not now</button><button class="btn primary" data-act="wifiYes">Allow location</button></div>`;
  if (s.kind === "device") {
    const d = DEVICES.find((x) => x.ip === s.ip);
    body = `<h2>${d.name || d.kind || "Unknown device"}</h2>${rowsCard([["IP", `<span class="mono">${d.ip}</span>`], ["Vendor", d.vendor || "—"], ["MAC", `<span class="mono">${d.mac || "Private on this device"}</span>`], ["Open ports", d.ports.length ? d.ports.map((p) => `<span class="mini ${RISKY[p] ? "risk" : ""}">${p}</span>`).join(" ") : "None found"], ["Services", d.svc.join(", ") || "—"]])}
    ${d.isNew ? `<div class="card note info">${ic("info")}<span>First seen yesterday at 21:10.</span><button class="btn sm" data-act="toast" data-t="Marked as known">Mark as known</button></div>` : ""}
    <div class="actions"><button class="btn" data-act="scanTarget" data-t="${d.ip}">${ic("radar")} Scan ports</button><button class="btn" data-act="toast" data-t="Saved ${d.name || d.ip} to Hosts">Save as host</button>${d.mac ? `<button class="btn" data-act="toast" data-t="Magic packet sent to ${d.mac}">Wake</button>` : ""}</div>`;
  }
  if (s.kind === "host") body = `<h2>${s.id ? "Edit host" : "Add host"}</h2><div class="form"><label class="lbl">Name</label><input class="field" value="${s.id ? "nas" : ""}" placeholder="nas"><label class="lbl">Address</label><input class="field mono" value="${s.id ? "192.168.50.10" : ""}" placeholder="192.168.50.20 or nas.lan"><div class="grid2"><div class="form"><label class="lbl">User</label><input class="field" value="${s.id ? "admin" : ""}"></div><div class="form"><label class="lbl">SSH port</label><input class="field" type="number" value="22"></div></div>
    <span class="lbl">Sign in with</span><div class="seg-tabs"><button class="on">Key</button><button>Password</button></div><textarea class="field mono" placeholder="-----BEGIN OPENSSH PRIVATE KEY-----"></textarea>
    <label class="lbl">Jump host ${soon("v0.2")}</label><select class="field" disabled><option>None</option></select><label class="lbl">MAC (for Wake-on-LAN)</label><input class="field mono"></div><div class="actions"><button class="btn" data-act="closeSheet">Cancel</button><button class="btn primary" data-act="saveHost">Save</button></div>`;
  if (s.kind === "hostkey") body = `<h2>First connection to ${s.name}</h2><p>FluidNettest hasn't seen this server before. Check that this fingerprint matches the server's, then trust it. If it ever changes, you'll be warned.</p><div class="card mono small" style="overflow-wrap:anywhere">ED25519 SHA256:qX3fR8vN1kLm0pT6yZc2HbWd4sJ9eAu7Gi5oVx9Lw</div><div class="actions"><button class="btn" data-act="closeSheet">Cancel</button><button class="btn primary" data-act="trustHost" data-id="${s.id}">Trust and connect</button></div>`;
  if (s.kind === "cmd") body = `<h2>Run a command on ${s.name}</h2><div class="inline"><input class="field mono grow" value="df -h /srv" aria-label="Command"><button class="btn primary" data-act="cmdRun">Run</button></div>${s.out ? `<pre class="out">Filesystem      Size  Used Avail Use% Mounted on\n/dev/md0        7.3T  6.6T  690G  91% /srv</pre>` : ""}<div class="actions"><button class="btn" data-act="closeSheet">Close</button></div>`;
  if (s.kind === "confirm") body = `<h2>${s.title}</h2><p>${s.text}</p><div class="actions"><button class="btn" data-act="closeSheet">Cancel</button><button class="btn primary ${s.danger ? "" : ""}" style="${s.danger ? "background:var(--red)" : ""}" data-act="${s.ok}" data-id="${s.id || ""}">${s.okLabel}</button></div>`;
  if (s.kind === "prompt") body = `<h2>${s.title}</h2><p>${s.text}</p><input class="field" id="prompt-in" placeholder="${s.ph}"><div class="actions"><button class="btn" data-act="closeSheet">Cancel</button><button class="btn primary" data-act="${s.ok}">${s.okLabel}</button></div>`;
  if (s.kind === "import") body = `<h2>Import results ${soon("v0.2")}</h2><p>Bring in hosts, ports and findings from other tools. Duplicates are merged, and each import is kept as evidence.</p><div class="presets">${["Nmap XML", "Nessus .nessus", "OpenVAS XML", "ZAP JSON", "Burp XML", "Nuclei JSONL"].map((f) => `<button class="preset" data-act="toast" data-t="${f} import is planned for v0.2"><strong>${f}</strong></button>`).join("")}</div><div class="actions"><button class="btn" data-act="closeSheet">Close</button></div>`;
  if (s.kind === "restore") body = `<h2>Restore a backup</h2><p>Pick a backup. It's checked before anything changes, and you can try a dry run first.</p><div class="card flush">${[["Today 02:00", "Downloads folder · 1.2 MB · encrypted"], ["Yesterday 02:00", "Downloads folder · 1.1 MB · encrypted"], ["3 Dec 18:00", "Nextcloud · 1.1 MB · encrypted"]].map((b) => `<div class="list-row" style="cursor:default"><span class="txt"><strong>${b[0]}</strong><span class="sub">${b[1]}</span></span><button class="btn sm" data-act="toast" data-t="Dry run: 3 projects, 5 findings, 3 hosts would be restored">Dry run</button></div>`).join("")}</div><div class="actions"><button class="btn" data-act="closeSheet">Close</button></div>`;
  if (s.kind === "pass") body = `<h2>Set an app passphrase</h2><p>Used to unlock FluidNettest and its vault. It's stretched with Argon2id, so guessing it is slow.</p><input class="field" type="password" id="pp-in" data-bind="sheet.pass" data-live="1" value="${esc(s.pass || "")}"><div class="meter s${strength(s.pass || "")}"><span></span><span></span><span></span><span></span></div><span class="muted small">${["At least 12 characters", "Weak", "Fair", "Good", "Strong"][strength(s.pass || "")]}</span><div class="actions"><button class="btn" data-act="closeSheet">Cancel</button><button class="btn primary" data-act="ppSave" ${strength(s.pass || "") < 3 ? "disabled" : ""}>Save</button></div>`;
  return `<div class="scrim ${layout() === "desktop" ? "center" : ""}" data-act="scrim"><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${body}</div></div>`;
}

function paletteItems() {
  const items = [];
  Object.entries(VIEWS).forEach(([v, d]) => d.icon && items.push({ g: "Screens", t: d.title, s: d.planned ? "Planned " + d.planned : "", icon: d.icon, act: () => go(v) }));
  TOOLS.forEach((t) => items.push({ g: "Tools", t: t.title, s: t.planned ? "Planned " + t.planned : t.text, icon: t.icon, act: () => go("tool", t.id) }));
  HOSTS.forEach((h) => items.push({ g: "Hosts", t: h.name, s: `${h.user}@${h.address} · open terminal`, icon: "terminal", act: () => openTerm(h.id) }));
  FINDINGS.forEach((f) => items.push({ g: "Findings", t: f.title, s: f.target, icon: "warning", act: () => go("finding", String(f.id)) }));
  items.push({ g: "Actions", t: "Quick scan of the router", s: NET.gateway, icon: "radar", act: () => { S.scan.target = NET.gateway; S.scan.preset = "quick"; go("scan", null, { tab: 1 }); startScan(); } });
  items.push({ g: "Actions", t: "Find devices", s: NET.cidr, icon: "network", act: () => findDevices() });
  items.push({ g: "Actions", t: "Switch to dark / light", s: "Appearance", icon: "eye", act: () => setAppearance(S.theme === "dark" ? "light" : "dark") });
  items.push({ g: "Actions", t: "New finding", s: proj().name, icon: "plus", act: () => newFinding() });
  SETTINGS_PAGES.forEach(([id, icon, t]) => items.push({ g: "Settings", t, s: "", icon, act: () => go("setting", id) }));
  return items;
}
function paletteHtml() {
  if (!S.palette) return "";
  const q = S.palette.q.toLowerCase();
  const list = paletteItems().filter((i) => !q || (i.t + " " + i.s + " " + i.g).toLowerCase().includes(q)).slice(0, 14);
  S.palette.list = list;
  S.palette.idx = Math.min(S.palette.idx, Math.max(0, list.length - 1));
  let g = "";
  return `<div class="scrim" style="align-items:flex-start;background:rgba(0,0,0,.25)" data-act="scrim"></div><div class="palette" role="dialog" aria-label="Search"><div class="searchbox">${ic("search")}<input id="pal-in" data-bind="palette.q" data-live="1" value="${esc(S.palette.q)}" placeholder="Search screens, tools, hosts and findings" autocomplete="off"><span class="kbd">Esc</span></div><div class="res">${list.length ? list.map((i, n) => { const h = i.g !== g ? `<div class="grp">${(g = i.g)}</div>` : ""; return `${h}<button class="list-row ${n === S.palette.idx ? "on" : ""}" data-act="palPick" data-i="${n}"><span class="ticon">${ic(i.icon)}</span><span class="txt"><strong style="font-size:14px">${esc(i.t)}</strong>${i.s ? `<span class="sub">${esc(i.s)}</span>` : ""}</span></button>`; }).join("") : `<div class="empty">Nothing matches “${esc(S.palette.q)}”.</div>`}</div></div>`;
}

/* ------------------------------------------------------------------ Shell */

function screen() {
  const { v, a } = S.route;
  switch (v) {
    case "network": return scrNetwork();
    case "devices": return scrDevices();
    case "scan": return scrScan();
    case "tools": return scrTools();
    case "tool": return scrTool(a);
    case "project": return scrProject();
    case "findings": return scrFindings();
    case "finding": return scrFinding(a);
    case "hosts": return scrHosts();
    case "terminal": return scrTerminal(a);
    case "audit": return scrAudit();
    case "monitor": return scrMonitor();
    case "engagement": return scrEngagement();
    case "settings": return scrSettings();
    case "setting": return scrSetting(a);
  }
  return "";
}
function appHtml() {
  const L = layout();
  const sec = VIEWS[S.route.v].section;
  const nOpen = openFindings().length;
  const hasParent = !!VIEWS[S.route.v].parent;
  const content = `<main class="content" id="content"><div class="page">${screen()}</div></main>`;
  const toasts = `<div class="toasts" aria-live="polite">${S.toasts.map((t) => `<div class="toast ${t.kind}">${ic(t.kind === "error" ? "warning" : "check")}${esc(t.text)}</div>`).join("")}</div>`;
  if (L === "desktop") {
    const crumbs = [];
    let r = S.route;
    crumbs.unshift(`<strong>${titleOf(r)}</strong>`);
    let p = VIEWS[r.v].parent;
    while (p) { crumbs.unshift(`<button data-act="go" data-v="${p}">${VIEWS[p].title}</button>`); p = VIEWS[p].parent; }
    return `<div class="app"><aside class="side" aria-label="Sidebar"><div class="brand"><span class="logo">${ic("radar")}</span>FluidNettest</div>
      <label class="proj-pick">Project<select class="field" style="min-height:32px;font-size:13px" data-bind="project">${PROJECTS.map((p) => `<option value="${p.id}" ${p.id === S.project ? "selected" : ""}>${p.name}</option>`).join("")}</select></label>
      ${SIDEBAR.map(([g, items]) => `<nav class="side-group" aria-label="${g}"><span class="side-title">${g}</span>${items.map(([v, i, l]) => `<button class="nav-item ${S.route.v === v || (VIEWS[S.route.v].parent === v) || (v === "tools" && S.route.v === "tool") ? "on" : ""}" data-act="go" data-v="${v}" data-tab="1">${ic(i)}<span>${l}</span>${v === "findings" && nOpen ? `<span class="count">${nOpen}</span>` : ""}${VIEWS[v].planned ? soon(VIEWS[v].planned) : ""}</button>`).join("")}</nav>`).join("")}
      <div class="side-foot"><button class="nav-item" data-act="palette">${ic("search")}<span>Search</span><span class="kbd" style="margin-left:auto">Ctrl K</span></button><button class="nav-item ${sec === "settings" ? "on" : ""}" data-act="go" data-v="settings" data-tab="1">${ic("gear")}<span>Settings</span></button></div></aside>
      <div class="main"><div class="dtoolbar">${hasParent ? `<button class="icon-btn" style="width:32px;height:32px" aria-label="Back" data-act="back">${ic("chevronLeft")}</button>` : ""}<div class="crumbs">${crumbs.join(` ${ic("chevronRight", "").replace('class="i ', 'class="i " style="width:12px;height:12px"')} `)}</div><button class="search-pill" data-act="palette">${ic("search")} Search <span class="kbd">Ctrl K</span></button></div>${content}</div>
      ${sheetHtml()}${paletteHtml()}${toasts}</div>`;
  }
  return `<div class="app"><div class="main">
    <header class="appbar ${S.scrolled ? "scrolled" : ""}">${hasParent ? `<button class="icon-btn" aria-label="Back" data-act="back">${ic("chevronLeft")}</button>` : `<span class="icon-btn ghost"></span>`}<span class="ttl">${titleOf()}</span><button class="icon-btn" aria-label="Search" data-act="palette">${ic("search")}</button></header>
    ${content}
    <nav class="tabbar" aria-label="Sections">${TABS.map(([v, i, l]) => `<button class="tab ${sec === v ? "on" : ""}" ${sec === v ? 'aria-current="page"' : ""} data-act="tab" data-v="${v}"><span class="pill">${ic(i)}${v === "project" && nOpen ? `<span class="dot-count">${nOpen}</span>` : ""}</span><span>${l}</span></button>`).join("")}</nav>
  </div>${sheetHtml()}${paletteHtml()}${toasts}</div>`;
}
function helpHtml() {
  return `<aside class="mk-help"><h3>What to try</h3><ol>
  <li>Network: tap <b>Show Wi‑Fi name</b>, copy an IP, then <b>Find devices</b> and tap a device.</li>
  <li>Gateway <b>Scan</b>: answer the one-time scope question, watch it run, then <b>Add to findings</b>.</li>
  <li>Scan: try <b>Whole network</b> with <b>IoT and cameras</b>.</li>
  <li>Tools: open a few. Purple <span class="soon">Planned</span> tags are on the roadmap, not built yet.</li>
  <li>Project › Hosts › <b>Terminal</b>, trust the key, type <span class="kbd">help</span>.</li>
  <li>Settings › Agent and sync: connect to <span class="kbd">lab.home.arpa</span>, then switch Platform to iPhone or Browser.</li>
  <li>Settings › About: <b>Check for updates</b> through to install.</li>
  <li>Use <b>State</b> above to see each screen loading, empty or failing.</li>
  </ol><h3 style="margin-top:10px">Keys and gestures</h3>
  <span class="kbd">Ctrl K</span> search · <span class="kbd">Esc</span> close or back · <span class="kbd">Alt ←</span> back · <span class="kbd">Alt 1–5</span> sections · <span class="kbd">Ctrl ,</span> settings. On the phone, swipe from the left edge to go back, or use the Android back button under it.
  <p class="muted small" style="margin:10px 0 0">Made-up data only. This page simulates the app; it doesn't scan anything.</p></aside>`;
}
function barHtml() {
  const seg = (name, cur, opts) => `<div class="seg" role="group" aria-label="${name}">${opts.map(([v, l]) => `<button class="${cur === v ? "on" : ""}" data-act="mk" data-k="${name}" data-t="${v}">${l}</button>`).join("")}</div>`;
  if (!wide() && !S.mkOpen) return `<div class="mk-bar"><strong>FluidNettest</strong><span class="mk-tag">Mockup · draft</span><button class="btn sm" style="margin-left:auto" data-act="mkToggle">Mockup controls</button></div>`;
  return `<div class="mk-bar"><strong>FluidNettest</strong><span class="mk-tag">Mockup · draft</span>${wide() ? "" : `<button class="btn sm" style="margin-left:auto" data-act="mkToggle">Done</button>`}
  ${wide() ? `<span class="mk-group">Frame ${seg("frame", S.frame, [["phone", "Phone"], ["desktop", "Desktop"]])}</span>` : ""}
  <span class="mk-group">Platform ${seg("platform", S.platform, [["android", "Android"], ["ios", "iPhone"], ["desktop", "Desktop"], ["browser", "Browser"]])}</span>
  <span class="mk-group">State ${seg("force", S.force, [["live", "Live"], ["loading", "Loading"], ["empty", "Empty"], ["error", "Error"]])}</span>
  <span class="mk-group">Theme ${seg("theme", S.theme, [["light", "Light"], ["dark", "Dark"]])}</span>
  <button class="btn sm" data-act="mk" data-k="reset">Reset</button></div>`;
}

let root;
function render() {
  const ae = document.activeElement;
  const focus = ae && ae.id ? { id: ae.id, s: ae.selectionStart, e: ae.selectionEnd } : null;
  const prevContent = document.getElementById("content");
  const keepScroll = prevContent && S._lastRoute === S.route.v + (S.route.a || "") ? prevContent.scrollTop : 0;
  document.documentElement.dataset.theme = S.theme;
  const L = layout();
  let frame;
  document.body.classList.toggle("narrow", !wide());
  if (!wide()) frame = `<div class="full"><div class="screen">${appHtml()}</div></div>`;
  else if (L === "desktop") frame = `<div class="window"><div class="titlebar"><span class="dots"><span></span><span></span><span></span></span><span class="ttl">${proj().name} · FluidNettest</span></div>${appHtml()}</div>`;
  else frame = `<div><div class="phone"><div class="screen"><div class="statusbar"><span>9:41</span><span class="icons">${ic("wifi")}${ic("antenna")}${ic("battery")}</span></div>${appHtml()}${S.platform === "ios" ? '<div class="navpill"><span></span></div>' : '<div class="navpill"><span style="width:90px"></span></div>'}</div></div>
    <div class="hw-buttons">${S.platform === "android" ? `<button data-act="back" title="Android system back">◁ Android back</button>` : ""}<button data-act="mk" data-k="frame" data-t="desktop">Show desktop layout</button></div></div>`;
  root.innerHTML = barHtml() + (wide() ? `<div class="mk-stage">${frame}${helpHtml()}</div>` : frame);
  S._lastRoute = S.route.v + (S.route.a || "");
  const c = document.getElementById("content");
  if (c) { c.scrollTop = keepScroll; c.onscroll = () => { const s = c.scrollTop > 4; if (s !== S.scrolled) { S.scrolled = s; document.querySelector(".appbar")?.classList.toggle("scrolled", s); } }; }
  if (focus) {
    const el = document.getElementById(focus.id);
    if (el) { el.focus(); try { el.setSelectionRange(focus.s, focus.e); } catch {} }
  }
  if (S.palette && document.activeElement?.id !== "pal-in") document.getElementById("pal-in")?.focus();
}

/* ------------------------------------------------------------------ Actions */

function setPath(path, val) {
  const parts = path.split(".");
  if (parts[0] === "tool") { S.tool[parts[1]] = S.tool[parts[1]] || { input: "", status: "idle" }; S.tool[parts[1]][parts[2]] = val; return; }
  if (parts[0] === "finding") { const f = FINDINGS.find((x) => x.id === +parts[1]); if (f) f[parts[2]] = val; return; }
  if (parts[0] === "cvss") { const f = FINDINGS.find((x) => x.id === +parts[1]); if (f) f.cvss[parts[2]] = val; return; }
  let o = S;
  for (let i = 0; i < parts.length - 1; i++) o = o[parts[i]];
  o[parts.at(-1)] = val;
}
function setAppearance(t) {
  S.appearance = t;
  S.theme = t === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : t;
  render();
}
function findDevices() {
  if (usesAgent() && !S.agent.connected) return toast("Connect an Agent to find devices from here", "error");
  S.discovering = true; S.discT0 = Date.now(); render();
  const iv = setInterval(render, 300);
  setTimeout(() => { clearInterval(iv); S.discovering = false; S.devicesFound = true; toast("Found 9 devices · 1 new since last time", "success"); }, 2800);
}
function inScope(t) {
  if (S.project !== "homelab") return true;
  return S.scopeAsked && (t.startsWith("192.168.50.") || t === "nas" || t === "nas.home.arpa");
}
function startScan() {
  const sc = S.scan;
  if (!sc.target.trim()) return toast("Type a target first", "error");
  if (!inScope(sc.target) && !S.sheet) { S.sheet = { kind: "scope", target: sc.target }; return render(); }
  const run = computeRun();
  const ms = PRESETS.find((p) => p.id === sc.preset).ms;
  Object.assign(sc, { status: "running", pct: 0, t0: Date.now(), live: [] });
  render();
  clearInterval(sc.iv);
  sc.iv = setInterval(() => {
    sc.pct = Math.min(100, ((Date.now() - sc.t0) / ms) * 100);
    sc.live = run.rows.slice(0, Math.floor((run.rows.length * sc.pct) / 100));
    if (sc.pct >= 100) {
      clearInterval(sc.iv);
      sc.status = "done"; sc.run = run; sc.recent.unshift(run); sc.recent = sc.recent.slice(0, 5);
      render();
      const c = document.getElementById("content"), r = document.getElementById("results"); if (c && r) c.scrollTo({ top: r.offsetTop - 8, behavior: "smooth" });
      return;
    }
    render();
  }, 150);
}
function openTerm(id) {
  const h = HOSTS.find((x) => x.id === id);
  if (S.platform === "browser" || S.platform === "ios") { S.sheet = { kind: "cmd", name: h.name, id }; return render(); }
  if (!h.fp && !S.term.trusted[id]) { S.sheet = { kind: "hostkey", name: h.name, id }; return render(); }
  S.term.lines = [`Connected to ${h.address} (${h.fp || "SHA256:qX3f…9Lw"}) · keys from the vault`, "Debian GNU/Linux 12 · last login: Fri Dec  5 21:16:02 2026", ""];
  go("terminal", id);
  setTimeout(() => document.getElementById("term-in")?.focus(), 30);
}
function newFinding() {
  const id = Math.max(...FINDINGS.map((f) => f.id)) + 1;
  FINDINGS.unshift({ id, title: "New finding", target: "", sev: "medium", status: "open", cwe: "", source: "Manual", detail: "", fix: "", cvss: null, evidence: [] });
  if (S.project !== "homelab") S.project = "homelab";
  go("finding", String(id));
  setTimeout(() => { const el = document.getElementById("f-title"); el?.focus(); el?.select(); }, 30);
}
const TERM = {
  help: "Try: uptime, whoami, df -h, docker ps, ls, ip a, clear, exit",
  uptime: " 06:14:02 up 41 days,  3:12,  1 user,  load average: 0.31, 0.27, 0.22",
  whoami: "admin",
  "df -h": "Filesystem      Size  Used Avail Use% Mounted on\n/dev/nvme0n1p2  233G   61G  160G  28% /\n/dev/md0        7.3T  6.6T  690G  91% /srv",
  "docker ps": "CONTAINER ID   IMAGE            STATUS        PORTS                    NAMES\n3fa1c0d2b9e8   mediasrv:1.40    Up 6 days     0.0.0.0:32400->32400     media-server\n9b2e44a1c7f0   portal:2.1       Up 6 days     0.0.0.0:8080->80         portal\n1c8d0e7f3a55   postgres:16      Up 6 days     5432/tcp                 db",
  ls: "backups  compose  media  notes.txt",
  "ip a": "2: enp3s0: <BROADCAST,MULTICAST,UP> mtu 1500\n    inet 192.168.50.10/24 brd 192.168.50.255 scope global enp3s0",
};

const ACT = {
  mk(d) {
    if (d.k === "reset") { location.hash = ""; location.reload(); return; }
    if (d.k === "theme") { S.appearance = d.t; S.theme = d.t; }
    else S[d.k] = d.t;
    if (d.k === "platform") S.frame = d.t === "desktop" || d.t === "browser" ? "desktop" : "phone";
    if (d.k === "frame" && d.t === "desktop" && S.platform === "android") S.platform = "desktop";
    if (d.k === "frame" && d.t === "phone" && (S.platform === "desktop" || S.platform === "browser")) S.platform = "android";
    render();
  },
  go: (d) => go(d.v, d.a || null, { tab: d.tab }),
  tab(d) {
    if (VIEWS[S.route.v].section === d.v && S.route.v !== d.v) { S.stack = []; S.route = { v: d.v, a: null }; syncHash(); return render(); }
    if (S.route.v === d.v) { document.getElementById("content")?.scrollTo({ top: 0, behavior: "smooth" }); return; }
    go(d.v, null, { tab: 1 });
  },
  back: () => back(),
  mkToggle: () => { S.mkOpen = !S.mkOpen; render(); },
  palette: () => { S.palette = { q: "", idx: 0 }; render(); },
  palPick: (d) => { const it = S.palette.list[+d.i]; S.palette = null; it.act(); render(); },
  scrim: (d, e) => { if (e.target.classList.contains("scrim")) { S.sheet = null; S.palette = null; render(); } },
  closeSheet: () => { S.sheet = null; render(); },
  toast: (d) => toast(d.t),
  copy: (d) => toast(`Copied ${d.t}`, "success"),
  refreshNet: () => toast("Network refreshed"),
  retry: () => { S.force = "live"; render(); toast("Worked this time", "success"); },
  unlock: () => { S.force = "live"; toast("Unlocked", "success"); },
  toggleAll: () => { S.showAll = !S.showAll; render(); },
  askWifi: () => { S.sheet = { kind: "wifi" }; render(); },
  wifiYes: () => { S.sheet = null; S.wifiName = true; toast("Wi‑Fi name shown", "success"); },
  publicOn: () => { S.prefs.publicIp = true; render(); },
  findDevices: () => { S.force = "live"; findDevices(); },
  device: (d) => { S.sheet = { kind: "device", ip: d.ip }; render(); },
  devView: (d) => { S.devView = d.t; render(); },
  scanTarget: (d) => { S.sheet = null; S.scan.target = d.t; S.scan.status = "idle"; go("scan", null, { tab: 1 }); },
  scanChip: (d) => { S.scan.target = d.t; render(); },
  preset: (d) => { S.scan.preset = d.t; render(); },
  startScan: () => { if (S.force !== "live") S.force = "live"; S.scan.status = "idle"; startScan(); },
  stopScan: () => { clearInterval(S.scan.iv); S.scan.status = "idle"; toast("Scan stopped"); },
  scopeYes: () => { S.scopeAsked = true; PROJECTS[0].scope = [NET.cidr]; S.sheet = null; toast(`Added ${NET.cidr} to Homelab's scope`, "success"); startScan(); },
  showRecent: (d) => { S.scan.run = S.scan.recent[+d.i]; render(); },
  addFindings: () => { toast("Added 2 findings to Homelab", "success"); },
  importSheet: () => { S.sheet = { kind: "import" }; render(); },
  toolOpt: (d) => { S.tool[d.id].opt = d.t; render(); },
  runTool: (d) => {
    const id = d.id || S.route.a;
    const st = S.tool[id];
    const t = toolById(id);
    S.force = "live";
    if (!t.runs.includes(S.platform) && !S.agent.connected) return toast(`${PLAT[S.platform]} can't run ${t.title}. Connect an Agent.`, "error");
    if (id === "traffic" && !st.vpnOk) { S.sheet = { kind: "confirm", title: "Allow FluidNettest to watch traffic?", text: "Android will ask to let FluidNettest set up a VPN connection. It stays on this phone: traffic goes to its usual destination, FluidNettest only reads which app talks to which host.", ok: "vpnYes", okLabel: "Continue" }; return render(); }
    st.status = "running"; render();
    setTimeout(() => { st.status = /^(nope|bad|x)$/.test(st.input) ? "error" : "done"; render(); }, id === "speed" || id === "wifi" ? 1600 : 900);
  },
  vpnYes: () => { S.tool.traffic.vpnOk = true; S.sheet = null; ACT.runTool({ id: "traffic" }); },
  newProject: () => { S.sheet = { kind: "prompt", title: "New project", text: "A client, a site or your homelab. Hosts, findings and scope are kept per project.", ph: "Birchwood Dental", ok: "projCreate", okLabel: "Create" }; render(); setTimeout(() => document.getElementById("prompt-in")?.focus(), 20); },
  projCreate: () => { const n = document.getElementById("prompt-in").value.trim() || "New project"; const id = "p" + Date.now(); PROJECTS.push({ id, name: n, client: "", scope: [], exclude: [] }); S.project = id; S.sheet = null; toast(`Created ${n}`, "success"); },
  newFinding: () => newFinding(),
  findSev: (d) => { S.findSev = d.t; render(); },
  addCvss: (d) => { FINDINGS.find((f) => f.id === +d.id).cvss = { AV: "N", AC: "L", PR: "N", UI: "N", C: "L", I: "L", A: "N" }; render(); },
  delFinding: (d) => { S.sheet = { kind: "confirm", title: "Delete this finding?", text: "Its evidence is deleted too. You can undo for a few seconds.", ok: "delYes", okLabel: "Delete", id: d.id, danger: true }; render(); },
  delYes: (d) => { FINDINGS = FINDINGS.filter((f) => f.id !== +d.id); S.sheet = null; S.stack = S.stack.filter((r) => r.v !== "finding"); S.route = { v: "findings", a: null }; toast("Finding deleted · Undo"); },
  addHost: (d) => { S.sheet = { kind: "host", id: d.id }; render(); },
  saveHost: () => { S.sheet = null; toast("Host saved. Password and key are in the vault", "success"); },
  openTerm: (d) => openTerm(d.id),
  trustHost: (d) => { S.term.trusted[d.id] = true; S.sheet = null; openTerm(d.id); },
  closeTerm: () => { toast("Disconnected"); back(); },
  termKey: (d) => { toast(`${d.t} sent`); document.getElementById("term-in")?.focus(); },
  runCmd: (d) => { const h = HOSTS.find((x) => x.id === d.id); S.sheet = { kind: "cmd", name: h.name, id: h.id }; render(); },
  cmdRun: () => { S.sheet.out = true; render(); },
  auditHost: (d) => { S.audit.host = d.id; S.audit.status = "idle"; go("audit"); },
  auditTab: (d) => { S.audit.tab = d.t; render(); },
  runAudit: () => { S.force = "live"; S.audit.status = "running"; render(); setTimeout(() => { S.audit.status = "done"; render(); }, 1600); },
  authorize: () => { S.scopeAsked = true; toast("Authorization recorded", "success"); },
  appearance: (d) => setAppearance(d.t),
  agentCheck: () => { if (!S.agent.url) S.agent.url = "lab.home.arpa"; S.force = "live"; S.agent.step = "checking"; render(); setTimeout(() => { S.agent.step = "login"; render(); }, 900); },
  agentLogin: () => { S.agent.connected = true; toast("Signed in. Your projects are syncing", "success"); go("settings", null, { tab: 1 }); },
  agentOff: () => { S.agent = { connected: false, step: "server", url: "", pass: "" }; toast("Sync is off on this device"); },
  bdraft: (d) => { S.bdraft = d.t === "cancel" ? null : {}; render(); },
  bkind: (d) => { S.bdraft = { kind: d.t }; render(); },
  btest: () => { S.bdraft.testing = true; render(); setTimeout(() => { S.bdraft.testing = false; S.bdraft.tested = true; render(); }, 1000); },
  bsave: () => { S.backups.push({ id: Date.now(), name: S.bdraft.kind, kind: S.bdraft.kind, where: "", sched: "Every day at 02:00", last: "Not run yet", ok: true, on: true }); S.bdraft = null; toast("Destination saved", "success"); },
  backupNow: (d) => { const b = S.backups.find((x) => x.id === +d.id); b.running = true; render(); setTimeout(() => { b.running = false; b.ok = true; b.last = "Just now"; toast(`Backed up to ${b.name}`, "success"); }, 1200); },
  restoreSheet: () => { S.sheet = { kind: "restore" }; render(); },
  passSheet: () => { S.sheet = { kind: "pass", pass: "" }; render(); setTimeout(() => document.getElementById("pp-in")?.focus(), 20); },
  ppSave: () => { S.sheet = null; toast("Passphrase set", "success"); },
  checkUpdate: () => { S.force = "live"; S.update.status = "checking"; render(); setTimeout(() => { S.update.status = "available"; render(); }, 1100); },
  updateNow: () => {
    if (S.platform === "ios") return toast("Opens AltStore at the FluidNettest source");
    if (S.platform === "browser") { toast("Reloaded with 0.2.0", "success"); S.update.status = "none"; return; }
    S.update.status = "downloading"; S.update.pct = 0; render();
    const iv = setInterval(() => { S.update.pct += 9; if (S.update.pct >= 100) { clearInterval(iv); S.update.status = "verifying"; render(); setTimeout(() => { S.update.status = "ready"; render(); }, 900); } else render(); }, 120);
  },
  restartApp: () => { S.update.status = "none"; toast("Updated to 0.2.0", "success"); },
  channel: (d) => { S.update.channel = d.t; render(); },
};

function onClick(e) {
  const el = e.target.closest("[data-act]");
  if (!el || el.disabled) return;
  if (el.tagName === "INPUT" || el.tagName === "SELECT") return;
  const fn = ACT[el.dataset.act];
  if (fn) { e.preventDefault(); fn({ ...el.dataset }, e); }
}
function onInput(e) {
  const el = e.target;
  const b = el.dataset?.bind;
  if (!b) return;
  setPath(b, el.type === "checkbox" ? el.checked : el.value);
  if (b === "palette.q") S.palette.idx = 0;
  if (b === "project") { S.findQ = ""; return render(); }
  if (el.dataset.live || el.type === "checkbox" || el.tagName === "SELECT") render();
}
function onSubmit(e) {
  const f = e.target.closest("[data-act-submit]");
  if (!f) return;
  e.preventDefault();
  const inp = document.getElementById("term-in");
  const cmd = inp.value.trim();
  if (cmd === "clear") S.term.lines = [];
  else if (cmd === "exit") { toast("Disconnected"); return back(); }
  else if (cmd) S.term.lines.push("$ " + cmd, TERM[cmd] ?? `${cmd.split(" ")[0]}: simulated shell. Type help.`);
  inp.value = "";
  render();
  const c = document.getElementById("content");
  c && (c.scrollTop = c.scrollHeight);
}
function onKey(e) {
  const m = e.metaKey || e.ctrlKey;
  if (m && e.key.toLowerCase() === "k") { e.preventDefault(); S.palette = S.palette ? null : { q: "", idx: 0 }; return render(); }
  if (m && e.key === ",") { e.preventDefault(); return go("settings", null, { tab: 1 }); }
  if (S.palette) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); S.palette.idx = (S.palette.idx + (e.key === "ArrowDown" ? 1 : -1) + S.palette.list.length) % Math.max(1, S.palette.list.length); return render(); }
    if (e.key === "Enter" && S.palette.list[S.palette.idx]) { e.preventDefault(); return ACT.palPick({ i: S.palette.idx }); }
  }
  if (e.key === "Escape") { e.preventDefault(); return back(); }
  if (e.altKey && e.key === "ArrowLeft") { e.preventDefault(); return back(); }
  if (e.altKey && /^[1-5]$/.test(e.key)) { e.preventDefault(); return go(TABS[+e.key - 1][0], null, { tab: 1 }); }
  if (e.key === "Enter" && e.target.id === "scan-target") { e.preventDefault(); return ACT.startScan(); }
  if (e.key === "Enter" && e.target.id === "tool-in") { e.preventDefault(); return ACT.runTool({}); }
  if (e.key === "Enter" && e.target.id === "prompt-in") { e.preventDefault(); return ACT.projCreate(); }
}
// Swipe from the left edge of the phone screen to go back.
let swipe = null;
function onDown(e) {
  const scr = e.target.closest(".screen");
  if (!scr || layout() !== "phone") return;
  const x = e.clientX - scr.getBoundingClientRect().left;
  if (x < 24) swipe = { x: e.clientX, y: e.clientY };
}
function onUp(e) {
  if (swipe && e.clientX - swipe.x > 70 && Math.abs(e.clientY - swipe.y) < 60) back();
  swipe = null;
}

function init() {
  root = document.getElementById("mockup");
  const [v, ...rest] = location.hash.replace(/^#s-/, "").split("-");
  const a = rest.join("-");
  if (VIEWS[v]) S.route = { v, a: a || null };
  if (wide() && window.innerWidth > 1500 && !location.hash) S.frame = "phone";
  document.addEventListener("click", onClick);
  document.addEventListener("input", onInput);
  document.addEventListener("change", (e) => { if (e.target.type === "checkbox" || e.target.tagName === "SELECT") onInput(e); });
  document.addEventListener("submit", onSubmit);
  document.addEventListener("keydown", onKey);
  document.addEventListener("pointerdown", onDown);
  document.addEventListener("pointerup", onUp);
  let w = wide();
  window.addEventListener("hashchange", () => { const [hv, ...hr] = location.hash.replace(/^#s-/, "").split("-"); if (VIEWS[hv] && (hv !== S.route.v || (hr.join("-") || null) !== S.route.a)) { S.route = { v: hv, a: hr.join("-") || null }; render(); } });
  window.addEventListener("resize", () => { if (wide() !== w) { w = wide(); render(); } });
  render();
}
init();
