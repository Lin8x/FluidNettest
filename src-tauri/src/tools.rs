//! The engine's tools, the SSH terminal and the encrypted workspace, called from the web UI.

use serde::Deserialize;
use std::collections::HashMap;
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, State};
use tokio::sync::mpsc;

type Res<T> = Result<T, String>;

/// Runs one engine tool. The interface checks scope and asks for confirmation before active tools.
#[tauri::command]
pub async fn tool(app: AppHandle, name: String, args: serde_json::Value) -> Res<serde_json::Value> {
    #[cfg(target_os = "android")]
    if let Some(r) = android_capture(&app, &name, &args).await {
        return r;
    }
    #[cfg(target_os = "android")]
    if let Some(r) = android_radio(&app, &name, &args).await {
        return r;
    }
    let out = fnt_core::tools::call(&name, args).await?;
    if name == "network_info" {
        return Ok(with_mobile_network(&app, out));
    }
    Ok(out)
}

/// Android: capture goes through the VPN slot. Starting asks the system for the tunnel (and the
/// user, the first time); stopping closes it and stops the VPN service. Polling is the same as
/// everywhere else.
#[cfg(target_os = "android")]
async fn android_capture(app: &AppHandle, name: &str, args: &serde_json::Value) -> Option<Res<serde_json::Value>> {
    use tauri_plugin_fnt_native::NativeExt;
    match name {
        "capture_interfaces" => Some(Ok(serde_json::json!([]))),
        "capture_start" => {
            let a = app.clone();
            // Waits for the user's answer to Android's VPN prompt, so it runs off the async workers.
            let fd = match tokio::task::spawn_blocking(move || a.native().vpn_start()).await {
                Ok(Ok(fd)) => fd,
                Ok(Err(e)) => return Some(Err(e)),
                Err(e) => return Some(Err(e.to_string())),
            };
            let seconds = args.get("seconds").and_then(|v| v.as_u64()).unwrap_or(0);
            let started = match unsafe { fnt_core::capture::tunnel::TunFd::new(fd) } {
                Ok(dev) => fnt_core::capture::tunnel::start(dev, "this phone's apps", seconds),
                Err(e) => Err(format!("Couldn't open the capture tunnel: {e}")),
            };
            if started.is_err() {
                let _ = app.native().vpn_stop();
            }
            Some(started.and_then(|s| serde_json::to_value(s).map_err(|e| e.to_string())))
        }
        "capture_stop" | "capture_close" => {
            let r = fnt_core::tools::call(name, args.clone()).await;
            // The engine drops the tunnel a moment after Stop; then the service can go.
            let a = app.clone();
            tokio::spawn(async move {
                tokio::time::sleep(std::time::Duration::from_millis(600)).await;
                let _ = a.native().vpn_stop();
            });
            Some(r)
        }
        _ => None,
    }
}

/// Android: Wi-Fi, Bluetooth, cellular and NFC come from the phone's own radios, through the
/// plugin. They may wait (a scan, a tag held to the phone), so they run off the async workers.
#[cfg(target_os = "android")]
async fn android_radio(app: &AppHandle, name: &str, args: &serde_json::Value) -> Option<Res<serde_json::Value>> {
    use tauri_plugin_fnt_native::NativeExt;
    let cmd = match name {
        "wifi_scan" => "wifiScan",
        "bt_scan" => "btScan",
        "cell_info" => "cellInfo",
        "nfc_read" => "nfcRead",
        "nfc_stop" => "nfcStop",
        _ => return None,
    };
    let a = app.clone();
    let args = args.clone();
    let r = match tokio::task::spawn_blocking(move || a.native().radio(cmd, args)).await {
        Ok(r) => r,
        Err(e) => return Some(Err(e.to_string())),
    };
    Some(r.map(|v| match name {
        "wifi_scan" => serde_json::to_value(fnt_core::wifi::from_android(&v)).unwrap_or_default(),
        "bt_scan" => v["devices"].clone(),
        _ => v,
    }))
}

/// Android hides the routing table and resolv.conf from apps: fills in the gateway, DNS servers,
/// network kind and Wi-Fi name from ConnectivityManager.
#[allow(unused_variables, unused_mut)]
fn with_mobile_network(app: &AppHandle, mut out: serde_json::Value) -> serde_json::Value {
    #[cfg(target_os = "android")]
    {
        use tauri_plugin_fnt_native::NativeExt;
        if let Ok(m) = app.native().network_info() {
            let s = |k: &str| {
                m.get(k)
                    .and_then(|v| v.as_str())
                    .filter(|v| !v.is_empty())
                    .map(String::from)
            };
            for (from, to) in [
                ("gateway", "gateway"),
                ("privateDns", "private_dns"),
                ("kind", "kind"),
                ("ssid", "ssid"),
                ("interface", "primary"),
            ] {
                if let Some(v) = s(from) {
                    out[to] = v.into();
                }
            }
            if let Some(a) = s("address") {
                out["local_ip"] = a.clone().into();
                if let Some(p) = m.get("prefix").and_then(|p| p.as_u64()) {
                    if let Ok(ip) = a.parse::<std::net::Ipv4Addr>() {
                        let mask = if p == 0 { 0 } else { u32::MAX << (32 - p.min(32)) };
                        out["cidr"] = format!("{}/{p}", std::net::Ipv4Addr::from(u32::from(ip) & mask)).into();
                    }
                }
            }
            if let Some(d) = m.get("dns").and_then(|d| d.as_array()).filter(|d| !d.is_empty()) {
                out["dns"] = serde_json::Value::Array(d.clone());
            }
        }
    }
    out
}

// ------------------------------------------------------------------ workspace

