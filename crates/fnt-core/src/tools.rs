//! One entry point for every tool, so the Tauri app, the server's API and the iOS bridge expose
//! exactly the same tools with the same arguments: `call("dns", {"name": "example.com"})`.

use crate::{Res, Value};
use serde::de::DeserializeOwned;
use serde::Deserialize;
use serde_json::json;

fn args<T: DeserializeOwned>(v: Value) -> Res<T> {
    serde_json::from_value(v).map_err(|e| format!("Invalid arguments: {e}"))
}

fn out<T: serde::Serialize>(v: T) -> Res<Value> {
    serde_json::to_value(v).map_err(|e| e.to_string())
}

/// What each tool needs, for the interface and the API docs.
pub struct Tool {
    pub name: &'static str,
    /// Active tools touch other machines and are checked against the engagement's scope.
    pub active: bool,
    pub ssh: bool,
}

pub const TOOLS: &[Tool] = &[
    Tool {
        name: "subnet",
        active: false,
        ssh: false,
    },
    Tool {
        name: "dns",
        active: false,
        ssh: false,
    },
    Tool {
        name: "rdap",
        active: false,
        ssh: false,
    },
    Tool {
        name: "domain",
        active: false,
        ssh: false,
    },
    Tool {
        name: "tls",
        active: true,
        ssh: false,
    },
    Tool {
        name: "http",
        active: true,
        ssh: false,
    },
    Tool {
        name: "http_review",
        active: true,
        ssh: false,
    },
    Tool {
        name: "ping",
        active: true,
        ssh: false,
    },
    Tool {
        name: "ports",
        active: true,
        ssh: false,
    },
    Tool {
        name: "banner",
        active: true,
        ssh: false,
    },
    Tool {
        name: "discover",
        active: true,
        ssh: false,
    },
    Tool {
        name: "local_networks",
        active: false,
        ssh: false,
    },
    Tool {
        name: "network_info",
        active: false,
        ssh: false,
    },
    Tool {
        name: "public_ip",
        active: false,
        ssh: false,
    },
    Tool {
        name: "wol",
        active: false,
        ssh: false,
    },
    Tool {
        name: "oui",
        active: false,
        ssh: false,
    },
    Tool {
        name: "capture_interfaces",
        active: false,
        ssh: false,
    },
    Tool {
        name: "capture_start",
        active: false,
        ssh: false,
    },
    Tool {
        name: "capture_poll",
        active: false,
        ssh: false,
    },
    Tool {
        name: "capture_stop",
        active: false,
        ssh: false,
    },
    Tool {
        name: "capture_close",
        active: false,
        ssh: false,
    },
    Tool {
        name: "ssh_exec",
        active: true,
        ssh: true,
    },
    Tool {
        name: "audit_server",
        active: true,
        ssh: true,
    },
    Tool {
        name: "audit_docker",
        active: true,
        ssh: true,
    },
    Tool {
        name: "intel_gate",
        active: false,
        ssh: false,
    },
    Tool {
        name: "intel_ct",
        active: false,
        ssh: false,
    },
    Tool {
        name: "intel_crawl",
        active: true,
        ssh: false,
    },
    Tool {
        name: "intel_doc_meta",
        active: true,
        ssh: false,
    },
    Tool {
        name: "intel_email_pattern",
        active: false,
        ssh: false,
    },
    Tool {
        name: "intel_breach",
        active: false,
        ssh: false,
    },
    Tool {
        name: "intel_resolve",
        active: false,
        ssh: false,
    },
    Tool {
        name: "wifi_scan",
        active: false,
        ssh: false,
    },
    Tool {
        name: "bt_scan",
        active: false,
        ssh: false,
    },
    Tool {
        name: "traceroute",
        active: true,
        ssh: false,
    },
    Tool {
        name: "leak_test",
        active: false,
        ssh: false,
    },
    Tool {
        name: "vuln_match",
        active: false,
        ssh: false,
    },
    Tool {
        name: "vuln_nvd",
        active: false,
        ssh: false,
    },
    Tool {
        name: "default_creds",
        active: true,
        ssh: false,
    },
];

