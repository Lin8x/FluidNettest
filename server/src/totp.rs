// Two-step sign-in codes (TOTP, RFC 6238: HMAC-SHA1, 6 digits, 30-second steps) with RustCrypto's
// hmac and sha1, and one-time codes (recovery codes, pairing codes) in a form people can type.

use hmac::{Hmac, Mac};
use sha1::Sha1;

pub const STEP: i64 = 30;
const B32: &[u8; 32] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
/// Codes people type: no 0/O, 1/I/L, 8/B, 5/S.
const TYPABLE: &[u8] = b"ACDEFGHJKMNPQRTUVWXYZ234679";

pub fn base32(bytes: &[u8]) -> String {
    let mut out = String::new();
    let (mut buf, mut bits) = (0u32, 0);
    for &b in bytes {
        buf = (buf << 8) | b as u32;
        bits += 8;
        while bits >= 5 {
            out.push(B32[((buf >> (bits - 5)) & 31) as usize] as char);
            bits -= 5;
        }
    }
    if bits > 0 {
        out.push(B32[((buf << (5 - bits)) & 31) as usize] as char);
    }
    out
}

pub fn unbase32(s: &str) -> Option<Vec<u8>> {
    let (mut out, mut buf, mut bits) = (Vec::new(), 0u32, 0);
    for c in s.chars().filter(|c| !c.is_whitespace() && *c != '=') {
        let v = B32.iter().position(|&b| b as char == c.to_ascii_uppercase())? as u32;
        buf = (buf << 5) | v;
        bits += 5;
        if bits >= 8 {
            out.push((buf >> (bits - 8)) as u8);
            bits -= 8;
        }
    }
    Some(out)
}

pub fn new_secret() -> String {
    use rand::RngCore;
    let mut b = [0u8; 20];
    rand::rng().fill_bytes(&mut b);
    base32(&b)
}

/// The code for one 30-second step.
pub fn code_at(secret: &[u8], step: i64) -> u32 {
    let mut mac = Hmac::<Sha1>::new_from_slice(secret).expect("HMAC takes any key length");
    mac.update(&(step as u64).to_be_bytes());
    let h = mac.finalize().into_bytes();
    let o = (h[19] & 0x0f) as usize;
    let n = u32::from_be_bytes([h[o] & 0x7f, h[o + 1], h[o + 2], h[o + 3]]);
    n % 1_000_000
}

/// The step a typed code matches (one step of clock drift either way), if it's later than `last`
/// (so a code can't be used twice).
pub fn check(secret_b32: &str, code: &str, now: i64, last: i64) -> Option<i64> {
    let code: String = code.chars().filter(|c| !c.is_whitespace()).collect();
    if code.len() != 6 || !code.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    let want: u32 = code.parse().ok()?;
    let secret = unbase32(secret_b32)?;
    let cur = now / STEP;
    let mut hit = None;
    for step in [cur - 1, cur, cur + 1] {
        // Check every step so the time taken doesn't depend on which one matched.
        if constant_eq(code_at(&secret, step), want) && step > last && hit.is_none() {
            hit = Some(step);
        }
    }
    hit
}

fn constant_eq(a: u32, b: u32) -> bool {
    (a ^ b) == 0
}

/// otpauth:// link for authenticator apps (shown as a QR code and as the key in groups of 4).
pub fn uri(secret: &str, account: &str, issuer: &str) -> String {
    let enc = |s: &str| {
        s.bytes()
            .map(|b| match b {
                b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'.' | b'_' | b'~' => (b as char).to_string(),
                _ => format!("%{b:02X}"),
            })
            .collect::<String>()
    };
    format!(
        "otpauth://totp/{}:{}?secret={secret}&issuer={}&algorithm=SHA1&digits=6&period=30",
        enc(issuer),
        enc(account),
        enc(issuer)
    )
}

/// A random code like `K7QM-4XRT` (about 38 bits), for recovery and pairing.
pub fn typable_code() -> String {
    use rand::Rng;
    let mut r = rand::rng();
    let mut s = String::with_capacity(9);
    for i in 0..8 {
        if i == 4 {
            s.push('-');
        }
        s.push(TYPABLE[r.random_range(0..TYPABLE.len())] as char);
    }
    s
}

/// Canonical form of a typed code: upper case, without spaces or dashes.
pub fn normalize_code(s: &str) -> String {
    s.chars()
        .filter(|c| c.is_ascii_alphanumeric())
        .map(|c| c.to_ascii_uppercase())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rfc6238_vectors() {
        // RFC 6238 appendix B, SHA-1 secret "12345678901234567890", last 6 digits.
        let s = b"12345678901234567890";
        assert_eq!(code_at(s, 59 / STEP), 287082);
        assert_eq!(code_at(s, 1111111109 / STEP), 81804);
        assert_eq!(code_at(s, 1234567890 / STEP), 5924);
        assert_eq!(code_at(s, 2000000000 / STEP), 279037);
    }

    #[test]
    fn base32_round_trip_and_drift() {
        let b = b"12345678901234567890";
        let s = base32(b);
        assert_eq!(s, "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
        assert_eq!(unbase32(&s.to_lowercase()).unwrap(), b);
        let now = 1_700_000_000;
        let code = format!("{:06}", code_at(b, now / STEP - 1));
        assert_eq!(check(&s, &code, now, 0), Some(now / STEP - 1)); // one step of drift
        assert_eq!(check(&s, &code, now, now / STEP - 1), None); // not twice
        let old = format!("{:06}", code_at(b, now / STEP - 3));
        assert_eq!(check(&s, &old, now, 0), None);
        assert_eq!(check(&s, "12345", now, 0), None);
    }

    #[test]
    fn typable_codes() {
        let c = typable_code();
        assert_eq!(c.len(), 9);
        assert_eq!(&c[4..5], "-");
        assert_eq!(normalize_code(" k7qm 4xrt "), "K7QM4XRT");
    }
}
