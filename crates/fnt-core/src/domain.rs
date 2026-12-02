//! Domain and email checks: MX, SPF, DKIM, DMARC, MTA-STS, TLS-RPT, CAA, DNSSEC and name servers.

use crate::dns::{self, Server};
use crate::{Check, Res, Severity};
use serde::Serialize;

#[derive(Debug, Serialize)]
pub struct Report {
    pub domain: String,
    pub mx: Vec<String>,
    pub ns: Vec<String>,
    pub spf: Option<String>,
    pub dmarc: Option<String>,
    pub dkim: Vec<String>,
    pub mta_sts: Option<String>,
    pub tls_rpt: Option<String>,
    pub caa: Vec<String>,
    pub dnssec: bool,
    pub checks: Vec<Check>,
}

pub const DKIM_SELECTORS: &[&str] = &[
    "default",
    "google",
    "selector1",
    "selector2",
    "k1",
    "k2",
    "s1",
    "s2",
    "mail",
    "dkim",
    "smtp",
    "mxvault",
    "fm1",
    "protonmail",
    "zoho",
    "mandrill",
    "everlytickey1",
];

/// Reviews an SPF record.
pub fn check_spf(spf: Option<&str>, has_mx: bool) -> Vec<Check> {
    let Some(spf) = spf else {
        let sev = if has_mx { Severity::High } else { Severity::Medium };
        return vec![Check::new(
            "mail.no_spf",
            "No SPF record",
            sev,
            "Anyone can send mail that claims to come from this domain.",
        )
        .fix(if has_mx {
            "Publish an SPF record listing your mail senders, ending in -all or ~all."
        } else {
            "If the domain sends no mail, publish v=spf1 -all."
        })];
    };
    let mut c = vec![];
    let lower = spf.to_ascii_lowercase();
    let lookups = lower
        .split_whitespace()
        .filter(|t| {
            let t = t.trim_start_matches(['+', '-', '~', '?']);
            t.starts_with("include:")
                || t.starts_with("a") && (t == "a" || t.starts_with("a:") || t.starts_with("a/"))
                || t.starts_with("mx")
                || t.starts_with("ptr")
                || t.starts_with("exists:")
                || t.starts_with("redirect=")
        })
        .count();
    if lower.contains("+all") || lower.split_whitespace().any(|t| t == "all") {
        c.push(
            Check::new(
                "mail.spf_pass_all",
                "SPF allows every sender",
                Severity::Critical,
                spf.to_string(),
            )
            .fix("End the record with -all (or ~all while testing)."),
        );
    } else if lower.contains("?all") {
        c.push(
            Check::new(
                "mail.spf_neutral",
                "SPF ends in ?all (neutral)",
                Severity::Medium,
                spf.to_string(),
            )
            .fix("Use ~all or -all so receivers can act on failures."),
        );
    } else if lower.contains("~all") {
        c.push(
            Check::new(
                "mail.spf_soft",
                "SPF is in soft-fail mode (~all)",
                Severity::Info,
                spf.to_string(),
            )
            .fix("Move to -all once you're sure every sender is listed."),
        );
    } else if lower.contains("-all") || lower.contains("redirect=") {
        c.push(Check::new(
            "mail.spf_ok",
            "SPF is strict",
            Severity::Pass,
            spf.to_string(),
        ));
    } else {
        c.push(
            Check::new(
                "mail.spf_no_all",
                "SPF has no all mechanism",
                Severity::Medium,
                spf.to_string(),
            )
            .fix("End the record with -all or ~all."),
        );
    }
    if lower
        .split_whitespace()
        .any(|t| t.trim_start_matches(['+', '-', '~', '?']).starts_with("ptr"))
    {
        c.push(
            Check::new(
                "mail.spf_ptr",
                "SPF uses the ptr mechanism",
                Severity::Low,
                "RFC 7208 says not to use ptr.",
            )
            .fix("Replace ptr with ip4/ip6 or include."),
        );
    }
    if lookups > 10 {
        c.push(
            Check::new(
                "mail.spf_lookups",
                "SPF needs more than 10 DNS lookups",
                Severity::Medium,
                format!("About {lookups} lookups at the top level; receivers stop at 10 and fail the check."),
            )
            .fix("Flatten includes or remove senders you no longer use."),
        );
    }
    c
}

