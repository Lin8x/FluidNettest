//! Nearby Wi-Fi networks, from the system's own scanner.
//!
//! - Linux: NetworkManager (`nmcli`), which any user may ask for a scan.
//! - Windows: `netsh wlan show networks mode=bssid`.
//! - macOS: `system_profiler SPAirPortDataType -json` (macOS hides access point addresses).
//! - Android: the app's native plugin (WifiManager), see src-tauri. iOS lets no app list networks.
//!
//! Everything else (heatmaps, channels, issues, reports) is worked out from these rows in the
//! interface, so a survey made on any platform reads the same.

use serde::{Deserialize, Serialize};

/// One access point (one BSSID) as the scanner saw it.
#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
pub struct WifiNet {
    pub ssid: String,
    /// The access point's address. Empty where the system hides it (macOS).
    pub bssid: String,
    /// Signal in dBm.
    pub signal: i32,
    /// Noise floor in dBm, where the system reports it (macOS).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub noise: Option<i32>,
    pub channel: u32,
    pub freq: u32,
    /// "2.4", "5" or "6" (GHz).
    pub band: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub width: Option<u32>,
    /// What the system calls its security, for example "WPA2 WPA3" or "Open".
    pub security: String,
    /// Wi-Fi standard where known: "802.11ax" and so on.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub standard: String,
    /// The network this device is connected to.
    #[serde(default)]
    pub connected: bool,
    /// Maker of the access point, from its address.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub vendor: Option<String>,
    /// Wi-Fi Protected Setup is on (Android and nmcli say so).
    #[serde(default)]
    pub wps: bool,
}

/// The band of a frequency in MHz.
pub fn band_of(freq: u32) -> &'static str {
    match freq {
        2400..=2500 => "2.4",
        5925..=7125 => "6",
        4900..=5924 => "5",
        _ => "",
    }
}

/// Channel number of a centre frequency in MHz.
pub fn channel_of(freq: u32) -> u32 {
    match freq {
        2484 => 14,
        2412..=2472 => (freq - 2407) / 5,
        5955..=7115 => (freq - 5950) / 5,
        4900..=5924 => (freq - 5000) / 5,
        _ => 0,
    }
}

/// Centre frequency of a channel in a band.
pub fn freq_of(channel: u32, band: &str) -> u32 {
    match band {
        "2.4" if channel == 14 => 2484,
        "2.4" => 2407 + channel * 5,
        "6" => 5950 + channel * 5,
        _ => 5000 + channel * 5,
    }
}

/// nmcli's SIGNAL is a 0 to 100 quality; this is the usual mapping back to dBm.
pub fn quality_to_dbm(q: i32) -> i32 {
    q.clamp(0, 100) / 2 - 100
}

fn fill(mut n: WifiNet) -> WifiNet {
    if n.band.is_empty() && n.freq == 0 && (1..=14).contains(&n.channel) {
        n.band = "2.4".into();
    }
    if n.freq == 0 && n.channel > 0 {
        n.freq = freq_of(n.channel, &n.band);
    }
    if n.channel == 0 && n.freq > 0 {
        n.channel = channel_of(n.freq);
    }
    if n.band.is_empty() {
        n.band = band_of(n.freq).to_string();
    }
    if !n.bssid.is_empty() {
        n.bssid = n.bssid.to_ascii_lowercase();
        n.vendor = crate::oui::vendor(&n.bssid);
    }
    if n.security.trim().is_empty() || n.security == "--" {
        n.security = "Open".into();
    }
    n
}

/// Splits one line of `nmcli -t -e yes` output on the colons it didn't escape.
fn nmcli_fields(line: &str) -> Vec<String> {
    let mut out = vec![String::new()];
    let mut esc = false;
    for c in line.chars() {
        if esc {
            out.last_mut().unwrap().push(c);
            esc = false;
        } else if c == '\\' {
            esc = true;
        } else if c == ':' {
            out.push(String::new());
        } else {
            out.last_mut().unwrap().push(c);
        }
    }
    out
}

/// Fields asked of nmcli, in this order.
pub const NMCLI_FIELDS: &str = "IN-USE,SSID,BSSID,CHAN,FREQ,SIGNAL,SECURITY,BANDWIDTH,WPA-FLAGS,RSN-FLAGS";

