//! Nearby Bluetooth devices. Android scans through the app's plugin (src-tauri); Linux desktops
//! through BlueZ's `bluetoothctl`. The interface spots trackers from what each device advertises.

use crate::Res;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
pub struct BtDevice {
    pub address: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub rssi: Option<i32>,
    /// Bluetooth SIG company IDs from the manufacturer data (76 is Apple, 117 Samsung).
    #[serde(default)]
    pub companies: Vec<u32>,
    /// The first byte of each manufacturer data block, which says what kind of message it is.
    #[serde(default)]
    pub kinds: Vec<u32>,
    /// 16-bit service UUIDs, as hex ("feed").
    #[serde(default)]
    pub services: Vec<String>,
    /// The address changes over time (random), as trackers' do.
    #[serde(default)]
    pub random: bool,
}

/// Parses what `bluetoothctl --timeout N scan on` prints.
pub fn parse_bluetoothctl(text: &str) -> Vec<BtDevice> {
    let mut out: Vec<BtDevice> = Vec::new();
    for raw in text.lines() {
        // Strip the colour codes bluetoothctl adds.
        let line: String = {
            let mut s = String::new();
            let mut esc = false;
            for c in raw.chars() {
                if c == '\x1b' {
                    esc = true;
                } else if esc {
                    if c.is_ascii_alphabetic() {
                        esc = false;
                    }
                } else {
                    s.push(c);
                }
            }
            s
        };
        let Some(i) = line.find("Device ") else { continue };
        let rest = &line[i + 7..];
        let mut w = rest.splitn(2, ' ');
        let addr = w.next().unwrap_or("").to_ascii_lowercase();
        if addr.len() != 17 {
            continue;
        }
        let tail = w.next().unwrap_or("").trim();
        let idx = match out.iter().position(|d| d.address == addr) {
            Some(i) => i,
            None => {
                out.push(BtDevice {
                    address: addr.clone(),
                    ..Default::default()
                });
                out.len() - 1
            }
        };
        let d = &mut out[idx];
        if let Some(r) = tail.strip_prefix("RSSI:") {
            // "RSSI: -60" or "RSSI: 0xffffffc4 (-60)"
            let r = r.trim();
            let n = r.rsplit_once('(').map(|(_, x)| x.trim_end_matches(')')).unwrap_or(r);
            d.rssi = n.trim().parse().ok();
        } else if let Some(m) = tail.strip_prefix("ManufacturerData Key:") {
            let m = m.trim();
            let id = m
                .strip_prefix("0x")
                .and_then(|h| u32::from_str_radix(h.split_whitespace().next().unwrap_or(""), 16).ok());
            if let Some(id) = id.filter(|i| !d.companies.contains(i)) {
                d.companies.push(id);
            }
        } else if let Some(u) = tail.strip_prefix("UUIDs:") {
            let u = u.trim().to_ascii_lowercase();
            // 0000feed-0000-1000-8000-00805f9b34fb
            if u.len() >= 8 && u.ends_with("-0000-1000-8000-00805f9b34fb") {
                let s = u[4..8].to_string();
                if !d.services.contains(&s) {
                    d.services.push(s);
                }
            }
        } else if !tail.contains(':')
            && !tail.is_empty()
            && d.name.is_empty()
            && tail.replace('-', ":").to_ascii_lowercase() != addr
        {
            d.name = tail.to_string();
        }
    }
    out
}

/// Scans for `seconds`. Android uses the plugin instead.
pub fn scan(seconds: u32) -> Res<Vec<BtDevice>> {
    if !cfg!(target_os = "linux") {
        return Err("Bluetooth scanning works in the Android app and on Linux desktops.".into());
    }
    let secs = seconds.clamp(3, 30).to_string();
    let t = crate::netinfo::command("bluetoothctl", &["--timeout", &secs, "scan", "on"]).ok_or(
        "Bluetooth scanning on Linux uses BlueZ (bluetoothctl), which isn't available here, or Bluetooth is off.",
    )?;
    let mut l = parse_bluetoothctl(&t);
    l.sort_by_key(|d| std::cmp::Reverse(d.rssi.unwrap_or(-200)));
    Ok(l)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn bluetoothctl() {
        let t = "Discovery started\n[CHG] Controller 00:1A:7D:DA:71:13 Discovering: yes\n\x1b[0;92m[NEW]\x1b[0m Device 4C:8B:30:11:22:33 Kitchen Speaker\n[NEW] Device 7A:10:20:30:40:50 7A-10-20-30-40-50\n[CHG] Device 7A:10:20:30:40:50 RSSI: 0xffffffc4 (-60)\n[CHG] Device 7A:10:20:30:40:50 ManufacturerData Key: 0x004c\n[CHG] Device 4C:8B:30:11:22:33 RSSI: -71\n[CHG] Device 4C:8B:30:11:22:33 UUIDs: 0000feed-0000-1000-8000-00805f9b34fb\n";
        let l = parse_bluetoothctl(t);
        assert_eq!(l.len(), 2);
        assert_eq!(l[0].name, "Kitchen Speaker");
        assert_eq!(l[0].rssi, Some(-71));
        assert_eq!(l[0].services, vec!["feed"]);
        assert_eq!(l[1].name, "");
        assert_eq!(l[1].rssi, Some(-60));
        assert_eq!(l[1].companies, vec![76]);
    }
}