/// Reviews a DMARC record.
pub fn check_dmarc(dmarc: Option<&str>) -> Vec<Check> {
    let Some(d) = dmarc else {
        return vec![Check::new(
            "mail.no_dmarc",
            "No DMARC record",
            Severity::High,
            "Receivers get no policy for mail that fails SPF and DKIM, and you get no reports.",
        )
        .fix(
            "Publish _dmarc TXT \"v=DMARC1; p=none; rua=mailto:you@yourdomain\", then move to quarantine or reject.",
        )];
    };
    let tags: Vec<(String, String)> = d
        .split(';')
        .filter_map(|t| t.split_once('='))
        .map(|(k, v)| (k.trim().to_ascii_lowercase(), v.trim().to_ascii_lowercase()))
        .collect();
    let get = |k: &str| tags.iter().find(|(a, _)| a == k).map(|(_, v)| v.as_str());
    let mut c = vec![];
    match get("p") {
        Some("reject") => c.push(Check::new(
            "mail.dmarc_reject",
            "DMARC policy is reject",
            Severity::Pass,
            d.to_string(),
        )),
        Some("quarantine") => c.push(
            Check::new(
                "mail.dmarc_quarantine",
                "DMARC policy is quarantine",
                Severity::Pass,
                d.to_string(),
            )
            .fix("Consider p=reject once reports look clean."),
        ),
        Some("none") => c.push(
            Check::new(
                "mail.dmarc_none",
                "DMARC policy is none (monitor only)",
                Severity::Medium,
                d.to_string(),
            )
            .fix("Move to p=quarantine, then p=reject, once reports show your senders pass."),
        ),
        _ => c.push(
            Check::new(
                "mail.dmarc_invalid",
                "DMARC record has no valid policy",
                Severity::High,
                d.to_string(),
            )
            .fix("Add p=none, p=quarantine or p=reject."),
        ),
    }
    if let Some(pct) = get("pct").and_then(|p| p.parse::<u32>().ok()).filter(|p| *p < 100) {
        c.push(
            Check::new(
                "mail.dmarc_pct",
                "DMARC applies to only part of the mail",
                Severity::Low,
                format!("pct={pct}"),
            )
            .fix("Raise pct to 100."),
        );
    }
    if get("rua").is_none() {
        c.push(
            Check::new(
                "mail.dmarc_no_rua",
                "DMARC asks for no reports",
                Severity::Low,
                "There is no rua address.",
            )
            .fix("Add rua=mailto:... to receive aggregate reports."),
        );
    }
    c
}

async fn first_txt(r: &hickory_resolver::TokioResolver, name: &str, prefix: &str) -> Option<String> {
    dns::txt(r, name)
        .await
        .into_iter()
        .find(|t| t.to_ascii_lowercase().starts_with(prefix))
}

