//! Build script of the Tauri project that builds the application.
//!
//! It runs Tauri's build step with what the application folder adds to this folder, so that nothing
//! of the application's is written here:
//!
//! - **Configuration.** When the Tauri CLI didn't pass one (`TAURI_CONFIG`, set from its `--config`
//!   files), as with `cargo check`, `cargo test` or `cargo clippy`, the application folder's
//!   `backend/tauri.app.conf.json` (its names, identifier, icons and updater settings) is merged
//!   into `tauri.conf.json`, as `--config` would.
//! - **Capabilities.** Those of `capabilities/` (the template's permissions) and of the application
//!   folder's `backend/capabilities/` (its own) are copied together into the build's `OUT_DIR`, where
//!   Tauri reads them.
//!
//! The application folder is `appFolder` of the repository's `app.identity.json`, the `packageName`
//! by default. Tauri's build still writes the capabilities' JSON schemas into `gen/schemas/`, which
//! git ignores (`template/.gitignore`). Exports nothing.

use std::env;
use std::error::Error;
use std::fs;
use std::path::{Path, PathBuf};

/// The repository's root, from this crate's folder (`template/backend/host/`).
const ROOT: &str = "../../..";
/// The identity file, at the repository's root.
const IDENTITY_FILE: &str = "app.identity.json";
/// The application folder's Tauri configuration, in its folder.
const APP_CONFIG: &str = "backend/tauri.app.conf.json";
/// The application folder's capabilities, in its folder.
const APP_CAPABILITIES: &str = "backend/capabilities";
/// The template's capabilities, in this crate's folder.
const TEMPLATE_CAPABILITIES: &str = "capabilities";

/// Reads the application folder's name from the identity file.
///
/// # Arguments
///
/// * `root` - the repository's root.
///
/// # Returns
///
/// The folder's name: `appFolder`, or `packageName` when there is none.
///
/// # Errors
///
/// When the identity file can't be read, is not JSON, or names no folder.
///
/// # Examples
///
/// ```text
/// app_folder(Path::new("../../.."))? // "app"
/// ```
fn app_folder(root: &Path) -> Result<String, Box<dyn Error>> {
    let path = root.join(IDENTITY_FILE);
    println!("cargo:rerun-if-changed={}", path.display());
    let identity: serde_json::Value = serde_json::from_str(&fs::read_to_string(&path)?)?;
    identity["appFolder"]
        .as_str()
        .or_else(|| identity["packageName"].as_str())
        .map(str::to_owned)
        .ok_or_else(|| format!("{IDENTITY_FILE} names no appFolder nor packageName").into())
}

/// Gives Tauri's build and the `generate_context!` macro the application folder's configuration,
/// when the Tauri CLI passed none.
///
/// # Arguments
///
/// * `folder` - the application folder.
///
/// # Returns
///
/// Nothing: it sets `TAURI_CONFIG` for Tauri's build, and for the crate's compilation.
///
/// # Errors
///
/// When the configuration can't be read or is not JSON.
///
/// # Examples
///
/// ```text
/// use_app_config(Path::new("../../../app"))?;
/// ```
fn use_app_config(folder: &Path) -> Result<(), Box<dyn Error>> {
    let path = folder.join(APP_CONFIG);
    println!("cargo:rerun-if-changed={}", path.display());
    if env::var_os("TAURI_CONFIG").is_some() {
        return Ok(());
    }
    let config: serde_json::Value = serde_json::from_str(&fs::read_to_string(&path)?)?;
    let inline = serde_json::to_string(&config)?;
    // The build script is single-threaded: nothing reads the environment meanwhile.
    env::set_var("TAURI_CONFIG", &inline);
    println!("cargo:rustc-env=TAURI_CONFIG={inline}");
    Ok(())
}

/// Copies the JSON and TOML files of a capabilities folder into another one.
///
/// # Arguments
///
/// * `from` - the folder to copy; nothing is copied when it doesn't exist.
/// * `to` - the folder to copy into, which exists.
/// * `prefix` - prepended to each copied file's name, so that two folders' files can't collide.
///
/// # Returns
///
/// Nothing.
///
/// # Errors
///
/// When a file can't be listed or copied.
///
/// # Examples
///
/// ```text
/// copy_capabilities(Path::new("capabilities"), &out, "template-")?;
/// ```
fn copy_capabilities(from: &Path, to: &Path, prefix: &str) -> Result<(), Box<dyn Error>> {
    println!("cargo:rerun-if-changed={}", from.display());
    if !from.is_dir() {
        return Ok(());
    }
    for entry in fs::read_dir(from)? {
        let path = entry?.path();
        let is_capability = matches!(
            path.extension().and_then(|e| e.to_str()),
            Some("json" | "toml")
        );
        if let (true, Some(name)) = (is_capability, path.file_name()) {
            let mut target = prefix.to_owned();
            target.push_str(&name.to_string_lossy());
            fs::copy(&path, to.join(target))?;
        }
    }
    Ok(())
}

/// Gathers the template's and the application's capabilities into the build's folder.
///
/// # Arguments
///
/// * `folder` - the application folder.
///
/// # Returns
///
/// The glob pattern of the gathered capabilities, for Tauri's build.
///
/// # Errors
///
/// When `OUT_DIR` is not set, or a file can't be copied.
///
/// # Examples
///
/// ```text
/// let pattern = gather_capabilities(Path::new("../../../app"))?;
/// ```
fn gather_capabilities(folder: &Path) -> Result<String, Box<dyn Error>> {
    let out = PathBuf::from(env::var("OUT_DIR")?).join("capabilities");
    if out.exists() {
        fs::remove_dir_all(&out)?;
    }
    fs::create_dir_all(&out)?;
    copy_capabilities(Path::new(TEMPLATE_CAPABILITIES), &out, "template-")?;
    copy_capabilities(&folder.join(APP_CAPABILITIES), &out, "application-")?;
    Ok(format!("{}/*", out.display()))
}

/// Runs Tauri's build step with the application folder's configuration and capabilities.
///
/// # Panics
///
/// When the identity, the configuration or a capability can't be read, or Tauri's build fails, which
/// fails the build with the reason.
///
/// # Examples
///
/// ```text
/// cargo build   # runs it before compiling the crate
/// ```
fn main() {
    let result = (|| -> Result<(), Box<dyn Error>> {
        let root = Path::new(ROOT);
        let folder = root.join(app_folder(root)?);
        use_app_config(&folder)?;
        // Tauri's build keeps the pattern for the whole run.
        let pattern: &'static str = Box::leak(gather_capabilities(&folder)?.into_boxed_str());
        tauri_build::try_build(tauri_build::Attributes::new().capabilities_path_pattern(pattern))?;
        Ok(())
    })();
    if let Err(error) = result {
        panic!("the application's build step failed: {error}");
    }
}
