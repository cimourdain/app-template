//! End-to-end tests of the `icon-generator` binary: its help, the files it writes (reproducibly)
//! and the requests it rejects without writing anything. It exports nothing.

use std::error::Error;
use std::path::PathBuf;
use std::process::{Command, Output};

use icon_generator::style::{BackgroundStyle, ImageStyle, TextStyle};
use resvg::{tiny_skia, usvg};

/// Creates an empty folder for one test, under Cargo's temporary folder.
///
/// `name` is unique to the test. Returns the folder, or the system's error. Example:
/// `folder("help")?`.
fn folder(name: &str) -> std::io::Result<PathBuf> {
    let path = PathBuf::from(env!("CARGO_TARGET_TMPDIR")).join(name);
    if path.exists() {
        std::fs::remove_dir_all(&path)?;
    }
    std::fs::create_dir_all(&path)?;
    Ok(path)
}

/// Runs the binary.
///
/// `directory` is its working folder, `arguments` its command line. Returns its output, or the
/// error of starting it. Example: `run(&directory, &["--help"])?`.
fn run(directory: &PathBuf, arguments: &[&str]) -> std::io::Result<Output> {
    Command::new(env!("CARGO_BIN_EXE_icon-generator"))
        .args(arguments)
        .current_dir(directory)
        .env_remove("LOG_LEVEL")
        .output()
}

/// `--help` lists every argument with its default, and the style defaults it states are those
/// of the library.
///
/// Takes no argument, returns nothing, errors when the binary can't run or a stated style doesn't
/// parse, and panics when an assertion fails. Example: `cargo test help_lists_the_defaults`.
#[test]
fn help_lists_the_defaults() -> Result<(), Box<dyn Error>> {
    let output = run(&folder("help")?, &["--help"])?;
    assert!(output.status.success());
    let help = String::from_utf8(output.stdout)?;
    for argument in [
        "--image-style",
        "--background-style",
        "--no-background",
        "--text",
        "--text-style",
        "--size",
        "--output",
        "--config",
    ] {
        assert!(help.contains(argument), "{argument}: {help}");
    }
    assert!(help.contains("[default: 1024]"), "{help}");
    assert!(help.contains("it is drawn"), "{help}");
    assert!(help.contains("required"), "{help}");

    let stated: Vec<&str> = help
        .split("[default: \"")
        .skip(1)
        .filter_map(|rest| rest.split('"').next())
        .collect();
    assert_eq!(stated.len(), 3, "{help}");
    assert!(help.contains("[default: 🚀]"), "{help}");
    assert_eq!(ImageStyle::parse(stated[0])?, ImageStyle::default());
    assert_eq!(
        BackgroundStyle::parse(stated[1])?,
        BackgroundStyle::default()
    );
    assert_eq!(TextStyle::parse(stated[2])?, TextStyle::default());
    Ok(())
}

/// A `.png` output is a PNG of the asked size, 1024 by default, whatever the extension's case.
///
/// Takes no argument, returns nothing, errors when the binary or the decoding fails and panics
/// when an assertion fails. Example: `cargo test writes_a_png_of_the_asked_size`.
#[test]
fn writes_a_png_of_the_asked_size() -> Result<(), Box<dyn Error>> {
    let directory = folder("png")?;
    for (arguments, size) in [
        (&["--output", "default.png"][..], 1024),
        (&["--output", "small.PNG", "--size", "32"][..], 32),
    ] {
        assert!(run(&directory, arguments)?.status.success());
        let pixmap = tiny_skia::Pixmap::load_png(directory.join(arguments[1]))?;
        assert_eq!((pixmap.width(), pixmap.height()), (size, size));
        let tile = pixmap
            .pixel(size / 2, size / 16)
            .map(|p| (p.red(), p.green(), p.blue()));
        assert_eq!(tile, Some((0xca, 0x9e, 0xe6)));
        assert_eq!(pixmap.pixel(0, 0).map(|p| p.alpha()), Some(0));
    }
    Ok(())
}

