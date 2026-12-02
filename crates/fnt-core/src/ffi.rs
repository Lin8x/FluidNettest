//! Bridge for the native iOS app (UniFFI). Swift calls `runTool(name:argsJson:)` from a background
//! task and gets back `{"ok": result}` or `{"error": "message"}` as JSON.

/// Runs one tool and returns its result as JSON. Blocks the calling thread.
#[uniffi::export]
pub fn run_tool(name: String, args_json: String) -> String {
    let args: crate::Value = match serde_json::from_str(&args_json) {
        Ok(v) => v,
        Err(e) => return serde_json::json!({ "error": format!("Invalid arguments: {e}") }).to_string(),
    };
    match crate::runtime().block_on(crate::tools::call(&name, args)) {
        Ok(v) => serde_json::json!({ "ok": v }).to_string(),
        Err(e) => serde_json::json!({ "error": e }).to_string(),
    }
}

/// The engine version, for the About screen.
#[uniffi::export]
pub fn engine_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}
