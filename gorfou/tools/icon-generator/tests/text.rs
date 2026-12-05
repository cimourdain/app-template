//! Tests of the drawn text and emojis, on the rendered pixels and the flattened SVG: font choice,
//! fitting, centering, colors, rejections and reproducibility. It exports nothing.

use std::error::Error;

use icon_generator::draw::{layers_svg, parse, text_box, to_png, to_svg};
use icon_generator::fonts::Face;
use icon_generator::style::{BackgroundStyle, ImageStyle, TextStyle};
use icon_generator::text::{runs, text_svg, TextError};
use resvg::{tiny_skia, usvg};
use unicode_segmentation::UnicodeSegmentation;

/// Samples of the specification: a name, the text, the face of each of its clusters.
const SAMPLES: &[(&str, &str, &[Face])] = &[
    ("rocket", "🚀", &[Face::Emoji]),
    ("family", "👨\u{200D}👩\u{200D}👧\u{200D}👦", &[Face::Emoji]),
    ("flag", "🇫🇷", &[Face::Emoji]),
    ("skin_tone", "👍🏽", &[Face::Emoji]),
    ("keycap", "1\u{FE0F}\u{20E3}", &[Face::Emoji]),
    ("letters", "Ab", &[Face::Text, Face::Text]),
    (
        "mixed",
        "Ab 👍🏽",
        &[Face::Text, Face::Text, Face::Text, Face::Emoji],
    ),
];

/// Renders a text alone on a transparent canvas, without a text background.
///
/// `text` is the line, `css` the text's declarations. Returns the 1024 px pixels, or the error of
/// the style, the layout, the drawing or the decoding. Example: `render_alone("A", "")?`.
fn render_alone(text: &str, css: &str) -> Result<tiny_skia::Pixmap, Box<dyn Error>> {
    render(text, css, None)
}

/// Renders a text over the text background, if any.
///
/// `text` is the line, `css` the text's declarations, `background` the tile. Returns the 1024 px
/// pixels, or the error of the style, the layout, the drawing or the decoding. Example:
/// `render("A", "", Some(&BackgroundStyle::default()))?`.
fn render(
    text: &str,
    css: &str,
    background: Option<&BackgroundStyle>,
) -> Result<tiny_skia::Pixmap, Box<dyn Error>> {
    let style = TextStyle::parse(css)?;
    let (offset, side) = text_box(background);
    let group = text_svg(text, &style, offset, side)?;
    let svg = layers_svg(&ImageStyle::default(), background, &group);
    Ok(tiny_skia::Pixmap::decode_png(&to_png(
        &parse(&svg)?,
        1024,
    )?)?)
}

/// Finds the bounds of the drawn pixels.
///
/// `pixmap` is the image. Returns left, top, right and bottom (exclusive) of the pixels that are
/// not transparent, or `None` when all are. Example: `ink(&pixmap)`.
fn ink(pixmap: &tiny_skia::Pixmap) -> Option<[f32; 4]> {
    let mut bounds: Option<[u32; 4]> = None;
    for (index, pixel) in (0u32..).zip(pixmap.pixels()) {
        if pixel.alpha() > 0 {
            let (x, y) = (index % pixmap.width(), index / pixmap.width());
            let b = bounds.get_or_insert([x, y, x + 1, y + 1]);
            *b = [b[0].min(x), b[1].min(y), b[2].max(x + 1), b[3].max(y + 1)];
        }
    }
    bounds.map(|b| b.map(|v| v as f32))
}

/// Each sample splits into the expected clusters and fonts.
///
/// Takes no argument, returns nothing, errors when the layout fails and panics when an assertion
/// fails. Example: `cargo test clusters_get_their_font`.
#[test]
fn clusters_get_their_font() -> Result<(), TextError> {
    for (name, text, faces) in SAMPLES {
        let found: Vec<Face> = runs(text)?
            .iter()
            .flat_map(|run| run.text.graphemes(true).map(|_| run.face))
            .collect();
        assert_eq!(&found, faces, "{name}");
    }
    Ok(())
}

