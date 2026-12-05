//! Draws the icon's layers and encodes them.
//!
//! The layers are written as an SVG document on the [`CANVAS`] (`<rect>`s, then the text's
//! elements), parsed by `usvg` with the utility's fonts. Exports [`layers_svg`] (the document),
//! [`text_box`] (where the text goes), [`fill`] (a color as attributes), [`parse`] (into a tree),
//! [`to_svg`] (the flattened SVG) and [`to_png`] (the image rendered by `resvg`), with their
//! [`DrawError`].

use std::fmt;

use log::debug;
use resvg::{tiny_skia, usvg};

use crate::fonts;
use crate::style::{BackgroundStyle, Color, ImageStyle, Length, CANVAS};

/// Why the icon could not be drawn.
#[derive(Debug)]
pub enum DrawError {
    /// `usvg` rejected the SVG document.
    Svg(usvg::Error),
    /// No pixel buffer of that side could be created.
    Pixmap(u32),
    /// The pixels could not be encoded as PNG.
    Png(String),
    /// The written SVG's references don't match the drawing's.
    References,
}

impl fmt::Display for DrawError {
    /// Writes the message shown to the user.
    ///
    /// Takes the formatter to write to and returns its result, an error only when the formatter
    /// fails.
    ///
    /// # Examples
    ///
    /// ```
    /// use icon_generator::draw::DrawError;
    ///
    /// assert_eq!(DrawError::Pixmap(0).to_string(), "cannot create a 0 px image");
    /// ```
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Svg(error) => write!(f, "cannot parse the drawing: {error}"),
            Self::Pixmap(size) => write!(f, "cannot create a {size} px image"),
            Self::Png(error) => write!(f, "cannot encode the PNG: {error}"),
            Self::References => write!(f, "cannot write the SVG: unexpected references"),
        }
    }
}

impl std::error::Error for DrawError {}

/// The square the text is fitted in: the tile, or the whole canvas without a text background.
///
/// `background` is the tile's style, `None` when it is disabled. Returns the distance of the square
/// from the canvas's top and left borders and its side, in canvas pixels; it cannot fail.
///
/// # Examples
///
/// ```
/// use icon_generator::{draw::text_box, style::BackgroundStyle};
///
/// assert_eq!(text_box(None), (0.0, 1024.0));
/// let background = BackgroundStyle::parse("padding: 10px")?;
/// assert_eq!(text_box(Some(&background)), (10.0, 1004.0));
/// # Ok::<(), icon_generator::style::StyleError>(())
/// ```
pub fn text_box(background: Option<&BackgroundStyle>) -> (f32, f32) {
    let padding = background.map_or(0.0, |background| background.padding.resolve(CANVAS));
    (padding, CANVAS - 2.0 * padding)
}

