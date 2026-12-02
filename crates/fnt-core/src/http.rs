//! HTTP: a request builder, and a review of a site's security headers, cookies and redirects.

use crate::{Check, Res, Severity};
use serde::{Deserialize, Serialize};
use std::time::{Duration, Instant};

fn client(redirects: bool, insecure: bool) -> Res<reqwest::Client> {
    reqwest::Client::builder()
        .user_agent("FluidNettest (+https://github.com/Lin8x/FluidNettest)")
        .timeout(Duration::from_secs(15))
        .redirect(if redirects {
            reqwest::redirect::Policy::limited(10)
        } else {
            reqwest::redirect::Policy::none()
        })
        .danger_accept_invalid_certs(insecure)
        .build()
        .map_err(|e| e.to_string())
}

fn normalize(url: &str) -> String {
    let u = url.trim();
    if u.contains("://") {
        u.to_string()
    } else {
        format!("https://{u}")
    }
}

#[derive(Debug, Deserialize)]
pub struct Request {
    pub url: String,
    #[serde(default = "get")]
    pub method: String,
    #[serde(default)]
    pub headers: Vec<(String, String)>,
    #[serde(default)]
    pub body: String,
    #[serde(default = "yes")]
    pub follow: bool,
    /// Accept invalid certificates (for your own self-signed lab services).
    #[serde(default)]
    pub insecure: bool,
}
fn get() -> String {
    "GET".into()
}
fn yes() -> bool {
    true
}

#[derive(Debug, Serialize)]
pub struct Response {
    pub url: String,
    pub status: u16,
    pub reason: String,
    pub version: String,
    pub headers: Vec<(String, String)>,
    pub body: String,
    pub truncated: bool,
    pub bytes: usize,
    pub ms: u32,
}

const MAX_BODY: usize = 256 * 1024;

pub async fn send(r: Request) -> Res<Response> {
    let method = reqwest::Method::from_bytes(r.method.trim().to_ascii_uppercase().as_bytes())
        .map_err(|_| format!("{} isn't an HTTP method", r.method))?;
    let mut req = client(r.follow, r.insecure)?.request(method, normalize(&r.url));
    for (k, v) in &r.headers {
        if !k.trim().is_empty() {
            req = req.header(k.trim(), v.trim());
        }
    }
    if !r.body.is_empty() {
        req = req.body(r.body.clone());
    }
    let start = Instant::now();
    let res = req.send().await.map_err(|e| format!("Request failed: {e}"))?;
    let url = res.url().to_string();
    let status = res.status();
    let version = format!("{:?}", res.version());
    let headers = res
        .headers()
        .iter()
        .map(|(k, v)| (k.to_string(), String::from_utf8_lossy(v.as_bytes()).into_owned()))
        .collect();
    let bytes = res
        .bytes()
        .await
        .map_err(|e| format!("Reading the response failed: {e}"))?;
    let ms = start.elapsed().as_millis() as u32;
    let truncated = bytes.len() > MAX_BODY;
    Ok(Response {
        url,
        status: status.as_u16(),
        reason: status.canonical_reason().unwrap_or("").into(),
        version,
        headers,
        body: String::from_utf8_lossy(&bytes[..bytes.len().min(MAX_BODY)]).into_owned(),
        truncated,
        bytes: bytes.len(),
        ms,
    })
}

#[derive(Debug, Serialize)]
pub struct Hop {
    pub url: String,
    pub status: u16,
}

#[derive(Debug, Serialize)]
pub struct Review {
    pub url: String,
    pub final_url: String,
    pub status: u16,
    pub hops: Vec<Hop>,
    pub headers: Vec<(String, String)>,
    pub tech: Vec<String>,
    pub score: u8,
    pub grade: String,
    pub checks: Vec<Check>,
}

fn header<'a>(h: &'a [(String, String)], name: &str) -> Option<&'a str> {
    h.iter()
        .find(|(k, _)| k.eq_ignore_ascii_case(name))
        .map(|(_, v)| v.as_str())
}

