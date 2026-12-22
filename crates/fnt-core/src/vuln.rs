//! Matches service versions (from banners) to known vulnerabilities.
//!
//! A built-in list covers the well-known, often exploited ones and works offline. `nvd` asks the
//! U.S. National Vulnerability Database for everything else about one product version.

use crate::{err, Res};
use serde::{Deserialize, Serialize};
use std::cmp::Ordering;
use std::time::Duration;

/// A product and version read from a banner, for example ("openssh", "8.2p1").
#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct Product {
    pub product: String,
    pub version: String,
}

/// Products we can read from banners: (name, the text the version follows).
const PRODUCTS: &[(&str, &[&str])] = &[
    ("openssh", &["openssh_", "openssh "]),
    ("dropbear", &["dropbear_", "dropbear sshd v", "dropbear sshd "]),
    ("nginx", &["nginx/"]),
    ("apache", &["apache/", "apache httpd "]),
    ("lighttpd", &["lighttpd/"]),
    ("iis", &["microsoft-iis/"]),
    ("openssl", &["openssl/"]),
    ("php", &["php/"]),
    ("vsftpd", &["vsftpd ", "(vsftpd "]),
    ("proftpd", &["proftpd "]),
    ("exim", &["exim "]),
];

/// Every product and version a banner (or a block of HTTP headers) names.
pub fn products(banner: &str) -> Vec<Product> {
    let b = banner.to_ascii_lowercase();
    let mut out = Vec::new();
    for (name, keys) in PRODUCTS {
        for k in *keys {
            if let Some(i) = b.find(k) {
                let v: String = b[i + k.len()..]
                    .chars()
                    .take_while(|c| c.is_ascii_alphanumeric() || *c == '.')
                    .collect();
                let v = v.trim_end_matches('.').to_string();
                if v.chars().next().is_some_and(|c| c.is_ascii_digit()) {
                    out.push(Product {
                        product: name.to_string(),
                        version: v,
                    });
                    break;
                }
            }
        }
    }
    out
}

fn parts(v: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut cur = String::new();
    for c in v.chars() {
        let boundary = !c.is_ascii_alphanumeric()
            || cur
                .chars()
                .last()
                .is_some_and(|l| l.is_ascii_digit() != c.is_ascii_digit());
        if boundary && !cur.is_empty() {
            out.push(std::mem::take(&mut cur));
        }
        if c.is_ascii_alphanumeric() {
            cur.push(c);
        }
    }
    if !cur.is_empty() {
        out.push(cur);
    }
    out
}

/// Compares versions like 8.2p1, 1.0.1f and 4.94.2 part by part.
pub fn cmp_version(a: &str, b: &str) -> Ordering {
    let (a, b) = (parts(a), parts(b));
    for i in 0..a.len().max(b.len()) {
        let o = match (a.get(i), b.get(i)) {
            (None, None) => Ordering::Equal,
            (None, Some(_)) => Ordering::Less,
            (Some(_), None) => Ordering::Greater,
            (Some(x), Some(y)) => match (x.parse::<u64>(), y.parse::<u64>()) {
                (Ok(m), Ok(n)) => m.cmp(&n),
                (Ok(_), Err(_)) => Ordering::Greater,
                (Err(_), Ok(_)) => Ordering::Less,
                _ => x.cmp(y),
            },
        };
        if o != Ordering::Equal {
            return o;
        }
    }
    Ordering::Equal
}

struct Rule {
    product: &'static str,
    /// Affected from this version (inclusive), and before that one (exclusive).
    from: &'static str,
    before: &'static str,
    cve: &'static str,
    title: &'static str,
    cvss: f32,
    /// On CISA's list of vulnerabilities known to be exploited.
    kev: bool,
    note: &'static str,
}

