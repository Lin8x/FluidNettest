//! Live packet capture, built in: no Wireshark, no libpcap to install.
//!
//! A capture runs on its own thread and keeps its packets in memory; the interface starts it,
//! polls for new packets (decoded in the app by src/core/pcap.ts) and stops it. The same tools
//! run in the desktop app and on an Agent, so iPhone and the browser capture through an Agent.
//!
//! - Linux (desktop and the Agent): an AF_PACKET socket. Needs CAP_NET_RAW once (root, or
//!   `setcap cap_net_raw,cap_net_admin=eip` on the app, which the desktop app offers to do).
//! - Android: through the VPN slot in the app (no root), not here.
//! - macOS and Windows: not built yet; the error says so and points at an Agent.

use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

/// Packets kept per capture before the oldest are dropped.
const MAX_KEPT: usize = 200_000;
/// Bytes kept per packet (like tcpdump -s).
const SNAPLEN: usize = 65_535;
/// Packets handed out per poll.
const PAGE: usize = 2_000;

#[derive(Deserialize, Default)]
pub struct StartArgs {
    /// Interface name, like eth0 or wlan0. Empty: every interface.
    #[serde(default)]
    pub iface: String,
    /// Stop after this many seconds (0: until stopped, at most an hour).
    #[serde(default)]
    pub seconds: u64,
    /// Stop after this many packets (0: no limit besides memory).
    #[serde(default)]
    pub max_packets: usize,
}

#[derive(Serialize)]
pub struct Started {
    pub id: String,
    pub iface: String,
    /// pcap link type of the packets: 1 is Ethernet.
    pub link: u32,
}

#[derive(Serialize, Clone)]
pub struct Frame {
    /// Unix time in milliseconds (with fractions).
    pub t: f64,
    /// Length on the wire.
    pub len: u32,
    /// The captured bytes, in hex.
    pub data: String,
}

#[derive(Serialize)]
pub struct Poll {
    pub frames: Vec<Frame>,
    /// Index of the next frame to ask for.
    pub next: usize,
    pub total: usize,
    pub dropped: u64,
    pub running: bool,
    pub error: Option<String>,
}

#[derive(Deserialize)]
pub struct PollArgs {
    pub id: String,
    #[serde(default)]
    pub since: usize,
}

#[derive(Deserialize)]
pub struct IdArgs {
    pub id: String,
}

#[derive(Serialize)]
pub struct Iface {
    pub name: String,
    pub up: bool,
    pub addresses: Vec<String>,
}

struct Session {
    frames: Mutex<Vec<Frame>>,
    /// Frames dropped from the front to stay under MAX_KEPT.
    offset: Mutex<usize>,
    dropped: AtomicU64,
    stop: AtomicBool,
    running: AtomicBool,
    error: Mutex<Option<String>>,
}

fn sessions() -> &'static Mutex<HashMap<String, Arc<Session>>> {
    static S: OnceLock<Mutex<HashMap<String, Arc<Session>>>> = OnceLock::new();
    S.get_or_init(Default::default)
}

static NEXT: AtomicU64 = AtomicU64::new(1);

/// An ID nobody else can guess: on an Agent, every signed-in user reaches the same process.
fn new_id() -> String {
    use std::hash::{BuildHasher, Hasher};
    let n = NEXT.fetch_add(1, Ordering::Relaxed);
    let part = |salt: u64| {
        // RandomState is keyed from the OS's random source.
        let mut h = std::collections::hash_map::RandomState::new().build_hasher();
        h.write_u64(n);
        h.write_u64(salt);
        h.write_u128(
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_nanos())
                .unwrap_or(0),
        );
        h.finish()
    };
    format!("cap{:016x}{:016x}", part(1), part(2))
}

fn now_ms() -> f64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs_f64() * 1000.0)
        .unwrap_or(0.0)
}

