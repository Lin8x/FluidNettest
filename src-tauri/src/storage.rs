//! Where the app keeps its files: the workspace and saved credentials.
//!
//! Desktop systems use the user's data and settings folders. Android has neither: apps there get
//! no HOME, so the `dirs` crate finds nothing, and the app's private folder has to come from the
//! system at startup (`init_android`).

use std::path::{Path, PathBuf};
use std::sync::OnceLock;

type Res<T> = Result<T, String>;

const APP_ID: &str = "io.github.lin8x.fluidnettest";

/// The app's private folder, on systems where it has to be asked for at startup.
static PRIVATE: OnceLock<PathBuf> = OnceLock::new();

/// Finds and creates the app's private folder. Called once, before the interface loads.
#[cfg(target_os = "android")]
pub fn init_android<R: tauri::Runtime, M: tauri::Manager<R>>(app: &M) -> Res<()> {
    let root = app.path().app_data_dir().map_err(|e| format!("Data folder: {e}"))?;
    let _ = PRIVATE.set(create(&android_folder(&root))?);
    Ok(())
}

/// Inside `no_backup`, which Android leaves out of Google backups and transfers to a new phone:
/// without a keychain these files aren't encrypted unless the app lock is on.
#[cfg(any(target_os = "android", test))]
fn android_folder(app_data: &Path) -> PathBuf {
    app_data.join("no_backup").join(APP_ID)
}

fn create(dir: &Path) -> Res<PathBuf> {
    std::fs::create_dir_all(dir).map_err(|e| format!("Creating the data folder: {e}"))?;
    Ok(dir.to_path_buf())
}

fn folder(private: Option<&PathBuf>, system: Option<PathBuf>) -> Res<PathBuf> {
    match private {
        Some(p) => create(p),
        None => create(&system.ok_or("No data folder on this system")?.join(APP_ID)),
    }
}

/// The folder for the workspace.
pub fn data_folder() -> Res<PathBuf> {
    folder(PRIVATE.get(), dirs::data_dir())
}

/// The folder for saved credentials.
pub fn settings_folder() -> Res<PathBuf> {
    folder(PRIVATE.get(), dirs::config_dir())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn saves_in_the_private_folder_when_the_system_has_no_home() {
        let root = std::env::temp_dir().join(format!("fnt-storage-{}", std::process::id()));
        let private = android_folder(&root);
        // Android: no home folder, so `dirs` finds nothing.
        assert!(folder(None, None).is_err());
        let file = folder(Some(&private), None).unwrap().join("workspace.json");
        assert!(file.starts_with(root.join("no_backup")));
        let keys = fnt_vault::MemoryKeyStore {
            unavailable: true,
            ..Default::default()
        };
        let data = [("workspace".to_string(), "{}".to_string())].into();
        fnt_vault::save(&file, &keys, &data).unwrap();
        assert_eq!(fnt_vault::load(&file, &keys).unwrap().secrets, data);
        std::fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn desktop_keeps_using_the_system_folder() {
        let root = std::env::temp_dir().join(format!("fnt-storage-desktop-{}", std::process::id()));
        assert_eq!(folder(None, Some(root.clone())).unwrap(), root.join(APP_ID));
        std::fs::remove_dir_all(&root).unwrap();
    }
}
