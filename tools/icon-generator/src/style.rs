//! The CSS-like style properties of the icon's layers.
//!
//! A style is a list of `name: value` declarations separated by `;`. This module parses them into
//! [`ImageStyle`], [`BackgroundStyle`] and [`TextStyle`] (with its [`FontWeight`]), each starting
//! from its defaults, with [`Length`] for the sizes and `svgtypes::Color` (re-exported as [`Color`]) for the colors. Every rejection is a
//! [`StyleError`] naming the property or declaration at fault. [`CANVAS`] is the side of the
//! canvas the lengths refer to.

use std::fmt;

use log::debug;
pub use svgtypes::Color;

/// Side of the square canvas the icon is drawn on, which `px` lengths are measured in.
pub const CANVAS: f32 = 1024.0;

/// Why a style was rejected.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum StyleError {
    /// A declaration without a `:` or without a name.
    Malformed(String),
    /// A property the layer doesn't have.
    Unknown(String),
    /// A property set twice.
    Duplicate(String),
    /// A value the property doesn't accept.
    Invalid {
        /// The property's name.
        property: String,
        /// The rejected value.
        value: String,
        /// What was expected instead.
        expected: &'static str,
    },
}

impl fmt::Display for StyleError {
    /// Writes the message shown to the user, naming what was rejected.
    ///
    /// Takes the formatter to write to and returns its result, an error only when the formatter
    /// fails.
    ///
    /// # Examples
    ///
    /// ```
    /// use icon_generator::style::StyleError;
    ///
    /// let message = StyleError::Unknown("margin".into()).to_string();
    /// assert_eq!(message, "unknown property `margin`");
    /// ```
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Malformed(text) => {
                write!(f, "malformed declaration `{text}`, expected `name: value`")
            }
            Self::Unknown(name) => write!(f, "unknown property `{name}`"),
            Self::Duplicate(name) => write!(f, "property `{name}` is set twice"),
            Self::Invalid {
                property,
                value,
                expected,
            } => {
                write!(
                    f,
                    "invalid value `{value}` for `{property}`, expected {expected}"
                )
            }
        }
    }
}

impl std::error::Error for StyleError {}

/// A non-negative length: pixels of the canvas, or a percentage of a side.
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Length {
    /// Pixels of the [`CANVAS`], scaled with the output size.
    Px(f32),
    /// Percentage of the side the property refers to.
    Percent(f32),
}

impl Length {
    /// Parses `0`, `<number>px` or `<number>%`.
    ///
    /// `text` is the trimmed value. Returns the length, or `None` when it is negative, has another
    /// unit, lacks one (unless it is zero) or is not a finite decimal number.
    ///
    /// # Examples
    ///
    /// ```
    /// use icon_generator::style::Length;
    ///
    /// assert_eq!(Length::parse("12.5%"), Some(Length::Percent(12.5)));
    /// assert_eq!(Length::parse("0"), Some(Length::Px(0.0)));
    /// assert_eq!(Length::parse("-1px"), None);
    /// ```
    pub fn parse(text: &str) -> Option<Self> {
        if let Some(number) = text.strip_suffix("px") {
            parse_number(number).map(Self::Px)
        } else if let Some(number) = text.strip_suffix('%') {
            parse_number(number).map(Self::Percent)
        } else {
            parse_number(text).filter(|n| *n == 0.0).map(Self::Px)
        }
    }

    /// Converts the length to canvas pixels.
    ///
    /// `side` is the side, in canvas pixels, that a percentage refers to. Returns the pixels; it
    /// cannot fail.
    ///
    /// # Examples
    ///
    /// ```
    /// use icon_generator::style::Length;
    ///
    /// assert_eq!(Length::Percent(25.0).resolve(1024.0), 256.0);
    /// assert_eq!(Length::Px(10.0).resolve(1024.0), 10.0);
    /// ```
    pub fn resolve(self, side: f32) -> f32 {
        match self {
            Self::Px(pixels) => pixels,
            Self::Percent(percent) => side * percent / 100.0,
        }
    }
}

