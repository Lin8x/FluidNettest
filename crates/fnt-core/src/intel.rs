//! Intel: open-source intelligence collection for an engagement.
//!
//! Every collector here is gated twice before it runs: by the engagement's scope (the same rules
//! as scans, see `scope.rs`) and by its rules of engagement for OSINT ([`Roe`]): who authorized it,
//! the date window, which kinds of information are allowed and which people are covered. Anything
//! outside those rules is refused with a reason, so the interface can keep it as a lead and never
//! collect on it.
//!
//! Collectors return plain facts. The app attaches provenance (source, time, SHA-256 of the saved
//! copy, Admiralty grade) when it stores them, so every fact in the graph can be traced.
//!
//! What's here: the gate, certificate transparency, a website crawl of in-scope pages, document
//! metadata, the email address pattern, breach exposure for a verified domain, and entity
//! resolution (possible duplicates). Social networks are never scraped or signed in to: people
//! capture what they saw themselves.

use crate::scope::{host_of, Scope};
use crate::{err, Res};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::{BTreeMap, BTreeSet};
use std::time::Duration;

// ---------------------------------------------------------------------------------- the gate

/// How a collector gets its information.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Mode {
    /// Asks third parties only (DNS, certificate logs, registries).
    Passive,
    /// Touches the client's own systems, like a scan.
    Active,
    /// A person looked and saved what they saw.
    Manual,
}

/// Kinds of information the rules of engagement can allow.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, PartialOrd, Ord)]
#[serde(rename_all = "camelCase")]
pub enum Category {
    /// Domains, certificates, DNS, networks, technologies.
    Infrastructure,
    /// Company details, parent and partner companies, offices, suppliers.
    Organization,
    /// Names, roles, work email and work profiles of covered people.
    StaffWork,
    /// Personal (non-work) accounts of covered people. Needs their written consent.
    StaffPersonal,
    /// Directorships and shareholdings in public filings.
    Finance,
    /// Vehicles owned by the client. Personal vehicles are never collected.
    Vehicles,
    /// Office photos, signs, badges, entrances.
    Physical,
}

/// The rules of engagement for OSINT in one engagement.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Roe {
    /// Who authorized it (a person, ticket or contract).
    #[serde(default)]
    pub authorized_by: String,
    /// `YYYY-MM-DD`, inclusive. Empty means no limit on that side.
    #[serde(default)]
    pub from: String,
    #[serde(default)]
    pub to: String,
    #[serde(default)]
    pub categories: Vec<Category>,
    /// People covered, by name (case and spacing ignored).
    #[serde(default)]
    pub people: Vec<String>,
    /// Written consent is on file for personal accounts of these people.
    #[serde(default)]
    pub consent: Vec<String>,
}

/// One collection the app wants to run.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Request {
    pub mode: Mode,
    pub category: Category,
    /// The domain, address or URL it touches or asks about. Empty for manual notes.
    #[serde(default)]
    pub target: String,
    /// The in-scope name it was found from, if any (an IP that an in-scope name resolves to).
    #[serde(default)]
    pub via: String,
    /// The person it's about, if any.
    #[serde(default)]
    pub person: String,
    /// Today, `YYYY-MM-DD`.
    pub today: String,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct Decision {
    pub allowed: bool,
    /// Why not, in plain language. Empty when allowed.
    pub reason: String,
    /// Keep the target as a lead (it's real, just not ours to look at yet).
    pub lead: bool,
}

fn deny(reason: impl Into<String>, lead: bool) -> Decision {
    Decision {
        allowed: false,
        reason: reason.into(),
        lead,
    }
}

fn norm_name(s: &str) -> String {
    s.split_whitespace().collect::<Vec<_>>().join(" ").to_lowercase()
}

/// Decides whether a collection may run. Exclusions and missing rules always win.
pub fn gate(scope: &Scope, roe: Option<&Roe>, r: &Request) -> Decision {
    let Some(roe) = roe else {
        return deny("Set the rules of engagement for Intel first.", false);
    };
    if roe.authorized_by.trim().is_empty() {
        return deny("The rules of engagement don't say who authorized this.", false);
    }
    if !roe.from.is_empty() && r.today.as_str() < roe.from.as_str() {
        return deny(format!("Collection starts on {}.", roe.from), false);
    }
    if !roe.to.is_empty() && r.today.as_str() > roe.to.as_str() {
        return deny(format!("Collection ended on {}.", roe.to), false);
    }
    if !roe.categories.contains(&r.category) {
        return deny("The rules of engagement don't allow this kind of information.", false);
    }
    if !r.person.trim().is_empty() {
        let p = norm_name(&r.person);
        if !roe.people.iter().any(|x| norm_name(x) == p) {
            return deny(
                "The rules of engagement don't cover this person: name and role only.",
                false,
            );
        }
        if r.category == Category::StaffPersonal && !roe.consent.iter().any(|x| norm_name(x) == p) {
            return deny("Personal accounts need this person's written consent.", false);
        }
    }
    if r.mode == Mode::Manual || r.target.trim().is_empty() {
        return Decision {
            allowed: true,
            reason: String::new(),
            lead: false,
        };
    }
    if scope.allows(&r.target) {
        return Decision {
            allowed: true,
            reason: String::new(),
            lead: false,
        };
    }
    // An address an in-scope name points to may be looked up passively (RDAP, reverse DNS), but
    // nothing may touch it until it's in scope.
    let is_ip = host_of(&r.target).parse::<std::net::IpAddr>().is_ok();
    if r.mode == Mode::Passive && is_ip && !r.via.is_empty() && scope.allows(&r.via) {
        return Decision {
            allowed: true,
            reason: String::new(),
            lead: false,
        };
    }
    if r.mode == Mode::Active && is_ip && !r.via.is_empty() && scope.allows(&r.via) {
        return deny(
            "Found from an in-scope name, but the address isn't in scope: passive lookups only.",
            true,
        );
    }
    deny("Outside the project's scope: saved as a lead, nothing collected.", true)
}

