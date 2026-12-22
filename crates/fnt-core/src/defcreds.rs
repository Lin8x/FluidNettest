//! Default credentials: devices still signing in with the password they shipped with.
//!
//! Tries a short list of factory logins over HTTP Basic sign-in and SSH, slowly and only a few
//! times per device, so nothing gets locked out. Only signs in: it never runs anything. The
//! interface checks every target against the project's scope first.

use crate::{err, Res};
use serde::{Deserialize, Serialize};
use std::time::Duration;

/// Common factory logins for routers, cameras, printers and small servers.
pub const CREDS: &[(&str, &str)] = &[
    ("admin", "admin"),
    ("admin", "password"),
    ("admin", ""),
    ("admin", "1234"),
    ("admin", "12345"),
    ("root", "root"),
    ("root", "admin"),
    ("user", "user"),
    ("ubnt", "ubnt"),
    ("pi", "raspberry"),
];

#[derive(Debug, Clone, Deserialize)]
pub struct Args {
    /// Hosts, each optionally with a port: 192.168.1.1, cam.lan:8080.
    pub targets: Vec<String>,
    /// http, ssh or both (default).
    #[serde(default)]
    pub services: Vec<String>,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct Hit {
    pub target: String,
    pub service: String,
    pub user: String,
    /// Shown masked in the interface.
    pub password: String,
}

#[derive(Debug, Clone, Serialize, Default)]
pub struct Report {
    pub hits: Vec<Hit>,
    /// Targets with a sign-in that didn't take any of the factory logins.
    pub safe: Vec<String>,
    /// Targets with no sign-in to try.
    pub skipped: Vec<String>,
}

fn split(t: &str) -> (String, Option<u16>) {
    let h = crate::scope::host_of(t);
    let port = t
        .trim()
        .rsplit_once(':')
        .and_then(|(_, p)| p.trim_end_matches('/').parse().ok())
        .filter(|_| !t.contains("::"));
    (h, port)
}

async fn http(host: &str, port: u16) -> Res<Option<(String, String)>> {
    let c = reqwest::Client::builder()
        .timeout(Duration::from_secs(6))
        .danger_accept_invalid_certs(true)
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .map_err(err("HTTP client"))?;
    let scheme = if port == 443 || port == 8443 { "https" } else { "http" };
    let url = format!("{scheme}://{host}:{port}/");
    let r = c.get(&url).send().await.map_err(err("No web sign-in"))?;
    let basic = r.status().as_u16() == 401
        && r.headers()
            .get_all("www-authenticate")
            .iter()
            .any(|v| v.to_str().unwrap_or("").to_ascii_lowercase().starts_with("basic"));
    if !basic {
        return Err("No Basic sign-in".into());
    }
    for (u, p) in CREDS {
        tokio::time::sleep(Duration::from_millis(400)).await;
        let r = c.get(&url).basic_auth(u, Some(p)).send().await.map_err(err("HTTP"))?;
        if r.status().is_success() || r.status().is_redirection() {
            return Ok(Some((u.to_string(), p.to_string())));
        }
    }
    Ok(None)
}

#[cfg(feature = "ssh")]
async fn ssh(host: &str, port: u16) -> Res<Option<(String, String)>> {
    let mut tried_any = false;
    for (u, p) in CREDS.iter().filter(|(_, p)| !p.is_empty()) {
        let c = crate::ssh::Conn {
            host: host.into(),
            port,
            username: u.to_string(),
            password: Some(p.to_string()),
            private_key: None,
            passphrase: None,
            fingerprint: None,
        };
        match crate::ssh::connect(&c).await {
            Ok(_) => return Ok(Some((u.to_string(), p.to_string()))),
            Err(e) if e.starts_with("Can't connect") || e.starts_with("Timed out") => {
                if !tried_any {
                    return Err(e);
                }
            }
            Err(_) => tried_any = true,
        }
        tokio::time::sleep(Duration::from_millis(800)).await;
    }
    Ok(None)
}

#[cfg(not(feature = "ssh"))]
async fn ssh(_: &str, _: u16) -> Res<Option<(String, String)>> {
    Err("SSH isn't in this build".into())
}

pub async fn check(a: Args) -> Res<Report> {
    if a.targets.is_empty() {
        return Err("Pick at least one device.".into());
    }
    if a.targets.len() > 64 {
        return Err("Check at most 64 devices at a time.".into());
    }
    let want = |s: &str| a.services.is_empty() || a.services.iter().any(|x| x == s);
    let mut rep = Report::default();
    for t in &a.targets {
        let (host, port) = split(t);
        let mut tried = false;
        if want("http") {
            for p in port.map(|p| vec![p]).unwrap_or_else(|| vec![80, 8080, 443]) {
                match http(&host, p).await {
                    Ok(Some((u, pw))) => {
                        tried = true;
                        rep.hits.push(Hit {
                            target: format!("{host}:{p}"),
                            service: "Web sign-in".into(),
                            user: u,
                            password: pw,
                        });
                    }
                    Ok(None) => tried = true,
                    Err(_) => {}
                }
            }
        }
        if want("ssh") && port.is_none_or(|p| p == 22) {
            match ssh(&host, 22).await {
                Ok(Some((u, pw))) => {
                    tried = true;
                    rep.hits.push(Hit {
                        target: format!("{host}:22"),
                        service: "SSH".into(),
                        user: u,
                        password: pw,
                    });
                }
                Ok(None) => tried = true,
                Err(_) => {}
            }
        }
        if !tried {
            rep.skipped.push(host);
        } else if !rep.hits.iter().any(|h| h.target.starts_with(&format!("{host}:"))) {
            rep.safe.push(host);
        }
    }
    Ok(rep)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn targets() {
        assert_eq!(split("192.168.1.1"), ("192.168.1.1".into(), None));
        assert_eq!(split("cam.lan:8080"), ("cam.lan".into(), Some(8080)));
    }

    #[tokio::test]
    async fn finds_factory_login() {
        use tokio::io::{AsyncReadExt, AsyncWriteExt};
        let l = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let port = l.local_addr().unwrap().port();
        tokio::spawn(async move {
            loop {
                let (mut s, _) = l.accept().await.unwrap();
                tokio::spawn(async move {
                    let mut buf = vec![0u8; 4096];
                    let n = s.read(&mut buf).await.unwrap_or(0);
                    let req = String::from_utf8_lossy(&buf[..n]).to_ascii_lowercase();
                    // admin:password
                    let ok = req.contains("authorization: basic ywrtaw46cgfzc3dvcmq=");
                    let resp = if ok {
                        "HTTP/1.1 200 OK\r\ncontent-length: 2\r\nconnection: close\r\n\r\nok"
                    } else {
                        "HTTP/1.1 401 Unauthorized\r\nwww-authenticate: Basic realm=\"cam\"\r\ncontent-length: 0\r\nconnection: close\r\n\r\n"
                    };
                    let _ = s.write_all(resp.as_bytes()).await;
                });
            }
        });
        let r = check(Args {
            targets: vec![format!("127.0.0.1:{port}")],
            services: vec!["http".into()],
        })
        .await
        .unwrap();
        assert_eq!(r.hits.len(), 1, "{r:?}");
        assert_eq!(
            (r.hits[0].user.as_str(), r.hits[0].password.as_str()),
            ("admin", "password")
        );
    }
}
