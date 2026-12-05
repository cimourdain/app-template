//! The fonts bundled in the crate and embedded in the binary, the only ones ever read.
//!
//! Each file of `fonts/` is an unmodified upstream file; `fonts/OFL.txt` is the SIL Open Font
//! License 1.1 they are all under, as published with Noto Sans.
//!
//! - `NotoSans-Regular.ttf` and `NotoSans-Bold.ttf`: Noto Sans v2.015, Copyright 2022 The Noto
//!   Project Authors. From `unhinted/ttf/` of
//!   <https://github.com/notofonts/latin-greek-cyrillic/releases/download/NotoSans-v2.015/NotoSans-v2.015.zip>.
//!   SHA-256 `f3961a9cde016d41a4879aecda1474d3a36d6bf54fa0e4643de029cc2248b0e8` (Regular) and
//!   `87cb2d84472a7d66da659ee47b6cdb9552326e8c128245231f191b6ac72529d9` (Bold).
//! - `Noto-COLRv1.ttf`: Noto Color Emoji (Unicode 18), Copyright 2022 Google Inc. From
//!   <https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/fonts/Noto-COLRv1.ttf>.
//!   SHA-256 `b8e25ea68db82f9e4d0aee921f4420be2be39887bd5c893a2ad98710531f9d0c`.
//!
//! Exports [`Face`] (which of the two families draws something, with its name, bytes, coverage and
//! advances) and [`database`] (the fonts as `usvg` takes them).

use std::sync::{Arc, OnceLock};

use log::debug;
use resvg::usvg::fontdb;
use skrifa::instance::{LocationRef, Size};
use skrifa::{FontRef, MetadataProvider};

use crate::style::FontWeight;

/// Noto Sans Regular.
const REGULAR: &[u8] = include_bytes!("../fonts/NotoSans-Regular.ttf");

/// Noto Sans Bold.
const BOLD: &[u8] = include_bytes!("../fonts/NotoSans-Bold.ttf");

/// Noto Color Emoji, in its COLRv1 vector form.
const EMOJI: &[u8] = include_bytes!("../fonts/Noto-COLRv1.ttf");

/// A bundled font family.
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

    /// The embedded file drawing this family in a weight.
    ///
    /// `weight` picks the Noto Sans file; the emoji family has only one. Returns the file's bytes;
    /// it cannot fail.
    ///
    /// # Examples
    ///
    /// ```text
    /// Face::Text.data(FontWeight::Bold) // the bytes of NotoSans-Bold.ttf
    /// ```
    fn data(self, weight: FontWeight) -> &'static [u8] {
        match (self, weight) {
            (Self::Text, FontWeight::Normal) => REGULAR,
            (Self::Text, FontWeight::Bold) => BOLD,
            (Self::Emoji, _) => EMOJI,
        }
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
        let Ok(font) = FontRef::new(self.data(FontWeight::Normal)) else {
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
        let Ok(font) = FontRef::new(self.data(weight)) else {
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

/// The database holding the bundled fonts and nothing else: no system font is read.
///
/// Takes no argument. Returns the database, built on the first call; it cannot fail.
///
/// # Examples
///
/// ```
/// assert_eq!(icon_generator::fonts::database().len(), 3);
/// ```
pub fn database() -> Arc<fontdb::Database> {
    static DATABASE: OnceLock<Arc<fontdb::Database>> = OnceLock::new();
    Arc::clone(DATABASE.get_or_init(|| {
        let mut database = fontdb::Database::new();
        for data in [REGULAR, BOLD, EMOJI] {
            database.load_font_data(data.to_vec());
        }
        debug!("{} bundled font faces loaded", database.len());
        Arc::new(database)
    }))
}