// -------------------------------------------------------------------- certificate transparency

/// Names found in certificate transparency logs for a domain and its subdomains.
#[derive(Debug, Serialize)]
pub struct CtResult {
    pub domain: String,
    /// Names under the domain.
    pub names: Vec<String>,
    /// Other names on the same certificates (other domains the owner may hold).
    pub related: Vec<String>,
    pub certificates: usize,
}

/// Parses crt.sh JSON output.
pub fn parse_ct(domain: &str, v: &Value) -> CtResult {
    let d = domain.trim().trim_end_matches('.').to_ascii_lowercase();
    let mut names = BTreeSet::new();
    let mut related = BTreeSet::new();
    let mut ids = BTreeSet::new();
    for c in v.as_array().into_iter().flatten() {
        if let Some(id) = c["id"].as_u64() {
            ids.insert(id);
        }
        let all = [
            c["name_value"].as_str().unwrap_or(""),
            c["common_name"].as_str().unwrap_or(""),
        ]
        .join("\n");
        for n in all.split('\n') {
            let n = n
                .trim()
                .trim_start_matches("*.")
                .trim_end_matches('.')
                .to_ascii_lowercase();
            if n.is_empty() || n.contains(' ') || n.contains('@') {
                continue;
            }
            if n == d || n.ends_with(&format!(".{d}")) {
                names.insert(n);
            } else {
                related.insert(n);
            }
        }
    }
    CtResult {
        domain: d,
        names: names.into_iter().collect(),
        related: related.into_iter().collect(),
        certificates: ids.len(),
    }
}

pub async fn ct(domain: &str) -> Res<CtResult> {
    let d = domain.trim().trim_end_matches('.').to_ascii_lowercase();
    if d.is_empty() || d.contains('/') || d.contains(' ') {
        return Err("Give a domain, for example example.com".into());
    }
    let url = format!("https://crt.sh/?q=%25.{d}&output=json");
    let v: Value = client()?
        .get(url)
        .send()
        .await
        .map_err(err("Certificate log search failed"))?
        .error_for_status()
        .map_err(err("Certificate log search failed"))?
        .json()
        .await
        .map_err(err("Certificate log search returned something unexpected"))?;
    Ok(parse_ct(&d, &v))
}

fn client() -> Res<reqwest::Client> {
    reqwest::Client::builder()
        .timeout(Duration::from_secs(25))
        .user_agent("FluidNettest Intel")
        .build()
        .map_err(err("HTTP client"))
}

// -------------------------------------------------------------------------------- website crawl

/// What a page says about the organization behind it.
#[derive(Debug, Default, Serialize, PartialEq)]
pub struct PageFacts {
    pub url: String,
    pub title: String,
    pub generator: String,
    pub emails: Vec<String>,
    /// Links to documents (PDF and Office files), for the metadata collector.
    pub documents: Vec<String>,
    /// Links to other pages on the same host.
    pub pages: Vec<String>,
    /// Links to profiles and accounts elsewhere. Saved as leads only; never followed.
    pub profiles: Vec<String>,
}

fn between<'a>(s: &'a str, a: &str, b: &str) -> Option<&'a str> {
    let i = s.find(a)? + a.len();
    let j = s[i..].find(b)? + i;
    Some(&s[i..j])
}

fn attr(tag: &str, name: &str) -> Option<String> {
    let lower = tag.to_ascii_lowercase();
    for q in ['"', '\''] {
        let key = format!("{name}={q}");
        if let Some(i) = lower.find(&key) {
            let rest = &tag[i + key.len()..];
            if let Some(j) = rest.find(q) {
                return Some(rest[..j].to_string());
            }
        }
    }
    None
}

fn decode_entities(s: &str) -> String {
    s.replace("&amp;", "&")
        .replace("&#64;", "@")
        .replace("&#x40;", "@")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
}

fn resolve(base: &str, href: &str) -> Option<String> {
    let href = href.trim();
    if href.is_empty() || href.starts_with('#') || href.starts_with("javascript:") || href.starts_with("data:") {
        return None;
    }
    reqwest::Url::parse(base).ok()?.join(href).ok().map(|mut u| {
        u.set_fragment(None);
        u.to_string()
    })
}

const PROFILE_HOSTS: &[&str] = &[
    "linkedin.",
    "facebook.",
    "instagram.",
    "twitter.",
    "x.com",
    "github.",
    "gitlab.",
    "youtube.",
    "tiktok.",
    "mastodon",
    "bsky.",
];