/// Grades a set of response headers. Pure, so it is tested without a network.
pub fn review_headers(headers: &[(String, String)], https: bool) -> Vec<Check> {
    let mut c = Vec::new();
    let want =
        |c: &mut Vec<Check>, name: &str, id: &str, title: &str, sev: Severity, fix: &str| match header(headers, name) {
            Some(v) => c.push(Check::new(
                &format!("http.{id}"),
                &format!("{title} is set"),
                Severity::Pass,
                v.chars().take(200).collect::<String>(),
            )),
            None => c.push(
                Check::new(
                    &format!("http.no_{id}"),
                    &format!("{title} is missing"),
                    sev,
                    format!("No {name} header."),
                )
                .fix(fix),
            ),
        };
    if https {
        want(
            &mut c,
            "strict-transport-security",
            "hsts",
            "HSTS",
            Severity::Medium,
            "Add Strict-Transport-Security: max-age=31536000; includeSubDomains",
        );
    }
    want(
        &mut c,
        "content-security-policy",
        "csp",
        "Content Security Policy",
        Severity::Medium,
        "Add a Content-Security-Policy that limits where scripts and frames can load from.",
    );
    want(
        &mut c,
        "x-content-type-options",
        "nosniff",
        "X-Content-Type-Options",
        Severity::Low,
        "Add X-Content-Type-Options: nosniff",
    );
    let csp = header(headers, "content-security-policy").unwrap_or("");
    if header(headers, "x-frame-options").is_none() && !csp.contains("frame-ancestors") {
        c.push(
            Check::new(
                "http.no_frame",
                "Clickjacking protection is missing",
                Severity::Low,
                "Neither X-Frame-Options nor CSP frame-ancestors is set.",
            )
            .fix("Add X-Frame-Options: DENY or CSP frame-ancestors 'none'."),
        );
    }
    want(
        &mut c,
        "referrer-policy",
        "referrer",
        "Referrer-Policy",
        Severity::Low,
        "Add Referrer-Policy: strict-origin-when-cross-origin",
    );
    want(
        &mut c,
        "permissions-policy",
        "permissions",
        "Permissions-Policy",
        Severity::Info,
        "Add a Permissions-Policy that turns off features the site doesn't use.",
    );
    if let Some(s) = header(headers, "server").filter(|s| s.chars().any(|c| c.is_ascii_digit())) {
        c.push(
            Check::new(
                "http.server_version",
                "Server version is disclosed",
                Severity::Low,
                s.to_string(),
            )
            .fix("Hide the version (for example server_tokens off in nginx, ServerTokens Prod in Apache)."),
        );
    }
    if let Some(p) = header(headers, "x-powered-by") {
        c.push(
            Check::new(
                "http.powered_by",
                "X-Powered-By is disclosed",
                Severity::Low,
                p.to_string(),
            )
            .fix("Remove the X-Powered-By header."),
        );
    }
    for (k, v) in headers.iter().filter(|(k, _)| k.eq_ignore_ascii_case("set-cookie")) {
        let _ = k;
        let name = v.split('=').next().unwrap_or("").trim().to_string();
        let lower = v.to_ascii_lowercase();
        let mut missing = vec![];
        if https && !lower.contains("secure") {
            missing.push("Secure");
        }
        if !lower.contains("httponly") {
            missing.push("HttpOnly");
        }
        if !lower.contains("samesite") {
            missing.push("SameSite");
        }
        if !missing.is_empty() {
            c.push(
                Check::new(
                    "http.cookie_flags",
                    &format!("Cookie {name} lacks {}", missing.join(", ")),
                    Severity::Low,
                    v.chars().take(200).collect::<String>(),
                )
                .fix("Set Secure, HttpOnly and SameSite on session cookies."),
            );
        }
    }
    c
}

pub fn score(checks: &[Check]) -> (u8, String) {
    let penalty: u32 = checks
        .iter()
        .map(|c| match c.severity {
            Severity::Critical => 40,
            Severity::High => 25,
            Severity::Medium => 15,
            Severity::Low => 5,
            _ => 0,
        })
        .sum();
    let s = 100u32.saturating_sub(penalty) as u8;
    let g = match s {
        90..=100 => "A",
        75..=89 => "B",
        60..=74 => "C",
        40..=59 => "D",
        _ => "F",
    };
    (s, g.into())
}

/// Recognizes common software from headers and the page.
pub fn fingerprint(headers: &[(String, String)], body: &str) -> Vec<String> {
    let mut t = Vec::new();
    for h in ["server", "x-powered-by", "x-generator", "x-aspnet-version", "via"] {
        if let Some(v) = header(headers, h) {
            t.push(v.to_string());
        }
    }
    let b = body.to_ascii_lowercase();
    if let Some(i) = b.find("name=\"generator\"") {
        if let Some(c) = b[i..].find("content=\"") {
            let rest = &body[i + c + 9..];
            if let Some(e) = rest.find('"') {
                t.push(rest[..e].to_string());
            }
        }
    }
    let marks = [
        ("wp-content", "WordPress"),
        ("/_next/", "Next.js"),
        ("data-reactroot", "React"),
        ("ng-version", "Angular"),
        ("__nuxt", "Nuxt"),
        ("drupal", "Drupal"),
        ("joomla", "Joomla"),
        ("cdn.shopify", "Shopify"),
        ("cf-ray", "Cloudflare"),
    ];
    for (m, name) in marks {
        if b.contains(m) && !t.iter().any(|x| x == name) {
            t.push(name.into());
        }
    }
    if header(headers, "cf-ray").is_some() && !t.iter().any(|x| x == "Cloudflare") {
        t.push("Cloudflare".into());
    }
    for (k, v) in headers.iter().filter(|(k, _)| k.eq_ignore_ascii_case("set-cookie")) {
        let _ = k;
        for (c, name) in [
            ("phpsessid", "PHP"),
            ("jsessionid", "Java"),
            ("asp.net_sessionid", "ASP.NET"),
            ("laravel_session", "Laravel"),
            ("csrftoken", "Django"),
        ] {
            if v.to_ascii_lowercase().starts_with(c) && !t.iter().any(|x| x == name) {
                t.push(name.into());
            }
        }
    }
    t.dedup();
    t
}