/// The variation selector asks for the emoji form; without it the text font is preferred, and
/// the emoji font draws what the text font lacks.
///
/// Takes no argument, returns nothing, errors when the split fails and panics when an assertion
/// fails. Example: `cargo test presentation_chooses_the_font`.
#[test]
fn presentation_chooses_the_font() -> Result<(), TextError> {
    for (text, face) in [
        ("©", Face::Text),
        ("©\u{FE0E}", Face::Text),
        ("©\u{FE0F}", Face::Emoji),
        ("1", Face::Text),
        ("❤", Face::Emoji),
        ("e\u{301}", Face::Text),
    ] {
        let found = runs(text)?;
        assert_eq!(
            found.iter().map(|r| r.face).collect::<Vec<_>>(),
            [face],
            "{text}"
        );
    }
    Ok(())
}

/// The ink is centered in the box within 1 px and fills it up to the padding, over several
/// samples, tiles and paddings.
///
/// Takes no argument, returns nothing, errors when drawing fails and panics when an assertion
/// fails. Example: `cargo test ink_is_centered_and_fitted`.
#[test]
fn ink_is_centered_and_fitted() -> Result<(), Box<dyn Error>> {
    let cases = [
        ("", 0.0, 1024.0, 128.0),
        ("padding: 100px", 0.0, 1024.0, 100.0),
    ];
    // The octopus is drawn through clip paths, which `usvg`'s bounding boxes ignore.
    let others = [
        ("gjy", "gjy"),
        ("dot", "."),
        ("spaced", "  👍 🚀  "),
        ("octopus", "🐙"),
    ];
    let samples = SAMPLES
        .iter()
        .map(|(name, text, _)| (*name, *text))
        .chain(others);
    for (name, text) in samples {
        for (css, offset, side, padding) in cases {
            let pixmap = render_alone(text, css)?;
            let [left, top, right, bottom] = ink(&pixmap).ok_or("nothing drawn")?;
            let center = offset + side / 2.0;
            let off = ((left + right) / 2.0 - center, (top + bottom) / 2.0 - center);
            let room = side - 2.0 * padding;
            let size = (right - left).max(bottom - top);
            assert!(
                off.0.abs() <= 1.0 && off.1.abs() <= 1.0,
                "{name} {css}: off center by {off:?}"
            );
            // Anti-aliasing may light one more pixel on each side.
            assert!(
                size <= room + 2.0 && size >= room - 2.0,
                "{name} {css}: {size} px for {room}"
            );
        }
    }
    Ok(())
}

/// The text is fitted in the tile when the tile is inset from the image.
///
/// Takes no argument, returns nothing, errors when drawing fails and panics when an assertion
/// fails. Example: `cargo test text_fits_an_inset_tile`.
#[test]
fn text_fits_an_inset_tile() -> Result<(), Box<dyn Error>> {
    let background = BackgroundStyle::parse("color: black; padding: 200px; border-radius: 0")?;
    let pixmap = render("Ab", "padding: 10%", Some(&background))?;
    // The tile spans 200..824; its padding leaves 262.4..761.6 to the white letters.
    let mut white = tiny_skia::Pixmap::new(1024, 1024).ok_or("no pixmap")?;
    for (target, source) in white.pixels_mut().iter_mut().zip(pixmap.pixels()) {
        if source.red() > 0 {
            *target = *source;
        }
    }
    let [left, top, right, bottom] = ink(&white).ok_or("nothing drawn")?;
    assert!((left - 262.4).abs() <= 2.0, "{left}");
    assert!((right - 761.6).abs() <= 2.0, "{right}");
    assert!(
        ((top + bottom) / 2.0 - 512.0).abs() <= 1.0,
        "{top} {bottom}"
    );
    Ok(())
}

/// Letters take the text's color, its alpha included; emojis keep their own colors.
///
/// Takes no argument, returns nothing, errors when drawing fails and panics when an assertion
/// fails. Example: `cargo test letters_are_colored_and_emojis_keep_theirs`.
#[test]
fn letters_are_colored_and_emojis_keep_theirs() -> Result<(), Box<dyn Error>> {
    /// Collects the distinct colors of the opaque pixels. `pixmap` is the image; returns them and
    /// cannot fail. Example: `colors(&pixmap)`.
    fn colors(pixmap: &tiny_skia::Pixmap) -> std::collections::HashSet<(u8, u8, u8)> {
        pixmap
            .pixels()
            .iter()
            .filter(|p| p.alpha() == 255)
            .map(|p| (p.red(), p.green(), p.blue()))
            .collect()
    }
    let letters = colors(&render_alone("Ab", "color: #ff0000")?);
    assert_eq!(letters.into_iter().collect::<Vec<_>>(), [(255, 0, 0)]);
    let white = colors(&render_alone("Ab", "")?);
    assert_eq!(white.into_iter().collect::<Vec<_>>(), [(255, 255, 255)]);

    for (name, text, faces) in SAMPLES {
        if faces.iter().all(|face| *face == Face::Emoji) {
            let emoji = render_alone(text, "color: #ff0000")?;
            assert!(colors(&emoji).len() > 3, "{name}");
            assert_eq!(emoji.data(), render_alone(text, "")?.data(), "{name}");
        }
    }
    let mixed = colors(&render_alone("Ab 👍🏽", "color: #0000ff")?);
    assert!(
        mixed.contains(&(0, 0, 255)) && mixed.len() > 3,
        "{}",
        mixed.len()
    );
    assert!(ink(&render_alone("Ab", "color: transparent")?).is_none());
    Ok(())
}