fn workspace_path() -> Res<std::path::PathBuf> {
    let dir = dirs::data_dir()
        .ok_or("No data folder on this system")?
        .join("io.github.lin8x.fluidnettest");
    std::fs::create_dir_all(&dir).map_err(|e| format!("Creating the data folder: {e}"))?;
    Ok(dir.join("workspace.json"))
}

/// The workspace (engagements, hosts, findings, notes), sealed with its own data key under the
/// master key in the OS keychain, the same way as saved credentials.
#[tauri::command]
pub fn workspace_load() -> Res<Option<String>> {
    let l = fnt_vault::load(&workspace_path()?, &fnt_vault::OsKeychain)?;
    Ok(l.secrets.get("workspace").cloned())
}

#[tauri::command]
pub fn workspace_save(data: String) -> Res<fnt_vault::Status> {
    let mut m = HashMap::new();
    m.insert("workspace".to_string(), data);
    fnt_vault::save(&workspace_path()?, &fnt_vault::OsKeychain, &m)
}

// ------------------------------------------------------------------ terminal

enum Cmd {
    Input(Vec<u8>),
    Resize(u32, u32),
    Close,
}

#[derive(Default)]
pub struct Terminals(Mutex<HashMap<String, mpsc::UnboundedSender<Cmd>>>);

#[derive(Deserialize)]
pub struct Size {
    cols: u32,
    rows: u32,
}

/// Opens an SSH shell. Output arrives as `term-data` events ({id, data}); `term-exit` when it ends.
/// Returns the server's host key fingerprint.
#[tauri::command]
pub async fn term_open(
    app: AppHandle,
    terms: State<'_, Terminals>,
    id: String,
    conn: fnt_core::ssh::Conn,
    size: Size,
) -> Res<String> {
    let (shell, fp) = fnt_core::ssh::shell(&conn, size.cols, size.rows).await?;
    let (tx, mut rx) = mpsc::unbounded_channel::<Cmd>();
    terms.0.lock().unwrap().insert(id.clone(), tx);
    let fnt_core::ssh::Shell { session, mut channel } = shell;
    tauri::async_runtime::spawn(async move {
        loop {
            tokio::select! {
                msg = channel.wait() => match msg {
                    Some(russh::ChannelMsg::Data { data }) | Some(russh::ChannelMsg::ExtendedData { data, .. }) => {
                        let _ = app.emit("term-data", serde_json::json!({ "id": id, "data": String::from_utf8_lossy(&data) }));
                    }
                    Some(russh::ChannelMsg::ExitStatus { .. }) | Some(russh::ChannelMsg::Eof) | Some(russh::ChannelMsg::Close) | None => break,
                    _ => {}
                },
                cmd = rx.recv() => match cmd {
                    Some(Cmd::Input(b)) => { let _ = channel.data(&b[..]).await; }
                    Some(Cmd::Resize(c, r)) => { let _ = channel.window_change(c, r, 0, 0).await; }
                    Some(Cmd::Close) | None => break,
                },
            }
        }
        let _ = channel.close().await;
        let _ = session.disconnect(russh::Disconnect::ByApplication, "", "en").await;
        let _ = app.emit("term-exit", serde_json::json!({ "id": id }));
    });
    Ok(fp)
}

fn send(terms: &Terminals, id: &str, c: Cmd) -> Res<()> {
    terms
        .0
        .lock()
        .unwrap()
        .get(id)
        .ok_or("This terminal is closed")?
        .send(c)
        .map_err(|_| "This terminal is closed".to_string())
}

#[tauri::command]
pub fn term_write(terms: State<'_, Terminals>, id: String, data: String) -> Res<()> {
    send(&terms, &id, Cmd::Input(data.into_bytes()))
}

#[tauri::command]
pub fn term_resize(terms: State<'_, Terminals>, id: String, size: Size) -> Res<()> {
    send(&terms, &id, Cmd::Resize(size.cols, size.rows))
}

#[tauri::command]
pub fn term_close(terms: State<'_, Terminals>, id: String) -> Res<()> {
    let r = send(&terms, &id, Cmd::Close);
    terms.0.lock().unwrap().remove(&id);
    r
}

/// Linux desktop: lets this app capture packets, once. Gives its binary the raw-socket
/// capabilities with `pkexec setcap`, which asks for your password in the system's own dialog.
/// They apply from the next start of the app.
#[tauri::command]
pub async fn capture_allow() -> Res<String> {
    #[cfg(target_os = "linux")]
    {
        let exe = std::env::current_exe().map_err(|e| e.to_string())?;
        if std::env::var_os("APPIMAGE").is_some() {
            return Err("The AppImage can't be given capture permission because it runs from a read-only image. Install the .deb or .rpm, or capture on your Agent.".into());
        }
        let out = tokio::process::Command::new("pkexec")
            .arg("setcap")
            .arg("cap_net_raw,cap_net_admin=eip")
            .arg(&exe)
            .output()
            .await
            .map_err(|e| {
                format!(
                    "Couldn't ask for permission (pkexec): {e}. Run: sudo setcap cap_net_raw,cap_net_admin=eip {}",
                    exe.display()
                )
            })?;
        if !out.status.success() {
            let msg = String::from_utf8_lossy(&out.stderr).trim().to_string();
            return Err(if out.status.code() == Some(126) || out.status.code() == Some(127) {
                "Permission wasn't given.".into()
            } else {
                format!(
                    "setcap failed: {msg}. You can run it yourself: sudo setcap cap_net_raw,cap_net_admin=eip {}",
                    exe.display()
                )
            });
        }
        Ok("Capture is allowed. Restart FluidNettest to start capturing.".into())
    }
    #[cfg(not(target_os = "linux"))]
    {
        Err("This system doesn't need this step.".into())
    }
}
