//! "My network": this device's addresses, default gateway, DNS servers and public address, for
//! the app's first screen. Everything here is read from the operating system without root; the
//! public address is the one exception and asks Cloudflare's trace endpoint (only when called).
//!
//! On Android 10+ the kernel's routing table and resolv.conf are hidden from apps, so the gateway
//! and DNS servers come from Android's ConnectivityManager instead (the app's fnt-native plugin)
//! and are merged in by the Tauri side.

use crate::Res;
use serde::{Deserialize, Serialize};
use std::net::{IpAddr, Ipv4Addr, SocketAddr, UdpSocket};
use std::time::Duration;

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct Interface {
    pub name: String,
    /// wifi, ethernet, cellular, vpn or other: a guess from the name where the OS doesn't say.
    pub kind: String,
    #[serde(default)]
    pub ipv4: Vec<String>,
    /// IPv4 networks in CIDR form, matching `ipv4`.
    #[serde(default)]
    pub cidr: Vec<String>,
    #[serde(default)]
    pub ipv6: Vec<String>,
    #[serde(default)]
    pub mac: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct NetworkInfo {
    /// The interface that carries traffic to the internet, if any.
    pub primary: String,
    /// This device's address on that interface.
    pub local_ip: String,
    /// Its network, e.g. 192.168.1.0/24.
    pub cidr: String,
    pub gateway: String,
    /// The gateway's MAC address, where the system shares it. Tells two networks with the same
    /// addresses apart.
    #[serde(default)]
    pub gateway_mac: String,
    #[serde(default)]
    pub dns: Vec<String>,
    /// Private DNS / DNS over TLS host name (Android).
    #[serde(default)]
    pub private_dns: String,
    /// Wi-Fi network name, where the OS shares it.
    #[serde(default)]
    pub ssid: String,
    /// wifi, ethernet, cellular, vpn or other.
    pub kind: String,
    pub interfaces: Vec<Interface>,
    /// Hostname of this device.
    #[serde(default)]
    pub hostname: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct PublicIp {
    pub ip: String,
    /// Country code as Cloudflare sees it.
    #[serde(default)]
    pub country: String,
    /// Cloudflare data centre that answered (rough location).
    #[serde(default)]
    pub colo: String,
}

pub fn kind_of(name: &str) -> &'static str {
    let n = name.to_ascii_lowercase();
    let starts = |p: &[&str]| p.iter().any(|x| n.starts_with(x));
    if starts(&["wlan", "wl", "wifi", "ath", "ra", "wi-fi", "wireless"])
        || n.contains("wi-fi")
        || n.contains("wireless")
    {
        "wifi"
    } else if starts(&[
        "tun",
        "tap",
        "utun",
        "wg",
        "ppp",
        "ipsec",
        "tailscale",
        "zt",
        "nordlynx",
        "proton",
    ]) {
        "vpn"
    } else if starts(&["rmnet", "ccmni", "pdp", "wwan", "usb"]) {
        "cellular"
    } else if starts(&["eth", "en", "eno", "enp", "ens", "em", "ethernet"]) || n.contains("ethernet") {
        // macOS calls Wi-Fi en0 on laptops; the UI says "Wi-Fi or Ethernet" for en*.
        if n.starts_with("en")
            && !n.starts_with("eno")
            && !n.starts_with("enp")
            && !n.starts_with("ens")
            && cfg!(target_os = "macos")
        {
            "wifi"
        } else {
            "ethernet"
        }
    } else {
        "other"
    }
}

/// The local address the OS would use to reach the internet. A connected UDP socket sends
/// nothing; it only asks the routing table.
fn primary_ip() -> Option<IpAddr> {
    let s = UdpSocket::bind(SocketAddr::from((Ipv4Addr::UNSPECIFIED, 0))).ok()?;
    s.connect(SocketAddr::from(([1, 1, 1, 1], 53))).ok()?;
    s.local_addr().ok().map(|a| a.ip()).filter(|ip| !ip.is_unspecified())
}

pub fn interfaces() -> Vec<Interface> {
    let Ok(ifs) = if_addrs::get_if_addrs() else {
        return vec![];
    };
    let mut out: Vec<Interface> = vec![];
    for i in ifs.into_iter().filter(|i| !i.is_loopback()) {
        let idx = match out.iter().position(|x| x.name == i.name) {
            Some(p) => p,
            None => {
                out.push(Interface {
                    name: i.name.clone(),
                    kind: kind_of(&i.name).into(),
                    mac: mac_of(&i.name),
                    ..Default::default()
                });
                out.len() - 1
            }
        };
        let e = &mut out[idx];
        match i.addr {
            if_addrs::IfAddr::V4(v) => {
                if v.ip.is_link_local() {
                    continue;
                }
                let prefix = u32::from(v.netmask).count_ones() as u8;
                e.ipv4.push(v.ip.to_string());
                if let Ok(n) = ipnet::Ipv4Net::new(v.ip, prefix) {
                    e.cidr.push(n.trunc().to_string());
                }
            }
            if_addrs::IfAddr::V6(v) => {
                // Link-local fe80:: addresses are noise here.
                if (v.ip.segments()[0] & 0xffc0) != 0xfe80 {
                    e.ipv6.push(v.ip.to_string());
                }
            }
        }
    }
    out.retain(|i| !i.ipv4.is_empty() || !i.ipv6.is_empty());
    out
}

#[cfg(target_os = "linux")]
fn mac_of(name: &str) -> String {
    std::fs::read_to_string(format!("/sys/class/net/{name}/address"))
        .map(|s| s.trim().to_string())
        .ok()
        .filter(|m| m != "00:00:00:00:00:00")
        .unwrap_or_default()
}
#[cfg(not(target_os = "linux"))]
fn mac_of(_name: &str) -> String {
    String::new()
}

/// Parses /proc/net/route: the default route's gateway (little-endian hex) and interface.
pub fn parse_proc_route(text: &str) -> Option<(String, String)> {
    for line in text.lines().skip(1) {
        let f: Vec<&str> = line.split_whitespace().collect();
        if f.len() < 8 || f[1] != "00000000" || f[7] != "00000000" {
            continue;
        }
        let g = u32::from_str_radix(f[2], 16).ok()?;
        if g == 0 {
            continue;
        }
        return Some((f[0].to_string(), Ipv4Addr::from(g.to_le_bytes()).to_string()));
    }
    None
}

/// Parses `route -n get default` (macOS, BSD).
pub fn parse_bsd_route(text: &str) -> Option<(String, String)> {
    let mut gw = None;
    let mut iface = String::new();
    for l in text.lines() {
        let l = l.trim();
        if let Some(v) = l.strip_prefix("gateway:") {
            gw = Some(v.trim().to_string());
        } else if let Some(v) = l.strip_prefix("interface:") {
            iface = v.trim().to_string();
        }
    }
    gw.map(|g| (iface, g))
}

/// Parses `route print -4 0.0.0.0` (Windows): the default route with the lowest metric.
pub fn parse_windows_route(text: &str) -> Option<(String, String)> {
    let mut best: Option<(u32, String, String)> = None;
    for l in text.lines() {
        let f: Vec<&str> = l.split_whitespace().collect();
        if f.len() >= 5 && f[0] == "0.0.0.0" && f[1] == "0.0.0.0" && f[2].parse::<Ipv4Addr>().is_ok() {
            let metric = f[4].parse().unwrap_or(u32::MAX);
            if best.as_ref().is_none_or(|b| metric < b.0) {
                best = Some((metric, f[3].to_string(), f[2].to_string()));
            }
        }
    }
    best.map(|(_, local, gw)| (local, gw))
}

/// Runs a system command and returns what it printed, if it succeeded.
pub(crate) fn command(cmd: &str, args: &[&str]) -> Option<String> {
    let mut c = std::process::Command::new(cmd);
    c.args(args);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        c.creation_flags(0x0800_0000); // CREATE_NO_WINDOW: no console flashing up
    }
    let out = c.output().ok()?;
    out.status
        .success()
        .then(|| String::from_utf8_lossy(&out.stdout).into_owned())
}

