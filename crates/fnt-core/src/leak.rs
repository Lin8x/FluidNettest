//! VPN and DNS leak test: does traffic, or the names you look up, leave by another way than the
//! VPN? Compares who your public address belongs to with who answers your DNS lookups, over IPv4
//! and IPv6.

use crate::{Check, Res, Severity};
use serde::Serialize;
use std::time::Duration;

#[derive(Debug, Clone, Default, Serialize, PartialEq)]
pub struct Seen {
    pub ip: String,
    /// The network that owns the address (from RDAP).
    pub owner: String,
    pub country: String,
}

#[derive(Debug, Clone, Default, Serialize)]
pub struct Leak {
    /// A VPN interface is up on this device.
    pub vpn: Option<String>,
    pub ipv4: Option<Seen>,
    pub ipv6: Option<Seen>,
    /// The resolvers that answered this device's lookups, as the internet sees them.
    pub resolvers: Vec<Seen>,
    pub checks: Vec<Check>,
}

async fn owner(ip: &str) -> Seen {
    let mut s = Seen {
        ip: ip.to_string(),
        ..Default::default()
    };
    if let Ok(r) = tokio::time::timeout(Duration::from_secs(10), crate::rdap::lookup(ip))
        .await
        .unwrap_or(Err(String::new()))
    {
        s.owner = r
            .entities
            .iter()
            .find(|(role, _)| role.contains("registrant"))
            .map(|(_, n)| n.clone())
            .filter(|n| !n.is_empty())
            .unwrap_or_else(|| {
                if r.name.is_empty() {
                    r.handle.clone()
                } else {
                    r.name.clone()
                }
            });
        s.country = r.country.clone();
    }
    s
}

async fn trace_ip(url: &str) -> Option<String> {
    let c = reqwest::Client::builder()
        .timeout(Duration::from_secs(5))
        .build()
        .ok()?;
    let t = c.get(url).send().await.ok()?.text().await.ok()?;
    let p = crate::netinfo::parse_trace(&t);
    (!p.ip.is_empty()).then_some(p.ip)
}

/// The resolvers' own addresses: special names that answer with the address that asked them.
async fn resolvers() -> Vec<String> {
    let sys = crate::dns::Server::System;
    let mut out = Vec::new();
    for (name, kind) in [
        ("whoami.akamai.net", "A"),
        ("o-o.myaddr.l.google.com", "TXT"),
        ("whoami.ds.akahelp.net", "TXT"),
    ] {
        if let Ok(list) = crate::dns::lookup(name, &[kind.to_string()], &sys).await {
            for a in list {
                for r in a.records {
                    // TXT answers look like "ns" "1.2.3.4" or "edns0-client-subnet 1.2.3.0/24".
                    for w in r.data.split(|c: char| c == '"' || c.is_whitespace()) {
                        if w.parse::<std::net::IpAddr>().is_ok() && !out.contains(&w.to_string()) {
                            out.push(w.to_string());
                        }
                    }
                }
            }
        }
    }
    out
}