const RULES: &[Rule] = &[
    Rule {
        product: "openssh",
        from: "8.5p1",
        before: "9.8p1",
        cve: "CVE-2024-6387",
        title: "Remote code execution in the OpenSSH server (regreSSHion)",
        cvss: 8.1,
        kev: false,
        note: "glibc Linux systems. Distributions often patch without changing the version: check the package.",
    },
    Rule {
        product: "openssh",
        from: "0",
        before: "9.6",
        cve: "CVE-2023-48795",
        title: "SSH Terrapin attack weakens connection integrity",
        cvss: 5.9,
        kev: false,
        note: "Only with ChaCha20-Poly1305 or CBC with Encrypt-then-MAC.",
    },
    Rule {
        product: "openssh",
        from: "0",
        before: "7.7",
        cve: "CVE-2018-15473",
        title: "OpenSSH lets anyone check which user names exist",
        cvss: 5.3,
        kev: false,
        note: "",
    },
    Rule {
        product: "apache",
        from: "2.4.49",
        before: "2.4.50",
        cve: "CVE-2021-41773",
        title: "Apache path traversal reads files outside the web root",
        cvss: 7.5,
        kev: true,
        note: "",
    },
    Rule {
        product: "apache",
        from: "2.4.49",
        before: "2.4.51",
        cve: "CVE-2021-42013",
        title: "Apache path traversal and remote code execution",
        cvss: 9.8,
        kev: true,
        note: "",
    },
    Rule {
        product: "apache",
        from: "2.4.0",
        before: "2.4.52",
        cve: "CVE-2021-44790",
        title: "Buffer overflow in Apache mod_lua",
        cvss: 9.8,
        kev: false,
        note: "Only when mod_lua is used.",
    },
    Rule {
        product: "apache",
        from: "2.4.0",
        before: "2.4.56",
        cve: "CVE-2023-25690",
        title: "HTTP request smuggling in Apache mod_proxy",
        cvss: 9.8,
        kev: false,
        note: "Only with some RewriteRule or ProxyPassMatch set-ups.",
    },
    Rule {
        product: "nginx",
        from: "0.6.18",
        before: "1.20.1",
        cve: "CVE-2021-23017",
        title: "nginx resolver can be crashed or worse by a forged DNS answer",
        cvss: 7.7,
        kev: false,
        note: "Only when the resolver directive is used.",
    },
    Rule {
        product: "nginx",
        from: "1.3.9",
        before: "1.4.1",
        cve: "CVE-2013-2028",
        title: "Stack overflow in nginx chunked transfer handling",
        cvss: 7.5,
        kev: false,
        note: "",
    },
    Rule {
        product: "vsftpd",
        from: "2.3.4",
        before: "2.3.5",
        cve: "CVE-2011-2523",
        title: "Backdoored vsftpd 2.3.4 opens a root shell",
        cvss: 9.8,
        kev: false,
        note: "Only the tampered download from 2011.",
    },
    Rule {
        product: "proftpd",
        from: "1.3.5",
        before: "1.3.5a",
        cve: "CVE-2015-3306",
        title: "ProFTPD mod_copy lets anyone copy files without signing in",
        cvss: 9.8,
        kev: true,
        note: "",
    },
    Rule {
        product: "exim",
        from: "4.87",
        before: "4.92",
        cve: "CVE-2019-10149",
        title: "Exim remote command execution (Return of the WIZard)",
        cvss: 9.8,
        kev: true,
        note: "",
    },
    Rule {
        product: "exim",
        from: "0",
        before: "4.94.2",
        cve: "CVE-2020-28017",
        title: "Exim memory corruption (21Nails)",
        cvss: 9.8,
        kev: false,
        note: "",
    },
    Rule {
        product: "iis",
        from: "6.0",
        before: "6.1",
        cve: "CVE-2017-7269",
        title: "IIS 6.0 WebDAV buffer overflow",
        cvss: 9.8,
        kev: true,
        note: "Windows Server 2003 is long out of support.",
    },
    Rule {
        product: "openssl",
        from: "1.0.1",
        before: "1.0.1g",
        cve: "CVE-2014-0160",
        title: "Heartbleed: OpenSSL leaks server memory",
        cvss: 7.5,
        kev: true,
        note: "",
    },
    Rule {
        product: "openssl",
        from: "3.0.0",
        before: "3.0.7",
        cve: "CVE-2022-3602",
        title: "OpenSSL buffer overflow in certificate checks",
        cvss: 7.5,
        kev: false,
        note: "",
    },
    Rule {
        product: "php",
        from: "8.1",
        before: "8.1.29",
        cve: "CVE-2024-4577",
        title: "PHP-CGI argument injection on Windows",
        cvss: 9.8,
        kev: true,
        note: "Only PHP-CGI on Windows with some code pages.",
    },
    Rule {
        product: "php",
        from: "8.2",
        before: "8.2.20",
        cve: "CVE-2024-4577",
        title: "PHP-CGI argument injection on Windows",
        cvss: 9.8,
        kev: true,
        note: "Only PHP-CGI on Windows with some code pages.",
    },
    Rule {
        product: "php",
        from: "8.3",
        before: "8.3.8",
        cve: "CVE-2024-4577",
        title: "PHP-CGI argument injection on Windows",
        cvss: 9.8,
        kev: true,
        note: "Only PHP-CGI on Windows with some code pages.",
    },
];