/// The default gateway, and the interface (or, on Windows, the local address) it is reached by.
fn gateway() -> Option<(String, String)> {
    if cfg!(any(target_os = "linux", target_os = "android")) {
        return std::fs::read_to_string("/proc/net/route")
            .ok()
            .and_then(|t| parse_proc_route(&t));
    }
    if cfg!(any(target_os = "macos", target_os = "freebsd", target_os = "openbsd")) {
        return command("route", &["-n", "get", "default"]).and_then(|t| parse_bsd_route(&t));
    }
    if cfg!(windows) {
        return command("route", &["print", "-4", "0.0.0.0"]).and_then(|t| parse_windows_route(&t));
    }
    None
}

fn dns_servers() -> Vec<String> {
    #[cfg(not(target_os = "android"))]
    {
        if let Ok((conf, _)) = hickory_resolver::system_conf::read_system_conf() {
            let mut v: Vec<String> = vec![];
            for ns in conf.name_servers() {
                let ip = ns.socket_addr.ip().to_string();
                if !v.contains(&ip) {
                    v.push(ip);
                }
            }
            return v;
        }
    }
    vec![]
}

fn hostname() -> String {
    if cfg!(windows) {
        return std::env::var("COMPUTERNAME").unwrap_or_default();
    }
    std::fs::read_to_string("/etc/hostname")
        .ok()
        .or_else(|| command("hostname", &[]))
        .map(|s| s.trim().to_string())
        .unwrap_or_default()
}

