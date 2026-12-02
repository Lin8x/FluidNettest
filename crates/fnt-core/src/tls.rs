//! TLS and certificate review: protocol versions, cipher, certificate chain, expiry, trust.

use crate::{Check, Res, Severity};
use rustls::client::danger::{HandshakeSignatureValid, ServerCertVerified, ServerCertVerifier};
use rustls::pki_types::{CertificateDer, ServerName, UnixTime};
use rustls::{ClientConfig, DigitallySignedStruct, ProtocolVersion, RootCertStore, SignatureScheme};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::net::TcpStream;
use tokio_rustls::TlsConnector;
use x509_parser::prelude::*;

fn provider() -> Arc<rustls::crypto::CryptoProvider> {
    Arc::new(rustls::crypto::ring::default_provider())
}

fn roots() -> Arc<RootCertStore> {
    Arc::new(RootCertStore {
        roots: webpki_roots::TLS_SERVER_ROOTS.to_vec(),
    })
}

/// Accepts every certificate so it can be inspected, and records what normal verification said.
#[derive(Debug)]
struct Inspect {
    inner: Arc<rustls::client::WebPkiServerVerifier>,
    verdict: Mutex<Option<Result<(), String>>>,
}

impl ServerCertVerifier for Inspect {
    fn verify_server_cert(
        &self,
        end_entity: &CertificateDer<'_>,
        intermediates: &[CertificateDer<'_>],
        server_name: &ServerName<'_>,
        ocsp: &[u8],
        now: UnixTime,
    ) -> Result<ServerCertVerified, rustls::Error> {
        let r = self
            .inner
            .verify_server_cert(end_entity, intermediates, server_name, ocsp, now);
        *self.verdict.lock().unwrap() = Some(r.map(|_| ()).map_err(|e| e.to_string()));
        Ok(ServerCertVerified::assertion())
    }
    fn verify_tls12_signature(
        &self,
        m: &[u8],
        c: &CertificateDer<'_>,
        d: &DigitallySignedStruct,
    ) -> Result<HandshakeSignatureValid, rustls::Error> {
        self.inner.verify_tls12_signature(m, c, d)
    }
    fn verify_tls13_signature(
        &self,
        m: &[u8],
        c: &CertificateDer<'_>,
        d: &DigitallySignedStruct,
    ) -> Result<HandshakeSignatureValid, rustls::Error> {
        self.inner.verify_tls13_signature(m, c, d)
    }
    fn supported_verify_schemes(&self) -> Vec<SignatureScheme> {
        self.inner.supported_verify_schemes()
    }
}

#[derive(Debug, Serialize, Clone)]
pub struct Cert {
    pub subject: String,
    pub issuer: String,
    pub names: Vec<String>,
    pub not_before: String,
    pub not_after: String,
    pub days_left: i64,
    pub key: String,
    pub signature: String,
    pub sha256: String,
    pub serial: String,
    pub self_signed: bool,
}

#[derive(Debug, Serialize)]
pub struct Report {
    pub host: String,
    pub port: u16,
    pub ip: String,
    pub protocol: String,
    pub cipher: String,
    pub alpn: String,
    pub tls12: bool,
    pub tls13: bool,
    pub trusted: bool,
    pub trust_error: String,
    pub chain: Vec<Cert>,
    pub checks: Vec<Check>,
}

fn cert_info(der: &[u8]) -> Option<Cert> {
    let (_, c) = X509Certificate::from_der(der).ok()?;
    let names = c
        .subject_alternative_name()
        .ok()
        .flatten()
        .map(|s| {
            s.value
                .general_names
                .iter()
                .filter_map(|n| match n {
                    GeneralName::DNSName(d) => Some(d.to_string()),
                    GeneralName::IPAddress(b) if b.len() == 4 => {
                        Some(std::net::Ipv4Addr::new(b[0], b[1], b[2], b[3]).to_string())
                    }
                    _ => None,
                })
                .collect()
        })
        .unwrap_or_default();
    let spki = c.public_key();
    let key = match spki.parsed() {
        Ok(x509_parser::public_key::PublicKey::RSA(r)) => format!("RSA {} bits", r.key_size()),
        Ok(x509_parser::public_key::PublicKey::EC(e)) => format!("EC {} bits", e.key_size()),
        _ => spki.algorithm.algorithm.to_id_string(),
    };
    let sig_oid = c.signature_algorithm.algorithm.to_id_string();
    let signature = match sig_oid.as_str() {
        "1.2.840.113549.1.1.11" => "SHA-256 with RSA",
        "1.2.840.113549.1.1.12" => "SHA-384 with RSA",
        "1.2.840.113549.1.1.13" => "SHA-512 with RSA",
        "1.2.840.113549.1.1.5" => "SHA-1 with RSA",
        "1.2.840.113549.1.1.4" => "MD5 with RSA",
        "1.2.840.10045.4.3.2" => "ECDSA with SHA-256",
        "1.2.840.10045.4.3.3" => "ECDSA with SHA-384",
        "1.3.101.112" => "Ed25519",
        "1.2.840.113549.1.1.10" => "RSA-PSS",
        _ => "",
    };
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);
    Some(Cert {
        subject: c.subject().to_string(),
        issuer: c.issuer().to_string(),
        names,
        not_before: c.validity().not_before.to_datetime().to_string(),
        not_after: c.validity().not_after.to_datetime().to_string(),
        days_left: (c.validity().not_after.timestamp() - now).div_euclid(86_400),
        key,
        signature: if signature.is_empty() {
            sig_oid
        } else {
            signature.into()
        },
        sha256: hex::encode(Sha256::digest(der)),
        serial: c.raw_serial_as_string(),
        self_signed: c.subject() == c.issuer(),
    })
}

