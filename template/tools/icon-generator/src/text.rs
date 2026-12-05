//! Lays the text out and fits it into the tile.
//!
//! `usvg`'s font fallback breaks on emojis made of several code points, so the font is chosen here,
//! per grapheme cluster, and each run of one font is its own `<text>` element. A first `usvg` pass
//! lays those elements out, their ink bounds are measured on the outlines, then a `<g transform>`
//! scales and centers them.
//! Exports [`runs`] (the choice of fonts) with its [`Run`], and [`text_svg`] (the fitted
//! element), with their [`TextError`].

use std::fmt;

use log::debug;
use resvg::{tiny_skia, usvg};
use unicode_segmentation::UnicodeSegmentation;

use crate::draw::{self, DrawError};
use crate::fonts::{self, Face, FontError};
use crate::style::{FontWeight, TextStyle};

/// Font size of the layout, before the fitting scale.
const FONT_SIZE: f32 = 100.0;

/// Why the text could not be drawn.
#[derive(Debug)]
pub enum TextError {
    /// No text, or only whitespace.
    Empty,
    /// The text holds a line break.
    LineBreak,
    /// The fonts can't be read.
    Fonts(FontError),
    /// A character none of the fonts can draw.
    Unsupported(char),
    /// The characters are all invisible.
    Invisible,
    /// `usvg` could not lay the text out.
    Draw(DrawError),
}

impl fmt::Display for TextError {
    /// Writes the message shown to the user.
    ///
    /// Takes the formatter to write to and returns its result, an error only when the formatter
    /// fails.
    ///
    /// # Examples
    ///
    /// ```
    /// use icon_generator::text::TextError;
    ///
    /// let message = TextError::Unsupported('\u{E000}').to_string();
    /// assert!(message.contains("U+E000"));
    /// ```
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Fonts(error) => error.fmt(f),
            Self::Empty => write!(f, "the text is empty or only whitespace"),
            Self::LineBreak => write!(f, "the text must be one line, without a line break"),
            Self::Unsupported(c) => write!(
                f,
                "none of the icon fonts can draw `{}` (U+{:04X})",
                c.escape_debug(),
                u32::from(*c)
            ),
            Self::Invisible => write!(f, "the text draws nothing visible"),
            Self::Draw(error) => error.fmt(f),
        }
    }
}

impl std::error::Error for TextError {}

/// Consecutive grapheme clusters drawn by the same font.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Run {
    /// The font family drawing them.
    pub face: Face,
    /// The characters.
    pub text: String,
}

/// Chooses the font of one grapheme cluster.
///
/// `cluster` goes to the text font when it covers it and it has no U+FE0F (which asks for the
/// emoji form), otherwise to the emoji font. Returns the face.
///
/// # Errors
///
/// [`TextError::Unsupported`] when neither font covers the whole cluster (or it is a control
/// character), naming its first character at fault.
///
/// # Examples
///
/// ```text
/// face_of("a") // Ok(Face::Text)
/// face_of("©\u{FE0F}") // Ok(Face::Emoji)
/// ```
fn face_of(cluster: &str) -> Result<Face, TextError> {
    if let Some(control) = cluster.chars().find(|c| c.is_control()) {
        return Err(TextError::Unsupported(control));
    }
    let text_covers = Face::Text.covers(cluster);
    if text_covers && !cluster.contains('\u{FE0F}') {
        Ok(Face::Text)
    } else if Face::Emoji.covers(cluster) {
        Ok(Face::Emoji)
    } else if text_covers {
        Ok(Face::Text)
    } else {
        // The first character neither font has; else the first the emoji font lacks.
        let lacks = |faces: &[Face]| {
            cluster.chars().find(|c| {
                let c = c.to_string();
                !faces.iter().any(|face| face.covers(&c))
            })
        };
        Err(TextError::Unsupported(
            lacks(&[Face::Text, Face::Emoji])
                .or_else(|| lacks(&[Face::Emoji]))
                .unwrap_or(char::REPLACEMENT_CHARACTER),
        ))
    }
}

