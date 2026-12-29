// Where things live in the app. It opens on Projects; inside a project there are five tabs
// (Overview, Scan, Tools, Intel, Findings), and every other screen is one step from a tab.
// Packet capture and the Wi-Fi survey are workspaces opened from Tools: five tabs fit a phone's
// tab bar without a "More" tab (Apple's guidelines), and they're used less often than Scan.
// Settings open from every screen. Phones show the tabs at the bottom, wider screens in a sidebar.

export type View =
  | "projects"
  | "overview"
  | "devices"
  | "device"
  | "scan"
  | "capture"
  | "wifi"
  | "tools"
  | "findings"
  | "intel"
  | "hosts"
  | "audit"
  | "engagement"
  | "history"
  | "settings";

export type Section = "projects" | "overview" | "scan" | "tools" | "intel" | "findings" | "settings";

/** Which tab a view belongs to. */
export const SECTION_OF: Record<View, Section> = {
  projects: "projects",
  overview: "overview",
  devices: "overview",
  device: "overview",
  hosts: "overview",
  audit: "overview",
  engagement: "overview",
  history: "overview",
  scan: "scan",
  capture: "tools",
  wifi: "tools",
  tools: "tools",
  findings: "findings",
  intel: "intel",
  settings: "settings",
};

/** The five tabs inside a project. */
export const TABS: { section: Section; view: View; icon: string; label: string }[] = [
  { section: "overview", view: "overview", icon: "layers", label: "Overview" },
  { section: "scan", view: "scan", icon: "radar", label: "Scan" },
  { section: "tools", view: "tools", icon: "grid", label: "Tools" },
  { section: "intel", view: "intel", icon: "graph", label: "Intel" },
  { section: "findings", view: "findings", icon: "warning", label: "Findings" },
];

export const TITLES: Record<View, string> = {
  projects: "Projects",
  overview: "Overview",
  devices: "Devices",
  device: "Device",
  scan: "Scan",
  capture: "Packet capture",
  wifi: "Wi‑Fi survey",
  tools: "Tools",
  findings: "Findings",
  intel: "Intel",
  hosts: "Saved logins",
  audit: "Server audit",
  engagement: "Scope and report",
  history: "History",
  settings: "Settings",
};

/** Views that open from another screen and show a back button. */
export const PARENT: Partial<Record<View, View>> = {
  devices: "overview",
  device: "overview",
  hosts: "overview",
  audit: "overview",
  engagement: "overview",
  history: "overview",
  capture: "tools",
  wifi: "tools",
};

/** Views that belong to the open project (everything but Projects and Settings). */
export const inProject = (v: View) => v !== "projects" && v !== "settings";

/** Where a tool can run: the desktop app, the Android app, or a browser (the PWA, with or without an Agent). */
export type Platform = "desktop" | "android" | "browser";

export interface ToolInfo {
  id: string;
  title: string;
  text: string;
  group: string;
  icon: string;
  /** A workspace with its own screen (Packet capture, Wi-Fi survey) instead of a tool page. */
  open?: View;
  /** Platforms it works on by itself. Unlisted ones need an Agent (desktop tools) or can't run it. */
  runs?: Platform[];
  /** Search words beyond the title. */
  keys?: string;
}

/** Tool categories, in the order Tools shows them. */
export const TOOL_GROUPS = ["Wireless", "Traffic", "Reachability", "Web and TLS", "DNS and domains", "Passwords and vulnerabilities", "Measure and calculate"];