/// Parses an unsigned, finite decimal number.
///
/// `text` holds digits and dots only: no sign, exponent, `inf` nor `nan`. Returns the number, or
/// `None` when it is not one.
///
/// # Examples
///
/// ```text
/// parse_number("1.5") == Some(1.5)
/// parse_number("-1") == None
/// ```
fn parse_number(text: &str) -> Option<f32> {
    if !text.bytes().all(|b| b.is_ascii_digit() || b == b'.') {
        return None;
    }
    text.parse::<f32>().ok().filter(|n| n.is_finite())
}

/// Style of the image layer, which fills the whole canvas.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct ImageStyle {
    /// `color`: fill of the canvas.
    pub color: Color,
    /// `border-radius`: corner radius, a percentage of the canvas's side.
    pub border_radius: Length,
}

impl Default for ImageStyle {
    /// The image layer's defaults: `color: transparent; border-radius: 25%`.
    ///
    /// Takes no argument, returns the style and cannot fail.
    ///
    /// # Examples
    ///
    /// ```
    /// use icon_generator::style::ImageStyle;
    ///
    /// assert_eq!(ImageStyle::default().color.alpha, 0);
    /// ```
    fn default() -> Self {
        Self {
            color: Color::new_rgba(0, 0, 0, 0),
            border_radius: Length::Percent(25.0),
        }
    }
}

impl ImageStyle {
    /// Parses the image layer's declarations over its defaults.
    ///
    /// `css` holds `color` and `border-radius` declarations, possibly none. Returns the style.
    ///
    /// # Errors
    ///
    /// A [`StyleError`] on a malformed declaration, an unknown or repeated property, or an invalid
    /// value.
    ///
    /// # Examples
    ///
    /// ```
    /// use icon_generator::style::{Color, ImageStyle};
    ///
    /// let style = ImageStyle::parse("color: red;")?;
    /// assert_eq!(style.color, Color::red());
    /// # Ok::<(), icon_generator::style::StyleError>(())
    /// ```
    pub fn parse(css: &str) -> Result<Self, StyleError> {
        let mut style = Self::default();
        for (name, value) in declarations(css)? {
            match name {
                "color" => style.color = color(name, value)?,
                "border-radius" => style.border_radius = length(name, value)?,
                _ => return Err(StyleError::Unknown(name.to_string())),
            }
        }
        debug!("image style: {style:?}");
        Ok(style)
    }
}

/// Style of the text background, the tile drawn behind the text.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct BackgroundStyle {
    /// `color`: fill of the tile.
    pub color: Color,
    /// `border-radius`: corner radius, a percentage of the tile's side.
    pub border_radius: Length,
    /// `padding`: space between the tile and the image's border, a percentage of the canvas's
    /// side.
    pub padding: Length,
}

impl Default for BackgroundStyle {
    /// The text background's defaults: `color: #ca9ee6; border-radius: 25%; padding: 0`.
    ///
    /// Takes no argument, returns the style and cannot fail.
    ///
    /// # Examples
    ///
    /// ```
    /// use icon_generator::style::{BackgroundStyle, Length};
    ///
    /// assert_eq!(BackgroundStyle::default().padding, Length::Px(0.0));
    /// ```
    fn default() -> Self {
        Self {
            color: Color::new_rgb(0xca, 0x9e, 0xe6),
            border_radius: Length::Percent(25.0),
            padding: Length::Px(0.0),
        }
    }
}

