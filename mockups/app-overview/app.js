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
  pin: "M9 4h6l-1 5 3 3v1.5H7V12l3-3zM12 13.5V20",
  edit: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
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

const ALERTS = [
  { id: "down", icon: "warning", sev: "bad", title: "vps-web isn't answering on port 2222", sub: "Since 05:52 · uptime check · down 4 h 12 min", open: ["device", "198.51.100.20"], acts: [["Check now", "recheck"], ["Open terminal", "term"]] },
  { id: "new", icon: "network", sev: "info", title: "New device joined: cam-porch", sub: "Yesterday 21:10 · Owlwatch camera · Telnet open", open: ["device", "192.168.50.52"], acts: [["Name it", "name"], ["It's mine", "known"], ["Scan it", "scan"]] },
  { id: "cert", icon: "lock", sev: "warn", title: "nas.home.arpa certificate expires in 23 days", sub: "Daily check · expires 29 Dec 2026", open: ["finding", "3"], acts: [["How to renew", "finding"], ["Check TLS", "tls"]] },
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

// Every run of every tool, newest first. `s` is ok, fail (it ended with an error) or stop (the app closed first).
const HISTORY = [
  { d: "Today", at: "21:14", v: "scan", name: "Port scan", target: "192.168.50.0/24", sub: "Quick · 21 open ports, 3 risky", s: "ok" },
  { d: "Today", at: "21:02", v: "tls", name: "TLS and certificate", target: "nas.home.arpa:443", sub: "TLS 1.3 · expires in 23 days", s: "ok" },
  { d: "Today", at: "20:47", v: "dns", name: "DNS lookup", target: "maplehouse.example", sub: "7 records", s: "ok" },
  { d: "Today", at: "20:40", v: "scan", name: "Port scan", target: "vps.example.net", sub: "Full · stopped when the app closed", s: "stop" },
  { d: "Today", at: "20:31", v: "overview", name: "Find devices", target: "192.168.50.0/24", sub: "9 devices", s: "ok" },
  { d: "Yesterday", at: "22:05", v: "trace", name: "Traceroute / MTR", target: "vps.example.net", sub: "5 hops · 12% loss at hop 4", s: "ok" },
  { d: "Yesterday", at: "21:58", v: "ping", name: "Ping", target: "192.168.50.52", sub: "No answer within 5 seconds", s: "fail" },
  { d: "Yesterday", at: "19:20", v: "web", name: "Website security", target: "https://maplehouse.example", sub: "Grade B · 2 issues", s: "ok" },
  { d: "Sat 26 Dec", at: "16:12", v: "scan", name: "Port scan", target: "192.168.50.10", sub: "Web · 3 open ports", s: "ok" },
  { d: "Sat 26 Dec", at: "15:48", v: "domain", name: "Domain and email", target: "maplehouse.example", sub: "2 issues", s: "ok" },
  { d: "Sat 26 Dec", at: "15:30", v: "tls", name: "TLS and certificate", target: "nas.home.arpa:443", sub: "TLS 1.3 · expires in 26 days", s: "ok" },
];
HISTORY.forEach((h, i) => (h.id = i + 1));

/* ------------------------------------------------------------------ Navigation */
// Projects first. Inside a project, five tabs; every other screen is one step from a tab.

[0, 1, 2, 4, 5, 7].forEach((i) => (DEVICES[i].known = true));
Object.assign(DEVICES[7], { links: [{ t: "IP", v: "192.168.50.57", note: "Its old IP, until 2 Dec (the router gave it a new one)" }, { t: "MAC", v: "18:C0:4D:7A:3B:61", note: "Its Ethernet adapter" }] });
Object.assign(DEVICES[1], { label: "Basement NAS", note: "Plex and nightly backups. Don't reboot on Sunday nights, the backup runs then." });
DEVICES.push({ ip: "198.51.100.20", name: "vps-web", kind: "Server (internet)", vendor: "Example Hosting", mac: "", ports: [80, 443, 2222], svc: ["SSH", "HTTPS"], remote: true });
// A second network nobody has looked at yet, so a scan finds hosts that aren't in the project.
const LAB_NET = "192.168.60.0/24";
[
  ["192.168.60.1", "lab-switch", "Switch", "Northwind Networks", [22, 80, 443]],
  ["192.168.60.5", "build-runner", "Computer", "Ferro Systems", [22, 8080]],
  ["192.168.60.12", "pi-sensors", "Smart home hub", "Pinecone Boards", [22, 1883]],
  ["192.168.60.20", "bench-printer", "Printer", "Quillmark", [80, 631, 9100]],
  ["192.168.60.31", "old-camera", "Camera", "Owlwatch", [23, 80, 554]],
  ["192.168.60.44", "", "", "", [443, 8080]],
].forEach(([ip, name, kind, vendor, ports]) => DEVICES.push({ ip, name, kind, vendor, mac: "", ports, svc: [], lab: true }));
HOSTS.push({ id: "build", name: "build-runner", address: "192.168.60.5", user: "ci", port: 22, auth: "key", tags: ["lab"], fp: "SHA256:Lw2k…8Qz" });
SERVICES[2222] = "SSH (alt port)";
BANNERS[2222] = "SSH-2.0-OpenSSH_9.2p1";
HOSTS.forEach((h) => (h.ip = h.address === "vps.example.net" ? "198.51.100.20" : h.address));
const loginOf = (d) => HOSTS.find((h) => h.ip === d.ip);
Object.assign(PROJECTS[0], { kind: "Home network", devices: 10, updated: "4 min ago", net: true });
Object.assign(PROJECTS[1], { kind: "Client engagement", devices: 23, updated: "Yesterday", findings: { high: 1, medium: 3 } });
Object.assign(PROJECTS[2], { kind: "Office network", devices: 41, updated: "3 Dec", findings: { medium: 2, low: 4 } });

const VIEWS = {
  projects: { title: "Projects" },
  overview: { title: "Overview", section: "overview", icon: "layers" },
  scan: { title: "Scan", section: "scan", icon: "radar" },
  wifi: { title: "Wi‑Fi survey", section: "tools", parent: "tools", icon: "wifi" },
  capture: { title: "Packet capture", section: "tools", parent: "tools", icon: "packet" },
  tools: { title: "Tools", section: "tools", icon: "grid" },
  history: { title: "History", section: "overview", parent: "overview" },
  intel: { title: "Intel", section: "intel", icon: "network" },
  findings: { title: "Findings", section: "findings", icon: "warning" },
  tool: { title: "Tool", section: "tools", parent: "tools" },
  finding: { title: "Finding", section: "findings", parent: "findings" },
  device: { title: "Device", section: "overview", parent: "overview" },
  monitor: { title: "Monitor", section: "overview", parent: "device" },
  settings: { title: "Settings" },
};
// Five tabs (Apple's limit for a tab bar): the home, the one tool used every time (Scan), everything
// else in Tools by category, and the two places work ends up (Intel, Findings). Wi‑Fi and Capture are
// big workspaces, but occasional ones, so they open from Tools like any other tool.
const TABS = [["overview", "layers", "Overview"], ["scan", "radar", "Scan"], ["tools", "grid", "Tools"], ["intel", "network", "Intel"], ["findings", "warning", "Findings"]];
const inProject = () => !!VIEWS[S.route.v].section;

// Settings are grouped: a short list of categories, each its own page, plus search across all of them.
const SETTINGS_SECTIONS = [
  ["project", "This project", "layers", "Name, scope, client, archive"],
  ["general", "General", "gear", "Appearance, app icon, public IP"],
  ["alerts", "Notifications and background", "pulse", "Alerts, quiet hours, battery and data"],
  ["agent", "Agent and sync", "cloud", "Your Agent, linked devices, sync"],
  ["backups", "Backups", "save", "Where and when, restore"],
  ["security", "Security and privacy", "lock", "App lock, passphrase, crash reports"],
  ["integrations", "Integrations", "plug", "Cloudflare, Tailscale, Proxmox, UniFi…"],
  ["about", "About and updates", "info", "Version, updates, licenses"],
];
const SETTINGS_INDEX = [
  ["project", "Project name"], ["project", "Scope"], ["project", "Client or site"], ["project", "Archive project"], ["project", "Export project"],
  ["general", "Appearance"], ["general", "Dark mode"], ["general", "Theme"], ["general", "Show my public IP address"],
  ["alerts", "Notifications"], ["alerts", "Quiet hours"], ["alerts", "Background work only on Wi‑Fi"], ["alerts", "Background work only while charging"], ["alerts", "UnifiedPush"],
  ["agent", "Connect an Agent"], ["agent", "Linked devices"], ["agent", "Sync now"], ["agent", "Sign out"],
  ["backups", "Back up now"], ["backups", "Restore"], ["backups", "Backup schedule"], ["backups", "Backup destination"],
  ["security", "Lock FluidNettest"], ["security", "Fingerprint or face unlock"], ["security", "App passphrase"], ["security", "Crash reports"], ["security", "Copy diagnostics"], ["security", "Encryption"],
  ["integrations", "Cloudflare"], ["integrations", "Tailscale"], ["integrations", "WireGuard"], ["integrations", "Proxmox VE"], ["integrations", "TrueNAS"], ["integrations", "Unraid"], ["integrations", "Pi‑hole"], ["integrations", "UniFi"], ["integrations", "Router"],
  ["about", "Version"], ["about", "Check for updates"], ["about", "Licenses"], ["about", "Source code"],
];

/* ------------------------------------------------------------------ Tools */

const PLAT = { android: "Android", ios: "iPhone / iPad", desktop: "Desktop", browser: "Browser (PWA)" };
const ALL = ["android", "ios", "desktop", "browser"];
const NOT_WEB = ["android", "ios", "desktop"];

// `android` says how it works on Android, so nothing is left to guess.
const TOOLS = [
  { id: "wifi", title: "Wi‑Fi survey and planning", text: "Heatmaps, nearby networks, planning, reports", group: "Wireless", icon: "wifi", open: "wifi", runs: ALL },
  { id: "capture", title: "Packet capture", text: "See and decode traffic, follow streams", group: "Traffic", icon: "packet", open: "capture", runs: ALL },
  { id: "chan", title: "Channel advisor", text: "Crowded Wi‑Fi channels and what to change", group: "Wireless", icon: "chart", w: "chanTool", runs: NOT_WEB },
  { id: "ruler", title: "AR ruler", text: "Distances, heights and rooms with the camera", group: "Measure and calculate", icon: "ruler", w: "openAr", runs: ["android", "ios"] },
  { id: "ping", title: "Ping", text: "Is a host up, and how fast", group: "Reachability", icon: "bolt", ph: "Host or IP", def: "192.168.50.1", runs: ["android", "desktop", "ios"], android: "Uses the system's unprivileged ICMP sockets. No root." },
  { id: "trace", title: "Traceroute / MTR", text: "Every hop to a host, with loss", group: "Reachability", icon: "route", ph: "Host or IP", def: "vps.example.net", planned: "v0.1.x", runs: NOT_WEB, android: "UDP probes with rising TTL, read back through unprivileged ICMP. No root." },
  { id: "wol", title: "Wake-on-LAN", text: "Turn on a sleeping device", group: "Reachability", icon: "power", ph: "MAC address", def: "18:C0:4D:7A:3B:60", runs: NOT_WEB, android: "A UDP broadcast on the Wi‑Fi network. Works on any Android phone." },
  { id: "speed", title: "Speed test", text: "Against your own Agent, not a third party", group: "Traffic", icon: "speed", ph: "", w: "speedTool", runs: ALL, android: "Plain HTTPS to your Agent. Works on mobile data too, with a data warning." },
  { id: "tls", title: "TLS and certificate", text: "Expiry, protocols, chain", group: "Web and TLS", icon: "lock", ph: "host:port", def: "nas.home.arpa:443", runs: ALL },
  { id: "web", title: "Website security", text: "Headers, cookies, redirects", group: "Web and TLS", icon: "globe", ph: "https://…", def: "https://maplehouse.example", runs: ALL },
  { id: "http", title: "HTTP request", text: "Send a custom request", group: "Web and TLS", icon: "upload", ph: "https://…", def: "https://api.maplehouse.example/health", runs: ALL },
  { id: "dns", title: "DNS lookup", text: "A, AAAA, MX, TXT and more", group: "DNS and domains", icon: "search", ph: "Domain", def: "maplehouse.example", runs: ALL },
  { id: "domain", title: "Domain and email", text: "SPF, DKIM, DMARC, DNSSEC", group: "DNS and domains", icon: "envelope", ph: "Domain", def: "maplehouse.example", runs: ALL },
  { id: "rdap", title: "Whois / RDAP", text: "Owner, registrar, network", group: "DNS and domains", icon: "info", ph: "Domain or IP", def: "maplehouse.example", runs: ALL },
  { id: "recon", title: "Passive recon", text: "Subdomains from certificate logs, ASN ranges", group: "DNS and domains", icon: "eye", ph: "Domain", def: "maplehouse.example", planned: "v0.2", runs: ALL },
  { id: "subnet", title: "Subnet calculator", text: "Ranges, masks, host counts", group: "Measure and calculate", icon: "list", ph: "CIDR", def: "192.168.50.0/24", runs: ALL },
  { id: "bt", title: "Bluetooth scanner", text: "Nearby devices and unknown trackers", group: "Wireless", icon: "bluetooth", ph: "", planned: "v0.2", runs: NOT_WEB, android: "Needs the Nearby devices permission. Tracker alerts keep running in the background." },
  { id: "cell", title: "Cellular", text: "Cell, band and signal", group: "Wireless", icon: "antenna", ph: "", planned: "v0.2", runs: ["android"], android: "Android only: reads the phone's cell info. Needs the Phone permission." },
  { id: "nfc", title: "NFC tag reader", text: "Read what a tag holds", group: "Wireless", icon: "nfc", ph: "", planned: "v0.2", runs: ["android"], android: "Android only. Hold a tag to the back of the phone." },
  { id: "leak", title: "VPN and DNS leak test", text: "Does traffic escape your VPN?", group: "Traffic", icon: "shield", ph: "", planned: "v0.2", runs: ALL },
  { id: "breach", title: "Password breach check", text: "Have I Been Pwned, k‑anonymity", group: "Passwords and vulnerabilities", icon: "key", ph: "Password", def: "", planned: "v0.2", runs: ALL },
  { id: "defcreds", title: "Default credentials", text: "Devices still on factory passwords", group: "Passwords and vulnerabilities", icon: "user", ph: "", planned: "v0.2", runs: NOT_WEB, android: "Tries a short list over HTTP, SSH and Telnet, only on in-scope devices." },
  { id: "cve", title: "Vulnerability feed", text: "Match service versions to CVEs, offline", group: "Passwords and vulnerabilities", icon: "bug", ph: "", planned: "v0.2", runs: ALL, android: "The feed is a one-time download (about 190 MB), only on Wi‑Fi by default." },
];
const toolById = (id) => TOOLS.find((t) => t.id === id);
const TOOL_GROUPS = ["Wireless", "Traffic", "Reachability", "Web and TLS", "DNS and domains", "Passwords and vulnerabilities", "Measure and calculate"];

/* ------------------------------------------------------------------ Packets (made up) */

const PACKETS = [
  [1, "0.000", "192.168.50.23", "192.168.50.1", "DNS", "Standard query A maplehouse.example", "WeatherNow"],
  [2, "0.011", "192.168.50.1", "192.168.50.23", "DNS", "Standard query response A 203.0.113.80", "WeatherNow"],
  [3, "0.013", "192.168.50.23", "203.0.113.80", "TCP", "51544 → 443 [SYN] Seq=0 Win=65535", "WeatherNow"],
  [4, "0.031", "203.0.113.80", "192.168.50.23", "TCP", "443 → 51544 [SYN, ACK] Seq=0 Ack=1", "WeatherNow"],
  [5, "0.032", "192.168.50.23", "203.0.113.80", "TLS", "Client Hello (SNI=maplehouse.example) · TLS 1.3", "WeatherNow"],
  [6, "0.054", "203.0.113.80", "192.168.50.23", "TLS", "Server Hello, Change Cipher Spec, Application Data", "WeatherNow"],
  [7, "0.210", "192.168.50.23", "198.51.100.66", "TLS", "Client Hello (SNI=ads.tracker.example)", "WeatherNow"],
  [8, "0.402", "192.168.50.23", "192.168.50.52", "Telnet", "Data: admin", "FluidNettest"],
  [9, "0.403", "192.168.50.23", "192.168.50.52", "Telnet", "Data: admin123 (password, clear text)", "FluidNettest"],
  [10, "0.611", "192.168.50.23", "9.9.9.9", "DNS", "Standard query AAAA chat.chatterme.example", "ChatterMe"],
  [11, "0.640", "9.9.9.9", "192.168.50.23", "DNS", "Standard query response AAAA 2001:db8::77", "ChatterMe"],
  [12, "0.702", "192.168.50.23", "192.168.50.10", "HTTP", "GET /api/status HTTP/1.1", "PhotoBox"],
  [13, "0.709", "192.168.50.10", "192.168.50.23", "HTTP", "HTTP/1.1 200 OK (application/json)", "PhotoBox"],
  [14, "0.900", "192.168.50.23", "192.168.50.14", "MQTT", "Connect Command (no username)", "FluidNettest"],
  [15, "1.120", "192.168.50.23", "203.0.113.80", "QUIC", "Initial, DCID=4f1a…, PKN: 0", "PhotoBox"],
  [16, "1.302", "192.168.50.23", "192.168.50.255", "UDP", "Wake-on-LAN magic packet 18:C0:4D:7A:3B:60", "FluidNettest"],
];
const PROTO_COLOR = { DNS: "#5ac8fa", TCP: "#8e8e93", TLS: "#34c759", HTTP: "#ff9500", Telnet: "#ff3b30", MQTT: "#af52de", QUIC: "#30b0c7", UDP: "#8e8e93" };
const FILTERS = [["", "All"], ["dns", "DNS"], ["tls || quic", "Encrypted"], ["telnet || http || mqtt", "Clear text"], ["http", "HTTP"], ["ip.addr == 192.168.50.52", "cam-porch"]];
function matchFilter(p, f) {
  f = (f || "").trim().toLowerCase();
  if (!f) return true;
  if (f.startsWith("ip.addr")) { const ip = f.split("==")[1]?.trim(); return p[2] === ip || p[3] === ip; }
  if (f.startsWith("app")) { const a = f.split("==")[1]?.trim().replace(/"/g, ""); return p[6].toLowerCase() === a; }
  return f.split("||").some((x) => p[4].toLowerCase() === x.trim());
}
function packetTree(p) {
  const [n, t, src, dst, proto, info] = p;
  const tcp = ["TLS", "HTTP", "Telnet", "MQTT", "TCP"].includes(proto);
  const port = { TLS: 443, HTTP: 80, Telnet: 23, MQTT: 1883, TCP: 443, DNS: 53, QUIC: 443, UDP: 9 }[proto];
  const layers = [
    [`Frame ${n}: 74 bytes captured, at ${t} s`, ["Arrival: 6 Dec 2026 09:41:0" + t, "Captured on: " + (S.platform === "android" ? "VPN slot (tun0), app " + p[6] : "wlan0")]],
    [`Internet Protocol Version 4, Src: ${src}, Dst: ${dst}`, ["Version: 4 · Header length: 20 bytes", "Time to live: 64", `Protocol: ${tcp ? "TCP (6)" : "UDP (17)"}`, "Header checksum: 0x3a1f [correct]"]],
    tcp ? [`Transmission Control Protocol, Src Port: 51544, Dst Port: ${port}`, ["Sequence number: 1 (relative)", "Flags: 0x018 (PSH, ACK)", "Window: 2048", "[Stream index: 3]"]] : [`User Datagram Protocol, Src Port: 51544, Dst Port: ${port}`, ["Length: 40", "Checksum: 0x9d2e [unverified]"]],
    [`${proto}: ${info}`, proto === "Telnet" ? ["Data: " + info.split(":")[1].trim(), "⚠ Clear text: anyone on this network can read it"] : proto === "TLS" ? ["Content type: Handshake (22)", "Version: TLS 1.3", "Cipher suites: 3 offered", "Server name: " + (info.match(/SNI=([^)]+)/)?.[1] || "—")] : ["Info: " + info]],
  ];
  return layers;
}
function hexDump(p) {
  const bytes = [];
  const seed = p[0] * 7;
  for (let i = 0; i < 64; i++) bytes.push(((seed + i * 31) % 256).toString(16).padStart(2, "0"));
  const ascii = p[5].replace(/[^ -~]/g, ".").padEnd(64, ".").slice(0, 64);
  let out = "";
  for (let r = 0; r < 4; r++) out += (r * 16).toString(16).padStart(4, "0") + "  " + bytes.slice(r * 16, r * 16 + 16).join(" ") + "  " + ascii.slice(r * 16, r * 16 + 16) + "\n";
  return out;
}

/* ------------------------------------------------------------------ State */

const S = {
  route: { v: "projects", a: null },
  stack: [],
  size: "narrow-tall",
  fw: 390,
  fh: 844,
  platform: "android",
  theme: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
  appearance: "system",
  force: "live",
  palette: null,
  sheet: null,
  toasts: [],
  showNet: false,
  wifiName: false,
  discovering: false,
  devicesFound: true,
  devFilter: "",
  devView: "list",
  scan: { target: "192.168.50.1", preset: "quick", custom: "22,80,443", banners: true, status: "idle", pct: 0, t0: 0, run: null },
  cap: { status: "idle", n: 0, filter: "", sel: null, view: "packets", source: "phone", saved: false },
  tool: {},
  toolQ: "",
  hist: null, // runs per project; filled on first use
  histQ: "",
  histKind: "all",
  past: null, // the saved run open on a screen
  toolCat: "all",
  findQ: "",
  findSev: "all",
  project: "homelab",
  audit: {},
  term: { host: null, lines: [], trusted: {}, open: false },
  agent: { connected: false, step: "server", url: "", pass: "" },
  update: { status: "idle", pct: 0, auto: true, every: "daily", when: "notify", channel: "stable" },
  prefs: { publicIp: true, wifiOnly: true, charging: false, fontSize: 14, appLock: false, crash: false, lockAfter: "5" },
  backups: [
    { id: 1, name: "Downloads folder", kind: "Local folder", where: "~/Backups/FluidNettest", sched: "Every day at 02:00", last: "Today 02:00", ok: true, on: true },
    { id: 2, name: "Nextcloud", kind: "WebDAV", where: "cloud.maplehouse.example", sched: "Every 6 hours", last: "Failed 2 times: 401 Unauthorized", ok: false, on: true },
  ],
  bdraft: null,
  projQ: "",
  setQ: "",
  projFilter: "all",
  projSort: "recent",
  projMore: false,
  scratchFindings: [],
  scratchFound: false,
  scopeAsked: false,
  labScope: false,
  // Hosts saved from scan results, per project. One lab host was saved earlier.
  saved: { homelab: ["192.168.60.5"], scratch: [] },
  lastSaved: null,
  watch: { "192.168.50.10": true },
  mon: {},
  wifiFindings: [],
};

const proj = () => PROJECTS.find((p) => p.id === S.project);
const projFindings = () => (S.project === "homelab" ? FINDINGS : S.project === "scratch" ? S.scratchFindings : S.project === "birchwood" ? S.wifiFindings : []);
const openFindings = () => projFindings().filter((f) => f.status === "open");
const savedHere = () => (S.saved[S.project] = S.saved[S.project] || []);
const projDevices = () => DEVICES.filter((d) => savedHere().includes(d.ip) || (!d.lab && (S.project === "homelab" || (S.project === "scratch" && S.scratchFound))));
const wide = () => window.innerWidth >= 760;

/* Adaptive layout. A copy of src/ui/breakpoints.json and classify() in src/ui/layout.svelte.ts
   (tests/layout.test.ts checks they match): the layout follows the window's width and height,
   never the device type. */
const BP = { width: { medium: 600, expanded: 840, large: 1600 }, height: { short: 560, veryShort: 380 }, phoneAspect: 0.6, sidebar: 1000, sidebarWhenShort: 1200, paneMin: 680, threePaneMin: 1360, railWidth: 76, sidebarWidth: 236 };
function classify(w, h) {
  const tall = h > 0 && w / h <= BP.phoneAspect;
  const width = w < BP.width.medium || (tall && w < BP.width.expanded) ? "compact" : w < BP.width.expanded ? "medium" : w < BP.width.large ? "expanded" : "large";
  const height = h < BP.height.veryShort ? "very-short" : h < BP.height.short ? "short" : "regular";
  const nav = width === "compact" ? "bottom" : w < BP.sidebar || (height !== "regular" && w < BP.sidebarWhenShort) ? "rail" : "sidebar";
  const content = w - (nav === "bottom" ? 0 : nav === "rail" ? BP.railWidth : BP.sidebarWidth);
  const panes = content >= BP.threePaneMin ? 3 : content >= BP.paneMin ? 2 : 1;
  return { width, height, nav, panes };
}
// The screen-size switch: the shapes in Dan's spec. Drag the frame's corner for any size between.
const SIZES = [
  ["narrow-tall", "Narrow and tall", 390, 844, "Phone in portrait, a desktop window dragged narrow"],
  ["medium", "Medium", 768, 1024, "Small tablet, unfolded foldable, half-screen window"],
  ["wide", "Wide", 1280, 800, "Tablet in landscape, laptop, desktop"],
  ["very-wide", "Very wide", 2560, 1080, "Ultrawide monitor, TV"],
  ["short-wide", "Short and wide", 844, 390, "Phone in landscape, docked window"],
  ["very-short", "Very short", 1280, 340, "Split screen top and bottom"],
];
const frameSize = () => (wide() ? [S.fw, S.fh] : [window.innerWidth, window.innerHeight]);
const cls = () => classify(...frameSize());
// "phone" is the bottom-navigation layout; "desktop" is everything with navigation on the side.
const layout = () => (cls().nav === "bottom" ? "phone" : "desktop");
const panes = () => (wide() ? cls().panes : 1);
// A browser can't open network connections of its own; iPhone can scan (Local Network permission) but can't capture.
const usesAgent = () => S.platform === "browser";
const capViaAgent = () => S.platform === "ios" || S.platform === "browser";

/* ------------------------------------------------------------------ Helpers */

function go(v, a = null, opts = {}) {
  if (S.route.v === v && S.route.a === a) return;
  if (opts.tab) S.stack = S.stack.filter((r) => r.v === "projects").slice(-1);
  else S.stack.push({ ...S.route });
  S.route = { v, a };
  syncHash();
  render();
}
function back() {
  if (WIFI.closeSheet()) return render();
  if (S.palette) { S.palette = null; return render(); }
  if (S.sheet) { S.sheet = null; return render(); }
  if (S.term.open) { S.term.open = false; return render(); }
  if (S.stack.length) { if (S.project === "scratch" && S.stack.at(-1).v === "projects") return ACT.allProjects(); S.route = S.stack.pop(); }
  else if (VIEWS[S.route.v].parent) S.route = { v: VIEWS[S.route.v].parent, a: null };
  else if (S.route.v !== "projects") { if (S.project === "scratch") return ACT.allProjects(); S.route = { v: "projects", a: null }; }
  else { toast("Back on the Projects screen closes the app"); return; }
  syncHash();
  render();
}
function syncHash() {
  // Plain #names only (the artifact viewer passes no #/paths): #s-scan, #s-tool-dns, #s-device-192.168.50.10.
  const h = `#s-${S.route.v}${S.route.a ? "-" + S.route.a : ""}`;
  if (location.hash !== h) history.replaceState(null, "", h);
}
/** A run that ended while you were on another screen: tap to see it. */
function doneToast(text, id) {
  const t = { id: Math.random(), text, kind: "", open: id };
  S.toasts = [...S.toasts.slice(-1), t];
  render();
  setTimeout(() => { S.toasts = S.toasts.filter((x) => x !== t); render(); }, 6000);
}
function toast(text, kind = "") {
  const t = { id: Math.random(), text, kind };
  S.toasts = [...S.toasts.slice(-1), t];
  render();
  setTimeout(() => { S.toasts = S.toasts.filter((x) => x !== t); render(); }, 2600);
}
function titleOf(r = S.route) {
  if (r.v === "tool") return toolById(r.a)?.title || "Tool";
  if (r.v === "settings" && r.a) { const c = SETTINGS_SECTIONS.find(([id]) => id === r.a); return c ? (c[0] === "project" ? proj().name : c[1]) : "Settings"; }
  if (r.v === "device") { const d = DEVICES.find((x) => x.ip === r.a); return d ? dn(d) : "Device"; }
  if (r.v === "monitor") { const d = DEVICES.find((x) => x.ip === r.a); return d ? `Monitor: ${dn(d)}` : "Monitor"; }
  return VIEWS[r.v].title;
}
// Tab screens show a large title on every layout. Detail screens put the title in the top bar on phones.
// Your own name for a device wins over its hostname; the hostname stays visible underneath.
function dn(d) { return d.label || d.name || d.kind || "Unknown device"; }
function head(title, sub = "", actions = "") {
  const big = !VIEWS[S.route.v].parent || layout() === "desktop";
  return `<div class="head"><div class="titles">${big ? `<h1>${title}</h1>` : ""}${sub ? `<span class="muted">${sub}</span>` : ""}</div>${actions}</div>`;
}
function where(t) {
  const pn = t[S.platform] || (S.platform === "android" ? t.android : "");
  const note = pn ? ` · ${pn}` : "";
  if (t.runs.includes(S.platform)) return `<span class="muted small">${ic("check")} Runs on this device${note}</span>`;
  if (S.agent.connected) return `<span class="muted small">${ic("cloud")} Runs on your Agent (lab.home.arpa)</span>`;
  return `<span class="small" style="color:var(--orange-text)">${ic("info")} ${PLAT[S.platform]} can't run this. <button class="link" data-act="settingsAt" data-t="agent">Connect an Agent</button></span>`;
}
const PRESET_TIME = { quick: "~5 s", full: "1 to 4 min" };

/* ------------------------------------------------------------------ Projects */

// 40 made-up projects, so search, filters and sorting can be tried at a realistic size.
(() => {
  const clients = ["Alder & Finch Law", "Brightwater Clinic", "Cobalt Bakery", "Dunmore Logistics", "Elmstead School", "Fernhill Vets", "Granite Peak Hotel", "Harbor Lane Dental", "Ironwood Gym", "Juniper Accounting", "Kestrel Architects", "Lumen Print Shop", "Marigold Florist", "Northgate Library", "Oakridge Pharmacy", "Pebble Creek Farm", "Quarry Street Cafe", "Redwood Realty", "Saltmarsh Brewery", "Tidewater Marina", "Upland Insurance", "Vantage Car Repair", "Willow Spa"];
  const servers = ["Web servers (prod)", "Staging VMs", "Proxmox cluster", "Backup NAS", "Mail relay", "Game servers"];
  const homes = ["Parents' house", "Cabin network", "Guest Wi‑Fi", "IoT VLAN", "Lab VLAN 30", "Garage cameras", "Old router teardown", "CTF practice"];
  let i = 0;
  const add = (name, kind, extra) => { i++; PROJECTS.push({ id: "g" + i, name, kind, client: kind === "Client engagement" ? name : "", scope: [`10.${20 + i}.0.0/24`], exclude: [], devices: 3 + ((i * 7) % 60), age: 1 + ((i * 5) % 120), findings: i % 3 ? { [["high", "medium", "low"][i % 3]]: 1 + (i % 4) } : {}, ...extra }); };
  clients.forEach((c, n) => add(c, "Client engagement", { archived: n % 6 === 5 }));
  servers.forEach((s) => add(s, "Servers"));
  homes.forEach((h, n) => add(h, "Home network", { archived: n === 6 }));
  Object.assign(PROJECTS[0], { age: 0, pinned: true });
  Object.assign(PROJECTS[1], { age: 1, pinned: true });
  Object.assign(PROJECTS[2], { age: 3, kind: "Servers" });
})();
const ago = (d) => (d === 0 ? "4 min ago" : d === 1 ? "yesterday" : d < 7 ? `${d} days ago` : d < 60 ? `${Math.round(d / 7)} weeks ago` : `${Math.round(d / 30)} months ago`);
const projScope = (p) => (p.id === "homelab" && S.scopeAsked ? [NET.cidr] : p.scope);
const findCount = (p) => (p.id === "homelab" ? openFindings().length : Object.values(p.findings || {}).reduce((a, b) => a + b, 0));
function worstSev(p) {
  const f = p.id === "homelab" ? openFindings().map((x) => x.sev) : Object.keys(p.findings || {});
  return ["critical", "high", "medium", "low"].find((k) => f.includes(k)) || "info";
}
function projSev(p) {
  return p.id === "homelab" ? countSev(openFindings()) : Object.entries(p.findings || {}).map(([k, n]) => `<span class="badge sev-${k}">${n} ${k}</span>`).join("");
}
function projRow(p) {
  return `<div class="list-row" role="button" tabindex="0" data-act="openProject" data-id="${p.id}"><span class="ticon c-${p.kind === "Client engagement" ? "orange" : p.kind === "Servers" || p.kind === "Office network" ? "indigo" : "blue"}">${ic(p.kind === "Client engagement" ? "doc" : p.kind === "Servers" || p.kind === "Office network" ? "server" : "wifi")}</span><span class="txt"><strong>${esc(p.name)}${p.archived ? ' <span class="muted" style="font-weight:500">· archived</span>' : ""}</strong><span class="sub">${esc(p.kind || "Project")} · ${ago(p.age)} · <span class="mono">${esc(projScope(p)[0] || "no scope")}${projScope(p).length > 1 ? " +" + (projScope(p).length - 1) : ""}</span></span></span>${findCount(p) ? `<span class="badge sev-${worstSev(p)}" title="Open findings">${findCount(p)}</span>` : ""}<button class="icon-btn pin ${p.pinned ? "on" : ""}" data-act="pin" data-id="${p.id}" aria-label="${p.pinned ? "Unpin" : "Pin"} ${esc(p.name)}" title="${p.pinned ? "Unpin" : "Pin"}">${ic("pin")}</button></div>`;
}
function scrProjects() {
  let out = `<div class="head"><div class="titles"><h1>Projects</h1><span class="muted">${PROJECTS.filter((p) => !p.archived).length} projects · each keeps its own scope, devices, captures and findings</span></div></div>`;
  out += `<div class="inline"><div class="searchbox grow">${ic("search")}<input id="proj-q" data-bind="projQ" data-live="1" value="${esc(S.projQ)}" placeholder="Search name, client, IP or range" autocomplete="off"></div><button class="btn primary quick-btn" data-act="quickTest" title="An empty project that isn't saved">${ic("bolt")} Quick test</button></div>`;
  if (S.force === "loading") return out + skeleton(4);
  if (S.force === "error") return out + errorCard("Couldn't open your projects: the vault is locked. Unlock FluidNettest and try again.", "retry");
  if (S.force === "empty") return out + `<div class="card"><div class="empty"><span class="big">${ic("layers")}</span><strong>No projects yet</strong><span>Start a quick test, or make a project for something you'll come back to.</span></div>${templates()}</div>`;
  const here = PROJECTS.find((p) => p.net);
  const sortSel = `<select class="sort" aria-label="Sort projects" data-bind="projSort" data-live="1">${[["recent", "Recent"], ["name", "A–Z"], ["findings", "Most findings"]].map(([v, l]) => `<option value="${v}" ${S.projSort === v ? "selected" : ""}>${l}</option>`).join("")}</select>`;
  if (here && !S.projQ) out += `<div class="card note info here">${ic("wifi")}<span class="grow">You're on <strong>${NET.ssid}</strong>, which belongs to <strong>${esc(here.name)}</strong>.</span><button class="btn sm primary" data-act="openProject" data-id="${here.id}">Open</button></div>`;
  const q = S.projQ.trim().toLowerCase();
  const F = S.projFilter;
  let list = PROJECTS.filter((p) => (F === "archived" ? p.archived : !p.archived) && (F === "all" || F === "archived" || (F === "pinned" ? p.pinned : p.kind === F || (F === "Home network" && p.kind === "Office network"))));
  if (q) list = PROJECTS.filter((p) => !p.temp && [p.name, p.kind, p.client, ...projScope(p), ...p.exclude].join(" ").toLowerCase().includes(q) || projScope(p).some((s) => s.endsWith("/24") && q.startsWith(s.split(".").slice(0, 3).join(".") + ".")));
  const sorters = { recent: (a, b) => a.age - b.age, name: (a, b) => a.name.localeCompare(b.name), findings: (a, b) => findCount(b) - findCount(a) };
  list.sort(sorters[S.projSort]);
  out += `<div class="chips scroll-x">${[["all", "All"], ["pinned", "Pinned"], ["Client engagement", "Clients"], ["Home network", "Home"], ["Servers", "Servers"], ["archived", "Archived"]].map(([k, l]) => `<button class="chip ${F === k && !q ? "on" : ""}" data-act="projFilter" data-t="${k}">${l}</button>`).join("")}</div>`;
  if (!list.length) return out + emptyState("search", "No projects match", q ? `Nothing matches “${esc(S.projQ)}”. Search also finds the project whose scope holds an IP, like 10.25.0.14.` : "Nothing here yet.");
  const pinned = !q && F === "all" ? list.filter((p) => p.pinned) : [];
  const rest = list.filter((p) => !pinned.includes(p));
  if (pinned.length) out += `<h2>Pinned</h2><div class="card flush">${pinned.map(projRow).join("")}</div>`;
  out += `<div class="sec-head"><h2>${q ? `${list.length} result${list.length === 1 ? "" : "s"}` : pinned.length ? "Everything else" : `${list.length} projects`}</h2><span class="inline">${sortSel}${q ? "" : `<button class="btn sm plain" data-act="newProject">${ic("plus")} New</button>`}</span></div>`;
  const shown = S.projMore || q ? rest : rest.slice(0, 12);
  out += `<div class="card flush">${shown.map(projRow).join("")}${rest.length > shown.length ? `<button class="more" data-act="projMore">Show all ${rest.length}</button>` : ""}</div>`;
  out += `<p class="muted small" style="margin:0">Ctrl+K also finds projects from anywhere. Swipe a project left (or right-click) to rename, duplicate, archive, export or delete it.</p>`;
  return out;
}
function templates() {
  return `<div class="presets" style="margin-top:6px">${[["wifi", "My home network", "Adds the network you're on to the scope"], ["doc", "Client engagement", "Scope, authorization and a report"], ["server", "Servers", "Saved logins, audits and uptime"], ["layers", "Blank", "Set it up yourself"]].map(([i, t, s]) => `<button class="preset" data-act="createProject" data-t="${t}">${ic(i)}<strong>${t}</strong><span>${s}</span></button>`).join("")}</div>`;
}

/* ------------------------------------------------------------------ Overview */

function scrOverview() {
  const p = proj();
  const scope = S.project === "homelab" && S.scopeAsked ? [NET.cidr] : p.scope;
  let out = head("Overview", `${esc(p.kind || "Project")}${p.client ? " · " + esc(p.client) : ""}`);
  if (S.force === "loading") return out + skeleton(5);
  if (S.force === "error") return out + errorCard("Couldn't read this project. Another device may be syncing it right now.");
  out += `<button class="card list-row" style="border:0" data-act="scopeSheet"><span class="ticon c-blue">${ic("shield")}</span><span class="txt"><strong>Scope</strong><span class="sub mono">${esc(scope.join(", ") || "Nothing yet")}${scope.length && p.exclude.length ? ` · except ${esc(p.exclude.join(", "))}` : ""}</span><span class="sub">${scope.length ? "Authorized · active tools stay inside it" : "Add what you're allowed to test"}</span></span>${ic("chevronRight")}</button>`;
  out += netCard() + WIFI.overviewCard();
  out += `<div class="actions3"><button class="btn primary lg" data-act="findDevices" ${S.discovering ? "disabled" : ""}>${S.discovering ? '<span class="spinner"></span> Finding…' : ic("network") + " Find devices"}</button><button class="btn lg" data-act="go" data-v="scan" data-tab="1">${ic("radar")} Scan ports</button><button class="btn lg" data-act="go" data-v="capture" data-tab="1">${ic("packet")} Capture</button></div>`;
  out += devicesSection();
  const of = openFindings();
  if (of.length) out += `<button class="card list-row" style="border:0" data-act="go" data-v="findings" data-tab="1">${ic("warning")}<span class="txt"><strong>${of.length} open findings</strong><span class="sub">Tap to review and report</span></span><span class="sev-row">${countSev(of)}</span>${ic("chevronRight")}</button>`;
  out += alertsSection() + `
  <p class="muted small" style="margin:0">${S.agent.connected ? "Checks run around the clock on your Agent." : S.platform === "android" ? "Without an Agent, Android runs these checks every 15 minutes in the background (WorkManager). An Agent checks every minute." : "Checks run on your Agent once it's connected."} Turn on watching per device.</p>`;
  const recent = histHere();
  if (recent.length) out += `<div class="sec-head"><h2>Recent activity</h2><button class="btn sm plain" data-act="go" data-v="history">See all</button></div><section class="card flush">${recent.slice(0, 4).map((h) => histRow(h)).join("")}</section>`;
  return out;
}
function netCard() {
  if (usesAgent() && !S.agent.connected) return `<div class="card note info">${ic("info")}<div><strong>A browser can't read your network or scan it</strong><div class="muted">Connect your own FluidNettest Agent (the Docker image), and its network shows up here. Everything else in the project works now.</div><div style="margin-top:10px"><button class="btn primary sm" data-act="settingsAt" data-t="agent">${ic("cloud")} Connect an Agent</button></div></div></div>`;
  if (S.force === "empty") return emptyState("wifi", "Not connected", "This device isn't on a network. Turn on Wi‑Fi or plug in a cable.");
  const ssid = S.platform === "android" && !S.wifiName ? "Wi‑Fi network" : NET.ssid;
  return `<section class="card flush" aria-label="Your network">
    <button class="conn" style="width:100%;border:0;background:none;text-align:left;cursor:pointer" data-act="toggleNet" aria-expanded="${S.showNet}"><span class="ticon">${ic("wifi")}</span><span class="grow" style="display:flex;flex-direction:column;gap:2px"><strong style="font-size:16px">${ssid}</strong><span class="ok">Connected</span><span class="small muted mono">${NET.local} · gateway ${NET.gateway}</span></span>${ic(S.showNet ? "chevronDown" : "chevronRight")}</button>
    ${S.platform === "android" && !S.wifiName ? `<div class="kv"><span class="muted small grow">Android shows the Wi‑Fi name only with location permission.</span><button class="btn sm" data-act="askWifi">Show name</button></div>` : ""}
    ${S.showNet ? `<div class="kv"><span class="k">Local IP</span><span class="v mono"><span class="nw">${NET.local}<span class="muted">/${NET.prefix}</span></span></span><button class="btn sm" aria-label="Copy local IP" data-act="copy" data-t="local IP">${ic("copy")}</button></div>
    <div class="kv"><span class="k">Public IP</span><span class="v">${S.prefs.publicIp ? `<span class="mono nw">${NET.public}</span><span class="sub">${NET.owner}</span>` : `<span class="muted">Off · <button class="link" data-act="publicOn">Look it up</button></span>`}</span>${S.prefs.publicIp ? `<button class="btn sm" aria-label="Copy public IP" data-act="copy" data-t="public IP">${ic("copy")}</button>` : ""}</div>
    <div class="kv"><span class="k">Gateway</span><span class="v mono"><span class="nw">${NET.gateway}</span></span><button class="btn sm" data-act="scanTarget" data-t="${NET.gateway}">${ic("radar")} Scan</button></div>
    <div class="kv"><span class="k">DNS</span><span class="v mono">${NET.dns.join(", ")}<span class="sub">Private DNS: ${NET.privateDns}</span></span></div>
    <div class="kv"><span class="k">Network</span><span class="v mono"><span class="nw">${NET.cidr}</span><span class="sub">254 addresses · ${NET.band}</span></span></div>
    ${NET.ifaces.map((i) => `<div class="kv"><span class="k">${i[0]}</span><span class="v mono small" style="white-space:pre-line">${i[1]}<span class="sub">${i[2]}</span></span></div>`).join("")}` : ""}
  </section>`;
}
// Every alert opens the page it's about, and offers the one action that fixes or answers it.
function alertsSection() {
  const list = ALERTS.filter((a) => !a.done);
  let out = `<div class="sec-head"><h2>Alerts ${soon("v0.3")} ${list.length ? `<span class="muted">${list.length}</span>` : ""}</h2></div>`;
  if (!list.length) return out + `<div class="card note">${ic("check")}<span>No alerts. Everything you watch is answering.</span></div>`;
  return out + `<div class="card flush">${list.map((a) => `<div class="alert-row"><button class="list-row" data-act="alertOpen" data-id="${a.id}"><span class="ticon ${a.sev}">${ic(a.icon)}</span><span class="txt"><strong>${a.title}</strong><span class="sub">${a.sub}</span></span>${ic("chevronRight")}</button><div class="alert-acts">${a.acts.map(([label, act], i) => `<button class="btn sm ${i === 0 ? "primary" : ""}" data-act="alertDo" data-id="${a.id}" data-t="${act}">${label}</button>`).join("")}<button class="btn sm plain" data-act="alertDo" data-id="${a.id}" data-t="snooze">Snooze 1 day</button></div></div>`).join("")}</div>`;
}
function devicesSection() {
  const all = projDevices();
  let out = `<div class="sec-head"><h2>Devices ${all.length ? `<span class="muted">${all.length}</span>` : ""}</h2><button class="btn sm plain" data-act="addHost">${ic("plus")} Add</button></div>`;
  if (S.discovering) return out + `<div class="card note"><span class="spinner"></span><span>Looking for devices on ${NET.cidr}… ${Math.min(9, Math.floor((Date.now() - S.discT0) / 300))} found. About 10 to 30 seconds.</span></div>`;
  if (!all.length || S.force === "empty" || (!S.devicesFound && !savedHere().length)) return out + emptyState("network", "No devices yet", `Find devices lists everything on ${NET.cidr}. Or add a server by its address.`);
  const q = S.devFilter.toLowerCase();
  const shown = all.filter((d) => !q || [d.ip, d.name, d.label, d.note, d.vendor, d.kind, ...d.ports].join(" ").toLowerCase().includes(q));
  out += `<div class="inline"><div class="searchbox grow">${ic("search")}<input id="dev-filter" data-bind="devFilter" data-live="1" placeholder="Filter by name, IP, vendor or port" value="${esc(S.devFilter)}"></div><div class="seg" role="group" aria-label="View"><button class="${S.devView === "list" ? "on" : ""}" data-act="devView" data-t="list">List</button><button class="${S.devView === "map" ? "on" : ""}" data-act="devView" data-t="map">Map</button></div></div>`;
  if (S.devView === "map") return out + netMap();
  out += `<section class="card flush">${shown.length ? shown.map(devRow).join("") : `<div class="empty">No devices match “${esc(S.devFilter)}”.</div>`}</section>`;
  return out;
}
function devRow(d) {
  const r = riskyPorts(d);
  const login = loginOf(d);
  return `<button class="list-row" data-act="go" data-v="device" data-a="${d.ip}">
    <span class="ticon round c-${d.kind === "Router" ? "orange" : d.kind === "Phone" ? "purple" : d.kind === "Printer" ? "teal" : "blue"}">${ic(login ? "terminal" : d.kind === "Router" ? "network" : d.kind === "Phone" ? "phone" : d.remote ? "cloud" : "server")}</span>
    <span class="txt"><strong>${esc(dn(d))}${d.self ? ' <span class="muted" style="font-weight:500">(this device)</span>' : ""}${d.isNew ? ' <span class="soon" style="color:var(--accent);background:var(--accent-soft)">New</span>' : ""}</strong>
    <span class="sub"><span class="mono">${d.ip}</span>${d.label && d.name ? ` · <span class="mono">${d.name}</span>` : d.vendor ? " · " + d.vendor : ""}${d.ports.length ? ` · ${d.ports.length} open` : ""}${login ? " · saved login" : ""}${S.watch[d.ip] ? " · watched" : ""}</span>${d.note ? `<span class="sub dnote">${ic("note")}${esc(d.note)}</span>` : ""}</span>
    ${r.length ? `<span class="badge sev-${worst(r)}">${r.length} risk${r.length > 1 ? "s" : ""}</span>` : ""}${ic("chevronRight")}</button>`;
}

/* ------------------------------------------------------------------ Device (also where hosts, audits and monitoring live) */

function scrDevice(ip) {
  const d = DEVICES.find((x) => x.ip === ip);
  if (!d) return emptyState("network", "Device not found", "It may have been removed from this project.");
  const login = loginOf(d);
  const a = (S.audit[ip] = S.audit[ip] || { tab: "server", status: "idle" });
  const fs = FINDINGS.filter((f) => f.target.startsWith(d.ip) || (d.name && f.target.startsWith(d.name)));
  let out = head(esc(dn(d)), `${d.kind || "Unknown device"}${d.vendor ? " · " + d.vendor : ""}${d.label && d.name ? ` · hostname <span class="mono">${d.name}</span>` : ""}`, d.label || d.name ? `<button class="btn sm" data-act="labelSheet" data-ip="${d.ip}">${ic("edit")} Rename</button>` : "");
  if (!d.label && !d.name && !d.self) out += `<div class="card note info">${ic("info")}<span class="grow"><strong>What is this?</strong> It has no hostname and an unknown vendor. Give it a name once you know, so you'll recognize it next time.</span><button class="btn sm primary" data-act="labelSheet" data-ip="${d.ip}">Name it</button></div>`;
  out += d.note ? `<button class="card note-card" data-act="labelSheet" data-ip="${d.ip}" data-focus="note">${ic("note")}<span class="grow"><span class="lbl" style="margin:0">Your notes</span><span class="note-text">${esc(d.note)}</span></span>${ic("edit")}</button>` : (d.self ? "" : `<button class="btn plain sm add-note" data-act="labelSheet" data-ip="${d.ip}" data-focus="note">${ic("plus")} Add a note</button>`);
  out += `<div class="actions3">
    <button class="btn primary" data-act="scanTarget" data-t="${d.ip}">${ic("radar")} Scan</button>
    <button class="btn" data-act="${login ? "openTerm" : "addHost"}" data-id="${login?.id || ""}" data-ip="${d.ip}">${ic("terminal")} ${login ? "Terminal" : "Add login"}</button>
    <button class="btn" data-act="capDevice" data-t="${d.ip}">${ic("packet")} Capture</button>
  </div>`;
  out += identitySection(d, login);
  if (d.isNew) out += `<div class="card note info">${ic("info")}<div class="grow"><strong>New on this network.</strong> First seen yesterday at 21:10.<div class="row-btns" style="margin-top:8px"><button class="btn sm primary" data-act="labelSheet" data-ip="${d.ip}" data-known="1">Name it and mark as known</button><button class="btn sm" data-act="markKnown" data-ip="${d.ip}">It's mine</button></div></div></div>`;
  else if (!d.self && !d.remote) out += d.known ? `<div class="inline small muted known-row">${ic("check")}<span class="grow">Known device. You marked it as yours.</span><button class="btn sm plain" data-act="markUnknown" data-ip="${d.ip}">Mark as unknown</button></div>` : `<div class="inline small muted known-row">${ic("info")}<span class="grow">Not marked as yours yet.</span><button class="btn sm plain" data-act="markKnown" data-ip="${d.ip}">Mark as known</button></div>`;
  if (fs.length) out += `<h2>Findings</h2><div class="card flush">${fs.map((f) => `<button class="list-row" data-act="go" data-v="finding" data-a="${f.id}"><span class="badge sev-${f.sev}">${f.sev}</span><span class="txt"><strong>${esc(f.title)}</strong></span>${ic("chevronRight")}</button>`).join("")}</div>`;
  out += `<h2>More actions</h2><div class="chips">${d.mac ? `<button class="chip" data-act="toast" data-t="Magic packet sent to ${d.mac}">${ic("power")} Wake</button>` : ""}<button class="chip" data-act="goTool" data-t="ping" data-x="${d.ip}">${ic("bolt")} Ping</button>${d.ports.includes(443) ? `<button class="chip" data-act="goTool" data-t="tls" data-x="${d.ip}:443">${ic("lock")} Check TLS</button>` : ""}${login ? `<button class="chip" data-act="runCmd" data-id="${login.id}">Run a command</button><button class="chip" data-act="toast" data-t="SFTP file browser is planned for v0.2">${ic("folder")} Files ${soon("v0.2")}</button>` : ""}${d.ports.includes(3389) ? `<button class="chip" data-act="toast" data-t="Opens your RDP app (planned v0.2)">Remote desktop ${soon("v0.2")}</button>` : ""}<button class="chip" data-act="addHost" data-id="${login?.id || "new"}">Edit</button></div>`;
  out += monitorCard(d);
  if (login) out += auditSection(d, login, a);
  else if (!d.self) out += `<div class="card note">${ic("server")}<span class="grow">Add a login to open a terminal and audit this device's settings.</span><button class="btn sm" data-act="addHost" data-ip="${d.ip}">Add login</button></div>`;
  if (!d.self) out += `<div class="forget"><button class="btn danger" data-act="forgetSheet" data-ip="${d.ip}">${ic("trash")} Forget this device</button><span class="muted small">Clears your name, notes, linked addresses, login and monitoring history. Findings stay.</span></div>`;
  return out;
}
// Who a device is: its IP now, its MAC(s), hostname, and any address you've linked to it.
function identitySection(d, login) {
  const macNote = d.remote ? "Not on this network" : S.platform === "android" ? "Hidden by Android" : S.platform === "ios" ? "Hidden by iOS" : "Not seen yet";
  const macSub = !d.mac && !d.remote && (S.platform === "android" || S.platform === "ios") ? `${PLAT[S.platform]} hides other devices' MACs. Your Agent or the desktop app shows them.` : "";
  const follow = d.follow !== false;
  const links = d.links || [];
  let out = `<div class="sec-head"><h2>Identity</h2><button class="btn sm plain" data-act="linkSheet" data-ip="${d.ip}">${ic("plus")} Link an address</button></div><div class="card flush">`;
  out += `<div class="kv"><span class="k">IP now</span><span class="v"><span class="mono">${d.ip}</span></span></div>`;
  out += `<div class="kv"><span class="k">MAC</span><span class="v">${d.mac ? `<span class="mono">${d.mac}</span>` : `<span class="muted">${macNote}</span>`}${macSub ? `<span class="sub">${macSub}</span>` : ""}</span></div>`;
  if (d.name) out += `<div class="kv"><span class="k">Hostname</span><span class="v"><span class="mono">${d.name}</span></span></div>`;
  links.forEach((l, n) => { out += `<div class="kv"><span class="k">${l.t}</span><span class="v"><span class="mono">${esc(l.v)}</span>${l.note ? `<span class="sub">${esc(l.note)}</span>` : ""}</span><button class="icon-btn" aria-label="Unlink ${esc(l.v)}" data-act="unlink" data-ip="${d.ip}" data-t="${n}">${ic("close")}</button></div>`; });
  out += `<div class="kv"><span class="k">Open ports</span><span class="v">${d.ports.length ? `<span class="chips" style="gap:4px">${d.ports.map((p) => `<span class="mini ${RISKY[p] ? "risk" : ""}">${p} ${SERVICES[p] || ""}</span>`).join("")}</span>` : "None found yet"}</span></div>`;
  out += `<div class="kv"><span class="k">Login</span><span class="v">${login ? `<span class="mono">${login.user}@${login.address}${login.port !== 22 ? ":" + login.port : ""}</span><span class="sub">${login.auth === "key" ? "SSH key" : "Password"} · encrypted on this device, never synced</span>` : `<span class="muted">None saved</span>`}</span>${login ? `<button class="btn sm plain" data-act="addHost" data-id="${login.id}" data-ip="${d.ip}">Edit</button>` : `<button class="btn sm plain" data-act="addHost" data-ip="${d.ip}">Add</button>`}</div>`;
  out += `</div>`;
  if (!d.self && !d.remote) out += `<div class="card flush">${optRow("Follow it when its address changes", follow ? `Matched by ${d.mac || links.some((l) => l.t === "MAC") ? "MAC" : "hostname"}${links.length ? " and " + links.length + " linked address" + (links.length > 1 ? "es" : "") : ""}. If it gets a new IP, your name, notes and history move with it.` : "Off: a new IP shows up as a new device.", sw(`follow.${d.ip}`, follow), true)}</div>`;
  return out;
}
// Short summary on the device page; the full view is one tap away.
function monitorCard(d) {
  const on = !!S.watch[d.ip];
  const how = S.agent.connected ? "Your Agent checks it every minute" : S.platform === "android" ? "Checked every 15 minutes in the background, or every minute by an Agent" : S.platform === "browser" ? "Runs on your Agent once it's connected" : "Checked while the app is open, or every minute by an Agent";
  return `<div class="card flush">${optRow(`Monitor this device ${soon("v0.3")}`, how, sw(`watch.${d.ip}`, on), true)}
  ${on ? `<button class="list-row" data-act="go" data-v="monitor" data-a="${d.ip}"><span class="txt"><span class="bars" style="height:24px">${uptimeBars(d.ip, 24)}</span><span class="sub">99.3% up · 1 outage at 17:00 · 1.2 ms · 23 connections today</span></span><span class="small" style="color:var(--accent);white-space:nowrap">In depth</span>${ic("chevronRight")}</button>` : `<button class="list-row" data-act="monitorOn" data-ip="${d.ip}"><span class="txt"><strong style="font-weight:500">Monitor in depth</strong><span class="sub">Uptime, latency, open ports, who it talks to and DNS, with alerts</span></span>${ic("chevronRight")}</button>`}</div>`;
}
function uptimeBars(ip, n) {
  return Array.from({ length: n }, (_, i) => `<span style="height:${i === 17 ? 24 : 8 + ((i + ip.length) % 3) * 3}px" class="${i === 17 ? "bad" : ""}"></span>`).join("");
}
function scrMonitor(ip) {
  const d = DEVICES.find((x) => x.ip === ip);
  if (!d) return emptyState("network", "Device not found", "It may have been forgotten.");
  const m = (S.mon[ip] = S.mon[ip] || { tab: "activity" });
  const on = !!S.watch[ip];
  let out = head(`Monitoring ${esc(dn(d))}`, `${S.agent.connected ? "Your Agent checks it every minute" : S.platform === "android" ? "Every 15 minutes in the background on this phone" : "While the app is open"}${S.agent.connected ? "" : ` · <button class="link" data-act="settingsAt" data-t="agent">every minute with an Agent</button>`}`, `<label class="inline small">${on ? "On" : "Off"} ${sw(`watch.${ip}`, on)}</label>`);
  if (!on) return out + emptyState("pulse", "Monitoring is off", "Turn it on to start collecting uptime, latency, ports and traffic for this device.");
  if (S.force === "loading") return out + skeleton(4);
  if (S.force === "error") return out + errorCard(`Couldn't reach ${d.ip} for the last 3 checks. It may be off, or on another network.`, "monCheck");
  out += `<div class="stat-grid">${[["99.3%", "up, last 24 h"], ["1.2 ms", "latency, avg"], [S.agent.connected ? "1.4 GB" : "—", "data today"], [S.agent.connected ? "23" : "—", "connections"]].map(([v, l]) => `<div class="card stat"><strong>${v}</strong><span>${l}</span></div>`).join("")}</div>`;
  const pts = Array.from({ length: 48 }, (_, i) => 30 - (i === 34 ? 26 : (Math.sin(i / 3) + 1) * 4 + (i % 5)));
  out += `<div class="card"><div class="inline small"><strong class="grow">Uptime and latency, 24 h</strong><button class="btn sm" data-act="monCheck">Check now</button></div><div class="bars" style="height:28px;margin:10px 0 6px">${uptimeBars(ip, 48)}</div><svg class="spark" viewBox="0 0 470 34" preserveAspectRatio="none"><polyline points="${pts.map((y, i) => `${i * 10},${y}`).join(" ")}"/></svg><div class="inline small muted"><span class="grow">00:00</span><span>Down 17:00–17:04 · peak 14 ms at 17:05</span></div></div>`;
  out += `<div class="seg-tabs">${[["activity", "Activity"], ["talks", "Who it talks to"], ["ports", "Ports"], ["dns", "DNS"]].map(([k, l]) => `<button class="${m.tab === k ? "on" : ""}" data-act="monTab" data-ip="${ip}" data-t="${k}">${l}</button>`).join("")}</div>`;
  const needsPath = !S.agent.connected && (m.tab === "talks" || m.tab === "dns") && !d.self;
  if (needsPath) out += `<div class="card note info">${ic("cloud")}<div class="grow"><strong>Its traffic doesn't pass through this ${S.platform === "desktop" ? "computer" : "phone"}</strong><div class="muted small">To see who another device talks to, FluidNettest needs to sit on its path: your Agent as the network's DNS or gateway, a router integration (UniFi, OpenWrt), or a mirrored switch port. Uptime, latency and ports work without it.</div><div class="row-btns" style="margin-top:8px"><button class="btn sm primary" data-act="settingsAt" data-t="agent">Connect an Agent</button><button class="btn sm" data-act="settingsAt" data-t="integrations">Router integrations</button></div></div></div>`;
  else if (m.tab === "activity") out += `<div class="card flush">${[["warning", "Went offline for 4 minutes", "Today 17:00 · back at 17:04"], ["radar", "New open port: 8080 (HTTP)", "Today 09:12 · daily port check", "Scan it"], ["network", "Got a new IP: 192.168.50.10 (was .57)", "2 Dec · followed by its MAC, nothing lost"], ["globe", "First connection to a new country (NL)", "1 Dec · 185.199.110.4:443", "Show"], ["check", "Monitoring started", "28 Nov"]].map(([i, t, sub, a]) => `<div class="list-row" style="cursor:default"><span class="ticon">${ic(i)}</span><span class="txt"><strong>${t}</strong><span class="sub">${sub}</span></span>${a ? `<button class="btn sm" data-act="${a === "Scan it" ? "scanTarget" : "monTab"}" data-t="${a === "Scan it" ? d.ip : "talks"}" data-ip="${ip}">${a}</button>` : ""}</div>`).join("")}</div>`;
  else if (m.tab === "talks") out += `<div class="card flush">${[["backup.example.net", "203.0.113.200 · HTTPS · 1.1 GB out", ""], ["plex.example", "Media · 240 MB in", ""], ["185.199.110.4", "HTTPS · NL · 3 MB · first seen 1 Dec", "New"], ["ads.tracker.example", "198.51.100.66 · 40 KB", "Tracker"], ["192.168.50.60", "SMB · Guest laptop · 12 MB", ""]].map(([h, sub, b]) => `<div class="list-row" style="cursor:default"><span class="txt"><strong class="mono" style="font-size:14px">${h}</strong><span class="sub">${sub}</span></span>${b ? `<span class="badge ${b === "Tracker" ? "sev-high" : "sev-info"}">${b}</span>` : ""}<button class="btn sm" data-act="capDevice" data-t="${d.ip}">Capture</button></div>`).join("")}</div>`;
  else if (m.tab === "ports") out += `<div class="card flush">${[...d.ports, 8080].map((p) => `<div class="port"><span class="num">${p}</span><span class="svc"><strong>${SERVICES[p] || "HTTP (alt)"}</strong><span class="banner">${p === 8080 ? "New today at 09:12" : "Open since monitoring started"}</span></span>${p === 8080 ? `<span class="badge sev-medium">new</span>` : ""}</div>`).join("")}</div><p class="muted small" style="margin:0">Checked once a day with the Quick preset. You'll get an alert when a port opens or closes.</p>`;
  else if (m.tab === "dns") out += `<div class="card flush">${[["backup.example.net", 412], ["plex.example", 260], ["time.example.org", 96], ["ads.tracker.example", 31], ["updates.larkspur.example", 4]].map(([h, n]) => `<div class="list-row" style="cursor:default;min-height:44px"><span class="txt"><strong class="mono" style="font-size:14px">${h}</strong></span><span class="muted small">${n} lookups</span></div>`).join("")}</div>`;
  out += `<h2>Alert me when</h2><div class="card flush">${[["mon.down", "It goes offline for more than 2 minutes", true], ["mon.lat", "Latency stays above 50 ms", false], ["mon.ports", "A port opens or closes", true], ["mon.addr", "Its IP or MAC changes", true], ["mon.new", "It talks to a new country or a tracker", !!S.agent.connected], ["mon.data", "Data use is 3× its usual", false]].map(([b, t, v], n) => optRow(t, "", sw(b, v), n === 0)).join("")}</div>`;
  return out;
}
function auditSection(d, login, a) {
  let out = `<div class="sec-head"><h2>Audit</h2><span class="muted small">Read-only over SSH. Nothing is changed.</span></div>
  <div class="seg-tabs"><button class="${a.tab === "server" ? "on" : ""}" data-act="auditTab" data-t="server" data-id="${d.ip}">Server</button><button class="${a.tab === "docker" ? "on" : ""}" data-act="auditTab" data-t="docker" data-id="${d.ip}">Docker</button><button class="${a.tab === "patch" ? "on" : ""}" data-act="auditTab" data-t="patch" data-id="${d.ip}">Updates ${soon("v0.2")}</button></div>`;
  if (a.status === "running") return out + `<div class="card note"><span class="spinner"></span><span>Reading settings from ${login.user}@${d.name}… about 20 seconds.</span></div>` + skeleton(3);
  if (S.force === "error" || a.status === "error") return out + errorCard(`SSH login to ${d.name} failed: permission denied (publickey). Check the saved key.`, "runAudit");
  if (a.status !== "done") return out + `<button class="btn primary" style="align-self:flex-start" data-act="runAudit" data-id="${d.ip}">Run audit</button>`;
  if (a.tab === "docker") return out + `<div class="card"><strong>Docker 27.3</strong><div class="muted small">6 containers · 14 images · 2 compose projects</div></div>` + checksCard([["fail", "Docker API on tcp://0.0.0.0:2375 without TLS", "Anyone on the network controls this host"], ["warn", "2 containers run as root", "media-server, backup-agent"], ["warn", "Docker socket mounted into 'portal'", "The container can control Docker"], ["pass", "No privileged containers"], ["warn", "Secret in environment of 'db'", "POSTGRES_PASSWORD is set in plain text"]]) + `<div class="card flush">${[["media-server", "mediasrv:1.40", "running", "32400→32400"], ["portal", "portal:2.1", "running", "8080→80"], ["db", "postgres:16", "running", "—"], ["backup-agent", "restic:0.17", "exited", "—"]].map((c) => `<div class="list-row" style="cursor:default"><span class="txt"><strong>${c[0]}</strong><span class="sub mono">${c[1]} · ports ${c[3]}</span></span><span class="badge ${c[2] === "running" ? "sev-pass" : "sev-info"}">${c[2]}</span></div>`).join("")}</div>`;
  if (a.tab === "patch") return out + `<div class="planned-banner">${ic("sparkle")}<span><strong>Planned for v0.2.</strong> Pending updates, security ones first. One-tap patching comes in v0.4.</span></div>` + rowsCard([["Packages", "23 updates", "4 security · openssh-server, libssl3, sudo, curl"], ["Reboot", "Not needed"]]);
  return out + `<div class="tiles"><div class="tile"><strong>72</strong><span>hardening score</span></div><div class="tile bad"><strong>4</strong><span>security updates</span></div><div class="tile"><strong>41</strong><span>days up</span></div></div>` + checksCard([["fail", "SSH allows root login with a password", "PermitRootLogin yes"], ["warn", "No firewall rules", "nftables is installed but empty"], ["pass", "Automatic security updates are on"], ["warn", "Disk /srv is 91% full"], ["pass", "No users with empty passwords"]]) + `<div class="card flush">${[["22", "sshd", "0.0.0.0"], ["80", "nginx", "0.0.0.0"], ["445", "smbd", "0.0.0.0"], ["2375", "dockerd", "0.0.0.0"], ["5432", "postgres", "127.0.0.1"]].map((s) => `<div class="port"><span class="num">${s[0]}</span><span class="svc"><strong>${s[1]}</strong><span class="banner">listening on ${s[2]}</span></span>${s[2] === "0.0.0.0" && RISKY[+s[0]] ? `<span class="badge sev-${RISKY[+s[0]][1]}">${RISKY[+s[0]][1]}</span>` : ""}</div>`).join("")}</div>`;
}

/* ------------------------------------------------------------------ Scan */

function scrScan() {
  const sc = S.scan;
  const chips = [["Router", NET.gateway], ["This device", NET.local], ["Whole network", NET.cidr], ["Lab network", LAB_NET], ["nas", "192.168.50.10"], ["vps-web", "vps.example.net"]];
  let out = head("Scan", `Ports and services on devices in ${esc(proj().name)}`, histBtn("scan"));
  if (usesAgent() && !S.agent.connected) out += `<div class="card note warn">${ic("info")}<span>${PLAT[S.platform]} can't open raw connections. Scans run on your Agent once it's connected. <button class="link" data-act="settingsAt" data-t="agent">Connect an Agent</button></span></div>`;
  out += `<div class="form">
    <label class="lbl" for="scan-target">Target</label>
    <input id="scan-target" class="field mono" data-bind="scan.target" data-live="1" value="${esc(sc.target)}" placeholder="IP, name or range" autocapitalize="off" spellcheck="false">
    <div class="chips" role="group" aria-label="Suggested targets">${chips.map(([l, v]) => `<button class="chip ${sc.target === v ? "on" : ""}" data-act="scanChip" data-t="${v}">${l}</button>`).join("")}</div>
    <span class="lbl">What to scan</span>
    <div class="presets" role="radiogroup" aria-label="Ports to scan">${PRESETS.map((p) => `<button role="radio" aria-checked="${sc.preset === p.id}" class="preset ${sc.preset === p.id ? "on" : ""}" data-act="preset" data-t="${p.id}"><strong>${p.title}</strong><span>${p.text}</span></button>`).join("")}</div>
    ${sc.preset === "custom" ? `<input class="field mono" data-bind="scan.custom" value="${esc(sc.custom)}" placeholder="22,80,443 or 1-1024" aria-label="Ports">` : ""}
    <details class="card flush adv"><summary class="opt"><span class="txt"><span>Options</span><span class="sub">Service names ${sc.banners ? "on" : "off"} · CVE check · schedule</span></span>${ic("chevronDown")}</summary>
      ${optRow("Identify services", "Read what each port says", sw("scan.banners", sc.banners))}
      ${optRow(`Check versions against known CVEs ${soon("v0.2")}`, "Uses the offline vulnerability feed", sw("x", false, true))}
      ${optRow(`Repeat on a schedule ${soon("v0.3")}`, S.platform === "android" ? "On your Agent, or every 15 min+ on the phone" : "Runs on your Agent and alerts on changes", sw("x", false, true))}
    </details>
    ${sc.status === "running"
      ? `<div class="card" style="display:flex;flex-direction:column;gap:8px"><div class="inline"><span class="spinner"></span><strong class="grow">Scanning ${esc(sc.target)}… ${Math.floor((Date.now() - sc.t0) / 1000)} s</strong><button class="btn sm danger" data-act="stopScan">Stop</button></div><div class="progress"><span style="width:${sc.pct}%"></span></div><span class="muted small">${sc.live.length} open so far${sc.live.length ? ": " + sc.live.slice(-4).map((r) => `<span class="mono">${r.host}:${r.port}</span>`).join(", ") : ""}</span>${S.platform === "android" ? `<span class="muted small">Keeps going if you leave the app (a notification shows progress).</span>` : ""}</div>`
      : `<button class="btn primary lg" data-act="startScan">${ic("radar")} Start scan</button>`}
    <div class="inline small" style="flex-wrap:wrap">${usesAgent() ? `<span class="muted">${ic("cloud")} Runs on your Agent</span>` : `<span class="muted">${ic("check")} Runs on this device${S.platform === "android" ? " · plain TCP connects, no root" : S.platform === "ios" ? " · asks once for Local Network access" : ""}</span>`}<span class="muted">· ${PRESETS.find((p) => p.id === sc.preset).time || "depends on the list"} per host</span></div>
  </div>`;
  if (S.force === "error" || sc.status === "error") return out + errorCard(`Couldn't reach ${esc(sc.target)}: no route to host.`, "startScan");
  if (S.force === "loading") return out + skeleton(3);
  out += pastBanner("scan");
  const run = S.force === "empty" ? { ...(sc.run || computeRun()), rows: [], hosts: 0 } : sc.run;
  if (run && sc.status !== "running") out += scanResults(run);
  out += earlier("scan", "Earlier scans");
  return out;
}

/* ------------------------------------------------------------------ Capture (built-in, Wireshark-style) */

function capSourceText() {
  return { android: "This phone's apps, through Android's VPN slot. No root needed.", ios: "iOS doesn't let apps capture packets, so this runs on your Agent's network interface.", desktop: "Your Wi‑Fi or Ethernet adapter, captured by FluidNettest itself. The first time, it asks for permission once. Nothing else to install.", browser: "A browser can't capture packets, so this runs on your Agent's network interface." }[S.platform];
}
function scrCapture() {
  const c = S.cap;
  let out = head("Capture", "See every packet, decoded, without installing anything else.");
  const sources = S.platform === "android" ? [["phone", "All apps"], ["app", "One app…"], ["agent", "Agent: eth0"]] : S.platform === "desktop" ? [["phone", "Wi‑Fi (wlan0)"], ["eth", "Ethernet"], ["agent", "Agent: eth0"]] : [["agent", "Agent: eth0"]];
  out += `<div class="form"><span class="lbl">Capture from</span><div class="chips">${sources.map(([k, l]) => `<button class="chip ${c.source === k || (sources.length === 1) ? "on" : ""}" data-act="capSource" data-t="${k}">${l}</button>`).join("")}</div><span class="muted small">${capSourceText()}</span>`;
  if (capViaAgent() && !S.agent.connected) return out + `</div><div class="card note info">${ic("cloud")}<span>Connect an Agent to capture here. You can still open .pcap and .pcapng files below. <button class="link" data-act="settingsAt" data-t="agent">Connect an Agent</button></span></div><button class="btn" style="align-self:flex-start" data-act="capOpen">${ic("folder")} Open a capture file</button>`;
  out += c.status === "running"
    ? `<div class="card inline"><span class="rec"></span><strong class="grow">Capturing… ${c.n} packets · ${(c.n * 0.31).toFixed(1)} KB</strong><button class="btn sm danger" data-act="capStop">Stop</button></div>`
    : `<div class="row-btns"><button class="btn primary lg grow" data-act="capStart">${ic("play")} ${c.n ? "New capture" : "Start capture"}</button><button class="btn lg" data-act="capOpen">${ic("folder")} Open file</button></div>`;
  out += `</div>`;
  if (S.force === "error") return out + errorCard(S.platform === "android" ? "Another VPN app is on. Android allows one VPN at a time, so turn it off to capture here, or capture on your Agent." : "Capture permission is missing. Run the one-time setup from Settings › Security.", "capStart");
  if (S.force === "loading") return out + skeleton(4);
  if (!c.n || S.force === "empty") return out + emptyState("packet", "No packets yet", "Start a capture, or open a .pcap or .pcapng file. Captures are saved in this project with a hash, so they count as evidence.");
  if (c.view === "apps" && S.platform !== "android") c.view = "packets";
  const shown = PACKETS.slice(0, c.n).filter((p) => matchFilter(p, c.filter));
  out += `<div class="searchbox mono">${ic("filter")}<input id="cap-filter" data-bind="cap.filter" data-live="1" value="${esc(c.filter)}" placeholder="Display filter, like dns or ip.addr == 192.168.50.52" spellcheck="false" autocapitalize="off"></div>
  <div class="chips">${FILTERS.map(([f, l]) => `<button class="chip ${c.filter === f ? "on" : ""}" data-act="capFilter" data-t="${f}">${l}</button>`).join("")}</div>
  <div class="seg-tabs">${[["packets", "Packets"], ...(S.platform === "android" ? [["apps", "Apps"]] : []), ["talks", "Conversations"], ["protos", "Protocols"]].map(([k, l]) => `<button class="${c.view === k ? "on" : ""}" data-act="capView" data-t="${k}">${l}</button>`).join("")}</div>`;
  if (c.status !== "running" && c.n >= 9) out += `<div class="card note warn">${ic("warning")}<div class="grow"><strong>2 things worth a look</strong><div class="muted small">Telnet login to cam-porch sent the password in clear text (packets 8–9). WeatherNow talks to a known tracker (ads.tracker.example).</div><div class="row-btns" style="margin-top:8px"><button class="btn sm" data-act="toast" data-t="Added 2 findings with the packets as evidence">Add to findings</button><button class="btn sm" data-act="capFilter" data-t="telnet || http || mqtt">Show them</button></div></div></div>`;
  if (c.view === "apps") out += `<div class="card flush">${[["WeatherNow", "7 packets · 3 hosts · 1 tracker", 1], ["PhotoBox", "3 packets · 2 hosts", 0], ["ChatterMe", "2 packets · 1 host", 0], ["FluidNettest", "4 packets · 3 hosts", 0]].map((a) => `<button class="list-row" data-act="capFilter" data-t='app == "${a[0].toLowerCase()}"'><span class="ticon">${ic("phone")}</span><span class="txt"><strong>${a[0]}</strong><span class="sub">${a[1]}</span></span>${a[2] ? `<span class="badge sev-medium">tracker</span>` : ""}${ic("chevronRight")}</button>`).join("")}</div><p class="muted small" style="margin:0">Only Android can tell which app sent each packet.</p>`;
  else if (c.view === "talks") out += `<div class="card flush">${[["192.168.50.23 ↔ 203.0.113.80", "TLS, QUIC · 5 packets · 1.9 KB"], ["192.168.50.23 ↔ 192.168.50.52", "Telnet · 2 packets · clear text"], ["192.168.50.23 ↔ 192.168.50.1", "DNS · 2 packets"], ["192.168.50.23 ↔ 198.51.100.66", "TLS · 1 packet · tracker"], ["192.168.50.23 ↔ 192.168.50.10", "HTTP · 2 packets"]].map((t) => `<div class="list-row" style="cursor:default"><span class="txt"><strong class="mono" style="font-size:13px">${t[0]}</strong><span class="sub">${t[1]}</span></span><button class="btn sm" data-act="capFollow">Follow</button></div>`).join("")}</div>`;
  else if (c.view === "protos") out += `<div class="card">${Object.entries(PACKETS.slice(0, c.n).reduce((m, p) => ((m[p[4]] = (m[p[4]] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<div class="inline" style="margin:4px 0"><span class="mono small" style="width:60px">${k}</span><span class="bar grow"><span style="width:${(n / c.n) * 100}%;background:${PROTO_COLOR[k]}"></span></span><span class="small muted" style="width:70px;text-align:right">${n} · ${Math.round((n / c.n) * 100)}%</span></div>`).join("")}</div>`;
  else {
    const list = `<div class="card flush pkts" role="grid" aria-label="Packets">${shown.length ? shown.map((p) => `<button class="pkt ${c.sel === p[0] ? "on" : ""}" data-act="capSel" data-i="${p[0]}"><span class="mono muted">${p[0]}</span><span class="pk-main"><span class="mono small">${p[2]} → ${p[3]}</span><span class="small pk-info">${esc(p[5])}</span></span><span class="proto" style="background:${PROTO_COLOR[p[4]]}">${p[4]}</span></button>`).join("") : `<div class="empty">No packets match this filter.</div>`}</div>`;
    const sel = PACKETS.find((p) => p[0] === c.sel);
    const detail = sel ? `<div class="card form pk-detail"><div class="inline"><strong class="grow">Packet ${sel[0]}</strong><button class="btn sm" data-act="capFollow">Follow stream</button><button class="btn sm plain" aria-label="Close" data-act="capSel" data-i="">${ic("close")}</button></div>${packetTree(sel).map(([t, kids], i) => `<details ${i === 3 ? "open" : ""}><summary>${esc(t)}</summary><ul>${kids.map((k) => `<li class="${k.startsWith("⚠") ? "warnline" : ""}">${esc(k)}</li>`).join("")}</ul></details>`).join("")}<pre class="out" style="max-height:none">${hexDump(sel)}</pre></div>` : `<div class="card muted small pk-detail">Tap a packet to see every layer, decoded, and its bytes.</div>`;
    out += panes() >= 2 ? `<div class="split">${list}${detail}</div>` : list + (sel ? detail : "");
  }
  if (c.status !== "running") out += `<div class="row-btns"><button class="btn" data-act="capSave">${ic("save")} ${c.saved ? "Saved to project" : "Save to project"}</button><button class="btn" data-act="toast" data-t="Saved capture-2026-12-06.pcapng">Export .pcapng</button></div>`;
  return out;
}

/* ------------------------------------------------------------------ Tools */

// One color per section, from design/icons/icons.json (docs/icons.md).
const TOOL_COLOR = { Wireless: "blue", Traffic: "purple", Reachability: "green", "Web and TLS": "teal", "DNS and domains": "indigo", "Passwords and vulnerabilities": "red", "Measure and calculate": "orange" };
const SETTINGS_COLOR = { project: "blue", general: "gray", alerts: "red", agent: "teal", backups: "green", security: "indigo", integrations: "orange", about: "purple" };

function scrTools() {
  const q = S.toolQ.toLowerCase();
  const cat = S.toolCat || "all";
  const list = TOOLS.filter((t) => (cat === "all" || t.group === cat) && (!q || (t.title + " " + t.text + " " + t.group).toLowerCase().includes(q)));
  let out = head("Tools", "By category. Results go into this project.", histBtn("tools"));
  out += `<div class="searchbox">${ic("search")}<input id="tool-q" data-bind="toolQ" data-live="1" placeholder="Search tools" value="${esc(S.toolQ)}"></div>`;
  out += `<div class="chips cat-chips">${["all", ...TOOL_GROUPS].map((g) => `<button class="chip ${cat === g ? "on" : ""}" data-act="toolCat" data-t="${g}">${g === "all" ? "All" : g}</button>`).join("")}</div>`;
  if (!list.length) return out + emptyState("search", "No tools match", `Nothing called “${esc(S.toolQ)}”. Try “dns”, “wifi” or “tls”.`);
  const tile = (t) => `<button class="tool-tile ${t.open ? "big" : ""}" ${t.w ? `data-w="${t.w}"` : `data-act="go" data-v="${t.open || "tool"}" ${t.open ? "" : `data-a="${t.id}"`}`}><span class="ticon ${t.planned ? "planned" : `c-${TOOL_COLOR[t.group]}`}">${ic(t.icon)}</span><strong>${t.title}${S.tool[t.id]?.status === "running" ? ' <span class="spinner sm" aria-label="Running"></span>' : ""}</strong><span class="sub">${t.text}</span>${t.planned ? soon(t.planned) : ""}${!t.runs.includes(S.platform) && !S.agent.connected ? `<span class="sub" style="color:var(--orange-text)">${t.id === "ruler" ? "Needs a phone camera" : "Needs an Agent here"}</span>` : ""}</button>`;
  out += TOOL_GROUPS.filter((g) => list.some((t) => t.group === g)).map((g) => `<h2 class="tool-group">${g}</h2><div class="tool-grid">${list.filter((t) => t.group === g).map(tile).join("")}</div>`).join("");
  if (!q && (cat === "all" || cat === "Measure and calculate")) out += WIFI.toolsCard();
  return out;
}

/* ------------------------------------------------------------------ Findings (and the report) */

function scrFindings() {
  const all = projFindings();
  const q = S.findQ.toLowerCase();
  const list = all.filter((f) => (S.findSev === "all" || f.sev === S.findSev) && (!q || (f.title + f.target).toLowerCase().includes(q)));
  let out = head("Findings", esc(proj().name));
  out += `<div class="actions3"><button class="btn primary" data-act="newFinding">${ic("plus")} New</button><button class="btn" data-act="reportSheet">${ic("doc")} Report</button><button class="btn" data-act="importSheet">${ic("download")} Import</button></div>`;
  if (S.force === "loading") return out + skeleton(4);
  if (S.force === "error") return out + errorCard("Couldn't open this project's findings. The project file may be locked by another device.");
  if (S.force === "empty" || !all.length) return out + emptyState("check", "No findings yet", "Risky ports, failed audit checks, clear-text logins in a capture and TLS problems can be added here with one tap. Or write one yourself.");
  out += `<div class="searchbox">${ic("search")}<input id="find-q" data-bind="findQ" data-live="1" placeholder="Search findings" value="${esc(S.findQ)}"></div>
  <div class="chips">${["all", "critical", "high", "medium", "low"].map((s) => `<button class="chip ${S.findSev === s ? "on" : ""}" data-act="findSev" data-t="${s}">${s === "all" ? `All ${all.length}` : s[0].toUpperCase() + s.slice(1)}</button>`).join("")}</div>`;
  out += `<div class="card flush">${list.length ? list.map((f) => `<button class="list-row" data-act="go" data-v="finding" data-a="${f.id}"><span class="badge sev-${f.sev}" style="min-width:64px">${f.sev}</span><span class="txt"><strong style="${f.status !== "open" ? "text-decoration:line-through;opacity:.6" : ""}">${esc(f.title)}</strong><span class="sub"><span class="mono">${esc(f.target)}</span> · ${f.status === "open" ? "Open" : "Fixed"} · ${f.source}</span></span>${ic("chevronRight")}</button>`).join("") : `<div class="empty">No findings match.</div>`}</div>`;
  out += `<div class="sec-head"><h2>Notes</h2><button class="btn sm plain" data-act="toast" data-t="Note added">${ic("plus")} Add</button></div><div class="card form"><input class="field" value="Router admin page"><textarea class="field">Default admin page is on :80 only. Ask before changing the firmware, the ISP manages it.</textarea></div>`;
  return out;
}

/* ------------------------------------------------------------------ Settings: one page */

function settingsCats() { return SETTINGS_SECTIONS.filter(([id]) => id !== "project" || (S.project && S.project !== "scratch")); }
function settingsSection(id) {
  const P = S.prefs;
  const p = proj();
  switch (id) {
    case "project": return `<div class="card flush">
      <button class="list-row" data-act="scopeSheet"><span class="txt"><strong>Name, scope and client</strong><span class="sub">${esc(p.name)} · ${(p.scope || []).length ? esc(p.scope.join(", ")) : "no scope yet"}</span></span>${ic("chevronRight")}</button>
      <button class="list-row" data-act="toast" data-t="Exported ${esc(p.name)}.fnt, encrypted"><span class="txt"><strong>Export project</strong><span class="sub">One encrypted file, to move or archive it</span></span>${ic("chevronRight")}</button>
      <button class="list-row" data-act="toast" data-t="Archived. Find it under Archived on the Projects screen."><span class="txt"><strong style="color:var(--red-text)">Archive project</strong><span class="sub">Hidden from the list, nothing is deleted</span></span></button></div>
      <p class="muted small" style="margin:0">These apply to ${esc(p.name)} only. Everything else here is for the whole app.</p>`;
    case "general": return `<div class="card flush">
      <div class="opt"><span class="txt"><span>Appearance</span></span><div class="seg">${["system", "light", "dark"].map((t) => `<button class="${S.appearance === t ? "on" : ""}" data-act="appearance" data-t="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join("")}</div></div>
      <button class="list-row" data-act="toast" data-t="The app icon picker is in mockups/app-icon"><span class="txt"><strong>App icon</strong><span class="sub">Eight versions, designed in the app icon mockup</span></span>${ic("chevronRight")}</button>
      ${optRow("Show my public IP address", "Asks a lookup service which address your traffic comes from", sw("prefs.publicIp", P.publicIp))}</div>`;
    case "alerts": return `<div class="card flush">
      ${optRow(`Notifications ${soon("v0.3")}`, S.platform === "android" ? "UnifiedPush, so no Google services needed" : "Alerts from your Agent and finished scans", sw("x", false, true), true)}
      ${optRow(`Quiet hours ${soon("v0.3")}`, "22:00 to 07:00. Only “offline” alerts come through", sw("x", false, true))}</div>
      <h3 class="set-sub">Background work</h3><div class="card flush">
      ${optRow("Only on Wi‑Fi", "Backups, sync and checks on phones and tablets", sw("prefs.wifiOnly", P.wifiOnly), true)}
      ${optRow("Only while charging", "Phones and tablets", sw("prefs.charging", P.charging))}</div>`;
    case "agent": return scrAgent();
    case "backups": return scrBackups();
    case "security": return `<div class="card flush">
      ${optRow("Lock FluidNettest", "Ask for your fingerprint, face or passphrase when the app opens", sw("prefs.appLock", P.appLock), true)}
      ${optRow("Send crash reports", "Off by default. Reports leave out addresses, hosts and findings", sw("prefs.crash", P.crash))}</div>
      <div class="card note info">${ic("lock")}<span>Logins, keys and projects are encrypted with XChaCha20‑Poly1305. The master key is held by ${S.platform === "android" ? "Android Keystore (StrongBox where the phone has it)" : S.platform === "ios" ? "the Secure Enclave" : "your system's keychain"}.</span></div>
      <div class="row-btns"><button class="btn" data-act="passSheet">Set an app passphrase</button><button class="btn" data-act="toast" data-t="Diagnostics copied, with no addresses or names">Copy diagnostics</button></div>`;
    case "integrations": return `${soon("v0.3")}<div class="card flush">${[["Cloudflare", "Tunnels, Access, DNS and Zero Trust review"], ["Tailscale", "Your tailnet's devices and ACLs"], ["WireGuard", "Peers, handshakes, config check"], ["Proxmox VE", "Nodes, VMs and containers"], ["TrueNAS", "Pools, shares, alerts"], ["Unraid", "Array, Docker, VMs"], ["Pi‑hole", "Blocked queries per device"], ["UniFi", "Clients, APs and firewall rules, and per-device traffic for monitoring"], ["OpenWrt", "Per-device traffic and DHCP leases"]].map(([n, d]) => `<div class="list-row" style="cursor:default;min-height:50px"><span class="txt"><strong>${n}</strong><span class="sub">${d}</span></span><button class="btn sm" disabled>Connect</button></div>`).join("")}</div>`;
    case "about": return scrAbout();
  }
  return "";
}
function settingsSearch() {
  const q = (S.setQ || "").trim().toLowerCase();
  const cats = settingsCats();
  const box = `<div class="searchbox">${ic("search")}<input id="set-q" data-bind="setQ" data-live="1" placeholder="Search settings" value="${esc(S.setQ || "")}" aria-label="Search settings"></div>`;
  if (!q) return { box, results: "" };
  const hits = SETTINGS_INDEX.filter(([c, t]) => cats.some(([id]) => id === c) && t.toLowerCase().includes(q));
  const title = (c) => cats.find(([id]) => id === c)[1];
  return { box, results: hits.length ? `<div class="card flush">${hits.map(([c, t]) => `<button class="list-row" data-act="settingsAt" data-t="${c}"><span class="txt"><strong>${t}</strong><span class="sub">${title(c)}</span></span>${ic("chevronRight")}</button>`).join("")}</div>` : `<div class="empty">No settings match “${esc(S.setQ)}”.</div>` };
}
function catList(cur) {
  return `<div class="card flush">${settingsCats().map(([id, t, i, sub]) => `<button class="list-row ${cur === id ? "on" : ""}" data-act="settingsAt" data-t="${id}"><span class="ticon c-${SETTINGS_COLOR[id]}">${ic(i)}</span><span class="txt"><strong>${id === "project" ? esc(proj().name) : t}</strong><span class="sub">${id === "project" ? "This project: " + sub.toLowerCase() : sub}</span></span>${ic("chevronRight")}</button>`).join("")}</div>`;
}
function scrSettings(cat) {
  const cats = settingsCats();
  const srch = settingsSearch();
  if (panes() >= 2) {
    const cur = cats.some(([id]) => id === cat) ? cat : "general";
    const c = cats.find(([id]) => id === cur);
    return `${head("Settings")}<div class="set-split"><div class="set-nav">${srch.box}${srch.results || catList(cur)}</div><div class="set-body"><h2 style="margin-top:0">${cur === "project" ? esc(proj().name) : c[1]}</h2>${settingsSection(cur)}</div></div>`;
  }
  if (cat && cats.some(([id]) => id === cat)) return `${settingsSection(cat)}`;
  return `${head("Settings")}${srch.box}${srch.results || catList()}`;
}

const riskyPorts = (d) => d.ports.filter((p) => RISKY[p]);
const worst = (ports) => (ports.some((p) => RISKY[p]?.[1] === "high") ? "high" : "medium");
const CVSS = [["AV", "Attack vector", [["N", "Network"], ["A", "Adjacent"], ["L", "Local"], ["P", "Physical"]]], ["AC", "Complexity", [["L", "Low"], ["H", "High"]]], ["PR", "Privileges", [["N", "None"], ["L", "Low"], ["H", "High"]]], ["UI", "User action", [["N", "None"], ["R", "Required"]]], ["C", "Confidentiality", [["H", "High"], ["L", "Low"], ["N", "None"]]], ["I", "Integrity", [["H", "High"], ["L", "Low"], ["N", "None"]]], ["A", "Availability", [["H", "High"], ["L", "Low"], ["N", "None"]]]];
function emptyState(icon, title, text, action = "") {
  return `<div class="card"><div class="empty"><span class="big">${ic(icon)}</span><strong>${title}</strong><span>${text}</span>${action}</div></div>`;
}
function errorCard(text, retry = "retry") {
  return `<div class="card note err">${ic("warning")}<div class="grow"><strong>Something went wrong</strong><div class="muted">${text}</div><div style="margin-top:8px"><button class="btn sm" data-act="${retry}">${ic("refresh")} Try again</button></div></div></div>`;
}
function skeleton(rows = 4) {
  return `<div class="card flush">${Array.from({ length: rows }, (_, i) => `<div class="kv"><span class="skel" style="width:70px"></span><span class="skel" style="flex:1;max-width:${180 - i * 20}px"></span></div>`).join("")}</div>`;
}
function countSev(list) {
  const n = {};
  list.forEach((f) => (n[f.sev] = (n[f.sev] || 0) + 1));
  return ["critical", "high", "medium", "low"].filter((k) => n[k]).map((k) => `<span class="badge sev-${k}">${n[k]} ${k}</span>`).join("");
}
function netMap() {
  const others = projDevices().filter((d) => d.ip !== NET.gateway);
  const cx = 200, cy = 150, R = 115;
  const nodes = others.map((d, i) => { const a = (i / others.length) * Math.PI * 2 - Math.PI / 2; return { d, x: cx + R * Math.cos(a) * 1.35, y: cy + R * Math.sin(a) }; });
  return `<div class="planned-banner">${ic("sparkle")}<span><strong>Planned for v0.3.</strong> A live map from the Agent, with change detection: new devices glow until you mark them as known. Tap a device.</span></div>
  <svg class="map" viewBox="0 0 400 300" role="img" aria-label="Network map">${nodes.map((n) => `<line x1="${cx}" y1="${cy}" x2="${n.x}" y2="${n.y}"/>`).join("")}
  <circle class="gw" cx="${cx}" cy="${cy}" r="16" data-act="device" data-ip="${NET.gateway}"/><text x="${cx}" y="${cy + 30}" text-anchor="middle">gateway.lan</text>
  ${nodes.map((n) => `<circle class="${riskyPorts(n.d).length ? "risk" : ""}" cx="${n.x}" cy="${n.y}" r="${n.d.isNew ? 13 : 10}" data-act="device" data-ip="${n.d.ip}"/><text x="${n.x}" y="${n.y + 23}" text-anchor="middle">${esc(n.d.label || n.d.name || n.d.ip)}</text>`).join("")}</svg>`;
}

function scanHosts(target) {
  target = target.trim();
  if (target === LAB_NET) return DEVICES.filter((d) => d.lab);
  if (target.endsWith("/24") || target === "192.168.50.0/24") return DEVICES.filter((d) => d.ports.length && !d.lab);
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
  hosts.forEach((h) => presetPorts(S.scan.preset, h.ports).forEach((port) => rows.push({ host: h.label || h.name || h.ip, ip: h.ip, port })));
  return { target: S.scan.target, preset: PRESETS.find((p) => p.id === S.scan.preset).title, rows, hosts: new Set(rows.map((r) => r.host)).size, at: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) };
}
// Saved means it's in the project's devices and has a login entry.
const isSavedHost = (ip) => projDevices().some((d) => d.ip === ip && loginOf(d));
const hostsOf = (run) => [...new Set(run.rows.map((r) => r.ip))];
const nHosts = (n) => `${n} host${n === 1 ? "" : "s"}`;
/** Saves every host in the results into the project at once; says so once they're all in. */
function saveAllCard(run) {
  const all = hostsOf(run), fresh = all.filter((ip) => !isSavedHost(ip));
  const undo = S.lastSaved && S.lastSaved.run === run && S.lastSaved.project === S.project ? S.lastSaved.ips.length : 0;
  if (!fresh.length)
    return `<div class="card save-all done" role="status"><span class="saved-tick">${ic("check")}</span><span class="grow"><strong>${all.length === 1 ? "This host is" : `All ${nHosts(all.length)} are`} saved in ${esc(proj().name)}</strong><span class="muted small">${undo ? `${undo} added just now. ` : ""}Find ${all.length === 1 ? "it" : "them"} under Devices on Overview.</span></span><span class="row-btns">${undo ? `<button class="btn sm plain" data-act="undoSaveFound">Undo</button>` : ""}<button class="btn sm" data-act="go" data-v="overview" data-tab="1">See devices</button></span></div>`;
  return `<div class="card save-all"><span class="grow"><strong>${nHosts(fresh.length)} not saved in ${esc(proj().name)} yet</strong><span class="muted small">Adds ${fresh.length === 1 ? "it" : "them"} to Devices with the open ports, and a login entry to fill in later. Devices you already have keep their name and notes.</span></span><button class="btn primary" data-act="saveFound">${ic("plus")} ${fresh.length === 1 ? "Save host" : `Save all ${nHosts(fresh.length)}`}</button></div>`;
}
function scanResults(run) {
  const risky = run.rows.filter((r) => RISKY[r.port]);
  let out = `<section class="form" id="results" aria-label="Results"><div class="inline"><div class="titles grow"><h2 class="mono" style="margin:0;font-size:19px">${esc(run.target)}</h2><span class="muted">${run.preset} scan · ${run.at}</span></div><button class="btn sm" data-act="importSheet">${ic("download")} Import Nmap</button></div>
  <div class="tiles"><div class="tile"><strong>${run.rows.length}</strong><span>open ports</span></div><div class="tile ${risky.length ? "bad" : ""}"><strong>${risky.length}</strong><span>risky</span></div><div class="tile"><strong>${run.hosts}</strong><span>hosts with open ports</span></div></div>`;
  // Above the risks, so a long list of them never buries it.
  if (run.rows.length) out += saveAllCard(run);
  out += risky.map((r) => `<div class="card risk-card"><div class="risk-head"><span class="badge sev-${RISKY[r.port][1]}">${RISKY[r.port][1]}</span><strong>${SERVICES[r.port] || "Port " + r.port} is open on ${r.host} (port ${r.port})</strong></div><span>${RISKY[r.port][0]} Close it, or limit it to trusted addresses.</span></div>`).join("");
  if (risky.length) out += `<button class="btn" style="align-self:flex-start" data-act="addFindings">${ic("warning")} Add ${risky.length === 1 ? "this" : `these ${risky.length}`} to findings</button>`;
  if (!run.rows.length) out += emptyState("radar", "No open ports found", "The host may be off, behind a firewall, or not listening on these ports. Try the Full preset.");
  const groups = {};
  run.rows.forEach((r) => (groups[r.host] = groups[r.host] || []).push(r));
  Object.entries(groups).forEach(([host, rows]) => {
    out += `<div class="inline" style="margin-top:4px"><h3 class="mono grow" style="margin:0">${host}</h3>${isSavedHost(rows[0].ip) ? `<span class="muted small saved-mark">${ic("check")} Saved</span><button class="btn sm plain" data-act="go" data-v="device" data-a="${rows[0].ip}">Open device</button>` : `<button class="btn sm" data-act="saveFound" data-t="${rows[0].ip}">Save</button>`}</div><div class="card flush">${rows.map((r) => `<div class="port"><span class="num">${r.port}</span><span class="svc"><strong>${SERVICES[r.port] || "Unknown"}</strong>${S.scan.banners && BANNERS[r.port] ? `<span class="banner">${BANNERS[r.port]}</span>` : ""}</span>${RISKY[r.port] ? `<span class="badge sev-${RISKY[r.port][1]}">${RISKY[r.port][1]}</span>` : ""}<span class="row-btns" style="margin-left:auto;gap:4px">${[80, 5000, 8123, 8008].includes(r.port) ? `<button class="btn sm" data-act="toast" data-t="Opens http://${r.host}:${r.port} in your browser">Open</button><button class="btn sm" data-act="go" data-v="tool" data-a="web">Review</button>` : ""}${[443, 8009].includes(r.port) ? `<button class="btn sm" data-act="go" data-v="tool" data-a="tls">Check TLS</button>` : ""}${(r.port === 22 || r.port === 2222) && isSavedHost(r.ip) ? `<button class="btn sm" data-act="go" data-v="device" data-a="${r.ip}">Device</button>` : ""}</span></div>`).join("")}</div>`;
  });
  out += `<div class="row-btns"><button class="btn" data-act="startScan">Scan again</button><button class="btn" data-act="toast" data-t="Saved scan-${esc(run.target).replace(/[/.]/g, "-")}.csv">Export CSV</button></div></section>`;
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
  if (S.force === "error" || st.status === "error") return out + errorCard(id === "wifi" ? "Android needs Location to be on to list Wi‑Fi networks. Turn it on in Quick Settings." : `No answer from ${esc(st.input || "the target")} within 5 seconds.`, "runTool") + earlier(id);
  if (S.force === "loading" || st.status === "running") return out + `<p class="muted small" style="margin:0">Keeps running if you open another tab or tool.</p>` + skeleton(3) + earlier(id);
  if (S.force === "empty") return out + emptyState(t.icon, "Nothing found", "The tool ran but found nothing to show.");
  out += pastBanner(id);
  if (st.status === "done") out += toolOut(id, st);
  return out + earlier(id);
}
/* ------------------------------------------------------------------ History (every run of every tool) */

