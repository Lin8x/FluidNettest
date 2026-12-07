// Find nearby: lists FluidNettest servers announced on the local network
// (`_fluidnettest._tcp.local`, see server/src/discovery.rs). Only private addresses are returned.

use mdns_sd::{ServiceDaemon, ServiceEvent};
use serde::Serialize;
use std::net::IpAddr;
use std::time::{Duration, Instant};

#[derive(Serialize, Clone)]
pub struct Nearby {
    pub name: String,
    pub version: String,
    pub port: u16,
    pub addresses: Vec<String>,
}

fn private(ip: &IpAddr) -> bool {
    match ip {
        IpAddr::V4(v) => {
            v.is_private() || v.is_link_local() || (v.octets()[0] == 100 && (64..128).contains(&v.octets()[1]))
        }
        IpAddr::V6(v) => (v.segments()[0] & 0xfe00) == 0xfc00 || (v.segments()[0] & 0xffc0) == 0xfe80,
    }
}

#[tauri::command]
pub async fn discover_servers(timeout_ms: Option<u64>) -> Result<Vec<Nearby>, String> {
    let wait = Duration::from_millis(timeout_ms.unwrap_or(3000).clamp(500, 10_000));
    tokio::task::spawn_blocking(move || {
        let d = ServiceDaemon::new().map_err(|e| format!("Find nearby couldn't start: {e}"))?;
        let rx = d.browse("_fluidnettest._tcp.local.").map_err(|e| e.to_string())?;
        let end = Instant::now() + wait;
        let mut found: Vec<Nearby> = Vec::new();
        while let Some(left) = end.checked_duration_since(Instant::now()) {
            let Ok(ev) = rx.recv_timeout(left.min(Duration::from_millis(250))) else {
                continue;
            };
            if let ServiceEvent::ServiceResolved(info) = ev {
                let mut addresses: Vec<String> = info
                    .get_addresses()
                    .iter()
                    .filter(|a| private(a))
                    .map(|a| a.to_string())
                    .collect();
                addresses.sort();
                if addresses.is_empty() {
                    continue;
                }
                let name = info
                    .get_property_val_str("name")
                    .unwrap_or_else(|| info.get_hostname().trim_end_matches('.'))
                    .to_string();
                let n = Nearby {
                    name,
                    version: info.get_property_val_str("v").unwrap_or("").to_string(),
                    port: info.get_port(),
                    addresses,
                };
                if !found.iter().any(|f| f.name == n.name && f.port == n.port) {
                    found.push(n);
                }
            }
        }
        let _ = d.shutdown();
        Ok(found)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    #[test]
    fn only_private_addresses() {
        for (ip, ok) in [
            ("192.168.1.5", true),
            ("10.0.0.2", true),
            ("100.84.12.7", true),
            ("8.8.8.8", false),
            ("fd00::1", true),
            ("2001:db8::1", false),
        ] {
            assert_eq!(super::private(&ip.parse().unwrap()), ok, "{ip}");
        }
    }
}