/// Writes a color as the `fill` and `fill-opacity` attributes.
///
/// `color` is the color. Returns the attributes; it cannot fail.
///
/// # Examples
///
/// ```
/// use icon_generator::{draw::fill, style::Color};
///
/// assert_eq!(fill(Color::red()), r##"fill="#ff0000" fill-opacity="1""##);
/// ```
pub fn fill(color: Color) -> String {
    let Color {
        red,
        green,
        blue,
        alpha,
    } = color;
    let opacity = f32::from(alpha) / 255.0;
    format!(r##"fill="#{red:02x}{green:02x}{blue:02x}" fill-opacity="{opacity}""##)
}

/// Writes the SVG document of the layers.
///
/// `image` styles the whole canvas, `background` the tile in front of it, `None` to leave it out,
/// and `foreground` is the SVG drawn over them (the text, possibly empty). Returns the document; it cannot fail.
///
/// # Examples
///
/// ```
/// use icon_generator::{draw::layers_svg, style::ImageStyle};
///
/// let svg = layers_svg(&ImageStyle::default(), None, "");
/// assert_eq!(svg.matches("<rect").count(), 1);
/// ```
pub fn layers_svg(
    image: &ImageStyle,
    background: Option<&BackgroundStyle>,
    foreground: &str,
) -> String {
    let mut layers = rect(0.0, CANVAS, image.border_radius, image.color);
    if let Some(background) = background {
        let (padding, side) = text_box(Some(background));
        debug!("text background tile: {side} px, {padding} px from the border");
        layers.push_str(&rect(
            padding,
            side,
            background.border_radius,
            background.color,
        ));
    } else {
        debug!("text background disabled");
    }
    format!(
        r#"<svg xmlns="http://www.w3.org/2000/svg" width="{CANVAS}" height="{CANVAS}">{layers}{foreground}</svg>"#
    )
}

/// Writes one square layer as a `<rect>`.
///
/// `offset` is its distance from the canvas's top and left borders and `side` its side, in canvas
/// pixels; `radius` is its corner radius, clamped to half the side as CSS does for a square;
/// `color` its fill. Returns the element; it cannot fail.
///
/// # Examples
///
/// ```text
/// rect(0.0, 8.0, Length::Percent(50.0), Color::red()) // a red disc of 8 px
/// ```
fn rect(offset: f32, side: f32, radius: Length, color: Color) -> String {
    let radius = radius.resolve(side).min(side / 2.0);
    debug!("square at {offset}, side {side}, radius {radius}, color {color:?}");
    let fill = fill(color);
    format!(
        r#"<rect x="{offset}" y="{offset}" width="{side}" height="{side}" rx="{radius}" {fill}/>"#
    )
}

/// Parses an SVG document into a `usvg` tree, with the utility's fonts only.
///
/// `svg` is the document. Returns the tree.
///
/// # Errors
///
/// [`DrawError::Svg`] when `usvg` rejects the document.
///
/// # Examples
///
/// ```
/// use icon_generator::{draw, style::ImageStyle};
///
/// let tree = draw::parse(&draw::layers_svg(&ImageStyle::default(), None, ""))?;
/// assert_eq!(tree.size().width(), 1024.0);
/// # Ok::<(), draw::DrawError>(())
/// ```
pub fn parse(svg: &str) -> Result<usvg::Tree, DrawError> {
    debug!("parsing the drawing ({} bytes)", svg.len());
    let options = usvg::Options {
        fontdb: fonts::database(),
        // Each run names the font that covers it: never fall back to another one.
        font_resolver: usvg::FontResolver {
            select_font: usvg::FontResolver::default_font_selector(),
            select_fallback: Box::new(|_, _, _| None),
        },
        ..usvg::Options::default()
    };
    usvg::Tree::from_str(svg, &options).map_err(DrawError::Svg)
}

/// Writes the tree as a flattened SVG that scales to any display size.
///
/// `tree` is the parsed drawing of the [`CANVAS`]. Returns the document, with unique ids.
///
/// # Errors
///
/// [`DrawError::References`] when what `usvg` wrote doesn't match the tree, so that its ids can't
/// be made unique.
///
/// # Examples
///
/// ```
/// use icon_generator::{draw, style::ImageStyle};
///
/// let tree = draw::parse(&draw::layers_svg(&ImageStyle::default(), None, ""))?;
/// assert!(draw::to_svg(&tree)?.contains(r#"viewBox="0 0 1024 1024""#));
/// # Ok::<(), draw::DrawError>(())
/// ```
pub fn to_svg(tree: &usvg::Tree) -> Result<String, DrawError> {
    debug!("writing the flattened SVG");
    let svg = tree.to_string(&usvg::WriteOptions::default());
    let svg = repair_paint_servers(&svg, tree).ok_or(DrawError::References)?;
    // usvg writes the width and height only; without a viewBox, a viewer showing the icon smaller
    // (a favicon) would crop it instead of scaling it.
    Ok(svg.replacen(
        "<svg ",
        &format!(r#"<svg viewBox="0 0 {CANVAS} {CANVAS}" "#),
        1,
    ))
}

/// Repairs two losses of `usvg`'s writer in the gradients and clip paths of color emojis.
///
/// Each emoji glyph numbers its definitions from 1, and the writer keeps those ids, so that two
/// glyphs would share them: every definition gets its own id here. The writer also drops the
/// focal radius (`fr`) of radial gradients, which is put back.
///
/// `svg` is what the writer made of `tree`. It lists the definitions as the tree does (linear
/// gradients, radial gradients, clip paths) and the references in the order of the nodes. Returns
/// the repaired document, or `None` when the document doesn't match the tree.
///
/// # Examples
///
/// ```text
/// repair_paint_servers(&tree.to_string(&usvg::WriteOptions::default()), &tree)
/// ```
fn repair_paint_servers(svg: &str, tree: &usvg::Tree) -> Option<String> {
    // The tree's definitions, in the writer's order, known by their address.
    let linear = tree
        .linear_gradients()
        .iter()
        .map(|g| (std::sync::Arc::as_ptr(g).cast::<()>(), 0.0));
    let radial = tree
        .radial_gradients()
        .iter()
        .map(|g| (std::sync::Arc::as_ptr(g).cast::<()>(), g.fr().get()));
    let clips = tree
        .clip_paths()
        .iter()
        .map(|c| (std::sync::Arc::as_ptr(c).cast::<()>(), 0.0));
    let definitions: Vec<(*const (), f32)> = linear.chain(radial).chain(clips).collect();
    let mut references = Vec::new();
    collect_references(tree.root(), &mut references);
    debug!(
        "{} definitions, {} references",
        definitions.len(),
        references.len()
    );

    let mut parts = svg.split(" id=\"");
    let mut named = parts.next()?.to_string();
    let mut count = 0;
    for part in parts {
        let (_, rest) = part.split_once('"')?;
        let (_, focal_radius) = definitions.get(count)?;
        named.push_str(&format!(" id=\"d{count}\""));
        if *focal_radius > 0.0 {
            named.push_str(&format!(" fr=\"{focal_radius}\""));
        }
        named.push_str(rest);
        count += 1;
    }

    let mut parts = named.split("url(#");
    let mut repaired = parts.next()?.to_string();
    let mut references = references.into_iter();
    for part in parts {
        let (_, rest) = part.split_once(')')?;
        let target = references.next()?;
        let index = definitions.iter().position(|(other, _)| *other == target)?;
        repaired.push_str(&format!("url(#d{index}){rest}"));
    }
    (count == definitions.len() && references.next().is_none()).then_some(repaired)
}

/// Lists what the nodes refer to, in the order the writer writes them.
///
/// `group` is walked depth first, flattened texts included; each clip path of a group and each
/// gradient filling or stroking a path is added to `found` by its address. Returns nothing and
/// cannot fail.
///
/// # Examples
///
/// ```text
/// collect_references(tree.root(), &mut found)
/// ```
fn collect_references(group: &usvg::Group, found: &mut Vec<*const ()>) {
    if let Some(clip) = group.clip_path() {
        found.push(std::ptr::from_ref(clip).cast());
    }
    for node in group.children() {
        match node {
            usvg::Node::Group(child) => collect_references(child, found),
            usvg::Node::Text(text) => collect_references(text.flattened(), found),
            usvg::Node::Path(path) => {
                let fill = path.fill().map(usvg::Fill::paint);
                let stroke = path.stroke().map(usvg::Stroke::paint);
                for paint in fill.into_iter().chain(stroke) {
                    match paint {
                        usvg::Paint::LinearGradient(g) => {
                            found.push(std::sync::Arc::as_ptr(g).cast());
                        }
                        usvg::Paint::RadialGradient(g) => {
                            found.push(std::sync::Arc::as_ptr(g).cast());
                        }
                        usvg::Paint::Color(_) | usvg::Paint::Pattern(_) => {}
                    }
                }
            }
            usvg::Node::Image(_) => {}
        }
    }
}

/// Renders the tree into a square PNG.
///
/// `tree` is the parsed drawing of the [`CANVAS`], `size` the side of the PNG in pixels. Returns
/// the bytes of the PNG file.
///
/// # Errors
///
/// [`DrawError::Pixmap`] when no buffer of that size can be created (0, or too large to address),
/// [`DrawError::Png`] when the encoding fails.
///
/// # Examples
///
/// ```
/// use icon_generator::{draw, style::ImageStyle};
///
/// let tree = draw::parse(&draw::layers_svg(&ImageStyle::default(), None, ""))?;
/// assert!(draw::to_png(&tree, 32)?.starts_with(b"\x89PNG"));
/// # Ok::<(), draw::DrawError>(())
/// ```
pub fn to_png(tree: &usvg::Tree, size: u32) -> Result<Vec<u8>, DrawError> {
    let mut pixmap = tiny_skia::Pixmap::new(size, size).ok_or(DrawError::Pixmap(size))?;
    let scale = size as f32 / CANVAS;
    debug!("rendering {size} x {size} px");
    resvg::render(
        tree,
        tiny_skia::Transform::from_scale(scale, scale),
        &mut pixmap.as_mut(),
    );
    debug!("encoding the PNG");
    pixmap
        .encode_png()
        .map_err(|error| DrawError::Png(error.to_string()))
}

#[cfg(test)]
mod tests {
    //! Tests of the layers' geometry and colors, by sampling the rendered pixels.

    use super::*;

    /// Renders the two layers at a given size and decodes the PNG back.
    ///
    /// `image` and `background` are those of [`layers_svg`], `size` the side in pixels. Returns
    /// the pixels, or the error of the drawing or of the decoding. Example:
    /// `render(&ImageStyle::default(), None, 64)?`.
    fn render(
        image: &ImageStyle,
        background: Option<&BackgroundStyle>,
        size: u32,
    ) -> Result<tiny_skia::Pixmap, Box<dyn std::error::Error>> {
        let png = to_png(&parse(&layers_svg(image, background, ""))?, size)?;
        Ok(tiny_skia::Pixmap::decode_png(&png)?)
    }

    /// Reads a pixel as straight RGBA.
    ///
    /// `pixmap` is the image, `x` and `y` the position. Returns the four channels, all zero when
    /// the position is outside. Example: `rgba(&pixmap, 0, 0)`.
    fn rgba(pixmap: &tiny_skia::Pixmap, x: u32, y: u32) -> [u8; 4] {
        pixmap.pixel(x, y).map_or([0; 4], |pixel| {
            let color = pixel.demultiply();
            [color.red(), color.green(), color.blue(), color.alpha()]
        })
    }

    /// The default icon has the asked size, the tile color inside and transparent corners.
    ///
    /// Takes no argument, returns nothing, errors when drawing fails and panics when an assertion
    /// fails. Example: `cargo test default_icon_is_a_rounded_tile`.
    #[test]
    fn default_icon_is_a_rounded_tile() -> Result<(), Box<dyn std::error::Error>> {
        let pixmap = render(
            &ImageStyle::default(),
            Some(&BackgroundStyle::default()),
            256,
        )?;
        assert_eq!((pixmap.width(), pixmap.height()), (256, 256));
        for (x, y) in [(128, 128), (128, 1), (1, 128), (254, 128), (128, 254)] {
            assert_eq!(rgba(&pixmap, x, y), [0xca, 0x9e, 0xe6, 255], "({x}, {y})");
        }
        for (x, y) in [(0, 0), (255, 0), (0, 255), (255, 255), (10, 10)] {
            assert_eq!(rgba(&pixmap, x, y)[3], 0, "({x}, {y})");
        }
        Ok(())
    }

    /// The tile's padding shows the image's color around it, and both radii apply.
    ///
    /// Takes no argument, returns nothing, errors when drawing fails and panics when an assertion
    /// fails. Example: `cargo test overrides_are_drawn`.
    #[test]
    fn overrides_are_drawn() -> Result<(), Box<dyn std::error::Error>> {
        let image = ImageStyle::parse("color: #ff0000; border-radius: 0")?;
        let background =
            BackgroundStyle::parse("color: #0000ff; padding: 25%; border-radius: 50%")?;
        let pixmap = render(&image, Some(&background), 1024)?;
        // Square image corners, then the padding, then the tile's disc from 256 to 768.
        assert_eq!(rgba(&pixmap, 0, 0), [255, 0, 0, 255]);
        assert_eq!(rgba(&pixmap, 250, 512), [255, 0, 0, 255]);
        assert_eq!(rgba(&pixmap, 262, 512), [0, 0, 255, 255]);
        assert_eq!(rgba(&pixmap, 280, 280), [255, 0, 0, 255]);
        assert_eq!(rgba(&pixmap, 512, 512), [0, 0, 255, 255]);
        Ok(())
    }

    /// A `px` padding is in canvas pixels, scaled with the output size.
    ///
    /// Takes no argument, returns nothing, errors when drawing fails and panics when an assertion
    /// fails. Example: `cargo test pixels_scale_with_the_size`.
    #[test]
    fn pixels_scale_with_the_size() -> Result<(), Box<dyn std::error::Error>> {
        let background = BackgroundStyle::parse("padding: 256px; border-radius: 0")?;
        let pixmap = render(&ImageStyle::default(), Some(&background), 64)?;
        assert_eq!(rgba(&pixmap, 15, 32)[3], 0);
        assert_eq!(rgba(&pixmap, 16, 32)[3], 255);
        Ok(())
    }

    /// Without the text background, only the image layer is drawn, with its alpha.
    ///
    /// Takes no argument, returns nothing, errors when drawing fails and panics when an assertion
    /// fails. Example: `cargo test background_can_be_left_out`.
    #[test]
    fn background_can_be_left_out() -> Result<(), Box<dyn std::error::Error>> {
        let empty = render(&ImageStyle::default(), None, 32)?;
        assert!(empty.data().iter().all(|byte| *byte == 0));
        let image = ImageStyle::parse("color: rgba(0, 255, 0, 0.5)")?;
        let pixmap = render(&image, None, 32)?;
        assert_eq!(rgba(&pixmap, 16, 16), [0, 255, 0, 128]);
        assert_eq!(rgba(&pixmap, 0, 0)[3], 0);
        Ok(())
    }

    /// The flattened SVG can be parsed again and draws the same pixels.
    ///
    /// Takes no argument, returns nothing, errors when drawing fails and panics when an assertion
    /// fails. Example: `cargo test flattened_svg_draws_the_same_icon`.
    #[test]
    fn flattened_svg_draws_the_same_icon() -> Result<(), Box<dyn std::error::Error>> {
        let svg = layers_svg(
            &ImageStyle::default(),
            Some(&BackgroundStyle::default()),
            "",
        );
        let tree = parse(&svg)?;
        let flattened = to_svg(&tree)?;
        assert!(
            flattened.contains(r#"viewBox="0 0 1024 1024""#),
            "{flattened}"
        );
        assert!(flattened.contains("<path"), "{flattened}");
        assert_eq!(to_png(&parse(&flattened)?, 64)?, to_png(&tree, 64)?);
        Ok(())
    }

    /// A size of 0 is an error, not a panic.
    ///
    /// Takes no argument, returns nothing, errors when parsing fails and panics when an assertion
    /// fails. Example: `cargo test empty_png_is_an_error`.
    #[test]
    fn empty_png_is_an_error() -> Result<(), DrawError> {
        let tree = parse(&layers_svg(&ImageStyle::default(), None, ""))?;
        assert!(matches!(to_png(&tree, 0), Err(DrawError::Pixmap(0))));
        Ok(())
    }
}