/// Splits a line of text into runs of grapheme clusters drawn by the same font.
///
/// `text` is the line. Returns the runs, in order, which put together give the text back.
///
/// # Errors
///
/// [`TextError::Fonts`] when the fonts can't be read, [`TextError::LineBreak`], [`TextError::Empty`] for a text that is empty or only whitespace, and
/// [`TextError::Unsupported`] for a character none of the fonts has.
///
/// # Examples
///
/// ```
/// use icon_generator::{fonts::Face, text::runs};
///
/// let found = runs("Ab 👍🏽")?;
/// assert_eq!((found[0].face, found[0].text.as_str()), (Face::Text, "Ab "));
/// assert_eq!((found[1].face, found[1].text.as_str()), (Face::Emoji, "👍🏽"));
/// # Ok::<(), icon_generator::text::TextError>(())
/// ```
pub fn runs(text: &str) -> Result<Vec<Run>, TextError> {
    fonts::load().map_err(TextError::Fonts)?;
    if text.contains([
        '\n', '\r', '\u{0B}', '\u{0C}', '\u{85}', '\u{2028}', '\u{2029}',
    ]) {
        return Err(TextError::LineBreak);
    }
    if text.trim().is_empty() {
        return Err(TextError::Empty);
    }
    let mut runs: Vec<Run> = Vec::new();
    for cluster in text.graphemes(true) {
        let face = face_of(cluster)?;
        match runs.last_mut() {
            Some(run) if run.face == face => run.text.push_str(cluster),
            _ => runs.push(Run {
                face,
                text: cluster.to_string(),
            }),
        }
    }
    debug!(
        "font runs: {:?}",
        runs.iter().map(|run| run.face).collect::<Vec<_>>()
    );
    Ok(runs)
}

/// Writes one run as a `<text>` element.
///
/// `face` and `text` are the run's, `style` gives the color and weight, `x` is where it starts on
/// the baseline at `y = 0`. Returns the element; it cannot fail.
///
/// # Examples
///
/// ```text
/// element(Face::Text, "A&B", &TextStyle::default(), 0.0) // <text ...>A&amp;B</text>
/// ```
fn element(face: Face, text: &str, style: &TextStyle, x: f32) -> String {
    let family = face.family();
    let weight = match (face, style.font_weight) {
        (Face::Text, FontWeight::Bold) => 700,
        _ => 400,
    };
    let fill = draw::fill(style.color);
    let content = text
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;");
    format!(
        r#"<text x="{x}" y="0" font-family="{family}" font-size="{FONT_SIZE}" font-weight="{weight}" {fill} xml:space="preserve">{content}</text>"#
    )
}

/// Lays out elements alone, to measure them.
///
/// `elements` are SVG elements. Returns their tree.
///
/// # Errors
///
/// [`TextError::Draw`] when `usvg` rejects them.
///
/// # Examples
///
/// ```text
/// ink_bounds(measure(&element(Face::Text, "A", &style, 0.0))?.root(), Transform::identity())
/// ```
fn measure(elements: &str) -> Result<usvg::Tree, TextError> {
    draw::parse(&format!(
        r#"<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1">{elements}</svg>"#
    ))
    .map_err(TextError::Draw)
}

