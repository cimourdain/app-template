//! The application's backend library, run by `main.rs` (and by the mobile entry point).
//!
//! It holds the Tauri commands and exports [`run`], which registers the plugins, creates the
//! window and runs the application. Its steps are not logged yet: the logger comes with Story LLM.

/// Greets the caller; the starting screen's example command.
///
/// # Arguments
///
/// * `name` - who to greet.
///
/// # Returns
///
/// The greeting. It cannot fail.
///
/// # Examples
///
/// ```text
/// greet("Ada") == "Hello, Ada! You've been greeted from Rust!"
/// ```
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

/// Builds and runs the application, until it exits.
///
/// On desktop, it also registers the updater plugin, configured by `plugins > updater` in
/// `tauri.conf.json`. Registering it checks nothing and contacts no server.
///
/// # Panics
///
/// When Tauri cannot start the application, an invalid updater configuration included.
///
/// # Examples
///
/// ```no_run
/// app_lib::run();
/// ```
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![greet])
        .setup(|app| {
            #[cfg(desktop)]
            app.handle()
                .plugin(tauri_plugin_updater::Builder::new().build())?;

            // The window is created here (`"create": false` in tauri.conf.json) so that its title
            // comes from `productName`, which is generated from app.identity.json.
            for config in &app.config().app.windows {
                tauri::WebviewWindowBuilder::from_config(app.handle(), config)?
                    .title(&app.package_info().name)
                    .build()?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    //! Tests of the commands and of the configuration the plugins read at startup.

    use super::greet;

    /// The greeting holds the given name.
    ///
    /// Takes no argument, returns nothing and panics when the assertion fails. Example:
    /// `cargo test greet_names_the_caller`.
    #[test]
    fn greet_names_the_caller() {
        assert_eq!(greet("Ada"), "Hello, Ada! You've been greeted from Rust!");
    }

    /// The updater plugin can read its configuration, which it does when the app starts, and
    /// its endpoints are HTTPS addresses of the update manifest.
    ///
    /// Takes no argument and returns nothing. Errors when `tauri.conf.json` is not JSON or the
    /// plugin rejects its section; panics when an assertion fails. Example:
    /// `cargo test updater_configuration_is_accepted`.
    #[cfg(desktop)]
    #[test]
    fn updater_configuration_is_accepted() -> Result<(), serde_json::Error> {
        let config: serde_json::Value = serde_json::from_str(include_str!("../tauri.conf.json"))?;
        let updater: tauri_plugin_updater::Config =
            serde_json::from_value(config["plugins"]["updater"].clone())?;

        assert!(!updater.endpoints.is_empty());
        for endpoint in &updater.endpoints {
            assert_eq!(endpoint.scheme(), "https");
            assert!(endpoint.path().ends_with("/latest.json"));
        }
        Ok(())
    }
}
