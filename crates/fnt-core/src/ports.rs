//! TCP port and service checks (connect scans), banner grabbing, and TCP ping.
//!
//! A connect scan opens an ordinary TCP connection, so it needs no special rights on any platform.

use crate::Res;
use futures::stream::{self, StreamExt};
use serde::{Deserialize, Serialize};
use std::net::{IpAddr, SocketAddr};
use std::time::{Duration, Instant};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpStream;

/// The ports most worth checking first, roughly by how often they're found open.
pub const COMMON: &[u16] = &[
    21, 22, 23, 25, 53, 80, 81, 88, 110, 111, 135, 139, 143, 161, 389, 443, 445, 465, 514, 515, 548, 554, 587, 631,
    636, 873, 993, 995, 1080, 1194, 1433, 1521, 1723, 1883, 1900, 2049, 2082, 2083, 2181, 2375, 2376, 2379, 3000, 3128,
    3268, 3306, 3389, 3478, 4443, 4789, 5000, 5001, 5060, 5222, 5353, 5432, 5601, 5672, 5900, 5984, 6379, 6443, 6881,
    7001, 8000, 8006, 8008, 8080, 8081, 8086, 8088, 8123, 8200, 8291, 8443, 8448, 8500, 8834, 8880, 8888, 9000, 9001,
    9042, 9090, 9091, 9100, 9200, 9300, 9443, 10000, 10250, 11211, 15672, 25565, 27017, 32400, 51820,
];

pub fn service_name(port: u16) -> &'static str {
    match port {
        21 => "FTP",
        22 => "SSH",
        23 => "Telnet",
        25 => "SMTP",
        53 => "DNS",
        80 => "HTTP",
        81 => "HTTP",
        88 => "Kerberos",
        110 => "POP3",
        111 => "RPC",
        135 => "MS RPC",
        139 => "NetBIOS",
        143 => "IMAP",
        161 => "SNMP",
        389 => "LDAP",
        443 => "HTTPS",
        445 => "SMB",
        465 => "SMTPS",
        514 => "Syslog/RSH",
        515 => "LPD",
        548 => "AFP",
        554 => "RTSP",
        587 => "SMTP submission",
        631 => "IPP",
        636 => "LDAPS",
        873 => "rsync",
        993 => "IMAPS",
        995 => "POP3S",
        1080 => "SOCKS",
        1194 => "OpenVPN",
        1433 => "MS SQL",
        1521 => "Oracle",
        1723 => "PPTP",
        1883 => "MQTT",
        1900 => "UPnP",
        2049 => "NFS",
        2082 | 2083 => "cPanel",
        2181 => "ZooKeeper",
        2375 => "Docker API (no TLS)",
        2376 => "Docker API",
        2379 => "etcd",
        3000 => "Web app",
        3128 => "HTTP proxy",
        3268 => "LDAP GC",
        3306 => "MySQL",
        3389 => "RDP",
        3478 => "STUN",
        4443 => "HTTPS",
        5000 | 5001 => "Web app / Synology",
        5060 => "SIP",
        5222 => "XMPP",
        5353 => "mDNS",
        5432 => "PostgreSQL",
        5601 => "Kibana",
        5672 => "AMQP",
        5900 => "VNC",
        5984 => "CouchDB",
        6379 => "Redis",
        6443 => "Kubernetes API",
        6881 => "BitTorrent",
        7001 => "WebLogic",
        8000 | 8008 | 8080 | 8081 | 8088 | 8880 | 8888 => "HTTP alt",
        8006 => "Proxmox",
        8086 => "InfluxDB",
        8123 => "Home Assistant",
        8200 => "Vault",
        8291 => "MikroTik Winbox",
        8443 | 9443 => "HTTPS alt",
        8448 => "Matrix",
        8500 => "Consul",
        8834 => "Nessus",
        9000 => "Portainer/PHP-FPM",
        9001 => "Tor/Supervisor",
        9042 => "Cassandra",
        9090 => "Prometheus/Cockpit",
        9091 => "Transmission",
        9100 => "Printer/Node exporter",
        9200 | 9300 => "Elasticsearch",
        10000 => "Webmin",
        10250 => "Kubelet",
        11211 => "Memcached",
        15672 => "RabbitMQ",
        25565 => "Minecraft",
        27017 => "MongoDB",
        32400 => "Plex",
        51820 => "WireGuard",
        _ => "",
    }
}

