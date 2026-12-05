# Local usage

This page lists what you need to work on the app locally, and every command the `Makefile` runs for
you. Use `make` targets rather than calling `pnpm` or `cargo` by hand: the targets select the Node
and Rust versions the project pins.

## Prerequisites

- **Node.js** 24 or later (`engines.node` in `package.json`). If you use
  [nvm](https://github.com/nvm-sh/nvm), install the major version with `nvm install 24`: the
  Makefile finds it under `$NVM_DIR` and uses it without `nvm use`. Without nvm, the `node` on your
  `PATH` must be recent enough, or the command stops with a message.
- **pnpm**, the version pinned in `packageManager` in `package.json` (currently `pnpm@12.24.0`). It
  must be on your `PATH`; `corepack enable` installs the pinned version. The Makefile does not
  install it for you.
- **Rust**, the channel pinned in `rust-toolchain.toml` (currently `1.100.1`), with `cargo` and
  `rustc` on your `PATH`. Install it with [rustup](https://rustup.rs/): rustup reads the pin and
  installs the right toolchain by itself, along with the `rustfmt` and `clippy` components. A Rust
  installed without rustup ignores the pin: the Makefile then only prints a warning when the
  versions differ.
- **Tauri system dependencies** for your platform (WebView, compiler and linker tools, and the
  libraries listed for your OS). Follow [Tauri's prerequisites guide](https://v2.tauri.app/start/prerequisites/).

Then, from the repository root:

```sh
make install
```

Run `make install` once before the other targets.

## Make targets

Run `make help` (also the default when you type `make` alone) to list the targets.

The targets below are the template's, in `gorfou/template.mk`. The root `Makefile` includes that
file and is where a repository adds its own: don't edit `gorfou/template.mk` in a repository
created from the template. A target of the root `Makefile` with a `## description` is listed by
`make help`, can use the template's variables (such as `$(WITH_NODE)`, which selects Node), and a
prerequisite extends a template target without redefining it (`tests: my-tests`). The Rust checks
and tests cover the repository's Cargo workspace (the root `Cargo.toml`, `--workspace`): the
template's Tauri project and plugin (`gorfou/backend/`), the crate of the
[application folder](./architecture.md#application-folder), and any crate of the repository's own
listed in its `members`. The Tauri commands go through `gorfou/scripts/tauri.mjs`, which passes
the application folder's [Tauri configuration](./architecture.md#tauri-configuration).

| Target                  | Runs                                                                                                                                                                                                                                               | What it does                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `help`                  | (lists the targets)                                                                                                                                                                                                                                | Prints each target with its description.                                                                                                                                                                                                                                                                                                                                    |
| `install`               | `pnpm install`                                                                                                                                                                                                                                     | Installs the JavaScript dependencies.                                                                                                                                                                                                                                                                                                                                       |
| `template-setup`        | `node gorfou/scripts/template-setup.mjs`                                                                                                                                                                                                           | Turns a copy of the template into your project, once `app.identity.json` is edited. See [Creating a repository](../gorfou/new-repository.md).                                                                                                                                                                                                                               |
| `template-update`       | `node gorfou/scripts/template-update.mjs --version <VERSION>`                                                                                                                                                                                      | `make template-update VERSION=vX.Y.Z` brings a template version into a repository created from the template. See [Updating from the template](../gorfou/updating.md).                                                                                                                                                                                                       |
| `icon-fonts`            | `node gorfou/scripts/fetch-icon-fonts.mjs`                                                                                                                                                                                                         | Downloads the icon generator's fonts that are missing or altered. `icons` and `tests` run it first. See [Fonts](#fonts).                                                                                                                                                                                                                                                    |
| `icons`                 | `cargo run --release` for `gorfou/tools/icon-generator` with `--config app/resources/app-icons.toml`, then `pnpm tauri icon` and `gorfou/scripts/sort-icns.mjs` for each flavor                                                                    | Regenerates the three flavors' icons in the application folder's `resources/`: the SVGs and the files in `icons-<flavor>/`. Commit what it changes. See [Application icons](#application-icons).                                                                                                                                                                            |
| `tests`                 | `pnpm test` && `pnpm test:scripts` && `cargo test --workspace`, then `cargo test` for `gorfou/tools/icon-generator`                                                                                                                                | Runs the Vitest tests (frontend and documentation), the script tests, and the Rust tests (the workspace's crates and the icon generator's).                                                                                                                                                                                                                                 |
| `lint`                  | `pnpm lint` && `pnpm lint:identity` && `node gorfou/scripts/template-checksums.mjs` && `pnpm lint:md` && `cargo fmt --all --check` && `cargo clippy --workspace --all-targets -- -D warnings`, the last two also for `gorfou/tools/icon-generator` | Runs ESLint, the check of the identity sync and generated [release configuration](./dev-workflow.md#release-configuration), the [template files' checksums](../gorfou/updating.md#checksums), the Markdown lint, the Rust format check and Clippy (warnings are errors). **`pnpm lint` runs `eslint . --fix`, so it rewrites files in place**: review the changes it makes. |
| `lint-check`            | As `lint`, with `pnpm lint:check` (`eslint .`) instead of `pnpm lint`                                                                                                                                                                              | Runs the same checks as `lint` but rewrites no file, so it fails on what `lint` would silently fix. The CI runs it. ESLint warnings do not fail it.                                                                                                                                                                                                                         |
| `typecheck`             | `pnpm typecheck` && `cargo check --workspace --all-targets`, then the same for `gorfou/tools/icon-generator`                                                                                                                                       | Type checks the frontend, the Node tooling and the documentation with `vue-tsc`, then the Rust crates with `cargo check`.                                                                                                                                                                                                                                                   |
| `run-dev`               | `node gorfou/scripts/tauri.mjs dev --flavor dev`                                                                                                                                                                                                   | Starts the app in development mode, with hot reload, using the dev config.                                                                                                                                                                                                                                                                                                  |
| `docs-dev`              | `pnpm docs:dev`                                                                                                                                                                                                                                    | Serves the documentation site locally with live reload.                                                                                                                                                                                                                                                                                                                     |
| `build-system-unpacked` | `node gorfou/scripts/tauri.mjs build --flavor local --no-bundle`                                                                                                                                                                                   | Builds the app for your system as an unpacked binary, without creating packages (local config).                                                                                                                                                                                                                                                                             |
| `build-linux`           | `node gorfou/scripts/tauri.mjs build --flavor local`                                                                                                                                                                                               | Builds the Linux packages with the local config. Refuses on anything but Linux. Not verified yet.                                                                                                                                                                                                                                                                           |
| `build-win`             | `node gorfou/scripts/tauri.mjs build --flavor local`                                                                                                                                                                                               | Builds the Windows installers with the local config. Refuses on anything but Windows.                                                                                                                                                                                                                                                                                       |
| `run-build-win`         | `build-win`, then starts the built `.exe`                                                                                                                                                                                                          | Builds the Windows installers, then runs the app. Refuses on anything but Windows.                                                                                                                                                                                                                                                                                          |
| `build-mac`             | `node gorfou/scripts/tauri.mjs build --flavor local`                                                                                                                                                                                               | Builds the macOS app and disk image with the local config. Refuses on anything but macOS.                                                                                                                                                                                                                                                                                   |
| `run-build-mac`         | `build-mac`, then `open` on the built app                                                                                                                                                                                                          | Builds the macOS app, then runs it. Refuses on anything but macOS.                                                                                                                                                                                                                                                                                                          |
| `build-android`         | (none)                                                                                                                                                                                                                                             | Always fails: the Android project is not initialized yet, so the target only prints that and exits with an error.                                                                                                                                                                                                                                                           |
| `build-docs`            | `pnpm docs:build` (with `APP_BUILD=local`)                                                                                                                                                                                                         | Builds the documentation site. It fails on a dead internal link.                                                                                                                                                                                                                                                                                                            |
| `run-build-docs`        | `build-docs`, then `pnpm docs:preview`                                                                                                                                                                                                             | Builds the documentation site, then serves the build locally.                                                                                                                                                                                                                                                                                                               |

The `check-rust` step runs before the targets that use Rust (`install`, `icons`, `tests`, `lint`,
`lint-check`, `typecheck`, `run-dev`, `build-system-unpacked` and the build targets). It stops if
`cargo` or `rustc` is missing.

### Everyday use

From the repository root of your application:

```sh
make install                 # once, and after a dependency changes
make run-dev                 # run the app while you work on it
make docs-dev                # or serve the documentation while you write it
make lint                    # before committing: fixes what it can, then checks
make typecheck
make tests
make lint-check              # what the CI checks, without changing a file
make build-system-unpacked   # check that the app builds
make run-build-docs          # build the documentation, then serve it
```

`run-dev`, `docs-dev` and `run-build-docs` keep running until you stop them with Ctrl+C.
`make icons` is needed only after changing the [icons](#application-icons), and
`make template-update VERSION=vX.Y.Z` brings a
[later template version](../gorfou/updating.md).

### Adding your own targets

Write them in the root `Makefile`, below `include gorfou/template.mk`. For instance, a check of
your sample data that `make tests` also runs:

<!-- A make recipe needs its tab. -->
<!-- markdownlint-disable MD010 -->

```make
.PHONY: check-seed

check-seed: ## Check the sample data
	@$(WITH_NODE); node tools/check-seed.mjs

# `make tests` runs check-seed too, before the template's own tests.
tests: check-seed
```

<!-- markdownlint-enable MD010 -->

The recipe line starts with a tab. With this script as `tools/check-seed.mjs`:

```js
console.info('The sample data is valid')
```

`make check-seed` prints `The sample data is valid`, `make help` lists
`check-seed  Check the sample data`, and `make -n tests` shows that `tests` runs it.

## Running the app in development

Use `make run-dev`. It runs `node gorfou/scripts/tauri.mjs dev --flavor dev`, which passes the
application folder's configuration and the dev flavor's. Running `pnpm tauri dev` on its own passes
neither, so it fails: the template's Tauri configuration has no identifier.

## Building the app

- To check that the app packages without creating installers, use `make build-system-unpacked`. It
  is also the build to run when a change could affect packaging.
- To build the installers for your system, use the target for your OS: `make build-linux`,
  `make build-win` or `make build-mac`. Each one refuses to run on another OS, since the native
  toolchains are not cross-compiled here. `make build-linux` has not been verified yet.
- `make build-android` does not work yet.

## Build flavors

The app comes in three flavors. Each one has its own window title and icon, so you can tell a dev
or local build from a release at a glance. The flavor is set by the command you run, not by a
setting in the app.

| Flavor    | Produced by                                                                                              | Window title               | Icon (source SVG)                           |
| --------- | -------------------------------------------------------------------------------------------------------- | -------------------------- | ------------------------------------------- |
| `release` | `node gorfou/scripts/tauri.mjs build` (no flavor overlay), meant for the CI release build                | `%APP_NAME%`               | Light purple (`app/resources/app-icon.svg`) |
| `local`   | `make build-system-unpacked`, `make build-linux`, `make build-win`, `make build-mac`, `make run-build-*` | `%APP_NAME% - Local Build` | Green (`app/resources/app-icon-local.svg`)  |
| `dev`     | `make run-dev`                                                                                           | `%APP_NAME% - DEV`         | Peach (`app/resources/app-icon-dev.svg`)    |

- **The CI's pull request builds** are `local` too: they run the same command as
  `make build-system-unpacked`.
- **Titles** come from `appDisplayName()` in `gorfou/frontend/src/appFlavor.ts`, which adds the flavor's
  suffix to the name in `app.identity.json`. The Rust side sets the window title from the product
  name of the running config, after the identity's optional `emoji` (see
  [Window title](./architecture.md#frontend-and-backend)).
- **Icons** draw the same 🐧 on a background of the flavor's color. `make icons` generates them
  in the application folder's `resources/`, from its `app-icons.toml`: each flavor's SVG, then its
  files in `icons-release/`, `icons-local/` and `icons-dev/`. Change the values file rather than
  these generated files, which are committed (see [Application icons](#application-icons)). The
  `local` and `dev` configs (`app/backend/tauri.local.conf.json` and
  `app/backend/tauri.dev.conf.json`) override the product name and point the bundle icons to their
  folder. The release flavor has no overlay: `app/backend/tauri.app.conf.json` alone.
- **Dev windows look different on purpose.** A window whose title ends in `%APP_NAME% - DEV`, with a peach icon,
  is a development run, not a broken release.
- **Documentation site.** The site mirrors the flavors: `make docs-dev` (`docs:dev`) shows the dev
  title and icon, `make build-docs` and `make run-build-docs` show the local ones, and the CI's
  `docs:build` (without `APP_BUILD=local`) shows the release ones. The favicon is the flavor's SVG,
  and the title comes from `appDisplayName()`. The published site is of the release flavor (see
  [Documentation site](./dev-workflow.md#documentation-site)).

All three flavors share the same data directory. They use the same identifier
(`com.example.gorfou` in `app.identity.json`), so a dev or local build reads and writes the
same app data as a release installed on the same machine.

On Linux, the local and release packages likely share the same binary name (`packageName` in
`app.identity.json`, `%PACKAGE_NAME%`), so they likely cannot be installed side by side. This is an
untested inference.

## Application icons

The three flavors' icons are drawn by `gorfou/tools/icon-generator/`, a command-line tool of its
own (its own crate, outside the repository's Cargo workspace). The icons are the application
folder's, in its `resources/` (`app/resources/` here). To change the text or a color of an icon:

1. Edit `app/resources/app-icons.toml`.
2. Run `make icons`.
3. Commit the files it changed: the SVGs in `app/resources/` and the files in
   `app/resources/icons-<flavor>/`.

Don't edit the generated files by hand. `make icons` does this for each flavor:

1. Runs the utility with `--config app/resources/app-icons.toml`, which writes each flavor's SVG in
   `app/resources/`.
2. Runs `pnpm tauri icon` on the SVG, into a scratch folder under
   `gorfou/tools/icon-generator/target/`. `tauri icon` writes more files than the configs use, and
   writes the entries of `icon.icns` in a random order.
3. Runs `node gorfou/scripts/sort-icns.mjs` on `icon.icns`, which sorts its entries by type, so
   that an unchanged icon gives an unchanged file.
4. Copies `32x32.png`, `128x128.png`, `128x128@2x.png`, `icon.icns` and `icon.ico` into
   `app/resources/icons-<flavor>/`, which the application's Tauri configuration names.

### Values file

`app/resources/app-icons.toml` holds the values the flavors share at its top level, and one
`[flavors.<name>]` table per flavor:

```toml
text = "🚀"

[flavors.release]
output = "app-icon.svg"
background-style = "color: #ca9ee6"
```

| Key                | Where                   | Default                                           | Example                               |
| ------------------ | ----------------------- | ------------------------------------------------- | ------------------------------------- |
| `text`             | Shared or per flavor    | `🚀`                                              | `text = "🛸"`                         |
| `image-style`      | Shared or per flavor    | `color: transparent; border-radius: 25%`          | `image-style = "color: #303446"`      |
| `background`       | Shared or per flavor    | `true` (the text background is drawn)             | `background = false`                  |
| `background-style` | Shared or per flavor    | `color: #ca9ee6; border-radius: 25%; padding: 0`  | `background-style = "color: #a6d189"` |
| `text-style`       | Shared or per flavor    | `color: white; font-weight: bold; padding: 12.5%` | `text-style = "color: #303446"`       |
| `output`           | Required in each flavor | None: the file, relative to the values file       | `output = "app-icon-dev.svg"`         |

The shipped values set `background-style` for each flavor, so the text background is light purple
for release, green for local and peach for dev. A flavor's key replaces the shared one as a whole:
two styles are not merged declaration by declaration. A flavor with `background = false` ignores a
shared `background-style`. A `background-style` of a flavor whose background is disabled (by the
flavor or by the shared `background = false`) is an error, and so is a shared `background-style`
with a shared `background = false`. The whole file is
checked before any icon is written: an unknown key, a missing `output`, two flavors with the same
`output` or an invalid style write nothing.

### Example: your application's icons

In a project set up as `reading-list` (here `reading-list/` is the application folder), with its
dependencies installed, replace `reading-list/resources/app-icons.toml` with:

```toml
text = "📚"

# Light blue for release.
[flavors.release]
output = "app-icon.svg"
background-style = "color: #8caaee"

[flavors.local]
output = "app-icon-local.svg"
background-style = "color: #a6d189"

# A round red tile with letters, to tell a development window apart.
[flavors.dev]
output = "app-icon-dev.svg"
text = "DEV"
background-style = "color: #e78284; border-radius: 50%"
text-style = "color: #303446; font-weight: bold; padding: 12.5%"
```

Then draw them and commit:

```sh
make icons
git add reading-list/resources
git commit -m "feat: new application icons"
```

It rewrites the three SVGs and the files of `icons-release/`, `icons-local/` and `icons-dev/`. The
first run also downloads the [fonts](#fonts) and compiles the utility, so it takes longer. The
`128x128.png` of release, local and dev then look like this:

![Three application icons: a stack of books on a light blue tile, the same on a green tile, and the letters DEV on a round red tile](../guide/images/icons-values-file.png)

### Arguments

Without `--config`, the utility draws one icon from its arguments. Run it with
`cargo run --release --manifest-path gorfou/tools/icon-generator/Cargo.toml -- <arguments>`:

| Argument                   | Default                                                                                                         | Example                                 |
| -------------------------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| `--output <FILE>`          | None: required, unless `--config` is given. The file ends in `.svg` or `.png`.                                  | `--output icon.png`                     |
| `--config <FILE>`          | None. Writes every flavor of the values file. It can't be combined with the arguments below or with `--output`. | `--config app/resources/app-icons.toml` |
| `--image-style <CSS>`      | `color: transparent; border-radius: 25%`                                                                        | `--image-style "color: #303446"`        |
| `--background-style <CSS>` | `color: #ca9ee6; border-radius: 25%; padding: 0`                                                                | `--background-style "color: #a6d189"`   |
| `--no-background`          | The text background is drawn. Conflicts with `--background-style`.                                              | `--no-background`                       |
| `--text <TEXT>`            | `🚀`                                                                                                            | `--text "🛸"`                           |
| `--text-style <CSS>`       | `color: white; font-weight: bold; padding: 12.5%`                                                               | `--text-style "color: #303446"`         |
| `--size <PIXELS>`          | `1024`, from 1 to 16384. Only applies to a PNG; an SVG ignores it with a warning.                               | `--size 512`                            |

The styles are CSS declarations separated by `;`. Each one takes:

- `image-style`: `color` and `border-radius`, for the image layer, which fills the whole icon.
- `background-style`: `color`, `border-radius` and `padding`, for the text background, a tile.
- `text-style`: `color`, `font-weight` (`normal` or `bold`) and `padding`, for the text.

A color takes any CSS notation (`#rrggbb`, `rgb()`, names such as `white`). A length is `0`, a
number of pixels (`8px`) or a percentage of the side of the box it applies to (`12.5%`). Declarations
can be left out, and a property that is repeated or unknown is an error. The text's padding must
leave room for the text: less than half the side of its box.

The utility's `--help` lists these arguments and their defaults.

### How the text is fitted

- The text is one line of characters and emojis. A line break, or a text that is empty or only
  whitespace, is an error.
- Each grapheme cluster (an emoji with its modifiers and joiners counts as one) is drawn by the
  first font that can draw it: Noto Sans for the letters, Noto Color Emoji for the emojis. A cluster
  with U+FE0F (the emoji variation selector) is drawn by Noto Color Emoji when it can. A character
  that neither font has is an error, naming its code point (for example `U+E000`).
- Consecutive clusters drawn by the same font are laid out together. Letters take the text's
  color; emojis keep their own colors.
- The text is scaled so that its ink (the drawn outlines, not the line box) fits in the tile minus
  its padding, by the larger of the ink's width and height, and is centered on the tile.
- Without a text background, the tile is the whole icon.

### Fonts

The utility draws with three files and never reads a system font: Noto Sans v2.015 (Regular and
Bold) and Noto Color Emoji (COLRv1, Unicode 18), all under the SIL Open Font License 1.1.

The repository doesn't carry them. `make icon-fonts` downloads them into
`gorfou/tools/icon-generator/.fonts/` (gitignored) and checks their SHA-256, so every machine
draws the same icons; `make icons` and `make tests` run it first. It needs the network only when a
file is missing or altered. `ICON_FONTS_DIR` points both the download and the utility to another
folder. Their addresses are in `gorfou/scripts/fetch-icon-fonts.mjs`.

### Logs

The utility logs one line per record on the standard error. Its level is `info` by default. Set
`LOG_LEVEL` to change it, to `error`, `warn`, `info`, `debug` or `verbose` (the most detailed,
also written `trace`), for example `LOG_LEVEL=debug make icons`. An unknown name logs a warning and
keeps `info`.

### Known limitations

- **Flags show a grey shading box.** `usvg`, the SVG library the utility draws with, ignores the
  Porter-Duff composite modes that Noto Color Emoji's COLRv1 flags use, so the wavy shape of a flag
  is surrounded by a grey rectangle. The other emojis tested (faces, hands, objects, joined
  sequences) render correctly.
- **An emoji with a faded edge may sit a few pixels off-center.** 🛸 is an example.

## Documentation placeholders

In any page under `docs/en/`, the site replaces the app name, package name and repository placeholders (listed in
`gorfou/vitepress/identityPlaceholders.ts`)
with the values of `app.identity.json` when it is built, code blocks included. Use them instead of
typing those values. `make tests` also runs the tests of the documentation helpers.