async fn starttls(s: &mut TcpStream, port: u16) -> Res<()> {
    // SMTP submission and relay ports upgrade with STARTTLS.
    if !matches!(port, 25 | 587 | 2525) {
        return Ok(());
    }
    let mut r = BufReader::new(s);
    let mut line = String::new();
    let mut read_reply = async |r: &mut BufReader<&mut TcpStream>| -> Res<String> {
        let mut all = String::new();
        loop {
            line.clear();
            tokio::time::timeout(Duration::from_secs(8), r.read_line(&mut line))
                .await
                .map_err(|_| "The mail server didn't answer".to_string())?
                .map_err(|e| e.to_string())?;
            all.push_str(&line);
            if line.len() < 4 || line.as_bytes()[3] != b'-' {
                return Ok(all);
            }
        }
    };
    read_reply(&mut r).await?;
    r.get_mut()
        .write_all(b"EHLO fluidnettest.local\r\n")
        .await
        .map_err(|e| e.to_string())?;
    let ehlo = read_reply(&mut r).await?;
    if !ehlo.to_ascii_uppercase().contains("STARTTLS") {
        return Err("The mail server doesn't offer STARTTLS".into());
    }
    r.get_mut()
        .write_all(b"STARTTLS\r\n")
        .await
        .map_err(|e| e.to_string())?;
    let go = read_reply(&mut r).await?;
    if !go.starts_with("220") {
        return Err(format!("The mail server refused STARTTLS: {}", go.trim()));
    }
    Ok(())
}

struct Hand {
    protocol: Option<ProtocolVersion>,
    cipher: String,
    alpn: String,
    chain: Vec<Vec<u8>>,
    verdict: Option<Result<(), String>>,
}

