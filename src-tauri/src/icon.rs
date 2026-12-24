//! The app icon people pick in Settings > General. Android switches launcher aliases. The desktop
//! apps change the dock and window icon while they're open, so the UI calls this at every start.
use tauri::AppHandle;

/// The icon as PNG: 512 px for the macOS dock, 256 px for a window.
#[cfg(desktop)]
fn png(name: &str) -> Option<&'static [u8]> {
    #[cfg(target_os = "macos")]
    macro_rules! file {
        ($n:literal) => {
            include_bytes!(concat!("../icons/app/", $n, ".png"))
        };
    }
    #[cfg(not(target_os = "macos"))]
    macro_rules! file {
        ($n:literal) => {
            include_bytes!(concat!("../../public/icons/app/", $n, ".png"))
        };
    }
    Some(match name {
        "default" => file!("default"),
        "dark" => file!("dark"),
        "light" => file!("light"),
        "minimal" => file!("minimal"),
        "ocean" => file!("ocean"),
        "lagoon" => file!("lagoon"),
        "sunset" => file!("sunset"),
        "violet" => file!("violet"),
        _ => return None,
    })
}

#[tauri::command]
#[allow(unused_variables)]
pub fn set_app_icon(app: AppHandle, name: String) -> Result<(), String> {
    #[cfg(target_os = "android")]
    {
        use tauri_plugin_fnt_native::NativeExt;
        return app
            .native()
            .radio("setIcon", serde_json::json!({ "name": name }))
            .map(|_| ());
    }
    #[cfg(target_os = "ios")]
    return Err("The iPhone app has its own icon setting".into());
    #[cfg(desktop)]
    {
        let bytes = png(&name).ok_or_else(|| format!("There's no icon named {name}"))?;
        show(&app, &name, bytes)
    }
}

#[cfg(target_os = "macos")]
fn show(_app: &AppHandle, name: &str, bytes: &[u8]) -> Result<(), String> {
    use objc2::{AnyThread, MainThreadMarker};
    use objc2_app_kit::{NSApplication, NSImage};
    use objc2_foundation::NSData;
    // Commands that aren't async run on the main thread, which AppKit needs.
    let mtm = MainThreadMarker::new().ok_or("The Dock icon can only change on the main thread")?;
    let image = if name == "default" {
        None // the icon from the app bundle
    } else {
        let data = NSData::with_bytes(bytes);
        Some(NSImage::initWithData(NSImage::alloc(), &data).ok_or("macOS couldn't read the icon")?)
    };
    // SAFETY: on the main thread, with an image AppKit made itself.
    unsafe { NSApplication::sharedApplication(mtm).setApplicationIconImage(image.as_deref()) };
    Ok(())
}

#[cfg(all(desktop, not(target_os = "macos")))]
fn show(app: &AppHandle, _name: &str, bytes: &[u8]) -> Result<(), String> {
    use tauri::{image::Image, Manager};
    let image = Image::from_bytes(bytes).map_err(|e| e.to_string())?;
    for w in app.webview_windows().values() {
        w.set_icon(image.clone()).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[cfg(all(test, desktop))]
mod tests {
    use super::*;

    #[test]
    fn every_icon_in_the_picker_is_a_png() {
        let config: serde_json::Value = serde_json::from_str(include_str!("../../design/icons/icons.json")).unwrap();
        let names = config["alternates"]
            .as_array()
            .unwrap()
            .iter()
            .filter_map(|v| v.as_str());
        for name in names.chain(["default"]) {
            assert!(png(name).unwrap().starts_with(b"\x89PNG"), "{name}");
        }
        assert!(png("nope").is_none());
    }
}