const histHere = () => {
  S.hist = S.hist || { homelab: HISTORY.map((h) => ({ ...h })) };
  return (S.hist[S.project] = S.hist[S.project] || []);
};
const histKind = (h) => (h.v === "scan" ? "scan" : h.v === "overview" ? "devices" : "tools");
/** What is running now, in any tab. */
function running() {
  const out = [];
  if (S.scan.status === "running") out.push({ v: "scan", name: "Port scan", target: S.scan.target, sub: `${Math.floor((Date.now() - S.scan.t0) / 1000)} s · ${S.scan.live.length} open so far` });
  if (S.discovering) out.push({ v: "overview", name: "Find devices", target: NET.cidr, sub: "Looking for devices" });
  Object.entries(S.tool).forEach(([id, st]) => { if (st.status === "running") out.push({ v: id, name: toolById(id).title, target: st.input, sub: "Working" }); });
  return out;
}
function record(v, name, target, sub, s = "ok") {
  // The mockup's clock: just after the newest sample run.
  const h = { id: Math.random(), d: "Today", at: `21:${20 + (S.clock = Math.min(39, (S.clock || 0) + 1))}`, v, name, target, sub, s };
  histHere().unshift(h);
  return h;
}
function histRow(h, live = false) {
  const t = toolById(h.v);
  const icon = t ? t.icon : h.v === "scan" ? "radar" : "network";
  const color = t ? TOOL_COLOR[t.group] : h.v === "scan" ? "green" : "blue";
  const tag = live ? '<span class="spinner"></span>' : h.s === "fail" ? '<span class="badge sev-medium">Failed</span>' : h.s === "stop" ? '<span class="badge">Stopped</span>' : "";
  return `<button class="list-row hist-row" data-act="${live ? "openLive" : "openRun"}" data-id="${h.id || ""}" data-t="${h.v}"><span class="ticon c-${color}">${ic(icon)}</span><span class="txt"><strong style="font-size:14px">${h.name} <span class="mono small muted">${esc(h.target)}</span></strong><span class="sub">${tag} ${esc(h.sub)}</span></span>${live ? "" : `<span class="muted small">${h.at}</span>`}${ic("chevronRight")}</button>`;
}
/** The clock button on Scan and Tools. */
const histBtn = (k) => `<button class="btn sm" data-act="histOpen" data-t="${k}">${ic("history")} History</button>`;
/** The last runs of one tool, under its results. */
function earlier(v, title = "Earlier runs") {
  const list = histHere().filter((h) => h.v === v && h.id !== (S.past?.v === v ? S.past.id : S.cur?.[v]));
  if (!list.length) return "";
  return `<div class="sec-head"><h2>${title}</h2>${list.length > 3 ? `<button class="btn sm plain" data-act="histOpen" data-t="${v === "scan" ? "scan" : "tools"}">See all</button>` : ""}</div><div class="card flush">${list.slice(0, 3).map((h) => histRow(h)).join("")}</div>`;
}
/** Says that a screen shows a saved run, not a new one. */
function pastBanner(v) {
  const h = S.past;
  if (!h || h.v !== v) return "";
  const what = h.s === "stop" ? "The app was closed before this run finished, so it has no results." : h.s === "fail" ? h.sub + "." : "These are the saved results.";
  return `<div class="card note info">${ic("history")}<div class="grow"><strong>From ${h.d === "Today" ? "today" : h.d === "Yesterday" ? "yesterday" : h.d}, ${h.at}</strong><div class="muted small">${esc(what)}</div></div><button class="btn sm plain" data-act="closePast" data-t="${v}">Close</button><button class="btn sm" data-act="runAgain" data-t="${v}">Run again</button></div>`;
}
function scrHistory() {
  const q = S.histQ.toLowerCase(), k = S.histKind;
  const all = S.force === "empty" ? [] : histHere();
  const live = running().filter((r) => k === "all" || histKind(r) === k);
  let out = head("History", `Every scan and tool run in ${esc(proj().name)}. Kept on this device.`, all.length ? `<button class="btn sm" data-act="histClearAsk">${ic("trash")} Clear</button>` : "");
  if (S.force === "loading") return out + skeleton(5);
  if (S.force === "error") return out + errorCard("Couldn't read the history on this device.");
  out += `<div class="searchbox">${ic("search")}<input id="hist-q" data-bind="histQ" data-live="1" placeholder="Search by target, tool or result" value="${esc(S.histQ)}"></div>`;
  out += `<div class="chips">${[["all", "All"], ["scan", "Port scans"], ["devices", "Devices"], ["tools", "Tools"]].map(([v, l]) => `<button class="chip ${k === v ? "on" : ""}" data-act="histKind" data-t="${v}">${l}</button>`).join("")}</div>`;
  if (live.length) out += `<h2>Running now</h2><div class="card flush">${live.map((r) => histRow(r, true)).join("")}</div>`;
  const list = all.filter((h) => (k === "all" || histKind(h) === k) && (!q || `${h.name} ${h.target} ${h.sub}`.toLowerCase().includes(q)));
  if (!all.length) return out + (live.length ? "" : emptyState("history", "Nothing run yet", "Every scan and tool you run in this project is listed here, with its results."));
  if (!list.length) return out + emptyState("search", "No runs match", "Try another word, or All.");
  [...new Set(list.map((h) => h.d))].forEach((d) => { out += `<h2>${d}</h2><div class="card flush">${list.filter((h) => h.d === d).map((h) => histRow(h)).join("")}</div>`; });
  return out + `<p class="muted small" style="margin:0">The last 200 runs of each project are kept. Passwords you check are never saved.</p>`;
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

function sw(bind, on, dis = false) {
  return `<input type="checkbox" class="switch" data-bind="${bind}" data-live="1" ${on ? "checked" : ""} ${dis ? "disabled" : ""}>`;
}
function optRow(title, sub, control, first = false) {
  return `<label class="opt" ${first ? "" : 'style="border-top:.5px solid var(--separator)"'}><span class="txt"><span>${title}</span>${sub ? `<span class="sub">${sub}</span>` : ""}</span>${control}</label>`;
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

function barHtml() {
  const seg = (name, cur, opts) => `<div class="seg" role="group" aria-label="${name}">${opts.map(([v, l]) => `<button class="${cur === v ? "on" : ""}" data-act="mk" data-k="${name}" data-t="${v}">${l}</button>`).join("")}</div>`;
  if (!wide() && !S.mkOpen) return `<div class="mk-bar"><strong>FluidNettest</strong><span class="mk-tag">Mockup · draft</span><button class="btn sm" style="margin-left:auto" data-act="mkToggle">Mockup controls</button></div>`;
  return `<div class="mk-bar"><strong>FluidNettest</strong><span class="mk-tag">Mockup · draft</span>${wide() ? "" : `<button class="btn sm" style="margin-left:auto" data-act="mkToggle">Done</button>`}
  ${wide() ? `<span class="mk-group">Screen size ${seg("size", S.size, SIZES.map(([id, l]) => [id, l]))}</span>` : ""}
  <span class="mk-group">Platform ${seg("platform", S.platform, [["android", "Android"], ["ios", "iPhone"], ["desktop", "Desktop"], ["browser", "Browser"]])}</span>
  <span class="mk-group">State ${seg("force", S.force, [["live", "Live"], ["loading", "Loading"], ["empty", "Empty"], ["error", "Error"]])}</span>
  <span class="mk-group">Theme ${seg("theme", S.theme, [["light", "Light"], ["dark", "Dark"]])}</span>
  <button class="btn sm" data-act="mk" data-k="reset">Reset</button></div>`;
}

// Big frames (very wide) are shown scaled down to fit the page; the app inside still lays out at full size.
function frameScale() {
  const availW = Math.max(320, window.innerWidth - 48 - (window.innerWidth > 1500 ? 340 : 0));
  const availH = Math.max(420, window.innerHeight - 170);
  return Math.min(1, availW / S.fw, availH / S.fh);
}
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
  else {
    const c = cls();
    const sc = frameScale();
    const z = SIZES.find(([id]) => id === S.size);
    const inner = L === "phone" ? `<div class="full"><div class="screen">${appHtml()}</div></div>` : `<div class="window">${appHtml()}</div>`;
    frame = `<div class="mk-framebox"><div class="mk-frame-wrap" style="width:${Math.round(S.fw * sc)}px;height:${Math.round(S.fh * sc)}px"><div class="mk-frame" style="width:${S.fw}px;height:${S.fh}px;transform:scale(${sc})">${inner}</div><span class="mk-handle" title="Drag to resize the window" aria-hidden="true"></span></div>
    <div class="mk-size"><strong>${S.fw} × ${S.fh}</strong> · ${z ? z[1] : "Custom"} · ${{ compact: "narrow", medium: "medium", expanded: "wide", large: "very wide" }[c.width]} width, ${c.height.replace("-", " ")} height · ${{ bottom: "bottom navigation", rail: "side rail", sidebar: "sidebar" }[c.nav]} · ${c.panes} pane${c.panes > 1 ? "s" : ""}${sc < 1 ? ` · shown at ${Math.round(sc * 100)}%` : ""}</div>
    <div class="hw-buttons">${S.platform === "android" ? `<button data-act="back" title="Android system back">◁ Android back</button>` : ""}</div></div>`;
  }
  root.innerHTML = barHtml() + (wide() ? `<div class="mk-stage">${frame}${helpHtml()}</div>` : frame);
  S._lastRoute = S.route.v + (S.route.a || "");
  const c = document.getElementById("content");
  if (c) { c.scrollTop = keepScroll; c.onscroll = () => { const s = c.scrollTop > 4; if (s !== S.scrolled) { S.scrolled = s; document.querySelector(".appbar")?.classList.toggle("scrolled", s); } }; }
  if (focus) {
    const el = document.getElementById(focus.id);
    if (el) { el.focus(); try { el.setSelectionRange(focus.s, focus.e); } catch {} }
  }
  if (S.palette && document.activeElement?.id !== "pal-in") document.getElementById("pal-in")?.focus();
  WIFI.after();
}

function setPath(path, val) {
  const parts = path.split(".");
  if (parts[0] === "watch") { S.watch[path.slice(6)] = val; return; }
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
  setTimeout(() => { clearInterval(iv); S.discovering = false; S.devicesFound = true; if (S.project === "scratch") S.scratchFound = true;
    const h = record("overview", "Find devices", S.project === "homelab" ? "192.168.50.0/24" : "This network", "9 devices, 1 new");
    if (S.route.v === "overview") toast("Found 9 devices · 1 new since last time", "success"); else doneToast("Found 9 devices", h.id);
  }, 4000);
}
function inScope(t) {
  if (S.project === "scratch") return S.scratchOk;
  if (S.project !== "homelab") return true;
  if (t.startsWith("192.168.60.")) return S.labScope;
  return S.scopeAsked && (t.startsWith("192.168.50.") || t === "nas" || t === "nas.home.arpa");
}
function startScan() {
  const sc = S.scan;
  if (!sc.target.trim()) return toast("Type a target first", "error");
  if (!inScope(sc.target) && !S.sheet) { S.sheet = { kind: "scope", target: sc.target }; return render(); }
  const run = computeRun();
  const ms = PRESETS.find((p) => p.id === sc.preset).ms;
  S.past = null;
  Object.assign(sc, { status: "running", pct: 0, t0: Date.now(), live: [] });
  render();
  clearInterval(sc.iv);
  sc.iv = setInterval(() => {
    sc.pct = Math.min(100, ((Date.now() - sc.t0) / ms) * 100);
    sc.live = run.rows.slice(0, Math.floor((run.rows.length * sc.pct) / 100));
    if (sc.pct >= 100) {
      clearInterval(sc.iv);
      sc.status = "done"; sc.run = run;
      const nr = run.rows.filter((r) => RISKY[r.port]).length;
      const sub = `${run.preset} · ${run.rows.length} open port${run.rows.length === 1 ? "" : "s"}${nr ? `, ${nr} risky` : ""}`;
      const rec = record("scan", "Port scan", run.target, sub);
      run.at = rec.at; rec.run = run;
      const rid = rec.id;
      if (S.route.v !== "scan") return doneToast(`Port scan of ${run.target} finished: ${run.rows.length} open`, rid);
      S.past = null; S.cur = { ...S.cur, scan: rid };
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
  S.term.host = id;
  S.term.open = true;
  S.term.lines = [`Connected to ${h.address} (${h.fp || "SHA256:qX3f…9Lw"}) · key from the vault`, "Debian GNU/Linux 12 · last login: Fri Dec  5 21:16:02 2026", ""];
  render();
  setTimeout(() => document.getElementById("term-in")?.focus(), 30);
}
function openProject(id) {
  if (S.project === "scratch" && id !== "scratch" && !S.leaving) { S.sheet = { kind: "discard", next: id }; return render(); }
  S.leaving = false;
  S.project = id;
  S.sheet = null;
  S.stack = [{ v: "projects", a: null }];
  S.route = { v: "overview", a: null };
  S.findQ = "";
  syncHash();
  render();
}
function newFinding() {
  const id = Math.max(...FINDINGS.map((f) => f.id)) + 1;
  FINDINGS.unshift({ id, title: "New finding", target: "", sev: "medium", status: "open", cwe: "", source: "Manual", detail: "", fix: "", cvss: null, evidence: [] });
  go("finding", String(id));
  setTimeout(() => { const el = document.getElementById("f-title"); el?.focus(); el?.select(); }, 30);
}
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
  else if (cmd === "exit") { S.term.open = false; toast("Disconnected"); return render(); }
  else if (cmd) S.term.lines.push("$ " + cmd, TERM[cmd] ?? `${cmd.split(" ")[0]}: simulated shell. Type help.`);
  inp.value = "";
  render();
  const c = document.getElementById("term-scroll");
  c && (c.scrollTop = c.scrollHeight);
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

/* ------------------------------------------------------------------ Sheets and palette */

function sheetHtml() {
  const s = S.sheet;
  if (!s) return "";
  let body = "";
  const p = proj();
  if (s.kind === "scope") body = `<h2>Is this network yours to test?</h2><p>Scans send probes to <span class="mono">${esc(s.target)}</span>. Only scan networks you own or have written permission to test. It's added to ${esc(p.name)}'s scope, so you won't be asked again.</p><div class="actions"><button class="btn" data-act="closeSheet">Cancel</button><button class="btn primary" data-act="scopeYes">Yes, it's mine. Scan it</button></div>`;
  if (s.kind === "scopeEdit") body = `<h2>Scope of ${esc(p.name)}</h2><p>What you're allowed to test, one per line. Active tools ask before touching anything outside it.</p><div class="grid2"><div class="form"><label class="lbl">In scope</label><textarea class="field mono" rows="4">${esc((S.project === "homelab" && S.scopeAsked ? [NET.cidr] : p.scope).join("\n"))}</textarea></div><div class="form"><label class="lbl">Excluded</label><textarea class="field mono" rows="4">${esc(p.exclude.join("\n"))}</textarea></div></div>
    ${S.project !== "homelab" || S.scopeAsked ? `<div class="card note info">${ic("check")}<span>Authorized by <strong>${S.project === "homelab" ? "you (your own network)" : "R. Okafor, practice manager"}</strong> on 5 Dec 2026</span></div>` : `<div class="card note warn">${ic("warning")}<span class="grow">No authorization recorded.</span><button class="btn sm" data-act="authorize">Record it</button></div>`}
    <label class="lbl">Client or site</label><input class="field" value="${esc(p.client)}" placeholder="Optional"><div class="actions"><button class="btn primary" data-act="closeSheetSaved">Done</button></div>`;
  if (s.kind === "label") { const d = DEVICES.find((x) => x.ip === s.ip); body = `<h2>${d.label || d.name ? "Rename" : "Name"} this device</h2><p>Only you see this name. It's used everywhere in the project: lists, the map, scans, captures and reports. ${d.name ? `Its hostname <span class="mono">${d.name}</span> stays visible underneath.` : ""}</p>
    <label class="lbl" for="lbl-name">Name</label><input class="field" id="lbl-name" value="${esc(s.name ?? d.label ?? "")}" placeholder="${esc(d.name || "For example: Kitchen speaker")}">
    <label class="lbl">Type</label><div class="chips scroll-x">${["Router", "Computer", "Phone", "Server", "NAS", "Camera", "TV", "Printer", "Smart home hub", "IoT"].map((k) => `<button class="chip ${(s.kind2 ?? d.kind) === k ? "on" : ""}" data-act="labelKind" data-t="${k}">${k}</button>`).join("")}</div>
    <label class="lbl" for="lbl-note">Notes</label><textarea class="field" id="lbl-note" rows="3" placeholder="Where it is, who owns it, what it's for…">${esc(s.note ?? d.note ?? "")}</textarea>
    <p class="muted small" style="margin:6px 0 0">Names and notes sync with the project, and go into reports only if you choose.</p>
    <div class="actions">${d.label || d.note ? `<button class="btn danger" data-act="labelClear">Clear</button>` : ""}<span class="grow"></span><button class="btn" data-act="closeSheet">Cancel</button><button class="btn primary" data-act="labelSave">Save</button></div>`; }
  if (s.kind === "link") { const dv = DEVICES.find((x) => x.ip === s.ip); body = `<h2>Link an address to ${esc(dn(dv))}</h2><p>Use this when a device has more than one address, or when it changed: a new IP from the router, a second network adapter, or a private Wi‑Fi MAC on a phone. Anything linked is treated as the same device.</p>
    <div class="seg-tabs">${["IP", "MAC", "Hostname"].map((t) => `<button class="${s.t === t ? "on" : ""}" data-act="linkType" data-t="${t}">${t}</button>`).join("")}</div>
    <input class="field mono ${s.err ? "bad" : ""}" id="link-v" value="${esc(s.v || "")}" placeholder="${{ IP: "192.168.50.57", MAC: "18:C0:4D:7A:3B:61", Hostname: "desktop-studio.lan" }[s.t]}" autocapitalize="off" spellcheck="false">${s.err ? `<span class="small" style="color:var(--red-text)">${s.err}</span>` : ""}
    <label class="lbl" for="link-note">Note (optional)</label><input class="field" id="link-note" placeholder="For example: its Wi‑Fi adapter">
    <div class="actions"><button class="btn" data-act="closeSheet">Cancel</button><button class="btn primary" data-act="linkSave">Link</button></div>`; }
  if (s.kind === "discard") body = `<h2>Keep this quick test?</h2><p>Quick tests aren't saved. ${S.scratchFound || S.saved.scratch.length ? "The devices found, " : ""}${S.cap.n ? "the capture, " : ""}${S.scan.run ? "the scan results, " : ""}and anything else from it will be gone.</p><div class="actions"><button class="btn danger" data-act="discardYes" data-id="${s.next || ""}">Discard</button><button class="btn primary" data-act="keepSheet" data-id="${s.next || ""}">Keep as a project</button></div>`;
  if (s.kind === "keep") body = `<h2>Keep as a project</h2><p>Everything from this quick test moves into a new saved project. Add a scope so active tools stay inside it.</p><label class="lbl" for="keep-name">Name</label><input class="field" id="keep-name" value="Test ${new Date().toLocaleDateString([], { month: "short", day: "numeric" })}"><label class="lbl">Type</label><div class="chips">${["Home network", "Client engagement", "Servers"].map((k, n) => `<button class="chip ${n === 0 ? "on" : ""}">${k}</button>`).join("")}</div><div class="actions"><button class="btn" data-act="closeSheet">Cancel</button><button class="btn primary" data-act="keepYes" data-id="${s.next || ""}">Save project</button></div>`;
  if (s.kind === "switch") body = `<h2>Switch project</h2><div class="card flush"><div class="searchbox">${ic("search")}<input id="sw-q" data-bind="sheet.q" data-live="1" value="${esc(s.q || "")}" placeholder="Search projects"></div>${PROJECTS.filter((x) => !x.archived && x.name.toLowerCase().includes((s.q || "").toLowerCase())).sort((a, b) => a.age - b.age).slice(0, 8).map((x) => `<button class="list-row" data-act="openProject" data-id="${x.id}"><span class="txt"><strong>${esc(x.name)}</strong><span class="sub">${x.kind || "Project"}</span></span>${x.id === S.project ? ic("check") : ""}</button>`).join("")}</div><div class="actions"><button class="btn" data-act="allProjects">All projects</button><button class="btn" data-act="quickTest">${ic("bolt")} Quick test</button><button class="btn primary" data-act="newProject">${ic("plus")} New</button></div>`;
  if (s.kind === "newProject") body = `<h2>New project</h2><p>Pick a starting point. Everything can be changed later.</p>${templates()}<div class="actions"><button class="btn" data-act="closeSheet">Cancel</button></div>`;
  if (s.kind === "report") body = `<h2>Report for ${esc(p.name)}</h2><p>Scope, findings with CVSS and evidence hashes, and your notes. Export it, or save it to the project.</p><div class="presets">${[["Markdown", "md"], ["PDF", "pdf"], ["HTML", "html"], ["CSV of findings", "csv"], ["Project file", "fnt"]].map(([l, e]) => `<button class="preset" data-act="toast" data-t="Saved ${p.id}.${e}"><strong>${l}</strong><span>.${e}</span></button>`).join("")}<button class="preset" data-act="toast" data-t="Report templates are planned for v0.2"><strong>Templates</strong><span>${soon("v0.2")}</span></button></div><div class="actions"><button class="btn" data-act="closeSheet">Close</button></div>`;
  if (s.kind === "wifi") body = `<h2>Show the Wi‑Fi name?</h2><p>Android only gives apps the Wi‑Fi name when they have location permission. FluidNettest uses it for nothing else, and never sends it anywhere.</p><div class="actions"><button class="btn" data-act="closeSheet">Not now</button><button class="btn primary" data-act="wifiYes">Allow location</button></div>`;
  if (s.kind === "host") { const h = HOSTS.find((x) => x.id === s.id); const dv = DEVICES.find((x) => x.ip === s.ip); const auth = s.auth || h?.auth || "key";
    body = `<h2>${h ? "Edit login" : dv ? `Add a login for ${esc(dn(dv))}` : "Add a device"}</h2><p>${dv || h ? "Saves an SSH login, so you can open a terminal and audit this device from here." : "Add a server or device by its address, for example one on the internet. A login is optional."}</p><div class="form">
    <label class="lbl" for="h-addr">Address</label><input class="field mono ${s.err ? "bad" : ""}" id="h-addr" value="${esc(h?.address || dv?.ip || "")}" placeholder="192.168.50.20 or vps.example.net">${s.err ? `<span class="small" style="color:var(--red-text)">${s.err}</span>` : ""}
    <div class="grid2"><div class="form"><label class="lbl" for="h-user">User</label><input class="field mono" id="h-user" value="${esc(h?.user || "")}" placeholder="${dv || h ? "admin" : "Optional"}" autocapitalize="off"></div><div class="form"><label class="lbl" for="h-port">SSH port</label><input class="field mono" id="h-port" type="number" value="${h?.port || 22}"></div></div>
    <span class="lbl">Sign in with</span><div class="seg-tabs"><button class="${auth === "key" ? "on" : ""}" data-act="hostAuth" data-t="key">SSH key</button><button class="${auth === "password" ? "on" : ""}" data-act="hostAuth" data-t="password">Password</button></div>
    ${auth === "key" ? `<div class="row-btns"><button class="btn sm" data-act="toast" data-t="Pick a key file (id_ed25519)">${ic("key")} Choose a key file</button><button class="btn sm" data-act="toast" data-t="New Ed25519 key made. Copy its public key to the server.">Make a new key</button></div><textarea class="field mono" rows="2" placeholder="Or paste a private key: -----BEGIN OPENSSH PRIVATE KEY-----"></textarea>` : `<input class="field" type="password" placeholder="Password" autocomplete="off">`}
    <span class="muted small">${ic("lock")} Encrypted on this device and never synced.</span>
    <label class="lbl">Jump host ${soon("v0.2")}</label><select class="field" disabled><option>None</option></select></div><div class="actions"><button class="btn" data-act="closeSheet">Cancel</button><button class="btn primary" data-act="saveHost">Save</button></div>`; }
  if (s.kind === "hostkey") body = `<h2>First connection to ${s.name}</h2><p>FluidNettest hasn't seen this server before. Check that this fingerprint matches the server's, then trust it. If it ever changes, you'll be warned.</p><div class="card mono small" style="overflow-wrap:anywhere">ED25519 SHA256:qX3fR8vN1kLm0pT6yZc2HbWd4sJ9eAu7Gi5oVx9Lw</div><div class="actions"><button class="btn" data-act="closeSheet">Cancel</button><button class="btn primary" data-act="trustHost" data-id="${s.id}">Trust and connect</button></div>`;
  if (s.kind === "cmd") body = `<h2>Run a command on ${s.name}</h2><div class="inline"><input class="field mono grow" value="df -h /srv" aria-label="Command"><button class="btn primary" data-act="cmdRun">Run</button></div>${s.out ? `<pre class="out">Filesystem      Size  Used Avail Use% Mounted on\n/dev/md0        7.3T  6.6T  690G  91% /srv</pre>` : ""}<div class="actions"><button class="btn" data-act="closeSheet">Close</button></div>`;
  if (s.kind === "confirm") body = `<h2>${s.title}</h2><p>${s.text}</p><div class="actions"><button class="btn" data-act="closeSheet">Cancel</button><button class="btn primary" style="${s.danger ? "background:var(--red)" : ""}" data-act="${s.ok}" data-id="${s.id || ""}">${s.okLabel}</button></div>`;
  if (s.kind === "import") body = `<h2>Import results ${soon("v0.2")}</h2><p>Bring in hosts, ports and findings from other tools. Duplicates are merged, and each import is kept as evidence.</p><div class="presets">${["Nmap XML", "Nessus .nessus", "OpenVAS XML", "ZAP JSON", "Burp XML", "Nuclei JSONL", "pcap / pcapng"].map((f) => `<button class="preset" data-act="toast" data-t="${f} import is planned for v0.2"><strong>${f}</strong></button>`).join("")}</div><div class="actions"><button class="btn" data-act="closeSheet">Close</button></div>`;
  if (s.kind === "restore") body = `<h2>Restore a backup</h2><p>Pick a backup. It's checked before anything changes, and you can try a dry run first.</p><div class="card flush">${[["Today 02:00", "Downloads folder · 1.2 MB · encrypted"], ["Yesterday 02:00", "Downloads folder · 1.1 MB · encrypted"], ["3 Dec 18:00", "Nextcloud · 1.1 MB · encrypted"]].map((b) => `<div class="list-row" style="cursor:default"><span class="txt"><strong>${b[0]}</strong><span class="sub">${b[1]}</span></span><button class="btn sm" data-act="toast" data-t="Dry run: 3 projects, 5 findings, 3 logins would be restored">Dry run</button></div>`).join("")}</div><div class="actions"><button class="btn" data-act="closeSheet">Close</button></div>`;
  if (s.kind === "pass") body = `<h2>Set an app passphrase</h2><p>Used to unlock FluidNettest and its vault. It's stretched with Argon2id, so guessing it is slow.</p><input class="field" type="password" id="pp-in" data-bind="sheet.pass" data-live="1" value="${esc(s.pass || "")}"><div class="meter s${strength(s.pass || "")}"><span></span><span></span><span></span><span></span></div><span class="muted small">${["At least 12 characters", "Weak", "Fair", "Good", "Strong"][strength(s.pass || "")]}</span><div class="actions"><button class="btn" data-act="closeSheet">Cancel</button><button class="btn primary" data-act="ppSave" ${strength(s.pass || "") < 3 ? "disabled" : ""}>Save</button></div>`;
  if (s.kind === "follow") body = `<h2>TCP stream: 192.168.50.23 ↔ 192.168.50.52:23</h2><pre class="out"><span style="color:#ff6961">cam-porch login: </span>admin\n<span style="color:#ff6961">Password: </span>admin123\n<span style="color:#ff6961">BusyBox v1.31 built-in shell (ash)\n# </span></pre><p>Red is what the device sent, white is what this phone sent.</p><div class="actions"><button class="btn" data-act="toast" data-t="Added as a finding with this stream as evidence">Add to findings</button><button class="btn primary" data-act="closeSheet">Close</button></div>`;
  return `<div class="scrim ${layout() === "desktop" ? "center" : ""}" data-act="scrim"><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${body}</div></div>`;
}

function paletteItems() {
  const items = [];
  PROJECTS.forEach((p) => items.push({ g: "Projects", t: p.name, s: p.kind || "", icon: "layers", act: () => openProject(p.id) }));
  TABS.forEach(([v, i, l]) => items.push({ g: "Go to", t: l, s: proj().name, icon: i, act: () => go(v, null, { tab: 1 }) }));
  TOOLS.forEach((t) => items.push({ g: "Tools", t: t.title, s: t.planned ? "Planned " + t.planned : t.text, icon: t.icon, act: () => go("tool", t.id) }));
  projDevices().forEach((d) => items.push({ g: "Devices", t: dn(d), s: d.ip + (d.note ? " · " + d.note.slice(0, 40) : "") + (loginOf(d) ? " · saved login" : ""), icon: "server", act: () => go("device", d.ip) }));
  projFindings().forEach((f) => items.push({ g: "Findings", t: f.title, s: f.target, icon: "warning", act: () => go("finding", String(f.id)) }));
  items.push({ g: "Actions", t: "Quick scan of the router", s: NET.gateway, icon: "radar", act: () => { S.scan.target = NET.gateway; S.scan.preset = "quick"; go("scan", null, { tab: 1 }); startScan(); } });
  items.push({ g: "Actions", t: "Start a capture", s: "Capture", icon: "packet", act: () => { go("capture", null, { tab: 1 }); ACT.capStart(); } });
  items.push({ g: "Actions", t: "Find devices", s: NET.cidr, icon: "network", act: () => { go("overview", null, { tab: 1 }); findDevices(); } });
  items.push({ g: "Actions", t: "New finding", s: proj().name, icon: "plus", act: () => newFinding() });
  items.push({ g: "Actions", t: "History", s: "Earlier scans and tool runs in this project", icon: "history", act: () => ACT.histOpen({ t: "all" }) });
  items.push({ g: "Actions", t: "Settings", s: "Theme, Agent, backups, updates", icon: "gear", act: () => go("settings") });
  return items;
}
function paletteHtml() {
  if (!S.palette) return "";
  const q = S.palette.q.toLowerCase();
  const list = paletteItems().filter((i) => !q || (i.t + " " + i.s + " " + i.g).toLowerCase().includes(q)).slice(0, 14);
  S.palette.list = list;
  S.palette.idx = Math.min(S.palette.idx, Math.max(0, list.length - 1));
  let g = "";
  return `<div class="scrim" style="align-items:flex-start;background:rgba(0,0,0,.25)" data-act="scrim"></div><div class="palette" role="dialog" aria-label="Search"><div class="searchbox">${ic("search")}<input id="pal-in" data-bind="palette.q" data-live="1" value="${esc(S.palette.q)}" placeholder="Search projects, devices, tools, findings" autocomplete="off"><span class="kbd">Esc</span></div><div class="res">${list.length ? list.map((i, n) => { const h = i.g !== g ? `<div class="grp">${(g = i.g)}</div>` : ""; return `${h}<button class="list-row ${n === S.palette.idx ? "on" : ""}" data-act="palPick" data-i="${n}"><span class="ticon">${ic(i.icon)}</span><span class="txt"><strong style="font-size:14px">${esc(i.t)}</strong>${i.s ? `<span class="sub">${esc(i.s)}</span>` : ""}</span></button>`; }).join("") : `<div class="empty">Nothing matches “${esc(S.palette.q)}”.</div>`}</div></div>`;
}
function termOverlay() {
  if (!S.term.open) return "";
  const h = HOSTS.find((x) => x.id === S.term.host);
  return `<div class="term-full"><header class="appbar"><button class="icon-btn" aria-label="Close terminal" data-act="closeTerm">${ic("close")}</button><span class="ttl">${h.user}@${h.name}</span><button class="icon-btn" aria-label="Snippets" title="Snippets" data-act="toast" data-t="Snippets: saved commands for this host">${ic("list")}</button></header>
  <div class="term" style="flex:1;border-radius:0;min-height:0;overflow:auto" id="term-scroll"><div class="lines">${S.term.lines.map((l) => (l.startsWith("$ ") ? `<span class="p">${esc(h.user)}@${esc(h.name)}</span>:~${esc(l)}` : esc(l))).join("\n")}</div>
  <form data-act-submit="termCmd"><span class="p">${esc(h.user)}@${esc(h.name)}</span>:~$<input id="term-in" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Command" placeholder="try: help"></form></div>
  ${layout() === "phone" ? `<div class="keybar">${["Esc", "Tab", "Ctrl", "↑", "↓", "←", "→", "|", "~", "/"].map((k) => `<button data-act="termKey" data-t="${k}">${k}</button>`).join("")}</div>` : ""}</div>`;
}

/* ------------------------------------------------------------------ Shell */

function screen() {
  const { v, a } = S.route;
  switch (v) {
    case "projects": return scrProjects();
    case "overview": return scrOverview();
    case "device": return scrDevice(a);
    case "monitor": return scrMonitor(a);
    case "scan": return scrScan();
    case "capture": return scrCapture();
    case "tools": return scrTools();
    case "tool": return scrTool(a);
    case "history": return scrHistory();
    case "intel": return scrIntel();
    case "findings": return scrFindings();
    case "finding": return scrFinding(a);
    case "settings": return scrSettings(a);
  }
  return "";
}
// Intel is designed in its own mockup (mockups/intel); here it only fills the sixth tab.
function scrIntel() {
  return `${head("Intel", "OSINT and intelligence for this project")}<div class="card note info">${ic("info")}<div class="grow"><strong>Intel has its own mockup</strong><div class="muted small">Graph, entities, collect, timeline and analysis are in the Intel mockup. This tab is here so the navigation has all six tabs at every size.</div></div></div>`;
}
function tempBar() {
  if (S.project !== "scratch" || !inProject()) return "";
  return `<div class="temp-bar">${ic("bolt")}<span class="grow">Quick test · nothing is saved</span><button class="btn sm" data-act="keepSheet">Keep it</button></div>`;
}
const busyTab = (v) => running().some((r) => (r.v === "scan" ? "scan" : r.v === "overview" ? "overview" : "tools") === v);
function appHtml() {
  const L = layout();
  const C = cls();
  const dataset = `data-width="${C.width}" data-height="${C.height}" data-nav="${C.nav}" data-panes="${C.panes}"`;
  const sec = VIEWS[S.route.v].section;
  const nOpen = openFindings().length;
  const parent = VIEWS[S.route.v].parent;
  const content = S.route.v === "wifi" ? `<main class="content wifi-host" id="content">${WIFI.html()}</main>` : `<main class="content" id="content"><div class="page">${screen()}</div></main>`;
  const toasts = `<div class="toasts" aria-live="polite">${S.toasts.map((t) => `<div class="toast ${t.kind}">${ic(t.kind === "error" ? "warning" : "check")}${esc(t.text)}${t.open ? `<button class="link" data-act="openRun" data-id="${t.open}">Show</button>` : ""}</div>`).join("")}</div>`;
  const overlays = `${termOverlay()}${sheetHtml()}${WIFI.sheet()}${paletteHtml()}${toasts}`;
  if (L === "desktop") {
    const side = inProject() || S.route.v === "settings"
      ? `<aside class="side ${C.nav === "rail" ? "rail" : ""}" aria-label="Sidebar"><button class="nav-item" data-act="allProjects">${ic("chevronLeft")}<span>All projects</span></button>
        <button class="proj-switch" data-act="switchSheet"><span class="logo">${ic("layers")}</span><span class="txt grow"><strong>${esc(proj().name)}</strong><span class="sub">${proj().kind || ""}</span></span>${ic("chevronDown")}</button>
        <nav class="side-group" aria-label="Project">${TABS.map(([v, i, l]) => `<button class="nav-item ${sec === v ? "on" : ""}" data-act="go" data-v="${v}" data-tab="1" title="${l}">${ic(i)}<span>${l}</span>${v === "findings" && nOpen ? `<span class="count">${nOpen}</span>` : ""}${busyTab(v) ? '<span class="run-dot" role="img" aria-label="Running"></span>' : ""}</button>`).join("")}</nav>
        <div class="side-foot"><button class="nav-item" data-act="palette">${ic("search")}<span>Search</span><span class="kbd" style="margin-left:auto">Ctrl K</span></button><button class="nav-item ${S.route.v === "settings" ? "on" : ""}" data-act="go" data-v="settings">${ic("gear")}<span>Settings</span></button></div></aside>`
      : "";
    const bar = `<div class="dtoolbar">${parent ? `<button class="icon-btn" style="width:32px;height:32px" aria-label="Back" data-act="back">${ic("chevronLeft")}</button><span class="crumbs"><button data-act="back">${VIEWS[parent].title}</button>${ic("chevronRight").replace('class="i ', 'style="width:12px;height:12px" class="i ')}<strong>${esc(titleOf())}</strong></span>` : side ? `<span class="crumbs"><strong>${esc(titleOf())}</strong></span>` : `<span class="brand grow"><span class="logo">${ic("radar")}</span>FluidNettest</span>`}<button class="search-pill" data-act="palette">${ic("search")} Search <span class="kbd">Ctrl K</span></button>${side ? "" : `<button class="icon-btn" aria-label="Settings" data-act="go" data-v="settings">${ic("gear")}</button>`}</div>`;
    return `<div class="app" ${dataset}>${side}<div class="main">${bar}${tempBar()}${content}</div>${overlays}</div>`;
  }
  let left, title;
  if (parent || S.route.v === "settings") { left = `<button class="icon-btn" aria-label="Back" data-act="back">${ic("chevronLeft")}</button>`; title = `<span class="ttl">${esc(titleOf())}</span>`; }
  else if (inProject()) { left = `<button class="icon-btn" aria-label="All projects" title="All projects" data-act="allProjects">${ic("chevronLeft")}</button>`; title = `<button class="ttl ttl-btn" data-act="switchSheet" aria-label="Switch project">${esc(proj().name)} ${ic("chevronDown")}</button>`; }
  else { left = `<span class="icon-btn ghost"></span>`; title = `<span class="ttl">FluidNettest</span>`; }
  const gear = `<button class="icon-btn" aria-label="Settings" title="Settings" data-act="openSettings">${ic("gear")}</button>`;
  const right = S.route.v === "projects" ? gear : S.route.v === "settings" ? `<span class="icon-btn ghost"></span>` : `<span class="bar-r"><button class="icon-btn" aria-label="Search" data-act="palette">${ic("search")}</button>${gear}</span>`;
  return `<div class="app" ${dataset}><div class="main">
    <header class="appbar ${S.scrolled ? "scrolled" : ""}">${left}${title}${right}</header>
    ${tempBar()}${content}
    ${inProject() ? `<nav class="tabbar" aria-label="Project sections">${TABS.map(([v, i, l]) => `<button class="tab ${sec === v ? "on" : ""}" ${sec === v ? 'aria-current="page"' : ""} data-act="tab" data-v="${v}"><span class="pill">${ic(i)}${v === "findings" && nOpen ? `<span class="dot-count">${nOpen}</span>` : ""}${busyTab(v) ? '<span class="run-dot" role="img" aria-label="Running"></span>' : ""}</span><span>${l}</span></button>`).join("")}</nav>` : ""}
  </div>${overlays}</div>`;
}
function helpHtml() {
  return `<aside class="mk-help"><h3>Draft 9: scans keep going, and history</h3><ul>
  <li>Open <b>Homelab</b>, start a <b>Scan</b>, then switch to another tab. The scan keeps running, its tab shows a blue dot, and a message with <b>Show</b> appears when it ends. What you typed is still there too. Tools do the same.</li>
  <li><b>History</b> lists every run in the project: from Overview (See all), or the History button on Scan and Tools. Search it, filter it, tap a run to see its saved results, or run it again.</li>
  <li>Each tool lists its own earlier runs under the results.</li>
  <li>A run cut off because the app closed says <b>Stopped</b>.</li></ul>
  <h3 style="margin-top:10px">Draft 8: save all hosts after a scan</h3><ul>
  <li>Open <b>Homelab</b>, then <b>Scan</b>. Pick <b>Lab network</b>, start the scan and confirm it's yours. Six hosts turn up, one of them already saved.</li>
  <li><b>Save all 5 hosts</b> puts the rest in the project in one tap, with their open ports and a login entry each to fill in later. <b>Undo</b> takes them out again, <b>See devices</b> shows them on Overview.</li>
  <li><b>Save</b> next to a host still saves just that one.</li></ul>
  <h3 style="margin-top:10px">Draft 7: Wi‑Fi, and five tabs</h3><ul>
  <li><b>Five tabs</b>: Overview, Scan, Tools, Intel, Findings. Scan is the one tool you use every time, so it keeps a tab.</li>
  <li><b>Tools</b> is grouped by category (Wireless, Traffic, Reachability, Web and TLS, DNS, Passwords, Measure), with chips to jump to one. <b>Packet capture</b> and <b>Wi‑Fi survey</b> are the big tiles at the top of their category.</li>
  <li>Open <b>Birchwood Dental</b> → Tools → <b>Wi‑Fi survey and planning</b>: Nearby, Survey (click the faded Surgery 2 and Office to measure), Plan (Suggest access points) and Report. Its Overview has a Wi‑Fi card.</li>
  <li><b>AR ruler</b> is in Tools → Measure, on its own; the survey and Plan use it too. Saved measurements are listed there.</li>
  <li>Create a finding from a Wi‑Fi issue and it shows up in Findings with the heatmap as evidence.</li>
  <li>Every screen works with the <b>Screen size</b> and <b>Platform</b> switches above.</li></ul>
  <h3 style="margin-top:10px">Draft 6: any window size</h3><ul>
  <li><b>Screen size</b> in the bar above switches between the six shapes: narrow and tall, medium, wide, very wide, short and wide, very short. Or drag the frame's bottom-right corner like a window.</li>
  <li>The layout follows the window, not the device: <b>bottom tabs</b> when narrow and tall, a <b>side rail</b> at medium widths and in short windows, the full <b>sidebar</b> when wide.</li>
  <li>Short windows shrink the bars and headers; very short ones hide decorations first. Everything still scrolls.</li>
  <li>Two panes (Settings, Capture) wherever they fit. Very wide keeps content at a readable width.</li>
  <li>Same features at every size, and switching keeps the screen you're on.</li></ul>
  <h3 style="margin-top:10px">Draft 5</h3><ul>
  <li><b>Add login</b> works: it fills in the device's address, saves, and the Terminal button appears.</li>
  <li><b>Mark as unknown</b> and <b>Forget this device</b> (bottom of a device) clear your name, notes, links and history.</li>
  <li><b>Identity</b> on a device: link another IP, MAC or hostname, and follow it when its IP changes. See desktop-studio.</li>
  <li><b>Monitor in depth</b>: open Basement NAS and tap In depth for uptime, latency, ports, who it talks to, DNS and alert rules.</li>
  <li><b>Settings</b> are grouped into categories with search, and the gear is in the top bar on every screen (sidebar on desktop).</li>
  <li>iPhone now scans and runs tools on the phone. Capture (iPhone) and network access (browser) ask for an Agent, since those platforms don't allow it.</li></ul>
  <h3 style="margin-top:10px">Draft 4</h3><ul>
  <li><b>Name devices and add notes.</b> Open a device and tap Rename or Add a note. Your name shows everywhere, with the hostname kept underneath. Try the unknown device at .77.</li>
  <li><b>Alerts lead somewhere.</b> Tap an alert to open its device or finding, or use its buttons: Check now, Name it, It's mine, How to renew, Snooze.</li></ul>
  <h3 style="margin-top:10px">Draft 3</h3><ul>
  <li><b>Search projects</b> by name, client, IP or range. Filters, sort, pins, and only 12 shown until you ask for all 40.</li>
  <li><b>Quick test</b>: an empty project that isn't saved. Leaving asks whether to keep it.</li></ul>
  <h3 style="margin-top:10px">Draft 2</h3><ul>
  <li>Opens on <b>Projects</b>. Everything lives inside a project.</li>
  <li>Inside a project: 5 tabs, and nothing is more than one tap below a tab.</li>
  <li>Devices and saved logins are one list. Terminal, audit and watching are on each device.</li>
  <li><b>Capture</b> is built in, like Wireshark: filters, decoded layers, hex, follow stream.</li>
  <li>Report, import and notes are in <b>Findings</b>. Settings is one page.</li></ul>
  <h3 style="margin-top:10px">What to try</h3><ol>
  <li>Search projects for <span class="kbd">dental</span> or an IP like <span class="kbd">10.25.0.14</span>. Pin one.</li>
  <li>Start a <b>Quick test</b>, find devices, then go back and keep or discard it.</li>
  <li>Open <b>Homelab</b>. Tap the project name at the top to switch.</li>
  <li><b>Find devices</b>, then tap <b>nas</b>: Terminal, Run audit, Watch.</li>
  <li><b>Scan</b> the router and answer the one-time scope question.</li>
  <li><b>Capture</b>: start, try the Clear text filter, tap packet 9, Follow stream.</li>
  <li>Switch Platform to iPhone: scans and tools run on the phone, capture asks for an Agent. Browser needs an Agent for anything that touches the network.</li>
  <li>Use <b>State</b> to see loading, empty and error.</li></ol>
  <h3 style="margin-top:10px">On Android</h3>
  <p class="small" style="margin:0">Everything here runs on Android without root. Capture uses Android's VPN slot (one VPN at a time). Scans use plain TCP connects. Wi‑Fi scans are paced to Android's limit. Background checks run every 15 minutes without an Agent. Android hides other devices' MAC addresses. Cellular and NFC are Android-only. Each tool says how it works on Android when you pick Android above.</p>
  <h3 style="margin-top:10px">Keys and gestures</h3>
  <span class="kbd">Ctrl K</span> search · <span class="kbd">Esc</span> close or back · <span class="kbd">Alt ←</span> back · <span class="kbd">Alt 1–5</span> tabs. Swipe from the left edge or use Android back.
  <p class="muted small" style="margin:10px 0 0">Made-up data only. This page doesn't scan or capture anything.</p></aside>`;
}


/* ================================================================== Wi-Fi tab
   Merged from mockups/wifi (Draft 1, 21 Dec 2026), so the whole app is in one mockup.
   Nearby networks, site survey heatmaps, predictive planning, issues and reports, plus the AR
   ruler in Tools. Its own state (WS) and its own data-w actions keep it apart from the rest. */
const WIFI_ICONS = {
  wifi: "M4 9.5a11 11 0 0 1 16 0M7 12.8a6.5 6.5 0 0 1 10 0M10 16a2.5 2.5 0 0 1 4 0M12 19v.2",
  layers: "M12 4l8.5 4.5L12 13 3.5 8.5zM3.5 12.5L12 17l8.5-4.5M3.5 16.5L12 21l8.5-4.5",
  radar: "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 7.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM12 12l5.5-5.5",
  packet: "M4 7l8-3.5L20 7v10l-8 3.5L4 17zM4 7l8 3.5L20 7M12 10.5v10",
  grid: "M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z",
  graph: "M6 6.5a2 2 0 1 1 0 .1zM18 5a2 2 0 1 1 0 .1zM12 13a2.5 2.5 0 1 1 0 .1zM5.5 19a2 2 0 1 1 0 .1zM18.5 18.5a2 2 0 1 1 0 .1zM7.5 7.5l3 4M16.5 6.5l-3 5M10 14.5l-3 3.2M14 14.5l3 2.8",
  warning: "M12 4l9 16H3zM12 10v4.5M12 17.3v.2",
  gear: "M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM12 3l1.4 2.3 2.6-.6.6 2.6L19 8.6l-1 2.4 1 2.4-2.4 1.3-.6 2.6-2.6-.6L12 21l-1.4-2.3-2.6.6-.6-2.6L5 15.4l1-2.4-1-2.4 2.4-1.3.6-2.6 2.6.6z",
  heat: "M4 4h16v16H4zM4 12c3-3 5 3 8 0s5 3 8 0M8 4v16M16 4v16",
  plan: "M4 4h16v16H4zM4 11h7M11 4v10M15 20v-6h5",
  list: "M8.5 6.5h11M8.5 12h11M8.5 17.5h11M4.5 6.5h.2M4.5 12h.2M4.5 17.5h.2",
  doc: "M6 3.5h8l4 4v13H6zM14 3.5v4h4M9 12h6M9 15.5h6",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  close: "M6 6l12 12M18 6L6 18",
  check: "M5 12.5l4.5 4.5L19 7.5",
  undo: "M9 6L4.5 10.5 9 15M5 10.5h9a5 5 0 0 1 0 10h-3",
  trash: "M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5",
  cursor: "M6 3.5l12 7.2-5.3 1.3 3.2 5.6-2.2 1.3-3.2-5.6L6.8 17z",
  wall: "M3.5 6h17v12h-17zM3.5 10h17M3.5 14h17M9 6v4M15 6v4M6 10v4M12 10v4M18 10v4M9 14v4M15 14v4",
  ap: "M12 13.5a1.5 1.5 0 1 1 0 .1zM8.5 10a5 5 0 0 1 7 0M6 7.5a8.5 8.5 0 0 1 12 0M12 15v5",
  ruler: "M3.5 15.5l12-12 5 5-12 12zM7 12l2 2M10 9l2 2M13 6l2 2",
  camera: "M4 7.5h3.5L9 5h6l1.5 2.5H20v11H4zM12 10a3 3 0 1 1 0 6 3 3 0 0 1 0-6z",
  image: "M4 5h16v14H4zM4 15l4.5-4.5 4 4 2.5-2.5L20 17M15 9.5a1 1 0 1 1 0 .1z",
  pencil: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  walk: "M13 4.5a1.5 1.5 0 1 1 0 .1zM10 21l2-6 3 3v3M7.5 11l3-3.5 3 1 2 3.5h3M12 15l-1.5-6.5",
  tap: "M9 11V5.5a1.5 1.5 0 0 1 3 0V11M12 10.5a1.5 1.5 0 0 1 3 0V12M15 11.5a1.5 1.5 0 0 1 3 0V16a5 5 0 0 1-5 5h-1.5a5 5 0 0 1-4-2l-2.8-3.7a1.5 1.5 0 0 1 2.3-1.9L9 15",
  speed: "M4.5 17a8.5 8.5 0 1 1 15 0M12 13.5l4-5M12 12.5a1.5 1.5 0 1 1 0 3",
  chart: "M4 20V10M10 20V4M16 20v-7M21.5 20h-19",
  pulse: "M3 12h4l2.5-6 4 12 2.5-6H21",
  share: "M12 15V4M7.5 8.5L12 4l4.5 4.5M5 13v6.5h14V13",
  download: "M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14",
  info: "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 11v5.5M12 7.6v.2",
  shield: "M12 3.5l7.5 3v5.5c0 4.5-3.2 7.6-7.5 8.5-4.3-.9-7.5-4-7.5-8.5V6.5z",
  lock: "M6.5 11h11v9h-11zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  unlock: "M6.5 11h11v9h-11zM8.5 11V8a3.5 3.5 0 0 1 6.8-1.2",
  sparkle: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z",
  search: "M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5L20 20",
  chevronRight: "M9.5 6l6 6-6 6",
  chevronLeft: "M14.5 6l-6 6 6 6",
  compare: "M12 3.5v17M4 6h5v12H4zM15 6h5v12h-5z",
  eye: "M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z",
  pin: "M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11zM12 7.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z",
  stairs: "M4 20h4v-4h4v-4h4V8h4V4",
  area: "M5 5h14v14H5zM5 5l14 14M9 5l10 10M5 9l10 10",
  height: "M12 3.5v17M8.5 7L12 3.5 15.5 7M8.5 17l3.5 3.5 3.5-3.5",
  path: "M5 19l4-8 5 4 5-10",
  folder: "M3.5 7V18a1 1 0 0 0 1 1h15a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1h-8L9.5 5.5H4.5a1 1 0 0 0-1 1z",
  upload: "M12 15V4M7.5 8.5L12 4l4.5 4.5M5 19.5h14",
  refresh: "M19 12a7 7 0 1 1-2.1-5M19 4.5v4h-4",
  terminal: "M3.5 5h17v14h-17zM7 9.5l3 2.5-3 2.5M12.5 15h4.5",
  globe: "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM3.5 12h17M12 3.5c2.6 2.3 3.6 5.3 3.6 8.5s-1 6.2-3.6 8.5c-2.6-2.3-3.6-5.3-3.6-8.5s1-6.2 3.6-8.5z",
  server: "M4 4.5h16v6H4zM4 13.5h16v6H4zM7.5 7.5h.2M7.5 16.5h.2M11 7.5h6M11 16.5h6",
  sliders: "M5 6h9M18 6h1M5 12h3M12 12h7M5 18h11M20 18h-1M14 4v4M8 10v4M16 16v4",
};
for (const [k, v] of Object.entries(WIFI_ICONS)) if (!ICONS[k]) ICONS[k] = v;
const WIFI = (() => {
const isPhone = () => layout() === "phone";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = (v, d = 0) => (Math.round(v * 10 ** d) / 10 ** d).toLocaleString("en-US");
const openIssues = () => ISSUES.filter((i) => !WS.dismissed.includes(i.id) && !WS.findings.includes(i.id));
/* ------------------------------------------------------------------ Made-up site */
// Birchwood Dental, ground floor, 30 m × 18 m. Coordinates in meters.
const W = 30, H = 18;
const MAT = {
  drywall: { name: "Drywall", loss: [2, 3] }, glass: { name: "Glass", loss: [2, 3] }, wood: { name: "Wood door", loss: [3, 4] },
  brick: { name: "Brick", loss: [7, 10] }, outer: { name: "Outer wall (brick)", loss: [8, 11] }, concrete: { name: "Concrete", loss: [11, 15] },
  metal: { name: "Metal", loss: [20, 26] }, lead: { name: "Lead-lined", loss: [30, 36] },
};
const wallsFrom = (list) => list.map(([x1, y1, x2, y2, m]) => ({ x1, y1, x2, y2, m }));
const OUTER = [[0, 0, 30, 0, "outer"], [30, 0, 30, 18, "outer"], [30, 18, 0, 18, "outer"], [0, 18, 0, 0, "outer"]];
const FLOORS = {
  g: {
    name: "Ground floor",
    rooms: [["Reception", 4, 1.1], ["Waiting room", 12, 1.1], ["Surgery 1", 18.5, 1.1], ["Surgery 2", 23.5, 1.1], ["Office", 28, 1.1], ["Hallway", 24.5, 8.7], ["Staff room", 3.5, 11.1], ["Surgery 3", 9.5, 11.1], ["Surgery 4", 14.5, 11.1], ["Records", 20, 11.1], ["X-ray", 26.5, 11.1]],
    walls: wallsFrom([...OUTER,
      [0, 7, 3, 7, "drywall"], [4.2, 7, 10, 7, "drywall"], [11.2, 7, 17, 7, "drywall"], [18.2, 7, 22, 7, "drywall"], [23.2, 7, 27.5, 7, "drywall"], [28.7, 7, 30, 7, "drywall"],
      [8, 0, 8, 7, "glass"], [16, 0, 16, 7, "drywall"], [21, 0, 21, 7, "drywall"], [26, 0, 26, 7, "drywall"],
      [0, 10, 2, 10, "drywall"], [3.2, 10, 8, 10, "drywall"], [9.2, 10, 13, 10, "drywall"], [14.2, 10, 17, 10, "drywall"],
      [17, 10, 19, 10, "concrete"], [20.2, 10, 23, 10, "concrete"], [23, 10, 25, 10, "lead"], [26.2, 10, 30, 10, "lead"],
      [25, 10, 26.2, 10, "wood"], [19, 10, 20.2, 10, "wood"],
      [7, 10, 7, 18, "drywall"], [12, 10, 12, 18, "drywall"], [17, 10, 17, 18, "concrete"], [23, 10, 23, 18, "lead"]]),
  },
  f1: {
    name: "First floor (fit-out)",
    rooms: [["Meeting room", 4, 1.1], ["Open office", 15, 1.1], ["Kitchen", 26, 13.1], ["Server closet", 28, 1.1]],
    walls: wallsFrom([...OUTER, [8, 0, 8, 6, "glass"], [0, 6, 8, 6, "glass"], [22, 12, 22, 18, "drywall"], [22, 12, 30, 12, "drywall"], [26, 0, 26, 4, "brick"], [26, 4, 30, 4, "metal"]]),
  },
};

// Access point models. Made-up vendors; the real app ships a catalog of real models and lets you add your own.
const MODELS = [
  { id: "nim-ax36", name: "Nimbus AX3600 Ceiling", vendor: "Nimbus Networks", std: "Wi‑Fi 6", bands: ["2.4", "5"], tx: { "2.4": 20, 5: 23 }, gain: 4, streams: "2×2 · 4×4", mount: "Ceiling", poe: "PoE+" },
  { id: "nim-be93", name: "Nimbus BE9300 Ceiling", vendor: "Nimbus Networks", std: "Wi‑Fi 7", bands: ["2.4", "5", "6"], tx: { "2.4": 20, 5: 23, 6: 22 }, gain: 5, streams: "2×2 · 2×2 · 2×2", mount: "Ceiling", poe: "PoE+" },
  { id: "lum-6e", name: "Lumen L-AP 6E", vendor: "Lumen Systems", std: "Wi‑Fi 6E", bands: ["2.4", "5", "6"], tx: { "2.4": 19, 5: 22, 6: 21 }, gain: 4, streams: "2×2", mount: "Ceiling", poe: "PoE+" },
  { id: "har-620", name: "Harbor HW-620 Wall plate", vendor: "Harbor Wireless", std: "Wi‑Fi 6", bands: ["2.4", "5"], tx: { "2.4": 18, 5: 20 }, gain: 3, streams: "2×2", mount: "Wall", poe: "PoE" },
  { id: "har-1200", name: "Harbor HW-1200 Outdoor", vendor: "Harbor Wireless", std: "Wi‑Fi 6", bands: ["2.4", "5"], tx: { "2.4": 23, 5: 26 }, gain: 6, streams: "4×4", mount: "Outdoor pole", poe: "PoE++" },
  { id: "pico-x2", name: "Pico Home Mesh X2", vendor: "Pico Home", std: "Wi‑Fi 6", bands: ["2.4", "5"], tx: { "2.4": 20, 5: 22 }, gain: 3, streams: "2×2", mount: "Desk", poe: "Power adapter" },
  { id: "pico-r5", name: "Pico Home Router R5", vendor: "Pico Home", std: "Wi‑Fi 5", bands: ["2.4", "5"], tx: { "2.4": 20, 5: 21 }, gain: 3, streams: "3×3", mount: "Desk", poe: "Power adapter" },
  { id: "bw-ac12", name: "Brightwave BW-AC1200", vendor: "Brightwave", std: "Wi‑Fi 5", bands: ["2.4", "5"], tx: { "2.4": 20, 5: 20 }, gain: 2, streams: "2×2", mount: "Desk (ISP router)", poe: "Power adapter" },
  { id: "ink-pr", name: "Inkjet printer (Wi‑Fi Direct)", vendor: "Sample Printers", std: "Wi‑Fi 4", bands: ["2.4"], tx: { "2.4": 12 }, gain: 0, streams: "1×1", mount: "Device", poe: "—" },
];
const model = (id) => MODELS.find((m) => m.id === id);

// Radios heard on site. kind: mine, neighbor, rogue. added: snapshot it first appears in.
const APS = [
  { id: "ap1", label: "Front desk", x: 4, y: 3.2, model: "nim-ax36", kind: "mine", ch: { "2.4": 6, 5: 36 }, width: { "2.4": 20, 5: 80 }, since: "before", wps: true },
  { id: "ap2", label: "Hallway", x: 15, y: 8.5, model: "nim-ax36", kind: "mine", ch: { "2.4": 1, 5: 149 }, width: { "2.4": 20, 5: 80 }, since: "before" },
  { id: "ap3", label: "Office", x: 28, y: 3.2, model: "nim-ax36", kind: "mine", ch: { "2.4": 6, 5: 100 }, width: { "2.4": 20, 5: 80 }, since: "after" },
  { id: "nb1", label: "Harbor Bakery (next door)", x: -6, y: 12, model: "bw-ac12", kind: "neighbor", ch: { "2.4": 6, 5: 36 }, width: { "2.4": 20, 5: 80 }, since: "before", extra: 4 },
  { id: "nb2", label: "Upstairs tenant", x: 21, y: 9, model: "pico-x2", kind: "neighbor", ch: { "2.4": 11, 5: 149 }, width: { "2.4": 20, 5: 80 }, since: "before", extra: 14 },
  { id: "pr1", label: "Printer", x: 10.5, y: 1, model: "ink-pr", kind: "neighbor", ch: { "2.4": 6 }, width: { "2.4": 20 }, since: "before" },
  { id: "rg1", label: "Unknown device", x: 12.5, y: 5.5, model: null, kind: "rogue", ch: { "2.4": 11 }, width: { "2.4": 20 }, since: "after", tx: 15 },
];
const ap = (id) => APS.find((a) => a.id === id);
// One row per network (SSID) a radio broadcasts on a band.
const SSIDS = { ap1: ["Birchwood-Staff", "Birchwood-Guest"], ap2: ["Birchwood-Staff", "Birchwood-Guest"], ap3: ["Birchwood-Staff", "Birchwood-Guest"], nb1: ["HarborBakery"], nb2: ["Upstairs-5"], pr1: ["DIRECT-7Q-Inkjet"], rg1: ["Birchwood-Staff"] };
const SEC = { "Birchwood-Staff": "WPA3 / WPA2 Personal (PMF)", "Birchwood-Guest": "WPA2 Personal (TKIP allowed)", HarborBakery: "WPA2 Personal", "Upstairs-5": "WPA3 Personal", "DIRECT-7Q-Inkjet": "WPA2 Personal" };
let BSS = [];
APS.forEach((a, ai) => Object.keys(a.ch).forEach((band) => SSIDS[a.id].forEach((ssid, si) => {
  const rogue = a.kind === "rogue";
  BSS.push({
    id: `${a.id}-${band}-${si}`, ap: a.id, band, ssid, ch: a.ch[band], width: a.width[band],
    sec: rogue ? "Open (no password)" : SEC[ssid], std: a.model ? model(a.model).std : "Wi‑Fi 4",
    bssid: rogue ? `9e:21:4b:0c:7d:${(10 + si).toString(16)}` : `${["a4:3f:68", "a4:3f:68", "a4:3f:68", "3c:84:6a", "70:1b:fb", "f4:39:09"][ai]}:${(16 + ai).toString(16)}:${band === "5" ? "8" : "2"}${si}:${(40 + ai * 7).toString(16)}`,
  });
})));

const BUILD = { name: "Birchwood Dental", client: "Birchwood Dental", address: "4 Sample Lane" };

/* ------------------------------------------------------------------ Radio model */
// Log-distance path loss plus wall losses. The real app uses measured data for surveys and this
// kind of model (with each model's antenna pattern) for planning.
function crosses(ax, ay, bx, by, w) {
  const d = (bx - ax) * (w.y2 - w.y1) - (by - ay) * (w.x2 - w.x1);
  if (Math.abs(d) < 1e-9) return false;
  const t = ((w.x1 - ax) * (w.y2 - w.y1) - (w.y1 - ay) * (w.x2 - w.x1)) / d;
  const u = ((w.x1 - ax) * (by - ay) - (w.y1 - ay) * (bx - ax)) / d;
  return t > 0 && t < 1 && u >= 0 && u <= 1;
}
function rssiFrom(a, band, x, y, walls) {
  const m = a.model ? model(a.model) : null;
  const tx = (a.tx ?? m?.tx[band] ?? 18) + (m?.gain ?? 2);
  const d = Math.max(1, Math.hypot(x - a.x, y - a.y, 2));
  const pl = (band === "2.4" ? 40 : band === "5" ? 46.4 : 47.5) + 30 * Math.log10(d);
  let wl = a.extra || 0;
  const bi = band === "2.4" ? 0 : 1;
  for (const w of walls) if (crosses(a.x, a.y, x, y, w)) wl += MAT[w.m].loss[bi];
  return tx - pl - wl - 8; // 8 dB for the phone's small antenna and the body holding it
}
function noiseAt(x, y, band) {
  const base = band === "2.4" ? -93 : -96;
  if (band !== "2.4") return base;
  return base + 16 * Math.exp(-((x - 3) ** 2 + (y - 15.5) ** 2) / 10); // microwave in the staff room
}
const overlap = (a, b) => (a.band !== b.band ? false : a.band === "2.4" ? Math.abs(a.ch - b.ch) < 5 : Math.abs(a.ch - b.ch) < (a.width >= 80 ? 16 : 8));
const hash = (x, y, k = 0) => { const s = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };

// Everything a measurement holds at one spot: one RSSI per radio and band.
function sample(x, y, aps, walls, jitter) {
  const r = {};
  for (const b of BSS) {
    const a = aps.find((q) => q.id === b.ap);
    if (!a) continue;
    let v = rssiFrom(a, b.band, x, y, walls) - (b.ssid.endsWith("Guest") ? 0.5 : 0);
    if (jitter) v += (hash(x, y, b.id.length + b.band.length) - 0.5) * 4;
    r[b.id] = v;
  }
  return r;
}
const RATE5 = [[35, 1201], [31, 961], [28, 721], [25, 576], [22, 432], [18, 288], [14, 173], [10, 86], [6, 29], [3, 8]];
function metrics(rs, x, y, net, band, platformLimit) {
  const pick = BSS.filter((b) => rs[b.id] != null && (net === "*" || b.ssid === net) && (band === "all" || b.band === band));
  // Band steering: devices prefer 5 and 6 GHz unless 2.4 GHz is much stronger.
  const pref = (b) => rs[b.id] + (b.band === "2.4" ? 0 : 10);
  pick.sort((a, b) => pref(b) - pref(a));
  const best = pick[0];
  const signal = best ? rs[best.id] : -100;
  const secondB = pick.find((b) => best && b.ap !== best.ap);
  const second = secondB ? rs[secondB.id] : -100;
  const noise = noiseAt(x, y, best ? best.band : "5");
  const snr = signal - noise;
  let ip = 0;
  if (best) BSS.forEach((b) => { if (rs[b.id] != null && b.ap !== best.ap && overlap(b, best) && !b.ssid.endsWith("Guest")) ip += 10 ** (rs[b.id] / 10); });
  const sir = ip ? clamp(signal - 10 * Math.log10(ip), -10, 45) : 45;
  const heard = new Set(BSS.filter((b) => rs[b.id] != null && rs[b.id] >= -80).map((b) => b.ap)).size;
  const bset = ["2.4", "5", "6"].filter((bd) => BSS.some((b) => rs[b.id] != null && (net === "*" || b.ssid === net) && b.band === bd && rs[b.id] >= -72));
  const bands = bset.length === 0 ? "None" : bset.join(" + ") + " GHz";
  const std = signal < -82 || !best ? "None" : best.std;
  let rate = 6;
  for (const [s, r] of RATE5) if (Math.min(snr, sir + 8) >= s) { rate = r; break; }
  if (best && best.band === "2.4") rate = Math.round(rate * 0.24);
  const dead = signal < -86;
  const down = dead ? 0 : Math.min(rate * 0.62, 940) * (sir < 8 ? 0.55 : 1);
  return {
    best, signal, second, noise, snr, sir, heard, bands, std, rate: dead ? 0 : rate,
    down, up: down * 0.78, latency: dead ? 50 : 2.5 + Math.max(0, 22 - snr) * 1.4 + (sir < 8 ? 9 : 0),
    jitter: dead ? 15 : 0.8 + Math.max(0, 22 - snr) * 0.45, loss: dead ? 20 : Math.max(0, 12 - snr) * 0.9 + (sir < 5 ? 2 : 0),
  };
}

/* ------------------------------------------------------------------ Visualizations */
const VIZ = [
  { id: "signal", g: "Coverage", name: "Signal strength", unit: "dBm", lo: -90, hi: -30, good: -67, help: "Strongest access point of the network at each spot. −67 dBm or better is good for calls and video." },
  { id: "second", g: "Coverage", name: "Backup signal (roaming)", unit: "dBm", lo: -90, hi: -40, good: -75, help: "Second-strongest access point. Good backup signal means devices can move without dropping." },
  { id: "snr", g: "Coverage", name: "Signal to noise", unit: "dB", lo: 0, hi: 50, good: 25, help: "How far the signal stands above background noise. 25 dB or more is good." },
  { id: "noise", g: "Coverage", name: "Noise", unit: "dBm", lo: -100, hi: -70, good: -85, lower: true, help: "Background radio noise. Microwaves, cameras and old cordless phones raise it on 2.4 GHz." },
  { id: "sir", g: "Coverage", name: "Interference", unit: "dB", lo: -5, hi: 40, good: 15, help: "Signal against other radios on the same channel (yours and neighbors'). Low means devices wait their turn." },
  { id: "heard", g: "Coverage", name: "Access points heard", unit: "", lo: 0, hi: 8, neutral: true, help: "How many access points (any network) are above −80 dBm. Many means a crowded channel plan." },
  { id: "bands", g: "Coverage", name: "Bands", cat: ["2.4 + 5 GHz", "5 GHz", "2.4 GHz", "None"], help: "Which bands of the network reach each spot at −72 dBm or better." },
  { id: "std", g: "Coverage", name: "Wi‑Fi standard", cat: ["Wi‑Fi 7", "Wi‑Fi 6E", "Wi‑Fi 6", "Wi‑Fi 5", "Wi‑Fi 4", "None"], help: "Standard of the access point you'd connect to at each spot." },
  { id: "rate", g: "Speed", name: "Link rate", unit: "Mbps", lo: 0, hi: 1200, good: 300, active: false, help: "The rate the Wi‑Fi link would run at, from the signal and noise." },
  { id: "down", g: "Speed", name: "Download", unit: "Mbps", lo: 0, hi: 700, good: 150, active: true, help: "Measured download to your Agent (iperf3) or a speed test server." },
  { id: "up", g: "Speed", name: "Upload", unit: "Mbps", lo: 0, hi: 550, good: 100, active: true, help: "Measured upload." },
  { id: "latency", g: "Speed", name: "Latency", unit: "ms", lo: 0, hi: 50, good: 20, lower: true, active: true, help: "Round trip to the gateway or Agent." },
  { id: "jitter", g: "Speed", name: "Jitter", unit: "ms", lo: 0, hi: 15, good: 5, lower: true, active: true, help: "How much latency varies. Over 5 ms hurts calls." },
  { id: "loss", g: "Speed", name: "Packet loss", unit: "%", lo: 0, hi: 15, good: 1, lower: true, active: true, help: "Share of test packets lost." },
];
const viz = (id) => VIZ.find((v) => v.id === id);
const PLAN_VIZ = ["signal", "second", "sir", "heard", "bands", "std", "rate"];
const IOS_OK = ["down", "up", "latency", "jitter", "loss"];
const CAT_COL = { "2.4 + 5 GHz": "#1b998b", "2.4 + 5 + 6 GHz": "#1b998b", "5 + 6 GHz": "#2e86de", "5 GHz": "#2e86de", "2.4 GHz": "#f7a541", "Wi‑Fi 7": "#5b3cc4", "Wi‑Fi 6E": "#2e86de", "Wi‑Fi 6": "#1b998b", "Wi‑Fi 5": "#f7a541", "Wi‑Fi 4": "#d7263d", None: "#d7263d" };
const RAMP = [[215, 38, 61], [244, 96, 54], [247, 197, 72], [123, 201, 111], [27, 153, 139]];
const RAMP_CB = [[68, 1, 84], [59, 82, 139], [33, 145, 140], [94, 201, 98], [253, 231, 37]];
const RAMP_N = [[222, 235, 247], [158, 202, 225], [66, 146, 198], [33, 113, 181], [8, 48, 107]];
const DIV = [[215, 38, 61], [244, 165, 130], [240, 240, 240], [146, 197, 222], [33, 102, 172]];
function rampAt(stops, t) {
  t = (Number.isFinite(t) ? clamp(t, 0, 1) : 0) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(t)), f = t - i;
  return stops[i].map((c, k) => Math.round(c + (stops[i + 1][k] - c) * f));
}
const hex2 = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function colorFor(v, value) {
  if (v.cat) return hex2(CAT_COL[value] || "#8e8e93");
  let t = (value - v.lo) / (v.hi - v.lo);
  if (v.lower) t = 1 - t;
  return rampAt(v.neutral ? RAMP_N : WS.cb ? RAMP_CB : RAMP, t);
}
const meets = (v, val) => (v.cat ? val !== "None" : v.neutral ? true : v.lower ? val <= WS.thr[v.id] : val >= WS.thr[v.id]);
const rampCss = (v) => `linear-gradient(90deg, ${[0, .25, .5, .75, 1].map((t) => `rgb(${rampAt(v.neutral ? RAMP_N : WS.cb ? RAMP_CB : RAMP, v.lower ? 1 - t : t).join(",")})`).join(",")})`;
const fmtV = (v, val) => (v.cat ? val : `${fmt(val, v.unit === "Mbps" && val < 10 ? 1 : v.unit === "%" || v.unit === "ms" ? 1 : 0)}${v.unit ? " " + v.unit : ""}`);

/* ------------------------------------------------------------------ Survey data */
// Points walked on 12 Dec (before the Office AP) and today. Today's walk skipped Surgery 2 and the Office.
function walkPoints() {
  const pts = [];
  const addRoom = (x0, y0, x1, y1, nx, ny) => { for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) pts.push({ x: x0 + (x1 - x0) * (i + .5) / nx + (hash(i, j, x0) - .5) * .8, y: y0 + (y1 - y0) * (j + .5) / ny + (hash(j, i, y0) - .5) * .8 }); };
  addRoom(0, 0, 8, 7, 2, 2); addRoom(8, 0, 16, 7, 2, 2); addRoom(16, 0, 21, 7, 1, 2); addRoom(21, 0, 26, 7, 1, 2); addRoom(26, 0, 30, 7, 1, 2);
  for (let x = 1.5; x < 30; x += 2.6) pts.push({ x, y: 8.5 + (hash(x, 1) - .5) * .6 });
  addRoom(0, 10, 7, 18, 2, 2); addRoom(7, 10, 12, 18, 1, 2); addRoom(12, 10, 17, 18, 1, 2); addRoom(17, 10, 23, 18, 2, 2); addRoom(23, 10, 30, 18, 2, 2);
  return pts;
}
const ALL_PTS = walkPoints();
const mkSnap = (id, name, date, pts) => ({ id, name, date, pts: pts.map((p, i) => ({ ...p, n: i + 1, t: id })) });
const SNAPS0 = () => ({
  before: mkSnap("before", "Before", "12 Dec", ALL_PTS),
  after: mkSnap("after", "Today", "21 Dec", ALL_PTS.filter((p) => !(p.y < 7 && p.x > 21))),
});
const apsFor = (snap) => APS.filter((a) => snap === "after" || a.since === "before");
const ptCache = new Map();
function ptSample(p) {
  const k = `${p.t}:${p.x.toFixed(2)}:${p.y.toFixed(2)}`;
  if (!ptCache.has(k)) ptCache.set(k, sample(p.x, p.y, apsFor(p.t), FLOORS.g.walls, true));
  return ptCache.get(k);
}
const ptMetrics = (p) => metrics(ptSample(p), p.x, p.y, WS.net, WS.band);

/* ------------------------------------------------------------------ Issues */
const ISSUES = [
  { id: "rogue", sev: "high", title: "A device is copying the staff network's name, with no password", where: "Waiting room", x: 12.5, y: 5.5, r: 2.2, viz: "signal", fix: "Find it with Nearby (signal rises as you get closer) and remove it. Turn on rogue detection on your access points.", what: "“Birchwood-Staff” on 2.4 GHz channel 11 from an unknown vendor with a randomized MAC. Phones that saved the network may join it automatically." },
  { id: "dead", sev: "low", title: "No usable Wi‑Fi in the X-ray room", where: "X-ray", x: 26.5, y: 14, r: 3, viz: "signal", fix: "The walls are lead-lined. Put an access point inside the room (see Plan), or run a cable to the imaging PC.", what: "Signal drops to about −88 dBm behind the lead-lined walls. 0% of the room meets −67 dBm." },
  { id: "cochan", sev: "low", title: "Two of your access points share 2.4 GHz channel 6", where: "Hallway and Reception", x: 15, y: 5, r: 3.5, viz: "sir", fix: "Move Office to channel 11 (the bakery next door is on 6 too). Use only 1, 6 and 11 on 2.4 GHz.", what: "Front desk and Office both use channel 6 and hear each other in the hallway, so they take turns to talk." },
  { id: "noise", sev: "info", title: "High 2.4 GHz noise in the staff room", where: "Staff room", x: 3, y: 15.5, r: 2.4, viz: "noise", fix: "Probably the microwave. Devices there should use 5 GHz; nothing to change if they already do.", what: "Noise rises to about −78 dBm near the kitchen counter, around 15 dB above the rest of the floor." },
  { id: "tkip", sev: "medium", title: "Guest network still allows WPA2 with TKIP", where: "Every access point", x: null, viz: null, fix: "Set the guest network to WPA2/WPA3 with AES (CCMP) only.", what: "TKIP is deprecated and slows every device on the network to old Wi‑Fi speeds." },
  { id: "wps", sev: "low", title: "WPS is on at the Front desk access point", where: "Reception", x: 4, y: 3.2, r: 1.2, viz: null, fix: "Turn off WPS. It's rarely needed and PIN mode can be brute-forced.", what: "The beacon advertises WPS (push button and PIN)." },
];
const SEV_ORDER = { high: 0, medium: 1, low: 2, info: 3 };

/* ------------------------------------------------------------------ State */
const WS = {
  theme: "light", platform: "android", force: "live", size: "wide", fw: 1280, fh: 800, mkOpen: false, cb: false,
  tab: "wifi", seg: "survey", floor: null, snap: "after", compare: false, viz: "signal", net: "Birchwood-Staff", band: "all",
  thr: Object.fromEntries(VIZ.filter((v) => !v.cat).map((v) => [v.id, v.good ?? 0])), onlyBad: false, showAps: true, showPts: true,
  mode: "tap", walk: null, measuring: null, selPt: null, pane: "spot", sheet: null, wiz: null, issueSel: null, dismissed: [], findings: [],
  snaps: SNAPS0(), nsel: "ap1-5-0", nview: "list", nband: "all", nmine: false, nq: "", hist: {}, here: { x: 6, y: 8.5 }, speed: null,
  plan: null, pfloor: "g", tool: "select", mat: "drywall", pviz: "signal", pband: "5", target: -67, psel: null, libSel: "nim-ax36", planVer: 0, people: 40,
  ar: null, measures: [{ id: 1, label: "Hallway width", v: 3.02, kind: "Distance", when: "Today 10:14" }, { id: 2, label: "Waiting room door to window", v: 7.86, kind: "Distance", when: "Today 10:16" }],
  units: "m", report: { fmt: "pdf", vizs: ["signal", "snr", "sir", "down"], bands: true, issues: true, aps: true, plan: true, raw: false, project: true }, reportState: null,
  toasts: [], newSurvey: false, scaleSet: true, zoom: 1,
};
function initPlan() {
  WS.plan = {
    g: { aps: APS.filter((a) => a.kind === "mine").map((a) => ({ id: a.id, label: a.label, x: a.x, y: a.y, model: a.model, ch: { ...a.ch }, width: { ...a.width } })), walls: FLOORS.g.walls.map((w) => ({ ...w })) },
    f1: { aps: [], walls: FLOORS.f1.walls.map((w) => ({ ...w })) },
  };
}
initPlan();


/* ------------------------------------------------------------------ Heatmaps */
const GW = 120, GH = 72;
const heatCache = new Map();
// Survey: interpolate measured points (inverse distance), fading out far from any point.
function surveyGrid(snapId) {
  const pts = WS.snaps[snapId].pts;
  const v = viz(WS.viz);
  const vals = pts.map((p) => ptMetrics(p)[WS.viz]);
  if (!pts.length) return Array.from({ length: GW * GH }, () => ({ val: v.cat ? "None" : v.lo, conf: 0 }));
  const out = new Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const x = (i + .5) * W / GW, y = (j + .5) * H / GH;
    let sw = 0, sv = 0, dmin = 1e9, near = null;
    for (let k = 0; k < pts.length; k++) {
      const d2 = (pts[k].x - x) ** 2 + (pts[k].y - y) ** 2 + .05;
      if (d2 < dmin) { dmin = d2; near = vals[k]; }
      if (!v.cat) { const w = 1 / (d2 * d2); sw += w; sv += w * vals[k]; }
    }
    out[j * GW + i] = { val: v.cat ? near : sv / sw, conf: clamp(1 - (Math.sqrt(dmin) - 3) / 2.5, 0, 1) };
  }
  return out;
}
// Planning: predict from the plan's access points and walls.
function planGrid(fl, vid, band) {
  const P = WS.plan[fl];
  const aps = P.aps.map((a) => ({ ...a, kind: "mine" }));
  const out = new Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const x = (i + .5) * W / GW, y = (j + .5) * H / GH;
    const rs = {};
    aps.forEach((a) => Object.keys(a.ch).forEach((bd) => { if (band === "all" || bd === band) rs[`${a.id}|${bd}`] = rssiFrom(a, bd, x, y, P.walls); }));
    out[j * GW + i] = { val: planMetric(rs, aps, vid, x, y), conf: 1 };
  }
  return out;
}
function planMetric(rs, aps, vid, x, y) {
  const ent = Object.entries(rs).sort((a, b) => b[1] + (b[0].endsWith("|2.4") ? 0 : 10) - a[1] - (a[0].endsWith("|2.4") ? 0 : 10));
  if (!ent.length) return vid === "bands" || vid === "std" ? "None" : vid === "heard" ? 0 : vid === "rate" ? 0 : -100;
  const [bk, sig] = ent[0];
  const [bid, bband] = bk.split("|");
  const bap = aps.find((a) => a.id === bid);
  if (vid === "signal") return sig;
  if (vid === "second") { const s = ent.find(([k]) => k.split("|")[0] !== bid); return s ? s[1] : -100; }
  if (vid === "heard") return new Set(ent.filter(([, v]) => v >= -80).map(([k]) => k.split("|")[0])).size;
  if (vid === "bands") { const b = ["2.4", "5", "6"].filter((bd) => ent.some(([k, v]) => k.endsWith("|" + bd) && v >= -72)); return b.length ? b.join(" + ") + " GHz" : "None"; }
  if (vid === "std") return sig < -82 ? "None" : model(bap.model).std;
  let ip = 0;
  ent.forEach(([k, v]) => { const [id, bd] = k.split("|"); const o = aps.find((a) => a.id === id); if (id !== bid && bd === bband && overlap({ band: bd, ch: o.ch[bd], width: o.width[bd] }, { band: bband, ch: bap.ch[bband], width: bap.width[bband] })) ip += 10 ** (v / 10); });
  const sir = ip ? clamp(sig - 10 * Math.log10(ip), -10, 45) : 45;
  if (vid === "sir") return sir;
  const snr = sig - noiseAt(x, y, bband);
  let rate = 6;
  for (const [s, r] of RATE5) if (Math.min(snr, sir + 8) >= s) { rate = r; break; }
  return bband === "2.4" ? Math.round(rate * .24) : sig < -86 ? 0 : rate;
}
function heatKey(kind) {
  if (kind === "plan") return `plan|${WS.pfloor}|${WS.pviz}|${WS.pband}|${WS.planVer}|${WS.cb}|${WS.onlyBad}|${WS.thr[WS.pviz]}`;
  return `survey|${WS.snap}|${WS.compare}|${WS.viz}|${WS.net}|${WS.band}|${WS.cb}|${WS.onlyBad}|${WS.thr[WS.viz]}|${WS.snaps.after.pts.length}|${WS.snaps.before.pts.length}`;
}
function heatImage(kind) {
  const key = heatKey(kind);
  if (heatCache.has(key)) return heatCache.get(key);
  const c = document.createElement("canvas"); c.width = GW; c.height = GH;
  const ctx = c.getContext("2d"), img = ctx.createImageData(GW, GH);
  let ok = 0, tot = 0;
  if (kind === "plan") {
    const v = viz(WS.pviz), g = planGrid(WS.pfloor, WS.pviz, WS.pband);
    g.forEach((c2, k) => { const m = meets(v, c2.val); tot++; if (m) ok++; const col = colorFor(v, c2.val); const a = WS.onlyBad && m ? 0 : 160; img.data.set([...col, a], k * 4); });
  } else if (WS.compare) {
    const v = viz(WS.viz), a = surveyGrid("after"), b = surveyGrid("before");
    a.forEach((c2, k) => { const d = v.cat ? 0 : (c2.val - b[k].val) * (v.lower ? -1 : 1); const col = rampAt(DIV, .5 + d / 30); img.data.set([...col, 175 * Math.min(c2.conf, b[k].conf)], k * 4); });
  } else {
    const v = viz(WS.viz), g = surveyGrid(WS.snap);
    g.forEach((c2, k) => { if (c2.conf > .3) { tot++; if (meets(v, c2.val)) ok++; } const m = meets(v, c2.val); const col = colorFor(v, c2.val); img.data.set([...col, (WS.onlyBad && m ? 0 : 165) * c2.conf], k * 4); });
  }
  ctx.putImageData(img, 0, 0);
  const res = { canvas: c, pct: tot ? Math.round(100 * ok / tot) : 0 };
  if (heatCache.size > 60) heatCache.clear();
  heatCache.set(key, res);
  return res;
}
function drawCanvases() {
  document.querySelectorAll("canvas[data-heat]").forEach((cv) => {
    const kind = cv.dataset.heat;
    const r = cv.getBoundingClientRect();
    cv.width = Math.max(60, Math.round(r.width / (r.width > 400 ? 1.5 : 1)));
    cv.height = Math.round(cv.width * H / W);
    const ctx = cv.getContext("2d");
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    if (kind === "thumb-plan") { const saved = [WS.pviz, WS.pband]; ctx.drawImage(heatImage("plan").canvas, 0, 0, cv.width, cv.height); [WS.pviz, WS.pband] = saved; }
    else if (kind.startsWith("thumb-")) {
      const saved = [WS.viz, WS.compare, WS.snap]; WS.viz = kind.slice(6); WS.compare = false; WS.snap = "after";
      ctx.drawImage(heatImage("survey").canvas, 0, 0, cv.width, cv.height);
      [WS.viz, WS.compare, WS.snap] = saved;
    } else ctx.drawImage(heatImage(kind).canvas, 0, 0, cv.width, cv.height);
    if (cv.dataset.outline) { ctx.strokeStyle = "rgba(60,60,67,.5)"; ctx.lineWidth = 1; const sx = cv.width / W, sy = cv.height / H; FLOORS.g.walls.forEach((w) => { ctx.beginPath(); ctx.moveTo(w.x1 * sx, w.y1 * sy); ctx.lineTo(w.x2 * sx, w.y2 * sy); ctx.stroke(); }); }
  });
}

/* ------------------------------------------------------------------ Floor plan drawing */
function planSvg(o) {
  const fl = FLOORS[o.floor];
  const walls = o.walls || fl.walls;
  const rooms = fl.rooms.map(([n, x, y]) => `<text class="rlbl" x="${x}" y="${y}">${esc(n)}</text>`).join("");
  const ws = walls.map((w, i) => `<line class="wall m-${w.m} ${o.wsel === i ? "sel" : ""}" data-wall="${i}" x1="${w.x1}" y1="${w.y1}" x2="${w.x2}" y2="${w.y2}"/>`).join("");
  let extra = "";
  if (o.path && o.pts?.length > 1) extra += `<polyline class="path" points="${o.pts.map((p) => `${p.x},${p.y}`).join(" ")}"/>`;
  if (o.issues) extra += o.issues.map((s) => `<g class="issue" data-w="issue" data-i="${s.id}"><circle cx="${s.x}" cy="${s.y}" r="${s.r}"/><text x="${s.x}" y="${s.y - s.r - .2}">${esc(s.where)}</text></g>`).join("");
  if (o.pts && o.showPts) extra += o.pts.map((p) => `<circle class="pt ${o.sel === p.n ? "sel" : ""} ${p.fresh ? "new" : ""}" data-pt="${p.n}" cx="${p.x}" cy="${p.y}" r="${o.sel === p.n ? .32 : .2}"/>`).join("");
  if (o.aps) extra += o.aps.map((a) => `<g class="ap ${a.kind || "mine"} ${o.asel === a.id ? "sel" : ""}" data-ap="${a.id}" transform="translate(${a.x},${a.y})"><circle r=".55"/><path d="M-.25 .05a.36 .36 0 0 1 .5 0M-.42-.15a.6 .6 0 0 1 .84 0M0 .25v.01"/><text y="1.15">${esc(a.label)}</text></g>`).join("");
  if (o.walkLine) extra += `<polyline class="path" style="stroke:var(--accent);opacity:1;stroke-width:.09" points="${o.walkLine.map((p) => `${p.x},${p.y}`).join(" ")}"/>`;
  if (o.me) extra += `<circle class="me-ring" cx="${o.me.x}" cy="${o.me.y}" r=".7"/><circle class="me" cx="${o.me.x}" cy="${o.me.y}" r=".3"/>`;
  if (o.ruler) { const r = o.ruler, d = Math.hypot(r.x2 - r.x1, r.y2 - r.y1); extra += `<g class="ruler"><line x1="${r.x1}" y1="${r.y1}" x2="${r.x2}" y2="${r.y2}"/><circle cx="${r.x1}" cy="${r.y1}" r=".12" fill="var(--accent)"/><circle cx="${r.x2}" cy="${r.y2}" r=".12" fill="var(--accent)"/><text x="${(r.x1 + r.x2) / 2}" y="${(r.y1 + r.y2) / 2 - .3}">${lenTxt(d)}</text></g>`; }
  if (o.draft) extra += `<line class="wall m-${WS.mat} new" x1="${o.draft.x1}" y1="${o.draft.y1}" x2="${o.draft.x2}" y2="${o.draft.y2}"/>`;
  const scale = `<g class="scalebar" transform="translate(${W - 5.6},${H - .6})"><line x1="0" y1="0" x2="5" y2="0"/><line x1="0" y1="-.15" x2="0" y2=".15"/><line x1="5" y1="-.15" x2="5" y2=".15"/><text x="2.5" y="-.25" text-anchor="middle">${WS.units === "m" ? "5 m" : "16 ft"}</text></g>`;
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${rooms}${ws}${extra}${scale}</svg>`;
}
const lenTxt = (m) => (WS.units === "m" ? `${fmt(m, 2)} m` : `${fmt(m * 3.28084, 1)} ft`);

/* ------------------------------------------------------------------ Wi-Fi tab */
const SEGS = [["nearby", "list", "Nearby"], ["survey", "heat", "Survey"], ["plan", "plan", "Plan"], ["report", "doc", "Report"]];
function wifiHtml() {
  const segs = `<div class="wseg"><div class="seg-tabs" role="tablist">${SEGS.map(([id, icon, l], i) => `<button class="${WS.seg === id ? "on" : ""}" data-w="seg" data-s="${id}" title="${l} (${i + 1})">${ic(icon)}${l}</button>`).join("")}</div>
    ${isPhone() ? "" : `<span class="muted small hide-phone">${WS.seg === "nearby" ? "Networks around you, live" : WS.seg === "survey" ? "Walk the site and measure" : WS.seg === "plan" ? "Design coverage before installing" : "Share what you found"}</span>`}</div>`;
  if (S.force === "loading") return segs + `<div class="content"><div class="page">${[1, 2, 3, 4, 5].map(() => `<div class="card" style="display:flex;flex-direction:column;gap:8px"><div class="skel" style="width:40%"></div><div class="skel" style="width:75%"></div></div>`).join("")}</div></div>`;
  if (S.force === "error" && (WS.seg === "nearby" || WS.seg === "survey")) return segs + errorHtml();
  return segs + ({ nearby: nearbyHtml, survey: surveyHtml, plan: planHtml, report: reportHtml })[WS.seg]();
}
function errorHtml() {
  const p = S.platform;
  const msg = p === "android" ? ["Wi‑Fi scanning needs Location", "Android only shares nearby networks with apps that have the Location permission while the app is open. FluidNettest doesn't record where you are.", "Allow Location"]
    : p === "desktop" ? ["Wi‑Fi is turned off", "Turn Wi‑Fi on to see networks and measure. On a Mac, FluidNettest also needs Location Services to read network names.", "Turn on Wi‑Fi"]
    : p === "ios" ? ["Speed tests need your Agent or the internet", "FluidNettest couldn't reach agent.birchwood-dental.example or a speed test server.", "Try again"]
    : ["Couldn't reach your Agent", "The browser can't scan Wi‑Fi itself, so it uses your Agent. It didn't answer.", "Try again"];
  return `<div class="content"><div class="page"><div class="empty"><div class="big" style="color:var(--red)">${ic("warning")}</div><strong>${msg[0]}</strong>${msg[1]}<div class="row-btns" style="justify-content:center"><button class="btn primary" data-w="mk" data-k="force" data-t="live">${msg[2]}</button><button class="btn" data-w="seg" data-s="plan">Plan without measuring</button></div></div></div></div>`;
}

/* ---------- Nearby */
function liveRssi(b) {
  const h = WS.hist[b.id];
  return h ? h[h.length - 1] : null;
}
function tickNearby() {
  const rs = sample(WS.here.x, WS.here.y, APS, FLOORS.g.walls, false);
  BSS.forEach((b) => { const v = rs[b.id] + (Math.random() - .5) * 5; const h = (WS.hist[b.id] ||= []); h.push(Math.round(v)); if (h.length > 40) h.shift(); });
}
for (let i = 0; i < 40; i++) tickNearby();
const sigCol = (v) => (v >= -60 ? "var(--green)" : v >= -70 ? "#b8a40b" : v >= -80 ? "var(--orange)" : "var(--red)");
function nearbyList() {
  const q = WS.nq.toLowerCase();
  return BSS.filter((b) => (WS.nband === "all" || b.band === WS.nband) && (!WS.nmine || ap(b.ap).kind === "mine") && (!q || b.ssid.toLowerCase().includes(q) || b.bssid.includes(q) || (ap(b.ap).model && model(ap(b.ap).model).name.toLowerCase().includes(q))))
    .filter((b) => liveRssi(b) > -92).sort((a, b) => liveRssi(b) - liveRssi(a));
}
function kindTag(a) { return a.kind === "mine" ? `<span class="tag mine">Yours</span>` : a.kind === "rogue" ? `<span class="tag bad">Rogue?</span>` : `<span class="tag">Neighbor</span>`; }
function nearbyHtml() {
  if (S.platform === "ios") return `<div class="content"><div class="page"><div class="card note warn">${ic("info")}<div class="small"><b>iPhone and iPad don't let apps list nearby Wi‑Fi networks or read their signal.</b> Here you get the network you're on and speed tests. To see every network, use Nearby on an Android phone, a Mac, Windows or Linux, or <button class="link" data-w="mk" data-k="platform" data-t="browser">scan from your Agent</button>.</div></div>
    <div class="card flush"><div class="kv"><span class="k">Connected to</span><span class="v">Birchwood-Staff<span class="sub">Signal isn't available on iPhone</span></span></div><div class="kv"><span class="k">Security</span><span class="v">WPA3 Personal</span></div><div class="kv"><span class="k">Router</span><span class="v mono">10.20.0.1</span></div></div>${speedCard()}</div></div>`;
  if (S.force === "empty") return `<div class="content"><div class="page"><div class="empty"><div class="big">${ic("wifi")}</div><strong>No networks found</strong>Nothing is broadcasting nearby, or Wi‑Fi scanning is paused. FluidNettest scans again every few seconds.</div></div></div>`;
  const list = nearbyList();
  const agentNote = S.platform === "browser" ? `<div class="hint" style="position:static;max-width:none;box-shadow:none;background:var(--accent-soft)">${ic("server")}<span>Scanning from your Agent <b>agent.birchwood-dental.example</b> (its Wi‑Fi adapter, in the server room). Signal is what the Agent hears, not where you are.</span></div>` : "";
  const andNote = S.platform === "android" ? `<span class="muted small hide-phone" title="Android limits apps to 4 full scans every 2 minutes; the network you're on updates every second">Full scan every 30 s · Android limit</span>` : "";
  const tools = `<div class="wtool"><div class="searchbox" style="min-height:34px;flex:0 1 220px"><svg class="i" viewBox="0 0 24 24"><path d="${ICONS.search}"/></svg><input id="nq" placeholder="Name, BSSID or model" value="${esc(WS.nq)}" aria-label="Search networks"></div>
    ${["all", "2.4", "5", "6"].map((b) => `<button class="chip ${WS.nband === b ? "on" : ""}" data-w="nband" data-b="${b}">${b === "all" ? "All bands" : b + " GHz"}</button>`).join("")}
    <button class="chip ${WS.nmine ? "on" : ""}" data-w="nmine">${WS.nmine ? ic("check") : ""}Yours only</button><span class="sep"></span>
    <div class="tabs-mini" style="flex:none">${[["list", "List"], ["channels", "Channels"], ["time", "Over time"]].map(([id, l]) => `<button class="${WS.nview === id ? "on" : ""}" data-w="nview" data-v="${id}">${l}</button>`).join("")}</div>
    <button class="btn sm" data-w="toast" data-t="Saved nearby-networks.csv with every reading since you opened Nearby">${ic("download")}<span class="hide-phone">CSV</span></button>${andNote}</div>`;
  const rows = list.map((b) => { const a = ap(b.ap), v = liveRssi(b), h = WS.hist[b.id]; const pts = h.map((y, i) => `${i * 100 / 39},${30 - (y + 95) / 65 * 30}`).join(" ");
    return `<button class="netrow ${WS.nsel === b.id && panes() >= 2 ? "on" : ""}" data-w="nsel" data-b="${b.id}"><span class="sbar"><span style="width:${clamp((v + 95) / 60 * 100, 4, 100)}%;background:${sigCol(v)}"></span></span>
      <span class="txt"><strong>${esc(b.ssid)} ${kindTag(a)}${b.sec.startsWith("Open") ? `<span class="tag bad">Open</span>` : ""}</strong><span class="sub">${a.model ? esc(model(a.model).name) : "Unknown vendor · randomized MAC"} · ${b.band} GHz ch ${b.ch}${b.width > 20 ? ` (${b.width} MHz)` : ""} · ${b.std}</span></span>
      ${isPhone() ? "" : `<svg class="spark" viewBox="0 0 100 30" preserveAspectRatio="none"><polyline points="${pts}" stroke="${sigCol(v)}"/></svg>`}<span class="dbm">${v} dBm</span></button>`; }).join("");
  let main;
  if (WS.nview === "channels") main = `<div class="page">${chanSvg("2.4")}${chanSvg("5")}${chanAdvice()}</div>`;
  else if (WS.nview === "time") main = `<div class="page">${timeSvg()}<p class="muted small" style="margin:0">Last 80 seconds at your spot. Walk around to watch it change; tap a line's network in the list to follow just that one.</p></div>`;
  else main = `<div class="page" style="gap:10px">${agentNote}<div class="card flush">${rows}</div>${isPhone() ? speedCard() : ""}</div>`;
  const detail = panes() >= 2 ? `<aside class="inspector">${bssDetail(BSS.find((b) => b.id === WS.nsel))}</aside>` : "";
  return tools + `<div class="wsplit"><div class="mainpane"><div class="content">${main}</div></div>${detail}</div>`;
}
function bssDetail(b) {
  if (!b) return `<div class="empty">Pick a network</div>`;
  const a = ap(b.ap), m = a.model ? model(a.model) : null, v = liveRssi(b);
  const how = a.kind === "rogue" ? "Couldn't recognize it: no vendor data and a randomized MAC address" : a.id === "pr1" ? "Wi‑Fi Direct name and the vendor's MAC prefix" : "Model name in the beacon (WPS information), confirmed by the vendor's MAC prefix";
  const siblings = BSS.filter((o) => o.ap === b.ap && o.id !== b.id);
  return `<div class="ent-head" style="display:flex;gap:12px;align-items:center"><span class="apicon" style="${a.kind === "rogue" ? "background:color-mix(in srgb,var(--red) 15%,transparent);color:var(--red)" : ""}">${ic("ap")}</span><div class="grow"><h2 style="margin:0;font-size:18px">${esc(b.ssid)}</h2><div class="muted small">${esc(a.label)} · ${b.band} GHz</div></div></div>
    <div class="chips">${kindTag(a)}${b.sec.startsWith("Open") ? `<span class="tag bad">No password</span>` : b.sec.includes("TKIP") ? `<span class="tag warn">TKIP allowed</span>` : `<span class="tag ok">${b.sec.includes("WPA3") ? "WPA3" : "WPA2"}</span>`}${a.wps ? `<span class="tag warn">WPS on</span>` : ""}</div>
    <div class="card" style="padding:10px 12px"><div class="inline" style="justify-content:space-between"><strong style="font-size:22px;color:${sigCol(v)}">${v} dBm</strong><span class="muted small">${v >= -67 ? "Good here" : v >= -75 ? "Usable" : "Weak here"}</span></div>
      <svg class="spark" viewBox="0 0 100 30" preserveAspectRatio="none" style="width:100%;height:46px"><polyline fill="none" stroke-width="1.6" vector-effect="non-scaling-stroke" stroke="${sigCol(v)}" points="${WS.hist[b.id].map((y, i) => `${i * 100 / 39},${30 - (y + 95) / 65 * 30}`).join(" ")}"/></svg></div>
    <div class="card flush"><div class="kv"><span class="k">Recognized</span><span class="v">${m ? esc(m.name) : "Unknown"}<span class="sub">${how}</span></span></div>
      <div class="kv"><span class="k">BSSID</span><span class="v mono" style="font-size:13px">${b.bssid}<span class="sub">${m ? esc(m.vendor) : "Locally administered (randomized)"}</span></span></div>
      <div class="kv"><span class="k">Channel</span><span class="v">${b.ch} · ${b.width} MHz · ${b.band} GHz</span></div>
      <div class="kv"><span class="k">Standard</span><span class="v">${b.std}${m ? `<span class="sub">${m.streams} streams · up to ${m.std === "Wi‑Fi 7" ? "5,765" : m.std.includes("6") ? "2,402" : m.std === "Wi‑Fi 5" ? "867" : "150"} Mbps</span>` : ""}</span></div>
      <div class="kv"><span class="k">Security</span><span class="v">${esc(b.sec)}</span></div>
      <div class="kv"><span class="k">Same radio</span><span class="v">${siblings.map((o) => `${esc(o.ssid)} (${o.band} GHz)`).join(", ") || "None"}</span></div></div>
    <div class="row-btns">${a.kind !== "mine" ? `<button class="btn sm" data-w="toast" data-t="Marked as yours: it now counts in coverage and issues">${ic("check")} Mark as yours</button>` : ""}
      ${a.kind === "rogue" ? `<button class="btn sm" data-w="issueFinding" data-i="rogue">${ic("warning")} Create finding</button><button class="btn sm" data-w="toast" data-t="Locate: the signal reading gets a big gauge and beeps faster as you get closer">${ic("radar")} Locate it</button>` : ""}
      ${m ? `<button class="btn sm" data-w="planModel" data-m="${m.id}">${ic("plan")} Use this model in Plan</button>` : ""}
      <button class="btn sm" data-w="toast" data-t="Saved ${b.ssid}-${b.band}GHz.csv">${ic("download")} CSV</button></div>`;
}
function speedCard() {
  const s = WS.speed;
  return `<div class="card" style="display:flex;flex-direction:column;gap:10px"><div class="inline" style="justify-content:space-between"><div><strong>Test this spot</strong><div class="muted small">Download, upload and latency to your Agent (iperf3), or the internet</div></div><button class="btn sm primary" data-w="speed" ${s && s.p < 1 ? "disabled" : ""}>${s && s.p < 1 ? `<span class="spinner"></span> Testing` : ic("speed") + " Test"}</button></div>
    ${s ? `<div class="metric-grid" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="metric"><strong>${s.p >= .4 ? "412" : "…"}</strong><span>Download Mbps</span></div><div class="metric"><strong>${s.p >= .8 ? "318" : "…"}</strong><span>Upload Mbps</span></div><div class="metric"><strong>${s.p >= .2 ? "4.1" : "…"}</strong><span>Latency ms</span></div></div>` : ""}</div>`;
}
function chanSvg(band) {
  const is24 = band === "2.4";
  const chans = is24 ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] : [36, 44, 52, 60, 100, 108, 116, 124, 132, 140, 149, 157, 165];
  const X = (ch) => is24 ? 30 + (ch - 1) / 12 * 540 : 30 + (ch - 36) / 129 * 540;
  const Y = (db) => 160 - (db + 95) / 65 * 140;
  const list = BSS.filter((b) => b.band === band && !b.ssid.endsWith("Guest"));
  const curves = list.map((b) => { const v = liveRssi(b); const half = is24 ? 2 * 540 / 12 : (b.width / 5 / 2) * 540 / 129; const cx = X(b.ch), col = ap(b.ap).kind === "mine" ? "#007aff" : ap(b.ap).kind === "rogue" ? "#ff3b30" : "#8e8e93";
    return `<path d="M${cx - half},160 C${cx - half * .6},${Y(v)} ${cx + half * .6},${Y(v)} ${cx + half},160" stroke="${col}" fill="${col}"/><text class="lbl" x="${cx}" y="${Y(v) + 8}" text-anchor="middle" fill="${col}">${esc(b.ssid.length > 14 ? b.ssid.slice(0, 13) + "…" : b.ssid)}</text>`; }).join("");
  return `<div><div class="sec-head"><h3 style="margin:0 0 6px">${band} GHz channels</h3></div><svg class="chan" viewBox="0 0 600 190" preserveAspectRatio="xMidYMid meet"><line class="ax" x1="30" y1="160" x2="570" y2="160"/>${[-90, -70, -50].map((d) => `<line class="ax" x1="30" x2="570" y1="${Y(d)}" y2="${Y(d)}" stroke-dasharray="3 3"/><text x="2" y="${Y(d) + 3}">${d}</text>`).join("")}${chans.map((c) => `<text x="${X(c)}" y="178" text-anchor="middle">${c}</text>`).join("")}${curves}</svg></div>`;
}
function chanAdvice() {
  return `<div class="card note info">${ic("sparkle")}<div class="small"><b>Channel advice.</b> On 2.4 GHz, Front desk and Office share channel 6 with the bakery next door: move <b>Office to 11</b>. On 5 GHz, Hallway and the upstairs tenant overlap on 149: move <b>Hallway to 52</b> (DFS, clear here). <button class="link" data-w="issue" data-i="cochan">See the issue</button></div></div>`;
}
function timeSvg() {
  const list = BSS.filter((b) => !b.ssid.endsWith("Guest") && b.band === (WS.nband === "2.4" ? "2.4" : "5") && liveRssi(b) > -90);
  const lines = list.map((b) => { const col = ap(b.ap).kind === "mine" ? ["#007aff", "#34c759", "#af52de"][["ap1", "ap2", "ap3"].indexOf(b.ap)] : "#8e8e93";
    return `<polyline fill="none" stroke="${col}" stroke-width="2" points="${WS.hist[b.id].map((y, i) => `${30 + i * 540 / 39},${10 + (-30 - y) / 65 * 150}`).join(" ")}"/><text x="574" y="${10 + (-30 - liveRssi(b)) / 65 * 150 + 3}" fill="${col}" font-size="10">${esc(ap(b.ap).label)}</text>`; }).join("");
  return `<h3 style="margin:0">Signal over time · ${WS.nband === "2.4" ? "2.4" : "5"} GHz</h3><svg class="chan" viewBox="0 0 660 180" style="height:220px">${[-40, -60, -80].map((d) => `<line class="ax" x1="30" x2="570" y1="${10 + (-30 - d) / 65 * 150}" y2="${10 + (-30 - d) / 65 * 150}" stroke-dasharray="3 3"/><text x="2" y="${13 + (-30 - d) / 65 * 150}">${d}</text>`).join("")}${lines}</svg>`;
}

/* ---------- Survey */
function surveyHtml() {
  if (S.project !== "birchwood" && !WS.newSurvey && WS.floor === null) return otherProjectHome();
  if (WS.floor === null) return surveyHome();
  const c = cls(), P = panes();
  const snap = WS.snaps[WS.snap];
  const pts = WS.compare ? WS.snaps.after.pts : snap.pts;
  const v = viz(WS.viz);
  const issues = openIssues().filter((i) => i.x != null && i.id === WS.issueSel);
  const apsShown = WS.showAps ? apsFor(WS.compare ? "after" : WS.snap).filter((a) => a.kind !== "neighbor") : null;
  const iosLimited = S.platform === "ios" && !IOS_OK.includes(WS.viz);
  const tools = `<div class="wtool">${P < 3 ? `<button class="btn sm plain" data-w="floor" data-f="">${ic("chevronLeft")}${isPhone() ? "" : "Surveys"}</button>` : ""}
    <strong class="hide-phone" style="font-size:13px;white-space:nowrap">${FLOORS.g.name}</strong>
    <div class="tabs-mini" style="flex:none">${[["before", "12 Dec"], ["after", "Today"]].map(([id, l]) => `<button class="${!WS.compare && WS.snap === id ? "on" : ""}" data-w="snap" data-s="${id}">${l}</button>`).join("")}<button class="${WS.compare ? "on" : ""}" data-w="compare" title="Difference between the two walks">${ic("compare")}</button></div>
    <button class="chip on" data-w="sheet" data-s="viz">${esc(v.name)} ▾</button>
    <select class="chip" data-w="net" aria-label="Network">${["Birchwood-Staff", "Birchwood-Guest", "*"].map((n) => `<option value="${n}" ${WS.net === n ? "selected" : ""}>${n === "*" ? "All networks" : n}</option>`).join("")}</select>
    <select class="chip" data-w="band" aria-label="Band">${["all", "2.4", "5"].map((b) => `<option value="${b}" ${WS.band === b ? "selected" : ""}>${b === "all" ? "Both bands" : b + " GHz"}</option>`).join("")}</select>
    <span class="sep"></span>
    <button class="tool-btn ${WS.mode === "tap" ? "on" : ""}" data-w="mode" data-m="tap" title="Tap where you stand to measure">${ic("tap")}</button>
    <button class="tool-btn ${WS.mode === "walk" ? "on" : ""}" data-w="mode" data-m="walk" title="Walk: tap each turn, it measures along the way">${ic("walk")}</button>
    <button class="tool-btn" data-w="undo" title="Undo last point (Z)">${ic("undo")}</button>
    <button class="tool-btn ${WS.showAps ? "on" : ""}" data-w="showAps" title="Show access points and issues">${ic("eye")}</button>
    ${P < 2 ? `<button class="btn sm" data-w="sheet" data-s="details">${ic("info")} ${openIssues().length ? `Issues ${openIssues().length}` : "Details"}</button>` : ""}</div>`;
  let hint = "";
  if (S.platform === "browser") hint = `<div class="hint">${ic("info")}<span>Measuring needs the app on a phone or laptop. In the browser you can view, compare, plan and make reports.</span></div>`;
  else if (iosLimited) hint = `<div class="hint">${ic("info")}<span>iPhone can't read Wi‑Fi signal, so new points only add speed, latency and loss. This map shows points measured with an Android phone.</span></div>`;
  else if (!pts.length) hint = `<div class="hint">${ic("tap")}<span><b>Tap where you're standing</b> and hold still for 3 seconds. Then move a few steps and tap again. ${WS.mode === "walk" ? "" : "Or switch to walk mode and just tap each turn."}</span></div>`;
  else if (WS.walk) hint = `<div class="hint">${ic("walk")}<span>Walking: tap each turn as you reach it, at a steady pace. ${WS.walk.length} turn${WS.walk.length === 1 ? "" : "s"} so far.</span></div>`;
  else if (WS.snap === "after" && !WS.compare && !pts.some((p) => p.y < 7 && p.x > 21)) hint = `<div class="hint">${ic("sparkle")}<span><b>Surgery 2 and the Office</b> have no points yet, so they're faded. Tap there to fill them in.</span></div>`;
  const meas = WS.measuring ? `<div class="measuring"><div class="inline"><span class="spinner"></span><strong>${esc(WS.measuring.stage)}</strong><span class="muted small" style="margin-left:auto">Hold still</span></div><div class="progress"><span style="width:${WS.measuring.p * 100}%"></span></div>${S.platform === "android" ? `<span class="muted small">Android allows a full scan every 30 seconds; in between FluidNettest measures the network you're on.</span>` : ""}</div>` : "";
  const fab = isPhone() ? `<div class="fab">${WS.walk ? `<button class="btn lg primary" data-w="endWalk">${ic("check")} Finish walk</button>` : `<button class="btn" data-w="sheet" data-s="details">${ic("info")} Details</button><button class="btn primary" data-w="seg" data-s="report">${ic("share")} Report</button>`}</div>` : WS.walk ? `<div class="fab"><button class="btn lg primary" data-w="endWalk">${ic("check")} Finish walk</button></div>` : "";
  const svg = planSvg({ floor: "g", pts, showPts: WS.showPts, sel: WS.selPt, path: false, aps: apsShown, issues, walkLine: WS.walk, me: WS.measuring ? WS.measuring : null });
  const legend = legendBar(v, WS.compare, heatImage("survey").pct, false);
  const map = `<div class="mapbox"><div class="planwrap ${WS.zoom > 1 ? "zoomed" : ""}" style="--z:${WS.zoom}"><div class="plan cross" id="plan" data-kind="survey"><canvas data-heat="survey"></canvas>${svg}</div></div>${zoomBtns()}${hint}${meas}${fab}</div>`;
  const left = P >= 3 ? `<div class="listpane">${floorList()}</div>` : "";
  const right = P >= 2 ? `<aside class="inspector">${surveyInspector()}</aside>` : "";
  return tools + `<div class="wsplit">${left}<div class="mainpane">${map}${legend}</div>${right}</div>`;
}
const zoomBtns = () => `<div class="pzoom"><button data-w="zoom" data-z="1" aria-label="Zoom in">${ic("plus")}</button><button data-w="zoom" data-z="-1" aria-label="Zoom out" ${WS.zoom <= 1 ? "disabled" : ""}>${ic("minus")}</button></div>`;
function legendBar(v, compare, pct, plan) {
  if (compare) return `<div class="legend-bar"><span>Worse</span><span class="ramp" style="background:linear-gradient(90deg,${DIV.map((c) => `rgb(${c})`).join(",")})"></span><span>Better</span><span class="muted">Today against 12 Dec · the Office access point fixed the east side</span></div>`;
  if (v.cat) return `<div class="legend-bar">${v.cat.filter((x) => !["2.4 + 5 + 6 GHz", "5 + 6 GHz"].includes(x)).map((x) => `<span class="cat"><i style="background:${CAT_COL[x]}"></i>${x}</span>`).join("")}</div>`;
  const thrKey = plan ? "target" : "thr";
  const thrVal = plan ? WS.target : WS.thr[v.id];
  return `<div class="legend-bar"><span>${fmtV(v, v.lower ? v.hi : v.lo)}</span><span class="ramp" style="background:${rampCss(v)}"></span><span>${fmtV(v, v.lower ? v.lo : v.hi)}</span>
    ${v.neutral ? "" : `<span class="tl-row"><span class="hide-phone">${plan ? "Target" : "Good from"}</span><input type="range" id="${thrKey}" min="${v.lo}" max="${v.hi}" step="${(v.hi - v.lo) / 60}" value="${thrVal}" aria-label="Threshold"><strong>${fmtV(v, thrVal)}</strong></span>
    <strong style="color:var(--label)">${pct}%</strong><span>${plan ? "of the floor" : "of surveyed area"}</span>
    <label class="inline" style="gap:4px"><input type="checkbox" data-w="onlyBad" ${WS.onlyBad ? "checked" : ""}>Only problems</label>`}</div>`;
}
function floorList() {
  return `<div class="sec-head"><h3 style="margin:0">${esc(BUILD.name)}</h3></div><div class="card flush site">
    <button class="floor-row ${WS.floor === "g" ? "on" : ""}" data-w="floor" data-f="g"><span class="thumb"><canvas data-heat="thumb-signal" data-outline="1"></canvas></span><span class="txt"><strong>Ground floor</strong><span class="sub">2 walks · ${WS.snaps.after.pts.length} points today</span></span></button>
    <button class="floor-row" data-w="planFloor" data-f="f1"><span class="thumb" style="display:grid;place-items:center;color:var(--secondary)">${ic("plan")}</span><span class="txt"><strong>First floor</strong><span class="sub">Plan only · not surveyed</span></span></button></div>
    <button class="btn" data-w="newSurvey">${ic("plus")} New survey</button>`;
}
function surveyHome() {
  if (S.force === "empty") return `<div class="content"><div class="page">${ctaCard()}<div class="card note info">${ic("info")}<div class="small">No floor plan? Use a grid, or snap a photo of the fire escape plan by the door. You can add the real plan later and your points move with it.</div></div></div></div>`;
  return `<div class="content"><div class="page">${ctaCard(true)}
    <div class="sec-head"><h2>${esc(BUILD.name)}</h2><button class="btn sm plain" data-w="toast" data-t="Import a survey file (.fntsurvey) or a CSV of measurements">${ic("upload")} Import</button></div>
    <div class="card flush site"><button class="floor-row" data-w="floor" data-f="g"><span class="thumb"><canvas data-heat="thumb-signal" data-outline="1"></canvas></span><span class="txt"><strong>Ground floor</strong><span class="sub">Walked 12 Dec and today · ${WS.snaps.after.pts.length} points · ${openIssues().length} issues</span></span>${ic("chevronRight")}</button>
    <button class="floor-row" data-w="planFloor" data-f="f1"><span class="thumb" style="display:grid;place-items:center;color:var(--secondary)">${ic("plan")}</span><span class="txt"><strong>First floor (fit-out)</strong><span class="sub">Plan only · 0 access points placed</span></span>${ic("chevronRight")}</button></div>
    <p class="muted small" style="margin:0">Surveys sync to your other devices: walk with your phone, then open the same survey on your laptop to plan and write the report.</p></div></div>`;
}
const ctaCard = (compact) => `<div class="bigcta"><h2>${compact ? "Make a Wi‑Fi heatmap" : "Make your first Wi‑Fi heatmap"}</h2><div class="steps3"><span><b>1 · Floor plan</b>Snap a photo, pick a file, trace it with the camera or use a grid</span><span><b>2 · Walk</b>Tap where you stand, or tap each turn and keep walking</span><span><b>3 · Share</b>See problems on the map and send a report</span></div><button class="btn primary lg" data-w="newSurvey">${ic("plus")} New survey</button></div>`;
function surveyInspector() {
  const tabs = `<div class="tabs-mini">${[["spot", "Spot"], ["issues", `Issues ${openIssues().length}`], ["aps", "Access points"]].map(([id, l]) => `<button class="${WS.pane === id ? "on" : ""}" data-w="pane" data-p="${id}">${l}</button>`).join("")}</div>`;
  return tabs + (WS.pane === "issues" ? issuesList() : WS.pane === "aps" ? apsList() : spotPane());
}
function spotPane() {
  const pts = WS.snaps[WS.compare ? "after" : WS.snap].pts;
  const p = pts.find((q) => q.n === WS.selPt);
  if (!p) {
    const v = viz(WS.viz);
    return `<div class="card" style="display:flex;flex-direction:column;gap:6px"><strong>${esc(v.name)}</strong><span class="muted small">${esc(v.help)}</span></div>
      <div class="card coverage"><div class="inline" style="justify-content:space-between"><strong>${heatImage("survey").pct}% good</strong><span class="muted small">${pts.length} points</span></div><div class="progress"><span style="width:${heatImage("survey").pct}%"></span></div><span class="muted small">${v.cat || v.neutral ? "" : `${fmtV(v, WS.thr[v.id])} or better across the surveyed area`}</span></div>
      <p class="muted small" style="margin:0">Click a dot to see everything measured there. Click the map where you're standing to add a point.</p>`;
  }
  const m = ptMetrics(p);
  const iosPt = false;
  const cell = (id) => { const vv = viz(id); const val = m[id]; const good = vv.cat ? val !== "None" : vv.neutral ? null : meets(vv, val); return `<button class="metric ${WS.viz === id ? "on" : ""} ${good === false ? "bad" : good ? "good" : ""}" data-w="setViz" data-v="${id}"><strong>${vv.cat ? esc(val) : fmtV(vv, val)}</strong><span>${vv.name}</span></button>`; };
  return `<div class="inline" style="justify-content:space-between"><strong>Point ${p.n}</strong><span class="muted small">${p.t === "after" ? "Today" : "12 Dec"} · ${p.fresh ? "just now" : "Android phone"}</span></div>
    <div class="card flush"><div class="kv"><span class="k">Connected</span><span class="v">${m.best ? `${esc(ap(m.best.ap).label)} · ${m.best.band} GHz ch ${m.best.ch}` : "Nothing in range"}</span></div></div>
    <div class="metric-grid">${VIZ.map((v) => cell(v.id)).join("")}</div>
    <div class="row-btns"><button class="btn sm" data-w="remeasure">${ic("refresh")} Measure again</button><button class="btn sm danger" data-w="delPt">${ic("trash")} Delete point</button></div>${iosPt ? "" : ""}`;
}
function issuesList() {
  const list = openIssues().sort((a, b) => SEV_ORDER[a.sev] - SEV_ORDER[b.sev]);
  if (!list.length) return `<div class="empty"><div class="big">${ic("check")}</div><strong>No open issues</strong>Everything found is a finding now or marked as not an issue.</div>`;
  return `<div class="card flush">${list.map((i) => `<div class="issue-row" style="${WS.issueSel === i.id ? "background:var(--accent-soft)" : ""}"><span class="badge sev-${i.sev}">${i.sev}</span><div class="txt"><strong>${esc(i.title)}</strong><span class="sub">${esc(i.where)} · ${esc(i.what)}</span><span><b>Fix:</b> ${esc(i.fix)}</span>
    <div class="row-btns">${i.x != null ? `<button class="btn sm" data-w="issue" data-i="${i.id}">${ic("pin")} Show</button>` : ""}<button class="btn sm" data-w="issueFinding" data-i="${i.id}">${ic("warning")} Create finding</button><button class="btn sm plain" data-w="dismiss" data-i="${i.id}">Not an issue</button></div></div></div>`).join("")}</div>
    <p class="muted small" style="margin:0">FluidNettest looks for dead zones, weak roaming, low signal to noise, noise sources, channel overlap, rogue and open networks, old security and WPS.</p>`;
}
function apsList() {
  const list = apsFor(WS.compare ? "after" : WS.snap);
  return `<div class="card flush">${list.map((a) => `<div class="lib-row"><span class="apicon" style="${a.kind === "rogue" ? "color:var(--red)" : a.kind !== "mine" ? "color:var(--secondary);background:var(--fill)" : ""}">${ic("ap")}</span><div class="txt"><strong>${esc(a.label)} ${kindTag(a)}</strong><span class="sub">${a.model ? esc(model(a.model).name) : "Unknown vendor"} · ${Object.entries(a.ch).map(([b, c]) => `${b} GHz ch ${c}`).join(" · ")}</span><span class="sub">${a.x < 0 ? "Outside the building (estimated)" : "Position estimated from your points"}</span></div></div>`).join("")}</div>
    <button class="btn sm" data-w="sheet" data-s="lib">${ic("list")} Access point models</button>`;
}

/* ---------- Plan */
function planHtml() {
  const P = WS.plan[WS.pfloor], v = viz(WS.pviz);
  if (S.force === "empty") return `<div class="content"><div class="page"><div class="empty"><div class="big">${ic("plan")}</div><strong>Plan Wi‑Fi before you install it</strong>Add a floor plan, draw the walls and pick where access points go. FluidNettest predicts coverage, speed and interference, and how many access points you need.<button class="btn primary" data-w="mk" data-k="force" data-t="live">${ic("plus")} New plan</button></div></div></div>`;
  const tb = (t, icon, title) => `<button class="tool-btn ${WS.tool === t ? "on" : ""}" data-w="tool" data-t="${t}" title="${title}">${ic(icon)}</button>`;
  const tools = `<div class="wtool"><select class="chip" data-w="pfloor" aria-label="Floor">${Object.entries(FLOORS).map(([id, f]) => `<option value="${id}" ${WS.pfloor === id ? "selected" : ""}>${f.name}</option>`).join("")}</select><span class="sep"></span>
    ${tb("select", "cursor", "Select and move (S)")}${tb("ap", "ap", "Place an access point (A)")}${tb("wall", "wall", "Draw walls (W)")}${tb("ruler", "ruler", "Measure (R)")}
    ${WS.tool === "wall" ? `<select class="chip" data-w="mat" aria-label="Wall material">${Object.entries(MAT).filter(([k]) => k !== "outer").map(([k, m]) => `<option value="${k}" ${WS.mat === k ? "selected" : ""}>${m.name} · ${m.loss[1]} dB</option>`).join("")}</select>` : ""}
    ${WS.tool === "ap" ? `<button class="chip" data-w="sheet" data-s="lib">${esc(model(WS.libSel).name)} ▾</button>` : ""}
    <span class="sep"></span><select class="chip" data-w="pviz" aria-label="Show">${PLAN_VIZ.map((id) => `<option value="${id}" ${WS.pviz === id ? "selected" : ""}>${viz(id).name}</option>`).join("")}</select>
    <select class="chip" data-w="pband" aria-label="Band">${["5", "2.4", "6", "all"].map((b) => `<option value="${b}" ${WS.pband === b ? "selected" : ""}>${b === "all" ? "All bands" : b + " GHz"}</option>`).join("")}</select>
    <button class="btn sm primary" data-w="suggest">${ic("sparkle")} Suggest access points</button>
    ${panes() < 2 ? `<button class="btn sm" data-w="sheet" data-s="planinfo">${ic("info")} Details</button>` : ""}</div>`;
  const pct = heatImage("plan").pct;
  const svg = planSvg({ floor: WS.pfloor, walls: P.walls, aps: P.aps.map((a) => ({ ...a, kind: "mine" })), asel: WS.psel?.t === "ap" ? WS.psel.id : null, wsel: WS.psel?.t === "wall" ? WS.psel.i : null, ruler: WS.ruler, draft: WS.draft });
  const hint = !P.aps.length ? `<div class="hint">${ic("ap")}<span><b>No access points yet.</b> Pick the access point tool and click where one would go, or let FluidNettest suggest places.</span></div>`
    : WS.tool === "wall" ? `<div class="hint">${ic("wall")}<span>Drag to draw a ${MAT[WS.mat].name.toLowerCase()} wall. It blocks about ${MAT[WS.mat].loss[1]} dB on 5 GHz.</span></div>` : WS.tool === "ruler" ? `<div class="hint">${ic("ruler")}<span>Drag to measure on the plan. On a phone, the AR ruler in Tools measures the real room.</span></div>` : "";
  const map = `<div class="mapbox"><div class="planwrap ${WS.zoom > 1 ? "zoomed" : ""}" style="--z:${WS.zoom}"><div class="plan ${WS.tool === "select" ? "" : "cross"}" id="plan" data-kind="plan"><canvas data-heat="plan"></canvas>${svg}</div></div>${zoomBtns()}${hint}</div>`;
  const legend = legendBar(v.id === "signal" ? { ...v, good: WS.target } : v, false, pct, true);
  return tools + `<div class="wsplit"><div class="mainpane">${map}${legend}</div>${panes() >= 2 ? `<aside class="inspector">${planInspector(pct)}</aside>` : ""}</div>`;
}
function planInspector(pct) {
  const P = WS.plan[WS.pfloor];
  let sel = "";
  if (WS.psel?.t === "ap") {
    const a = P.aps.find((q) => q.id === WS.psel.id);
    if (a) { const m = model(a.model);
      sel = `<div class="card flush"><div class="kv"><span class="k">Name</span><span class="v"><input class="field" style="min-height:34px" value="${esc(a.label)}" data-w="apname" aria-label="Name"></span></div>
        <div class="kv"><span class="k">Model</span><span class="v"><select class="field" style="min-height:34px" data-w="apmodel">${MODELS.filter((q) => q.mount !== "Device").map((q) => `<option value="${q.id}" ${q.id === a.model ? "selected" : ""}>${q.name}</option>`).join("")}</select><span class="sub">${m.std} · ${m.bands.join(" / ")} GHz · ${m.mount}</span></span></div>
        ${m.bands.map((b) => `<div class="kv"><span class="k">${b} GHz</span><span class="v"><select class="field" style="min-height:34px" data-w="apch" data-b="${b}">${(b === "2.4" ? [1, 6, 11] : b === "5" ? [36, 52, 100, 116, 149] : [5, 37, 69]).map((c) => `<option ${a.ch[b] === c ? "selected" : ""}>${c}</option>`).join("")}</select></span></div>`).join("")}</div>
        <button class="btn sm danger" data-w="delSel">${ic("trash")} Remove access point</button>`; }
  } else if (WS.psel?.t === "wall") {
    const w = P.walls[WS.psel.i];
    if (w) sel = `<div class="card flush"><div class="kv"><span class="k">Wall</span><span class="v"><select class="field" style="min-height:34px" data-w="wallmat">${Object.entries(MAT).map(([k, m]) => `<option value="${k}" ${w.m === k ? "selected" : ""}>${m.name} · ${m.loss[1]} dB</option>`).join("")}</select><span class="sub">${lenTxt(Math.hypot(w.x2 - w.x1, w.y2 - w.y1))} long</span></span></div></div><button class="btn sm danger" data-w="delSel">${ic("trash")} Delete wall</button>`;
  }
  const counts = {};
  P.aps.forEach((a) => (counts[a.model] = (counts[a.model] || 0) + 1));
  const cap = P.aps.length * 2 * 35;
  return `<div class="card coverage"><div class="inline" style="justify-content:space-between"><strong>${pct}% covered</strong><span class="muted small">${WS.target} dBm · ${WS.pband === "all" ? "any band" : WS.pband + " GHz"}</span></div><div class="progress"><span style="width:${pct}%"></span></div><span class="muted small">${pct >= 95 ? "Meets the target. Good for calls and video everywhere." : "Below 95%. Try Suggest access points."}</span></div>
    <div class="card" style="display:flex;flex-direction:column;gap:6px"><div class="inline" style="justify-content:space-between"><strong>People on this floor</strong><input class="field" type="number" min="1" max="500" value="${WS.people}" data-w="people" style="width:80px;min-height:32px" aria-label="People"></div><span class="muted small">About ${WS.people * 2} devices. ${P.aps.length} access points handle about ${cap} busy devices: ${cap >= WS.people * 2 ? "enough" : `<b style="color:var(--red-text)">add ${Math.ceil((WS.people * 2 - cap) / 70)} more</b>`}.</span></div>
    ${sel || `<p class="muted small" style="margin:0">Select an access point or wall to change it. Walls show their material by color and thickness.</p>`}
    <h3 style="margin:4px 0 0">Parts list</h3><div class="card flush">${Object.entries(counts).map(([id, n]) => `<div class="lib-row"><span class="apicon">${ic("ap")}</span><div class="txt"><strong>${n} × ${esc(model(id).name)}</strong><span class="sub">${model(id).poe} · ${model(id).mount}</span></div></div>`).join("") || `<div class="lib-row muted small">Nothing placed yet</div>`}</div>
    <div class="row-btns"><button class="btn sm" data-w="sheet" data-s="lib">${ic("list")} Access point models</button>${WS.pfloor === "g" ? `<button class="btn sm" data-w="vsSurvey">${ic("compare")} Check against the survey</button>` : ""}</div>`;
}
function suggestAps() {
  const P = WS.plan[WS.pfloor];
  const band = WS.pband === "all" ? "5" : WS.pband;
  const G = [];
  for (let y = .5; y < H; y += .9) for (let x = .5; x < W; x += .9) G.push([x, y]);
  const best = G.map(([x, y]) => Math.max(-120, ...P.aps.map((a) => rssiFrom(a, band, x, y, P.walls))));
  const m = model(WS.libSel);
  let added = 0;
  const cover = () => best.filter((v) => v >= WS.target).length / best.length;
  while (cover() < .95 && added < 4) {
    let pick = null, gain = -1;
    for (let cy = 1.5; cy < H; cy += 2) for (let cx = 1.5; cx < W; cx += 2) {
      const cand = { x: cx, y: cy, model: m.id };
      let g = 0;
      G.forEach(([x, y], k) => { if (best[k] < WS.target && rssiFrom(cand, band, x, y, P.walls) >= WS.target) g++; });
      if (g > gain) { gain = g; pick = cand; }
    }
    if (!pick || gain <= 0) break;
    added++;
    const n = P.aps.length;
    const a = { id: "new" + Date.now() + added, label: `New ${n + 1}`, x: pick.x, y: pick.y, model: m.id, ch: {}, width: {} };
    m.bands.forEach((b) => { a.ch[b] = (b === "2.4" ? [1, 6, 11] : b === "5" ? [36, 52, 100, 149, 116] : [5, 37, 69])[n % (b === "2.4" ? 3 : b === "5" ? 5 : 3)]; a.width[b] = b === "2.4" ? 20 : 80; });
    P.aps.push(a);
    G.forEach(([x, y], k) => (best[k] = Math.max(best[k], rssiFrom(a, band, x, y, P.walls))));
  }
  WS.planVer++;
  toast(added ? `Added ${added} access point${added > 1 ? "s" : ""} (${m.name}) with channels that don't overlap` : "Coverage already meets the target");
}

/* ---------- Report */
function reportHtml() {
  const R = WS.report;
  const vizChips = VIZ.map((v) => `<button class="chip ${R.vizs.includes(v.id) ? "on" : ""}" data-w="repViz" data-v="${v.id}">${R.vizs.includes(v.id) ? ic("check") : ""}${v.name}</button>`).join("");
  const sw = (k, l, sub) => `<div class="opt"><div class="txt"><strong>${l}</strong>${sub ? `<span class="sub">${sub}</span>` : ""}</div><input type="checkbox" class="switch" data-w="rep" data-k="${k}" ${R[k] ? "checked" : ""}></div>`;
  const state = WS.reportState === "making" ? `<button class="btn primary lg" disabled><span class="spinner"></span> Making the report</button>`
    : WS.reportState === "ready" ? `<div class="card note info">${ic("check")}<div class="grow"><strong>Birchwood Wi‑Fi survey.${R.fmt === "markdown" ? "md" : R.fmt}</strong><div class="muted small">${7 + R.vizs.length} pages · ${R.project ? "also added to the project report" : "stand-alone"}</div><div class="row-btns" style="margin-top:8px">${isPhone() ? `<button class="btn sm primary" data-w="toast" data-t="Opens the share sheet: Mail, Messages, Drive…">${ic("share")} Share</button>` : `<button class="btn sm primary" data-w="toast" data-t="Saved to Downloads">${ic("download")} Save</button>`}<button class="btn sm" data-w="toast" data-t="Opens the report">${ic("eye")} Open</button></div></div></div>`
    : `<button class="btn primary lg" data-w="makeReport">${ic("doc")} Make report</button>`;
  const opts = `<div class="card flush"><div class="kv"><span class="k">Title</span><span class="v"><input class="field" style="min-height:36px" value="Birchwood Dental · Wi‑Fi survey"></span></div><div class="kv"><span class="k">Floors</span><span class="v">Ground floor (survey, 12 Dec and today)<span class="sub">First floor (plan)</span></span></div></div>
    <h3>Heatmaps</h3><div class="chips">${vizChips}</div>
    <h3>Sections</h3><div class="card flush">${sw("bands", "Coverage by band", "2.4 and 5 GHz side by side")}${sw("issues", "Issues and how to fix them", `${openIssues().length} open, ${WS.findings.length} findings`)}${sw("aps", "Access points", "Recognized models, channels, security")}${sw("plan", "Plan and parts list", "Predicted coverage with the suggested access points")}${sw("raw", "Every measurement", "Table of points, as an appendix")}${sw("project", "Add to the project report", "Shows up in Findings → Report too")}</div>
    <h3>Format</h3><div class="seg-tabs">${[["pdf", "PDF"], ["html", "HTML"], ["markdown", "Markdown"], ["csv", "CSV data"]].map(([id, l]) => `<button class="${R.fmt === id ? "on" : ""}" data-w="repFmt" data-f="${id}">${l}</button>`).join("")}</div>${state}
    <button class="btn" data-w="toast" data-t="Saved birchwood-ground-floor.fntsurvey: open it on another device or send it to a colleague">${ic("folder")} Share the survey file instead</button>`;
  const page = (title, inner) => `<div class="pthumb"><b>${title}</b>${inner}</div>`;
  const ln = `<div class="ln"></div><div class="ln s"></div><div class="ln"></div>`;
  const pages = [page("Birchwood Dental", `<span>Wi‑Fi survey · 21 Dec 2026</span><canvas data-heat="thumb-signal" data-outline="1"></canvas>${ln}`),
    page("Summary", `<span>${heatImage("survey").pct}% of the floor meets −67 dBm · ${openIssues().length + WS.findings.length} issues</span>${ln}${ln}`),
    ...R.vizs.map((id) => page(viz(id).name, `<canvas data-heat="thumb-${id}" data-outline="1"></canvas>${ln}`)),
    R.issues ? page("Issues and fixes", ln + ln + ln) : "", R.aps ? page("Access points", ln + ln) : "", R.plan ? page("Plan", `<canvas data-heat="thumb-plan" data-outline="1"></canvas>${ln}`) : ""].join("");
  const preview = `<h3>Preview</h3><div class="page-thumbs">${pages}</div>`;
  if (panes() >= 2) return `<div class="content"><div class="page" style="max-width:1200px;display:grid;grid-template-columns:minmax(300px,420px) 1fr;gap:20px;align-items:start"><div style="display:flex;flex-direction:column;gap:12px">${opts}</div><div style="display:flex;flex-direction:column;gap:12px">${preview}</div></div></div>`;
  return `<div class="content"><div class="page">${opts}${preview}</div></div>`;
}

/* ------------------------------------------------------------------ Sheets */
function sheetHtml() {
  if (!WS.sheet) return "";
  const s = WS.sheet;
  let b = "", wideSheet = false;
  if (s === "viz") {
    const list = WS.seg === "plan" ? VIZ.filter((v) => PLAN_VIZ.includes(v.id)) : VIZ;
    const groups = [...new Set(list.map((v) => v.g))];
    b = `<h2>Show on the map</h2><div class="vizlist">${groups.map((g) => `<div class="grp">${g}</div>${list.filter((v) => v.g === g).map((v) => { const off = S.platform === "ios" && !IOS_OK.includes(v.id) && WS.snaps.after.pts.every((p) => p.fresh); return `<button class="vizopt ${WS.viz === v.id ? "on" : ""}" data-w="setViz" data-v="${v.id}" ${off ? "disabled" : ""}><span class="sw" style="background:${v.cat ? `linear-gradient(90deg,${v.cat.slice(0, 4).map((c) => CAT_COL[c]).join(",")})` : rampCss(v)}"></span><span class="txt"><strong>${v.name}</strong><span>${esc(v.help)}</span></span>${WS.viz === v.id ? ic("check") : ""}</button>`; }).join("")}`).join("")}</div>
      <div class="opt"><div class="txt"><strong>Colorblind-safe colors</strong><span class="sub">Blue to yellow instead of red to green</span></div><input type="checkbox" class="switch" data-w="cb" ${WS.cb ? "checked" : ""}></div>`;
    wideSheet = true;
  } else if (s === "details") b = `<h2>${FLOORS.g.name}</h2>${surveyInspector()}`;
  else if (s === "planinfo") b = `<h2>Plan</h2>${planInspector(heatImage("plan").pct)}`;
  else if (s === "finding") {
    const i = ISSUES.find((q) => q.id === WS.sheetIssue);
    b = `<h2>New finding</h2><div class="card flush"><div class="kv"><span class="k">Title</span><span class="v">${esc(i.title)}</span></div><div class="kv"><span class="k">Severity</span><span class="v"><span class="badge sev-${i.sev}" style="align-self:flex-start">${i.sev}</span></span></div><div class="kv"><span class="k">Where</span><span class="v">${esc(i.where)} · ${FLOORS.g.name}</span></div><div class="kv"><span class="k">Evidence</span><span class="v">Heatmap (${i.viz ? viz(i.viz).name : "Signal strength"}) with the spot marked, the measurements there, and the network's details</span></div><div class="kv"><span class="k">Fix</span><span class="v">${esc(i.fix)}</span></div></div>
      ${i.x != null ? `<canvas data-heat="thumb-${i.viz || "signal"}" data-outline="1" style="width:100%;aspect-ratio:30/18;border-radius:10px;background:var(--fill)"></canvas>` : ""}
      <div class="actions"><button class="btn" data-w="close">Cancel</button><button class="btn primary" data-w="saveFinding" data-i="${i.id}">Create finding</button></div>`;
  } else if (s === "lib") {
    const seen = new Set(APS.map((a) => a.model));
    b = `<h2>Access point models</h2><p>Recognized from beacons and MAC prefixes, and used to plan. ${WS.seg === "plan" ? "Pick one to place." : ""}</p><div class="searchbox"><svg class="i" viewBox="0 0 24 24"><path d="${ICONS.search}"/></svg><input placeholder="Search 1,400 models" aria-label="Search models"></div>
      <div class="card flush">${MODELS.filter((m) => m.mount !== "Device").map((m) => `<div class="lib-row"><span class="apicon">${ic("ap")}</span><div class="txt"><strong>${esc(m.name)} ${seen.has(m.id) ? `<span class="tag mine">On this site</span>` : ""}</strong><span class="sub">${m.std} · ${m.bands.join(" / ")} GHz · ${m.streams} · up to ${Math.max(...Object.values(m.tx))} dBm · ${m.mount}</span></div><button class="btn sm ${WS.libSel === m.id ? "primary" : ""}" data-w="libPick" data-m="${m.id}">${WS.libSel === m.id ? "Selected" : "Use"}</button></div>`).join("")}</div>
      <div class="actions"><button class="btn" data-w="toast" data-t="Add your own: name, bands, power per band and antenna gain, or import the vendor's antenna file">${ic("plus")} Add a model</button><button class="btn primary" data-w="close">Done</button></div>`;
    wideSheet = true;
  } else if (s === "new") b = wizardHtml();
  else if (s === "ar") { b = arHtml(); wideSheet = true; }
  else if (s === "issue") { b = `<h2>Issue</h2>${issuesList()}`; }
  else if (s === "bss") { b = bssDetail(BSS.find((q) => q.id === WS.nsel)); }
  return `<div class="scrim" data-w="scrim"><div class="sheet ${wideSheet ? "wide" : ""}" role="dialog"><div class="grab"></div>${b}${["viz", "details", "planinfo", "issue", "bss"].includes(s) ? `<div class="actions"><button class="btn primary" data-w="close">Done</button></div>` : ""}</div></div>`;
}
function wizardHtml() {
  const z = WS.wiz;
  const steps = `<div class="wiz-steps">${[1, 2, 3].map((n) => `<span class="${n <= z.step ? "on" : ""}"></span>`).join("")}</div>`;
  const choice = (k, v, icon, t, sub, dis) => `<button class="choice ${z[k] === v ? "on" : ""}" data-w="wiz" data-k="${k}" data-v="${v}" ${dis ? "disabled" : ""}><span class="ticon">${ic(icon)}</span><span class="txt"><strong>${t}</strong><span>${sub}</span></span></button>`;
  const noAr = S.platform === "desktop" || S.platform === "browser";
  if (z.step === 1) return `${steps}<h2>Floor plan</h2><p>Any picture of the layout works. You can swap in a better one later.</p>
    ${choice("src", "photo", "camera", "Take a photo", "Of a printed plan or the fire escape plan by the door", noAr)}
    ${choice("src", "file", "image", "Choose a file", "Image or PDF, or a plan from another survey tool")}
    ${choice("src", "trace", "ruler", "Trace it with the camera", S.platform === "ios" ? "Walk around: iPhone with LiDAR draws the walls for you" : "Tap each corner of the room with the AR ruler", noAr)}
    ${choice("src", "grid", "grid", "No plan: use a grid", "Measure on a blank grid; add the plan later")}
    <div class="actions"><button class="btn" data-w="close">Cancel</button><button class="btn primary" data-w="wizNext">Next</button></div>`;
  if (z.step === 2) return `${steps}<h2>Set the scale</h2><p>Tell FluidNettest how long one thing on the plan is, so distances and the AR ruler line up.</p>
    <div class="plan" style="width:100%;position:relative">${planSvg({ floor: "g", ruler: { x1: 3, y1: 7, x2: 3, y2: 10 } })}</div>
    <div class="inline"><span class="lbl" style="flex:none">Hallway width</span><input class="field" style="min-height:40px" value="${z.scale ? lenTxt(z.scale) : ""}" placeholder="e.g. 3 m" aria-label="Length of the line"></div>
    <div class="row-btns">${noAr ? "" : `<button class="btn" data-w="openAr" data-ret="wiz">${ic("ruler")} Measure it with the AR ruler</button>`}<button class="btn" data-w="wiz" data-k="scale" data-v="0.9">Use a door (0.9 m)</button></div>
    <div class="actions"><button class="btn" data-w="wizBack">Back</button><button class="btn primary" data-w="wizNext">${z.scale ? "Next" : "Skip"}</button></div>`;
  return `${steps}<h2>What to measure</h2>
    <div class="card flush"><div class="kv"><span class="k">Name</span><span class="v"><input class="field" style="min-height:36px" value="Ground floor"></span></div><div class="kv"><span class="k">Network</span><span class="v">Birchwood-Staff<span class="sub">The one you're on. Every network nearby is recorded too.</span></span></div></div>
    <div class="card flush"><div class="opt"><div class="txt"><strong>Signal and networks</strong><span class="sub">${S.platform === "ios" ? "Not available on iPhone and iPad" : "Passive: every network, band and channel"}</span></div><input type="checkbox" class="switch" ${S.platform === "ios" ? "disabled" : "checked"}></div>
    <div class="opt"><div class="txt"><strong>Speed at each point</strong><span class="sub">Active: download, upload, latency, jitter and loss to your Agent (iperf3) or the internet. Adds 5 s a point.</span></div><input type="checkbox" class="switch" data-w="wiz" data-k="active" ${z.active ? "checked" : ""}></div></div>
    <div class="actions"><button class="btn" data-w="wizBack">Back</button><button class="btn primary" data-w="wizDone">${ic("walk")} Start walking</button></div>`;
}

/* ---------- AR ruler */
const AR_MODES = [["distance", "Distance", "ruler"], ["height", "Height", "height"], ["path", "Path", "path"], ["area", "Room", "area"]];
function arWorld(u, v) { v = Math.max(v, .5); const z = 1.4 * .9 / (v - .46); return { x: (u - .5) * 1.6 * z / .9, z }; }
function arResult() {
  const a = WS.ar, pts = [...a.pts];
  if (a.mode === "height") { if (pts.length < 1) return null; const p0 = pts[0], p1 = pts[1] || a.cur; if (!p1) return null; const w = arWorld(p0.u, p0.v); return { v: Math.max(0, (p0.v - p1.v) * w.z * 1.15), kind: "Height" }; }
  const all = a.done ? pts : a.cur ? [...pts, a.cur] : pts;
  if (all.length < 2) return null;
  const W3 = all.map((p) => arWorld(p.u, p.v));
  let len = 0; for (let i = 1; i < W3.length; i++) len += Math.hypot(W3[i].x - W3[i - 1].x, W3[i].z - W3[i - 1].z);
  if (a.mode === "area") { if (W3.length < 3) return { v: len, kind: "Path" }; let ar = 0; W3.forEach((p, i) => { const q = W3[(i + 1) % W3.length]; ar += p.x * q.z - q.x * p.z; }); return { v: Math.abs(ar) / 2, kind: "Area", per: len + Math.hypot(W3[0].x - W3.at(-1).x, W3[0].z - W3.at(-1).z) }; }
  return { v: len, kind: a.mode === "path" ? "Path" : "Distance" };
}
function arHtml() {
  const a = WS.ar;
  if (S.platform === "desktop" || S.platform === "browser") return `<h2>AR ruler</h2><div class="empty"><div class="big">${ic("camera")}</div><strong>The AR ruler needs a phone or tablet camera</strong>It uses ARCore on Android and ARKit on iPhone and iPad (most accurate with LiDAR). Measurements you take there sync to this project.</div>
    <div class="actions"><button class="btn" data-w="planRuler">${ic("ruler")} Measure on a floor plan</button><button class="btn primary" data-w="toast" data-t="Sent: open FluidNettest on your phone, it opens the AR ruler in this project">${ic("share")} Open on my phone</button></div>`;
  const r = arResult();
  const dims = { w: 600, h: 420 };
  const P = (p) => [p.u * dims.w, p.v * dims.h];
  const all = a.cur && !a.done && !(a.mode === "distance" && a.pts.length >= 2) && !(a.mode === "height" && a.pts.length >= 2) ? [...a.pts, a.cur] : a.pts;
  let svg = "";
  if (all.length > 1) svg += `<polyline class="ar-line" fill="none" points="${all.map((p) => P(p).join(",")).join(" ")}${a.mode === "area" && a.done ? " " + P(all[0]).join(",") : ""}"/>`;
  if (a.mode === "area" && all.length > 2) svg += `<polygon fill="rgba(10,132,255,.25)" points="${all.map((p) => P(p).join(",")).join(" ")}"/>`;
  svg += a.pts.map((p) => `<circle class="ar-dot" cx="${P(p)[0]}" cy="${P(p)[1]}" r="8"/>`).join("");
  if (r && all.length > 1) { const m = all[Math.floor((all.length - 1) / 2)], n = all[Math.ceil((all.length - 1) / 2) === Math.floor((all.length - 1) / 2) ? all.length - 1 : Math.ceil((all.length - 1) / 2)]; svg += `<text class="ar-lbl" x="${(P(m)[0] + P(n)[0]) / 2}" y="${(P(m)[1] + P(n)[1]) / 2 - 14}">${r.kind === "Area" ? (WS.units === "m" ? fmt(r.v, 2) + " m²" : fmt(r.v * 10.764, 1) + " ft²") : lenTxt(r.v)}</text>`; }
  const msg = !a.ready ? "Move your phone slowly to find the floor" : a.pts.length === 0 ? "Point at the start and tap +" : a.done || (a.mode === "distance" && a.pts.length >= 2) || (a.mode === "height" && a.pts.length >= 2) ? "Saved below, or measure again" : a.mode === "height" ? "Tilt up to the top and tap +" : a.mode === "distance" ? "Move to the end and tap +" : "Tap + at each corner, ✓ to finish";
  const finished = a.done || (a.mode === "distance" && a.pts.length >= 2) || (a.mode === "height" && a.pts.length >= 2);
  return `<div class="inline" style="justify-content:space-between"><h2>AR ruler</h2><div class="tabs-mini" style="width:100px">${["m", "ft"].map((u) => `<button class="${WS.units === u ? "on" : ""}" data-w="units" data-u="${u}">${u}</button>`).join("")}</div></div>
    <div class="tabs-mini">${AR_MODES.map(([id, l]) => `<button class="${a.mode === id ? "on" : ""}" data-w="arMode" data-m="${id}">${l}</button>`).join("")}</div>
    <div class="ar" id="ar"><div class="door"></div><div class="plug"></div>${a.ready ? "" : `<div class="scanning"><span class="spinner" style="border-color:rgba(255,255,255,.3);border-top-color:#fff;width:28px;height:28px"></span></div>`}
      <svg viewBox="0 0 600 420" preserveAspectRatio="none">${svg}</svg>${a.ready && !finished ? `<div class="reticle" style="left:${(a.cur?.u ?? .5) * 100}%;top:${(a.cur?.v ?? .66) * 100}%"></div>` : ""}
      <div class="ar-msg">${msg}</div>
      <div class="ar-ctl"><button class="ar-sm" data-w="arUndo" aria-label="Undo">${ic("undo")}</button><button class="shutter" data-w="arAdd" aria-label="Add point" ${a.ready ? "" : "disabled"}>${ic(finished ? "refresh" : "plus")}</button><button class="ar-sm" data-w="arDone" aria-label="Finish">${ic("check")}</button></div></div>
    <div class="card" style="display:flex;align-items:center;gap:12px;padding:10px 14px"><div class="grow"><strong style="font-size:20px">${r ? (r.kind === "Area" ? (WS.units === "m" ? fmt(r.v, 2) + " m²" : fmt(r.v * 10.764, 1) + " ft²") : lenTxt(r.v)) : "—"}</strong><div class="muted small">${r?.kind === "Area" ? `Perimeter ${lenTxt(r.per)} · ` : ""}${S.platform === "ios" ? "LiDAR: about ±1 cm" : "About ±1 cm per meter. Move slowly for the best result."}</div></div></div>
    <div class="actions"><button class="btn" data-w="close">Close</button>${a.ret === "wiz" ? `<button class="btn primary" data-w="arUse" ${r ? "" : "disabled"}>Use as the plan's scale</button>` : `<button class="btn" data-w="arPlan" ${r ? "" : "disabled"}>${ic("wall")} Add to a plan as a wall</button><button class="btn primary" data-w="arSave" ${r ? "" : "disabled"}>${ic("check")} Save</button>`}</div>`;
}

/* ------------------------------------------------------------------ Actions */
function planPoint(ev) {
  const el = document.getElementById("plan");
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: clamp((ev.clientX - r.left) / r.width * W, 0, W), y: clamp((ev.clientY - r.top) / r.height * H, 0, H) };
}
function measureAt(x, y) {
  if (S.platform === "browser") { toast("Measuring needs the app on a phone or laptop", "error"); return; }
  if (WS.measuring) return;
  if (WS.compare || WS.snap !== "after") { WS.compare = false; WS.snap = "after"; }
  const stages = S.platform === "ios" ? ["Download test", "Upload test", "Latency and loss"] : ["Scanning 2.4 GHz", "Scanning 5 GHz", "Scanning 6 GHz", "Download test", "Upload test", "Latency and loss"];
  WS.measuring = { x, y, p: 0, stage: stages[0] };
  let i = 0;
  const step = () => {
    i++;
    if (i >= stages.length) { addPoint(x, y); WS.measuring = null; render(); return; }
    WS.measuring.p = i / stages.length; WS.measuring.stage = stages[i]; render(); setTimeout(step, 320);
  };
  render(); setTimeout(step, 320);
}
function addPoint(x, y) {
  const pts = WS.snaps.after.pts;
  pts.forEach((p) => delete p.fresh);
  const n = Math.max(0, ...WS.snaps.after.pts.map((p) => p.n), ...WS.snaps.before.pts.map((p) => p.n)) + 1;
  pts.push({ x, y, n, t: "after", fresh: true });
  WS.selPt = n;
}
function act(d, el, ev) {
  switch (d.w) {
    case "mk": ACT.mk({ k: d.k, t: d.t }); return;
    case "mkOld":
      if (d.k === "reset") { const keep = { theme: WS.theme, size: WS.size, fw: WS.fw, fh: WS.fh }; Object.assign(S, { tab: "wifi", seg: "survey", floor: null, snap: "after", compare: false, viz: "signal", selPt: null, sheet: null, findings: [], dismissed: [], snaps: SNAPS0(), force: "live", platform: "android", reportState: null, psel: null, tool: "select", issueSel: null, walk: null, newSurvey: false }, keep); initPlan(); WS.planVer++; heatCache.clear(); }
      else if (d.k === "size") { WS.size = d.t; const z = SIZES.find(([id]) => id === d.t); [WS.fw, WS.fh] = [z[2], z[3]]; }
      else S[d.k] = d.t;
      if (d.k === "platform" && d.t === "ios" && !IOS_OK.includes(WS.viz)) { /* keep showing the Android points */ }
      break;
    case "mkToggle": WS.mkOpen = !WS.mkOpen; break;
    case "tab": WS.sheet = null; go(d.t, null, { tab: 1 }); return;
    case "seg": WS.seg = d.s; WS.sheet = null; if (S.route.v !== "wifi") { go("wifi", null, { tab: 1 }); return; } break;
    case "floor": WS.floor = d.f || null; WS.selPt = null; break;
    case "planFloor": WS.seg = "plan"; WS.pfloor = d.f; WS.psel = null; break;
    case "snap": WS.snap = d.s; WS.compare = false; WS.selPt = null; break;
    case "compare": WS.compare = !WS.compare; break;
    case "net": WS.net = el.value; break;
    case "band": WS.band = el.value; break;
    case "mode": WS.mode = d.m; if (d.m === "tap") WS.walk = null; break;
    case "endWalk": WS.walk = null; WS.mode = "tap"; toast("Walk saved"); return;
    case "undo": { const pts = WS.snaps.after.pts; const last = pts.filter((p) => p.fresh || p.n > ALL_PTS.length).pop() || pts[pts.length - 1]; if (last) { pts.splice(pts.indexOf(last), 1); toast(`Removed point ${last.n}`); } return; }
    case "showAps": WS.showAps = !WS.showAps; break;
    case "pane": WS.pane = d.p; break;
    case "setViz": if (WS.seg === "plan") WS.pviz = d.v; else WS.viz = d.v; if (WS.sheet === "viz") WS.sheet = null; break;
    case "cb": WS.cb = el.checked; break;
    case "onlyBad": WS.onlyBad = el.checked; break;
    case "sheet": WS.sheet = d.s; break;
    case "close": WS.sheet = null; if (WS.ar?.ret === "wiz") { WS.sheet = "new"; WS.ar = null; } break;
    case "scrim": if (ev && ev.target === el) { WS.sheet = null; break; } return;
    case "toast": toast(d.t); return;
    case "issue": { const i = ISSUES.find((q) => q.id === d.i); if (S.route.v !== "wifi") go("wifi", null, { tab: 1 }); WS.seg = "survey"; WS.floor = "g"; WS.issueSel = WS.issueSel === d.i && !isPhone() ? null : d.i; WS.pane = "issues"; WS.showAps = true; if (i.viz) WS.viz = i.viz; if (i.id === "rogue") { WS.net = "*"; WS.band = "2.4"; } else if (i.id === "cochan" || i.id === "noise") WS.band = "2.4"; else { WS.band = "all"; WS.net = "Birchwood-Staff"; } WS.compare = false; WS.snap = "after"; WS.sheet = null; break; }
    case "issueFinding": WS.sheetIssue = d.i; WS.sheet = "finding"; break;
    case "saveFinding": WS.findings.push(d.i); addWifiFinding(d.i); WS.sheet = null; WS.issueSel = null; toast("Finding created with the heatmap as evidence · see Findings"); return;
    case "dismiss": WS.dismissed.push(d.i); WS.issueSel = null; toast("Marked as not an issue · undo in the log"); return;
    case "delPt": { const pts = WS.snaps[WS.snap].pts; const i = pts.findIndex((p) => p.n === WS.selPt); if (i >= 0) pts.splice(i, 1); WS.selPt = null; toast("Point deleted"); return; }
    case "remeasure": { const p = WS.snaps[WS.snap].pts.find((q) => q.n === WS.selPt); if (p) { WS.snaps.after.pts = WS.snaps.after.pts.filter((q) => q !== p); WS.sheet = null; measureAt(p.x, p.y); } return; }
    case "newSurvey": WS.wiz = { step: 1, src: S.platform === "desktop" || S.platform === "browser" ? "file" : "photo", scale: null, active: true }; WS.sheet = "new"; break;
    case "wiz": WS.wiz[d.k] = d.k === "scale" ? Number(d.v) : d.k === "active" ? el.checked : d.v; if (d.k === "active") return; break;
    case "wizNext": WS.wiz.step++; break;
    case "wizBack": WS.wiz.step--; break;
    case "wizDone": WS.sheet = null; S.force = "live"; if (S.route.v !== "wifi") go("wifi", null, { tab: 1 }); WS.seg = "survey"; WS.floor = "g"; WS.snaps.after.pts = []; WS.snap = "after"; WS.compare = false; WS.selPt = null; WS.newSurvey = true; toast("Survey started. Tap where you're standing."); return;
    case "speed": WS.speed = { p: 0 }; { const t = () => { WS.speed.p += .2; render(); if (WS.speed.p < 1) setTimeout(t, 350); }; setTimeout(t, 350); } break;
    case "speedTool": if (S.route.v !== "wifi") go("wifi", null, { tab: 1 }); WS.seg = "nearby"; WS.nview = "list"; act({ w: "speed" }); return;
    case "chanTool": if (S.route.v !== "wifi") go("wifi", null, { tab: 1 }); WS.seg = "nearby"; WS.nview = "channels"; break;
    case "nsel": WS.nsel = d.b; if (panes() < 2) { WS.sheet = "bss"; } break;
    case "nband": WS.nband = d.b; break;
    case "nmine": WS.nmine = !WS.nmine; break;
    case "nview": WS.nview = d.v; break;
    case "planModel": WS.libSel = d.m; WS.seg = "plan"; WS.tool = "ap"; WS.sheet = null; toast(`${model(d.m).name} selected: click the plan to place it`); return;
    // Plan
    case "tool": WS.tool = d.t; WS.ruler = null; break;
    case "mat": WS.mat = el.value; break;
    case "pfloor": WS.pfloor = el.value; WS.psel = null; break;
    case "pviz": WS.pviz = el.value; break;
    case "pband": WS.pband = el.value; break;
    case "suggest": suggestAps(); return;
    case "libPick": WS.libSel = d.m; if (WS.seg === "plan") { WS.tool = "ap"; WS.sheet = null; } break;
    case "delSel": deleteSel(); return;
    case "apmodel": { const a = WS.plan[WS.pfloor].aps.find((q) => q.id === WS.psel.id); a.model = el.value; const m = model(a.model); m.bands.forEach((b) => { if (!a.ch[b]) { a.ch[b] = b === "6" ? 37 : b === "5" ? 36 : 1; a.width[b] = b === "2.4" ? 20 : 80; } }); Object.keys(a.ch).forEach((b) => { if (!m.bands.includes(b)) { delete a.ch[b]; delete a.width[b]; } }); WS.planVer++; break; }
    case "apch": { const a = WS.plan[WS.pfloor].aps.find((q) => q.id === WS.psel.id); a.ch[d.b] = Number(el.value); WS.planVer++; break; }
    case "apname": { const a = WS.plan[WS.pfloor].aps.find((q) => q.id === WS.psel.id); a.label = el.value; break; }
    case "wallmat": WS.plan[WS.pfloor].walls[WS.psel.i].m = el.value; WS.planVer++; break;
    case "people": WS.people = clamp(Number(el.value) || 1, 1, 500); break;
    case "vsSurvey": WS.seg = "survey"; WS.floor = "g"; WS.compare = false; WS.snap = "after"; toast("Measured today vs the plan: within 3 dB at 36 of 41 points; the plan is a little optimistic in Records"); return;
    // Report
    case "repViz": { const L = WS.report.vizs; const i = L.indexOf(d.v); if (i >= 0) L.splice(i, 1); else L.push(d.v); WS.reportState = null; break; }
    case "rep": WS.report[d.k] = el.checked; WS.reportState = null; break;
    case "repFmt": WS.report.fmt = d.f; WS.reportState = null; break;
    case "makeReport": WS.reportState = "making"; setTimeout(() => { WS.reportState = "ready"; render(); }, 1300); break;
    // Tools and AR
    case "units": WS.units = d.u; break;
    case "zoom": WS.zoom = clamp(WS.zoom + Number(d.z) * .75, 1, 4); break;
    case "openAr": WS.ar = { mode: "distance", pts: [], cur: null, ready: false, done: false, ret: d.ret || null }; WS.sheet = "ar"; setTimeout(() => { if (WS.ar) { WS.ar.ready = true; render(); } }, 900); break;
    case "arMode": WS.ar.mode = d.m; WS.ar.pts = []; WS.ar.done = false; break;
    case "arAdd": { const a = WS.ar; if (!a.ready) return; const fin = a.done || (a.mode === "distance" && a.pts.length >= 2) || (a.mode === "height" && a.pts.length >= 2); if (fin) { a.pts = []; a.done = false; } else a.pts.push(a.cur || { u: .5, v: .66 }); break; }
    case "arUndo": WS.ar.pts.pop(); WS.ar.done = false; break;
    case "arDone": if (WS.ar.pts.length >= 2) WS.ar.done = true; break;
    case "arSave": { const r = arResult(); WS.measures.unshift({ id: Date.now(), label: `${r.kind} ${WS.measures.length + 1}`, v: r.v, kind: r.kind, when: "Just now" }); WS.ar.pts = []; WS.ar.done = false; WS.sheet = null; go("tools", null, { tab: 1 }); toast("Saved to Measurements, with a photo"); return; }
    case "arUse": { const r = arResult(); WS.wiz.scale = r.v; WS.ar = null; WS.sheet = "new"; break; }
    case "arPlan": WS.sheet = null; if (S.route.v !== "wifi") go("wifi", null, { tab: 1 }); WS.seg = "plan"; WS.tool = "wall"; toast("Draw the wall on the plan: it snaps to the length you measured"); return;
    case "planRuler": WS.sheet = null; if (S.route.v !== "wifi") go("wifi", null, { tab: 1 }); WS.seg = "plan"; WS.tool = "ruler"; break;
    default: return;
  }
  render();
}
function deleteSel() {
  const P = WS.plan[WS.pfloor];
  if (!WS.psel) return;
  if (WS.psel.t === "ap") P.aps = P.aps.filter((a) => a.id !== WS.psel.id); else if (MAT[P.walls[WS.psel.i]?.m] && P.walls[WS.psel.i].m !== "outer") P.walls.splice(WS.psel.i, 1); else { toast("Outer walls stay; change their material instead", "error"); return; }
  WS.psel = null; WS.planVer++; render();
}

