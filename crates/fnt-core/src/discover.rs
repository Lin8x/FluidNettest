//! Finds the devices on a local network without root: TCP probes (an answer or a refusal both
//! mean a device is there), mDNS/Bonjour, SSDP/UPnP, reverse DNS, and the system ARP table where
//! the OS shares it (not on Android 10+ or iOS).

use crate::{calc, dns, oui, ports, Res};
use futures::stream::{self, StreamExt};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::net::{IpAddr, Ipv4Addr, SocketAddr};
use std::time::Duration;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LocalNet {
    pub interface: String,
    pub address: String,
    pub cidr: String,
}

/// The IPv4 networks this device is on, for the default scan range.
pub fn local_networks() -> Vec<LocalNet> {
    let Ok(ifs) = if_addrs::get_if_addrs() else {
        return vec![];
    };
    ifs.into_iter()
        .filter(|i| !i.is_loopback())
        .filter_map(|i| match i.addr {
            if_addrs::IfAddr::V4(v) => {
                let prefix = u32::from(v.netmask).count_ones() as u8;
                // Very large networks are trimmed to the /24 around this device.
                let prefix = prefix.max(22);
                let net = ipnet::Ipv4Net::new(v.ip, prefix).ok()?.trunc();
                if v.ip.is_link_local() {
                    return None;
                }
                Some(LocalNet {
                    interface: i.name.clone(),
                    address: v.ip.to_string(),
                    cidr: net.to_string(),
                })
            }
            _ => None,
        })
        .collect()
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct Device {
    pub ip: String,
    #[serde(default)]
    pub hostname: String,
    #[serde(default)]
    pub mac: String,
    #[serde(default)]
    pub vendor: String,
    /// Open ports found by the quick probe.
    #[serde(default)]
    pub ports: Vec<u16>,
    /// mDNS service types and SSDP descriptions.
    #[serde(default)]
    pub services: Vec<String>,
    #[serde(default)]
    pub ms: Option<u32>,
    /// How it was found: tcp, mdns, ssdp, arp.
    #[serde(default)]
    pub via: Vec<String>,
    /// A guess at what it is (router, printer, phone, TV...).
    #[serde(default)]
    pub kind: String,
}

const PROBE: &[u16] = &[
    80, 443, 22, 445, 139, 53, 8080, 62078, 5000, 8443, 3389, 9100, 631, 554, 1883, 8009, 7000, 32400,
];

const MDNS_TYPES: &[&str] = &[
    "_http._tcp.local.",
    "_https._tcp.local.",
    "_ssh._tcp.local.",
    "_smb._tcp.local.",
    "_afpovertcp._tcp.local.",
    "_ipp._tcp.local.",
    "_printer._tcp.local.",
    "_pdl-datastream._tcp.local.",
    "_googlecast._tcp.local.",
    "_airplay._tcp.local.",
    "_raop._tcp.local.",
    "_homekit._tcp.local.",
    "_hap._tcp.local.",
    "_spotify-connect._tcp.local.",
    "_device-info._tcp.local.",
    "_workstation._tcp.local.",
    "_companion-link._tcp.local.",
    "_sonos._tcp.local.",
    "_home-assistant._tcp.local.",
    "_matter._tcp.local.",
    "_esphomelib._tcp.local.",
    "_mqtt._tcp.local.",
    "_rfb._tcp.local.",
    "_sftp-ssh._tcp.local.",
    "_daap._tcp.local.",
];

/// Is anything at this address? A refused connection proves a device answered too.
async fn probe(ip: Ipv4Addr, timeout: Duration) -> Option<(Vec<u16>, u32)> {
    let start = std::time::Instant::now();
    let mut open = vec![];
    let mut alive = false;
    let results = stream::iter(PROBE.iter().copied())
        .map(|p| async move {
            match tokio::time::timeout(
                timeout,
                tokio::net::TcpStream::connect(SocketAddr::new(IpAddr::V4(ip), p)),
            )
            .await
            {
                Ok(Ok(_)) => (p, true, true),
                Ok(Err(e)) if e.kind() == std::io::ErrorKind::ConnectionRefused => (p, false, true),
                _ => (p, false, false),
            }
        })
        .buffer_unordered(PROBE.len())
        .collect::<Vec<_>>()
        .await;
    for (p, is_open, answered) in results {
        if is_open {
            open.push(p);
        }
        alive |= answered;
    }
    open.sort_unstable();
    alive.then(|| (open, start.elapsed().as_millis() as u32))
}

async fn mdns(wait: Duration) -> Vec<(String, String, String)> {
    let mut found = vec![];
    let Ok(d) = mdns_sd::ServiceDaemon::new() else {
        return found;
    };
    let mut rxs = vec![];
    for t in MDNS_TYPES {
        if let Ok(rx) = d.browse(t) {
            rxs.push((t.trim_end_matches(".local.").to_string(), rx));
        }
    }
    let deadline = tokio::time::Instant::now() + wait;
    while tokio::time::Instant::now() < deadline {
        let mut any = false;
        for (t, rx) in &rxs {
            while let Ok(ev) = rx.try_recv() {
                any = true;
                if let mdns_sd::ServiceEvent::ServiceResolved(info) = ev {
                    let host = info
                        .get_hostname()
                        .trim_end_matches('.')
                        .trim_end_matches(".local")
                        .to_string();
                    let name = info.get_fullname().split("._").next().unwrap_or("").to_string();
                    for a in info.get_addresses() {
                        if a.is_ipv4() {
                            found.push((
                                a.to_string(),
                                host.clone(),
                                format!("{} ({name})", t.trim_start_matches('_').replace("._tcp", "")),
                            ));
                        }
                    }
                }
            }
        }
        if !any {
            tokio::time::sleep(Duration::from_millis(100)).await;
        }
    }
    let _ = d.shutdown();
    found
}

async fn ssdp(wait: Duration) -> Vec<(String, String)> {
    let mut out = vec![];
    let Ok(sock) = tokio::net::UdpSocket::bind("0.0.0.0:0").await else {
        return out;
    };
    let msg =
        "M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: \"ssdp:discover\"\r\nMX: 2\r\nST: ssdp:all\r\n\r\n";
    for _ in 0..2 {
        let _ = sock.send_to(msg.as_bytes(), "239.255.255.250:1900").await;
    }
    let deadline = tokio::time::Instant::now() + wait;
    let mut buf = vec![0u8; 2048];
    while let Ok(Ok((n, from))) = tokio::time::timeout_at(deadline, sock.recv_from(&mut buf)).await {
        let text = String::from_utf8_lossy(&buf[..n]);
        let server = text
            .lines()
            .find(|l| l.to_ascii_lowercase().starts_with("server:"))
            .map(|l| l[7..].trim().to_string())
            .unwrap_or_default();
        if !server.is_empty() {
            out.push((from.ip().to_string(), format!("UPnP: {server}")));
        }
    }
    out
}

/// IP to MAC pairs from the operating system's neighbour table.
pub fn arp_table() -> BTreeMap<String, String> {
    let mut m = BTreeMap::new();
    #[cfg(target_os = "linux")]
    if let Ok(t) = std::fs::read_to_string("/proc/net/arp") {
        for l in t.lines().skip(1) {
            let f: Vec<&str> = l.split_whitespace().collect();
            if f.len() >= 4 && f[3] != "00:00:00:00:00:00" {
                m.insert(f[0].to_string(), f[3].to_ascii_lowercase());
            }
        }
    }
    #[cfg(any(target_os = "macos", target_os = "windows"))]
    if let Ok(out) = std::process::Command::new("arp").arg("-a").output() {
        for l in String::from_utf8_lossy(&out.stdout).lines() {
            let ip = l
                .split(|c: char| c == '(' || c == ')' || c.is_whitespace())
                .find(|t| t.parse::<Ipv4Addr>().is_ok());
            let mac = l.split_whitespace().find(|t| t.matches([':', '-']).count() == 5);
            if let (Some(ip), Some(mac)) = (ip, mac) {
                let mac = mac.replace('-', ":").to_ascii_lowercase();
                if mac != "ff:ff:ff:ff:ff:ff" {
                    m.insert(ip.to_string(), mac);
                }
            }
        }
    }
    m
}

/// A rough guess at the device type from what was found.
pub fn guess_kind(d: &Device) -> String {
    let all = format!("{} {} {}", d.hostname, d.vendor, d.services.join(" ")).to_ascii_lowercase();
    let has = |p: u16| d.ports.contains(&p);
    let rules: &[(&[&str], &str)] = &[
        (
            &[
                "printer",
                "ipp",
                "pdl-datastream",
                "epson",
                "brother",
                "canon",
                "hewlett",
            ],
            "Printer",
        ),
        (
            &[
                "googlecast",
                "chromecast",
                "roku",
                "airplay",
                "samsung tv",
                "lg electronics",
                "sonos",
                "spotify",
            ],
            "Media / TV",
        ),
        (
            &["iphone", "ipad", "android", "pixel", "galaxy", "companion-link"],
            "Phone or tablet",
        ),
        (
            &[
                "homekit",
                "hap",
                "esphome",
                "matter",
                "tuya",
                "espressif",
                "shelly",
                "home-assistant",
                "mqtt",
            ],
            "Smart home / IoT",
        ),
        (&["synology", "qnap", "truenas", "nas", "afpovertcp"], "NAS"),
        (
            &[
                "ubiquiti", "unifi", "mikrotik", "tp-link", "netgear", "router", "gateway", "fritz", "openwrt",
                "pfsense", "opnsense",
            ],
            "Router or network gear",
        ),
        (&["raspberry"], "Raspberry Pi"),
        (&["proxmox"], "Hypervisor"),
        (&["workstation", "macbook", "imac", "desktop", "laptop"], "Computer"),
    ];
    for (keys, kind) in rules {
        if keys.iter().any(|k| all.contains(k)) {
            return (*kind).into();
        }
    }
    if has(9100) || has(631) {
        return "Printer".into();
    }
    if has(62078) {
        return "Phone or tablet".into();
    }
    if has(3389) || has(445) {
        return "Computer".into();
    }
    if has(53) && (has(80) || has(443)) {
        return "Router or network gear".into();
    }
    if has(22) {
        return "Server".into();
    }
    String::new()
}

#[derive(Debug, Deserialize)]
pub struct Options {
    /// CIDR or ranges. Empty: this device's own networks.
    #[serde(default)]
    pub targets: String,
    #[serde(default = "yes")]
    pub mdns: bool,
    #[serde(default = "yes")]
    pub ssdp: bool,
    #[serde(default = "yes")]
    pub names: bool,
}
fn yes() -> bool {
    true
}

#[derive(Debug, Serialize)]
pub struct Result {
    pub targets: String,
    pub scanned: usize,
    pub devices: Vec<Device>,
}

pub async fn discover(o: Options) -> Res<Result> {
    let targets = if o.targets.trim().is_empty() {
        let nets = local_networks();
        if nets.is_empty() {
            return Err("This device isn't on a local IPv4 network. Enter a range to check.".into());
        }
        nets.iter().map(|n| n.cidr.clone()).collect::<Vec<_>>().join(",")
    } else {
        o.targets.clone()
    };
    let addrs: Vec<Ipv4Addr> = calc::expand_targets(&targets, 4096)?
        .iter()
        .filter_map(|a| a.parse().ok())
        .collect();
    if addrs.is_empty() {
        return Err("Discovery works on IPv4 addresses and ranges.".into());
    }
    let scanned = addrs.len();
    let mdns_task = tokio::spawn(async move {
        if o.mdns {
            mdns(Duration::from_secs(4)).await
        } else {
            vec![]
        }
    });
    let ssdp_task = tokio::spawn(async move {
        if o.ssdp {
            ssdp(Duration::from_secs(3)).await
        } else {
            vec![]
        }
    });
    let found: Vec<(Ipv4Addr, Vec<u16>, u32)> = stream::iter(addrs.clone())
        .map(move |ip| async move { probe(ip, Duration::from_millis(700)).await.map(|(p, ms)| (ip, p, ms)) })
        .buffer_unordered(64)
        .filter_map(|r| async move { r })
        .collect::<Vec<_>>()
        .await;
    let mut devices: BTreeMap<Ipv4Addr, Device> = BTreeMap::new();
    for (ip, p, ms) in found {
        devices.insert(
            ip,
            Device {
                ip: ip.to_string(),
                ports: p,
                ms: Some(ms),
                via: vec!["tcp".into()],
                ..Default::default()
            },
        );
    }
    let in_range = |ip: &Ipv4Addr| addrs.contains(ip);
    for (ip, host, svc) in mdns_task.await.unwrap_or_default() {
        let Ok(a) = ip.parse::<Ipv4Addr>() else { continue };
        if !in_range(&a) {
            continue;
        }
        let d = devices.entry(a).or_insert_with(|| Device {
            ip: ip.clone(),
            ..Default::default()
        });
        if d.hostname.is_empty() {
            d.hostname = host;
        }
        if !d.services.contains(&svc) {
            d.services.push(svc);
        }
        if !d.via.contains(&"mdns".to_string()) {
            d.via.push("mdns".into());
        }
    }
    for (ip, svc) in ssdp_task.await.unwrap_or_default() {
        let Ok(a) = ip.parse::<Ipv4Addr>() else { continue };
        if !in_range(&a) {
            continue;
        }
        let d = devices.entry(a).or_insert_with(|| Device {
            ip: ip.clone(),
            ..Default::default()
        });
        if !d.services.contains(&svc) {
            d.services.push(svc);
        }
        if !d.via.contains(&"ssdp".to_string()) {
            d.via.push("ssdp".into());
        }
    }
    // The ARP table is filled by the probes above, so read it last.
    let arp = arp_table();
    for (ip, mac) in &arp {
        let Ok(a) = ip.parse::<Ipv4Addr>() else { continue };
        if !in_range(&a) {
            continue;
        }
        let d = devices.entry(a).or_insert_with(|| Device {
            ip: ip.clone(),
            via: vec!["arp".into()],
            ..Default::default()
        });
        d.mac = mac.clone();
        d.vendor = oui::vendor(mac).unwrap_or_default();
    }
    if o.names {
        if let Ok(r) = dns::resolver(&dns::Server::System) {
            let r = std::sync::Arc::new(r);
            let names: Vec<(Ipv4Addr, Option<String>)> = stream::iter(
                devices
                    .keys()
                    .copied()
                    .filter(|k| devices[k].hostname.is_empty())
                    .collect::<Vec<_>>(),
            )
            .map(move |ip| {
                let r = r.clone();
                async move {
                    (
                        ip,
                        tokio::time::timeout(Duration::from_secs(2), dns::reverse(&r, IpAddr::V4(ip)))
                            .await
                            .ok()
                            .flatten(),
                    )
                }
            })
            .buffer_unordered(32)
            .collect()
            .await;
            for (ip, n) in names {
                if let (Some(n), Some(d)) = (n, devices.get_mut(&ip)) {
                    d.hostname = n;
                }
            }
        }
    }
    let mut devices: Vec<Device> = devices.into_values().collect();
    for d in &mut devices {
        d.kind = guess_kind(d);
    }
    let _ = ports::COMMON;
    Ok(Result {
        targets,
        scanned,
        devices,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn kinds() {
        let mut d = Device {
            ports: vec![9100],
            ..Default::default()
        };
        assert_eq!(guess_kind(&d), "Printer");
        d = Device {
            vendor: "Raspberry Pi Trading Ltd".into(),
            ..Default::default()
        };
        assert_eq!(guess_kind(&d), "Raspberry Pi");
        d = Device {
            ports: vec![53, 80],
            ..Default::default()
        };
        assert_eq!(guess_kind(&d), "Router or network gear");
    }
    #[tokio::test]
    async fn finds_localhost() {
        let r = discover(Options {
            targets: "127.0.0.1".into(),
            mdns: false,
            ssdp: false,
            names: false,
        })
        .await
        .unwrap();
        // 127.0.0.1 refuses closed ports, which counts as alive.
        assert_eq!(r.devices.len(), 1);
    }
}
