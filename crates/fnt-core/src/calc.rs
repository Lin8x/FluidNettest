//! Subnet calculator for IPv4 and IPv6.

use crate::Res;
use ipnet::IpNet;
use serde::Serialize;
use std::net::IpAddr;

#[derive(Debug, Serialize, PartialEq)]
pub struct Subnet {
    pub input: String,
    pub version: u8,
    pub network: String,
    pub prefix: u8,
    pub netmask: String,
    pub wildcard: String,
    pub broadcast: Option<String>,
    pub first_host: String,
    pub last_host: String,
    /// Usable host addresses, as text because IPv6 counts overflow every integer type JavaScript has.
    pub hosts: String,
    pub kind: String,
}

/// Parses `10.0.0.7/24`, `10.0.0.7 255.255.255.0`, `2001:db8::1/64` or a bare address.
pub fn subnet(input: &str) -> Res<Subnet> {
    let s = input.trim();
    let net: IpNet = if let Some((a, m)) = s.split_once(char::is_whitespace) {
        let addr: IpAddr = a.parse().map_err(|_| format!("{a} isn't an IP address"))?;
        let mask: IpAddr = m.trim().parse().map_err(|_| format!("{m} isn't a netmask"))?;
        IpNet::with_netmask(addr, mask).map_err(|_| format!("{m} isn't a valid netmask"))?
    } else if s.contains('/') {
        s.parse().map_err(|_| format!("{s} isn't a valid CIDR range"))?
    } else {
        let addr: IpAddr = s.parse().map_err(|_| format!("{s} isn't an IP address"))?;
        IpNet::from(addr)
    };
    let (version, bits) = match net {
        IpNet::V4(_) => (4u8, 32u32),
        IpNet::V6(_) => (6u8, 128u32),
    };
    let prefix = net.prefix_len();
    let host_bits = bits - prefix as u32;
    let total: u128 = if host_bits >= 128 {
        u128::MAX
    } else {
        1u128 << host_bits
    };
    let (first, last, hosts, broadcast) = match net {
        IpNet::V4(n) => {
            let (first, last, hosts) = match prefix {
                32 => (n.network(), n.network(), 1u128),
                31 => (n.network(), n.broadcast(), 2),
                _ => (
                    std::net::Ipv4Addr::from(u32::from(n.network()) + 1),
                    std::net::Ipv4Addr::from(u32::from(n.broadcast()) - 1),
                    total - 2,
                ),
            };
            (
                first.to_string(),
                last.to_string(),
                hosts,
                Some(n.broadcast().to_string()),
            )
        }
        IpNet::V6(n) => (n.network().to_string(), n.broadcast().to_string(), total, None),
    };
    Ok(Subnet {
        input: s.into(),
        version,
        network: net.network().to_string(),
        prefix,
        netmask: net.netmask().to_string(),
        wildcard: net.hostmask().to_string(),
        broadcast,
        first_host: first,
        last_host: last,
        hosts: hosts.to_string(),
        kind: kind(net.addr()),
    })
}

/// What kind of address range this is (private, loopback, documentation and so on).
pub fn kind(a: IpAddr) -> String {
    match a {
        IpAddr::V4(v) => {
            let o = v.octets();
            if v.is_loopback() {
                "Loopback"
            } else if v.is_private() {
                "Private (RFC 1918)"
            } else if v.is_link_local() {
                "Link-local"
            } else if o[0] == 100 && (64..128).contains(&o[1]) {
                "Carrier-grade NAT (RFC 6598)"
            } else if v.is_multicast() {
                "Multicast"
            } else if v.is_documentation() {
                "Documentation"
            } else if v.is_broadcast() {
                "Broadcast"
            } else if v.is_unspecified() {
                "Unspecified"
            } else {
                "Public"
            }
        }
        IpAddr::V6(v) => {
            let s = v.segments();
            if v.is_loopback() {
                "Loopback"
            } else if v.is_unspecified() {
                "Unspecified"
            } else if v.is_multicast() {
                "Multicast"
            } else if s[0] & 0xfe00 == 0xfc00 {
                "Unique local (private)"
            } else if s[0] & 0xffc0 == 0xfe80 {
                "Link-local"
            } else if s[0] == 0x2001 && s[1] == 0x0db8 {
                "Documentation"
            } else {
                "Global unicast"
            }
        }
    }
    .into()
}