/// A `.svg` output is a flattened SVG; `--no-background` leaves the tile out.
///
/// Takes no argument, returns nothing, errors when the binary or the reading fails and panics when
/// an assertion fails. Example: `cargo test writes_a_flattened_svg`.
#[test]
fn writes_a_flattened_svg() -> Result<(), Box<dyn Error>> {
    let directory = folder("svg")?;
    assert!(run(&directory, &["--output", "tile.svg"])?.status.success());
    let tile = std::fs::read_to_string(directory.join("tile.svg"))?;
    assert!(
        tile.contains("#ca9ee6") && !tile.contains("<rect"),
        "{tile}"
    );
    let tree = usvg::Tree::from_str(&tile, &usvg::Options::default())?;
    assert_eq!(
        (tree.size().width(), tree.size().height()),
        (1024.0, 1024.0)
    );

    let arguments = [
        "--no-background",
        "--image-style",
        "color: #123456",
        "--output",
        "bare.svg",
    ];
    assert!(run(&directory, &arguments)?.status.success());
    let bare = std::fs::read_to_string(directory.join("bare.svg"))?;
    assert!(
        bare.contains("#123456") && !bare.contains("#ca9ee6"),
        "{bare}"
    );
    Ok(())
}

/// Each error exits with a non-zero code and a message naming the culprit, and writes no file.
///
/// Takes no argument, returns nothing, errors when the binary or the folder can't be used and
/// panics when an assertion fails. Example: `cargo test errors_write_no_file`.
#[test]
fn errors_write_no_file() -> Result<(), Box<dyn Error>> {
    let directory = folder("errors")?;
    let cases: &[(&[&str], &str)] = &[
        (
            &["--output", "a.svg", "--image-style", "margin: 0"],
            "margin",
        ),
        (
            &["--output", "a.svg", "--image-style", "padding: 0"],
            "padding",
        ),
        (
            &[
                "--output",
                "a.svg",
                "--image-style",
                "color: red; color: red",
            ],
            "twice",
        ),
        (
            &["--output", "a.png", "--background-style", "color: nope"],
            "nope",
        ),
        (
            &["--output", "a.png", "--background-style", "padding: 50%"],
            "padding",
        ),
        (
            &[
                "--output",
                "a.png",
                "--background-style",
                "border-radius: -1%",
            ],
            "border-radius",
        ),
        (&["--output", "a.svg", "--text", ""], "--text"),
        (&["--output", "a.svg", "--text", " \t "], "--text"),
        (&["--output", "a.png", "--text", "a\nb"], "line break"),
        (&["--output", "a.png", "--text", "a\u{E000}"], "U+E000"),
        (
            &["--output", "a.svg", "--text-style", "font-weight: 500"],
            "--text-style",
        ),
        (
            &[
                "--output",
                "a.svg",
                "--background-style",
                "padding: 400px",
                "--text-style",
                "padding: 200px",
            ],
            "200px",
        ),
        (&["--output", "a.jpg"], "a.jpg"),
        (&["--output", "a"], "--output"),
        (&["--output", "a.png", "--size", "0"], "--size"),
        (&["--output", "a.svg", "--size", "0"], "--size"),
        (&["--output", "a.png", "--size", "100000"], "--size"),
        (&["--output", "a.png", "--size", "big"], "--size"),
        (
            &[
                "--output",
                "a.svg",
                "--no-background",
                "--background-style",
                "",
            ],
            "--no-background",
        ),
        (&["--output", "a.svg", "--unknown"], "--unknown"),
        (&[], "--output"),
        (&["--output", "missing/a.svg"], "missing/a.svg"),
    ];
    for (arguments, named) in cases {
        let output = run(&directory, arguments)?;
        let message = String::from_utf8_lossy(&output.stderr);
        assert!(!output.status.success(), "{arguments:?}");
        assert!(message.contains(named), "{arguments:?}: {message}");
        assert_eq!(std::fs::read_dir(&directory)?.count(), 0, "{arguments:?}");
    }
    Ok(())
}

/// The text and its style are drawn, and the same arguments give the same SVG in another process.
///
/// Takes no argument, returns nothing, errors when the binary or the reading fails and panics when
/// an assertion fails. Example: `cargo test the_same_arguments_give_the_same_svg`.
#[test]
fn the_same_arguments_give_the_same_svg() -> Result<(), Box<dyn Error>> {
    let directory = folder("reproducible")?;
    let arguments = |output| {
        [
            "--text",
            "-A 👍🏽🚀🇫🇷",
            "--text-style",
            "color: #123456; font-weight: normal",
            "--output",
            output,
        ]
    };
    for output in ["first.svg", "second.svg"] {
        assert!(run(&directory, &arguments(output))?.status.success());
    }
    let first = std::fs::read_to_string(directory.join("first.svg"))?;
    assert_eq!(
        first,
        std::fs::read_to_string(directory.join("second.svg"))?
    );
    assert!(
        first.contains("#123456") && !first.contains("<text"),
        "{first}"
    );
    Ok(())
}