fn new_session() -> (String, Arc<Session>) {
    let id = new_id();
    let s = Arc::new(Session {
        frames: Mutex::new(Vec::new()),
        offset: Mutex::new(0),
        dropped: AtomicU64::new(0),
        stop: AtomicBool::new(false),
        running: AtomicBool::new(true),
        error: Mutex::new(None),
    });
    sessions().lock().unwrap().insert(id.clone(), s.clone());
    (id, s)
}

impl Session {
    /// Keeps one captured frame, dropping the oldest past MAX_KEPT.
    fn record(&self, data: &[u8], wire: usize) {
        let f = Frame {
            t: now_ms(),
            len: wire as u32,
            data: hex::encode(data),
        };
        let mut frames = self.frames.lock().unwrap();
        frames.push(f);
        if frames.len() > MAX_KEPT {
            let cut = frames.len() - MAX_KEPT;
            frames.drain(..cut);
            *self.offset.lock().unwrap() += cut;
            self.dropped.fetch_add(cut as u64, Ordering::Relaxed);
        }
    }

    /// Keeps a raw IP packet (from a tunnel) behind a blank Ethernet header.
    #[allow(dead_code)]
    fn record_ip(&self, ip: &[u8]) {
        if ip.is_empty() {
            return;
        }
        let mut f = Vec::with_capacity(ip.len() + 14);
        f.extend_from_slice(&[0u8; 12]);
        f.extend_from_slice(if ip[0] >> 4 == 6 { &[0x86, 0xdd] } else { &[0x08, 0x00] });
        f.extend_from_slice(&ip[..ip.len().min(SNAPLEN)]);
        self.record(&f, ip.len() + 14);
    }
}

/// Network interfaces that can be captured on.
pub fn interfaces() -> Vec<Iface> {
    let mut out: Vec<Iface> = Vec::new();
    if let Ok(list) = if_addrs::get_if_addrs() {
        for i in list {
            match out.iter_mut().find(|x| x.name == i.name) {
                Some(x) => x.addresses.push(i.ip().to_string()),
                None => out.push(Iface {
                    name: i.name.clone(),
                    up: true,
                    addresses: vec![i.ip().to_string()],
                }),
            }
        }
    }
    out
}

/// Starts a capture. Fails right away when this platform or this process can't capture.
pub fn start(a: StartArgs) -> crate::Res<Started> {
    let sock = os::open(&a.iface)?;
    let (id, s) = new_session();
    let limit = if a.seconds == 0 { 3600 } else { a.seconds.min(3600) };
    let max = a.max_packets;
    std::thread::Builder::new()
        .name(format!("fnt-{id}"))
        .spawn(move || {
            let until = std::time::Instant::now() + Duration::from_secs(limit);
            let mut buf = vec![0u8; SNAPLEN];
            let mut count = 0usize;
            while !s.stop.load(Ordering::Relaxed) && std::time::Instant::now() < until && (max == 0 || count < max) {
                match sock.recv(&mut buf) {
                    Ok(Some((n, wire))) => {
                        count += 1;
                        s.record(&buf[..n], wire);
                    }
                    Ok(None) => {} // timeout: check for stop
                    Err(e) => {
                        *s.error.lock().unwrap() = Some(e);
                        break;
                    }
                }
            }
            s.running.store(false, Ordering::Relaxed);
        })
        .map_err(|e| format!("Couldn't start the capture: {e}"))?;
    Ok(Started {
        id,
        iface: if a.iface.is_empty() {
            "all interfaces".into()
        } else {
            a.iface
        },
        link: 1,
    })
}

fn get(id: &str) -> crate::Res<Arc<Session>> {
    sessions()
        .lock()
        .unwrap()
        .get(id)
        .cloned()
        .ok_or_else(|| "That capture isn't running anymore. Start a new one.".to_string())
}

