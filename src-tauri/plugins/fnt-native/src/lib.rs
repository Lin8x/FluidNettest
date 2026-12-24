//! FluidNettest's native code for Android and iOS, called from Rust (see `update.rs`) and JS.
//!
//! - `install_source`: who installed the app (F-Droid, Obtainium, Play, a file; App Store,
//!   TestFlight or sideloaded on iOS), so updates go the right way.
//! - `signing_cert`: SHA-256 of the APK signing certificate, to check this copy is official.
//! - `install_apk`: hands a verified APK to the Android system installer.
//! - `schedule_background`: WorkManager (Android) and BGTaskScheduler (iOS) wake-ups for
//!   scheduled backups, sync and update checks.
use serde::{de::DeserializeOwned, Serialize};
use tauri::{plugin::TauriPlugin, Manager, Runtime};

#[cfg(mobile)]
use tauri::plugin::PluginHandle;

#[cfg(target_os = "ios")]
tauri::ios_plugin_binding!(init_plugin_fnt_native);

pub struct Native<R: Runtime> {
    #[cfg(mobile)]
    handle: PluginHandle<R>,
    #[cfg(not(mobile))]
    _p: std::marker::PhantomData<fn() -> R>,
}

impl<R: Runtime> Native<R> {
    #[allow(unused_variables)]
    fn call<T: DeserializeOwned, A: Serialize>(&self, cmd: &str, args: A) -> Result<T, String> {
        #[cfg(mobile)]
        return self.handle.run_mobile_plugin(cmd, args).map_err(|e| e.to_string());
        #[cfg(not(mobile))]
        Err("Only available on Android and iOS".into())
    }

    /// Android: the installer's package name ("" for a file install). iOS: appstore, testflight
    /// or sideload.
    pub fn install_source(&self) -> Result<String, String> {
        self.call::<serde_json::Value, _>("installSource", ())
            .map(|v| v["source"].as_str().unwrap_or("").to_string())
    }

    /// SHA-256 of the signing certificate, upper-case hex with colons (Android).
    pub fn signing_cert(&self) -> Result<String, String> {
        self.call::<serde_json::Value, _>("signingCert", ())
            .map(|v| v["sha256"].as_str().unwrap_or("").to_string())
    }

    /// Opens the system installer for an APK in the app's cache folder. Returns "started", or
    /// "permission-needed" after opening the "install unknown apps" setting.
    pub fn install_apk(&self, path: &str) -> Result<String, String> {
        self.call::<serde_json::Value, _>("installApk", serde_json::json!({ "path": path }))
            .map(|v| v["status"].as_str().unwrap_or("").to_string())
    }
}

impl<R: Runtime> Native<R> {
    /// Android: the active network's interface, gateway, DNS servers, private DNS, kind and
    /// Wi-Fi name, from ConnectivityManager (the kernel tables are hidden from apps).
    pub fn network_info(&self) -> Result<serde_json::Value, String> {
        self.call::<serde_json::Value, _>("networkInfo", ())
    }
}

impl<R: Runtime> Native<R> {
    /// Android: starts capture through the VPN slot (asking the user the first time) and
    /// returns the tunnel's file descriptor, which the caller then owns and must close.
    pub fn vpn_start(&self) -> Result<i32, String> {
        self.call::<serde_json::Value, _>("vpnStart", ()).and_then(|v| {
            v["fd"]
                .as_i64()
                .map(|f| f as i32)
                .ok_or_else(|| "No tunnel came back".to_string())
        })
    }

    /// Android: stops the capture service after the tunnel was closed.
    pub fn vpn_stop(&self) -> Result<(), String> {
        self.call::<serde_json::Value, _>("vpnStop", ()).map(|_| ())
    }
}

impl<R: Runtime> Native<R> {
    /// Android: one of the radio readers (wifiScan, cellInfo, btScan, nfcRead, nfcStop), or
    /// setIcon, which switches the launcher icon. Errors
    /// that start with "permission:" name the permission the user has to allow first.
    pub fn radio(&self, cmd: &str, args: serde_json::Value) -> Result<serde_json::Value, String> {
        self.call::<serde_json::Value, _>(cmd, args)
    }
}

pub trait NativeExt<R: Runtime> {
    fn native(&self) -> &Native<R>;
}

impl<R: Runtime, T: Manager<R>> NativeExt<R> for T {
    fn native(&self) -> &Native<R> {
        self.state::<Native<R>>().inner()
    }
}

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    tauri::plugin::Builder::new("fnt-native")
        .setup(|app, _api| {
            #[cfg(target_os = "android")]
            let handle = _api.register_android_plugin("io.github.lin8x.fluidnettest.fntnative", "NativePlugin")?;
            #[cfg(target_os = "ios")]
            let handle = _api.register_ios_plugin(init_plugin_fnt_native)?;
            #[cfg(mobile)]
            app.manage(Native { handle });
            #[cfg(not(mobile))]
            app.manage(Native::<R> {
                _p: std::marker::PhantomData,
            });
            Ok(())
        })
        .build()
}
