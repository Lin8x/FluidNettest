//! Engagement scope: the networks and names a person is authorized to test.
//!
//! Active checks (port checks, discovery, audits) are refused for targets outside the scope of
//! the engagement they run in, unless the person confirms. Exclusions win over inclusions.

use ipnet::IpNet;
use serde::{Deserialize, Serialize};
use std::net::IpAddr;

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct Scope {
    /// CIDR ranges, addresses, host names, or `*.example.com`.
    #[serde(default)]
    pub include: Vec<String>,
    #[serde(default)]
    pub exclude: Vec<String>,
}

fn matches(rule: &str, target: &str) -> bool {
    let rule = rule.trim().to_ascii_lowercase();
    let target = target.trim().trim_end_matches('.').to_ascii_lowercase();
    if rule.is_empty() {
        return false;
    }
    if let Ok(ip) = target.parse::<IpAddr>() {
        if let Ok(net) = rule.parse::<IpNet>() {
            return net.contains(&ip);
        }
        return rule.parse::<IpAddr>().map(|r| r == ip).unwrap_or(false);
    }
    if let Some(base) = rule.strip_prefix("*.") {
        return target == base || target.ends_with(&format!(".{base}"));
    }
    rule.trim_end_matches('.') == target
}

impl Scope {
    /// True when the target is inside the scope. An empty scope allows nothing.
    pub fn allows(&self, target: &str) -> bool {
        // Strip a port or URL so `https://a.example.com:8443/x` checks `a.example.com`.
        let host = host_of(target);
        !self.exclude.iter().any(|r| matches(r, &host)) && self.include.iter().any(|r| matches(r, &host))
    }

    /// The targets outside the scope.
    pub fn outside<'a>(&self, targets: &'a [String]) -> Vec<&'a str> {
        targets.iter().filter(|t| !self.allows(t)).map(String::as_str).collect()
    }
}

/// The host part of a target that may be a URL or `host:port`.
pub fn host_of(target: &str) -> String {
    let t = target.trim();
    let t = t.split_once("://").map(|(_, r)| r).unwrap_or(t);
    let t = t.split(['/', '?', '#']).next().unwrap_or(t);
    let t = t.rsplit_once('@').map(|(_, h)| h).unwrap_or(t);
    if let Some(rest) = t.strip_prefix('[') {
        return rest.split(']').next().unwrap_or(rest).to_string();
    }
    if t.matches(':').count() == 1 {
        return t.split(':').next().unwrap_or(t).to_string();
    }
    t.to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn scope_rules() {
        let s = Scope {
            include: vec!["10.0.0.0/24".into(), "*.example.com".into(), "203.0.113.9".into()],
            exclude: vec!["10.0.0.1".into(), "vpn.example.com".into()],
        };
        assert!(s.allows("10.0.0.50"));
        assert!(!s.allows("10.0.0.1"));
        assert!(!s.allows("10.0.1.5"));
        assert!(s.allows("https://www.example.com:8443/login"));
        assert!(s.allows("example.com"));
        assert!(!s.allows("vpn.example.com"));
        assert!(!s.allows("badexample.com"));
        assert!(s.allows("203.0.113.9:22"));
        assert!(!Scope::default().allows("10.0.0.5"));
    }

    #[test]
    fn hosts() {
        assert_eq!(host_of("[2001:db8::1]:443"), "2001:db8::1");
        assert_eq!(host_of("2001:db8::1"), "2001:db8::1");
        assert_eq!(host_of("ssh://root@box.lan:2222"), "box.lan");
    }
}