/// Parses `nmcli -t -e yes -f <NMCLI_FIELDS> device wifi list`.
pub fn parse_nmcli(text: &str) -> Vec<WifiNet> {
    text.lines()
        .filter(|l| !l.trim().is_empty())
        .filter_map(|l| {
            let f = nmcli_fields(l);
            if f.len() < 7 {
                return None;
            }
            let num = |s: &str| {
                s.split_whitespace()
                    .next()
                    .and_then(|x| x.parse::<u32>().ok())
                    .unwrap_or(0)
            };
            let freq = num(&f[4]);
            let width = f.get(7).map(|s| num(s)).filter(|w| *w > 0);
            Some(fill(WifiNet {
                connected: f[0].trim() == "*",
                ssid: f[1].clone(),
                bssid: f[2].clone(),
                channel: num(&f[3]),
                freq,
                signal: quality_to_dbm(f[5].trim().parse().unwrap_or(0)),
                security: f[6].trim().to_string(),
                width,
                ..Default::default()
            }))
        })
        .collect()
}

/// Parses `netsh wlan show networks mode=bssid` (English Windows).
pub fn parse_netsh(text: &str) -> Vec<WifiNet> {
    let mut out = Vec::new();
    let mut ssid = String::new();
    let mut auth = String::new();
    let mut cur: Option<WifiNet> = None;
    for raw in text.lines() {
        let line = raw.trim();
        let Some((k, v)) = line.split_once(':') else { continue };
        let k = k.trim();
        let v = v.trim();
        if k.starts_with("SSID") {
            if let Some(n) = cur.take() {
                out.push(fill(n));
            }
            ssid = v.to_string();
            auth.clear();
        } else if k == "Authentication" {
            auth = v.to_string();
        } else if k.starts_with("BSSID") {
            if let Some(n) = cur.take() {
                out.push(fill(n));
            }
            cur = Some(WifiNet {
                ssid: ssid.clone(),
                bssid: v.to_string(),
                security: auth.clone(),
                ..Default::default()
            });
        } else if let Some(n) = cur.as_mut() {
            match k {
                "Signal" => n.signal = quality_to_dbm(v.trim_end_matches('%').trim().parse().unwrap_or(0)),
                "Radio type" => n.standard = v.to_string(),
                "Band" => n.band = v.split_whitespace().next().unwrap_or("").to_string(),
                "Channel" => n.channel = v.parse().unwrap_or(0),
                _ => {}
            }
        }
    }
    if let Some(n) = cur.take() {
        out.push(fill(n));
    }
    out
}

/// Parses `system_profiler SPAirPortDataType -json` (macOS 13 and later).
pub fn parse_macos(v: &serde_json::Value) -> Vec<WifiNet> {
    let mut out = Vec::new();
    let ifaces = v["SPAirPortDataType"]
        .as_array()
        .into_iter()
        .flatten()
        .flat_map(|x| x["spairport_airport_interfaces"].as_array().into_iter().flatten());
    for i in ifaces {
        let mut add = |n: &serde_json::Value, connected: bool| {
            let ch = n["spairport_network_channel"].as_str().unwrap_or("");
            // "36 (5GHz, 80MHz)"
            let channel = ch.split_whitespace().next().and_then(|c| c.parse().ok()).unwrap_or(0);
            let band = if ch.contains("6GHz") {
                "6"
            } else if ch.contains("5GHz") {
                "5"
            } else {
                "2.4"
            };
            let width = ch.split(|c: char| !c.is_ascii_digit() && c != 'M').find_map(|p| {
                p.strip_suffix("MHz")
                    .or(p.strip_suffix("M"))
                    .and_then(|w| w.parse().ok())
            });
            let sn = n["spairport_signal_noise"].as_str().unwrap_or("");
            let mut nums = sn
                .split('/')
                .map(|p| p.trim().trim_end_matches("dBm").trim().parse::<i32>().ok());
            let signal = nums.next().flatten().unwrap_or(-100);
            let noise = nums.next().flatten();
            let sec = n["spairport_security_mode"]
                .as_str()
                .unwrap_or("")
                .trim_start_matches("spairport_security_mode_")
                .replace('_', " ");
            out.push(fill(WifiNet {
                ssid: n["_name"].as_str().unwrap_or("").to_string(),
                signal,
                noise,
                channel,
                band: band.into(),
                width,
                security: if sec == "none" {
                    "Open".into()
                } else {
                    sec.to_uppercase()
                        .replace("PERSONAL", "Personal")
                        .replace("ENTERPRISE", "Enterprise")
                },
                standard: n["spairport_network_phymode"].as_str().unwrap_or("").to_string(),
                connected,
                ..Default::default()
            }));
        };
        if let Some(c) = i.get("spairport_current_network_information") {
            add(c, true);
        }
        for n in i["spairport_airport_other_local_wireless_networks"]
            .as_array()
            .into_iter()
            .flatten()
        {
            add(n, false);
        }
    }
    out
}

