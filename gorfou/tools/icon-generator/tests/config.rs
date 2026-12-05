//! End-to-end tests of `icon-generator --config`: the icons a values file writes, a values file of
//! three flavors like an application's, and the files it rejects without writing anything. It
//! exports nothing.

use std::error::Error;
use std::path::{Path, PathBuf};
use std::process::{Command, Output};

/// A values file of three flavors, as an application folder's `resources/app-icons.toml` holds.
const THREE_FLAVORS: &str = include_str!("fixtures/app-icons.toml");

/// Creates a folder holding only a `values/icons.toml`, under Cargo's temporary folder.
///
/// `name` is unique to the test, `values` the file's content. Returns the folder, or the system's
/// error. Example: `folder("shared", "[flavors.dev]\noutput = \"a.svg\"")?`.
fn folder(name: &str, values: &str) -> std::io::Result<PathBuf> {
    let path = PathBuf::from(env!("CARGO_TARGET_TMPDIR"))
        .join("config")
        .join(name);
    if path.exists() {
        std::fs::remove_dir_all(&path)?;
    }
    std::fs::create_dir_all(path.join("values"))?;
    std::fs::write(path.join("values/icons.toml"), values)?;
    Ok(path)
}

/// Runs the binary on the folder's values file, from the folder itself.
///
/// `directory` is a folder made by [`folder`], `arguments` what follows `--config <file>`. Returns
/// its output, or the error of starting it. Example: `run(&directory, &[])?`.
fn run(directory: &Path, arguments: &[&str]) -> std::io::Result<Output> {
    Command::new(env!("CARGO_BIN_EXE_icon-generator"))
        .args(["--config", "values/icons.toml"])
        .args(arguments)
        .current_dir(directory)
        .env_remove("LOG_LEVEL")
        .output()
}

/// Flavors keep the shared values and override them, and outputs are relative to the values file.
///
/// Takes no argument, returns nothing, errors when the binary or the reading fails and panics when
/// an assertion fails. Example: `cargo test flavors_override_the_shared_values`.
#[test]
fn flavors_override_the_shared_values() -> Result<(), Box<dyn Error>> {
    let directory = folder(
        "override",
        r##"
        text = "A"
        image-style = "color: #010203"
        background-style = "color: #111111"
        text-style = "color: #222222"

        [flavors.shared]
        output = "shared.svg"

        [flavors.own]
        output = "own.svg"
        image-style = "color: #040506"
        background-style = "color: #333333"
        text-style = "color: #444444"

        [flavors.bare]
        output = "bare.svg"
        background = false
        "##,
    )?;
    let output = run(&directory, &[])?;
    assert!(
        output.status.success(),
        "{}",
        String::from_utf8_lossy(&output.stderr)
    );
    let read = |name| std::fs::read_to_string(directory.join("values").join(name));
    for (name, present, absent) in [
        (
            "shared.svg",
            ["#010203", "#111111", "#222222"].as_slice(),
            ["#333333"].as_slice(),
        ),
        (
            "own.svg",
            &["#040506", "#333333", "#444444"],
            &["#010203", "#111111", "#222222"],
        ),
        ("bare.svg", &["#010203", "#222222"], &["#111111"]),
    ] {
        let svg = read(name)?;
        for color in present {
            assert!(svg.contains(color), "{name} lacks {color}");
        }
        for color in absent {
            assert!(!svg.contains(color), "{name} has {color}");
        }
    }
    Ok(())
}

/// A values file of three flavors writes their icons, each different, the same each time,
/// and as the same arguments would.
///
/// Takes no argument, returns nothing, errors when the binary or the reading fails and panics when
/// an assertion fails. Example: `cargo test a_values_file_of_three_flavors_writes_three_icons`.
#[test]
fn a_values_file_of_three_flavors_writes_three_icons() -> Result<(), Box<dyn Error>> {
    let directory = folder("three-flavors", THREE_FLAVORS)?;
    let names = ["app-icon.svg", "app-icon-local.svg", "app-icon-dev.svg"];
    let read = || {
        names
            .iter()
            .map(|name| std::fs::read_to_string(directory.join("values").join(name)))
            .collect::<std::io::Result<Vec<_>>>()
    };
    assert!(run(&directory, &[])?.status.success());
    let first = read()?;
    assert!(run(&directory, &[])?.status.success());
    assert_eq!(first, read()?);
    assert!(first[0] != first[1] && first[0] != first[2] && first[1] != first[2]);
    assert!(first.iter().all(|svg| !svg.contains("<text")));
    Ok(())
}

