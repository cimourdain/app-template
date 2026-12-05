//! The utility's logger: one line per record on the standard error.
//!
//! The level is `info` unless the `LOG_LEVEL` environment variable names another one (`error`,
//! `warn`, `info`, `debug` or `verbose`, the latter also spelled `trace`). Exports [`init`] and
//! [`parse_level`].

use std::io::Write;

use log::{LevelFilter, Log, Metadata, Record};

/// Environment variable overriding the log level.
const LEVEL_VARIABLE: &str = "LOG_LEVEL";

/// Writes the records to the standard error.
struct StderrLogger;

impl Log for StderrLogger {
    /// Tells whether a record is logged, from the maximum level.
    ///
    /// `metadata` is the record's level and target. Returns `true` when it is logged; it cannot
    /// fail.
    ///
    /// # Examples
    ///
    /// ```text
    /// StderrLogger.enabled(&Metadata::builder().level(Level::Error).build())
    /// ```
    fn enabled(&self, metadata: &Metadata) -> bool {
        metadata.level() <= log::max_level()
    }

    /// Writes one record as `LEVEL message`.
    ///
    /// `record` is the record. Returns nothing; a standard error that can't be written to is
    /// ignored, as there is nowhere left to report it.
    ///
    /// # Examples
    ///
    /// ```text
    /// info!("done") // writes "INFO done"
    /// ```
    fn log(&self, record: &Record) {
        if self.enabled(record.metadata()) {
            let _ = writeln!(std::io::stderr(), "{} {}", record.level(), record.args());
        }
    }

    /// Does nothing: the standard error is not buffered.
    ///
    /// Takes no argument, returns nothing and cannot fail.
    ///
    /// # Examples
    ///
    /// ```text
    /// log::logger().flush()
    /// ```
    fn flush(&self) {}
}

/// Reads a level's name.
///
/// `name` is the name, whatever its case. Returns the level, or `None` when the name is unknown.
///
/// # Examples
///
/// ```
/// use icon_generator::logger::parse_level;
///
/// assert_eq!(parse_level("verbose"), Some(log::LevelFilter::Trace));
/// assert_eq!(parse_level("loud"), None);
/// ```
pub fn parse_level(name: &str) -> Option<LevelFilter> {
    match name.to_ascii_lowercase().as_str() {
        "verbose" => Some(LevelFilter::Trace),
        other => other.parse().ok(),
    }
}

/// Installs the logger, at the level of `LOG_LEVEL` or `info`.
///
/// Takes no argument and returns nothing. A second call, or another logger already installed,
/// leaves that logger in place; an unknown level is warned about and `info` is used.
///
/// # Examples
///
/// ```
/// icon_generator::logger::init();
/// log::info!("ready");
/// ```
pub fn init() {
    let asked = std::env::var(LEVEL_VARIABLE).ok();
    let level = asked.as_deref().and_then(parse_level);
    if log::set_logger(&StderrLogger).is_ok() {
        log::set_max_level(level.unwrap_or(LevelFilter::Info));
        if let (Some(name), None) = (&asked, level) {
            log::warn!("unknown {LEVEL_VARIABLE} `{name}`, using `info`");
        }
        log::debug!("logger ready at level {}", log::max_level());
    }
}

#[cfg(test)]
mod tests {
    //! Tests of the level names.

    use super::*;

    /// Every documented level name is read, whatever its case, and others are not.
    ///
    /// Takes no argument, returns nothing and panics when an assertion fails. Example:
    /// `cargo test level_names_are_read`.
    #[test]
    fn level_names_are_read() {
        assert_eq!(parse_level("error"), Some(LevelFilter::Error));
        assert_eq!(parse_level("WARN"), Some(LevelFilter::Warn));
        assert_eq!(parse_level("info"), Some(LevelFilter::Info));
        assert_eq!(parse_level("debug"), Some(LevelFilter::Debug));
        assert_eq!(parse_level("Verbose"), Some(LevelFilter::Trace));
        assert_eq!(parse_level("trace"), Some(LevelFilter::Trace));
        assert_eq!(parse_level(""), None);
    }
}
