// Where things live in the app. It opens on Projects; inside a project there are five tabs
// (Overview, Scan, Capture, Tools, Intel, Findings), and every other screen is one step from a tab.
// Settings open from every screen. Phones show the tabs at the bottom, wider screens in a sidebar.

export type View =
  | "projects"
  | "overview"
  | "devices"
  | "device"
  | "scan"
  | "capture"
  | "tools"
  | "findings"
  | "intel"
  | "hosts"
  | "audit"
  | "engagement"
  | "settings";

export type Section = "projects" | "overview" | "scan" | "capture" | "tools" | "intel" | "findings" | "settings";

/** Which tab a view belongs to. */
export const SECTION_OF: Record<View, Section> = {
  projects: "projects",
  overview: "overview",
  devices: "overview",
  device: "overview",
  hosts: "overview",
  audit: "overview",
  engagement: "overview",
  scan: "scan",
  capture: "capture",
  tools: "tools",
  findings: "findings",
  intel: "intel",
  settings: "settings",
};

/** The six tabs inside a project. */
export const TABS: { section: Section; view: View; icon: string; label: string }[] = [
  { section: "overview", view: "overview", icon: "layers", label: "Overview" },
  { section: "scan", view: "scan", icon: "radar", label: "Scan" },
  { section: "capture", view: "capture", icon: "packet", label: "Capture" },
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
  capture: "Capture",
  tools: "Tools",
  findings: "Findings",
  intel: "Intel",
  hosts: "Saved logins",
  audit: "Server audit",
  engagement: "Scope and report",
  settings: "Settings",
};

/** Views that open from another screen and show a back button. */
export const PARENT: Partial<Record<View, View>> = {
  devices: "overview",
  device: "overview",
  hosts: "overview",
  audit: "overview",
  engagement: "overview",
};

/** Views that belong to the open project (everything but Projects and Settings). */
export const inProject = (v: View) => v !== "projects" && v !== "settings";

export interface ToolInfo {
  id: string;
  title: string;
  text: string;
  group: string;
  icon: string;
}

export const TOOLS: ToolInfo[] = [
  { id: "ping", title: "Ping", text: "Is a host up, and how fast", group: "Reachability", icon: "bolt" },
  { id: "wol", title: "Wake-on-LAN", text: "Turn on a sleeping device", group: "Reachability", icon: "power" },
  { id: "tls", title: "TLS and certificate", text: "Expiry, protocols, chain", group: "Web and TLS", icon: "lock" },
  { id: "web", title: "Website security", text: "Headers, cookies, redirects", group: "Web and TLS", icon: "globe" },
  { id: "http", title: "HTTP request", text: "Send a custom request", group: "Web and TLS", icon: "upload" },
  { id: "dns", title: "DNS lookup", text: "A, AAAA, MX, TXT and more", group: "DNS and domains", icon: "search" },
  { id: "domain", title: "Domain and email", text: "SPF, DKIM, DMARC, DNSSEC", group: "DNS and domains", icon: "envelope" },
  { id: "rdap", title: "Whois / RDAP", text: "Owner, registrar, network", group: "DNS and domains", icon: "info" },
  { id: "subnet", title: "Subnet calculator", text: "Ranges, masks, host counts", group: "Calculators", icon: "list" },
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