/// The bounds of what a laid out group draws, clip paths applied.
///
/// `usvg`'s own bounding boxes ignore clip paths, which color emojis are largely made of: some
/// would be off center by several pixels. `group` is walked with its flattened texts, `transform`
/// maps its parent's coordinates to the wanted ones. Returns the union of the paths' tight bounds,
/// each cut to the bounds of the clip paths above it, or `None` when nothing is drawn. It cannot
/// fail.
///
/// # Examples
///
/// ```text
/// ink_bounds(tree.root(), usvg::Transform::identity())
/// ```
fn ink_bounds(group: &usvg::Group, transform: usvg::Transform) -> Option<tiny_skia::Rect> {
    let transform = transform.pre_concat(group.transform());
    let mut bounds: Option<tiny_skia::Rect> = None;
    for node in group.children() {
        let found = match node {
            usvg::Node::Group(child) => ink_bounds(child, transform),
            usvg::Node::Text(text) => ink_bounds(text.flattened(), transform),
            usvg::Node::Path(path) => path
                .data()
                .clone()
                .transform(transform)
                .and_then(|path| path.compute_tight_bounds()),
            usvg::Node::Image(_) => None,
        };
        bounds = match (bounds, found) {
            (Some(a), Some(b)) => tiny_skia::Rect::from_ltrb(
                a.left().min(b.left()),
                a.top().min(b.top()),
                a.right().max(b.right()),
                a.bottom().max(b.bottom()),
            ),
            (a, b) => a.or(b),
        };
    }
    let Some(clip) = group.clip_path() else {
        return bounds;
    };
    let (a, b) = (
        bounds?,
        ink_bounds(clip.root(), transform.pre_concat(clip.transform()))?,
    );
    tiny_skia::Rect::from_ltrb(
        a.left().max(b.left()),
        a.top().max(b.top()),
        a.right().min(b.right()),
        a.bottom().min(b.bottom()),
    )
}

/// The width a run takes: that of its layout bounding box.
///
/// `run` is the run, `style` its style. Returns the width at [`FONT_SIZE`]; a run with no ink,
/// which `usvg` drops, is measured from the font's advances.
///
/// # Errors
///
/// [`TextError::Draw`] when `usvg` rejects the element.
///
/// # Examples
///
/// ```text
/// advance(&Run { face: Face::Text, text: "Ab".into() }, &TextStyle::default())?
/// ```
fn advance(run: &Run, style: &TextStyle) -> Result<f32, TextError> {
    let tree = measure(&element(run.face, &run.text, style, 0.0))?;
    let laid_out = tree.root().children().iter().find_map(|node| match node {
        usvg::Node::Text(text) => Some(text.bounding_box().width()),
        _ => None,
    });
    Ok(laid_out.unwrap_or_else(|| run.face.advance(&run.text, style.font_weight, FONT_SIZE)))
}

/// Rejects a character the emoji font maps to a blank glyph, such as a lone tag character.
///
/// `run` is a run of the emoji font, `style` its style. Returns nothing when every cluster has
/// ink or is whitespace.
///
/// # Errors
///
/// [`TextError::Unsupported`] naming the first character of a blank cluster, or
/// [`TextError::Draw`].
///
/// # Examples
///
/// ```text
/// require_ink(&Run { face: Face::Emoji, text: "🚀".into() }, &TextStyle::default())?
/// ```
fn require_ink(run: &Run, style: &TextStyle) -> Result<(), TextError> {
    for cluster in run.text.graphemes(true) {
        let blank = measure(&element(run.face, cluster, style, 0.0))?
            .root()
            .children()
            .is_empty();
        match cluster.chars().next() {
            Some(first) if blank && !first.is_whitespace() => {
                return Err(TextError::Unsupported(first));
            }
            _ => {}
        }
    }
    Ok(())
}

