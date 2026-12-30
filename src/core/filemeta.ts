// What a file says about itself: who made it, with what, when and where. Read here, on this
// device, for documents, photos, video, sound and email. Nothing is sent anywhere.

export interface FileDetails {
  kind: string;
  facts: [string, string][];
  /** Names of the people it mentions as its authors. */
  people: string[];
}

const latin = (b: Uint8Array) => {
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return s;
};
const utf8 = (b: Uint8Array) => new TextDecoder().decode(b);
const utf16 = (b: Uint8Array, little = true) => new TextDecoder(little ? "utf-16le" : "utf-16be").decode(b);
const clean = (s: string) => s.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 300);
const view = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const pad = (n: number) => String(n).padStart(2, "0");
/** A time as it reads in the file, or in UTC when the file says so. */
const stamp = (d: Date) => (Number.isNaN(+d) || d.getUTCFullYear() < 1980 ? "" : `${d.getUTCDate()} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()]} ${d.getUTCFullYear()}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`);
const loose = (s: string) => {
  const m = /^(\d{4})\D?(\d\d)\D?(\d\d)(?:\D?(\d\d)\D?(\d\d))?/.exec(s.trim());
  return m ? stamp(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0)))) : clean(s);
};
const length = (s: number) => (s > 0 ? `${Math.floor(s / 60)}:${pad(Math.round(s % 60))}` : "");
const place = (lat: number, lon: number) => (Number.isFinite(lat) && Number.isFinite(lon) && (lat || lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? `${lat.toFixed(5)}, ${lon.toFixed(5)}` : "");
const unxml = (s: string) => clean(s.replace(/<[^>]+>/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&"));
const tag = (xml: string, name: string) => unxml(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`).exec(xml)?.[1] ?? "");
const done = (kind: string, facts: [string, string][], people: string[] = []): FileDetails => ({ kind, facts: facts.map(([k, v]): [string, string] => [k, clean(v)]).filter(([, v]) => v), people: [...new Set(people.map(clean).filter(Boolean))] });

// ------------------------------------------------------------------ documents

function pdf(b: Uint8Array): FileDetails {
  const s = latin(b);
  const one = (name: string) => {
    const at = s.lastIndexOf(`/${name}`);
    if (at < 0) return "";
    const t = s.slice(at + name.length + 1, at + name.length + 2000).trimStart();
    let raw = "";
    if (t[0] === "<" && t[1] !== "<") raw = (t.slice(1, t.indexOf(">")).replace(/\s/g, "").match(/../g) ?? []).map((h) => String.fromCharCode(parseInt(h, 16))).join("");
    else if (t[0] === "(") {
      let deep = 1;
      for (let i = 1; i < t.length && deep; i++) {
        const c = t[i];
        if (c === "\\") {
          const o = /^[0-7]{1,3}/.exec(t.slice(i + 1, i + 4));
          raw += o ? String.fromCharCode(parseInt(o[0], 8) & 255) : (({ n: "\n", r: "\r", t: "\t" }) as Record<string, string>)[t[i + 1]] ?? t[i + 1];
          i += o ? o[0].length : 1;
          continue;
        }
        if (c === "(") deep++;
        if (c === ")") deep--;
        if (deep) raw += c;
      }
    } else return "";
    const u = Uint8Array.from(raw, (c) => c.charCodeAt(0));
    return clean(raw.startsWith("\xfe\xff") ? utf16(u.subarray(2), false) : raw);
  };
  const x = s.indexOf("<x:xmpmeta"), xmp = x >= 0 ? utf8(b.subarray(x, x + 65536)) : "";
  const author = one("Author") || tag(tag2(xmp, "dc:creator"), "rdf:li"), when = (k: string, m: string) => loose(one(k).replace(/^D:/, "") || tag(xmp, m));
  const made = [one("Creator") || tag(xmp, "xmp:CreatorTool"), one("Producer") || tag(xmp, "pdf:Producer")];
  return done("PDF", [["Author", author], ["Title", one("Title")], ["Made with", [...new Set(made.filter(Boolean))].join(", ")], ["Created", when("CreationDate", "xmp:CreateDate")], ["Changed", when("ModDate", "xmp:ModifyDate")]], [author]);
}
const tag2 = (xml: string, name: string) => new RegExp(`<${name}[\\s\\S]*?</${name}>`).exec(xml)?.[0] ?? "";

async function inflate(b: Uint8Array): Promise<Uint8Array> {
  const out = new Response(new Blob([b as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw")));
  return new Uint8Array(await out.arrayBuffer());
}
/** One small file out of a zip, found through the list at its end. */
async function unzip(b: Uint8Array, name: string): Promise<string> {
  const v = view(b);
  let end = b.length - 22;
  while (end >= 0 && end > b.length - 66000 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0 || v.getUint32(end, true) !== 0x06054b50) return "";
  let at = v.getUint32(end + 16, true);
  for (let n = v.getUint16(end + 10, true); n > 0 && at + 46 <= b.length; n--) {
    const size = v.getUint32(at + 20, true), nl = v.getUint16(at + 28, true), skip = v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
    if (utf8(b.subarray(at + 46, at + 46 + nl)) === name) {
      if (v.getUint32(at + 24, true) > 4_000_000) return "";
      const from = v.getUint32(at + 42, true), start = from + 30 + v.getUint16(from + 26, true) + v.getUint16(from + 28, true), data = b.subarray(start, start + size);
      return utf8(v.getUint16(at + 10, true) === 8 ? await inflate(data) : data);
    }
    at += 46 + nl + skip;
  }
  return "";
}
async function zipped(b: Uint8Array): Promise<FileDetails> {
  const [core, app, odf] = await Promise.all(["docProps/core.xml", "docProps/app.xml", "meta.xml"].map((n) => unzip(b, n)));
  if (odf) {
    const by = tag(odf, "meta:initial-creator"), last = tag(odf, "dc:creator");
    return done("OpenDocument", [["Author", by || last], ["Last changed by", last], ["Title", tag(odf, "dc:title")], ["Made with", tag(odf, "meta:generator")], ["Created", loose(tag(odf, "meta:creation-date"))], ["Changed", loose(tag(odf, "dc:date"))]], [by, last]);
  }
  if (!core && !app) return done("Zip", []);
  const by = tag(core, "dc:creator"), last = tag(core, "cp:lastModifiedBy");
  return done("Office", [["Author", by], ["Last changed by", last], ["Title", tag(core, "dc:title")], ["Company", tag(app, "Company")], ["Made with", [tag(app, "Application"), tag(app, "AppVersion")].filter(Boolean).join(" ")], ["Created", loose(tag(core, "dcterms:created"))], ["Changed", loose(tag(core, "dcterms:modified"))]], [by, last]);
}

/** The streams of an older Office file or a saved Outlook message, by name. */
function compound(b: Uint8Array): Map<string, Uint8Array> {
  const v = view(b), out = new Map<string, Uint8Array>(), size = 1 << v.getUint16(30, true), end = 0xfffffffa;
  const sector = (n: number) => b.subarray((n + 1) * size, (n + 2) * size);
  const fat: number[] = [], add = (n: number) => { if (n < end) { const s = sector(n), w = view(s); for (let i = 0; i + 4 <= s.length; i += 4) fat.push(w.getUint32(i, true)); } };
  for (let i = 0; i < 109; i++) add(v.getUint32(76 + i * 4, true));
  for (let n = v.getUint32(68, true), k = 0; n < end && k < 1000; k++) {
    const s = sector(n), w = view(s);
    for (let i = 0; i + 8 <= s.length; i += 4) add(w.getUint32(i, true));
    n = w.getUint32(s.length - 4, true);
  }
  const chain = (first: number, table: number[], read: (n: number) => Uint8Array) => {
    const parts: Uint8Array[] = [];
    for (let n = first, k = 0; n < end && k <= table.length; k++) (parts.push(read(n)), (n = table[n] ?? end));
    const all = new Uint8Array(parts.reduce((x, p) => x + p.length, 0));
    let at = 0;
    for (const p of parts) (all.set(p, at), (at += p.length));
    return all;
  };
  const dir = chain(v.getUint32(48, true), fat, sector), dv = view(dir), mf = chain(v.getUint32(60, true), fat, sector), mv = view(mf), mini: number[] = [];
  for (let i = 0; i + 4 <= mf.length; i += 4) mini.push(mv.getUint32(i, true));
  const root = dir.length >= 128 ? chain(dv.getUint32(116, true), fat, sector) : new Uint8Array();
  for (let i = 0; i + 128 <= dir.length; i += 128) {
    if (dir[i + 66] !== 2) continue;
    const name = utf16(dir.subarray(i, i + Math.max(0, dv.getUint16(i + 64, true) - 2))), len = dv.getUint32(i + 120, true), first = dv.getUint32(i + 116, true);
    if (len > 4_000_000 || out.has(name)) continue;
    out.set(name, (len < v.getUint32(56, true) ? chain(first, mini, (n) => root.subarray(n * 64, n * 64 + 64)) : chain(first, fat, sector)).subarray(0, len));
  }
  return out;
}
const fileTime = (lo: number, hi: number) => stamp(new Date((hi * 2 ** 32 + lo) / 1e4 - 11644473600000));
function oldOffice(b: Uint8Array): FileDetails {
  const s = compound(b), text = (id: string) => (s.has(`__substg1.0_${id}001F`) ? utf16(s.get(`__substg1.0_${id}001F`)!) : s.has(`__substg1.0_${id}001E`) ? latin(s.get(`__substg1.0_${id}001E`)!) : "");
  if ([...s.keys()].some((k) => k.startsWith("__substg1.0_"))) {
    const heads = text("007D");
    if (/^from:/im.test(heads)) return email(heads);
    const mail = text("5D01") || text("0C1F");
    return done("Email", [["From", [text("0C1A"), mail.includes("@") ? `<${mail}>` : ""].filter(Boolean).join(" ")], ["To", text("0E04")], ["Subject", text("0037")]]);
  }
  const sum = s.get("\u0005SummaryInformation");
  const p: Record<number, string> = {};
  if (sum && sum.length > 56) {
    const v = view(sum), base = v.getUint32(44, true);
    for (let i = 0, n = Math.min(v.getUint32(base + 4, true), 64); i < n; i++) {
      const at = base + v.getUint32(base + 12 + i * 8, true), type = v.getUint32(at, true), id = v.getUint32(base + 8 + i * 8, true);
      if (type === 30) p[id] = new TextDecoder("windows-1252").decode(sum.subarray(at + 8, at + 8 + v.getUint32(at + 4, true)));
      if (type === 64) p[id] = fileTime(v.getUint32(at + 4, true), v.getUint32(at + 8, true));
    }
  }
  return done("Office", [["Author", p[4] ?? ""], ["Last changed by", p[8] ?? ""], ["Title", p[2] ?? ""], ["Made with", p[18] ?? ""], ["Created", p[12] ?? ""], ["Changed", p[13] ?? ""]], [p[4] ?? "", p[8] ?? ""]);
}

// ------------------------------------------------------------------ photos

type Tags = Record<number, string | number[]>;
/** The camera's notes in a photo. `b` starts at the TIFF header. */
function exif(b: Uint8Array): [string, string][] {
  if (b.length < 8) return [];
  const v = view(b), le = b[0] === 0x49;
  if (v.getUint16(2, le) !== 42) return [];
  const dir = (at: number): Tags => {
    const out: Tags = {};
    if (at + 2 > b.length) return out;
    for (let i = 0, n = v.getUint16(at, le); i < n; i++) {
      const e = at + 2 + i * 12;
      if (e + 12 > b.length) break;
      const type = v.getUint16(e + 2, le), count = v.getUint32(e + 4, le), size = ([0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8][type] ?? 1) * count, from = size > 4 ? v.getUint32(e + 8, le) : e + 8;
      if (from + size > b.length || count > 4096) continue;
      out[v.getUint16(e, le)] = type === 2 ? utf8(b.subarray(from, from + count)).replace(/\0.*$/s, "") : Array.from({ length: count }, (_, k) => (type === 3 ? v.getUint16(from + k * 2, le) : type === 4 ? v.getUint32(from + k * 4, le) : type === 5 || type === 10 ? v.getUint32(from + k * 8, le) / (v.getUint32(from + k * 8 + 4, le) || 1) : b[from + k]));
    }
    return out;
  };
  const a = dir(v.getUint32(4, le)), num = (x: string | number[] | undefined) => (Array.isArray(x) ? x : []), str = (x: string | number[] | undefined) => (typeof x === "string" ? x : "");
  const x = num(a[0x8769])[0] ? dir(num(a[0x8769])[0]) : {}, g = num(a[0x8825])[0] ? dir(num(a[0x8825])[0]) : {};
  const deg = (t: string | number[] | undefined, ref: string | number[] | undefined) => { const [d = NaN, m = 0, s = 0] = num(t); return (d + m / 60 + s / 3600) * (/[SW]/i.test(str(ref)) ? -1 : 1); };
  const make = clean(str(a[0x10f])), model = clean(str(a[0x110]));
  return [["Taken", loose(str(x[0x9003]) || str(a[0x132]))], ["Camera", model.toLowerCase().startsWith(make.toLowerCase()) ? model : `${make} ${model}`], ["Place", g[2] ? place(deg(g[2], g[1]), deg(g[4], g[3])) : ""], ["Changed with", str(a[0x131])], ["Author", str(a[0x13b])], ["Copyright", str(a[0x8298])], ["Serial number", str(x[0xa431])]];
}
function photo(b: Uint8Array, kind: string): FileDetails {
  let facts: [string, string][] = [], size = "";
  const v = view(b);
  if (kind === "JPEG") {
    for (let i = 2; i + 9 < b.length && b[i] === 0xff; ) {
      const m = b[i + 1], n = v.getUint16(i + 2);
      if (m === 0xe1 && latin(b.subarray(i + 4, i + 10)) === "Exif\0\0") facts = exif(b.subarray(i + 10, i + 2 + n));
      if (m >= 0xc0 && m <= 0xc3) size = `${v.getUint16(i + 7)} × ${v.getUint16(i + 5)}`;
      if (m === 0xda) break;
      i += 2 + n;
    }
  } else if (kind === "PNG") {
    size = `${v.getUint32(16)} × ${v.getUint32(20)}`;
    for (let i = 8; i + 12 <= b.length; ) {
      const n = v.getUint32(i), t = latin(b.subarray(i + 4, i + 8)), d = b.subarray(i + 8, i + 8 + n);
      if (t === "eXIf") facts.push(...exif(d));
      if (t === "tEXt") { const [k, x] = latin(d).split("\0"); if (/^(Author|Software|Creation Time|Title|Description)$/.test(k)) facts.push([k === "Software" ? "Made with" : k === "Creation Time" ? "Created" : k, x ?? ""]); }
      i += 12 + n;
    }
  } else if (kind === "TIFF") facts = exif(b);
  else {
    // HEIC, AVIF and WebP keep the same notes, further in.
    const s = latin(b.subarray(0, 2_000_000)), at = [...s.matchAll(/(?:II\*\0|MM\0\*)/g)].map((m) => m.index!);
    for (const i of at) if (!facts.some(([, x]) => x.trim())) facts = exif(b.subarray(i));
  }
  const author = facts.find(([k, x]) => k === "Author" && x.trim())?.[1] ?? "";
  return done("Photo", [...facts, ["Size", size]], [author]);
}

// ------------------------------------------------------------------ video and sound

/** MP4, MOV and M4A: boxes inside boxes. */
function movie(b: Uint8Array, name: string): FileDetails {
  const v = view(b), f: Record<string, string> = {}, keys: string[] = [];
  let seconds = 0;
  const NAMES: Record<string, string> = { "\xa9too": "Made with", "\xa9swr": "Made with", "\xa9ART": "Author", "\xa9nam": "Title", "\xa9mak": "make", "\xa9mod": "model", "com.apple.quicktime.make": "make", "com.apple.quicktime.model": "model", "com.apple.quicktime.software": "Made with", "com.apple.quicktime.creationdate": "Taken", "com.apple.quicktime.location.ISO6709": "loc", "com.android.manufacturer": "make", "com.android.model": "model" };
  const put = (k: string, x: string) => { if (NAMES[k] && clean(x)) f[NAMES[k]] ??= clean(x); };
  const walk = (from: number, to: number, inside: string) => {
    for (let i = from; i + 8 <= to; ) {
      let n = v.getUint32(i), head = 8;
      const t = latin(b.subarray(i + 4, i + 8));
      if (n === 1 && i + 16 <= to) ((n = Number(v.getBigUint64(i + 8))), (head = 16));
      if (n === 0) n = to - i;
      if (n < head) return;
      const at = i + head, end = Math.min(to, i + n);
      if (["moov", "udta", "ilst", "trak"].includes(t)) walk(at, end, t);
      else if (t === "meta") walk(latin(b.subarray(at + 4, at + 8)) === "hdlr" ? at : at + 4, end, t);
      else if (t === "mvhd" && at + 32 <= end) {
        const long = b[at] === 1, made = long ? Number(v.getBigUint64(at + 4)) : v.getUint32(at + 4), scale = v.getUint32(at + (long ? 20 : 12));
        if (made) f.Created = stamp(new Date((made - 2082844800) * 1000));
        seconds = (long ? Number(v.getBigUint64(at + 24)) : v.getUint32(at + 16)) / (scale || 1);
      } else if (t === "keys") for (let k = at + 8; k + 8 <= end; k += Math.max(8, v.getUint32(k))) keys.push(utf8(b.subarray(k + 8, k + v.getUint32(k))));
      else if (t === "\xa9xyz") f.loc = latin(b.subarray(at + 4, end));
      else if (inside === "ilst" && end - at > 16) put(keys[v.getUint32(i + 4) - 1] ?? t, utf8(b.subarray(at + 16, end)));
      else if (inside === "udta" && t[0] === "\xa9") put(t, utf8(b.subarray(at + 4, end)));
      i += n;
    }
  };
  walk(0, b.length, "");
  // Of a big file only the start and the end are read, so the list of boxes can begin anywhere.
  if (!seconds) { const m = latin(b.subarray(-8_388_608)).indexOf("moov"); if (m >= 4) walk(Math.max(0, b.length - 8_388_608) + m - 4, b.length, ""); }
  const loc = /([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)/.exec(f.loc ?? "");
  return done(/\.(m4a|aac)$/i.test(name) ? "Sound" : "Video", [["Author", f.Author ?? ""], ["Title", f.Title ?? ""], ["Taken", f.Taken ? loose(f.Taken) : ""], ["Camera", [f.make, f.model].filter(Boolean).join(" ")], ["Place", loc ? place(+loc[1], +loc[2]) : ""], ["Created", f.Created ?? ""], ["Made with", f["Made with"] ?? ""], ["Length", length(seconds)]], [f.Author ?? ""]);
}
function mp3(b: Uint8Array): FileDetails {
  const f: Record<string, string> = {}, v = view(b), four = b[3] === 4, seven = (i: number) => (b[i] << 21) | (b[i + 1] << 14) | (b[i + 2] << 7) | b[i + 3], end = Math.min(b.length, 10 + seven(6));
  for (let i = 10; i + 10 < end; ) {
    const t = latin(b.subarray(i, i + 4)), n = four ? seven(i + 4) : v.getUint32(i + 4);
    if (!/^[A-Z0-9]{4}$/.test(t) || n <= 0) break;
    const e = b[i + 10], d = b.subarray(i + 11, i + 10 + n);
    if (t[0] === "T") f[t] = clean(e === 1 ? utf16(d.subarray(2), d[0] === 0xff) : e === 2 ? utf16(d, false) : e === 3 ? utf8(d) : latin(d));
    i += 10 + n;
  }
  return done("Sound", [["Author", f.TPE1 ?? ""], ["Title", f.TIT2 ?? ""], ["Made with", f.TSSE || f.TENC || ""], ["Created", f.TDRC || f.TYER || ""]], []);
}
function wave(b: Uint8Array): FileDetails {
  const v = view(b), f: Record<string, string> = {};
  let rate = 0, bytes = 0;
  for (let i = 12; i + 8 <= b.length; ) {
    const t = latin(b.subarray(i, i + 4)), n = v.getUint32(i + 4, true), at = i + 8;
    if (t === "fmt ") rate = v.getUint32(at + 8, true);
    if (t === "data") bytes = n;
    if (t === "LIST") for (let k = at + 4; k + 8 <= Math.min(b.length, at + n); ) { const m = v.getUint32(k + 4, true); f[latin(b.subarray(k, k + 4))] = clean(latin(b.subarray(k + 8, k + 8 + m))); k += 8 + m + (m & 1); }
    i = at + n + (n & 1);
  }
  return done("Sound", [["Author", f.IART ?? ""], ["Title", f.INAM ?? ""], ["Made with", f.ISFT ?? ""], ["Created", f.ICRD ?? ""], ["Length", length(rate ? bytes / rate : 0)]]);
}
/** FLAC, Ogg and Opus write their notes as NAME=value. */
function vorbis(b: Uint8Array): FileDetails {
  const s = utf8(b.subarray(0, 200_000)), get = (k: string) => new RegExp(`${k}=([^\\u0000-\\u001f\\ufffd]{1,200})`, "i").exec(s)?.[1] ?? "";
  return done("Sound", [["Author", get("ARTIST")], ["Title", get("TITLE")], ["Made with", get("ENCODER")], ["Created", get("DATE")]]);
}

// ------------------------------------------------------------------ email and text

const words = (s: string) => s.replace(/\?=\s+=\?/g, "?==?").replace(/=\?([^?]+)\?([bq])\?([^?]*)\?=/gi, (all, set, how, t) => {
  try {
    const raw = /b/i.test(how) ? atob(t) : t.replace(/_/g, " ").replace(/=([0-9a-f]{2})/gi, (_: string, h: string) => String.fromCharCode(parseInt(h, 16)));
    return new TextDecoder(set).decode(Uint8Array.from(raw, (c: string) => c.charCodeAt(0)));
  } catch {
    return all;
  }
});
function email(text: string): FileDetails {
  const head = text.split(/\r?\n\r?\n/)[0].replace(/\r?\n[ \t]+/g, " "), all = (k: string) => [...head.matchAll(new RegExp(`^${k}:[ \\t]*(.*)$`, "gim"))].map((m) => clean(words(m[1])));
  const one = (k: string) => all(k)[0] ?? "", auth = [...all("Authentication-Results"), ...all("Received-SPF").map((x) => `spf=${x}`)].join(" ");
  const say = (["spf", "dkim", "dmarc"] as const).map((k) => [k.toUpperCase(), new RegExp(`\\b${k}=(\\w+)`, "i").exec(auth)?.[1]?.toLowerCase()] as const).filter(([, r]) => r);
  const bad = say.filter(([, r]) => /fail/.test(r!)), good = say.filter(([, r]) => r === "pass");
  const back = one("Reply-To"), from = one("From"), at = (x: string) => /[\w.+-]+@([\w.-]+)/.exec(x)?.[1]?.toLowerCase();
  // The oldest hop is the last one listed: where it was sent from.
  const first = all("Received").at(-1) ?? "", ip = /\[(?:IPv6:)?([0-9a-f.:]+)\]/i.exec(first)?.[1] ?? "", sent = one("Date"), d = new Date(sent);
  const files = [...new Set([...text.slice(0, 5_000_000).matchAll(/filename\*?="?([^";\r\n]+)/gi)].map((m) => words(m[1]).replace(/^UTF-8''/i, "")))];
  return done("Email", [["From", from], ["To", one("To")], ["Subject", one("Subject")], ["Sent", Number.isNaN(+d) ? sent : `${stamp(d)} UTC`], ["Sender check", bad.length ? `Failed (${bad.map(([k]) => k).join(" and ")})` : good.length ? `Passed (${good.map(([k]) => k).join(", ")})` : "Not in this file"], ["Replies go to", back && at(back) !== at(from) ? back : ""], ["Sent from address", one("X-Originating-IP").replace(/[[\]]/g, "") || ip], ["Made with", one("X-Mailer") || one("User-Agent")], ["Attachments", files.slice(0, 8).join(", ")]]);
}
function plain(b: Uint8Array, name: string): FileDetails {
  const t = utf8(b), found = [...new Set(t.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g) ?? [])];
  const by = /<meta[^>]+name=["']author["'][^>]+content=["']([^"']+)/i.exec(t)?.[1] ?? "", gen = /<meta[^>]+name=["']generator["'][^>]+content=["']([^"']+)/i.exec(t)?.[1] ?? "";
  return done(/\.csv$/i.test(name) ? "CSV" : "Text", [["Author", by], ["Made with", gen], ["Lines", String(t.split("\n").length)], ["Email addresses in it", found.slice(0, 8).join(", ") + (found.length > 8 ? ` and ${found.length - 8} more` : "")]], [by]);
}

/** Reads a file. Throws only when it is empty; a format it doesn't know has no facts. */
export async function readFileDetails(name: string, b: Uint8Array): Promise<FileDetails> {
  if (!b.length) throw new Error("The file is empty.");
  const s = latin(b.subarray(0, 16));
  try {
    if (s.startsWith("%PDF")) return pdf(b);
    if (s.startsWith("PK\x03\x04")) return await zipped(b);
    if (s.startsWith("\xd0\xcf\x11\xe0")) return oldOffice(b);
    if (s.startsWith("\xff\xd8")) return photo(b, "JPEG");
    if (s.startsWith("\x89PNG")) return photo(b, "PNG");
    if (s.startsWith("II*\0") || s.startsWith("MM\0*")) return photo(b, "TIFF");
    if (/^GIF8|^BM/.test(s)) return photo(b, "OTHER");
    if (s.startsWith("RIFF")) return s.slice(8, 12) === "WEBP" ? photo(b, "OTHER") : s.slice(8, 12) === "WAVE" ? wave(b) : done("Video", []);
    if (s.slice(4, 8) === "ftyp") return /^(heic|heix|hevc|mif1|msf1|avif)/.test(s.slice(8, 12)) ? photo(b, "OTHER") : movie(b, name);
    if (["moov", "mdat", "wide", "free"].includes(s.slice(4, 8))) return movie(b, name);
    if (s.startsWith("ID3")) return mp3(b);
    if (s.startsWith("fLaC") || s.startsWith("OggS")) return vorbis(b);
    const head = latin(b.subarray(0, 4096));
    if (/\.eml$/i.test(name) || (/^(from|received|return-path|delivered-to|mime-version|date|subject):/im.test(head) && /^from:/im.test(latin(b.subarray(0, 65536))))) return email(utf8(b));
    if (!head.includes("\0")) return plain(b, name);
  } catch (e) {
    if (!(e instanceof RangeError)) throw e; // a broken file ends early
  }
  return done("Other", []);
}