/// Reads one HTML page.
pub fn parse_page(url: &str, html: &str) -> PageFacts {
    let mut f = PageFacts {
        url: url.to_string(),
        ..Default::default()
    };
    let lower = html.to_ascii_lowercase();
    if let Some(t) = between(&lower, "<title", "</title>") {
        let start = t.find('>').map(|i| i + 1).unwrap_or(0);
        let off = lower.find("<title").unwrap() + "<title".len();
        f.title = decode_entities(html[off + start..off + t.len()].trim());
    }
    let host = reqwest::Url::parse(url)
        .ok()
        .and_then(|u| u.host_str().map(String::from))
        .unwrap_or_default();
    let mut emails = BTreeSet::new();
    let mut docs = BTreeSet::new();
    let mut pages = BTreeSet::new();
    let mut profiles = BTreeSet::new();
    let mut i = 0;
    while let Some(s) = html[i..].find('<') {
        let s = i + s;
        let Some(e) = html[s..].find('>') else { break };
        let tag = &html[s..s + e + 1];
        i = s + e + 1;
        let tl = tag.to_ascii_lowercase();
        if tl.starts_with("<meta") && attr(tag, "name").is_some_and(|n| n.eq_ignore_ascii_case("generator")) {
            f.generator = attr(tag, "content").unwrap_or_default();
        }
        if tl.starts_with("<a ") || tl.starts_with("<a\n") || tl.starts_with("<link") {
            let Some(href) = attr(tag, "href").map(|h| decode_entities(&h)) else {
                continue;
            };
            if let Some(m) = href.strip_prefix("mailto:") {
                emails.insert(m.split('?').next().unwrap_or("").to_ascii_lowercase());
                continue;
            }
            let Some(abs) = resolve(url, &href) else { continue };
            let Ok(u) = reqwest::Url::parse(&abs) else { continue };
            let h = u.host_str().unwrap_or("").to_ascii_lowercase();
            let path = u.path().to_ascii_lowercase();
            if [".pdf", ".docx", ".doc", ".xlsx", ".xls", ".pptx", ".odt"]
                .iter()
                .any(|x| path.ends_with(x))
            {
                docs.insert(abs);
            } else if PROFILE_HOSTS.iter().any(|p| h.contains(p)) {
                profiles.insert(abs);
            } else if h == host && (u.scheme() == "http" || u.scheme() == "https") {
                pages.insert(abs);
            }
        }
    }
    // Addresses written in the text.
    let text = decode_entities(html);
    for (pos, _) in text.match_indices('@') {
        let left = text[..pos]
            .chars()
            .rev()
            .take_while(|c| c.is_ascii_alphanumeric() || "._%+-".contains(*c))
            .collect::<Vec<_>>();
        let right: String = text[pos + 1..]
            .chars()
            .take_while(|c| c.is_ascii_alphanumeric() || ".-".contains(*c))
            .collect();
        let local: String = left.into_iter().rev().collect();
        let right = right.trim_end_matches('.');
        if !local.is_empty() && right.contains('.') && !right.ends_with(".png") && !right.ends_with(".jpg") {
            emails.insert(format!("{local}@{right}").to_ascii_lowercase());
        }
    }
    emails.retain(|e| e.contains('@') && e.len() < 120);
    f.emails = emails.into_iter().collect();
    f.documents = docs.into_iter().collect();
    f.pages = pages.into_iter().take(200).collect();
    f.profiles = profiles.into_iter().collect();
    f
}

#[derive(Debug, Deserialize)]
pub struct CrawlArgs {
    pub url: String,
    /// Most pages to read on the same host. Default 15, at most 50.
    #[serde(default)]
    pub pages: Option<usize>,
}

/// Reads a site's pages (same host only), breadth first. Active: the caller checks scope.
pub async fn crawl(a: CrawlArgs) -> Res<Vec<PageFacts>> {
    let max = a.pages.unwrap_or(15).clamp(1, 50);
    let start = if a.url.contains("://") {
        a.url.clone()
    } else {
        format!("https://{}", a.url)
    };
    reqwest::Url::parse(&start).map_err(err("Not a valid address"))?;
    let c = client()?;
    let mut queue = std::collections::VecDeque::from([start]);
    let mut seen = BTreeSet::new();
    let mut out = vec![];
    while let Some(u) = queue.pop_front() {
        if out.len() >= max || !seen.insert(u.clone()) {
            continue;
        }
        let Ok(resp) = c.get(&u).send().await else { continue };
        let html = resp
            .headers()
            .get("content-type")
            .and_then(|v| v.to_str().ok())
            .unwrap_or("")
            .contains("html");
        if !html {
            continue;
        }
        let Ok(body) = resp.text().await else { continue };
        let f = parse_page(&u, &body);
        queue.extend(f.pages.iter().filter(|p| !seen.contains(*p)).cloned());
        out.push(f);
    }
    if out.is_empty() {
        return Err("No pages could be read.".into());
    }
    Ok(out)
}

// ---------------------------------------------------------------------------- document metadata

#[derive(Debug, Default, Serialize, PartialEq)]
pub struct DocMeta {
    pub kind: String,
    pub author: String,
    pub creator: String,
    pub producer: String,
    pub title: String,
    pub created: String,
    pub modified: String,
    pub last_modified_by: String,
    pub company: String,
}

