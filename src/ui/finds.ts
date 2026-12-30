// What Collect can find, as filters on Everything.

import type { Item } from "../core/atlas";
import type { Category } from "../core/intel";
import type { Kind } from "../core/kinds";

export interface Find {
  kinds: Kind[];
  label: string;
  icon: string;
  category: Category;
  how: string;
  test?: (n: Item) => boolean;
}
export const FINDS: Find[] = [
  { kinds: ["account"], label: "Social and online accounts", icon: "account", category: "organization", how: "Links on the website, or saved by you" },
  { kinds: ["person"], label: "People and roles", icon: "person", category: "staffWork", how: "Team pages and documents" },
  { kinds: ["email"], label: "Email addresses", icon: "envelope", category: "staffWork", how: "Website, and the usual name pattern" },
  { kinds: ["email"], label: "Known breaches", icon: "shield", category: "staffWork", how: "Which addresses were in one. Never passwords", test: (n) => n.from.some((f) => f.tool === "leaked") },
  { kinds: ["org"], label: "Companies and partners", icon: "org", category: "organization", how: "Registrations and public records" },
  { kinds: ["place"], label: "Offices and places", icon: "place", category: "organization", how: "Contact pages, or saved by you" },
  { kinds: ["interest"], label: "Financial interests", icon: "interest", category: "finance", how: "Public filings, saved by you" },
  { kinds: ["vehicle"], label: "Company vehicles", icon: "vehicle", category: "vehicles", how: "Saved by you" },
  { kinds: ["domain", "site"], label: "Domains and subdomains", icon: "globe", category: "infrastructure", how: "DNS and public certificate logs" },
  { kinds: ["isp"], label: "Addresses and networks", icon: "server", category: "infrastructure", how: "DNS and registration records", test: (n) => n.kind === "isp" || (n.area === "web" && !!n.ip && n.ip === n.name) },
  { kinds: ["tech", "cloudsvc", "cert"], label: "Technology and services", icon: "tech", category: "infrastructure", how: "Website pages and DNS" },
  { kinds: ["doc", "photo", "message"], label: "Files", icon: "doc", category: "infrastructure", how: "Documents, photos and emails, and what's inside them" },
];
export const inFind = (f: Find, n: Item) => (f.test ? f.test(n) : f.kinds.includes(n.kind));
