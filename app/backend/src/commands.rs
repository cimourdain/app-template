//! The application's commands. Each one is listed in `build.rs`, which generates its
//! permissions, allowed in `permissions/default.toml`, and registered in [`crate::init`].
//!
//! Exports [`greet`].

/// Greets the caller; the starter screen's example command.
///
/// The frontend calls it as `plugin:application|greet`. The name is the user's input: it is not
/// logged.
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
/// ```
/// use tauri_plugin_application::commands::greet;
///
/// assert_eq!(greet("Ada"), "Hello, Ada! You've been greeted from Rust!");
/// ```
#[tauri::command]
pub fn greet(name: &str) -> String {
    log::debug!("Greeting the caller");
    format!("Hello, {name}! You've been greeted from Rust!")
}

#[cfg(test)]
mod tests {
    //! Tests of the commands, called as Rust functions.

    use super::greet;

    /// The greeting holds the given name.
    ///
    /// Takes no argument, returns nothing and panics when the assertion fails. Example:
    /// `cargo test greet_names_the_caller`.
    #[test]
    fn greet_names_the_caller() {
        assert_eq!(greet("Ada"), "Hello, Ada! You've been greeted from Rust!");
    }
}