/* ------------------------------------------------------------------ Events */
document.addEventListener("click", (ev) => {
  const el = ev.target.closest("[data-w]");
  if (!el || el.disabled) return;
  if ((el.tagName === "INPUT" && el.type !== "button") || el.tagName === "SELECT") return;
  ev.preventDefault(); act({ ...el.dataset }, el, ev);
});
document.addEventListener("change", (ev) => { const el = ev.target; if (el.dataset?.w && (el.tagName === "SELECT" || el.tagName === "INPUT")) act(el.dataset, el, ev); });
document.addEventListener("input", (ev) => {
  const el = ev.target;
  if (el.id === "nq") { WS.nq = el.value; render(); }
  if (el.id === "thr") { WS.thr[WS.viz] = Number(el.value); render(); }
  if (el.id === "target") { WS.target = Math.round(Number(el.value)); render(); }
});
// Pointer on the plan: measure (survey), or select, drag, draw and measure (plan).
let pdrag = null;
document.addEventListener("pointerdown", (ev) => {
  if (ev.target.closest(".mk-handle")) return;
  const arEl = ev.target.closest("#ar");
  if (arEl && !ev.target.closest("button")) { const r = arEl.getBoundingClientRect(); WS.ar.cur = { u: (ev.clientX - r.left) / r.width, v: (ev.clientY - r.top) / r.height }; act({ w: "arAdd" }); return; }
  const plan = ev.target.closest("#plan");
  if (!plan) return;
  const p = planPoint(ev);
  if (plan.dataset.kind === "survey") {
    const ptEl = ev.target.closest("[data-pt]");
    if (ptEl) { WS.selPt = Number(ptEl.dataset.pt); if (panes() < 2) WS.sheet = "details"; WS.pane = "spot"; render(); return; }
    if (ev.target.closest("[data-w='issue']")) return;
    if (WS.mode === "walk") {
      if (S.platform === "browser") { toast("Measuring needs the app on a phone or laptop", "error"); return; }
      WS.walk ||= [];
      const last = WS.walk[WS.walk.length - 1];
      WS.walk.push(p);
      if (last) { const d = Math.hypot(p.x - last.x, p.y - last.y), n = Math.max(1, Math.floor(d / 1.5)); for (let k = 1; k <= n; k++) addPoint(last.x + (p.x - last.x) * k / n, last.y + (p.y - last.y) * k / n); if (WS.compare || WS.snap !== "after") { WS.compare = false; WS.snap = "after"; } }
      render(); return;
    }
    measureAt(p.x, p.y); return;
  }
  // Plan editor
  const P = WS.plan[WS.pfloor];
  const apEl = ev.target.closest("[data-ap]"), wEl = ev.target.closest("[data-wall]");
  if (WS.tool === "select") {
    if (apEl) { WS.psel = { t: "ap", id: apEl.dataset.ap }; pdrag = { ap: P.aps.find((a) => a.id === apEl.dataset.ap), moved: false }; }
    else if (wEl) WS.psel = { t: "wall", i: Number(wEl.dataset.wall) };
    else WS.psel = null;
    if (WS.psel && panes() < 2 && !pdrag) WS.sheet = "planinfo";
    render(); return;
  }
  if (WS.tool === "ap") {
    const n = P.aps.length, m = model(WS.libSel);
    const a = { id: "u" + Date.now(), label: `AP ${n + 1}`, x: p.x, y: p.y, model: m.id, ch: {}, width: {} };
    m.bands.forEach((b) => { a.ch[b] = (b === "2.4" ? [1, 6, 11] : b === "5" ? [36, 52, 100, 149] : [5, 37, 69])[n % (b === "5" ? 4 : 3)]; a.width[b] = b === "2.4" ? 20 : 80; });
    P.aps.push(a); WS.psel = { t: "ap", id: a.id }; WS.planVer++; render(); return;
  }
  if (WS.tool === "wall") { pdrag = { wall: true, x1: p.x, y1: p.y }; WS.draft = { x1: p.x, y1: p.y, x2: p.x, y2: p.y }; render(); return; }
  if (WS.tool === "ruler") { pdrag = { ruler: true }; WS.ruler = { x1: p.x, y1: p.y, x2: p.x, y2: p.y }; render(); }
});
let raf = 0;
document.addEventListener("pointermove", (ev) => {
  const arEl = ev.target.closest?.("#ar");
  if (arEl && WS.ar?.ready) { const r = arEl.getBoundingClientRect(); WS.ar.cur = { u: (ev.clientX - r.left) / r.width, v: (ev.clientY - r.top) / r.height }; cancelAnimationFrame(raf); raf = requestAnimationFrame(render); return; }
  if (!pdrag) return;
  const p = planPoint(ev);
  if (!p) return;
  const snap = (v) => (ev.shiftKey ? v : Math.round(v * 4) / 4);
  if (pdrag.ap) { pdrag.ap.x = snap(p.x); pdrag.ap.y = snap(p.y); pdrag.moved = true; WS.planVer++; }
  else if (pdrag.wall) { let x2 = snap(p.x), y2 = snap(p.y); if (Math.abs(x2 - pdrag.x1) < Math.abs(y2 - pdrag.y1) * .2) x2 = pdrag.x1; if (Math.abs(y2 - pdrag.y1) < Math.abs(x2 - pdrag.x1) * .2) y2 = pdrag.y1; WS.draft = { x1: pdrag.x1, y1: pdrag.y1, x2, y2 }; }
  else if (pdrag.ruler) { WS.ruler.x2 = p.x; WS.ruler.y2 = p.y; }
  cancelAnimationFrame(raf); raf = requestAnimationFrame(render);
});
document.addEventListener("pointerup", () => {
  if (!pdrag) return;
  if (pdrag.ap && !pdrag.moved && panes() < 2) WS.sheet = "planinfo";
  if (pdrag.wall && WS.draft && Math.hypot(WS.draft.x2 - WS.draft.x1, WS.draft.y2 - WS.draft.y1) > .4) { WS.plan[WS.pfloor].walls.push({ ...WS.draft, m: WS.mat }); WS.planVer++; toast(`${MAT[WS.mat].name} wall, ${lenTxt(Math.hypot(WS.draft.x2 - WS.draft.x1, WS.draft.y2 - WS.draft.y1))}`); }
  WS.draft = null; pdrag = null; render();
});
document.addEventListener("keydown", (ev) => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
  if (ev.key === "Escape" || ev.altKey || ev.metaKey || ev.ctrlKey || S.palette || S.sheet) return;
  if (typing || WS.sheet) return;
  if (S.route.v === "wifi" && /^[1-4]$/.test(ev.key)) { act({ w: "seg", s: SEGS[Number(ev.key) - 1][0] }); return; }
  if (S.route.v !== "wifi") return;
  const k = ev.key.toLowerCase();
  if (WS.seg === "survey" && WS.floor) {
    if (k === "v") { const i = VIZ.findIndex((v) => v.id === WS.viz); WS.viz = VIZ[(i + 1) % VIZ.length].id; render(); }
    if (k === "z") act({ w: "undo" });
  }
  if (WS.seg === "plan") {
    const t = { s: "select", a: "ap", w: "wall", r: "ruler" }[k];
    if (t) act({ w: "tool", t });
    if (k === "v") { const i = PLAN_VIZ.indexOf(WS.pviz); WS.pviz = PLAN_VIZ[(i + 1) % PLAN_VIZ.length]; render(); }
    if (ev.key === "Delete" || ev.key === "Backspace") deleteSel();
  }
});