export const TOOLS: ToolInfo[] = [
  { id: "wifi", title: "Wi‑Fi survey and planning", text: "Heatmaps, nearby networks, planning, reports", group: "Wireless", icon: "wifi", open: "wifi", keys: "heatmap site survey access point router signal coverage netspot" },
  { id: "capture", title: "Packet capture", text: "See and decode traffic, follow streams", group: "Traffic", icon: "packet", open: "capture", keys: "pcap wireshark sniff" },
  { id: "chan", title: "Channel advisor", text: "Crowded Wi‑Fi channels and what to change", group: "Wireless", icon: "chart", runs: ["desktop", "android"], keys: "interference 2.4 5 6 GHz" },
  { id: "bt", title: "Bluetooth scanner", text: "Nearby devices and unknown trackers", group: "Wireless", icon: "bluetooth", runs: ["android", "desktop"], keys: "ble airtag tracker tile smarttag" },
  { id: "cell", title: "Cellular", text: "Cell, band and signal", group: "Wireless", icon: "antenna", runs: ["android"], keys: "lte 5g mobile tower rsrp" },
  { id: "nfc", title: "NFC tag reader", text: "Read what a tag holds", group: "Wireless", icon: "nfc", runs: ["android"], keys: "ndef rfid" },
  { id: "speed", title: "Speed test", text: "Against your own Agent, not a third party", group: "Traffic", icon: "speed", keys: "bandwidth throughput download upload" },
  { id: "leak", title: "VPN and DNS leak test", text: "Does traffic escape your VPN?", group: "Traffic", icon: "shield", keys: "ipv6 resolver privacy" },
  { id: "ping", title: "Ping", text: "Is a host up, and how fast", group: "Reachability", icon: "bolt" },
  { id: "trace", title: "Traceroute / MTR", text: "Every hop to a host, with loss", group: "Reachability", icon: "route", keys: "mtr hops path tracert" },
  { id: "wol", title: "Wake-on-LAN", text: "Turn on a sleeping device", group: "Reachability", icon: "power" },
  { id: "tls", title: "TLS and certificate", text: "Expiry, protocols, chain", group: "Web and TLS", icon: "lock" },
  { id: "web", title: "Website security", text: "Headers, cookies, redirects", group: "Web and TLS", icon: "globe" },
  { id: "http", title: "HTTP request", text: "Send a custom request", group: "Web and TLS", icon: "upload" },
  { id: "dns", title: "DNS lookup", text: "A, AAAA, MX, TXT and more", group: "DNS and domains", icon: "search" },
  { id: "domain", title: "Domain and email", text: "SPF, DKIM, DMARC, DNSSEC", group: "DNS and domains", icon: "envelope" },
  { id: "rdap", title: "Whois / RDAP", text: "Owner, registrar, network", group: "DNS and domains", icon: "info" },
  { id: "recon", title: "Passive recon", text: "Subdomains from certificate logs, ASN ranges", group: "DNS and domains", icon: "eye", keys: "subdomain ct asn osint" },
  { id: "breach", title: "Password breach check", text: "Have I Been Pwned, k‑anonymity", group: "Passwords and vulnerabilities", icon: "key", keys: "hibp pwned" },
  { id: "defcreds", title: "Default credentials", text: "Devices still on factory passwords", group: "Passwords and vulnerabilities", icon: "user", keys: "admin password factory login" },
  { id: "cve", title: "Vulnerability check", text: "Match service versions to CVEs", group: "Passwords and vulnerabilities", icon: "bug", keys: "cve nvd vulnerability feed kev" },
  { id: "subnet", title: "Subnet calculator", text: "Ranges, masks, host counts", group: "Measure and calculate", icon: "list" },
  { id: "ruler", title: "Ruler", text: "Distances, heights and rooms from a photo or the camera", group: "Measure and calculate", icon: "ruler", keys: "ar measure distance tape" },
];

export const toolById = (id: string | null) => TOOLS.find((t) => t.id === id) ?? null;

export interface Preset {
  id: string;
  title: string;
  text: string;
  ports: string;
  /** Rough time for one host, shown before the scan starts. */
  time: string;
  timeout: number;
  parallel: number;
}

export const PRESETS: Preset[] = [
  { id: "quick", title: "Quick", text: "Top 100 ports", ports: "common", time: "~5 s", timeout: 800, parallel: 256 },
  { id: "web", title: "Web", text: "80, 443, 8080, 8443…", ports: "80,81,443,591,2082,2083,3000,4443,5000,5001,7001,8000,8008,8080,8081,8088,8443,8888,9000,9090,9443,10000", time: "~2 s", timeout: 800, parallel: 256 },
  { id: "remote", title: "Remote access", text: "SSH, RDP, VNC, Telnet", ports: "22,23,513,514,2222,3389,5800,5900,5901,5985,5986", time: "~2 s", timeout: 800, parallel: 256 },
  { id: "db", title: "Databases", text: "MySQL, Postgres, Redis…", ports: "1433,1521,2375,2376,3306,5432,5984,6379,7474,8086,9042,9200,9300,11211,27017,28017", time: "~2 s", timeout: 800, parallel: 256 },
  { id: "iot", title: "IoT and cameras", text: "RTSP, MQTT, UPnP…", ports: "23,80,443,554,1883,1900,5000,5683,8000,8008,8009,8080,8554,8883,9100,37777,49152", time: "~2 s", timeout: 800, parallel: 256 },
  { id: "full", title: "Full", text: "All 65,535 ports", ports: "1-65535", time: "1 to 4 min", timeout: 500, parallel: 512 },
];

/** Plain-English risk notes for open ports. */
export const RISKY: Record<number, [string, "high" | "medium"]> = {
  23: ["Telnet sends everything, passwords included, in clear text.", "high"],
  21: ["FTP sends passwords in clear text.", "medium"],
  2375: ["The Docker API without TLS gives anyone full control of the host.", "high"],
  6379: ["Redis is often exposed without a password.", "high"],
  27017: ["MongoDB is often exposed without a password.", "high"],
  9200: ["Elasticsearch is often exposed without a password.", "high"],
  11211: ["Memcached leaks data and can be abused for amplification attacks.", "high"],
  3389: ["Remote Desktop open to the network is a common way in.", "medium"],
  5900: ["VNC is often weakly protected.", "medium"],
  445: ["SMB beyond the local network is risky.", "medium"],
  161: ["SNMP may expose device details.", "medium"],
  1883: ["MQTT without TLS often has no password.", "medium"],
  5432: ["A database reachable from the network should at least require TLS and strong passwords.", "medium"],
  3306: ["A database reachable from the network should at least require TLS and strong passwords.", "medium"],
};
