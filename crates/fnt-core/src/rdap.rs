//! Registration data (RDAP, the successor of whois) for domains, IP addresses and AS numbers.
//!
//! Queries go to rdap.org, which forwards to the registry responsible for the name or number.

use crate::Res;
use serde::Serialize;
use serde_json::Value;
use std::time::Duration;

#[derive(Debug, Serialize)]
pub struct Summary {
    pub query: String,
    pub kind: String,
    pub name: String,
    pub handle: String,
    pub status: Vec<String>,
    pub events: Vec<(String, String)>,
    pub entities: Vec<(String, String)>,
    pub nameservers: Vec<String>,
    pub country: String,
    pub range: String,
    pub raw: Value,
}

pub fn kind_of(q: &str) -> &'static str {
    let t = q
        .trim()
        .trim_start_matches(['A', 'a'])
        .trim_start_matches(['S', 's']);
    if q.parse::<std::net::IpAddr>().is_ok() || q.parse::<ipnet::IpNet>().is_ok() {
        "ip"
    } else if (q.to_ascii_lowercase().starts_with("as") && t.chars().all(|c| c.is_ascii_digit()) && !t.is_empty())
        || q.chars().all(|c| c.is_ascii_digit())
    {
        "autnum"
    } else {
        "domain"
    }
}

fn vcard_name(e: &Value) -> String {
    e["vcardArray"][1]
        .as_array()
        .and_then(|a| a.iter().find(|f| f[0] == "fn"))
        .and_then(|f| f[3].as_str())
        .unwrap_or_default()
        .to_string()
}

pub fn summarize(query: &str, kind: &str, v: Value) -> Summary {
    let strs = |x: &Value| -> Vec<String> {
        x.as_array()
            .map(|a| a.iter().filter_map(|s| s.as_str().map(String::from)).collect())
            .unwrap_or_default()
    };
    let events = v["events"]
        .as_array()
        .map(|a| {
            a.iter()
                .map(|e| {
                    (
                        e["eventAction"].as_str().unwrap_or("").to_string(),
                        e["eventDate"].as_str().unwrap_or("").to_string(),
                    )
                })
                .collect()
        })
        .unwrap_or_default();
    let entities = v["entities"]
        .as_array()
        .map(|a| {
            a.iter()
                .map(|e| {
                    (strs(&e["roles"]).join(", "), {
                        let n = vcard_name(e);
                        if n.is_empty() {
                            e["handle"].as_str().unwrap_or("").to_string()
                        } else {
                            n
                        }
                    })
                })
                .collect()
        })
        .unwrap_or_default();
    let nameservers = v["nameservers"]
        .as_array()
        .map(|a| {
            a.iter()
                .filter_map(|n| n["ldhName"].as_str().map(|s| s.to_ascii_lowercase()))
                .collect()
        })
        .unwrap_or_default();
    let range = match (v["startAddress"].as_str(), v["endAddress"].as_str()) {
        (Some(a), Some(b)) => format!("{a} – {b}"),
        _ => match (v["startAutnum"].as_u64(), v["endAutnum"].as_u64()) {
            (Some(a), Some(b)) if a != b => format!("AS{a} – AS{b}"),
            _ => String::new(),
        },
    };
    Summary {
        query: query.into(),
        kind: kind.into(),
        name: v["ldhName"].as_str().or(v["name"].as_str()).unwrap_or("").to_string(),
        handle: v["handle"].as_str().unwrap_or("").to_string(),
        status: strs(&v["status"]),
        events,
        entities,
        nameservers,
        country: v["country"].as_str().unwrap_or("").to_string(),
        range,
        raw: v,
    }
}

pub async fn lookup(query: &str) -> Res<Summary> {
    let q = query.trim();
    if q.is_empty() {
        return Err("Enter a domain, IP address or AS number.".into());
    }
    let kind = kind_of(q);
    let path = if kind == "autnum" {
        q.trim_start_matches(|c: char| c.is_ascii_alphabetic()).to_string()
    } else {
        crate::scope::host_of(q)
    };
    let url = format!("https://rdap.org/{kind}/{path}");
    let res = reqwest::Client::builder()
        .timeout(Duration::from_secs(15))
        .user_agent("FluidNettest")
        .build()
        .map_err(|e| e.to_string())?
        .get(&url)
        .header("accept", "application/rdap+json")
        .send()
        .await
        .map_err(|e| format!("The registry lookup failed: {e}"))?;
    if res.status().as_u16() == 404 {
        return Err(format!("No registration data for {q}."));
    }
    let v: Value = res
        .json()
        .await
        .map_err(|e| format!("The registry sent an unreadable answer: {e}"))?;
    Ok(summarize(q, kind, v))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn kinds() {
        assert_eq!(kind_of("example.com"), "domain");
        assert_eq!(kind_of("192.0.2.1"), "ip");
        assert_eq!(kind_of("2001:db8::/32"), "ip");
        assert_eq!(kind_of("AS13335"), "autnum");
        assert_eq!(kind_of("13335"), "autnum");
    }
    #[test]
    fn summary() {
        let v: Value = serde_json::from_str(r#"{"ldhName":"EXAMPLE.COM","handle":"2336799_DOMAIN_COM-VRSN","status":["client delete prohibited"],
          "events":[{"eventAction":"registration","eventDate":"1995-08-14T04:00:00Z"}],
          "entities":[{"roles":["registrar"],"vcardArray":["vcard",[["version",{},"text","4.0"],["fn",{},"text","RESERVED-Internet Assigned Numbers Authority"]]]}],
          "nameservers":[{"ldhName":"A.IANA-SERVERS.NET"}]}"#).unwrap();
        let s = summarize("example.com", "domain", v);
        assert_eq!(s.name, "EXAMPLE.COM");
        assert_eq!(s.entities[0].0, "registrar");
        assert!(s.entities[0].1.contains("Internet Assigned"));
        assert_eq!(s.nameservers, vec!["a.iana-servers.net"]);
    }
}