impl BackgroundStyle {
    /// Parses the text background's declarations over its defaults.
    ///
    /// `css` holds `color`, `border-radius` and `padding` declarations, possibly none. Returns the
    /// style.
    ///
    /// # Errors
    ///
    /// A [`StyleError`] on a malformed declaration, an unknown or repeated property, an invalid
    /// value, or a padding of half the canvas or more, which leaves no room for the tile.
    ///
    /// # Examples
    ///
    /// ```
    /// use icon_generator::style::{BackgroundStyle, Length};
    ///
    /// let style = BackgroundStyle::parse("padding: 10%")?;
    /// assert_eq!(style.padding, Length::Percent(10.0));
    /// assert!(BackgroundStyle::parse("padding: 50%").is_err());
    /// # Ok::<(), icon_generator::style::StyleError>(())
    /// ```
    pub fn parse(css: &str) -> Result<Self, StyleError> {
        let mut style = Self::default();
        for (name, value) in declarations(css)? {
            match name {
                "color" => style.color = color(name, value)?,
                "border-radius" => style.border_radius = length(name, value)?,
                "padding" => {
                    style.padding = length(name, value)?;
                    if style.padding.resolve(CANVAS) >= CANVAS / 2.0 {
                        return Err(StyleError::Invalid {
                            property: name.to_string(),
                            value: value.to_string(),
                            expected: "less than 50% (512px), to leave room for the tile",
                        });
                    }
                }
                _ => return Err(StyleError::Unknown(name.to_string())),
            }
        }
        debug!("text background style: {style:?}");
        Ok(style)
    }
}

/// Weight of the non-emoji glyphs.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum FontWeight {
    /// `normal` or `400`.
    Normal,
    /// `bold` or `700`.
    Bold,
}

/// Style of the text, drawn over the other layers.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct TextStyle {
    /// `color`: fill of the non-emoji glyphs.
    pub color: Color,
    /// `font-weight`: weight of the non-emoji glyphs.
    pub font_weight: FontWeight,
    /// `padding`: least space between the text and the border of the box it is in (the tile, or
    /// the image without a text background), a percentage of that box's side.
    pub padding: Length,
}

impl Default for TextStyle {
    /// The text's defaults: `color: white; font-weight: bold; padding: 12.5%`.
    ///
    /// Takes no argument, returns the style and cannot fail.
    ///
    /// # Examples
    ///
    /// ```
    /// use icon_generator::style::{FontWeight, TextStyle};
    ///
    /// assert_eq!(TextStyle::default().font_weight, FontWeight::Bold);
    /// ```
    fn default() -> Self {
        Self {
            color: Color::white(),
            font_weight: FontWeight::Bold,
            padding: Length::Percent(12.5),
        }
    }
}

impl TextStyle {
    /// Parses the text's declarations over its defaults.
    ///
    /// `css` holds `color`, `font-weight` and `padding` declarations, possibly none. Returns the
    /// style.
    ///
    /// # Errors
    ///
    /// A [`StyleError`] on a malformed declaration, an unknown or repeated property, an invalid
    /// value, or a padding of `50%` or half the canvas or more, which never leaves room.
    ///
    /// # Examples
    ///
    /// ```
    /// use icon_generator::style::{FontWeight, TextStyle};
    ///
    /// let style = TextStyle::parse("font-weight: 400")?;
    /// assert_eq!(style.font_weight, FontWeight::Normal);
    /// # Ok::<(), icon_generator::style::StyleError>(())
    /// ```
    pub fn parse(css: &str) -> Result<Self, StyleError> {
        let mut style = Self::default();
        for (name, value) in declarations(css)? {
            match name {
                "color" => style.color = color(name, value)?,
                "font-weight" => {
                    style.font_weight = match value {
                        "normal" | "400" => FontWeight::Normal,
                        "bold" | "700" => FontWeight::Bold,
                        _ => {
                            return Err(StyleError::Invalid {
                                property: name.to_string(),
                                value: value.to_string(),
                                expected: "`normal`, `400`, `bold` or `700`",
                            })
                        }
                    };
                }
                "padding" => style.padding = length(name, value)?,
                _ => return Err(StyleError::Unknown(name.to_string())),
            }
        }
        style.check_room(CANVAS)?;
        debug!("text style: {style:?}");
        Ok(style)
    }

