// The kinds of things Everything and the Map show, and how each one looks.

export type Kind =
  | "internet" | "isp" | "router" | "firewall" | "switch" | "ap"
  | "server" | "nas" | "computer" | "phone" | "printer" | "camera" | "tv" | "iot" | "device"
  | "domain" | "site" | "cloudsvc" | "cert" | "tech"
  | "person" | "doc" | "photo" | "message"
  | "account" | "email"
  | "org" | "place" | "vehicle" | "interest" | "other"
  | "note";

export interface KindInfo {
  label: string;
  /** A picture in public/art, when there is one. */
  art?: string;
  /** The glyph in Icon.svelte. */
  icon: string;
  colors: [string, string];
  /** The group devices of this kind share. */
  group?: string;
}

const BLUE: [string, string] = ["#5eb0ff", "#007aff"];
const ORANGE: [string, string] = ["#ffb340", "#ff9500"];
const TEAL: [string, string] = ["#6fd3e3", "#30b0c7"];
const INDIGO: [string, string] = ["#8e8cf0", "#5856d6"];
const PINK: [string, string] = ["#ff9ec4", "#e0457b"];
const BROWN: [string, string] = ["#c7a98b", "#94704a"];
const RED: [string, string] = ["#ff8a80", "#ff3b30"];
const GRAY: [string, string] = ["#aeaeb2", "#8e8e93"];

export const KINDS: Record<Kind, KindInfo> = {
  internet: { label: "Internet", icon: "globe", colors: ["#5ac8fa", "#007aff"] },
  isp: { label: "Internet connection", icon: "cloud", colors: ["#64d2ff", "#0a84ff"] },
  router: { label: "Router", art: "router", icon: "ap", colors: ORANGE },
  firewall: { label: "Firewall", icon: "shield", colors: RED },
  switch: { label: "Switch", icon: "ethernet", colors: ["#ffb340", "#e07b00"] },
  ap: { label: "Access point", icon: "wifi", colors: ORANGE },
  server: { label: "Server", art: "server", icon: "server", colors: BLUE, group: "Servers and storage" },
  nas: { label: "Network storage", art: "server", icon: "drive", colors: BLUE, group: "Servers and storage" },
  computer: { label: "Computer", art: "laptop", icon: "server", colors: GRAY, group: "Computers" },
  phone: { label: "Phone or tablet", art: "phone", icon: "phone", colors: ["#d48cf5", "#af52de"], group: "Phones and tablets" },
  printer: { label: "Printer", art: "printer", icon: "doc", colors: TEAL, group: "Printers, cameras and TVs" },
  camera: { label: "Camera", art: "camera", icon: "camera", colors: RED, group: "Printers, cameras and TVs" },
  tv: { label: "TV", art: "tv", icon: "grid", colors: INDIGO, group: "Printers, cameras and TVs" },
  iot: { label: "Smart device", art: "plug", icon: "plug", colors: ["#6fdc8c", "#34c759"], group: "Smart devices" },
  device: { label: "Device", icon: "network", colors: GRAY, group: "Other devices" },
  domain: { label: "Domain", icon: "globe", colors: TEAL },
  site: { label: "Website or server name", icon: "globe", colors: TEAL },
  cloudsvc: { label: "Cloud service", icon: "cloud", colors: TEAL },
  cert: { label: "Certificate", icon: "cert", colors: TEAL },
  tech: { label: "Technology", icon: "tech", colors: TEAL },
  person: { label: "Person", icon: "person", colors: INDIGO },
  doc: { label: "Document", icon: "doc", colors: INDIGO },
  photo: { label: "Photo", icon: "image", colors: INDIGO },
  message: { label: "Email message", icon: "envelope", colors: INDIGO },
  account: { label: "Social or online account", icon: "account", colors: PINK },
  email: { label: "Email address", icon: "envelope", colors: PINK },
  org: { label: "Company", icon: "org", colors: BROWN },
  place: { label: "Place", icon: "place", colors: BROWN },
  vehicle: { label: "Vehicle", icon: "vehicle", colors: BROWN },
  interest: { label: "Financial interest", icon: "interest", colors: BROWN },
  other: { label: "Something else", icon: "info", colors: GRAY },
  note: { label: "Note", icon: "note", colors: ["#ffe27a", "#ffcc00"] },
};

/** What other things hang off, from the internet down. */
export const INFRA: readonly Kind[] = ["internet", "isp", "router", "firewall", "switch", "ap"];
export const RANK: Partial<Record<Kind, number>> = { internet: 0, isp: 1, firewall: 2, router: 3, switch: 4, ap: 5 };

/** The five parts of the map that can be shown or hidden, plus notes. */
export type Layer = "net" | "web" | "people" | "social" | "company" | "note";
const LAYER: Partial<Record<Kind, Layer>> = { domain: "web", site: "web", cloudsvc: "web", cert: "web", tech: "web", account: "social", email: "social", org: "company", place: "company", vehicle: "company", interest: "company", other: "company", person: "people", doc: "people", photo: "people", message: "people", note: "note" };
export const layerOf = (k: Kind): Layer => LAYER[k] ?? "net";
export const isFile = (k: Kind) => k === "doc" || k === "photo" || k === "message";
export const isInfra = (k: Kind) => INFRA.includes(k);

/** The six areas of the full picture. */
export type Area = "people" | "net" | "web" | "social" | "files" | "company";
export const AREAS: { id: Area; icon: string; label: string; text: string }[] = [
  { id: "people", icon: "person", label: "People", text: "Who works there and who they answer to" },
  { id: "net", icon: "network", label: "Network", text: "Devices and what they connect to" },
  { id: "web", icon: "globe", label: "Websites", text: "Domains, servers and technology" },
  { id: "social", icon: "account", label: "Accounts and email", text: "Company pages, profiles and addresses" },
  { id: "files", icon: "doc", label: "Files", text: "Documents, photos and emails" },
  { id: "company", icon: "org", label: "Company", text: "Owners, offices and vehicles" },
];
export const areaOf = (k: Kind): Area | null => (isFile(k) ? "files" : layerOf(k) === "note" ? null : (layerOf(k) as Area));

/** What can be added by hand. */
export const ADDABLE: Kind[] = ["switch", "ap", "router", "firewall", "server", "computer", "phone", "printer", "camera", "tv", "iot", "cloudsvc", "person", "account", "email", "org", "place", "vehicle", "doc", "note"];

/** The kind of a device, from what the engine guessed (guess_kind in discover.rs). */
export function deviceKind(text: string | undefined): Kind {
  const t = text ?? "";
  const hit = ([
    [/firewall/i, "firewall"], [/access point/i, "ap"], [/switch(?!\w)/i, "switch"], [/router|gateway/i, "router"],
    [/printer/i, "printer"], [/camera/i, "camera"], [/phone|tablet/i, "phone"], [/\btv\b|media/i, "tv"],
    [/smart home|iot/i, "iot"], [/\bnas\b/i, "nas"], [/server|hypervisor|docker|database/i, "server"], [/raspberry|computer|windows|mac|linux|desktop|laptop/i, "computer"],
  ] as [RegExp, Kind][]).find(([re]) => re.test(t));
  return hit ? hit[1] : "device";
}