pub async fn check(domain: &str, server: &Server) -> Res<Report> {
    let domain = crate::scope::host_of(domain).trim_end_matches('.').to_ascii_lowercase();
    if !domain.contains('.') {
        return Err(format!("{domain} isn't a domain name"));
    }
    let r = dns::resolver(server)?;
    let data = |a: dns::Answer| {
        a.records
            .into_iter()
            .filter(|x| x.kind == a.kind)
            .map(|x| x.data)
            .collect::<Vec<_>>()
    };
    let mx = data(dns::lookup_with(&r, &domain, "MX").await?);
    let ns = data(dns::lookup_with(&r, &domain, "NS").await?);
    let caa = data(dns::lookup_with(&r, &domain, "CAA").await?);
    let ds = data(dns::lookup_with(&r, &domain, "DS").await?);
    let spf_all: Vec<String> = dns::txt(&r, &domain)
        .await
        .into_iter()
        .filter(|t| t.to_ascii_lowercase().starts_with("v=spf1"))
        .collect();
    let spf = spf_all.first().cloned();
    let dmarc = first_txt(&r, &format!("_dmarc.{domain}"), "v=dmarc1").await;
    let mta_sts = first_txt(&r, &format!("_mta-sts.{domain}"), "v=stsv1").await;
    let tls_rpt = first_txt(&r, &format!("_smtp._tls.{domain}"), "v=tlsrptv1").await;
    let mut dkim = vec![];
    for s in DKIM_SELECTORS {
        let name = format!("{s}._domainkey.{domain}");
        if dns::txt(&r, &name).await.iter().any(|t| t.contains("p=")) {
            dkim.push((*s).to_string());
        }
    }
    let mut checks = vec![];
    if ns.len() < 2 {
        checks.push(
            Check::new(
                "dns.ns_count",
                "Fewer than two name servers",
                Severity::Medium,
                format!("{} name server(s).", ns.len()),
            )
            .fix("Use at least two name servers on different networks."),
        );
    } else {
        checks.push(Check::new("dns.ns_ok", "Name servers", Severity::Pass, ns.join(", ")));
    }
    if spf_all.len() > 1 {
        checks.push(
            Check::new(
                "mail.spf_multiple",
                "More than one SPF record",
                Severity::High,
                spf_all.join(" | "),
            )
            .fix("Merge them into a single v=spf1 record; two records make SPF fail."),
        );
    }
    checks.extend(check_spf(spf.as_deref(), !mx.is_empty()));
    checks.extend(check_dmarc(dmarc.as_deref()));
    if mx.is_empty() {
        checks.push(Check::new(
            "mail.no_mx",
            "No MX records",
            Severity::Info,
            "The domain doesn't receive mail.",
        ));
    } else {
        if dkim.is_empty() {
            checks.push(
                Check::new(
                    "mail.no_dkim",
                    "No DKIM key found at common selectors",
                    Severity::Low,
                    format!(
                        "Checked {} selectors; yours may use another name.",
                        DKIM_SELECTORS.len()
                    ),
                )
                .fix("Turn on DKIM signing with your mail provider."),
            );
        } else {
            checks.push(Check::new(
                "mail.dkim",
                "DKIM keys found",
                Severity::Pass,
                dkim.join(", "),
            ));
        }
        if mta_sts.is_none() {
            checks.push(
                Check::new(
                    "mail.no_mta_sts",
                    "No MTA-STS policy",
                    Severity::Low,
                    "Senders can't require TLS when delivering to you.",
                )
                .fix("Publish an MTA-STS policy and the _mta-sts TXT record."),
            );
        }
        if tls_rpt.is_none() {
            checks.push(
                Check::new(
                    "mail.no_tls_rpt",
                    "No TLS reporting (TLS-RPT)",
                    Severity::Info,
                    "You won't hear about TLS delivery failures.",
                )
                .fix("Publish _smtp._tls TXT \"v=TLSRPTv1; rua=mailto:...\"."),
            );
        }
    }
    if caa.is_empty() {
        checks.push(
            Check::new(
                "dns.no_caa",
                "No CAA record",
                Severity::Low,
                "Any certificate authority may issue certificates for this domain.",
            )
            .fix("Publish CAA records naming the CAs you use, for example 0 issue \"letsencrypt.org\"."),
        );
    } else {
        checks.push(Check::new("dns.caa", "CAA records", Severity::Pass, caa.join(", ")));
    }
    let dnssec = !ds.is_empty();
    if dnssec {
        checks.push(Check::new(
            "dns.dnssec",
            "DNSSEC is on",
            Severity::Pass,
            "The parent zone has DS records.",
        ));
    } else {
        checks.push(
            Check::new(
                "dns.no_dnssec",
                "DNSSEC is off",
                Severity::Low,
                "No DS records at the parent zone.",
            )
            .fix("Turn on DNSSEC at your DNS host and registrar."),
        );
    }
    Ok(Report {
        domain,
        mx,
        ns,
        spf,
        dmarc,
        dkim,
        mta_sts,
        tls_rpt,
        caa,
        dnssec,
        checks,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    fn ids(c: &[Check]) -> Vec<&str> {
        c.iter().map(|c| c.id.as_str()).collect()
    }
    #[test]
    fn spf_rules() {
        assert_eq!(
            ids(&check_spf(Some("v=spf1 include:_spf.google.com -all"), true)),
            vec!["mail.spf_ok"]
        );
        assert_eq!(ids(&check_spf(Some("v=spf1 +all"), true)), vec!["mail.spf_pass_all"]);
        assert_eq!(ids(&check_spf(Some("v=spf1 mx ~all"), true)), vec!["mail.spf_soft"]);
        assert_eq!(check_spf(None, true)[0].severity, Severity::High);
        let many = format!(
            "v=spf1 {} -all",
            (0..11)
                .map(|i| format!("include:s{i}.example"))
                .collect::<Vec<_>>()
                .join(" ")
        );
        assert!(ids(&check_spf(Some(&many), true)).contains(&"mail.spf_lookups"));
    }
    #[test]
    fn dmarc_rules() {
        assert_eq!(
            ids(&check_dmarc(Some("v=DMARC1; p=reject; rua=mailto:d@example.com"))),
            vec!["mail.dmarc_reject"]
        );
        assert_eq!(
            ids(&check_dmarc(Some("v=DMARC1; p=none; pct=50"))),
            vec!["mail.dmarc_none", "mail.dmarc_pct", "mail.dmarc_no_rua"]
        );
        assert_eq!(ids(&check_dmarc(None)), vec!["mail.no_dmarc"]);
    }
}