fn pdf_string(raw: &[u8], key: &str) -> String {
    let k = format!("/{key}");
    let Some(i) = find(raw, k.as_bytes()) else {
        return String::new();
    };
    let rest = &raw[i + k.len()..];
    let rest = &rest[rest.iter().position(|b| !b.is_ascii_whitespace()).unwrap_or(0)..];
    match rest.first() {
        Some(b'(') => {
            let mut depth = 0;
            let mut out = vec![];
            let mut esc = false;
            for &b in &rest[1..] {
                if esc {
                    out.push(match b {
                        b'n' => b'\n',
                        b't' => b'\t',
                        _ => b,
                    });
                    esc = false;
                    continue;
                }
                match b {
                    b'\\' => esc = true,
                    b'(' => {
                        depth += 1;
                        out.push(b)
                    }
                    b')' if depth == 0 => break,
                    b')' => {
                        depth -= 1;
                        out.push(b)
                    }
                    _ => out.push(b),
                }
            }
            if out.starts_with(&[0xfe, 0xff]) {
                let u: Vec<u16> = out[2..]
                    .chunks(2)
                    .filter(|c| c.len() == 2)
                    .map(|c| u16::from_be_bytes([c[0], c[1]]))
                    .collect();
                return String::from_utf16_lossy(&u);
            }
            String::from_utf8_lossy(&out).into_owned()
        }
        Some(b'<') => {
            let end = rest.iter().position(|&b| b == b'>').unwrap_or(rest.len());
            let hex: String = String::from_utf8_lossy(&rest[1..end])
                .chars()
                .filter(|c| c.is_ascii_hexdigit())
                .collect();
            let bytes = hex::decode(&hex).unwrap_or_default();
            if bytes.starts_with(&[0xfe, 0xff]) {
                let u: Vec<u16> = bytes[2..]
                    .chunks(2)
                    .filter(|c| c.len() == 2)
                    .map(|c| u16::from_be_bytes([c[0], c[1]]))
                    .collect();
                return String::from_utf16_lossy(&u);
            }
            String::from_utf8_lossy(&bytes).into_owned()
        }
        _ => String::new(),
    }
}

fn find(hay: &[u8], needle: &[u8]) -> Option<usize> {
    hay.windows(needle.len()).position(|w| w == needle)
}

fn xml_tag(xml: &str, tag: &str) -> String {
    let open = format!("<{tag}");
    let Some(i) = xml.find(&open) else { return String::new() };
    let Some(gt) = xml[i..].find('>') else {
        return String::new();
    };
    let start = i + gt + 1;
    if xml[i..i + gt].ends_with('/') {
        return String::new();
    }
    let close = format!("</{tag}>");
    xml[start..]
        .find(&close)
        .map(|j| decode_entities(xml[start..start + j].trim()))
        .unwrap_or_default()
}

/// The PDF date format D:20250304101500+01'00' as 2025-03-04 10:15:00.
fn pdf_date(s: &str) -> String {
    let d = s.trim_start_matches("D:");
    if d.len() >= 8 && d[..8].chars().all(|c| c.is_ascii_digit()) {
        let mut out = format!("{}-{}-{}", &d[0..4], &d[4..6], &d[6..8]);
        if d.len() >= 14 && d[8..14].chars().all(|c| c.is_ascii_digit()) {
            out += &format!(" {}:{}:{}", &d[8..10], &d[10..12], &d[12..14]);
        }
        return out;
    }
    s.to_string()
}

/// Reads author, software and dates from a PDF or an Office (OOXML) file.
pub fn doc_meta(bytes: &[u8]) -> Res<DocMeta> {
    if bytes.starts_with(b"%PDF") {
        let mut m = DocMeta {
            kind: "PDF".into(),
            author: pdf_string(bytes, "Author"),
            creator: pdf_string(bytes, "Creator"),
            producer: pdf_string(bytes, "Producer"),
            title: pdf_string(bytes, "Title"),
            created: pdf_date(&pdf_string(bytes, "CreationDate")),
            modified: pdf_date(&pdf_string(bytes, "ModDate")),
            ..Default::default()
        };
        // XMP metadata, when the Info dictionary is empty or compressed away.
        if let Some(i) = find(bytes, b"<x:xmpmeta") {
            let xml = String::from_utf8_lossy(&bytes[i..bytes.len().min(i + 64 * 1024)]).into_owned();
            if m.author.is_empty() {
                m.author = xml_tag(&xml, "rdf:li").to_string();
            }
            if m.creator.is_empty() {
                m.creator = xml_tag(&xml, "xmp:CreatorTool");
            }
        }
        return Ok(m);
    }
    if bytes.starts_with(b"PK\x03\x04") {
        let core = zip_entry(bytes, "docProps/core.xml").unwrap_or_default();
        let app = zip_entry(bytes, "docProps/app.xml").unwrap_or_default();
        return Ok(DocMeta {
            kind: "Office".into(),
            author: xml_tag(&core, "dc:creator"),
            last_modified_by: xml_tag(&core, "cp:lastModifiedBy"),
            title: xml_tag(&core, "dc:title"),
            created: xml_tag(&core, "dcterms:created"),
            modified: xml_tag(&core, "dcterms:modified"),
            creator: [xml_tag(&app, "Application"), xml_tag(&app, "AppVersion")]
                .join(" ")
                .trim()
                .to_string(),
            company: xml_tag(&app, "Company"),
            ..Default::default()
        });
    }
    Err("Only PDF and Office (docx, xlsx, pptx) files are read.".into())
}