/// How many vulnerabilities the built-in list knows.
pub fn rule_count() -> usize {
    RULES.len()
}

#[derive(Debug, Clone, Deserialize)]
pub struct Service {
    pub host: String,
    #[serde(default)]
    pub port: u16,
    pub banner: String,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct Match {
    pub host: String,
    pub port: u16,
    pub product: String,
    pub version: String,
    pub cve: String,
    pub title: String,
    pub cvss: f32,
    /// critical, high, medium or low, from the CVSS score.
    pub severity: String,
    pub kev: bool,
    pub note: String,
}

pub fn severity_of(cvss: f32) -> &'static str {
    match cvss {
        s if s >= 9.0 => "critical",
        s if s >= 7.0 => "high",
        s if s >= 4.0 => "medium",
        _ => "low",
    }
}

/// Matches services against the built-in list.
pub fn match_services(list: &[Service]) -> Vec<Match> {
    let mut out = Vec::new();
    for s in list {
        for p in products(&s.banner) {
            for r in RULES.iter().filter(|r| r.product == p.product) {
                if cmp_version(&p.version, r.from) != Ordering::Less
                    && cmp_version(&p.version, r.before) == Ordering::Less
                {
                    out.push(Match {
                        host: s.host.clone(),
                        port: s.port,
                        product: p.product.clone(),
                        version: p.version.clone(),
                        cve: r.cve.into(),
                        title: r.title.into(),
                        cvss: r.cvss,
                        severity: severity_of(r.cvss).into(),
                        kev: r.kev,
                        note: r.note.into(),
                    });
                }
            }
        }
    }
    out.sort_by(|a, b| b.cvss.total_cmp(&a.cvss));
    out
}

/// The CPE (vendor:product:version:update) the NVD files a product under.
pub fn cpe(p: &Product) -> Option<String> {
    let vp = match p.product.as_str() {
        "openssh" => "openbsd:openssh",
        "dropbear" => "dropbear_ssh_project:dropbear_ssh",
        "nginx" => "f5:nginx",
        "apache" => "apache:http_server",
        "lighttpd" => "lighttpd:lighttpd",
        "iis" => "microsoft:internet_information_services",
        "openssl" => "openssl:openssl",
        "php" => "php:php",
        "vsftpd" => "beasts:vsftpd",
        "proftpd" => "proftpd:proftpd",
        "exim" => "exim:exim",
        _ => return None,
    };
    // OpenSSH 8.2p1 is version 8.2, update p1.
    let (ver, upd) = match p.version.find('p') {
        Some(i) if p.product == "openssh" => (&p.version[..i], &p.version[i..]),
        _ => (p.version.as_str(), "*"),
    };
    Some(format!("cpe:2.3:a:{vp}:{ver}:{upd}"))
}

#[derive(Debug, Clone, Serialize)]
pub struct NvdItem {
    pub cve: String,
    pub text: String,
    pub cvss: Option<f32>,
    pub severity: String,
    pub published: String,
}

pub fn parse_nvd(v: &serde_json::Value) -> Vec<NvdItem> {
    let mut out: Vec<NvdItem> = v["vulnerabilities"]
        .as_array()
        .into_iter()
        .flatten()
        .map(|x| {
            let c = &x["cve"];
            let m = &c["metrics"];
            let score = ["cvssMetricV40", "cvssMetricV31", "cvssMetricV30", "cvssMetricV2"]
                .iter()
                .find_map(|k| m[k][0]["cvssData"]["baseScore"].as_f64())
                .map(|s| s as f32);
            NvdItem {
                cve: c["id"].as_str().unwrap_or("").into(),
                text: c["descriptions"]
                    .as_array()
                    .and_then(|d| d.iter().find(|d| d["lang"] == "en"))
                    .and_then(|d| d["value"].as_str())
                    .unwrap_or("")
                    .into(),
                severity: score.map(severity_of).unwrap_or("").into(),
                cvss: score,
                published: c["published"].as_str().unwrap_or("").chars().take(10).collect(),
            }
        })
        .collect();
    out.sort_by(|a, b| b.cvss.unwrap_or(0.0).total_cmp(&a.cvss.unwrap_or(0.0)));
    out
}