/// Parses `22,80,443`, `1-1024`, `common` or `top100` into a port list.
pub fn parse_ports(spec: &str) -> Res<Vec<u16>> {
    let spec = spec.trim();
    if spec.is_empty() || spec.eq_ignore_ascii_case("common") || spec.eq_ignore_ascii_case("top100") {
        return Ok(COMMON.to_vec());
    }
    let mut out = Vec::new();
    for part in spec.split(',').map(str::trim).filter(|p| !p.is_empty()) {
        if let Some((a, b)) = part.split_once('-') {
            let a: u16 = a.trim().parse().map_err(|_| format!("{part} isn't a port range"))?;
            let b: u16 = b.trim().parse().map_err(|_| format!("{part} isn't a port range"))?;
            if a == 0 || b < a {
                return Err(format!("{part} isn't a port range"));
            }
            out.extend(a..=b);
        } else {
            let p: u16 = part.parse().map_err(|_| format!("{part} isn't a port"))?;
            if p == 0 {
                return Err("Port 0 can't be checked".into());
            }
            out.push(p);
        }
    }
    out.sort_unstable();
    out.dedup();
    Ok(out)
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PortResult {
    pub host: String,
    pub ip: String,
    pub port: u16,
    pub open: bool,
    pub service: String,
    pub ms: u32,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub banner: String,
}

pub async fn resolve(host: &str) -> Res<IpAddr> {
    if let Ok(ip) = host.parse::<IpAddr>() {
        return Ok(ip);
    }
    let mut addrs = tokio::net::lookup_host((host, 0))
        .await
        .map_err(|e| format!("Can't find {host}: {e}"))?;
    addrs
        .next()
        .map(|a| a.ip())
        .ok_or_else(|| format!("{host} has no address"))
}

/// Connects once. Some(ms) when the port accepted the connection.
pub async fn connect(ip: IpAddr, port: u16, timeout: Duration) -> Option<(TcpStream, u32)> {
    let start = Instant::now();
    match tokio::time::timeout(timeout, TcpStream::connect(SocketAddr::new(ip, port))).await {
        Ok(Ok(s)) => Some((s, start.elapsed().as_millis() as u32)),
        _ => None,
    }
}

/// Reads what the service says first (SSH, FTP, SMTP and others greet), or what it answers to a
/// minimal HTTP request.
async fn banner(mut s: TcpStream, port: u16, host: &str) -> String {
    let mut buf = vec![0u8; 512];
    let first = tokio::time::timeout(Duration::from_millis(1200), s.read(&mut buf)).await;
    let n = match first {
        Ok(Ok(n)) if n > 0 => n,
        _ => {
            if matches!(
                port,
                443 | 8443 | 9443 | 4443 | 993 | 995 | 465 | 636 | 2376 | 6443 | 10250
            ) {
                return String::new();
            }
            let req = format!("HEAD / HTTP/1.0\r\nHost: {host}\r\nUser-Agent: FluidNettest\r\n\r\n");
            if s.write_all(req.as_bytes()).await.is_err() {
                return String::new();
            }
            match tokio::time::timeout(Duration::from_millis(1500), s.read(&mut buf)).await {
                Ok(Ok(n)) => n,
                _ => 0,
            }
        }
    };
    clean_banner(&buf[..n])
}

/// The first useful line of a banner, or the HTTP status line plus the Server header.
pub fn clean_banner(raw: &[u8]) -> String {
    let text = String::from_utf8_lossy(raw);
    if text.starts_with("HTTP/") {
        let status = text.lines().next().unwrap_or("").trim();
        let server = text
            .lines()
            .find(|l| l.to_ascii_lowercase().starts_with("server:"))
            .map(|l| l[7..].trim())
            .unwrap_or("");
        return if server.is_empty() {
            status.into()
        } else {
            format!("{status} · {server}")
        };
    }
    text.lines()
        .map(|l| l.chars().filter(|c| !c.is_control()).collect::<String>())
        .find(|l| !l.trim().is_empty())
        .unwrap_or_default()
        .trim()
        .chars()
        .take(160)
        .collect()
}

#[derive(Debug, Clone, Deserialize)]
pub struct ScanOptions {
    /// Host names, addresses, CIDR ranges or IPv4 ranges.
    pub targets: Vec<String>,
    pub ports: String,
    #[serde(default = "default_timeout")]
    pub timeout_ms: u64,
    #[serde(default = "default_parallel")]
    pub parallel: usize,
    #[serde(default = "yes")]
    pub banners: bool,
    /// Report closed ports too (only sensible for short port lists).
    #[serde(default)]
    pub show_closed: bool,
}
fn default_timeout() -> u64 {
    800
}
fn default_parallel() -> usize {
    256
}
fn yes() -> bool {
    true
}

pub const MAX_PROBES: usize = 70_000;

/// A CIDR range (192.168.1.0/24) or IPv4 range (10.0.0.1-20) becomes its addresses; host names
/// (which may contain dashes) and single addresses stay as they are.
pub fn expand_target(t: &str) -> Res<Vec<String>> {
    let t = t.trim();
    let ip_range = t
        .split_once('-')
        .is_some_and(|(a, _)| a.parse::<std::net::Ipv4Addr>().is_ok());
    if t.contains('/') || ip_range {
        crate::calc::expand_targets(t, 4096)
    } else {
        Ok(vec![t.to_string()])
    }
}

/// Checks every port on every target. Results are sorted by host and port.
pub async fn scan(o: ScanOptions) -> Res<Vec<PortResult>> {
    let ports = parse_ports(&o.ports)?;
    let mut targets = Vec::new();
    for t in &o.targets {
        targets.extend(expand_target(t)?);
    }
    let o = ScanOptions { targets, ..o };
    if o.targets.is_empty() {
        return Err("Add a target to check.".into());
    }
    if o.targets.len() * ports.len() > MAX_PROBES {
        return Err(format!(
            "That's more than {MAX_PROBES} checks. Narrow the targets or ports."
        ));
    }
    let timeout = Duration::from_millis(o.timeout_ms.clamp(100, 10_000));
    let mut resolved = Vec::new();
    for t in &o.targets {
        resolved.push((t.clone(), resolve(t).await?));
    }
    let mut jobs: Vec<(String, IpAddr, u16)> = Vec::with_capacity(resolved.len() * ports.len());
    for (h, ip) in &resolved {
        for p in &ports {
            jobs.push((h.clone(), *ip, *p));
        }
    }
    let (banners, show_closed) = (o.banners, o.show_closed);
    let mut results: Vec<PortResult> = stream::iter(jobs)
        .map(move |(host, ip, port)| async move {
            match connect(ip, port, timeout).await {
                Some((s, ms)) => {
                    let banner = if banners {
                        banner(s, port, &host).await
                    } else {
                        String::new()
                    };
                    Some(PortResult {
                        host,
                        ip: ip.to_string(),
                        port,
                        open: true,
                        service: service_name(port).into(),
                        ms,
                        banner,
                    })
                }
                None if show_closed => Some(PortResult {
                    host,
                    ip: ip.to_string(),
                    port,
                    open: false,
                    service: service_name(port).into(),
                    ms: 0,
                    banner: String::new(),
                }),
                None => None,
            }
        })
        .buffer_unordered(o.parallel.clamp(1, 1024))
        .filter_map(|r| async move { r })
        .collect::<Vec<_>>()
        .await;
    results.sort_by(|a, b| (a.host.as_str(), a.port).cmp(&(b.host.as_str(), b.port)));
    Ok(results)
}

#[derive(Debug, Serialize)]
pub struct Ping {
    pub host: String,
    pub ip: String,
    pub port: u16,
    pub times: Vec<Option<u32>>,
    pub sent: u32,
    pub received: u32,
    pub min: Option<u32>,
    pub avg: Option<u32>,
    pub max: Option<u32>,
}

/// TCP ping: times how long the connection handshake takes. Works everywhere, unlike ICMP.
pub async fn tcp_ping(host: &str, port: Option<u16>, count: u32) -> Res<Ping> {
    let ip = resolve(host).await?;
    let port = port.unwrap_or(443);
    let mut times = Vec::new();
    for i in 0..count.clamp(1, 50) {
        if i > 0 {
            tokio::time::sleep(Duration::from_millis(400)).await;
        }
        times.push(connect(ip, port, Duration::from_secs(3)).await.map(|(_, ms)| ms.max(1)));
    }
    let ok: Vec<u32> = times.iter().flatten().copied().collect();
    Ok(Ping {
        host: host.into(),
        ip: ip.to_string(),
        port,
        sent: times.len() as u32,
        received: ok.len() as u32,
        min: ok.iter().min().copied(),
        max: ok.iter().max().copied(),
        avg: if ok.is_empty() {
            None
        } else {
            Some(ok.iter().sum::<u32>() / ok.len() as u32)
        },
        times,
    })
}

/// Raw banner of one port, for the service view.
pub async fn grab(host: &str, port: u16) -> Res<String> {
    let ip = resolve(host).await?;
    let (s, _) = connect(ip, port, Duration::from_secs(3))
        .await
        .ok_or_else(|| format!("{host}:{port} didn't accept the connection"))?;
    Ok(banner(s, port, host).await)
}

#[cfg(test)]
mod tests {
    #[test]
    fn expands_ranges_not_names() {
        assert_eq!(super::expand_target("my-nas.lan").unwrap(), vec!["my-nas.lan"]);
        assert_eq!(super::expand_target("10.0.0.1-3").unwrap().len(), 3);
        assert_eq!(super::expand_target("192.168.1.0/30").unwrap().len(), 2);
    }

    use super::*;

    #[test]
    fn port_specs() {
        assert_eq!(parse_ports("22, 80,443,80").unwrap(), vec![22, 80, 443]);
        assert_eq!(parse_ports("1-3").unwrap(), vec![1, 2, 3]);
        assert_eq!(parse_ports("").unwrap().len(), COMMON.len());
        assert!(parse_ports("0").is_err());
        assert!(parse_ports("9-2").is_err());
    }

    #[test]
    fn banners() {
        assert_eq!(clean_banner(b"SSH-2.0-OpenSSH_9.6\r\n"), "SSH-2.0-OpenSSH_9.6");
        assert_eq!(
            clean_banner(b"HTTP/1.1 200 OK\r\nServer: nginx/1.25\r\n\r\n"),
            "HTTP/1.1 200 OK · nginx/1.25"
        );
    }

    #[tokio::test]
    async fn finds_open_port_and_banner() {
        let l = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let port = l.local_addr().unwrap().port();
        tokio::spawn(async move {
            loop {
                let (mut s, _) = l.accept().await.unwrap();
                let _ = s.write_all(b"220 test ftp ready\r\n").await;
            }
        });
        let r = scan(ScanOptions {
            targets: vec!["127.0.0.1".into()],
            ports: port.to_string(),
            timeout_ms: 500,
            parallel: 8,
            banners: true,
            show_closed: false,
        })
        .await
        .unwrap();
        assert_eq!(r.len(), 1);
        assert!(r[0].open);
        assert_eq!(r[0].banner, "220 test ftp ready");
        let p = tcp_ping("127.0.0.1", Some(port), 2).await.unwrap();
        assert_eq!(p.received, 2);
    }
}
