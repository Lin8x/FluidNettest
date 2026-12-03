// Where things live in the app. Phones show the five sections as a bottom tab bar; wider screens
// show a sidebar grouped by the same sections.

export type View = "network" | "devices" | "scan" | "tools" | "project" | "findings" | "hosts" | "audit" | "engagement" | "settings";

export type Section = "network" | "scan" | "tools" | "project" | "settings";

/** Which bottom tab a view belongs to. */
export const SECTION_OF: Record<View, Section> = {
  network: "network",
  devices: "network",
  scan: "scan",
  tools: "tools",
  project: "project",
  findings: "project",
  hosts: "project",
  audit: "project",
  engagement: "project",
  settings: "settings",
};

export const TABS: { section: Section; view: View; icon: string; label: string }[] = [
  { section: "network", view: "network", icon: "wifi", label: "Network" },
  { section: "scan", view: "scan", icon: "radar", label: "Scan" },
  { section: "tools", view: "tools", icon: "grid", label: "Tools" },
  { section: "project", view: "project", icon: "doc", label: "Project" },
  { section: "settings", view: "settings", icon: "gear", label: "Settings" },
];

/** The desktop sidebar. */
export const SIDEBAR: { title: string; items: { view: View; icon: string; label: string }[] }[] = [
  { title: "Network", items: [{ view: "network", icon: "wifi", label: "My network" }, { view: "devices", icon: "network", label: "Devices" }] },
  { title: "Scan", items: [{ view: "scan", icon: "radar", label: "Port scan" }, { view: "tools", icon: "grid", label: "Tools" }] },
  {
    title: "Project",
    items: [
      { view: "findings", icon: "warning", label: "Findings" },
      { view: "hosts", icon: "terminal", label: "Hosts and SSH" },
      { view: "audit", icon: "server", label: "Server audit" },
      { view: "engagement", icon: "doc", label: "Scope and report" },
    ],
  },
];

export const TITLES: Record<View, string> = {
  network: "Network",
  devices: "Devices",
  scan: "Port scan",
  tools: "Tools",
  project: "Project",
  findings: "Findings",
  hosts: "Hosts and SSH",
  audit: "Server audit",
  engagement: "Scope and report",
  settings: "Settings",
};

/** Views that open from another screen and show a back button on phones. */
export const PARENT: Partial<Record<View, View>> = {
  devices: "network",
  findings: "project",
  hosts: "project",
  audit: "project",
  engagement: "project",
};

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