#[derive(Deserialize)]
struct Dns {
    name: String,
    #[serde(default)]
    types: Vec<String>,
    #[serde(default)]
    server: crate::dns::Server,
}
#[derive(Deserialize)]
struct HostPort {
    host: String,
    #[serde(default)]
    port: Option<u16>,
    #[serde(default)]
    count: Option<u32>,
}
#[derive(Deserialize)]
struct Q {
    #[serde(alias = "query", alias = "input", alias = "url", alias = "domain", alias = "mac")]
    q: String,
    #[serde(default)]
    server: crate::dns::Server,
}
#[derive(Deserialize)]
struct Wol {
    mac: String,
    #[serde(default)]
    broadcast: Option<String>,
    #[serde(default)]
    port: Option<u16>,
}
#[derive(Deserialize)]
struct IntelGate {
    #[serde(default)]
    scope: crate::scope::Scope,
    #[serde(default)]
    roe: Option<crate::intel::Roe>,
    request: crate::intel::Request,
}
#[derive(Deserialize)]
struct DocMeta {
    #[serde(default)]
    url: Option<String>,
    /// The file itself, base64.
    #[serde(default)]
    data: Option<String>,
}
#[derive(Deserialize)]
struct EmailPattern {
    known: Vec<crate::intel::Known>,
    /// Names to make addresses for.
    #[serde(default)]
    names: Vec<String>,
}
#[derive(Deserialize)]
struct Breach {
    #[serde(alias = "domain")]
    q: String,
    key: String,
}
#[derive(Deserialize)]
struct Secs {
    #[serde(default)]
    seconds: Option<u32>,
}
#[derive(Deserialize)]
struct Services {
    services: Vec<crate::vuln::Service>,
}
#[derive(Deserialize)]
struct Nvd {
    product: String,
    version: String,
}
#[derive(Deserialize)]
struct Resolve {
    entities: Vec<crate::intel::Ent>,
}

#[cfg(feature = "ssh")]
#[derive(Deserialize)]
struct SshExec {
    conn: crate::ssh::Conn,
    command: String,
}

