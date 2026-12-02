//! MAC address vendor lookup from the IEEE OUI registry (bundled, compressed).
//!
//! Data: IEEE MA-L registry via the oui-data package (BSD-2-Clause, see NOTICE).

use std::collections::HashMap;
use std::io::Read;
use std::sync::OnceLock;

static DATA: &[u8] = include_bytes!("oui.txt.gz");

fn table() -> &'static HashMap<u32, String> {
    static T: OnceLock<HashMap<u32, String>> = OnceLock::new();
    T.get_or_init(|| {
        let mut text = String::new();
        let _ = flate2::read::GzDecoder::new(DATA).read_to_string(&mut text);
        text.lines()
            .filter_map(|l| {
                let (k, v) = l.split_once('\t')?;
                Some((u32::from_str_radix(k, 16).ok()?, v.to_string()))
            })
            .collect()
    })
}

/// The vendor of a MAC address, or "Private (random)" for locally administered addresses, which
/// phones and laptops use for privacy.
pub fn vendor(mac: &str) -> Option<String> {
    let hex: String = mac.chars().filter(|c| c.is_ascii_hexdigit()).collect();
    if hex.len() < 6 {
        return None;
    }
    let first = u8::from_str_radix(&hex[..2], 16).ok()?;
    if first & 0x02 != 0 {
        return Some("Private (random) address".into());
    }
    table().get(&u32::from_str_radix(&hex[..6], 16).ok()?).cloned()
}

#[cfg(test)]
mod tests {
    #[test]
    fn lookups() {
        assert!(super::vendor("00:00:00:11:22:33").unwrap().contains("XEROX"));
        assert_eq!(super::vendor("da:a1:19:00:00:01").unwrap(), "Private (random) address");
        assert!(super::vendor("zz").is_none());
    }
}