/// New packets since `since` (counted from the start of the capture).
pub fn poll(a: PollArgs) -> crate::Res<Poll> {
    let s = get(&a.id)?;
    let frames = s.frames.lock().unwrap();
    let offset = *s.offset.lock().unwrap();
    let from = a.since.max(offset) - offset;
    let page: Vec<Frame> = frames.iter().skip(from).take(PAGE).cloned().collect();
    let next = offset + from + page.len();
    let error = s.error.lock().unwrap().clone();
    let p = Poll {
        next,
        total: offset + frames.len(),
        frames: page,
        dropped: s.dropped.load(Ordering::Relaxed),
        running: s.running.load(Ordering::Relaxed),
        error,
    };
    Ok(p)
}

/// Stops a capture. Its packets can still be polled until it's closed.
pub fn stop(a: IdArgs) -> crate::Res<bool> {
    let s = get(&a.id)?;
    s.stop.store(true, Ordering::Relaxed);
    Ok(true)
}

/// Stops a capture and frees its memory.
pub fn close(a: IdArgs) -> crate::Res<bool> {
    if let Some(s) = sessions().lock().unwrap().remove(&a.id) {
        s.stop.store(true, Ordering::Relaxed);
    }
    Ok(true)
}

/// Adds frames directly (tests, and captures that come from elsewhere such as Android's VPN slot).
#[doc(hidden)]
pub fn inject(id: &str, data: &[u8]) -> crate::Res<()> {
    let s = get(id)?;
    s.frames.lock().unwrap().push(Frame {
        t: now_ms(),
        len: data.len() as u32,
        data: hex::encode(data),
    });
    Ok(())
}

#[cfg(target_os = "linux")]
mod os {
    use std::ffi::CString;
    use std::io;

    pub struct Sock(i32);

    impl Drop for Sock {
        fn drop(&mut self) {
            unsafe { libc::close(self.0) };
        }
    }

    fn denied() -> String {
        "Capturing needs permission once. In the desktop app, choose “Allow capture” on the Capture tab (it runs setcap with your password). On an Agent, give the container the NET_RAW capability (Docker does by default) and host networking to see your LAN.".into()
    }

    pub fn open(iface: &str) -> crate::Res<Sock> {
        let proto = (libc::ETH_P_ALL as u16).to_be() as i32;
        let fd = unsafe { libc::socket(libc::AF_PACKET, libc::SOCK_RAW | libc::SOCK_CLOEXEC, proto) };
        if fd < 0 {
            let e = io::Error::last_os_error();
            return Err(match e.raw_os_error() {
                Some(libc::EPERM) | Some(libc::EACCES) => denied(),
                _ => format!("Couldn't open a capture socket: {e}"),
            });
        }
        let sock = Sock(fd);
        if !iface.is_empty() {
            let name = CString::new(iface).map_err(|_| "Bad interface name".to_string())?;
            let index = unsafe { libc::if_nametoindex(name.as_ptr()) };
            if index == 0 {
                return Err(format!("There's no interface called {iface}."));
            }
            let mut addr: libc::sockaddr_ll = unsafe { std::mem::zeroed() };
            addr.sll_family = libc::AF_PACKET as u16;
            addr.sll_protocol = proto as u16;
            addr.sll_ifindex = index as i32;
            let r = unsafe {
                libc::bind(
                    fd,
                    &addr as *const _ as *const libc::sockaddr,
                    std::mem::size_of::<libc::sockaddr_ll>() as u32,
                )
            };
            if r < 0 {
                return Err(format!("Couldn't capture on {iface}: {}", io::Error::last_os_error()));
            }
        }
        // Wake up a few times a second to notice Stop.
        let tv = libc::timeval {
            tv_sec: 0,
            tv_usec: 250_000,
        };
        unsafe {
            libc::setsockopt(
                fd,
                libc::SOL_SOCKET,
                libc::SO_RCVTIMEO,
                &tv as *const _ as *const libc::c_void,
                std::mem::size_of::<libc::timeval>() as u32,
            )
        };
        Ok(sock)
    }