/// Writes the text as one group, scaled and centered on its ink bounds in a square box.
///
/// `text` is the line, `style` its color, weight and padding, `offset` the distance of the box from
/// the canvas's top and left borders and `side` its side, in canvas pixels. The padding must leave
/// room in the box ([`TextStyle::check_room`]). Returns a `<g>` element for a document parsed
/// by [`draw::parse`].
///
/// # Errors
///
/// A [`TextError`]: those of [`runs`], a character that draws a blank, a text with nothing visible,
/// or `usvg` rejecting the elements.
///
/// # Examples
///
/// ```
/// use icon_generator::{style::TextStyle, text::text_svg};
///
/// let group = text_svg("🚀", &TextStyle::default(), 0.0, 1024.0)?;
/// assert!(group.starts_with("<g transform="));
/// # Ok::<(), icon_generator::text::TextError>(())
/// ```
pub fn text_svg(
    text: &str,
    style: &TextStyle,
    offset: f32,
    side: f32,
) -> Result<String, TextError> {
    let mut elements = String::new();
    let mut x = 0.0;
    for run in runs(text)? {
        if run.face == Face::Emoji {
            require_ink(&run, style)?;
        }
        elements.push_str(&element(run.face, &run.text, style, x));
        x += advance(&run, style)?;
    }

    let tree = measure(&elements)?;
    let ink = ink_bounds(tree.root(), usvg::Transform::identity()).ok_or(TextError::Invisible)?;
    let room = side - 2.0 * style.padding.resolve(side);
    let scale = room / ink.width().max(ink.height());
    if !scale.is_finite() || scale <= 0.0 {
        return Err(TextError::Invisible);
    }
    let center = offset + side / 2.0;
    let x = center - scale * (ink.x() + ink.width() / 2.0);
    let y = center - scale * (ink.y() + ink.height() / 2.0);
    debug!("ink bounds {ink:?}, fitted in {room} px with scale {scale}");
    Ok(format!(
        r#"<g transform="matrix({scale} 0 0 {scale} {x} {y})">{elements}</g>"#
    ))
}

#[cfg(test)]
mod tests {
    //! Tests of the shaping of the runs' elements.

    use super::*;

    /// Counts the glyphs `usvg` shaped under a group.
    ///
    /// `parent` is the group of a parsed tree. Returns their number and cannot fail. Example:
    /// `glyphs(tree.root())`.
    fn glyphs(parent: &usvg::Group) -> usize {
        parent
            .children()
            .iter()
            .map(|node| match node {
                usvg::Node::Group(group) => glyphs(group),
                usvg::Node::Text(text) => text
                    .layouted()
                    .iter()
                    .map(|span| span.positioned_glyphs.len())
                    .sum(),
                _ => 0,
            })
            .sum()
    }

    /// Multi-code-point emojis are shaped as one glyph, also next to letters, and XML's syntax
    /// characters are drawn as themselves.
    ///
    /// Takes no argument, returns nothing, errors when the layout fails and panics when an
    /// assertion fails. Example: `cargo test each_cluster_is_one_glyph`.
    #[test]
    fn each_cluster_is_one_glyph() -> Result<(), TextError> {
        for text in [
            "🚀",
            "👨\u{200D}👩\u{200D}👧\u{200D}👦",
            "🇫🇷",
            "👍🏽",
            "1\u{FE0F}\u{20E3}",
            "🏳\u{FE0F}\u{200D}🌈",
            "Ab",
            "Ab 👍🏽",
            "A👍🏽b",
            "<a>",
            "&amp;",
            "]]>",
        ] {
            let mut count = 0;
            for run in runs(text)? {
                let tree = measure(&element(run.face, &run.text, &TextStyle::default(), 0.0))?;
                count += glyphs(tree.root());
            }
            assert_eq!(count, text.graphemes(true).count(), "{text}");
        }
        Ok(())
    }

    /// A run of spaces, which `usvg` drops, still moves what follows it.
    ///
    /// Takes no argument, returns nothing, errors when the layout fails and panics when an
    /// assertion fails. Example: `cargo test spaces_between_emojis_take_room`.
    #[test]
    fn spaces_between_emojis_take_room() -> Result<(), TextError> {
        let height = |text: &str| -> Result<f32, TextError> {
            let group = text_svg(text, &TextStyle::default(), 0.0, 1024.0)?;
            let ink = ink_bounds(measure(&group)?.root(), usvg::Transform::identity());
            ink.map(|ink| ink.height()).ok_or(TextError::Invisible)
        };
        // Both are scaled to the box's width, so the space between the emojis shrinks them.
        let (apart, together) = (height("👍 👍")?, height("👍👍")?);
        assert!(apart < 0.95 * together, "{apart} {together}");
        Ok(())
    }
}