    /// Checks that the padding leaves room for the text in its box.
    ///
    /// `side` is the box's side in canvas pixels, which a smaller tile makes less than the
    /// canvas's. Returns nothing when there is room.
    ///
    /// # Errors
    ///
    /// [`StyleError::Invalid`] when the padding is half the side or more.
    ///
    /// # Examples
    ///
    /// ```
    /// use icon_generator::style::TextStyle;
    ///
    /// let style = TextStyle::parse("padding: 100px")?;
    /// assert!(style.check_room(1024.0).is_ok());
    /// assert!(style.check_room(200.0).is_err());
    /// # Ok::<(), icon_generator::style::StyleError>(())
    /// ```
    pub fn check_room(&self, side: f32) -> Result<(), StyleError> {
        if self.padding.resolve(side) < side / 2.0 {
            return Ok(());
        }
        Err(StyleError::Invalid {
            property: "padding".to_string(),
            value: match self.padding {
                Length::Px(pixels) => format!("{pixels}px"),
                Length::Percent(percent) => format!("{percent}%"),
            },
            expected: "less than half the side of the box, to leave room for the text",
        })
    }
}

/// Splits a style into its declarations.
///
/// `css` is a `;`-separated list of `name: value` pairs; whitespace and empty declarations (such
/// as after a trailing `;`) are ignored. Returns the trimmed pairs, in order.
///
/// # Errors
///
/// [`StyleError::Malformed`] without a `:` or a name, [`StyleError::Duplicate`] when a name comes
/// twice.
///
/// # Examples
///
/// ```text
/// declarations("color: red; ") == Ok(vec![("color", "red")])
/// ```
fn declarations(css: &str) -> Result<Vec<(&str, &str)>, StyleError> {
    let mut found: Vec<(&str, &str)> = Vec::new();
    for declaration in css.split(';').map(str::trim).filter(|d| !d.is_empty()) {
        let (name, value) = declaration
            .split_once(':')
            .map(|(name, value)| (name.trim(), value.trim()))
            .filter(|(name, _)| !name.is_empty())
            .ok_or_else(|| StyleError::Malformed(declaration.to_string()))?;
        if found.iter().any(|(other, _)| *other == name) {
            return Err(StyleError::Duplicate(name.to_string()));
        }
        debug!("declaration `{name}: {value}`");
        found.push((name, value));
    }
    Ok(found)
}

/// Parses the value of a color property.
///
/// `property` names it in the error, `value` is any CSS color. Returns the color.
///
/// # Errors
///
/// [`StyleError::Invalid`] when `value` is not a color.
///
/// # Examples
///
/// ```text
/// color("color", "#f00") == Ok(Color::red())
/// ```
fn color(property: &str, value: &str) -> Result<Color, StyleError> {
    value.parse().map_err(|_| StyleError::Invalid {
        property: property.to_string(),
        value: value.to_string(),
        expected: "a CSS color",
    })
}

/// Parses the value of a length property.
///
/// `property` names it in the error, `value` is the length. Returns the length.
///
/// # Errors
///
/// [`StyleError::Invalid`] when [`Length::parse`] rejects `value`.
///
/// # Examples
///
/// ```text
/// length("padding", "8px") == Ok(Length::Px(8.0))
/// ```
fn length(property: &str, value: &str) -> Result<Length, StyleError> {
    Length::parse(value).ok_or_else(|| StyleError::Invalid {
        property: property.to_string(),
        value: value.to_string(),
        expected: "`0`, `<number>px` or `<number>%`, not negative",
    })
}

#[cfg(test)]
mod tests {
    //! Tests of the defaults, overrides, units and rejections of the style parser.

    use super::*;