/// One file out of a zip archive, stored or deflated.
fn zip_entry(z: &[u8], name: &str) -> Option<String> {
    let mut i = 0;
    while i + 30 <= z.len() && z[i..i + 4] == *b"PK\x03\x04" {
        let le16 = |o: usize| u16::from_le_bytes([z[o], z[o + 1]]) as usize;
        let le32 = |o: usize| u32::from_le_bytes([z[o], z[o + 1], z[o + 2], z[o + 3]]) as usize;
        let method = le16(i + 8);
        let flags = le16(i + 6);
        let csize = le32(i + 18);
        let nlen = le16(i + 26);
        let xlen = le16(i + 28);
        let n = String::from_utf8_lossy(z.get(i + 30..i + 30 + nlen)?).into_owned();
        let data_at = i + 30 + nlen + xlen;
        if flags & 8 != 0 && csize == 0 {
            return None; // sizes after the data: not supported, rare in Office files
        }
        let data = z.get(data_at..data_at + csize)?;
        if n == name {
            return match method {
                0 => Some(String::from_utf8_lossy(data).into_owned()),
                8 => {
                    use std::io::Read;
                    let mut s = String::new();
                    flate2::read::DeflateDecoder::new(data).read_to_string(&mut s).ok()?;
                    Some(s)
                }
                _ => None,
            };
        }
        i = data_at + csize;
    }
    None
}

/// Downloads one document (at most 20 MB). Active: the caller checks scope.
pub async fn fetch_file(url: &str) -> Res<Vec<u8>> {
    let r = client()?
        .get(url)
        .send()
        .await
        .map_err(err("Download failed"))?
        .error_for_status()
        .map_err(err("Download failed"))?;
    if r.content_length().unwrap_or(0) > 20 << 20 {
        return Err("The file is over 20 MB.".into());
    }
    Ok(r.bytes().await.map_err(err("Download failed"))?.to_vec())
}

/// Standard base64, with or without padding and line breaks.
pub fn base64(s: &str) -> Res<Vec<u8>> {
    let s = s.split_once("base64,").map(|(_, b)| b).unwrap_or(s);
    let val = |c: u8| -> Option<u32> {
        Some(match c {
            b'A'..=b'Z' => c - b'A',
            b'a'..=b'z' => c - b'a' + 26,
            b'0'..=b'9' => c - b'0' + 52,
            b'+' | b'-' => 62,
            b'/' | b'_' => 63,
            _ => return None,
        } as u32)
    };
    let mut out = Vec::with_capacity(s.len() * 3 / 4);
    let (mut acc, mut bits) = (0u32, 0);
    for c in s.bytes().filter(|c| !c.is_ascii_whitespace() && *c != b'=') {
        acc = (acc << 6) | val(c).ok_or("The file isn't valid base64.")?;
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push((acc >> bits) as u8);
        }
    }
    Ok(out)
}

// ------------------------------------------------------------------------------- email pattern

#[derive(Debug, Deserialize)]
pub struct Known {
    pub name: String,
    pub email: String,
}

#[derive(Debug, Serialize, PartialEq)]
pub struct Pattern {
    /// For example `{f}.{last}` or `{first}.{last}`.
    pub pattern: String,
    /// How many known addresses fit it, out of how many.
    pub matches: usize,
    pub of: usize,
    pub domain: String,
}

const PATTERNS: &[&str] = &[
    "{first}.{last}",
    "{f}.{last}",
    "{f}{last}",
    "{first}{last}",
    "{first}_{last}",
    "{first}",
    "{last}.{first}",
    "{first}.{l}",
    "{first}{l}",
    "{last}{f}",
    "{last}",
];

fn ascii_fold(s: &str) -> String {
    s.chars()
        .map(|c| match c {
            'á' | 'à' | 'â' | 'ä' | 'ã' | 'å' => 'a',
            'é' | 'è' | 'ê' | 'ë' => 'e',
            'í' | 'ì' | 'î' | 'ï' => 'i',
            'ó' | 'ò' | 'ô' | 'ö' | 'õ' | 'ø' => 'o',
            'ú' | 'ù' | 'û' | 'ü' => 'u',
            'ñ' => 'n',
            'ç' => 'c',
            c => c,
        })
        .filter(|c| c.is_ascii_alphanumeric() || *c == ' ' || *c == '-')
        .collect()
}

/// Fills a pattern for a name. None when the name has no first and last part.
pub fn apply(pattern: &str, name: &str) -> Option<String> {
    let folded = ascii_fold(&name.to_lowercase());
    let parts: Vec<&str> = folded.split_whitespace().collect();
    let (first, last) = (parts.first()?.replace('-', ""), parts.last()?.replace('-', ""));
    if parts.len() < 2 && (pattern.contains("{last}") || pattern.contains("{l}")) {
        return None;
    }
    Some(
        pattern
            .replace("{first}", &first)
            .replace("{last}", &last)
            .replace("{f}", &first[..1])
            .replace("{l}", &last[..1]),
    )
}

/// Works out the address format from known name and address pairs.
pub fn email_pattern(known: &[Known]) -> Res<Pattern> {
    let mut by_domain: BTreeMap<String, Vec<(&str, String)>> = BTreeMap::new();
    for k in known {
        if let Some((local, dom)) = k.email.trim().to_lowercase().split_once('@') {
            by_domain
                .entry(dom.to_string())
                .or_default()
                .push((&k.name, local.to_string()));
        }
    }
    let (domain, list) = by_domain
        .into_iter()
        .max_by_key(|(_, v)| v.len())
        .ok_or("Give at least one name with its address.")?;
    let best = PATTERNS
        .iter()
        .map(|p| {
            (
                p,
                list.iter()
                    .filter(|(n, l)| apply(p, n).as_deref() == Some(l.as_str()))
                    .count(),
            )
        })
        .max_by_key(|(_, n)| *n)
        .filter(|(_, n)| *n > 0)
        .ok_or("None of the usual formats fits these addresses.")?;
    Ok(Pattern {
        pattern: best.0.to_string(),
        matches: best.1,
        of: list.len(),
        domain,
    })
}

