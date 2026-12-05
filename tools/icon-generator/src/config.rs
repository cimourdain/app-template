//! The values file: one TOML file describing the icon of every flavor.
//!
//! The top level holds the values the flavors share (`text`, `image-style`, `background`,
//! `background-style`, `text-style`, each named like the matching argument, `background = false`
//! being `--no-background`), and each `[flavors.<name>]` table holds its `output` file, relative to
//! the values file, and the keys it overrides. A flavor's key replaces the shared one as a whole:
//! two styles are not merged declaration by declaration. Exports [`generate_all`] and
//! [`ConfigError`].

use std::collections::{BTreeMap, BTreeSet};
use std::fmt;
use std::path::{Path, PathBuf};

use log::{debug, info};
use serde::Deserialize;

use crate::{render, write, Error, Request, DEFAULT_SIZE, DEFAULT_TEXT};

/// The whole values file: the shared values and the flavors.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "kebab-case", deny_unknown_fields)]
struct Values {
    text: Option<String>,
    image_style: Option<String>,
    background: Option<bool>,
    background_style: Option<String>,
    text_style: Option<String>,
    #[serde(default)]
    flavors: BTreeMap<String, Flavor>,
}

/// One `[flavors.<name>]` table.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "kebab-case", deny_unknown_fields)]
struct Flavor {
    output: PathBuf,
    text: Option<String>,
    image_style: Option<String>,
    background: Option<bool>,
    background_style: Option<String>,
    text_style: Option<String>,
}

/// Why a values file was rejected as a whole.
#[derive(Debug)]
pub enum ConfigError {
    /// The file could not be read.
    Read(std::io::Error),
    /// The file is not TOML, has an unknown key, a value of the wrong type or a flavor without
    /// `output`.
    Parse(toml::de::Error),
    /// The file has no `[flavors.<name>]` table.
    NoFlavor,
    /// A `background-style` is given to a text background that is disabled.
    Contradiction,
    /// Two flavors write the same file.
    SameOutput(PathBuf),
}

impl fmt::Display for ConfigError {
    /// Writes the message shown to the user.
    ///
    /// Takes the formatter to write to and returns its result, an error only when the formatter
    /// fails.
    ///
    /// # Examples
    ///
    /// ```
    /// use icon_generator::config::ConfigError;
    ///
    /// assert_eq!(ConfigError::NoFlavor.to_string(), "no [flavors.<name>] table");
    /// ```
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Read(error) => write!(f, "cannot read the file: {error}"),
            Self::Parse(error) => error.fmt(f),
            Self::NoFlavor => write!(f, "no [flavors.<name>] table"),
            Self::Contradiction => write!(
                f,
                "`background-style` contradicts `background = false`, which disables it"
            ),
            Self::SameOutput(path) => {
                write!(f, "two flavors write `{}`", path.display())
            }
        }
    }
}

impl std::error::Error for ConfigError {}

impl Values {
    /// Merges a flavor's keys over the shared ones into the request drawing its icon.
    ///
    /// `flavor` is one of the file's tables and `folder` the values file's folder, which its
    /// `output` is relative to. Returns the request, with the library's defaults for the keys
    /// neither sets.
    ///
    /// # Errors
    ///
    /// [`ConfigError::Contradiction`] when the shared values give a `background-style` along with
    /// `background = false`, or the flavor gives one to a background that is disabled. A flavor
    /// disabling the background simply ignores a shared style.
    ///
    /// # Examples
    ///
    /// ```text
    /// values.request(&values.flavors["dev"], Path::new("resources"))
    /// ```
    fn request(&self, flavor: &Flavor, folder: &Path) -> Result<Request, ConfigError> {
        let drawn = flavor.background.or(self.background).unwrap_or(true);
        // The shared values alone, or a style the flavor gives to a disabled background.
        let contradicts = (self.background == Some(false) && self.background_style.is_some())
            || (!drawn && flavor.background_style.is_some());
        if contradicts {
            return Err(ConfigError::Contradiction);
        }
        let pick = |own: &Option<String>, shared: &Option<String>| {
            own.as_ref().or(shared.as_ref()).cloned()
        };
        Ok(Request {
            image_style: pick(&flavor.image_style, &self.image_style).unwrap_or_default(),
            background_style: drawn.then(|| {
                pick(&flavor.background_style, &self.background_style).unwrap_or_default()
            }),
            text: pick(&flavor.text, &self.text).unwrap_or_else(|| DEFAULT_TEXT.to_string()),
            text_style: pick(&flavor.text_style, &self.text_style).unwrap_or_default(),
            size: DEFAULT_SIZE,
            output: folder.join(&flavor.output),
        })
    }
}

/// Draws and writes the icon of every flavor of a values file.
///
/// `path` is the values file. Returns nothing once every file is written.
///
/// # Errors
///
/// [`Error::Config`] when the file is rejected, [`Error::Flavor`] when a flavor's icon can't be
/// drawn: every icon is drawn before the first file is written, so these write nothing.
/// [`Error::Flavor`] also reports a file that can't be written; the flavors before it, in
/// alphabetical order, are then already written.
///
/// # Examples
///
/// ```
/// use icon_generator::config::generate_all;
///
/// let folder = std::env::temp_dir().join(format!("icons-doc-{}", std::process::id()));
/// std::fs::create_dir_all(&folder)?;
/// let values = folder.join("icons.toml");
/// std::fs::write(&values, "[flavors.dev]\noutput = \"dev.svg\"\n")?;
/// generate_all(&values)?;
/// assert!(folder.join("dev.svg").exists());
/// # std::fs::remove_dir_all(folder)?;
/// # Ok::<(), Box<dyn std::error::Error>>(())
/// ```
pub fn generate_all(path: &Path) -> Result<(), Error> {
    let rejected = |source| Error::Config {
        path: path.to_path_buf(),
        source,
    };
    debug!("reading the values file {}", path.display());
    let content =
        std::fs::read_to_string(path).map_err(|error| rejected(ConfigError::Read(error)))?;
    let values: Values =
        toml::from_str(&content).map_err(|error| rejected(ConfigError::Parse(error)))?;
    if values.flavors.is_empty() {
        return Err(rejected(ConfigError::NoFlavor));
    }
    debug!("{} flavors found", values.flavors.len());

    let folder = path.parent().unwrap_or_else(|| Path::new(""));
    let mut outputs = BTreeSet::new();
    let mut icons = Vec::new();
    for (name, flavor) in &values.flavors {
        let failed = |source| Error::Flavor {
            name: name.clone(),
            source: Box::new(source),
        };
        debug!("drawing the `{name}` flavor");
        let request = values
            .request(flavor, folder)
            .map_err(|error| failed(rejected(error)))?;
        if !outputs.insert(request.output.clone()) {
            return Err(rejected(ConfigError::SameOutput(request.output)));
        }
        let bytes = render(&request).map_err(failed)?;
        icons.push((name, request.output, bytes));
    }

    for (name, output, bytes) in icons {
        write(&output, &bytes).map_err(|source| Error::Flavor {
            name: name.clone(),
            source: Box::new(source),
        })?;
    }
    info!("every flavor of {} written", path.display());
    Ok(())
}
