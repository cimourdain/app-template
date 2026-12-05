//! The only fonts ever read: three pinned files, loaded when the utility runs.
//!
//! The repository doesn't carry them: `template/scripts/fetch-icon-fonts.mjs` (`make icon-fonts`)
//! downloads them and checks their SHA-256 into the crate's `.fonts/` folder, or the one the
//! `ICON_FONTS_DIR` environment variable names. That script holds their addresses and versions:
//! Noto Sans v2.015 (Regular, Bold) and Noto Color Emoji (Unicode 18, COLRv1), under the SIL Open
//! Font License 1.1. No system font is read.
//!
//! Exports [`load`] with its [`FontError`], [`Face`] (which of the two families draws something,
//! with its name, coverage and advances) and [`database`] (the fonts as `usvg` takes them).

use std::fmt;
use std::path::PathBuf;
use std::sync::{Arc, OnceLock};

use log::debug;
use resvg::usvg::fontdb;
use skrifa::instance::{LocationRef, Size};
use skrifa::{FontRef, MetadataProvider};

use crate::style::FontWeight;

/// The files read, in the order of [`Fonts::files`]: regular, bold, emoji.
const FILES: [&str; 3] = [
    "NotoSans-Regular.ttf",
    "NotoSans-Bold.ttf",
    "Noto-COLRv1.ttf",
];

/// The fonts once read.
#[derive(Debug)]
pub struct Fonts {
    /// The content of each of the [`FILES`].
    files: [Vec<u8>; 3],
    /// The same, as `usvg` takes them.
    database: Arc<fontdb::Database>,
}

/// A font file that could not be read.
#[derive(Debug)]
pub struct FontError {
    /// The file wanted.
    path: PathBuf,
    /// The system's error.
    source: std::io::Error,
}

impl fmt::Display for FontError {
    /// Writes the message shown to the user, saying how to get the fonts.
    ///
    /// Takes the formatter to write to and returns its result, an error only when the formatter
    /// fails.
    ///
    /// # Examples
    ///
    /// ```text
    /// cannot read the font `.fonts/NotoSans-Bold.ttf` (...); run `make icon-fonts`
    /// ```
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(
            f,
            "cannot read the font `{}` ({}); run `make icon-fonts`",
            self.path.display(),
            self.source
        )
    }
}

impl std::error::Error for FontError {}

/// Reads the fonts, once: later calls return what the first successful one read.
///
/// Takes no argument; the folder is `ICON_FONTS_DIR`, else the crate's `.fonts/`. Returns the
/// fonts.
///
/// # Errors
///
/// [`FontError`] naming the first file that can't be read.
///
/// # Examples
///
/// ```
/// icon_generator::fonts::load()?;
/// # Ok::<(), icon_generator::fonts::FontError>(())
/// ```
pub fn load() -> Result<&'static Fonts, FontError> {
    static FONTS: OnceLock<Fonts> = OnceLock::new();
    if let Some(fonts) = FONTS.get() {
        return Ok(fonts);
    }
    let directory = std::env::var_os("ICON_FONTS_DIR").map_or_else(
        || PathBuf::from(concat!(env!("CARGO_MANIFEST_DIR"), "/.fonts")),
        PathBuf::from,
    );
    debug!("reading the fonts in {}", directory.display());
    let read = |name: &str| {
        let path = directory.join(name);
        std::fs::read(&path).map_err(|source| FontError { path, source })
    };
    let files = [read(FILES[0])?, read(FILES[1])?, read(FILES[2])?];
    let mut database = fontdb::Database::new();
    for data in &files {
        database.load_font_data(data.clone());
    }
    debug!("{} font faces loaded", database.len());
    Ok(FONTS.get_or_init(|| Fonts {
        files,
        database: Arc::new(database),
    }))
}

/// A font family the utility draws with.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Face {
    /// Noto Sans, drawing the characters in the text's color.
    Text,
    /// Noto Color Emoji, drawing the emojis in their own colors.
    Emoji,
}

impl Face {
    /// The family's name, as an SVG `font-family`.
    ///
    /// Takes no argument besides the face, returns the name and cannot fail.
    ///
    /// # Examples
    ///
    /// ```
    /// use icon_generator::fonts::Face;
    ///
    /// assert_eq!(Face::Text.family(), "Noto Sans");
    /// ```
    pub fn family(self) -> &'static str {
        match self {
            Self::Text => "Noto Sans",
            Self::Emoji => "Noto Color Emoji",
        }
    }

    /// The content of the file drawing this family in a weight.
    ///
    /// `weight` picks the Noto Sans file; the emoji family has only one. Returns the file's bytes,
    /// or `None` when the fonts can't be read ([`load`] says why).
    ///
    /// # Examples
    ///
    /// ```text
    /// Face::Text.data(FontWeight::Bold) // the bytes of NotoSans-Bold.ttf
    /// ```
    fn data(self, weight: FontWeight) -> Option<&'static [u8]> {
        let index = match (self, weight) {
            (Self::Text, FontWeight::Normal) => 0,
            (Self::Text, FontWeight::Bold) => 1,
            (Self::Emoji, _) => 2,
        };
        load().ok().map(|fonts| fonts.files[index].as_slice())
    }

    /// Tells whether the family has a glyph for every code point, variation selectors ignored.
    ///
    /// `text` is usually one grapheme cluster. Returns `true` when all are mapped; a font file that
    /// couldn't be read would cover nothing.
    ///
    /// # Examples
    ///
    /// ```
    /// use icon_generator::fonts::Face;
    ///
    /// assert!(Face::Text.covers("é"));
    /// assert!(!Face::Text.covers("🚀"));
    /// assert!(Face::Emoji.covers("🚀"));
    /// ```
    pub fn covers(self, text: &str) -> bool {
        // Both weights of Noto Sans map the same characters.
        let Some(Ok(font)) = self.data(FontWeight::Normal).map(FontRef::new) else {
            return false;
        };
        let charmap = font.charmap();
        text.chars()
            .filter(|c| !matches!(c, '\u{FE00}'..='\u{FE0F}' | '\u{E0100}'..='\u{E01EF}'))
            .all(|c| charmap.map(c).is_some())
    }

    /// Adds up the advance widths of the characters, without any shaping.
    ///
    /// This places what follows a run with no ink (spaces), which `usvg` drops from its tree.
    /// `text` is the run, `weight` its weight and `size` its font size. Returns the width in the
    /// units of `size`; a character without a glyph counts for nothing.
    ///
    /// # Examples
    ///
    /// ```
    /// use icon_generator::{fonts::Face, style::FontWeight};
    ///
    /// assert!(Face::Text.advance("  ", FontWeight::Bold, 100.0) > 0.0);
    /// ```
    pub fn advance(self, text: &str, weight: FontWeight, size: f32) -> f32 {
        let Some(Ok(font)) = self.data(weight).map(FontRef::new) else {
            return 0.0;
        };
        let charmap = font.charmap();
        let metrics = font.glyph_metrics(Size::new(size), LocationRef::default());
        text.chars()
            .filter_map(|c| charmap.map(c))
            .filter_map(|glyph| metrics.advance_width(glyph))
            .sum()
    }
}

/// The database holding the three fonts and nothing else: no system font is read.
///
/// Takes no argument. Returns the database, empty when the fonts can't be read ([`load`] says why).
///
/// # Examples
///
/// ```
/// assert_eq!(icon_generator::fonts::database().len(), 3);
/// ```
pub fn database() -> Arc<fontdb::Database> {
    load().map_or_else(|_| Arc::default(), |fonts| Arc::clone(&fonts.database))
}
