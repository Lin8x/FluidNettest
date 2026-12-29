//! The app icon people pick in Settings > General. Android switches launcher aliases. The desktop
//! apps change the dock and window icon while they're open, so the UI calls this at every start.
use tauri::AppHandle;

/// The icon: a 512 px PNG for the macOS dock, an .ico for Windows, a 256 px PNG for a Linux window.
#[cfg(desktop)]
fn file(name: &str) -> Option<&'static [u8]> {
    #[cfg(target_os = "macos")]
    macro_rules! file {
        ($n:literal) => {
            include_bytes!(concat!("../icons/app/", $n, ".png"))
        };
    }
    #[cfg(windows)]
    macro_rules! file {
        ($n:literal) => {
            include_bytes!(concat!("../icons/windows/", $n, ".ico"))
        };
    }
    #[cfg(not(any(target_os = "macos", windows)))]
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
        let bytes = file(&name).ok_or_else(|| format!("There's no icon named {name}"))?;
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

/// Sets the title bar icon and the larger one the taskbar and Alt+Tab use. `set_icon` only does the
/// first, from one size that Windows then shrinks, so each gets the drawing made for its size.
#[cfg(windows)]
fn show(app: &AppHandle, _name: &str, bytes: &[u8]) -> Result<(), String> {
    use tauri::Manager;
    use windows::Win32::{
        Foundation::{LPARAM, WPARAM},
        UI::{
            HiDpi::{GetDpiForWindow, GetSystemMetricsForDpi},
            WindowsAndMessaging::{SendMessageW, ICON_BIG, ICON_SMALL, SM_CXICON, SM_CXSMICON, WM_SETICON},
        },
    };
    for w in app.webview_windows().values() {
        let hwnd = w.hwnd().map_err(|e| e.to_string())?;
        for (kind, metric) in [(ICON_SMALL, SM_CXSMICON), (ICON_BIG, SM_CXICON)] {
            // SAFETY: the window is open, and its icon has to outlive it, so the handle is never freed.
            // That's one small handle each time someone picks an icon.
            unsafe {
                let size = GetSystemMetricsForDpi(metric, GetDpiForWindow(hwnd)).max(16);
                let icon = handle(bytes, size)?;
                SendMessageW(
                    hwnd,
                    WM_SETICON,
                    Some(WPARAM(kind as usize)),
                    Some(LPARAM(icon.0 as isize)),
                );
            }
        }
    }
    Ok(())
}

#[cfg(windows)]
fn handle(ico: &[u8], size: i32) -> Result<windows::Win32::UI::WindowsAndMessaging::HICON, String> {
    use windows::Win32::UI::WindowsAndMessaging::{CreateIconFromResourceEx, LR_DEFAULTCOLOR};
    let image = best(ico, size as u32).ok_or("The icon file is damaged")?;
    // SAFETY: Windows copies the image out of the slice. 0x00030000 is the only version it accepts.
    unsafe { CreateIconFromResourceEx(image, true, 0x0003_0000, size, size, LR_DEFAULTCOLOR) }
        .map_err(|e| e.to_string())
}

/// The smallest picture in an .ico that is at least `size` px wide, or the largest one.
#[cfg(any(windows, test))]
fn best(ico: &[u8], size: u32) -> Option<&[u8]> {
    let count = u16::from_le_bytes(ico.get(4..6)?.try_into().ok()?) as usize;
    let entries = ico.get(6..6 + 16 * count)?.chunks_exact(16);
    // A width of 0 means 256.
    let width = |e: &[u8]| if e[0] == 0 { 256 } else { e[0] as u32 };
    let e = entries
        .clone()
        .filter(|e| width(e) >= size)
        .min_by_key(|e| width(e))
        .or_else(|| entries.max_by_key(|e| width(e)))?;
    let at = |i: usize| u32::from_le_bytes([e[i], e[i + 1], e[i + 2], e[i + 3]]) as usize;
    ico.get(at(12)..at(12).checked_add(at(8))?)
}

#[cfg(all(desktop, not(any(target_os = "macos", windows))))]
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

    fn names() -> Vec<String> {
        let config: serde_json::Value = serde_json::from_str(include_str!("../../design/icons/icons.json")).unwrap();
        let alternates = config["alternates"].as_array().unwrap();
        let names = alternates.iter().filter_map(|v| v.as_str());
        names.chain(["default"]).map(String::from).collect()
    }

    #[test]
    fn every_icon_in_the_picker_has_a_file() {
        let start: &[u8] = if cfg!(windows) { b"\0\0\x01\0" } else { b"\x89PNG" };
        for name in names() {
            assert!(file(&name).unwrap().starts_with(start), "{name}");
        }
        assert!(file("nope").is_none());
    }

    #[test]
    fn picks_the_drawing_made_for_each_size() {
        let ico = include_bytes!("../icons/windows/default.ico");
        // The width is in the PNG's own header.
        let width = |size| u32::from_be_bytes(best(ico, size).unwrap()[16..20].try_into().unwrap());
        for (size, want) in [(16, 16), (24, 24), (28, 32), (32, 32), (56, 64), (96, 96), (200, 96)] {
            assert_eq!(width(size), want, "{size} px");
        }
        assert!(best(b"not an icon", 16).is_none());
    }

    #[cfg(windows)]
    #[test]
    fn windows_accepts_every_icon() {
        use windows::Win32::UI::WindowsAndMessaging::DestroyIcon;
        for name in names() {
            for size in [16, 20, 24, 32, 48, 64, 96] {
                let icon = handle(file(&name).unwrap(), size).unwrap_or_else(|e| panic!("{name} at {size}: {e}"));
                unsafe { DestroyIcon(icon) }.unwrap();
            }
        }
    }
}