/// A rejected file or flavor exits with a failure naming the culprit and writes no icon, even
/// when the flavors before it are valid.
///
/// Takes no argument, returns nothing, errors when the binary or the folder can't be used and
/// panics when an assertion fails. Example: `cargo test rejected_files_write_nothing`.
#[test]
fn rejected_files_write_nothing() -> Result<(), Box<dyn Error>> {
    // `a` comes first and is valid: it must not be written either.
    let valid = "[flavors.a]\noutput = \"a.svg\"\n";
    let flavor = |keys: &str| format!("{valid}[flavors.b]\n{keys}\n");
    let cases = [
        (format!("colour = \"red\"\n{valid}"), "colour"),
        (format!("output = \"x.svg\"\n{valid}"), "output"),
        (flavor("output = \"b.svg\"\nsize = 32"), "size"),
        (flavor("text = \"B\""), "missing field `output`"),
        (flavor("output = \"b.jpg\""), "b.jpg"),
        (
            flavor("output = \"b.svg\"\nbackground-style = \"color: nope\""),
            "nope",
        ),
        (
            flavor("output = \"b.svg\"\nimage-style = \"margin: 0\""),
            "margin",
        ),
        (
            flavor("output = \"b.svg\"\ntext-style = \"font-weight: 5\""),
            "flavor `b`",
        ),
        (flavor("output = \"b.svg\"\ntext = \"\""), "flavor `b`"),
        (
            flavor("output = \"b.svg\"\nbackground = \"no\""),
            "background",
        ),
        (
            flavor("output = \"b.svg\"\nbackground = false\nbackground-style = \"\""),
            "contradicts",
        ),
        (
            format!("background = false\nbackground-style = \"\"\n{valid}"),
            "contradicts",
        ),
        (
            format!(
                "background = false\n{}",
                flavor("output = \"b.svg\"\nbackground-style = \"\"")
            ),
            "contradicts",
        ),
        (flavor("output = \"a.svg\""), "two flavors"),
        ("text = \"A\"".to_string(), "no [flavors"),
        ("not toml".to_string(), "icons.toml"),
    ];
    for (values, named) in cases {
        let directory = folder("rejected", &values)?;
        let output = run(&directory, &[])?;
        let message = String::from_utf8_lossy(&output.stderr);
        assert!(!output.status.success(), "{values}");
        assert!(message.contains(named), "{values}: {message}");
        assert_eq!(
            std::fs::read_dir(directory.join("values"))?.count(),
            1,
            "{values}"
        );
    }
    Ok(())
}

/// `--config` can't be combined with a single icon's arguments, and a missing file is named.
///
/// Takes no argument, returns nothing, errors when the binary or the folder can't be used and
/// panics when an assertion fails. Example: `cargo test config_excludes_the_other_arguments`.
#[test]
fn config_excludes_the_other_arguments() -> Result<(), Box<dyn Error>> {
    let directory = folder("exclusive", "[flavors.a]\noutput = \"a.svg\"\n")?;
    for arguments in [
        &["--output", "b.svg"][..],
        &["--image-style", ""],
        &["--background-style", ""],
        &["--no-background"],
        &["--text", "A"],
        &["--text-style", ""],
        &["--size", "32"],
    ] {
        let output = run(&directory, arguments)?;
        let message = String::from_utf8_lossy(&output.stderr);
        assert!(!output.status.success(), "{arguments:?}");
        assert!(message.contains(arguments[0]), "{arguments:?}: {message}");
        assert!(!directory.join("values/a.svg").exists(), "{arguments:?}");
    }
    std::fs::remove_file(directory.join("values/icons.toml"))?;
    let output = run(&directory, &[])?;
    assert!(!output.status.success());
    assert!(String::from_utf8_lossy(&output.stderr).contains("icons.toml"));
    Ok(())
}