    impl Sock {
        /// One packet: (captured bytes, length on the wire), or None on timeout. Packets from
        /// interfaces without an Ethernet header (VPNs, WireGuard, PPP) get a blank one, so every
        /// frame has the same link type.
        pub fn recv(&self, buf: &mut [u8]) -> Result<Option<(usize, usize)>, String> {
            const ETH: usize = 14;
            let mut addr: libc::sockaddr_ll = unsafe { std::mem::zeroed() };
            let mut alen = std::mem::size_of::<libc::sockaddr_ll>() as libc::socklen_t;
            // Leave room for a made-up Ethernet header in front.
            let room = &mut buf[ETH..];
            // MSG_TRUNC makes recv return the real length even when the buffer is smaller.
            let n = unsafe {
                libc::recvfrom(
                    self.0,
                    room.as_mut_ptr() as *mut libc::c_void,
                    room.len(),
                    libc::MSG_TRUNC,
                    &mut addr as *mut _ as *mut libc::sockaddr,
                    &mut alen,
                )
            };
            if n < 0 {
                let e = io::Error::last_os_error();
                return match e.raw_os_error() {
                    Some(libc::EAGAIN) | Some(libc::EINTR) => Ok(None),
                    _ => Err(format!("The capture stopped: {e}")),
                };
            }
            let wire = n as usize;
            let got = wire.min(room.len());
            let ethernet = matches!(
                addr.sll_hatype,
                libc::ARPHRD_ETHER | libc::ARPHRD_LOOPBACK | libc::ARPHRD_IEEE80211
            );
            if ethernet {
                buf.copy_within(ETH..ETH + got, 0);
                return Ok(Some((got, wire)));
            }
            buf[..12].fill(0);
            let proto = u16::from_be(addr.sll_protocol);
            // Raw IP: tell IPv4 from IPv6 by the version nibble when the protocol is missing.
            let ty = if proto == 0x0800 || proto == 0x86dd {
                proto
            } else if got > 0 && buf[ETH] >> 4 == 6 {
                0x86dd
            } else {
                0x0800
            };
            buf[12..14].copy_from_slice(&ty.to_be_bytes());
            Ok(Some((got + ETH, wire + ETH)))
        }
    }
}

#[cfg(not(target_os = "linux"))]
mod os {
    pub struct Sock;

    pub fn open(_iface: &str) -> crate::Res<Sock> {
        Err(if cfg!(target_os = "android") {
            "Android captures through its VPN slot instead.".into()
        } else {
            "Live capture on this system is coming soon. Until then, capture on your Agent (Settings > Agent and sync), or open a .pcap file.".into()
        })
    }

    impl Sock {
        pub fn recv(&self, _buf: &mut [u8]) -> Result<Option<(usize, usize)>, String> {
            Ok(None)
        }
    }
}

/// Capture through a tunnel: Android's VPN slot hands the app a TUN device that every other app's
/// traffic goes through. Each packet is recorded, then forwarded by a small TCP/IP stack in the
/// app (ipstack) over ordinary sockets, so the phone stays online while it captures. The app's
/// own sockets bypass the tunnel (the VPN excludes this app), so forwarding can't loop.
#[cfg(any(target_os = "linux", target_os = "android"))]
pub mod tunnel {
    use super::*;
    use std::pin::Pin;
    use std::task::{Context, Poll as TPoll};
    use tokio::io::{AsyncRead, AsyncWrite, AsyncWriteExt, ReadBuf};

    /// MTU of the tunnel (the VPN service sets the same).
    pub const MTU: u16 = 1500;

    /// A device that records every packet that passes through it.
    pub struct Recorder<D> {
        inner: D,
        session: Arc<Session>,
    }

    impl<D: AsyncRead + Unpin> AsyncRead for Recorder<D> {
        fn poll_read(
            mut self: Pin<&mut Self>,
            cx: &mut Context<'_>,
            buf: &mut ReadBuf<'_>,
        ) -> TPoll<std::io::Result<()>> {
            let before = buf.filled().len();
            let r = Pin::new(&mut self.inner).poll_read(cx, buf);
            if let TPoll::Ready(Ok(())) = &r {
                // Sent by an app on the phone.
                let s = self.session.clone();
                s.record_ip(&buf.filled()[before..]);
            }
            r
        }
    }