pub async fn review(url: &str) -> Res<Review> {
    let url = normalize(url);
    let c = client(false, true)?;
    let mut hops = Vec::new();
    let mut current = url.clone();
    let mut res = None;
    for _ in 0..10 {
        let r = c
            .get(&current)
            .send()
            .await
            .map_err(|e| format!("Request failed: {e}"))?;
        let st = r.status().as_u16();
        hops.push(Hop {
            url: current.clone(),
            status: st,
        });
        if r.status().is_redirection() {
            if let Some(loc) = r.headers().get("location").and_then(|l| l.to_str().ok()) {
                current = reqwest::Url::parse(&current)
                    .and_then(|b| b.join(loc))
                    .map(|u| u.to_string())
                    .unwrap_or_else(|_| loc.to_string());
                continue;
            }
        }
        res = Some(r);
        break;
    }
    let res = res.ok_or("Too many redirects")?;
    let status = res.status().as_u16();
    let final_url = res.url().to_string();
    let headers: Vec<(String, String)> = res
        .headers()
        .iter()
        .map(|(k, v)| (k.to_string(), String::from_utf8_lossy(v.as_bytes()).into_owned()))
        .collect();
    let body = res.text().await.unwrap_or_default();
    let https = final_url.starts_with("https://");
    let mut checks = review_headers(&headers, https);
    if !https {
        checks.insert(
            0,
            Check::new(
                "http.no_https",
                "Site doesn't use HTTPS",
                Severity::High,
                "The final page was served over plain HTTP.",
            )
            .fix("Serve the site over HTTPS and redirect HTTP to it."),
        );
    } else if url.starts_with("https://") {
        // Check that plain HTTP redirects to HTTPS.
        let plain = url.replacen("https://", "http://", 1);
        if let Ok(r) = c.get(&plain).send().await {
            let to_https = r.status().is_redirection()
                && r.headers()
                    .get("location")
                    .and_then(|l| l.to_str().ok())
                    .map(|l| l.starts_with("https://"))
                    .unwrap_or(false);
            if !to_https && r.status().is_success() {
                checks.push(
                    Check::new(
                        "http.no_redirect",
                        "HTTP doesn't redirect to HTTPS",
                        Severity::Medium,
                        format!("{plain} answered {} without redirecting.", r.status().as_u16()),
                    )
                    .fix("Redirect all plain HTTP requests to HTTPS."),
                );
            }
        }
    }
    let (score, grade) = score(&checks);
    Ok(Review {
        url,
        final_url,
        status,
        hops,
        tech: fingerprint(&headers, &body),
        headers,
        score,
        grade,
        checks,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    fn h(v: &[(&str, &str)]) -> Vec<(String, String)> {
        v.iter().map(|(a, b)| (a.to_string(), b.to_string())).collect()
    }
    #[test]
    fn good_headers_score_a() {
        let hs = h(&[
            ("Strict-Transport-Security", "max-age=63072000"),
            ("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'"),
            ("X-Content-Type-Options", "nosniff"),
            ("Referrer-Policy", "no-referrer"),
            ("Permissions-Policy", "camera=()"),
            ("Set-Cookie", "sid=1; Secure; HttpOnly; SameSite=Lax"),
        ]);
        let c = review_headers(&hs, true);
        assert!(c.iter().all(|c| c.severity == Severity::Pass), "{c:?}");
        assert_eq!(score(&c).1, "A");
    }
    #[test]
    fn bare_headers_score_low() {
        let hs = h(&[
            ("Server", "Apache/2.4.41 (Ubuntu)"),
            ("X-Powered-By", "PHP/7.4"),
            ("Set-Cookie", "PHPSESSID=abc; path=/"),
        ]);
        let c = review_headers(&hs, true);
        assert!(c.iter().any(|c| c.id == "http.no_hsts"));
        assert!(c.iter().any(|c| c.id == "http.server_version"));
        assert!(c.iter().any(|c| c.id == "http.cookie_flags"));
        assert!(matches!(score(&c).1.as_str(), "D" | "F"));
        let t = fingerprint(&hs, "<meta name=\"generator\" content=\"WordPress 6.5\"> wp-content");
        assert!(t.contains(&"WordPress 6.5".to_string()) && t.contains(&"PHP".to_string()));
    }
}
