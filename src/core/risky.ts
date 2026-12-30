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