// ----------------------------------------------------------------------------- breach exposure

#[derive(Debug, Serialize, PartialEq)]
pub struct Exposure {
    pub email: String,
    pub breaches: Vec<String>,
}

/// Parses Have I Been Pwned's breached-domain answer: `{ "alias": ["Breach", ...] }`.
pub fn parse_breached_domain(domain: &str, v: &Value) -> Vec<Exposure> {
    let mut out: Vec<Exposure> = v
        .as_object()
        .into_iter()
        .flatten()
        .map(|(alias, b)| Exposure {
            email: format!("{alias}@{domain}").to_lowercase(),
            breaches: b
                .as_array()
                .into_iter()
                .flatten()
                .filter_map(|x| x.as_str().map(String::from))
                .collect(),
        })
        .collect();
    out.sort_by(|a, b| a.email.cmp(&b.email));
    out
}

/// Which addresses at a domain appear in known breaches. The domain has to be verified to the API
/// key's owner on haveibeenpwned.com, which also proves the client owns it. Never fetches passwords.
pub async fn breach(domain: &str, key: &str) -> Res<Vec<Exposure>> {
    if key.trim().is_empty() {
        return Err("Add a Have I Been Pwned API key in Settings.".into());
    }
    let d = domain.trim().to_ascii_lowercase();
    let r = client()?
        .get(format!("https://haveibeenpwned.com/api/v3/breacheddomain/{d}"))
        .header("hibp-api-key", key.trim())
        .send()
        .await
        .map_err(err("Breach search failed"))?;
    match r.status().as_u16() {
        200 => Ok(parse_breached_domain(
            &d,
            &r.json().await.map_err(err("Breach search"))?,
        )),
        404 => Ok(vec![]),
        401 | 403 => Err("The key was refused, or the domain isn't verified to it.".into()),
        429 => Err("Too many searches. Try again in a minute.".into()),
        s => Err(format!("Breach search failed (HTTP {s}).")),
    }
}

// ---------------------------------------------------------------------------- entity resolution

#[derive(Debug, Clone, Deserialize)]
pub struct Ent {
    pub id: String,
    #[serde(rename = "type")]
    pub kind: String,
    pub label: String,
    #[serde(default)]
    pub values: Vec<String>,
}

#[derive(Debug, Serialize, PartialEq)]
pub struct Candidate {
    pub a: String,
    pub b: String,
    /// 0 to 100.
    pub score: u32,
    pub why: Vec<String>,
}

fn tokens(s: &str) -> BTreeSet<String> {
    ascii_fold(&s.to_lowercase())
        .split(|c: char| !c.is_ascii_alphanumeric())
        .filter(|t| t.len() > 1)
        .map(String::from)
        .collect()
}

/// Handles: email local parts and usernames, without dots, dashes and digits at the end.
fn handles(e: &Ent) -> BTreeSet<String> {
    let mut out = BTreeSet::new();
    for v in e.values.iter().chain([&e.label]) {
        let v = v.trim().trim_start_matches('@').to_lowercase();
        let local = v.split('@').next().unwrap_or("");
        let h: String = local
            .chars()
            .filter(|c| c.is_ascii_alphanumeric())
            .collect::<String>()
            .trim_end_matches(|c: char| c.is_ascii_digit())
            .to_string();
        if h.len() >= 4 && !v.contains(' ') {
            out.insert(h.clone());
            for suffix in ["dev", "it", "admin", "work"] {
                if let Some(x) = h.strip_suffix(suffix) {
                    if x.len() >= 4 {
                        out.insert(x.to_string());
                    }
                }
            }
        }
    }
    out
}