// Nearby is live: new readings every 2 seconds.
setInterval(() => { tickNearby(); if (S.route.v === "wifi" && WS.seg === "nearby" && !WS.sheet && !S.sheet && document.activeElement?.id !== "nq") render(); }, 2000);

// Findings from Wi-Fi issues go into the project's findings, with the heatmap as evidence.
function addWifiFinding(id) {
  const i = ISSUES.find((q) => q.id === id);
  S.wifiFindings.push({ id: 100 + S.wifiFindings.length, title: i.title, target: `${i.where} · Ground floor`, sev: i.sev, status: "open", cwe: "", source: "Wi‑Fi survey", detail: i.what, fix: i.fix, cvss: null,
    evidence: [["Wi‑Fi survey", "2026-12-21 10:42", "c3e18a90b27d4f15", `Heatmap: ${i.viz ? viz(i.viz).name : "Signal strength"}, Ground floor, today\nSpot marked on the plan; measurements attached`]] });
}
// Tools tab: the AR ruler is a tool of its own, and the survey and Plan use it too.
function toolsCard() {
  return `<div class="sec-head"><h2 class="tool-group">Saved measurements</h2><div class="tabs-mini" style="width:110px">${["m", "ft"].map((u) => `<button class="${WS.units === u ? "on" : ""}" data-w="units" data-u="${u}">${u}</button>`).join("")}</div></div>
    <div class="card flush measure-list">${WS.measures.map((m) => `<div class="list-row" style="cursor:default"><span class="ticon">${ic(m.kind === "Area" ? "area" : m.kind === "Height" ? "height" : m.kind === "Path" ? "path" : "ruler")}</span><span class="txt"><strong>${esc(m.label)}</strong><span class="sub">${m.kind} · ${m.when} · AR ruler, saved with a photo</span></span><strong class="mono">${m.kind === "Area" ? (WS.units === "m" ? `${fmt(m.v, 1)} m²` : `${fmt(m.v * 10.764, 0)} ft²`) : lenTxt(m.v)}</strong></div>`).join("")}</div>`;
}
function overviewCard() {
  if (S.project !== "birchwood") return "";
  return `<div class="card" style="display:flex;flex-direction:column;gap:10px"><div class="sec-head"><h2>Wi‑Fi</h2><button class="btn sm plain" data-w="seg" data-s="survey">Open</button></div>
    <div style="display:grid;grid-template-columns:${isPhone() ? "1fr" : "200px 1fr"};gap:12px;align-items:center"><canvas data-heat="thumb-signal" data-outline="1" style="width:100%;aspect-ratio:30/18;border-radius:8px;background:var(--fill)"></canvas>
    <div class="metric-grid"><div class="metric"><strong>${heatImage("survey").pct}%</strong><span>Ground floor at −67 dBm</span></div><div class="metric"><strong>3</strong><span>Access points</span></div><div class="metric ${openIssues().some((i) => i.sev === "high") ? "bad" : ""}"><strong>${openIssues().length}</strong><span>Open Wi‑Fi issues</span></div><div class="metric"><strong>1</strong><span>Rogue network</span></div></div></div></div>`;
}
// Projects without a survey start empty; the sample survey is in Birchwood Dental.
function otherProjectHome() {
  return `<div class="content"><div class="page">${ctaCard()}<div class="card note info">${ic("info")}<div class="grow small">The sample survey in this mockup is in <b>Birchwood Dental</b>. <button class="link" data-act="openProject" data-id="birchwood">Open it</button></div></div></div></div>`;
}
return {
  html: wifiHtml,
  sheet: sheetHtml,
  after: drawCanvases,
  toolsCard, overviewCard,
  closeSheet() { if (!WS.sheet) return false; act({ w: "close" }); return true; },
};
})();