/// Everything the NVD knows about one product version. Online; the NVD allows a few a minute.
pub async fn nvd(product: &str, version: &str) -> Res<Vec<NvdItem>> {
    let p = Product {
        product: product.to_ascii_lowercase(),
        version: version.trim().to_string(),
    };
    let cpe = cpe(&p).ok_or("This product isn't in the list FluidNettest can look up.")?;
    let r = reqwest::Client::builder()
        .timeout(Duration::from_secs(30))
        .user_agent("FluidNettest")
        .build()
        .map_err(err("HTTP client"))?
        .get("https://services.nvd.nist.gov/rest/json/cves/2.0")
        .query(&[("virtualMatchString", cpe.as_str()), ("resultsPerPage", "100")])
        .send()
        .await
        .map_err(err("The NVD didn't answer"))?;
    match r.status().as_u16() {
        200 => Ok(parse_nvd(&r.json().await.map_err(err("NVD"))?)),
        403 | 429 => Err("The NVD asks for a pause between lookups. Try again in 30 seconds.".into()),
        s => Err(format!("The NVD answered {s}.")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn versions() {
        assert_eq!(cmp_version("8.2p1", "9.8p1"), Ordering::Less);
        assert_eq!(cmp_version("9.8p1", "9.8p1"), Ordering::Equal);
        assert_eq!(cmp_version("1.0.1f", "1.0.1g"), Ordering::Less);
        assert_eq!(cmp_version("1.0.1", "1.0.1g"), Ordering::Less);
        assert_eq!(cmp_version("1.0.2", "1.0.1g"), Ordering::Greater);
        assert_eq!(cmp_version("4.94.2", "4.94"), Ordering::Greater);
        assert_eq!(cmp_version("1.3.5", "1.3.5a"), Ordering::Less);
    }

    #[test]
    fn reads_banners() {
        assert_eq!(
            products("SSH-2.0-OpenSSH_8.2p1 Ubuntu-4ubuntu0.5"),
            vec![Product {
                product: "openssh".into(),
                version: "8.2p1".into()
            }]
        );
        let p = products("HTTP/1.1 200 OK\r\nServer: Apache/2.4.49 (Unix) OpenSSL/1.0.1e PHP/8.1.2");
        assert_eq!(
            p.iter().map(|x| x.product.as_str()).collect::<Vec<_>>(),
            vec!["apache", "openssl", "php"]
        );
        assert_eq!(products("220 (vsFTPd 2.3.4)")[0].version, "2.3.4");
        assert!(products("Server: nginx").is_empty());
    }

    #[test]
    fn matches() {
        let m = match_services(&[
            Service {
                host: "10.0.0.5".into(),
                port: 22,
                banner: "SSH-2.0-OpenSSH_8.9p1".into(),
            },
            Service {
                host: "10.0.0.6".into(),
                port: 22,
                banner: "SSH-2.0-OpenSSH_9.9".into(),
            },
            Service {
                host: "10.0.0.7".into(),
                port: 80,
                banner: "Server: Apache/2.4.49".into(),
            },
        ]);
        let ids: Vec<_> = m.iter().map(|x| (x.host.as_str(), x.cve.as_str())).collect();
        assert!(ids.contains(&("10.0.0.5", "CVE-2024-6387")));
        assert!(ids.contains(&("10.0.0.5", "CVE-2023-48795")));
        assert!(ids.contains(&("10.0.0.7", "CVE-2021-42013")));
        assert!(!ids.iter().any(|(h, _)| *h == "10.0.0.6"));
        assert_eq!(m[0].severity, "critical");
    }

    #[test]
    fn cpes() {
        assert_eq!(
            cpe(&Product {
                product: "openssh".into(),
                version: "8.2p1".into()
            })
            .unwrap(),
            "cpe:2.3:a:openbsd:openssh:8.2:p1"
        );
        assert_eq!(
            cpe(&Product {
                product: "nginx".into(),
                version: "1.18.0".into()
            })
            .unwrap(),
            "cpe:2.3:a:f5:nginx:1.18.0:*"
        );
        let v = serde_json::json!({"vulnerabilities":[{"cve":{"id":"CVE-1","published":"2024-07-01T00:00:00","descriptions":[{"lang":"en","value":"x"}],"metrics":{"cvssMetricV31":[{"cvssData":{"baseScore":8.1}}]}}}]});
        assert_eq!(parse_nvd(&v)[0].severity, "high");
    }
}