/// Finds pairs that might be the same person, organization or thing. Nothing is merged here.
pub fn resolve_entities(ents: &[Ent]) -> Vec<Candidate> {
    let mut out = vec![];
    for (i, a) in ents.iter().enumerate() {
        for b in &ents[i + 1..] {
            let people = |k: &str| k == "person" || k == "account";
            if a.kind != b.kind && !(people(&a.kind) && people(&b.kind)) {
                continue;
            }
            let mut score = 0u32;
            let mut why = vec![];
            let va: BTreeSet<String> = a.values.iter().map(|v| v.trim().to_lowercase()).collect();
            let shared: Vec<_> = b
                .values
                .iter()
                .map(|v| v.trim().to_lowercase())
                .filter(|v| va.contains(v))
                .collect();
            if !shared.is_empty() {
                score += 60;
                why.push(format!("Same {}", shared[0]));
            }
            let (ta, tb) = (tokens(&a.label), tokens(&b.label));
            let common = ta.intersection(&tb).count();
            if common > 0 && common == ta.len().min(tb.len()) {
                score += if ta == tb { 50 } else { 40 };
                why.push("Same name".into());
            }
            let (ha, hb) = (handles(a), handles(b));
            if let Some(h) = ha.intersection(&hb).next() {
                score += 45;
                why.push(format!("Same username {h}"));
            } else {
                // Initial plus last name, like mokafor for Mara Okafor.
                let init = |e: &Ent| -> BTreeSet<String> {
                    let parts: Vec<String> = ascii_fold(&e.label.to_lowercase())
                        .split_whitespace()
                        .map(String::from)
                        .collect();
                    if parts.len() >= 2 {
                        let (f, l) = (&parts[0], parts.last().unwrap());
                        [
                            format!("{}{}", &f[..1], l),
                            format!("{f}{l}"),
                            format!("{f}{}", &l[..1]),
                        ]
                        .into()
                    } else {
                        BTreeSet::new()
                    }
                };
                let (ia, ib) = (init(a), init(b));
                if let Some(h) = ia.intersection(&hb).next().or_else(|| ib.intersection(&ha).next()) {
                    score += 40;
                    why.push(format!("Username {h} fits the name"));
                }
            }
            let score = score.min(99);
            if score >= 40 {
                out.push(Candidate {
                    a: a.id.clone(),
                    b: b.id.clone(),
                    score,
                    why,
                });
            }
        }
    }
    out.sort_by_key(|x| std::cmp::Reverse(x.score));
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn roe() -> Roe {
        Roe {
            authorized_by: "Client owner".into(),
            from: "2026-12-01".into(),
            to: "2027-01-31".into(),
            categories: vec![Category::Infrastructure, Category::StaffWork, Category::Organization],
            people: vec!["Mara  Okafor".into()],
            consent: vec![],
        }
    }
    fn scope() -> Scope {
        Scope {
            include: vec!["*.example.com".into(), "10.0.0.0/24".into()],
            exclude: vec!["vpn.example.com".into()],
        }
    }
    fn req(mode: Mode, cat: Category, target: &str) -> Request {
        Request {
            mode,
            category: cat,
            target: target.into(),
            via: String::new(),
            person: String::new(),
            today: "2026-12-18".into(),
        }
    }

    #[test]
    fn gate_rules() {
        let (s, r) = (scope(), roe());
        assert!(
            !gate(
                &s,
                None,
                &req(Mode::Passive, Category::Infrastructure, "www.example.com")
            )
            .allowed
        );
        assert!(
            gate(
                &s,
                Some(&r),
                &req(Mode::Passive, Category::Infrastructure, "www.example.com")
            )
            .allowed
        );
        let d = gate(
            &s,
            Some(&r),
            &req(Mode::Passive, Category::Infrastructure, "other.test"),
        );
        assert!(!d.allowed && d.lead);
        assert!(
            !gate(
                &s,
                Some(&r),
                &req(Mode::Active, Category::Infrastructure, "vpn.example.com")
            )
            .allowed
        );
        // Passive lookups on an address an in-scope name points to; nothing active.
        let mut q = req(Mode::Passive, Category::Infrastructure, "203.0.113.40");
        q.via = "portal.example.com".into();
        assert!(gate(&s, Some(&r), &q).allowed);
        q.mode = Mode::Active;
        let d = gate(&s, Some(&r), &q);
        assert!(!d.allowed && d.lead);
        // Window, categories, people.
        let mut late = req(Mode::Passive, Category::Infrastructure, "example.com");
        late.today = "2027-02-01".into();
        assert!(!gate(&s, Some(&r), &late).allowed);
        assert!(!gate(&s, Some(&r), &req(Mode::Manual, Category::Finance, "")).allowed);
        let mut p = req(Mode::Manual, Category::StaffWork, "");
        p.person = "mara okafor".into();
        assert!(gate(&s, Some(&r), &p).allowed);
        p.person = "Jun Park".into();
        assert!(!gate(&s, Some(&r), &p).allowed);
        let mut r2 = r.clone();
        r2.categories.push(Category::StaffPersonal);
        let mut pp = req(Mode::Manual, Category::StaffPersonal, "");
        pp.person = "Mara Okafor".into();
        assert!(!gate(&s, Some(&r2), &pp).allowed);
        r2.consent.push("Mara Okafor".into());
        assert!(gate(&s, Some(&r2), &pp).allowed);
        let unsigned = Roe {
            authorized_by: " ".into(),
            ..r
        };
        assert!(
            !gate(
                &s,
                Some(&unsigned),
                &req(Mode::Passive, Category::Infrastructure, "example.com")
            )
            .allowed
        );
    }

    #[test]
    fn ct_parse() {
        let v = json!([
            {"id": 1, "common_name": "portal.example.com", "name_value": "portal.example.com\nold-brand.test"},
            {"id": 2, "common_name": "*.example.com", "name_value": "*.example.com\nexample.com"},
            {"id": 2, "common_name": "mail.EXAMPLE.com", "name_value": "mail.example.com"}
        ]);
        let r = parse_ct("example.com", &v);
        assert_eq!(r.names, vec!["example.com", "mail.example.com", "portal.example.com"]);
        assert_eq!(r.related, vec!["old-brand.test"]);
        assert_eq!(r.certificates, 2);
    }

    #[test]
    fn page_parse() {
        let html = r#"<html><head><title>Team &amp; contact</title><meta name="generator" content="WordPress 6.2"></head>
        <body><a href="/about">About</a> <a href="mailto:m.okafor@example.com?subject=hi">Mail</a>
        <a href='forms/intake.PDF'>Form</a> <a href="https://www.linkedin.com/company/x">In</a>
        <a href="https://elsewhere.test/">Other</a> <p>Write to info&#64;example.com.</p></body></html>"#;
        let f = parse_page("https://www.example.com/team/", html);
        assert_eq!(f.title, "Team & contact");
        assert_eq!(f.generator, "WordPress 6.2");
        assert_eq!(f.emails, vec!["info@example.com", "m.okafor@example.com"]);
        assert_eq!(f.documents, vec!["https://www.example.com/team/forms/intake.PDF"]);
        assert_eq!(f.pages, vec!["https://www.example.com/about"]);
        assert_eq!(f.profiles, vec!["https://www.linkedin.com/company/x"]);
    }

    #[test]
    fn pdf_meta() {
        let pdf = b"%PDF-1.7\n1 0 obj\n<< /Author (mokafor) /Creator (Microsoft\\256 Word 2016) /CreationDate (D:20250304101500+01'00') /Title <FEFF0046006F0072006D> >>\nendobj\n";
        let m = doc_meta(pdf).unwrap();
        assert_eq!(m.author, "mokafor");
        assert_eq!(m.created, "2025-03-04 10:15:00");
        assert_eq!(m.title, "Form");
        assert!(m.creator.starts_with("Microsoft"));
        assert!(doc_meta(b"GIF89a").is_err());
    }

    #[test]
    fn office_meta() {
        // A stored (uncompressed) zip with docProps/core.xml.
        let core = br#"<cp:coreProperties><dc:creator>Theo L</dc:creator><cp:lastModifiedBy>mokafor</cp:lastModifiedBy><dcterms:created xsi:type="x">2024-01-02T03:04:05Z</dcterms:created></cp:coreProperties>"#;
        let name = b"docProps/core.xml";
        let mut z = vec![];
        z.extend_from_slice(b"PK\x03\x04");
        z.extend_from_slice(&[20, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
        z.extend_from_slice(&(core.len() as u32).to_le_bytes());
        z.extend_from_slice(&(core.len() as u32).to_le_bytes());
        z.extend_from_slice(&(name.len() as u16).to_le_bytes());
        z.extend_from_slice(&0u16.to_le_bytes());
        z.extend_from_slice(name);
        z.extend_from_slice(core);
        let m = doc_meta(&z).unwrap();
        assert_eq!(m.kind, "Office");
        assert_eq!(m.author, "Theo L");
        assert_eq!(m.last_modified_by, "mokafor");
        assert_eq!(m.created, "2024-01-02T03:04:05Z");
    }

    #[test]
    fn patterns() {
        let known = [
            Known {
                name: "Mara Okafor".into(),
                email: "m.okafor@example.com".into(),
            },
            Known {
                name: "Jun Park".into(),
                email: "J.Park@example.com".into(),
            },
            Known {
                name: "Ann Lee".into(),
                email: "ann@other.test".into(),
            },
        ];
        let p = email_pattern(&known).unwrap();
        assert_eq!(
            p,
            Pattern {
                pattern: "{f}.{last}".into(),
                matches: 2,
                of: 2,
                domain: "example.com".into()
            }
        );
        assert_eq!(apply(&p.pattern, "Théo Lindqvist").unwrap(), "t.lindqvist");
        assert_eq!(
            apply("{first}.{last}", "Anne-Marie de Vries").unwrap(),
            "annemarie.vries"
        );
        assert!(email_pattern(&[]).is_err());
    }

    #[test]
    fn b64() {
        assert_eq!(base64("JVBERi0=").unwrap(), b"%PDF-");
        assert_eq!(base64("data:application/pdf;base64,JVBE\nRi0").unwrap(), b"%PDF-");
        assert!(base64("!!").is_err());
    }

    #[test]
    fn breaches() {
        let v = json!({"m.okafor": ["Quillforum"], "info": ["A", "B"]});
        let e = parse_breached_domain("example.com", &v);
        assert_eq!(
            e[0],
            Exposure {
                email: "info@example.com".into(),
                breaches: vec!["A".into(), "B".into()]
            }
        );
        assert_eq!(e[1].email, "m.okafor@example.com");
    }

    #[test]
    fn resolution() {
        let ents = vec![
            Ent {
                id: "p1".into(),
                kind: "person".into(),
                label: "Mara Okafor".into(),
                values: vec!["m.okafor@example.com".into()],
            },
            Ent {
                id: "p5".into(),
                kind: "person".into(),
                label: "mokafor".into(),
                values: vec![],
            },
            Ent {
                id: "a1".into(),
                kind: "account".into(),
                label: "@mokafor-dev".into(),
                values: vec![],
            },
            Ent {
                id: "o1".into(),
                kind: "org".into(),
                label: "Copperline IT".into(),
                values: vec![],
            },
            Ent {
                id: "o2".into(),
                kind: "org".into(),
                label: "Copperline IT Services Ltd".into(),
                values: vec![],
            },
            Ent {
                id: "o3".into(),
                kind: "org".into(),
                label: "Birchwood Dental".into(),
                values: vec![],
            },
            Ent {
                id: "d1".into(),
                kind: "domain".into(),
                label: "mokafor.test".into(),
                values: vec![],
            },
        ];
        let c = resolve_entities(&ents);
        let pair = |a: &str, b: &str| c.iter().find(|x| x.a == a && x.b == b);
        assert!(pair("p1", "p5").is_some(), "{c:?}");
        assert!(pair("p1", "a1").is_some());
        assert!(pair("p5", "a1").is_some());
        assert!(pair("o1", "o2").is_some());
        assert!(pair("o1", "o3").is_none());
        assert!(c.iter().all(|x| x.a != "d1" && x.b != "d1"));
    }
}
