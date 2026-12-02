//! Wake-on-LAN: sends a magic packet to wake a sleeping computer.

use crate::{err, Res};

/// Parses `aa:bb:cc:dd:ee:ff`, `aa-bb-...` or `aabb.ccdd.eeff`.
pub fn parse_mac(mac: &str) -> Res<[u8; 6]> {
    let hex: String = mac.chars().filter(|c| c.is_ascii_hexdigit()).collect();
    if hex.len() != 12 {
        return Err(format!("{mac} isn't a MAC address"));
    }
    let mut out = [0u8; 6];
    for (i, b) in out.iter_mut().enumerate() {
        *b = u8::from_str_radix(&hex[i * 2..i * 2 + 2], 16).map_err(|_| format!("{mac} isn't a MAC address"))?;
    }
    Ok(out)
}

pub fn magic_packet(mac: [u8; 6]) -> Vec<u8> {
    let mut p = vec![0xffu8; 6];
    for _ in 0..16 {
        p.extend_from_slice(&mac);
    }
    p
}

/// Sends the packet to the broadcast address (default 255.255.255.255) on port 9.
pub async fn wake(mac: &str, broadcast: Option<String>, port: Option<u16>) -> Res<String> {
    let mac = parse_mac(mac)?;
    let sock = tokio::net::UdpSocket::bind("0.0.0.0:0")
        .await
        .map_err(err("Can't open a socket"))?;
    sock.set_broadcast(true).map_err(err("Can't broadcast"))?;
    let to = format!(
        "{}:{}",
        broadcast
            .as_deref()
            .filter(|b| !b.is_empty())
            .unwrap_or("255.255.255.255"),
        port.unwrap_or(9)
    );
    let p = magic_packet(mac);
    for _ in 0..3 {
        sock.send_to(&p, &to).await.map_err(err("Can't send the packet"))?;
    }
    Ok(format!("Sent the wake-up packet to {to}"))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn packet() {
        let m = parse_mac("AA-bb-cc-dd-ee-01").unwrap();
        let p = magic_packet(m);
        assert_eq!(p.len(), 102);
        assert_eq!(&p[6..12], &m);
        assert!(parse_mac("zz").is_err());
        assert_eq!(parse_mac("aabb.ccdd.ee01").unwrap(), m);
    }
}