pub async fn call(name: &str, a: Value) -> Res<Value> {
    match name {
        "subnet" => out(crate::calc::subnet(&args::<Q>(a)?.q)?),
        "dns" => {
            let d: Dns = args(a)?;
            out(crate::dns::lookup(&d.name, &d.types, &d.server).await?)
        }
        "rdap" => out(crate::rdap::lookup(&args::<Q>(a)?.q).await?),
        "domain" => {
            let q: Q = args(a)?;
            out(crate::domain::check(&q.q, &q.server).await?)
        }
        "tls" => {
            let h: HostPort = args(a)?;
            out(crate::tls::inspect(&h.host, h.port).await?)
        }
        "http" => out(crate::http::send(args(a)?).await?),
        "http_review" => out(crate::http::review(&args::<Q>(a)?.q).await?),
        "ping" => {
            let h: HostPort = args(a)?;
            out(crate::ports::tcp_ping(&h.host, h.port, h.count.unwrap_or(4)).await?)
        }
        "ports" => out(crate::ports::scan(args(a)?).await?),
        "banner" => {
            let h: HostPort = args(a)?;
            out(json!({ "banner": crate::ports::grab(&h.host, h.port.unwrap_or(80)).await? }))
        }
        "discover" => out(crate::discover::discover(args(a)?).await?),
        "capture_interfaces" => out(crate::capture::interfaces()),
        "capture_start" => out(crate::capture::start(args(a)?)?),
        "capture_poll" => out(crate::capture::poll(args(a)?)?),
        "capture_stop" => out(crate::capture::stop(args(a)?)?),
        "capture_close" => out(crate::capture::close(args(a)?)?),
        "local_networks" => out(crate::discover::local_networks()),
        "network_info" => out(crate::netinfo::info()),
        "public_ip" => out(crate::netinfo::public_ip().await?),
        "wol" => {
            let w: Wol = args(a)?;
            out(json!({ "message": crate::wol::wake(&w.mac, w.broadcast, w.port).await? }))
        }
        "wifi_scan" => out(tokio::task::spawn_blocking(crate::wifi::scan)
            .await
            .map_err(|e| e.to_string())??),
        "bt_scan" => {
            let s = args::<Secs>(a)?.seconds.unwrap_or(8);
            out(tokio::task::spawn_blocking(move || crate::bt::scan(s))
                .await
                .map_err(|e| e.to_string())??)
        }
        "cell_info" | "nfc_read" | "nfc_stop" => {
            Err("This needs the Android app: it reads the phone's own radio.".into())
        }
        "traceroute" => out(crate::trace::trace(args(a)?).await?),
        "leak_test" => out(crate::leak::test().await?),
        "vuln_match" => {
            let m = crate::vuln::match_services(&args::<Services>(a)?.services);
            out(json!({ "matches": m, "rules": crate::vuln::rule_count() }))
        }
        "vuln_nvd" => {
            let n: Nvd = args(a)?;
            out(crate::vuln::nvd(&n.product, &n.version).await?)
        }
        "default_creds" => out(crate::defcreds::check(args(a)?).await?),
        "oui" => out(json!({ "vendor": crate::oui::vendor(&args::<Q>(a)?.q) })),
        "intel_gate" => {
            let g: IntelGate = args(a)?;
            out(crate::intel::gate(&g.scope, g.roe.as_ref(), &g.request))
        }
        "intel_ct" => out(crate::intel::ct(&args::<Q>(a)?.q).await?),
        "intel_crawl" => out(crate::intel::crawl(args(a)?).await?),
        "intel_doc_meta" => {
            let d: DocMeta = args(a)?;
            let bytes = match (d.data, d.url) {
                (Some(b), _) => crate::intel::base64(&b)?,
                (None, Some(u)) => crate::intel::fetch_file(&u).await?,
                _ => return Err("Give a file or its address.".into()),
            };
            out(crate::intel::doc_meta(&bytes)?)
        }
        "intel_email_pattern" => {
            let e: EmailPattern = args(a)?;
            let p = crate::intel::email_pattern(&e.known)?;
            let made: Vec<_> = e
                .names
                .iter()
                .filter_map(|n| {
                    crate::intel::apply(&p.pattern, n)
                        .map(|l| json!({ "name": n, "email": format!("{l}@{}", p.domain) }))
                })
                .collect();
            out(json!({ "pattern": p, "addresses": made }))
        }
        "intel_breach" => {
            let b: Breach = args(a)?;
            out(crate::intel::breach(&b.q, &b.key).await?)
        }
        "intel_resolve" => out(crate::intel::resolve_entities(&args::<Resolve>(a)?.entities)),
        #[cfg(feature = "ssh")]
        "ssh_exec" => {
            let s: SshExec = args(a)?;
            let (e, fp) = crate::ssh::run(&s.conn, &s.command).await?;
            out(json!({ "result": e, "fingerprint": fp }))
        }
        #[cfg(feature = "ssh")]
        "audit_server" => out(crate::audit::server(args(a)?).await?),
        #[cfg(feature = "ssh")]
        "audit_docker" => out(crate::audit::docker(args(a)?).await?),
        _ => Err(format!("Unknown tool {name}")),
    }
}

/// The host or targets a tool would touch, for the scope check.
pub fn targets_of(name: &str, a: &Value) -> Vec<String> {
    let s = |k: &str| a.get(k).and_then(|v| v.as_str()).map(String::from);
    match name {
        "ports" | "default_creds" => a["targets"]
            .as_array()
            .map(|t| t.iter().filter_map(|x| x.as_str().map(String::from)).collect())
            .unwrap_or_default(),
        "discover" => s("targets")
            .map(|t| crate::calc::expand_targets(&t, 4096).unwrap_or_default())
            .unwrap_or_default(),
        "ssh_exec" | "audit_server" | "audit_docker" => a
            .get("conn")
            .or(Some(a))
            .and_then(|c| c.get("host"))
            .and_then(|h| h.as_str())
            .map(|h| vec![h.to_string()])
            .unwrap_or_default(),
        _ => s("host").or_else(|| s("url")).or_else(|| s("q")).into_iter().collect(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn assert_send<T: Send>(_: T) {}
    #[test]
    fn futures_are_send() {
        assert_send(call("x", json!({})));
    }

    #[tokio::test]
    async fn dispatch() {
        let v = call("subnet", json!({"input": "10.0.0.1/30"})).await.unwrap();
        assert_eq!(v["hosts"], "2");
        assert!(call("nope", json!({})).await.is_err());
        assert!(call("subnet", json!({}))
            .await
            .unwrap_err()
            .contains("Invalid arguments"));
        assert_eq!(targets_of("ports", &json!({"targets": ["a", "b"]})), vec!["a", "b"]);
        assert_eq!(
            targets_of("audit_server", &json!({"via": "ssh", "host": "box"})),
            vec!["box"]
        );
    }
}