    impl<D: AsyncWrite + Unpin> AsyncWrite for Recorder<D> {
        fn poll_write(mut self: Pin<&mut Self>, cx: &mut Context<'_>, buf: &[u8]) -> TPoll<std::io::Result<usize>> {
            let r = Pin::new(&mut self.inner).poll_write(cx, buf);
            if let TPoll::Ready(Ok(n)) = &r {
                // An answer going back to an app.
                self.session.record_ip(&buf[..*n]);
            }
            r
        }
        fn poll_flush(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> TPoll<std::io::Result<()>> {
            Pin::new(&mut self.inner).poll_flush(cx)
        }
        fn poll_shutdown(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> TPoll<std::io::Result<()>> {
            Pin::new(&mut self.inner).poll_shutdown(cx)
        }
    }

    /// A TUN file descriptor as an async device: one read is one packet, one write is one packet.
    pub struct TunFd(tokio::io::unix::AsyncFd<std::fs::File>);

    impl TunFd {
        /// Takes ownership of `fd` (closed when the capture stops).
        ///
        /// # Safety
        /// `fd` must be an open TUN descriptor that nothing else closes.
        pub unsafe fn new(fd: i32) -> std::io::Result<Self> {
            use std::os::fd::FromRawFd;
            let flags = libc::fcntl(fd, libc::F_GETFL);
            if flags < 0 || libc::fcntl(fd, libc::F_SETFL, flags | libc::O_NONBLOCK) < 0 {
                return Err(std::io::Error::last_os_error());
            }
            tokio::io::unix::AsyncFd::register(std::fs::File::from_raw_fd(fd))
                .map(TunFd)
                .map_err(|e| std::io::Error::other(e.to_string()))
        }
    }

    impl AsyncRead for TunFd {
        fn poll_read(self: Pin<&mut Self>, cx: &mut Context<'_>, buf: &mut ReadBuf<'_>) -> TPoll<std::io::Result<()>> {
            use std::io::Read;
            loop {
                let mut g = match self.0.poll_read_ready(cx) {
                    TPoll::Ready(Ok(g)) => g,
                    TPoll::Ready(Err(e)) => return TPoll::Ready(Err(e)),
                    TPoll::Pending => return TPoll::Pending,
                };
                let dst = buf.initialize_unfilled();
                match g.try_io(|f| f.get_ref().read(dst)) {
                    Ok(Ok(n)) => {
                        buf.advance(n);
                        return TPoll::Ready(Ok(()));
                    }
                    Ok(Err(e)) => return TPoll::Ready(Err(e)),
                    Err(_would_block) => continue,
                }
            }
        }
    }

    impl AsyncWrite for TunFd {
        fn poll_write(self: Pin<&mut Self>, cx: &mut Context<'_>, buf: &[u8]) -> TPoll<std::io::Result<usize>> {
            use std::io::Write;
            loop {
                let mut g = match self.0.poll_write_ready(cx) {
                    TPoll::Ready(Ok(g)) => g,
                    TPoll::Ready(Err(e)) => return TPoll::Ready(Err(e)),
                    TPoll::Pending => return TPoll::Pending,
                };
                match g.try_io(|f| f.get_ref().write(buf)) {
                    Ok(r) => return TPoll::Ready(r),
                    Err(_would_block) => continue,
                }
            }
        }
        fn poll_flush(self: Pin<&mut Self>, _cx: &mut Context<'_>) -> TPoll<std::io::Result<()>> {
            TPoll::Ready(Ok(()))
        }
        fn poll_shutdown(self: Pin<&mut Self>, _cx: &mut Context<'_>) -> TPoll<std::io::Result<()>> {
            TPoll::Ready(Ok(()))
        }
    }

    /// Starts capturing and forwarding on a tunnel device. Must be called inside a Tokio runtime.
    pub fn start<D>(device: D, label: &str, seconds: u64) -> crate::Res<Started>
    where
        D: AsyncRead + AsyncWrite + Unpin + Send + 'static,
    {
        let (id, s) = new_session();
        let mut cfg = ipstack::IpStackConfig::default();
        cfg.mtu_unchecked(MTU);
        cfg.udp_timeout(Duration::from_secs(30));
        let mut stack = ipstack::IpStack::new(
            cfg,
            Recorder {
                inner: device,
                session: s.clone(),
            },
        );
        let limit = Duration::from_secs(if seconds == 0 { 3600 } else { seconds.min(3600) });
        let sess = s.clone();
        tokio::spawn(async move {
            let until = tokio::time::Instant::now() + limit;
            let mut tick = tokio::time::interval(Duration::from_millis(250));
            loop {
                tokio::select! {
                    next = stack.accept() => match next {
                        Ok(ipstack::IpStackStream::Tcp(tcp)) => { tokio::spawn(relay_tcp(tcp)); }
                        Ok(ipstack::IpStackStream::Udp(udp)) => { tokio::spawn(relay_udp(udp)); }
                        Ok(_) => {} // ICMP and others: recorded, not forwarded
                        Err(e) => {
                            *sess.error.lock().unwrap() = Some(format!("The capture stopped: {e}"));
                            break;
                        }
                    },
                    _ = tick.tick() => {
                        if sess.stop.load(Ordering::Relaxed) || tokio::time::Instant::now() >= until {
                            break;
                        }
                    }
                }
            }
            // Dropping the stack closes the tunnel; the VPN service then lets traffic flow normally.
            drop(stack);
            sess.running.store(false, Ordering::Relaxed);
        });
        Ok(Started {
            id,
            iface: label.to_string(),
            link: 1,
        })
    }

    async fn relay_tcp(mut app: ipstack::IpStackTcpStream) {
        let to = app.peer_addr();
        let Ok(Ok(mut out)) = tokio::time::timeout(Duration::from_secs(15), tokio::net::TcpStream::connect(to)).await
        else {
            return; // the app sees its connection reset
        };
        let _ = tokio::io::copy_bidirectional(&mut app, &mut out).await;
        let _ = out.shutdown().await;
        let _ = app.shutdown().await;
    }

    async fn relay_udp(mut app: ipstack::IpStackUdpStream) {
        use tokio::io::AsyncReadExt;
        let to = app.peer_addr();
        let bind: std::net::SocketAddr = if to.is_ipv4() {
            ([0, 0, 0, 0], 0).into()
        } else {
            (std::net::Ipv6Addr::UNSPECIFIED, 0).into()
        };
        let Ok(sock) = tokio::net::UdpSocket::bind(bind).await else {
            return;
        };
        if sock.connect(to).await.is_err() {
            return;
        }
        let mut a = vec![0u8; 65_535];
        let mut b = vec![0u8; 65_535];
        loop {
            tokio::select! {
                // ipstack ends the stream after its UDP timeout with no traffic.
                r = app.read(&mut a) => match r {
                    Ok(0) | Err(_) => break,
                    Ok(n) => { if sock.send(&a[..n]).await.is_err() { break; } }
                },
                r = sock.recv(&mut b) => match r {
                    Ok(n) => { if app.write_all(&b[..n]).await.is_err() { break; } }
                    Err(_) => break,
                },
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn poll_pages_and_unknown_ids() {
        assert!(poll(PollArgs {
            id: "nope".into(),
            since: 0
        })
        .is_err());
        // A session without a socket, filled by hand.
        let id = "captest".to_string();
        let s = Arc::new(Session {
            frames: Mutex::new(Vec::new()),
            offset: Mutex::new(0),
            dropped: AtomicU64::new(0),
            stop: AtomicBool::new(false),
            running: AtomicBool::new(true),
            error: Mutex::new(None),
        });
        sessions().lock().unwrap().insert(id.clone(), s);
        for i in 0..3u8 {
            inject(&id, &[i, i, i]).unwrap();
        }
        let p = poll(PollArgs {
            id: id.clone(),
            since: 1,
        })
        .unwrap();
        assert_eq!(p.frames.len(), 2);
        assert_eq!(p.frames[0].data, "010101");
        assert_eq!(p.next, 3);
        assert_eq!(
            poll(PollArgs {
                id: id.clone(),
                since: 3
            })
            .unwrap()
            .frames
            .len(),
            0
        );
        stop(IdArgs { id: id.clone() }).unwrap();
        close(IdArgs { id: id.clone() }).unwrap();
        assert!(poll(PollArgs { id, since: 0 }).is_err());
    }

    /// An "app" behind the tunnel talks TCP and UDP to servers on this machine; the forwarder must
    /// carry both ways, and the capture must hold the packets.
    #[cfg(any(target_os = "linux", target_os = "android"))]
    #[tokio::test]
    async fn tunnel_forwards_and_records() {
        use etherparse::{PacketBuilder, SlicedPacket, TransportSlice};
        use tokio::io::{AsyncReadExt, AsyncWriteExt};

        // Real servers: TCP that answers "pong", UDP echo.
        let tcp = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let tport = tcp.local_addr().unwrap().port();
        tokio::spawn(async move {
            let (mut c, _) = tcp.accept().await.unwrap();
            let mut b = [0u8; 4];
            c.read_exact(&mut b).await.unwrap();
            assert_eq!(&b, b"ping");
            c.write_all(b"pong").await.unwrap();
        });
        let udp = tokio::net::UdpSocket::bind("127.0.0.1:0").await.unwrap();
        let uport = udp.local_addr().unwrap().port();
        tokio::spawn(async move {
            let mut b = [0u8; 64];
            let (n, from) = udp.recv_from(&mut b).await.unwrap();
            udp.send_to(&b[..n], from).await.unwrap();
        });

        let (dev, mut app) = tokio::io::duplex(1 << 20);
        let started = tunnel::start(dev, "test", 10).unwrap();
        let me = [10, 0, 0, 2];
        let lo = [127, 0, 0, 1];

        // Reads packets the tunnel sends back to the "app" (the duplex may join them).
        let mut pending: Vec<u8> = Vec::new();
        let mut next = |pending: &mut Vec<u8>| -> Option<Vec<u8>> {
            if pending.len() < 4 {
                return None;
            }
            let len = u16::from_be_bytes([pending[2], pending[3]]) as usize;
            if pending.len() < len {
                return None;
            }
            Some(pending.drain(..len).collect())
        };
        async fn read_more(app: &mut tokio::io::DuplexStream, pending: &mut Vec<u8>) {
            let mut b = [0u8; 4096];
            let n = tokio::time::timeout(Duration::from_secs(5), app.read(&mut b))
                .await
                .expect("the tunnel answered")
                .unwrap();
            pending.extend_from_slice(&b[..n]);
        }

        // UDP round trip.
        let mut pkt = Vec::new();
        PacketBuilder::ipv4(me, lo, 64)
            .udp(5555, uport)
            .write(&mut pkt, b"hello")
            .unwrap();
        app.write_all(&pkt).await.unwrap();
        let reply = loop {
            if let Some(p) = next(&mut pending) {
                break p;
            }
            read_more(&mut app, &mut pending).await;
        };
        match SlicedPacket::from_ip(&reply).unwrap().transport {
            Some(TransportSlice::Udp(u)) => assert_eq!(u.payload(), b"hello"),
            other => panic!("expected UDP, got {other:?}"),
        }

        // TCP: handshake, send "ping", get "pong".
        let mut seq = 1000u32;
        let mut pkt = Vec::new();
        PacketBuilder::ipv4(me, lo, 64)
            .tcp(40000, tport, seq, 65535)
            .syn()
            .write(&mut pkt, &[])
            .unwrap();
        app.write_all(&pkt).await.unwrap();
        seq += 1;
        let mut server_seq = 0u32;
        let mut got = Vec::new();
        let mut sent = false;
        for _ in 0..50 {
            while let Some(p) = next(&mut pending) {
                if let Some(TransportSlice::Tcp(t)) = SlicedPacket::from_ip(&p).unwrap().transport {
                    if t.syn() && t.ack() {
                        server_seq = t.sequence_number().wrapping_add(1);
                        let mut a = Vec::new();
                        PacketBuilder::ipv4(me, lo, 64)
                            .tcp(40000, tport, seq, 65535)
                            .ack(server_seq)
                            .write(&mut a, &[])
                            .unwrap();
                        app.write_all(&a).await.unwrap();
                        // A TUN device keeps packets apart; this byte pipe doesn't, so wait a moment.
                        tokio::time::sleep(Duration::from_millis(50)).await;
                        let mut d = Vec::new();
                        PacketBuilder::ipv4(me, lo, 64)
                            .tcp(40000, tport, seq, 65535)
                            .ack(server_seq)
                            .psh()
                            .write(&mut d, b"ping")
                            .unwrap();
                        app.write_all(&d).await.unwrap();
                        seq += 4;
                        sent = true;
                    } else if !t.payload().is_empty() {
                        got.extend_from_slice(t.payload());
                        server_seq = t.sequence_number().wrapping_add(t.payload().len() as u32);
                        let mut a = Vec::new();
                        PacketBuilder::ipv4(me, lo, 64)
                            .tcp(40000, tport, seq, 65535)
                            .ack(server_seq)
                            .write(&mut a, &[])
                            .unwrap();
                        app.write_all(&a).await.unwrap();
                    }
                }
            }
            if got == b"pong" {
                break;
            }
            read_more(&mut app, &mut pending).await;
        }
        assert!(sent, "no SYN-ACK came back");
        assert_eq!(got, b"pong");

        // Everything in both directions was recorded, behind a blank Ethernet header.
        let p = poll(PollArgs {
            id: started.id.clone(),
            since: 0,
        })
        .unwrap();
        let all: String = p.frames.iter().map(|f| f.data.clone()).collect();
        for needle in [&b"hello"[..], b"ping", b"pong"] {
            assert!(
                all.contains(&hex::encode(needle)),
                "{} not captured",
                String::from_utf8_lossy(needle)
            );
        }
        assert!(p
            .frames
            .iter()
            .all(|f| f.data.starts_with("0000000000000000000000000800")));
        stop(IdArgs { id: started.id.clone() }).unwrap();
        close(IdArgs { id: started.id }).unwrap();
    }

    /// Needs CAP_NET_RAW, for example: unshare -rn sh -c 'ip link set lo up && cargo test -- --ignored loopback'
    #[cfg(target_os = "linux")]
    #[test]
    #[ignore]
    fn captures_loopback_traffic() {
        let s = start(StartArgs {
            iface: "lo".into(),
            seconds: 5,
            max_packets: 0,
        })
        .expect("capture");
        let sock = std::net::UdpSocket::bind("127.0.0.1:0").unwrap();
        for _ in 0..3 {
            sock.send_to(b"fluidnettest-capture-test", "127.0.0.1:9").unwrap();
            std::thread::sleep(Duration::from_millis(50));
        }
        std::thread::sleep(Duration::from_millis(400));
        stop(IdArgs { id: s.id.clone() }).unwrap();
        std::thread::sleep(Duration::from_millis(400));
        let p = poll(PollArgs {
            id: s.id.clone(),
            since: 0,
        })
        .unwrap();
        let needle = hex::encode(b"fluidnettest-capture-test");
        assert!(
            p.frames.iter().filter(|f| f.data.contains(&needle)).count() >= 3,
            "got {} frames",
            p.frames.len()
        );
        assert!(!p.running);
        close(IdArgs { id: s.id }).unwrap();
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn linux_start_reports_permission_or_runs() {
        // Without CAP_NET_RAW this must fail with the plain-language permission message.
        match start(StartArgs {
            iface: "lo".into(),
            seconds: 1,
            max_packets: 1,
        }) {
            Ok(s) => {
                close(IdArgs { id: s.id }).unwrap();
            }
            Err(e) => assert!(e.contains("permission"), "{e}"),
        }
    }
}