/// `font-weight` picks Regular or Bold.
///
/// Takes no argument, returns nothing, errors when drawing fails and panics when an assertion
/// fails. Example: `cargo test weight_picks_the_font`.
#[test]
fn weight_picks_the_font() -> Result<(), Box<dyn Error>> {
    // A lone stem fills its bounds in both weights; its width tells them apart.
    let width = |css: &str| -> Result<f32, Box<dyn Error>> {
        let b = ink(&render_alone("l", css)?).ok_or("nothing drawn")?;
        Ok(b[2] - b[0])
    };
    let (bold, normal) = (width("font-weight: bold")?, width("font-weight: 400")?);
    assert!(bold > 1.3 * normal, "{bold} {normal}");
    assert_eq!(width("")?, bold);
    Ok(())
}

/// Texts that can't be drawn fail, naming the character at fault.
///
/// Takes no argument, returns nothing and panics when an assertion fails. Example:
/// `cargo test undrawable_texts_are_rejected`.
#[test]
fn undrawable_texts_are_rejected() {
    let cases = [
        ("\u{E000}", "U+E000"),
        ("A 🚀\u{E000}", "U+E000"),
        ("日", "U+65E5"),
        ("a\u{7}", "U+0007"),
        // The emoji font maps a lone tag character to a blank glyph.
        ("\u{E0067}", "U+E0067"),
        ("\u{FE0F}", "U+FE0F"),
        ("", "empty"),
        ("  \u{3000}", "empty"),
        ("a\nb", "line break"),
        ("a\u{2028}b", "line break"),
        ("\u{200B}", "nothing visible"),
    ];
    for (text, named) in cases {
        let message = text_svg(text, &TextStyle::default(), 0.0, 1024.0)
            .err()
            .map(|e| e.to_string())
            .unwrap_or_default();
        assert!(message.contains(named), "{text:?}: {message}");
    }
}

/// The flattened SVG holds no text, has unique ids and draws, without any font, the same pixels
/// as the tree it comes from, also with several emojis whose gradients and clips must not collide.
///
/// Takes no argument, returns nothing, errors when drawing fails and panics when an assertion
/// fails. Example: `cargo test flattened_svg_needs_no_font`.
#[test]
fn flattened_svg_needs_no_font() -> Result<(), Box<dyn Error>> {
    for text in [
        "🚀",
        "Ab 👍🏽",
        "🚀👍🏽🇫🇷🎨",
        "👨\u{200D}👩\u{200D}👧\u{200D}👦🌈🚀",
    ] {
        let group = text_svg(text, &TextStyle::default(), 0.0, 1024.0)?;
        let tree = parse(&layers_svg(&ImageStyle::default(), None, &group))?;
        let flattened = to_svg(&tree)?;
        assert!(!flattened.contains("<text"), "{text}");
        let mut ids: Vec<&str> = flattened
            .split(" id=\"")
            .skip(1)
            .filter_map(|rest| rest.split('"').next())
            .collect();
        let count = ids.len();
        ids.sort_unstable();
        ids.dedup();
        assert_eq!(ids.len(), count, "{text}: duplicate ids");
        let reread = usvg::Tree::from_str(&flattened, &usvg::Options::default())?;
        let direct = tiny_skia::Pixmap::decode_png(&to_png(&tree, 256)?)?;
        let again = tiny_skia::Pixmap::decode_png(&to_png(&reread, 256)?)?;
        let different = direct
            .data()
            .iter()
            .zip(again.data())
            .filter(|(a, b)| a.abs_diff(**b) > 8)
            .count();
        assert!(different == 0, "{text}: {different} channels differ");
    }
    Ok(())
}