/// Expands a target list (`10.0.0.0/30, 10.0.0.9, host.lan`) into addresses or names, capped.
pub fn expand_targets(input: &str, cap: usize) -> Res<Vec<String>> {
    let mut out = Vec::new();
    for t in input
        .split(|c: char| c == ',' || c.is_whitespace())
        .filter(|t| !t.is_empty())
    {
        if let Some((a, b)) = t.split_once('-').filter(|_| !t.contains('/') && !t.contains(':')) {
            // 10.0.0.1-20 or 10.0.0.1-10.0.0.20
            let start: std::net::Ipv4Addr = a.parse().map_err(|_| format!("{t} isn't a valid range"))?;
            let end: std::net::Ipv4Addr = if b.contains('.') {
                b.parse().map_err(|_| format!("{t} isn't a valid range"))?
            } else {
                let mut o = start.octets();
                o[3] = b.parse().map_err(|_| format!("{t} isn't a valid range"))?;
                o.into()
            };
            let (s, e) = (u32::from(start), u32::from(end));
            if e < s {
                return Err(format!("{t}: the range ends before it starts"));
            }
            for i in s..=e {
                out.push(std::net::Ipv4Addr::from(i).to_string());
                if out.len() > cap {
                    return Err(format!("More than {cap} targets. Use a smaller range."));
                }
            }
        } else if t.contains('/') {
            let net: IpNet = t.parse().map_err(|_| format!("{t} isn't a valid CIDR range"))?;
            let hosts: Box<dyn Iterator<Item = IpAddr>> = match net {
                IpNet::V4(n) if n.prefix_len() < 31 => Box::new(n.hosts().map(IpAddr::V4)),
                _ => Box::new(net.hosts()),
            };
            for h in hosts {
                out.push(h.to_string());
                if out.len() > cap {
                    return Err(format!("More than {cap} targets. Use a smaller range."));
                }
            }
        } else {
            out.push(t.to_string());
        }
    }
    if out.len() > cap {
        return Err(format!("More than {cap} targets. Use a smaller range."));
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ipv4_slash24() {
        let s = subnet("192.168.1.77/24").unwrap();
        assert_eq!(s.network, "192.168.1.0");
        assert_eq!(s.netmask, "255.255.255.0");
        assert_eq!(s.broadcast.as_deref(), Some("192.168.1.255"));
        assert_eq!(s.first_host, "192.168.1.1");
        assert_eq!(s.last_host, "192.168.1.254");
        assert_eq!(s.hosts, "254");
        assert_eq!(s.kind, "Private (RFC 1918)");
    }

    #[test]
    fn netmask_form_and_point_to_point() {
        assert_eq!(subnet("10.1.2.3 255.255.252.0").unwrap().network, "10.1.0.0");
        let p = subnet("203.0.113.4/31").unwrap();
        assert_eq!((p.hosts.as_str(), p.first_host.as_str()), ("2", "203.0.113.4"));
        assert_eq!(subnet("8.8.8.8").unwrap().hosts, "1");
    }

    #[test]
    fn ipv6() {
        let s = subnet("2001:db8::1/64").unwrap();
        assert_eq!(s.network, "2001:db8::");
        assert_eq!(s.hosts, "18446744073709551616");
        assert_eq!(s.kind, "Documentation");
        assert!(subnet("nonsense").is_err());
    }

    #[test]
    fn targets() {
        assert_eq!(
            expand_targets("10.0.0.0/30", 100).unwrap(),
            vec!["10.0.0.1", "10.0.0.2"]
        );
        assert_eq!(
            expand_targets("10.0.0.5-7, a.lan", 100).unwrap(),
            vec!["10.0.0.5", "10.0.0.6", "10.0.0.7", "a.lan"]
        );
        assert!(expand_targets("10.0.0.0/16", 1024).is_err());
    }
}
