// Find nearby: announces the server on the local network with mDNS/DNS-SD as
// `_fluidnettest._tcp.local`, so the apps can list it. The TXT record has the version, a friendly
// name and the API path. It never carries codes, tokens or keys. Needs UDP 5353 and the server's
// port open on the LAN; in Docker it only reaches the LAN with host networking. FNT_DISCOVERY=off
// turns it off.

use mdns_sd::{ServiceDaemon, ServiceInfo};

pub const SERVICE: &str = "_fluidnettest._tcp.local.";

pub struct Announcer(ServiceDaemon);

impl Drop for Announcer {
    fn drop(&mut self) {
        let _ = self.0.shutdown();
    }
}

pub fn announce(port: u16, version: &str) -> Result<Announcer, String> {
    let host = hostname();
    let daemon = ServiceDaemon::new().map_err(|e| e.to_string())?;
    let props = [("v", version), ("name", host.as_str()), ("api", "/api/v1")];
    let info = ServiceInfo::new(SERVICE, &host, &format!("{host}.local."), "", port, &props[..])
        .map_err(|e| e.to_string())?
        .enable_addr_auto();
    daemon.register(info).map_err(|e| e.to_string())?;
    Ok(Announcer(daemon))
}

fn hostname() -> String {
    let raw = std::env::var("FNT_NAME")
        .ok()
        .or_else(|| std::fs::read_to_string("/etc/hostname").ok())
        .or_else(|| std::env::var("HOSTNAME").ok())
        .or_else(|| std::env::var("COMPUTERNAME").ok())
        .unwrap_or_else(|| "fluidnettest".into());
    let clean: String = raw
        .trim()
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' { c } else { '-' })
        .take(63)
        .collect();
    if clean.is_empty() {
        "fluidnettest".into()
    } else {
        clean
    }
}

#[cfg(test)]
mod tests {
    use mdns_sd::{ServiceDaemon, ServiceEvent};
    use std::time::{Duration, Instant};

    // Needs multicast on the machine running the tests, so CI skips it: cargo test -- --ignored
    #[test]
    #[ignore]
    fn announces_and_can_be_found() {
        let _a = super::announce(48123, "9.9.9").unwrap();
        let browser = ServiceDaemon::new().unwrap();
        let rx = browser.browse(super::SERVICE).unwrap();
        let end = Instant::now() + Duration::from_secs(6);
        let mut found = None;
        while Instant::now() < end && found.is_none() {
            if let Ok(ServiceEvent::ServiceResolved(info)) = rx.recv_timeout(Duration::from_millis(300)) {
                if info.get_port() == 48123 {
                    found = Some(info);
                }
            }
        }
        let info = found.expect("the announcement wasn't seen");
        assert_eq!(info.get_property_val_str("v"), Some("9.9.9"));
        assert!(!info.get_addresses().is_empty());
        let _ = browser.shutdown();
    }
}
