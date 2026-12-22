//! FluidNettest engine.
//!
//! Every check the app runs lives here, so the desktop and Android app (Tauri), the server and
//! Agent (axum), and the native iOS app (UniFFI) all behave the same. Every function returns plain
//! serializable data; the interfaces only display it.
//!
//! Checks only use ordinary sockets (TCP, UDP, TLS, HTTP, DNS, SSH), which every platform allows
//! without root or admin rights. Nothing here writes to the systems it looks at: server and
//! Docker audits run read-only commands only.

#[cfg(feature = "ssh")]
pub mod audit;
pub mod bt;
pub mod calc;
pub mod capture;
pub mod defcreds;
pub mod discover;
pub mod dns;
pub mod domain;
#[cfg(feature = "ffi")]
pub mod ffi;
pub mod http;
pub mod intel;
pub mod leak;
pub mod netinfo;
pub mod oui;
pub mod ports;
pub mod rdap;
pub mod scope;
#[cfg(feature = "ssh")]
pub mod ssh;
pub mod tls;
pub mod tools;
pub mod trace;
pub mod vuln;
pub mod wifi;
pub mod wol;
#[cfg(feature = "ffi")]
uniffi::setup_scaffolding!();

pub use serde_json::Value;

/// Errors are plain text: they end up in the interface as they are.
pub type Res<T> = Result<T, String>;

pub(crate) fn err<E: std::fmt::Display>(what: &'static str) -> impl Fn(E) -> String {
    move |e| format!("{what}: {e}")
}

/// A finding a check produced, ready to be added to an engagement.
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize, PartialEq)]
pub struct Check {
    /// Stable identifier of the check, for example `tls.expired`.
    pub id: String,
    pub title: String,
    pub severity: Severity,
    /// What was seen.
    pub detail: String,
    /// How to fix it, when there is something to fix.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub fix: String,
}

#[derive(Debug, Clone, Copy, serde::Serialize, serde::Deserialize, PartialEq, Eq, PartialOrd, Ord)]
#[serde(rename_all = "lowercase")]
pub enum Severity {
    Pass,
    Info,
    Low,
    Medium,
    High,
    Critical,
}

impl Check {
    pub fn new(id: &str, title: &str, severity: Severity, detail: impl Into<String>) -> Self {
        Check {
            id: id.into(),
            title: title.into(),
            severity,
            detail: detail.into(),
            fix: String::new(),
        }
    }
    pub fn fix(mut self, fix: &str) -> Self {
        self.fix = fix.into();
        self
    }
}

/// A shared multi-threaded runtime for callers that aren't async themselves (iOS, the CLI).
pub fn runtime() -> &'static tokio::runtime::Runtime {
    use std::sync::OnceLock;
    static RT: OnceLock<tokio::runtime::Runtime> = OnceLock::new();
    RT.get_or_init(|| {
        tokio::runtime::Builder::new_multi_thread()
            .worker_threads(2)
            .enable_all()
            .build()
            .expect("tokio runtime")
    })
}