/// Decides from what was seen. Separate from the network calls, so it can be tested.
pub fn judge(l: &Leak) -> Vec<Check> {
    let mut c = Vec::new();
    let pub_owner = l
        .ipv4
        .as_ref()
        .or(l.ipv6.as_ref())
        .map(|s| s.owner.to_lowercase())
        .unwrap_or_default();
    let other_dns: Vec<&Seen> = l
        .resolvers
        .iter()
        .filter(|r| !r.owner.is_empty() && !pub_owner.is_empty() && r.owner.to_lowercase() != pub_owner)
        .collect();
    let mismatch_v6 = match (&l.ipv4, &l.ipv6) {
        (Some(a), Some(b)) => {
            !a.owner.is_empty() && !b.owner.is_empty() && a.owner.to_lowercase() != b.owner.to_lowercase()
        }
        _ => false,
    };
    if l.vpn.is_some() {
        if mismatch_v6 {
            c.push(Check {
                id: "leak.ipv6".into(),
                title: "IPv6 traffic leaves outside the VPN".into(),
                severity: Severity::High,
                detail: format!(
                    "IPv4 goes out through {} but IPv6 through {}.",
                    l.ipv4.as_ref().map(|s| s.owner.as_str()).unwrap_or("?"),
                    l.ipv6.as_ref().map(|s| s.owner.as_str()).unwrap_or("?")
                ),
                fix: "Turn on the VPN's IPv6 support or its kill switch, or turn IPv6 off on this network.".into(),
            });
        }
        if !other_dns.is_empty() {
            c.push(Check {
                id: "leak.dns".into(),
                title: "DNS lookups leave outside the VPN".into(),
                severity: Severity::Medium,
                detail: format!(
                    "Your traffic leaves through {pub_owner}, but lookups are answered by {}.",
                    other_dns
                        .iter()
                        .map(|r| format!("{} ({})", r.owner, r.ip))
                        .collect::<Vec<_>>()
                        .join(", ")
                ),
                fix: "Use the VPN's own DNS servers, or turn on its DNS leak protection.".into(),
            });
        }
        if c.is_empty() {
            c.push(Check {
                id: "leak.none".into(),
                title: "No leaks found".into(),
                severity: Severity::Pass,
                detail: "Traffic and DNS lookups both leave through the VPN.".into(),
                fix: String::new(),
            });
        }
    } else {
        c.push(Check {
            id: "leak.novpn".into(),
            title: "No VPN is on".into(),
            severity: Severity::Info,
            detail: format!(
                "Traffic leaves through {}{}. Turn your VPN on and run the test again to check it.",
                if pub_owner.is_empty() {
                    "your provider"
                } else {
                    &pub_owner
                },
                if other_dns.is_empty() {
                    String::new()
                } else {
                    format!(
                        ", and lookups are answered by {}",
                        other_dns
                            .iter()
                            .map(|r| r.owner.as_str())
                            .collect::<Vec<_>>()
                            .join(", ")
                    )
                }
            ),
            fix: String::new(),
        });
    }
    c
}

pub async fn test() -> Res<Leak> {
    let vpn = crate::netinfo::interfaces()
        .into_iter()
        .find(|i| i.kind == "vpn" && (!i.ipv4.is_empty() || !i.ipv6.is_empty()))
        .map(|i| i.name);
    let (v4, v6, dns) = tokio::join!(
        trace_ip("https://1.1.1.1/cdn-cgi/trace"),
        trace_ip("https://[2606:4700:4700::1111]/cdn-cgi/trace"),
        resolvers()
    );
    if v4.is_none() && v6.is_none() {
        return Err("Couldn't reach the internet to run the test.".into());
    }
    let mut l = Leak {
        vpn,
        ..Default::default()
    };
    if let Some(ip) = v4 {
        l.ipv4 = Some(owner(&ip).await);
    }
    if let Some(ip) = v6 {
        l.ipv6 = Some(owner(&ip).await);
    }
    for ip in dns.iter().take(4) {
        l.resolvers.push(owner(ip).await);
    }
    l.checks = judge(&l);
    Ok(l)
}

#[cfg(test)]
mod tests {
    use super::*;
    fn s(ip: &str, o: &str) -> Seen {
        Seen {
            ip: ip.into(),
            owner: o.into(),
            country: String::new(),
        }
    }

    #[test]
    fn verdicts() {
        let mut l = Leak {
            vpn: Some("wg0".into()),
            ipv4: Some(s("198.51.100.7", "Lantern VPN")),
            resolvers: vec![s("198.51.100.53", "Lantern VPN")],
            ..Default::default()
        };
        assert_eq!(judge(&l)[0].id, "leak.none");
        l.resolvers.push(s("203.0.113.9", "Riverside Broadband"));
        l.ipv6 = Some(s("2001:db8::1", "Riverside Broadband"));
        let ids: Vec<_> = judge(&l).into_iter().map(|c| c.id).collect();
        assert_eq!(ids, vec!["leak.ipv6", "leak.dns"]);
        l.vpn = None;
        assert_eq!(judge(&l)[0].id, "leak.novpn");
    }
}