/// Scans with the system's scanner. Android goes through the app's plugin instead.
pub fn scan() -> crate::Res<Vec<WifiNet>> {
    let mut list = if cfg!(target_os = "linux") {
        let t = crate::netinfo::command(
            "nmcli",
            &[
                "-t",
                "-e",
                "yes",
                "-f",
                NMCLI_FIELDS,
                "device",
                "wifi",
                "list",
                "--rescan",
                "auto",
            ],
        )
        .ok_or("Wi-Fi scanning on Linux uses NetworkManager (nmcli), which isn't available here.")?;
        parse_nmcli(&t)
    } else if cfg!(windows) {
        let t = crate::netinfo::command("netsh", &["wlan", "show", "networks", "mode=bssid"])
            .ok_or("Windows didn't list Wi-Fi networks. Is Wi-Fi on, and is location allowed for desktop apps?")?;
        parse_netsh(&t)
    } else if cfg!(target_os = "macos") {
        let t = crate::netinfo::command("system_profiler", &["SPAirPortDataType", "-json"])
            .ok_or("macOS didn't list Wi-Fi networks.")?;
        parse_macos(&serde_json::from_str(&t).map_err(|e| e.to_string())?)
    } else if cfg!(target_os = "ios") {
        return Err("iOS doesn't let apps list Wi-Fi networks. Speed, latency and loss still work.".into());
    } else {
        return Err("Wi-Fi scanning isn't available on this system.".into());
    };
    list.sort_by_key(|n| std::cmp::Reverse(n.signal));
    Ok(list)
}

