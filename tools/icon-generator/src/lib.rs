//! Draws an application icon from a few CSS-like style properties.
//!
//! The icon has layers on a square canvas: the image, the text background (a tile), then the text
//! and its emojis. Exports [`generate`], which checks a [`Request`] and writes its file, in two
//! steps, [`render`] and [`write`], with their [`Error`], and the modules [`config`] (the values file
//! of several icons), [`style`] (the parser), [`fonts`] (the bundled ones), [`text`] (the text's
//! layout), [`draw`] (the drawing and encoding) and [`logger`].

pub mod config;
pub mod draw;
pub mod fonts;
pub mod logger;
pub mod style;
pub mod text;

use std::fmt;
use std::path::{Path, PathBuf};

use log::{debug, info, warn};

use crate::config::ConfigError;
use crate::draw::DrawError;
use crate::style::{BackgroundStyle, ImageStyle, StyleError, TextStyle};
use crate::text::TextError;

/// Text drawn when none is asked.
pub const DEFAULT_TEXT: &str = "🚀";

/// Side of a PNG, in pixels, when none is asked.
pub const DEFAULT_SIZE: u32 = 1024;

/// Largest side of a PNG, so that a mistyped size doesn't exhaust the memory.
pub const MAX_SIZE: u32 = 16_384;

/// What to draw, and where.
#[derive(Debug, Clone)]
pub struct Request {
    /// Declarations of the image layer; empty for the defaults.
    pub image_style: String,
    /// Declarations of the text background (empty for the defaults); `None` disables it.
    pub background_style: Option<String>,
    /// The line of text, emojis included.
    pub text: String,
    /// Declarations of the text; empty for the defaults.
    pub text_style: String,
    /// Side of a PNG in pixels; an SVG has no use for it.
    pub size: u32,
    /// File to write, whose extension (`.svg` or `.png`) chooses the format.
    pub output: PathBuf,
}

/// The format of the written file.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Format {
    /// A flattened SVG.
    Svg,
    /// A square PNG.
    Png,
}

impl Format {
    /// Reads the format from a file's extension, whatever its case.
    ///
    /// `output` is the file to write. Returns the format.
    ///
    /// # Errors
    ///
    /// [`Error::Extension`] when the extension is missing or is neither `svg` nor `png`.
    ///
    /// # Examples
    ///
    /// ```text
    /// Format::of(Path::new("icon.png")) // Ok(Format::Png)
    /// ```
    fn of(output: &Path) -> Result<Self, Error> {
        match output
            .extension()
            .and_then(|e| e.to_str())
            .map(str::to_ascii_lowercase)
            .as_deref()
        {
            Some("svg") => Ok(Self::Svg),
            Some("png") => Ok(Self::Png),
            _ => Err(Error::Extension(output.to_path_buf())),
        }
    }
}

/// Why no icon was written.
#[derive(Debug)]
pub enum Error {
    /// A style was rejected.
    Style {
        /// The argument holding the style.
        argument: &'static str,
        /// What was wrong with it.
        source: StyleError,
    },
    /// The text can't be drawn.
    Text(TextError),
    /// The output file is neither `.svg` nor `.png`.
    Extension(PathBuf),
    /// The size is 0 or larger than [`MAX_SIZE`].
    Size(u32),
    /// The icon could not be drawn.
    Draw(DrawError),
    /// The file could not be written.
    Write {
        /// The output file.
        path: PathBuf,
        /// The system's error.
        source: std::io::Error,
    },
    /// A values file was rejected.
    Config {
        /// The values file.
        path: PathBuf,
        /// What was wrong with it.
        source: ConfigError,
    },
    /// One flavor of a values file failed.
    Flavor {
        /// The flavor's name.
        name: String,
        /// Why it failed.
        source: Box<Error>,
    },
}

impl fmt::Display for Error {
    /// Writes the message shown to the user, naming what was rejected.
    ///
    /// Takes the formatter to write to and returns its result, an error only when the formatter
    /// fails.
    ///
    /// # Examples
    ///
    /// ```
    /// let message = icon_generator::Error::Size(0).to_string();
    /// assert_eq!(message, "--size: invalid value `0`, expected 1 to 16384");
    /// ```
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Style { argument, source } => write!(f, "{argument}: {source}"),
            Self::Text(error) => write!(f, "--text: {error}"),
            Self::Extension(path) => write!(
                f,
                "--output: unknown extension of `{}`, expected `.svg` or `.png`",
                path.display()
            ),
            Self::Size(size) => {
                write!(
                    f,
                    "--size: invalid value `{size}`, expected 1 to {MAX_SIZE}"
                )
            }
            Self::Draw(error) => error.fmt(f),
            Self::Write { path, source } => {
                write!(f, "cannot write `{}`: {source}", path.display())
            }
            Self::Config { path, source } => write!(f, "`{}`: {source}", path.display()),
            Self::Flavor { name, source } => write!(f, "flavor `{name}`: {source}"),
        }
    }
}

