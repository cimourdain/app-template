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

| Target                  | Runs                                                                                                          | What it does                                                                                                                                                                                                        |
| ----------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `help`                  | (lists the targets)                                                                                           | Prints each target with its description.                                                                                                                                                                            |
| `install`               | `pnpm install`                                                                                                | Installs the JavaScript dependencies.                                                                                                                                                                               |
| `tests`                 | `pnpm test` && `pnpm test:scripts` && `cargo test --manifest-path src-tauri/Cargo.toml`                       | Runs the frontend tests (Vitest), the script tests, and the Rust tests.                                                                                                                                             |
| `lint`                  | `pnpm lint` && `pnpm lint:identity` && `pnpm lint:md` && `cargo fmt --check` && `cargo clippy -- -D warnings` | Runs ESLint, the identity sync check, the Markdown lint, the Rust format check and Clippy (warnings are errors). **`pnpm lint` runs `eslint . --fix`, so it rewrites files in place**: review the changes it makes. |
| `lint-check`            | As `lint`, with `pnpm lint:check` (`eslint .`) instead of `pnpm lint`                                         | Runs the same checks as `lint` but rewrites no file, so it fails on what `lint` would silently fix. The CI runs it. ESLint warnings do not fail it.                                                                 |
| `typecheck`             | `pnpm typecheck` && `cargo check --all-targets --manifest-path src-tauri/Cargo.toml`                          | Type checks the frontend, the Node tooling and the documentation with `vue-tsc`, then the Rust code with `cargo check`.                                                                                             |
| `run-dev`               | `pnpm tauri:dev` (`tauri dev --config src-tauri/tauri.dev.conf.json`)                                         | Starts the app in development mode, with hot reload, using the dev config.                                                                                                                                          |
| `docs-dev`              | `pnpm docs:dev`                                                                                               | Serves the documentation site locally with live reload.                                                                                                                                                             |
| `build-system-unpacked` | `pnpm tauri:build:local --no-bundle`                                                                          | Builds the app for your system as an unpacked binary, without creating packages (local config).                                                                                                                     |
| `build-linux`           | `pnpm tauri:build:local`                                                                                      | Builds the Linux packages with the local config. Refuses on anything but Linux. Not verified yet.                                                                                                                   |
| `build-win`             | `pnpm tauri:build:local`                                                                                      | Builds the Windows installers with the local config. Refuses on anything but Windows.                                                                                                                               |
| `run-build-win`         | `build-win`, then starts the built `.exe`                                                                     | Builds the Windows installers, then runs the app. Refuses on anything but Windows.                                                                                                                                  |
| `build-mac`             | `pnpm tauri:build:local`                                                                                      | Builds the macOS app and disk image with the local config. Refuses on anything but macOS.                                                                                                                           |
| `run-build-mac`         | `build-mac`, then `open` on the built app                                                                     | Builds the macOS app, then runs it. Refuses on anything but macOS.                                                                                                                                                  |
| `build-android`         | (none)                                                                                                        | Always fails: the Android project is not initialized yet, so the target only prints that and exits with an error.                                                                                                   |
| `build-docs`            | `pnpm docs:build` (with `APP_BUILD=local`)                                                                    | Builds the documentation site. It fails on a dead internal link.                                                                                                                                                    |
| `run-build-docs`        | `build-docs`, then `pnpm docs:preview`                                                                        | Builds the documentation site, then serves the build locally.                                                                                                                                                       |

The `check-rust` step runs before the targets that use Rust (`install`, `tests`, `lint`,
`lint-check`, `typecheck`, `run-dev`, `build-system-unpacked` and the build targets). It stops if
`cargo` or `rustc` is missing.

## Running the app in development

Use `make run-dev`. Running `pnpm tauri dev` on its own does not pass the dev config: it uses the
default Tauri config, which carries the release identity (name and identifier). `make run-dev`
passes the dev config.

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

| Flavor    | Produced by                                                                                              | Window title                 | Icon (source SVG)                      |
| --------- | -------------------------------------------------------------------------------------------------------- | ---------------------------- | -------------------------------------- |
| `release` | The plain `pnpm tauri build` (no config overlay), meant for the CI release build                         | `App Template`               | Blue (`resources/app-icon.svg`)        |
| `local`   | `make build-system-unpacked`, `make build-linux`, `make build-win`, `make build-mac`, `make run-build-*` | `App Template - Local Build` | Green (`resources/app-icon-local.svg`) |
| `dev`     | `make run-dev`                                                                                           | `App Template - DEV`         | Peach (`resources/app-icon-dev.svg`)   |

- **The CI's pull request builds** are `local` too: they run the same command as
  `make build-system-unpacked`.
- **Titles** come from `appDisplayName()` in `src/shared/appFlavor.ts`, which adds the flavor's
  suffix to the name in `app.identity.json`. The Rust side sets the window title from the product
  name of the running config.
- **Icons** are generated per flavor into `src-tauri/icons-release`, `src-tauri/icons-local` and
  `src-tauri/icons-dev`. The `local` and `dev` configs (`src-tauri/tauri.local.conf.json` and
  `src-tauri/tauri.dev.conf.json`) override the product name and point the bundle icons to their
  folder. The release config has no overlay.
- **Dev windows look different on purpose.** A window titled `App Template - DEV` with a peach icon
  is a development run, not a broken release.
- **Documentation site.** The site mirrors the flavors: `make docs-dev` (`docs:dev`) shows the dev
  title and icon, `make build-docs` and `make run-build-docs` show the local ones, and the CI's
  `docs:build` (without `APP_BUILD=local`) shows the release ones. The favicon is the flavor's SVG,
  and the title comes from `appDisplayName()`. The published site is of the release flavor (see
  [Documentation site](./dev-workflow.md#documentation-site)).

All three flavors share the same data directory. They use the same identifier
(`com.example.app-template` in `app.identity.json`), so a dev or local build reads and writes the
same app data as a release installed on the same machine.

On Linux, the local and release packages likely share the same binary name (`packageName` in
`app.identity.json`, `app-template`), so they likely cannot be installed side by side. This is an
untested inference.

## Documentation placeholders

In any page under `docs/en/`, the site replaces the app name, package name and repository placeholders (listed in
`docs/.vitepress/identityPlaceholders.ts`)
with the values of `app.identity.json` when it is built, code blocks included. Use them instead of
typing those values. `make tests` also runs the tests of the documentation helpers.