/// Rows the Android plugin returns (WifiManager.getScanResults) turned into the same shape.
pub fn from_android(v: &serde_json::Value) -> Vec<WifiNet> {
    let mut list: Vec<WifiNet> = v["networks"]
        .as_array()
        .into_iter()
        .flatten()
        .map(|n| {
            let caps = n["capabilities"].as_str().unwrap_or("");
            let mut sec = Vec::new();
            for (tag, name) in [
                ("SAE", "WPA3"),
                ("RSN", "WPA2"),
                ("WPA-", "WPA"),
                ("WEP", "WEP"),
                ("OWE", "OWE"),
            ] {
                if caps.contains(&format!("[{tag}")) && !sec.contains(&name) {
                    sec.push(name);
                }
            }
            if caps.contains("EAP") {
                sec.push("Enterprise");
            }
            if caps.contains("TKIP") {
                sec.push("TKIP");
            }
            let std = match n["standard"].as_i64().unwrap_or(0) {
                4 => "802.11n",
                5 => "802.11ac",
                6 => "802.11ax",
                7 => "802.11ad",
                8 => "802.11be",
                1 => "802.11a/b/g",
                _ => "",
            };
            fill(WifiNet {
                ssid: n["ssid"].as_str().unwrap_or("").to_string(),
                bssid: n["bssid"].as_str().unwrap_or("").to_string(),
                signal: n["level"].as_i64().unwrap_or(-100) as i32,
                freq: n["frequency"].as_u64().unwrap_or(0) as u32,
                width: n["width"].as_u64().map(|w| w as u32).filter(|w| *w > 0),
                security: if sec.is_empty() { "Open".into() } else { sec.join(" ") },
                standard: std.into(),
                connected: n["connected"].as_bool().unwrap_or(false),
                wps: caps.contains("WPS"),
                ..Default::default()
            })
        })
        .collect();
    list.sort_by_key(|n| std::cmp::Reverse(n.signal));
    list
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn channels() {
        assert_eq!(channel_of(2412), 1);
        assert_eq!(channel_of(2437), 6);
        assert_eq!(channel_of(2484), 14);
        assert_eq!(channel_of(5180), 36);
        assert_eq!(channel_of(5955), 1);
        assert_eq!(freq_of(149, "5"), 5745);
        assert_eq!(band_of(6115), "6");
        assert_eq!(quality_to_dbm(70), -65);
    }

    #[test]
    fn nmcli() {
        let t = "*:Home\\:Net:AA\\:BB\\:CC\\:00\\:11\\:22:36:5180 MHz:84:WPA2 WPA3:80 MHz:(none):pair_ccmp group_ccmp psk sae\n :Cafe:11\\:22\\:33\\:44\\:55\\:66:6:2437 MHz:40::20 MHz:(none):(none)\n";
        let l = parse_nmcli(t);
        assert_eq!(l.len(), 2);
        assert_eq!(l[0].ssid, "Home:Net");
        assert_eq!(l[0].bssid, "aa:bb:cc:00:11:22");
        assert!(l[0].connected);
        assert_eq!(
            (l[0].channel, l[0].band.as_str(), l[0].signal, l[0].width),
            (36, "5", -58, Some(80))
        );
        assert_eq!(l[1].security, "Open");
        assert_eq!(l[1].band, "2.4");
    }

    #[test]
    fn netsh() {
        let t = "\nSSID 1 : Bakery Guest\n    Network type            : Infrastructure\n    Authentication          : WPA2-Personal\n    Encryption              : CCMP\n    BSSID 1                 : 9c:3d:cf:10:20:30\n         Signal             : 62%\n         Radio type         : 802.11ax\n         Band               : 5 GHz\n         Channel            : 44\n    BSSID 2                 : 9c:3d:cf:10:20:31\n         Signal             : 90%\n         Radio type         : 802.11n\n         Band               : 2.4 GHz\n         Channel            : 11\n\nSSID 2 : \n    Authentication          : Open\n    BSSID 1                 : 00:11:22:33:44:55\n         Signal             : 20%\n         Channel            : 1\n";
        let l = parse_netsh(t);
        assert_eq!(l.len(), 3);
        assert_eq!((l[0].channel, l[0].freq, l[0].signal), (44, 5220, -69));
        assert_eq!(l[1].band, "2.4");
        assert_eq!(l[1].freq, 2462);
        assert_eq!(l[2].security, "Open");
        assert_eq!(l[2].freq, 2412);
    }

    #[test]
    fn macos() {
        let v = serde_json::json!({"SPAirPortDataType":[{"spairport_airport_interfaces":[{"_name":"en0",
            "spairport_current_network_information":{"_name":"Home","spairport_network_channel":"36 (5GHz, 80MHz)","spairport_network_phymode":"802.11ax","spairport_security_mode":"spairport_security_mode_wpa2_personal","spairport_signal_noise":"-52 dBm / -93 dBm"},
            "spairport_airport_other_local_wireless_networks":[{"_name":"Upstairs","spairport_network_channel":"6 (2GHz, 20MHz)","spairport_security_mode":"spairport_security_mode_none","spairport_signal_noise":"-80 dBm / 0 dBm"}]}]}]});
        let l = parse_macos(&v);
        assert_eq!(l.len(), 2);
        assert!(l[0].connected);
        assert_eq!(
            (l[0].signal, l[0].noise, l[0].width, l[0].freq),
            (-52, Some(-93), Some(80), 5180)
        );
        assert_eq!(l[0].security, "WPA2 Personal");
        assert_eq!(l[1].security, "Open");
        assert_eq!(l[1].band, "2.4");
    }

    #[test]
    fn android() {
        let v = serde_json::json!({"networks":[{"ssid":"Clinic","bssid":"F0:9F:C2:01:02:03","level":-48,"frequency":5500,"width":80,"capabilities":"[RSN-PSK-CCMP][WPS][ESS]","standard":6,"connected":true},
            {"ssid":"Old","bssid":"00:11:22:33:44:55","level":-80,"frequency":2412,"capabilities":"[WPA-PSK-TKIP][ESS]","standard":4}]});
        let l = from_android(&v);
        assert_eq!(l[0].security, "WPA2");
        assert!(l[0].wps);
        assert_eq!((l[0].channel, l[0].standard.as_str()), (100, "802.11ax"));
        assert_eq!(l[1].security, "WPA TKIP");
    }
}
