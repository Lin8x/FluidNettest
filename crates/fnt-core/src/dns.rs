//! DNS lookups over the system resolver, a chosen server, DNS over TLS or DNS over HTTPS.

use crate::Res;
use hickory_resolver::config::{NameServerConfigGroup, ResolverConfig, ResolverOpts};
use hickory_resolver::name_server::TokioConnectionProvider;
use hickory_resolver::proto::rr::RecordType;
use hickory_resolver::{ResolveErrorKind, TokioResolver};
use serde::{Deserialize, Serialize};
use std::net::IpAddr;
use std::time::{Duration, Instant};

pub const TYPES: &[&str] = &[
    "A", "AAAA", "CNAME", "MX", "NS", "TXT", "SOA", "CAA", "SRV", "PTR", "DNSKEY", "DS", "HTTPS",
];

/// Which resolver to ask.
#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "kebab-case")]
pub enum Server {
    #[default]
    System,
    CloudflareHttps,
    GoogleHttps,
    Quad9Https,
    CloudflareTls,
    Quad9Tls,
    /// A plain DNS server by address, for example your router or Pi-hole.
    Ip(String),
}

pub fn resolver(server: &Server) -> Res<TokioResolver> {
    let mut opts = ResolverOpts::default();
    opts.timeout = Duration::from_secs(4);
    opts.attempts = 2;
    opts.cache_size = 0;
    opts.edns0 = true;
    let cfg = match server {
        Server::System => match TokioResolver::builder_tokio() {
            Ok(mut b) => {
                b.options_mut().timeout = opts.timeout;
                b.options_mut().cache_size = 0;
                return Ok(b.build());
            }
            // Android and iOS don't expose /etc/resolv.conf to apps. Record lookups there go to
            // Cloudflare over HTTPS instead (names for ping, ports and TLS still use the OS).
            Err(_) if cfg!(any(target_os = "android", target_os = "ios")) => ResolverConfig::cloudflare_https(),
            Err(e) => return Err(format!("Can't read the system DNS settings: {e}")),
        },
        Server::CloudflareHttps => ResolverConfig::cloudflare_https(),
        Server::GoogleHttps => ResolverConfig::google_https(),
        Server::Quad9Https => ResolverConfig::quad9_https(),
        Server::CloudflareTls => ResolverConfig::cloudflare_tls(),
        Server::Quad9Tls => ResolverConfig::quad9_tls(),
        Server::Ip(ip) => {
            let (host, port) = match ip
                .rsplit_once(':')
                .filter(|(h, _)| !h.contains(':') || h.starts_with('['))
            {
                Some((h, p)) => (
                    h.trim_matches(['[', ']']).to_string(),
                    p.parse().map_err(|_| format!("{ip} has an invalid port"))?,
                ),
                None => (ip.clone(), 53),
            };
            let addr: IpAddr = host.parse().map_err(|_| format!("{ip} isn't an IP address"))?;
            ResolverConfig::from_parts(None, vec![], NameServerConfigGroup::from_ips_clear(&[addr], port, true))
        }
    };
    Ok(
        TokioResolver::builder_with_config(cfg, TokioConnectionProvider::default())
            .with_options(opts)
            .build(),
    )
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Record {
    pub name: String,
    #[serde(rename = "type")]
    pub kind: String,
    pub ttl: u32,
    pub data: String,
}

#[derive(Debug, Serialize)]
pub struct Answer {
    pub name: String,
    #[serde(rename = "type")]
    pub kind: String,
    pub records: Vec<Record>,
    pub ms: u32,
    /// Set when the lookup failed for a reason other than "no such records".
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

fn record_type(t: &str) -> Res<RecordType> {
    t.to_ascii_uppercase()
        .parse::<RecordType>()
        .map_err(|_| format!("{t} isn't a DNS record type"))
}

/// Looks up one record type. A name with no such records gives an empty answer, not an error.
pub async fn lookup_with(r: &TokioResolver, name: &str, kind: &str) -> Res<Answer> {
    let rt = record_type(kind)?;
    let name = name.trim().trim_end_matches('.').to_string();
    if name.is_empty() {
        return Err("Enter a name to look up.".into());
    }
    // PTR lookups of a bare address turn into the in-addr.arpa / ip6.arpa name.
    let query = match (rt, name.parse::<IpAddr>()) {
        (RecordType::PTR, Ok(ip)) => reverse_name(ip),
        _ => format!("{name}."),
    };
    let start = Instant::now();
    let res = r.lookup(query.as_str(), rt).await;
    let ms = start.elapsed().as_millis() as u32;
    match res {
        Ok(l) => Ok(Answer {
            name: name.clone(),
            kind: rt.to_string(),
            records: l
                .records()
                .iter()
                .map(|rec| Record {
                    name: rec.name().to_string().trim_end_matches('.').into(),
                    kind: rec.record_type().to_string(),
                    ttl: rec.ttl(),
                    data: rec.data().to_string(),
                })
                .collect(),
            ms,
            error: None,
        }),
        Err(e) => {
            let empty =
                matches!(e.kind(), ResolveErrorKind::Proto(p) if p.is_no_records_found()) || e.is_no_records_found();
            Ok(Answer {
                name,
                kind: rt.to_string(),
                records: vec![],
                ms,
                error: if empty { None } else { Some(e.to_string()) },
            })
        }
    }
}

pub async fn lookup(name: &str, types: &[String], server: &Server) -> Res<Vec<Answer>> {
    let r = resolver(server)?;
    let types: Vec<String> = if types.is_empty() {
        vec!["A".into(), "AAAA".into()]
    } else {
        types.to_vec()
    };
    let mut out = Vec::new();
    for t in &types {
        out.push(lookup_with(&r, name, t).await?);
    }
    Ok(out)
}

/// TXT records joined into strings (SPF, DMARC and others are split into 255-byte chunks).
pub async fn txt(r: &TokioResolver, name: &str) -> Vec<String> {
    match r.txt_lookup(format!("{}.", name.trim_end_matches('.'))).await {
        Ok(l) => l
            .iter()
            .map(|t| {
                t.txt_data()
                    .iter()
                    .map(|d| String::from_utf8_lossy(d).into_owned())
                    .collect::<String>()
            })
            .collect(),
        Err(_) => vec![],
    }
}

pub fn reverse_name(ip: IpAddr) -> String {
    match ip {
        IpAddr::V4(v) => {
            let o = v.octets();
            format!("{}.{}.{}.{}.in-addr.arpa.", o[3], o[2], o[1], o[0])
        }
        IpAddr::V6(v) => {
            let hex: String = v.octets().iter().map(|b| format!("{b:02x}")).collect();
            let mut s: Vec<String> = hex.chars().rev().map(|c| c.to_string()).collect();
            s.push("ip6.arpa.".into());
            s.join(".")
        }
    }
}

/// Host name of an address, if it has one.
pub async fn reverse(r: &TokioResolver, ip: IpAddr) -> Option<String> {
    r.reverse_lookup(ip)
        .await
        .ok()?
        .iter()
        .next()
        .map(|n| n.to_string().trim_end_matches('.').to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn reverse_names() {
        assert_eq!(reverse_name("192.0.2.5".parse().unwrap()), "5.2.0.192.in-addr.arpa.");
        assert!(reverse_name("2001:db8::1".parse().unwrap()).ends_with("8.b.d.0.1.0.0.2.ip6.arpa."));
    }
    #[test]
    fn types_parse() {
        for t in TYPES {
            assert!(record_type(t).is_ok(), "{t}");
        }
        assert!(record_type("NOPE").is_err());
    }
    #[test]
    fn server_ip_parse() {
        assert!(resolver(&Server::Ip("192.168.1.1".into())).is_ok());
        assert!(resolver(&Server::Ip("192.168.1.1:5353".into())).is_ok());
        assert!(resolver(&Server::Ip("not-an-ip".into())).is_err());
    }
}