/* ------------------------------------------------------------------ Actions */

let root;
const ACT = {
  mk(d) {
    if (d.k === "reset") { location.hash = ""; location.reload(); return; }
    if (d.k === "theme") { S.appearance = d.t; S.theme = d.t; }
    else S[d.k] = d.t;
    // The platform never picks the layout: any platform can have any window shape.
    if (d.k === "size") { const z = SIZES.find(([id]) => id === d.t); if (z) [S.fw, S.fh] = [z[2], z[3]]; }
    render();
  },
  go: (d) => go(d.v, d.a || null, { tab: d.tab }),
  toolCat: (d) => { S.toolCat = d.t; render(); },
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
  labelSheet: (d) => { S.sheet = { kind: "label", ip: d.ip, known: !!d.known }; render(); setTimeout(() => { const el = document.getElementById(d.focus === "note" ? "lbl-note" : "lbl-name"); if (el) { el.focus(); el.select?.(); } }, 20); },
  labelKind: (d) => { S.sheet.kind2 = d.t; S.sheet.name = document.getElementById("lbl-name").value; S.sheet.note = document.getElementById("lbl-note").value; render(); },
  labelSave: () => {
    const dev = DEVICES.find((x) => x.ip === S.sheet.ip);
    dev.label = document.getElementById("lbl-name").value.trim();
    dev.note = document.getElementById("lbl-note").value.trim();
    if (S.sheet.kind2) dev.kind = S.sheet.kind2;
    if (S.sheet.known) { dev.isNew = false; dev.known = true; ALERTS.forEach((a) => { if (a.open[1] === dev.ip && a.id === "new") a.done = true; }); }
    S.sheet = null; toast(dev.label ? `Saved as “${dev.label}”` : "Saved", "success");
  },
  labelClear: () => { const dev = DEVICES.find((x) => x.ip === S.sheet.ip); dev.label = ""; dev.note = ""; S.sheet = null; toast("Name and notes cleared"); },
  alertOpen: (d) => { const a = ALERTS.find((x) => x.id === d.id); go(a.open[0], a.open[1]); },
  alertDo: (d) => {
    const a = ALERTS.find((x) => x.id === d.id);
    const done = (msg) => { a.done = true; toast(msg, "success"); };
    switch (d.t) {
      case "snooze": return done("Snoozed until tomorrow");
      case "recheck": toast("Checking vps.example.net:2222…"); return setTimeout(() => toast("Still not answering. Port 80 and 443 are up, so the server is on: SSH may have stopped."), 1200);
      case "term": return ACT.openTerm({ id: "vps" });
      case "name": return ACT.labelSheet({ ip: "192.168.50.52", known: "1" });
      case "known": { const dev = DEVICES.find((x) => x.ip === "192.168.50.52"); dev.isNew = false; dev.known = true; return done("cam-porch marked as yours"); }
      case "scan": return ACT.scanTarget({ t: "192.168.50.52" });
      case "finding": return go("finding", "3");
      case "tls": return ACT.goTool({ t: "tls", x: "nas.home.arpa:443" });
    }
  },
  markUnknown: (d) => { const dev = DEVICES.find((x) => x.ip === d.ip); dev.known = false; toast(`${dn(dev)} is marked as unknown again`); },
  forgetSheet: (d) => { const dev = DEVICES.find((x) => x.ip === d.ip); S.forgetIp = d.ip; S.sheet = { kind: "confirm", danger: true, title: `Forget ${esc(dn(dev))}?`, text: `Clears your name and notes, linked addresses, its saved login and its monitoring history. It goes back to an unknown device, and shows up as new the next time it's found. Findings about it stay in the project.`, ok: "forgetYes", okLabel: "Forget" }; render(); },
  forgetYes: () => {
    const dev = DEVICES.find((x) => x.ip === S.forgetIp);
    Object.assign(dev, { label: "", note: "", links: [], isNew: true, known: false, follow: true });
    delete S.watch[dev.ip];
    const hi = HOSTS.findIndex((h) => h.ip === dev.ip); if (hi >= 0) HOSTS.splice(hi, 1);
    S.sheet = null; toast(`Forgot everything you added about ${dn(dev)}`);
  },
  linkSheet: (d) => { S.sheet = { kind: "link", ip: d.ip, t: "IP" }; render(); setTimeout(() => document.getElementById("link-v")?.focus(), 20); },
  linkType: (d) => { S.sheet.t = d.t; S.sheet.v = document.getElementById("link-v").value; render(); },
  linkSave: () => {
    const v = document.getElementById("link-v").value.trim();
    const ok = { IP: /^\d{1,3}(\.\d{1,3}){3}$/, MAC: /^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i, Hostname: /^[a-z0-9.-]+$/i }[S.sheet.t];
    if (!ok.test(v)) { S.sheet.err = `That doesn't look like ${S.sheet.t === "IP" ? "an IP address" : S.sheet.t === "MAC" ? "a MAC address" : "a host name"}`; S.sheet.v = v; return render(); }
    const dev = DEVICES.find((x) => x.ip === S.sheet.ip);
    (dev.links = dev.links || []).push({ t: S.sheet.t, v, note: document.getElementById("link-note").value.trim() });
    S.sheet = null; toast(`Linked ${v} to ${dn(dev)}`, "success");
  },
  unlink: (d) => { const dev = DEVICES.find((x) => x.ip === d.ip); const [l] = dev.links.splice(+d.t, 1); toast(`Unlinked ${l.v}`); },
  monitorOn: (d) => { S.watch[d.ip] = true; go("monitor", d.ip); toast("Monitoring on", "success"); },
  monTab: (d) => { S.mon[d.ip] = { ...(S.mon[d.ip] || {}), tab: d.t }; render(); },
  monCheck: () => { toast("Checking…"); setTimeout(() => toast("Up · 1.3 ms · ports unchanged", "success"), 900); },
  markKnown: (d) => { const dev = DEVICES.find((x) => x.ip === d.ip); dev.isNew = false; dev.known = true; ALERTS.forEach((a) => { if (a.open[1] === dev.ip && a.id === "new") a.done = true; }); toast(`${dn(dev)} marked as known`); },
  toast: (d) => toast(d.t),
  copy: (d) => toast(`Copied ${d.t}`, "success"),
  refreshNet: () => toast("Network refreshed"),
  retry: () => { S.force = "live"; render(); toast("Worked this time", "success"); },
  unlock: () => { S.force = "live"; toast("Unlocked", "success"); },
  toggleNet: () => { S.showNet = !S.showNet; render(); },
  askWifi: () => { S.sheet = { kind: "wifi" }; render(); },
  wifiYes: () => { S.sheet = null; S.wifiName = true; toast("Wi‑Fi name shown", "success"); },
  publicOn: () => { S.prefs.publicIp = true; render(); },
  findDevices: () => { S.force = "live"; findDevices(); },
  devView: (d) => { S.devView = d.t; render(); },
  scanTarget: (d) => { S.sheet = null; S.scan.target = d.t; S.scan.status = "idle"; go("scan", null, { tab: 1 }); },
  saveFound: (d) => {
    const run = S.scan.run, ips = (d.t ? [d.t] : hostsOf(run)).filter((ip) => !isSavedHost(ip));
    const newDevs = ips.filter((ip) => !projDevices().some((x) => x.ip === ip));
    savedHere().push(...newDevs);
    const logins = ips.map((ip) => DEVICES.find((x) => x.ip === ip)).filter((x) => x && !loginOf(x)).map((x) => ({ id: "s" + x.ip, name: x.label || x.name || x.ip, address: x.ip, ip: x.ip, user: "", port: 22, auth: "password", tags: [], fp: "" }));
    HOSTS.push(...logins);
    // Undo covers everything saved from these results.
    const before = S.lastSaved && S.lastSaved.run === run && S.lastSaved.project === S.project ? S.lastSaved : { ips: [], devs: [], logins: [] };
    S.lastSaved = { run, project: S.project, ips: [...before.ips, ...ips], devs: [...before.devs, ...newDevs], logins: [...before.logins, ...logins] };
    toast(`Saved ${nHosts(ips.length)} to ${proj().name}`, "success");
  },
  undoSaveFound: () => {
    const { ips, devs, logins } = S.lastSaved;
    S.saved[S.project] = savedHere().filter((ip) => !devs.includes(ip));
    logins.forEach((h) => { const i = HOSTS.indexOf(h); if (i >= 0) HOSTS.splice(i, 1); });
    S.lastSaved = null;
    toast(`Removed ${nHosts(ips.length)} again`);
  },
  scanChip: (d) => { S.scan.target = d.t; render(); },
  preset: (d) => { S.scan.preset = d.t; render(); },
  startScan: () => { if (S.force !== "live") S.force = "live"; S.scan.status = "idle"; startScan(); },
  histOpen: (d) => { S.histKind = d.t; S.histQ = ""; go("history"); },
  histKind: (d) => { S.histKind = d.t; render(); },
  histClearAsk: () => { S.sheet = { kind: "confirm", title: "Clear this project's history?", text: "The saved results of every scan and tool run here are deleted from this device. Devices, findings and notes stay.", ok: "histClear", okLabel: "Clear", danger: true }; render(); },
  histClear: () => { S.hist[S.project] = []; S.past = null; S.sheet = null; toast("History cleared"); },
  openLive: (d) => (toolById(d.t) ? go("tool", d.t) : go(d.t, null, { tab: 1 })),
  openRun: (d) => {
    const h = histHere().find((x) => String(x.id) === String(d.id));
    if (!h) return;
    S.toasts = [];
    if (h.v === "overview") return S.route.v === "overview" ? toast("9 devices, listed above") : go("overview");
    S.past = h;
    if (h.v === "scan") {
      if (S.scan.status === "running") { S.past = null; toast("A scan is running. Stop it first to open an earlier one", "error"); return; }
      const now = { target: S.scan.target, preset: S.scan.preset };
      const pid = PRESETS.find((p) => h.sub.startsWith(p.title))?.id || "quick";
      Object.assign(S.scan, { target: h.target, preset: pid });
      S.scan.run = h.s !== "ok" ? null : h.run || { ...computeRun(), at: h.at };
      if (h.s !== "ok") Object.assign(S.scan, now, { target: h.target });
      S.scan.status = "done";
      if (S.route.v === "scan") render(); else go("scan");
      const c = document.getElementById("content"); const r = document.querySelector(".note.info"); if (c && r) c.scrollTo({ top: r.offsetTop - 8 });
      return;
    }
    S.tool[h.v] = { input: h.target, status: h.s === "ok" ? "done" : "idle", opt: null };
    if (S.route.v === "tool" && S.route.a === h.v) render(); else go("tool", h.v);
  },
  closePast: (d) => { S.past = null; if (d.t === "scan") S.scan.status = "idle"; else S.tool[d.t].status = "idle"; render(); },
  runAgain: (d) => { S.past = null; if (d.t === "scan") startScan(); else ACT.runTool({ id: d.t }); },
  stopScan: () => { clearInterval(S.scan.iv); S.scan.status = "idle"; record("scan", "Port scan", S.scan.target, "Stopped by you", "stop"); toast("Scan stopped"); },
  scopeYes: () => { if (S.project === "scratch") { S.scratchOk = true; S.sheet = null; return startScan(); } if (S.scan.target.startsWith("192.168.60.")) { S.labScope = true; S.sheet = null; toast(`Added ${LAB_NET} to Homelab's scope`, "success"); return startScan(); } S.scopeAsked = true; PROJECTS[0].scope = [NET.cidr]; S.sheet = null; toast(`Added ${NET.cidr} to Homelab's scope`, "success"); startScan(); },
  addFindings: () => { toast("Added 2 findings to Homelab", "success"); },
  importSheet: () => { S.sheet = { kind: "import" }; render(); },
  toolOpt: (d) => { S.tool[d.id].opt = d.t; render(); },
  runTool: (d) => {
    const id = d.id || S.route.a;
    const t = toolById(id);
    const st = (S.tool[id] ||= { input: t.def || "", status: "idle", opt: null });
    S.force = "live";
    if (!t.runs.includes(S.platform) && !S.agent.connected) return toast(`${PLAT[S.platform]} can't run ${t.title}. Connect an Agent.`, "error");
    if (id === "traffic" && !st.vpnOk) { S.sheet = { kind: "confirm", title: "Allow FluidNettest to watch traffic?", text: "Android will ask to let FluidNettest set up a VPN connection. It stays on this phone: traffic goes to its usual destination, FluidNettest only reads which app talks to which host.", ok: "vpnYes", okLabel: "Continue" }; return render(); }
    S.past = null;
    st.status = "running"; render();
    // Slow enough to open another tab meanwhile.
    setTimeout(() => {
      st.status = /^(nope|bad|x)$/.test(st.input) ? "error" : "done";
      const old = HISTORY.find((h) => h.v === id && h.s === "ok");
      const h = record(id, t.title, st.input, st.status === "error" ? "No answer within 5 seconds" : old?.sub || "Finished", st.status === "error" ? "fail" : "ok");
      S.cur = { ...S.cur, [id]: h.id };
      if (S.route.v === "tool" && S.route.a === id) render(); else doneToast(`${t.title} finished`, h.id);
    }, 4000);
  },
  newProject: () => { S.sheet = { kind: "newProject" }; render(); },
  createProject: (d) => {
    const id = "p" + Date.now();
    const home = d.t === "My home network";
    PROJECTS.push({ id, name: home ? "Maple House" : d.t === "Blank" ? "New project" : d.t, kind: d.t === "Blank" ? "Project" : d.t, client: "", scope: home ? [NET.cidr] : [], exclude: [], updated: "just now" });
    S.sheet = null; S.project = id; S.stack = [{ v: "projects", a: null }]; S.route = { v: "overview", a: null }; syncHash();
    toast(home ? `Created with ${NET.cidr} in scope` : "Project created", "success");
  },
  openProject: (d) => openProject(d.id),
  quickTest: () => {
    if (!PROJECTS.some((p) => p.id === "scratch")) PROJECTS.push({ id: "scratch", name: "Quick test", kind: "Not saved", client: "", scope: [], exclude: [], temp: true, archived: true, age: 0 });
    S.saved.scratch = [];
    Object.assign(S, { scratchFindings: [], scratchFound: false, scratchOk: false, sheet: null });
    S.leaving = true; openProject("scratch");
    toast("Quick test started. Nothing is saved unless you keep it");
  },
  discardYes: (d) => { PROJECTS.splice(PROJECTS.findIndex((p) => p.id === "scratch"), 1); S.leaving = true; S.sheet = null; S.cap.n = 0; S.scan.run = null; S.project = "homelab"; if (d.id) openProject(d.id); else ACT.allProjects(); toast("Quick test discarded"); },
  keepSheet: (d) => { S.sheet = { kind: "keep", next: d.id }; render(); setTimeout(() => document.getElementById("keep-name")?.select(), 20); },
  keepYes: (d) => {
    const p = PROJECTS.find((x) => x.id === "scratch");
    const name = document.getElementById("keep-name")?.value.trim() || "Saved test";
    Object.assign(p, { id: "kept" + Date.now(), name, kind: "Home network", temp: false, archived: false, scope: S.scratchOk ? [NET.cidr] : [], pinned: false });
    S.project = p.id; S.leaving = true; S.sheet = null;
    if (d.id) openProject(d.id); else render();
    toast(`Saved as “${name}”`, "success");
  },
  pin: (d) => { const p = PROJECTS.find((x) => x.id === d.id); p.pinned = !p.pinned; toast(p.pinned ? `Pinned ${p.name}` : `Unpinned ${p.name}`); },
  projFilter: (d) => { S.projFilter = d.t; S.projQ = ""; S.projMore = false; render(); },
  projMore: () => { S.projMore = true; render(); },
  allProjects: () => { if (S.project === "scratch" && !S.leaving) { S.sheet = { kind: "discard" }; return render(); } S.leaving = false; S.sheet = null; S.stack = []; S.route = { v: "projects", a: null }; syncHash(); render(); },
  switchSheet: () => { S.sheet = { kind: "switch" }; render(); },
  scopeSheet: () => { S.sheet = { kind: "scopeEdit" }; render(); },
  closeSheetSaved: () => { S.sheet = null; toast("Scope saved", "success"); },
  reportSheet: () => { S.sheet = { kind: "report" }; render(); },
  settingsAt: (d) => { S.setQ = ""; if (S.route.v === "settings" && (panes() >= 2 || S.route.a)) { S.route.a = d.t; S.stack = S.stack; render(); } else go("settings", d.t); },
  openSettings: () => go("settings", null),
  jump: (d) => document.getElementById("set-" + d.t)?.scrollIntoView({ block: "start", behavior: "smooth" }),
  goTool: (d) => { S.tool[d.t] = { input: d.x, status: "idle" }; go("tool", d.t); },
  capSource: (d) => { if (d.t === "app") return toast("Pick an app: only its traffic is captured"); S.cap.source = d.t; render(); },
  capStart: () => {
    const c = S.cap;
    S.force = "live";
    if (S.platform === "android" && !c.vpnOk) { S.sheet = { kind: "confirm", title: "Let FluidNettest capture traffic?", text: "Android will ask to let FluidNettest set up a VPN connection. That's how it sees packets without root. Traffic still goes where it was going, nothing leaves the phone, and a notification shows while it runs.", ok: "vpnYes", okLabel: "Continue" }; return render(); }
    Object.assign(c, { status: "running", n: 0, sel: null, saved: false });
    render();
    clearInterval(c.iv);
    c.iv = setInterval(() => { c.n++; if (c.n >= PACKETS.length) { clearInterval(c.iv); c.status = "done"; } render(); }, 220);
  },
  vpnYes: () => { S.cap.vpnOk = true; S.sheet = null; ACT.capStart(); },
  capStop: () => { clearInterval(S.cap.iv); S.cap.status = "done"; render(); },
  capOpen: () => { clearInterval(S.cap.iv); Object.assign(S.cap, { status: "done", n: PACKETS.length, sel: null }); toast("Opened capture-2026-12-05.pcapng · 16 packets"); },
  capFilter: (d) => { S.cap.filter = d.t; S.cap.view = "packets"; render(); },
  capView: (d) => { S.cap.view = d.t; render(); },
  capSel: (d) => { S.cap.sel = d.i ? +d.i : null; render(); },
  capFollow: () => { S.sheet = { kind: "follow" }; render(); },
  capSave: () => { S.cap.saved = true; toast("Saved to the project · SHA-256 3f9a…c21e", "success"); },
  capDevice: (d) => { S.cap.filter = "ip.addr == " + d.t; go("capture", null, { tab: 1 }); },
  newFinding: () => newFinding(),
  findSev: (d) => { S.findSev = d.t; render(); },
  addCvss: (d) => { FINDINGS.find((f) => f.id === +d.id).cvss = { AV: "N", AC: "L", PR: "N", UI: "N", C: "L", I: "L", A: "N" }; render(); },
  delFinding: (d) => { S.sheet = { kind: "confirm", title: "Delete this finding?", text: "Its evidence is deleted too. You can undo for a few seconds.", ok: "delYes", okLabel: "Delete", id: d.id, danger: true }; render(); },
  delYes: (d) => { FINDINGS = FINDINGS.filter((f) => f.id !== +d.id); S.sheet = null; S.stack = S.stack.filter((r) => r.v !== "finding"); S.route = { v: "findings", a: null }; toast("Finding deleted · Undo"); },
  addHost: (d) => { S.sheet = { kind: "host", id: d.id && d.id !== "new" ? d.id : "", ip: d.ip || "" }; render(); setTimeout(() => document.getElementById(d.ip ? "h-user" : "h-addr")?.focus(), 20); },
  hostAuth: (d) => { S.sheet.auth = d.t; render(); },
  saveHost: () => {
    const s = S.sheet, v = (id) => document.getElementById(id)?.value.trim() || "";
    const addr = v("h-addr"), user = v("h-user"), port = +v("h-port") || 22;
    if (!addr) { S.sheet.err = "Enter an IP address or host name"; return render(); }
    let dev = DEVICES.find((x) => x.ip === addr || x.name === addr || x.label === addr);
    if (!dev) { dev = { ip: /^[\d.]+$/.test(addr) ? addr : "203.0.113." + (60 + DEVICES.length), name: /^[\d.]+$/.test(addr) ? "" : addr, kind: "Server", vendor: "", mac: "", ports: user ? [port] : [], svc: [], remote: !addr.startsWith("192.168.50.") }; DEVICES.push(dev); }
    let h = HOSTS.find((x) => x.id === s.id);
    if (user) {
      if (!h) { h = { id: "h" + Date.now(), tags: [], fp: "" }; HOSTS.push(h); }
      Object.assign(h, { name: dev.name || dev.label || addr, address: addr, ip: dev.ip, user, port, auth: s.auth || h.auth || "key" });
    }
    S.sheet = null;
    toast(user ? `Login saved for ${dn(dev)}. Tap Terminal to connect.` : `Added ${dn(dev)}`, "success");
    if (S.route.v !== "device" || S.route.a !== dev.ip) go("device", dev.ip); else render();
  },
  openTerm: (d) => openTerm(d.id),
  trustHost: (d) => { S.term.trusted[d.id] = true; S.sheet = null; openTerm(d.id); },
  closeTerm: () => { S.term.open = false; toast("Disconnected"); },
  termKey: (d) => { toast(`${d.t} sent`); document.getElementById("term-in")?.focus(); },
  runCmd: (d) => { const h = HOSTS.find((x) => x.id === d.id); S.sheet = { kind: "cmd", name: h.name, id: h.id }; render(); },
  cmdRun: () => { S.sheet.out = true; render(); },
  auditTab: (d) => { S.audit[d.id].tab = d.t; render(); },
  runAudit: (d) => { const a = S.audit[d.id || S.route.a]; S.force = "live"; a.status = "running"; render(); setTimeout(() => { a.status = "done"; render(); }, 1600); },
  authorize: () => { S.scopeAsked = true; toast("Authorization recorded", "success"); },
  appearance: (d) => setAppearance(d.t),
  agentCheck: () => { if (!S.agent.url) S.agent.url = "lab.home.arpa"; S.force = "live"; S.agent.step = "checking"; render(); setTimeout(() => { S.agent.step = "login"; render(); }, 900); },
  agentLogin: () => { S.agent.connected = true; toast("Signed in. Your projects are syncing", "success");  render(); },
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

function onKey(e) {
  const m = e.metaKey || e.ctrlKey;
  if (m && e.key.toLowerCase() === "k") { e.preventDefault(); S.palette = S.palette ? null : { q: "", idx: 0 }; return render(); }
  if (m && e.key === ",") { e.preventDefault(); return go("settings", null, { tab: 1 }); }
  if (S.palette) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); S.palette.idx = (S.palette.idx + (e.key === "ArrowDown" ? 1 : -1) + S.palette.list.length) % Math.max(1, S.palette.list.length); return render(); }
    if (e.key === "Enter" && S.palette.list[S.palette.idx]) { e.preventDefault(); return ACT.palPick({ i: S.palette.idx }); }
  }
  if (e.key === "Enter" && e.target.getAttribute?.("role") === "button" && e.target.dataset.act) { e.preventDefault(); return onClick({ target: e.target, preventDefault() {} }); }
  if (e.key === "Escape") { e.preventDefault(); return back(); }
  if (e.altKey && e.key === "ArrowLeft") { e.preventDefault(); return back(); }
  if (e.altKey && /^[1-5]$/.test(e.key) && inProject()) { e.preventDefault(); return go(TABS[+e.key - 1][0], null, { tab: 1 }); }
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
  document.addEventListener("click", onClick);
  document.addEventListener("input", onInput);
  document.addEventListener("change", (e) => { if (e.target.type === "checkbox" || e.target.tagName === "SELECT") onInput(e); });
  document.addEventListener("submit", onSubmit);
  document.addEventListener("keydown", onKey);
  document.addEventListener("pointerdown", onDown);
  document.addEventListener("pointerup", onUp);
  let w = wide();
  window.addEventListener("hashchange", () => { const [hv, ...hr] = location.hash.replace(/^#s-/, "").split("-"); if (VIEWS[hv] && (hv !== S.route.v || (hr.join("-") || null) !== S.route.a)) { S.route = { v: hv, a: hr.join("-") || null }; render(); } });
  // Re-render when the layout changes: the real window (narrow screens) or the frame's size.
  let lastCls = JSON.stringify(cls());
  window.addEventListener("resize", () => { const c = JSON.stringify(cls()); if (wide() !== w || c !== lastCls || wide()) { w = wide(); lastCls = c; render(); } });
  // Drag the frame's corner to resize it like a window, from full screen down to phone size.
  let drag = null;
  document.addEventListener("pointerdown", (e) => { if (e.target.closest(".mk-handle")) { e.preventDefault(); drag = { x: e.clientX, y: e.clientY, w: S.fw, h: S.fh, s: frameScale() }; } });
  window.addEventListener("pointermove", (e) => {
    if (!drag) return;
    S.fw = Math.round(Math.min(3840, Math.max(320, drag.w + (e.clientX - drag.x) / drag.s)));
    S.fh = Math.round(Math.min(2160, Math.max(240, drag.h + (e.clientY - drag.y) / drag.s)));
    S.size = (SIZES.find(([, , w, h]) => w === S.fw && h === S.fh) || ["custom"])[0];
    cancelAnimationFrame(drag.raf);
    drag.raf = requestAnimationFrame(render);
  });
  window.addEventListener("pointerup", () => (drag = null));
  render();
}
init();