async fn handshake(
    host: &str,
    ip: std::net::IpAddr,
    port: u16,
    versions: &[&'static rustls::SupportedProtocolVersion],
) -> Res<Hand> {
    let inner = rustls::client::WebPkiServerVerifier::builder_with_provider(roots(), provider())
        .build()
        .map_err(|e| e.to_string())?;
    let v = Arc::new(Inspect {
        inner,
        verdict: Mutex::new(None),
    });
    let mut cfg = ClientConfig::builder_with_provider(provider())
        .with_protocol_versions(versions)
        .map_err(|e| e.to_string())?
        .dangerous()
        .with_custom_certificate_verifier(v.clone())
        .with_no_client_auth();
    cfg.alpn_protocols = vec![b"h2".to_vec(), b"http/1.1".to_vec()];
    let mut tcp = tokio::time::timeout(Duration::from_secs(6), TcpStream::connect((ip, port)))
        .await
        .map_err(|_| format!("{host}:{port} didn't answer"))?
        .map_err(|e| format!("Can't connect to {host}:{port}: {e}"))?;
    starttls(&mut tcp, port).await?;
    let name = ServerName::try_from(host.to_string()).map_err(|_| format!("{host} isn't a valid name"))?;
    let tls = tokio::time::timeout(
        Duration::from_secs(8),
        TlsConnector::from(Arc::new(cfg)).connect(name, tcp),
    )
    .await
    .map_err(|_| "The TLS handshake timed out".to_string())?
    .map_err(|e| format!("TLS handshake failed: {e}"))?;
    let (_, c) = tls.get_ref();
    let verdict = v.verdict.lock().unwrap().clone();
    Ok(Hand {
        protocol: c.protocol_version(),
        cipher: c
            .negotiated_cipher_suite()
            .map(|s| format!("{:?}", s.suite()))
            .unwrap_or_default(),
        alpn: c
            .alpn_protocol()
            .map(|a| String::from_utf8_lossy(a).into_owned())
            .unwrap_or_default(),
        chain: c
            .peer_certificates()
            .map(|cs| cs.iter().map(|c| c.to_vec()).collect())
            .unwrap_or_default(),
        verdict,
    })
}

pub async fn inspect(host: &str, port: Option<u16>) -> Res<Report> {
    let host = crate::scope::host_of(host);
    let port = port.unwrap_or(443);
    let ip = crate::ports::resolve(&host).await?;
    let main = handshake(&host, ip, port, &[&rustls::version::TLS13, &rustls::version::TLS12]).await?;
    let tls13 = main.protocol == Some(ProtocolVersion::TLSv1_3);
    let tls12 = if tls13 {
        handshake(&host, ip, port, &[&rustls::version::TLS12]).await.is_ok()
    } else {
        main.protocol == Some(ProtocolVersion::TLSv1_2)
    };
    let chain: Vec<Cert> = main.chain.iter().filter_map(|d| cert_info(d)).collect();
    let (trusted, trust_error) = match &main.verdict {
        Some(Ok(())) => (true, String::new()),
        Some(Err(e)) => (false, e.clone()),
        None => (false, "No certificate was checked".into()),
    };
    let mut checks = Vec::new();
    if trusted {
        checks.push(Check::new(
            "tls.trusted",
            "Certificate is trusted",
            Severity::Pass,
            "The chain leads to a public root and matches the name.",
        ));
    } else {
        checks.push(Check::new("tls.untrusted", "Certificate isn't trusted", Severity::High, trust_error.clone()).fix("Use a certificate from a public CA (for example Let's Encrypt) that covers this name, and serve the full chain."));
    }
    if let Some(leaf) = chain.first() {
        if leaf.days_left < 0 {
            checks.push(
                Check::new(
                    "tls.expired",
                    "Certificate has expired",
                    Severity::Critical,
                    format!("It expired on {}.", leaf.not_after),
                )
                .fix("Renew the certificate."),
            );
        } else if leaf.days_left < 14 {
            checks.push(
                Check::new(
                    "tls.expiring",
                    "Certificate expires soon",
                    Severity::Medium,
                    format!("{} days left.", leaf.days_left),
                )
                .fix("Renew it, or check that automatic renewal works."),
            );
        } else {
            checks.push(Check::new(
                "tls.valid",
                "Certificate is in date",
                Severity::Pass,
                format!("{} days left.", leaf.days_left),
            ));
        }
        if leaf.signature.contains("SHA-1") || leaf.signature.contains("MD5") {
            checks.push(
                Check::new(
                    "tls.weak_signature",
                    "Weak certificate signature",
                    Severity::High,
                    leaf.signature.clone(),
                )
                .fix("Reissue the certificate with SHA-256 or better."),
            );
        }
        if let Some(bits) = leaf
            .key
            .strip_prefix("RSA ")
            .and_then(|k| k.split(' ').next())
            .and_then(|b| b.parse::<u32>().ok())
        {
            if bits < 2048 {
                checks.push(
                    Check::new("tls.weak_key", "Weak certificate key", Severity::High, leaf.key.clone())
                        .fix("Use an RSA key of at least 2048 bits, or an EC key."),
                );
            }
        }
        if leaf.self_signed && chain.len() == 1 {
            checks.push(
                Check::new(
                    "tls.self_signed",
                    "Self-signed certificate",
                    Severity::Medium,
                    "Browsers and clients will warn about it.",
                )
                .fix("Use a public CA, or your own internal CA trusted by your devices."),
            );
        }
    }
    if tls13 {
        checks.push(Check::new(
            "tls.tls13",
            "TLS 1.3 supported",
            Severity::Pass,
            "The newest protocol version is offered.",
        ));
    } else {
        checks.push(
            Check::new(
                "tls.no_tls13",
                "TLS 1.3 not supported",
                Severity::Low,
                "Only TLS 1.2 was negotiated.",
            )
            .fix("Enable TLS 1.3 on the server."),
        );
    }
    Ok(Report {
        host,
        port,
        ip: ip.to_string(),
        protocol: main
            .protocol
            .map(|p| format!("{p:?}").replace("TLSv1_", "TLS 1."))
            .unwrap_or_default(),
        cipher: main.cipher,
        alpn: main.alpn,
        tls12,
        tls13,
        trusted,
        trust_error,
        chain,
        checks,
    })
}