    /// Every property has its documented default, also with an empty style.
    ///
    /// Takes no argument, returns nothing, errors when parsing fails and panics when an assertion
    /// fails. Example: `cargo test every_property_has_its_default`.
    #[test]
    fn every_property_has_its_default() -> Result<(), StyleError> {
        let image = ImageStyle::parse("")?;
        assert_eq!(image.color, Color::new_rgba(0, 0, 0, 0));
        assert_eq!(image.border_radius, Length::Percent(25.0));
        let background = BackgroundStyle::parse(" ; ")?;
        assert_eq!(background.color, Color::new_rgb(0xca, 0x9e, 0xe6));
        assert_eq!(background.border_radius, Length::Percent(25.0));
        assert_eq!(background.padding, Length::Px(0.0));
        Ok(())
    }

    /// Each property of each layer can be overridden, whitespace and a trailing `;` ignored.
    ///
    /// Takes no argument, returns nothing, errors when parsing fails and panics when an assertion
    /// fails. Example: `cargo test every_property_can_be_overridden`.
    #[test]
    fn every_property_can_be_overridden() -> Result<(), StyleError> {
        let image = ImageStyle::parse("  color :  #102030 ;border-radius:8px;  ")?;
        assert_eq!(image.color, Color::new_rgb(0x10, 0x20, 0x30));
        assert_eq!(image.border_radius, Length::Px(8.0));
        let background = BackgroundStyle::parse("color: blue; border-radius: 0; padding: 12.5%")?;
        assert_eq!(background.color, Color::blue());
        assert_eq!(background.border_radius, Length::Px(0.0));
        assert_eq!(background.padding, Length::Percent(12.5));
        Ok(())
    }

    /// Every CSS color notation of the specification is accepted.
    ///
    /// Takes no argument, returns nothing, errors when parsing fails and panics when an assertion
    /// fails. Example: `cargo test every_color_notation_is_accepted`.
    #[test]
    fn every_color_notation_is_accepted() -> Result<(), StyleError> {
        let cases = [
            ("red", Color::new_rgb(255, 0, 0)),
            ("transparent", Color::new_rgba(0, 0, 0, 0)),
            ("#f00", Color::new_rgb(255, 0, 0)),
            ("#f008", Color::new_rgba(255, 0, 0, 0x88)),
            ("#ff0000", Color::new_rgb(255, 0, 0)),
            ("#ff000080", Color::new_rgba(255, 0, 0, 0x80)),
            ("rgb(255, 0, 0)", Color::new_rgb(255, 0, 0)),
            ("rgba(255, 0, 0, 0.5)", Color::new_rgba(255, 0, 0, 128)),
            ("hsl(0, 100%, 50%)", Color::new_rgb(255, 0, 0)),
            ("hsla(0, 100%, 50%, 0.5)", Color::new_rgba(255, 0, 0, 128)),
        ];
        for (value, expected) in cases {
            assert_eq!(
                ImageStyle::parse(&format!("color: {value}"))?.color,
                expected,
                "{value}"
            );
        }
        Ok(())
    }

    /// `0`, pixels and percentages are lengths, resolved against the given side.
    ///
    /// Takes no argument, returns nothing and panics when an assertion fails. Example:
    /// `cargo test every_length_unit_is_accepted`.
    #[test]
    fn every_length_unit_is_accepted() {
        assert_eq!(Length::parse("0"), Some(Length::Px(0.0)));
        assert_eq!(Length::parse("1.5px"), Some(Length::Px(1.5)));
        assert_eq!(Length::parse(".5%"), Some(Length::Percent(0.5)));
        assert_eq!(Length::Percent(50.0).resolve(200.0), 100.0);
        assert_eq!(Length::Px(3.0).resolve(200.0), 3.0);
    }

    /// Negative values, other units, unitless numbers and non-numbers are not lengths.
    ///
    /// Takes no argument, returns nothing and panics when an assertion fails. Example:
    /// `cargo test invalid_lengths_are_rejected`.
    #[test]
    fn invalid_lengths_are_rejected() {
        let huge = format!("{}px", "9".repeat(60));
        let values = [
            "", "px", "%", "5", "-1px", "-5%", "-0px", "2em", "1e3px", "infpx", "NaN%", "1.2.3px",
        ];
        for value in values.into_iter().chain([huge.as_str()]) {
            assert_eq!(Length::parse(value), None, "{value}");
        }
    }

