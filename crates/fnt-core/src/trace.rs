//! Traceroute: every hop to a host, with its round-trip times and loss. No root on any platform.
//!
//! - Linux and Android: UDP probes with a rising TTL, and the routers' ICMP answers read back
//!   from the socket's error queue (IP_RECVERR), which ordinary apps may do.
//! - macOS and iOS: ICMP echo over the datagram ICMP socket the system offers to every app.
//! - Windows: the system's `tracert`.
//!
//! Run it again and again for an MTR-style view: the interface adds the runs up.

use crate::Res;
use serde::{Deserialize, Serialize};
use std::net::IpAddr;
#[allow(unused_imports)]
use std::time::{Duration, Instant};

#[derive(Debug, Clone, Deserialize)]
pub struct TraceArgs {
    pub host: String,
    #[serde(default = "max_hops")]
    pub max_hops: u8,
    /// Probes per hop.
    #[serde(default = "probes")]
    pub probes: u8,
    #[serde(default = "timeout_ms")]
    pub timeout_ms: u64,
}
fn max_hops() -> u8 {
    30
}
fn probes() -> u8 {
    3
}
fn timeout_ms() -> u64 {
    1000
}

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct Hop {
    pub ttl: u8,
    /// The router that answered, if any did.
    pub ip: Option<String>,
    /// Round trip of each probe in ms; None for no answer.
    pub times: Vec<Option<f64>>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Trace {
    pub host: String,
    pub ip: String,
    pub hops: Vec<Hop>,
    /// The destination answered.
    pub reached: bool,
}

/// What one probe came back with.
#[allow(dead_code)]
enum Reply {
    Hop(IpAddr, f64),
    Done(IpAddr, f64),
    Nothing,
}

pub async fn trace(a: TraceArgs) -> Res<Trace> {
    let ip = crate::ports::resolve(&a.host).await?;
    let max = a.max_hops.clamp(1, 64);
    let probes = a.probes.clamp(1, 10);
    let timeout = Duration::from_millis(a.timeout_ms.clamp(100, 5000));
    let host = a.host.clone();
    let hops = tokio::task::spawn_blocking(move || run(ip, max, probes, timeout))
        .await
        .map_err(|e| e.to_string())??;
    let reached = hops.last().and_then(|h| h.ip.as_deref()) == Some(ip.to_string().as_str());
    Ok(Trace {
        host,
        ip: ip.to_string(),
        hops,
        reached,
    })
}

/// Cuts the list after the destination's first answer, and drops silent hops at the end.
fn finish(mut hops: Vec<Hop>, dst: IpAddr) -> Vec<Hop> {
    let d = dst.to_string();
    if let Some(i) = hops.iter().position(|h| h.ip.as_deref() == Some(d.as_str())) {
        hops.truncate(i + 1);
    } else {
        while hops.len() > 1 && hops.last().is_some_and(|h| h.ip.is_none()) && hops[hops.len() - 2].ip.is_none() {
            hops.pop();
        }
    }
    hops
}

#[cfg(any(target_os = "linux", target_os = "android"))]
fn run(dst: IpAddr, max: u8, probes: u8, timeout: Duration) -> Res<Vec<Hop>> {
    let IpAddr::V4(_) = dst else {
        return Err("Traceroute works over IPv4 for now. Try the IPv4 address.".into());
    };
    // Every hop at once, each on its own socket: a full trace takes about one timeout per probe.
    let handles: Vec<_> = (1..=max)
        .map(|ttl| {
            std::thread::spawn(move || {
                let mut hop = Hop {
                    ttl,
                    ip: None,
                    times: vec![],
                };
                let mut done = false;
                for p in 0..probes {
                    match linux::probe(dst, ttl, 33434 + ttl as u16 * 10 + p as u16, timeout) {
                        Reply::Hop(ip, ms) | Reply::Done(ip, ms) => {
                            hop.ip.get_or_insert(ip.to_string());
                            hop.times.push(Some(ms));
                            done = done || ip == dst;
                        }
                        Reply::Nothing => hop.times.push(None),
                    }
                }
                hop
            })
        })
        .collect();
    let hops = handles
        .into_iter()
        .map(|h| h.join().map_err(|_| "Traceroute failed".to_string()))
        .collect::<Res<Vec<_>>>()?;
    Ok(finish(hops, dst))
}

#[cfg(any(target_os = "linux", target_os = "android"))]
mod linux {
    use super::Reply;
    use std::net::{IpAddr, Ipv4Addr, SocketAddr, UdpSocket};
    use std::os::fd::AsRawFd;
    use std::time::{Duration, Instant};

    #[repr(C)]
    struct ExtErr {
        ee_errno: u32,
        ee_origin: u8,
        ee_type: u8,
        ee_code: u8,
        ee_pad: u8,
        ee_info: u32,
        ee_data: u32,
    }

    pub(super) fn probe(dst: IpAddr, ttl: u8, port: u16, timeout: Duration) -> Reply {
        let Ok(s) = UdpSocket::bind("0.0.0.0:0") else {
            return Reply::Nothing;
        };
        let fd = s.as_raw_fd();
        let on: libc::c_int = 1;
        let t: libc::c_int = ttl as libc::c_int;
        unsafe {
            libc::setsockopt(
                fd,
                libc::SOL_IP,
                libc::IP_RECVERR,
                &on as *const _ as *const libc::c_void,
                4,
            );
            libc::setsockopt(fd, libc::SOL_IP, libc::IP_TTL, &t as *const _ as *const libc::c_void, 4);
        }
        let start = Instant::now();
        if s.send_to(b"FluidNettest trace", SocketAddr::new(dst, port)).is_err() {
            return Reply::Nothing;
        }
        loop {
            let left = timeout.saturating_sub(start.elapsed());
            if left.is_zero() {
                return Reply::Nothing;
            }
            let mut pfd = libc::pollfd {
                fd,
                events: libc::POLLERR,
                revents: 0,
            };
            let n = unsafe { libc::poll(&mut pfd, 1, left.as_millis().max(1) as libc::c_int) };
            if n <= 0 {
                return Reply::Nothing;
            }
            let ms = start.elapsed().as_secs_f64() * 1000.0;
            let mut data = [0u8; 512];
            let mut ctrl = [0u8; 512];
            let mut from: libc::sockaddr_in = unsafe { std::mem::zeroed() };
            let mut iov = libc::iovec {
                iov_base: data.as_mut_ptr() as *mut _,
                iov_len: data.len(),
            };
            let mut msg: libc::msghdr = unsafe { std::mem::zeroed() };
            msg.msg_name = &mut from as *mut _ as *mut libc::c_void;
            msg.msg_namelen = std::mem::size_of::<libc::sockaddr_in>() as _;
            msg.msg_iov = &mut iov;
            msg.msg_iovlen = 1;
            msg.msg_control = ctrl.as_mut_ptr() as *mut _;
            msg.msg_controllen = ctrl.len() as _;
            let r = unsafe { libc::recvmsg(fd, &mut msg, libc::MSG_ERRQUEUE) };
            if r < 0 {
                continue;
            }
            let mut c = unsafe { libc::CMSG_FIRSTHDR(&msg) };
            while !c.is_null() {
                let h = unsafe { &*c };
                if h.cmsg_level == libc::SOL_IP && h.cmsg_type == libc::IP_RECVERR {
                    let e = unsafe { &*(libc::CMSG_DATA(c) as *const ExtErr) };
                    // The router's address follows the error (SO_EE_OFFENDER).
                    let off = unsafe { &*((libc::CMSG_DATA(c) as *const ExtErr).add(1) as *const libc::sockaddr_in) };
                    let ip = IpAddr::V4(Ipv4Addr::from(u32::from_be(off.sin_addr.s_addr)));
                    // ICMP from a router: 11 is "time exceeded", 3 "unreachable" (3/3 is the
                    // destination's own "port unreachable").
                    if e.ee_origin == 2 {
                        if e.ee_type == 11 {
                            return Reply::Hop(ip, ms);
                        }
                        if e.ee_type == 3 {
                            return Reply::Done(ip, ms);
                        }
                    }
                    let _ = (e.ee_errno, e.ee_code, e.ee_pad, e.ee_info, e.ee_data);
                }
                c = unsafe { libc::CMSG_NXTHDR(&msg, c) };
            }
        }
    }
}

#[cfg(any(target_os = "macos", target_os = "ios"))]
fn run(dst: IpAddr, max: u8, probes: u8, timeout: Duration) -> Res<Vec<Hop>> {
    let IpAddr::V4(v4) = dst else {
        return Err("Traceroute works over IPv4 for now. Try the IPv4 address.".into());
    };
    let fd = unsafe { libc::socket(libc::AF_INET, libc::SOCK_DGRAM, libc::IPPROTO_ICMP) };
    if fd < 0 {
        return Err("This system didn't open an ICMP socket.".into());
    }
    let id: u16 = (std::process::id() & 0xffff) as u16;
    let mut to: libc::sockaddr_in = unsafe { std::mem::zeroed() };
    to.sin_len = std::mem::size_of::<libc::sockaddr_in>() as u8;
    to.sin_family = libc::AF_INET as _;
    to.sin_addr.s_addr = u32::from(v4).to_be();
    let mut hops = Vec::new();
    for ttl in 1..=max {
        let t: libc::c_int = ttl as libc::c_int;
        unsafe {
            libc::setsockopt(
                fd,
                libc::IPPROTO_IP,
                libc::IP_TTL,
                &t as *const _ as *const libc::c_void,
                4,
            )
        };
        let mut hop = Hop {
            ttl,
            ip: None,
            times: vec![],
        };
        let mut done = false;
        for p in 0..probes {
            let seq = (ttl as u16) << 4 | p as u16;
            let mut pkt = [
                8u8,
                0,
                0,
                0,
                (id >> 8) as u8,
                id as u8,
                (seq >> 8) as u8,
                seq as u8,
                b'F',
                b'N',
                b'T',
                0,
            ];
            let sum = checksum(&pkt);
            pkt[2] = (sum >> 8) as u8;
            pkt[3] = sum as u8;
            let start = Instant::now();
            unsafe {
                libc::sendto(
                    fd,
                    pkt.as_ptr() as *const _,
                    pkt.len(),
                    0,
                    &to as *const _ as *const libc::sockaddr,
                    std::mem::size_of::<libc::sockaddr_in>() as u32,
                )
            };
            let mut got = None;
            loop {
                let left = timeout.saturating_sub(start.elapsed());
                if left.is_zero() {
                    break;
                }
                let mut pfd = libc::pollfd {
                    fd,
                    events: libc::POLLIN,
                    revents: 0,
                };
                if unsafe { libc::poll(&mut pfd, 1, left.as_millis().max(1) as libc::c_int) } <= 0 {
                    break;
                }
                let mut buf = [0u8; 1500];
                let mut from: libc::sockaddr_in = unsafe { std::mem::zeroed() };
                let mut len = std::mem::size_of::<libc::sockaddr_in>() as u32;
                let n = unsafe {
                    libc::recvfrom(
                        fd,
                        buf.as_mut_ptr() as *mut _,
                        buf.len(),
                        0,
                        &mut from as *mut _ as *mut libc::sockaddr,
                        &mut len,
                    )
                };
                if n <= 0 {
                    continue;
                }
                let b = &buf[..n as usize];
                // Apple hands over the IP header too.
                let ihl = ((b[0] & 0x0f) as usize) * 4;
                if b.len() < ihl + 8 {
                    continue;
                }
                let icmp = &b[ihl..];
                let ip = IpAddr::V4(std::net::Ipv4Addr::from(u32::from_be(from.sin_addr.s_addr)));
                let ms = start.elapsed().as_secs_f64() * 1000.0;
                let ours = |h: &[u8]| h.len() >= 8 && u16::from_be_bytes([h[6], h[7]]) == seq;
                if icmp[0] == 0 && ours(icmp) {
                    got = Some((ip, ms, true));
                    break;
                }
                if icmp[0] == 11 || icmp[0] == 3 {
                    // The answer quotes our packet: its IP header, then our ICMP header.
                    let inner = &icmp[8..];
                    if inner.len() < 20 {
                        continue;
                    }
                    let ihl2 = ((inner[0] & 0x0f) as usize) * 4;
                    if inner.len() >= ihl2 + 8 && ours(&inner[ihl2..]) {
                        got = Some((ip, ms, icmp[0] == 3));
                        break;
                    }
                }
            }
            match got {
                Some((ip, ms, end)) => {
                    hop.ip.get_or_insert(ip.to_string());
                    hop.times.push(Some(ms));
                    done = done || end || ip == dst;
                }
                None => hop.times.push(None),
            }
        }
        hops.push(hop);
        if done {
            break;
        }
    }
    unsafe { libc::close(fd) };
    Ok(finish(hops, dst))
}

#[cfg(any(target_os = "macos", target_os = "ios"))]
fn checksum(b: &[u8]) -> u16 {
    let mut s: u32 = 0;
    for c in b.chunks(2) {
        s += u16::from_be_bytes([c[0], *c.get(1).unwrap_or(&0)]) as u32;
    }
    while s >> 16 != 0 {
        s = (s & 0xffff) + (s >> 16);
    }
    !(s as u16)
}

#[cfg(not(any(target_os = "linux", target_os = "android", target_os = "macos", target_os = "ios")))]
fn run(dst: IpAddr, max: u8, probes: u8, timeout: Duration) -> Res<Vec<Hop>> {
    let _ = probes;
    let t = crate::netinfo::command(
        "tracert",
        &[
            "-d",
            "-h",
            &max.to_string(),
            "-w",
            &timeout.as_millis().to_string(),
            &dst.to_string(),
        ],
    )
    .ok_or("tracert didn't run.")?;
    Ok(finish(parse_tracert(&t), dst))
}

/// Parses Windows `tracert -d` output.
pub fn parse_tracert(text: &str) -> Vec<Hop> {
    text.lines()
        .filter_map(|l| {
            let mut w = l.split_whitespace();
            let ttl: u8 = w.next()?.parse().ok()?;
            let mut times = Vec::new();
            let mut ip = None;
            for x in w {
                if x == "*" {
                    times.push(None);
                } else if x == "ms" {
                    continue;
                } else if let Ok(n) = x.strip_prefix('<').unwrap_or(x).parse::<f64>() {
                    times.push(Some(if x.starts_with('<') { n / 2.0 } else { n }));
                } else if x.parse::<IpAddr>().is_ok() {
                    ip = Some(x.to_string());
                } else if let Some(i) = x.strip_prefix('[').and_then(|s| s.strip_suffix(']')) {
                    ip = Some(i.to_string());
                }
            }
            times.truncate(10);
            Some(Hop { ttl, ip, times })
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tracert() {
        let t = "\nTracing route to 1.1.1.1 over a maximum of 30 hops\n\n  1    <1 ms    <1 ms    <1 ms  192.168.1.1\n  2     9 ms     8 ms    11 ms  10.20.0.1\n  3     *        *        *     Request timed out.\n  4    12 ms    12 ms    13 ms  1.1.1.1\n\nTrace complete.\n";
        let h = parse_tracert(t);
        assert_eq!(h.len(), 4);
        assert_eq!(h[0].ip.as_deref(), Some("192.168.1.1"));
        assert_eq!(h[1].times, vec![Some(9.0), Some(8.0), Some(11.0)]);
        assert_eq!(h[2].ip, None);
        assert_eq!(h[2].times, vec![None, None, None]);
        let f = finish(h, "1.1.1.1".parse().unwrap());
        assert_eq!(f.len(), 4);
    }

    #[test]
    fn trims_silence() {
        let dst: IpAddr = "9.9.9.9".parse().unwrap();
        let hops = (1..=6)
            .map(|t| Hop {
                ttl: t,
                ip: (t < 3).then(|| format!("10.0.0.{t}")),
                times: vec![None],
            })
            .collect();
        assert_eq!(finish(hops, dst).len(), 3);
    }

    #[cfg(any(target_os = "linux", target_os = "android"))]
    #[tokio::test]
    async fn loopback() {
        // 127.0.0.1 answers straight away with "port unreachable".
        let t = trace(TraceArgs {
            host: "127.0.0.1".into(),
            max_hops: 3,
            probes: 1,
            timeout_ms: 500,
        })
        .await
        .unwrap();
        assert!(t.reached, "{t:?}");
        assert_eq!(t.hops.len(), 1);
    }
}
