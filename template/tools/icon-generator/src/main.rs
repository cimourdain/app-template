//! The `icon-generator` command line: reads the arguments and calls the library.
//!
//! Draws one icon from its arguments, or every icon of a values file with `--config`.
//!
//! Content: the arguments, as [`Arguments`], and the `main` function. It exports nothing. The exit
//! code is 0 when the icon is written, 2 for arguments `clap` rejects and 1 for any other failure.

use std::path::PathBuf;
use std::process::ExitCode;

use clap::Parser;
use icon_generator::config::generate_all;
use icon_generator::{generate, logger, Request, DEFAULT_SIZE, DEFAULT_TEXT};

/// The command line's arguments.
#[derive(Debug, Parser)]
#[command(
    name = "icon-generator",
    about = "Draws a square application icon, as a flattened SVG or a PNG.",
    long_about = None,
    after_help = "Styles are CSS declarations, e.g. \"color: white; border-radius: 25%\". \
                  Set LOG_LEVEL (error, warn, info, debug, verbose) to change the logs."
)]
struct Arguments {
    #[arg(
        long,
        value_name = "CSS",
        default_value = "",
        hide_default_value = true,
        help = "Image layer: color, border-radius \
                [default: \"color: transparent; border-radius: 25%\"]"
    )]
    image_style: String,

    #[arg(
        long,
        value_name = "CSS",
        help = "Text background: color, border-radius, padding \
                [default: \"color: #ca9ee6; border-radius: 25%; padding: 0\"]"
    )]
    background_style: Option<String>,

    #[arg(
        long,
        conflicts_with = "background_style",
        help = "Don't draw the text background [default: it is drawn]"
    )]
    no_background: bool,

    #[arg(
        long,
        value_name = "TEXT",
        default_value = DEFAULT_TEXT,
        allow_hyphen_values = true,
        help = "One line of text and emojis, fitted and centered"
    )]
    text: String,

    #[arg(
        long,
        value_name = "CSS",
        default_value = "",
        hide_default_value = true,
        help = "Text: color, font-weight, padding \
                [default: \"color: white; font-weight: bold; padding: 12.5%\"]"
    )]
    text_style: String,

    #[arg(
        long,
        value_name = "PIXELS",
        default_value_t = DEFAULT_SIZE,
        help = "Side of the PNG, ignored for an SVG"
    )]
    size: u32,

    #[arg(
        long,
        value_name = "FILE",
        required_unless_present = "config",
        help = "File to write, ending in .svg or .png (required without --config, no default)"
    )]
    output: Option<PathBuf>,

    #[arg(
        long,
        value_name = "FILE",
        conflicts_with_all = [
            "image_style",
            "background_style",
            "no_background",
            "text",
            "text_style",
            "size",
            "output",
        ],
        help = "Values file: write the icon of each of its flavors, instead of the arguments above \
                [default: none]"
    )]
    config: Option<PathBuf>,
}

impl Arguments {
    /// Turns the arguments of a single icon into the library's request.
    ///
    /// `output` is the file of `--output`. Returns the request, whose text background is disabled
    /// by `--no-background` and has its defaults without `--background-style`. It cannot fail.
    ///
    /// # Examples
    ///
    /// ```text
    /// Arguments::parse_from(["icon-generator", "--output", "a.svg"]).request("a.svg".into())
    /// ```
    fn request(self, output: PathBuf) -> Request {
        Request {
            image_style: self.image_style,
            background_style: (!self.no_background)
                .then(|| self.background_style.unwrap_or_default()),
            text: self.text,
            text_style: self.text_style,
            size: self.size,
            output,
        }
    }
}

/// Draws the icon the arguments describe, or the icons of `--config`'s values file.
///
/// Takes no argument besides the process's command line. Returns the exit code, failure when an
/// icon could not be written, with the reason logged. `clap` itself exits on `--help` and on
/// arguments it rejects.
///
/// # Examples
///
/// ```text
/// icon-generator --output icon.png --size 512
/// icon-generator --config app/resources/app-icons.toml
/// ```
fn main() -> ExitCode {
    let arguments = Arguments::parse();
    logger::init();
    let written = match (&arguments.config, arguments.output.clone()) {
        (Some(config), _) => generate_all(config),
        (None, Some(output)) => generate(&arguments.request(output)),
        // `clap` requires one of the two.
        (None, None) => {
            log::error!("--output or --config is required");
            return ExitCode::FAILURE;
        }
    };
    match written {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            log::error!("{error}");
            ExitCode::FAILURE
        }
    }
}