    /// Each kind of rejection names what is at fault, for both layers.
    ///
    /// Takes no argument, returns nothing and panics when an assertion fails. Example:
    /// `cargo test rejections_name_the_culprit`.
    #[test]
    fn rejections_name_the_culprit() {
        let cases = [
            ("margin: 1px", "margin"),
            ("color: red; color: blue", "`color` is set twice"),
            ("color: nope", "nope"),
            ("color: #12345", "#12345"),
            ("color:", "for `color`"),
            ("border-radius: -1px", "border-radius"),
            ("color red", "color red"),
            (": red", ": red"),
        ];
        for (css, named) in cases {
            for error in [
                ImageStyle::parse(css).err(),
                BackgroundStyle::parse(css).err(),
            ] {
                let message = error.map(|e| e.to_string()).unwrap_or_default();
                assert!(message.contains(named), "{css}: {message}");
            }
        }
        assert_eq!(
            ImageStyle::parse("padding: 0"),
            Err(StyleError::Unknown("padding".into()))
        );
    }

    /// A padding of half the canvas or more is rejected; just below is accepted.
    ///
    /// Takes no argument, returns nothing and panics when an assertion fails. Example:
    /// `cargo test padding_must_leave_room`.
    #[test]
    fn padding_must_leave_room() {
        for value in ["50%", "80%", "512px", "2000px"] {
            let result = BackgroundStyle::parse(&format!("padding: {value}"));
            assert!(
                matches!(&result, Err(StyleError::Invalid { property, .. }) if property == "padding"),
                "{value}: {result:?}"
            );
        }
        for value in ["49.9%", "511px"] {
            assert!(
                BackgroundStyle::parse(&format!("padding: {value}")).is_ok(),
                "{value}"
            );
        }
    }

    /// The text's properties have their defaults and can each be overridden, in both spellings
    /// of the weights.
    ///
    /// Takes no argument, returns nothing, errors when parsing fails and panics when an assertion
    /// fails. Example: `cargo test text_style_defaults_and_overrides`.
    #[test]
    fn text_style_defaults_and_overrides() -> Result<(), StyleError> {
        let default = TextStyle::parse("")?;
        assert_eq!(default.color, Color::white());
        assert_eq!(default.font_weight, FontWeight::Bold);
        assert_eq!(default.padding, Length::Percent(12.5));
        let style = TextStyle::parse("color: #102030; font-weight: normal; padding: 8px")?;
        assert_eq!(style.color, Color::new_rgb(0x10, 0x20, 0x30));
        assert_eq!(style.font_weight, FontWeight::Normal);
        assert_eq!(style.padding, Length::Px(8.0));
        for (value, weight) in [
            ("normal", FontWeight::Normal),
            ("400", FontWeight::Normal),
            ("bold", FontWeight::Bold),
            ("700", FontWeight::Bold),
        ] {
            let style = TextStyle::parse(&format!("font-weight: {value}"))?;
            assert_eq!(style.font_weight, weight, "{value}");
        }
        Ok(())
    }

    /// The text's rejections name what is at fault.
    ///
    /// Takes no argument, returns nothing and panics when an assertion fails. Example:
    /// `cargo test text_style_rejections`.
    #[test]
    fn text_style_rejections() {
        let cases = [
            ("font-size: 10px", "font-size"),
            ("border-radius: 0", "border-radius"),
            ("font-weight: 500", "500"),
            ("color: nope", "nope"),
            ("padding: -1px", "padding"),
            ("padding: 50%", "50%"),
            ("padding: 512px", "512px"),
            ("color: red; color: red", "twice"),
        ];
        for (css, named) in cases {
            let message = TextStyle::parse(css)
                .err()
                .map(|e| e.to_string())
                .unwrap_or_default();
            assert!(message.contains(named), "{css}: {message}");
        }
    }
}