/// This device's network: addresses, gateway, DNS. Reads only; sends nothing.
pub fn info() -> NetworkInfo {
    let interfaces = interfaces();
    let primary_ip = primary_ip();
    let gw = gateway();
    let mut n = NetworkInfo {
        interfaces,
        dns: dns_servers(),
        hostname: hostname(),
        ..Default::default()
    };
    if let Some(IpAddr::V4(ip)) = primary_ip {
        n.local_ip = ip.to_string();
    }
    // The primary interface: the one holding the primary address, else the gateway's.
    let by_ip = n
        .interfaces
        .iter()
        .find(|i| !n.local_ip.is_empty() && i.ipv4.contains(&n.local_ip));
    let by_gw = gw
        .as_ref()
        .and_then(|(ifc, _)| n.interfaces.iter().find(|i| &i.name == ifc || i.ipv4.contains(ifc)));
    if let Some(i) = by_ip
        .or(by_gw)
        .or_else(|| n.interfaces.iter().find(|i| !i.ipv4.is_empty()))
    {
        n.primary = i.name.clone();
        n.kind = i.kind.clone();
        if n.local_ip.is_empty() {
            n.local_ip = i.ipv4.first().cloned().unwrap_or_default();
        }
        if let Some(pos) = i.ipv4.iter().position(|a| a == &n.local_ip) {
            n.cidr = i.cidr.get(pos).cloned().unwrap_or_default();
        }
    }
    if let Some((_, g)) = gw {
        n.gateway = g;
        n.gateway_mac = crate::discover::arp_table().remove(&n.gateway).unwrap_or_default();
    }
    n
}

/// This network's public IPv4 address, as Cloudflare sees it.
pub async fn public_ip() -> Res<PublicIp> {
    let c = reqwest::Client::builder()
        .timeout(Duration::from_secs(6))
        .build()
        .map_err(|e| e.to_string())?;
    let mut last = String::new();
    for url in ["https://1.1.1.1/cdn-cgi/trace", "https://1.0.0.1/cdn-cgi/trace"] {
        match c.get(url).send().await {
            Ok(r) => match r.text().await {
                Ok(t) => {
                    let p = parse_trace(&t);
                    if !p.ip.is_empty() {
                        return Ok(p);
                    }
                    last = "Unexpected answer".into();
                }
                Err(e) => last = e.to_string(),
            },
            Err(e) => last = e.to_string(),
        }
    }
    Err(format!("Couldn't look up the public address: {last}"))
}

pub fn parse_trace(t: &str) -> PublicIp {
    let mut p = PublicIp::default();
    for l in t.lines() {
        if let Some((k, v)) = l.split_once('=') {
            match k {
                "ip" => p.ip = v.trim().into(),
                "loc" => p.country = v.trim().into(),
                "colo" => p.colo = v.trim().into(),
                _ => {}
            }
        }
    }
    p
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn proc_route() {
        let t = "Iface\tDestination\tGateway \tFlags\tRefCnt\tUse\tMetric\tMask\t\tMTU\tWindow\tIRTT\n\
                 wlan0\t0001A8C0\t00000000\t0001\t0\t0\t600\t00FFFFFF\t0\t0\t0\n\
                 wlan0\t00000000\t0101A8C0\t0003\t0\t0\t600\t00000000\t0\t0\t0\n";
        assert_eq!(parse_proc_route(t), Some(("wlan0".into(), "192.168.1.1".into())));
    }

    #[test]
    fn bsd_route() {
        let t = "   route to: default\ndestination: default\n       mask: default\n    gateway: 10.0.0.1\n  interface: en0\n";
        assert_eq!(parse_bsd_route(t), Some(("en0".into(), "10.0.0.1".into())));
    }

    #[test]
    fn windows_route() {
        let t = "IPv4 Route Table\n===\nActive Routes:\nNetwork Destination        Netmask          Gateway       Interface  Metric\n          0.0.0.0          0.0.0.0      192.168.0.1    192.168.0.42     35\n          0.0.0.0          0.0.0.0         10.8.0.1       10.8.0.5     5\n";
        assert_eq!(parse_windows_route(t), Some(("10.8.0.5".into(), "10.8.0.1".into())));
    }

    #[test]
    fn trace() {
        let p = parse_trace("fl=1\nh=1.1.1.1\nip=203.0.113.9\nts=1\ncolo=FRA\nloc=DE\n");
        assert_eq!(
            (p.ip.as_str(), p.country.as_str(), p.colo.as_str()),
            ("203.0.113.9", "DE", "FRA")
        );
    }

    #[test]
    fn kinds() {
        assert_eq!(kind_of("wlan0"), "wifi");
        assert_eq!(kind_of("rmnet_data0"), "cellular");
        assert_eq!(kind_of("tun0"), "vpn");
        assert_eq!(kind_of("eth0"), "ethernet");
    }

    #[test]
    fn info_runs() {
        let n = info();
        // A CI box has at least one non-loopback interface; this only checks it doesn't panic.
        let _ = serde_json::to_string(&n).unwrap();
    }
}