impl std::error::Error for Error {}

/// Checks a request, draws its icon and writes the file.
///
/// `request` says what to draw and where. Returns nothing once the file is written.
///
/// # Errors
///
/// An [`Error`]. Everything is checked and drawn before the file is touched, so a rejected request
/// writes nothing.
///
/// # Examples
///
/// ```
/// use icon_generator::{generate, Request, DEFAULT_SIZE, DEFAULT_TEXT};
///
/// let output = std::env::temp_dir().join(format!("icon-doc-{}.svg", std::process::id()));
/// generate(&Request {
///     image_style: String::new(),
///     background_style: Some("color: #a6d189".into()),
///     text: DEFAULT_TEXT.into(),
///     text_style: String::new(),
///     size: DEFAULT_SIZE,
///     output: output.clone(),
/// })?;
/// assert!(output.exists());
/// # std::fs::remove_file(output)?;
/// # Ok::<(), Box<dyn std::error::Error>>(())
/// ```
pub fn generate(request: &Request) -> Result<(), Error> {
    let bytes = render(request)?;
    write(&request.output, &bytes)
}

/// Checks a request and draws its icon, without writing anything.
///
/// `request` says what to draw; its `output` only chooses the format. Returns the file's content.
///
/// # Errors
///
/// An [`Error`], for anything but the writing of the file.
///
/// # Examples
///
/// ```
/// use icon_generator::{render, Request, DEFAULT_SIZE, DEFAULT_TEXT};
///
/// let svg = render(&Request {
///     image_style: String::new(),
///     background_style: None,
///     text: DEFAULT_TEXT.into(),
///     text_style: String::new(),
///     size: DEFAULT_SIZE,
///     output: "icon.svg".into(),
/// })?;
/// assert!(svg.starts_with(b"<svg"));
/// # Ok::<(), icon_generator::Error>(())
/// ```
pub fn render(request: &Request) -> Result<Vec<u8>, Error> {
    // The text itself is left out of the logs.
    debug!(
        "request: image `{}`, background {:?}, text style `{}`, size {}, output {}",
        request.image_style,
        request.background_style,
        request.text_style,
        request.size,
        request.output.display()
    );
    let format = Format::of(&request.output)?;
    if !(1..=MAX_SIZE).contains(&request.size) {
        return Err(Error::Size(request.size));
    }
    let image = ImageStyle::parse(&request.image_style).map_err(|source| Error::Style {
        argument: "--image-style",
        source,
    })?;
    let background = request
        .background_style
        .as_deref()
        .map(BackgroundStyle::parse)
        .transpose()
        .map_err(|source| Error::Style {
            argument: "--background-style",
            source,
        })?;
    let text_error = |source| Error::Style {
        argument: "--text-style",
        source,
    };
    let text_style = TextStyle::parse(&request.text_style).map_err(text_error)?;
    let (offset, side) = draw::text_box(background.as_ref());
    text_style.check_room(side).map_err(text_error)?;
    if format == Format::Svg && request.size != DEFAULT_SIZE {
        warn!("--size only applies to a PNG output, ignored");
    }

    let text = text::text_svg(&request.text, &text_style, offset, side).map_err(Error::Text)?;
    let tree =
        draw::parse(&draw::layers_svg(&image, background.as_ref(), &text)).map_err(Error::Draw)?;
    let bytes = match format {
        Format::Svg => draw::to_svg(&tree).map_err(Error::Draw)?.into_bytes(),
        Format::Png => draw::to_png(&tree, request.size).map_err(Error::Draw)?,
    };
    Ok(bytes)
}

/// Writes an icon's content to its file.
///
/// `output` is the file, replaced if it exists, and `bytes` what [`render`] returned. Returns
/// nothing once written.
///
/// # Errors
///
/// [`Error::Write`] when the system can't write the file.
///
/// # Examples
///
/// ```
/// let output = std::env::temp_dir().join(format!("icon-write-{}.svg", std::process::id()));
/// icon_generator::write(&output, b"<svg/>")?;
/// # std::fs::remove_file(output)?;
/// # Ok::<(), Box<dyn std::error::Error>>(())
/// ```
pub fn write(output: &Path, bytes: &[u8]) -> Result<(), Error> {
    debug!("writing {} bytes", bytes.len());
    std::fs::write(output, bytes).map_err(|source| Error::Write {
        path: output.to_path_buf(),
        source,
    })?;
    info!("icon written to {}", output.display());
    Ok(())
}
