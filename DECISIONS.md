# Decisions

Records the decisions taken for App Template, organised by topic. Each topic holds only its
**current** decision: a decision that replaces an earlier one replaces it here too (the history is
in the git log). Open questions and decisions still to review are in [TODO.md](./TODO.md)
(section 1).

**Rule:** every time a decision answers a question of [TODO.md](./TODO.md), or comes from a direct
user request, it is added to the section of its topic (and removed from the questions of
`TODO.md`). A decision that changes an earlier one rewrites it instead of being added next to it.

## 1. Product scope and platform

- **Purpose** (2026-12-05): this repository is a **template**, not a product. It is meant to be
  used (via GitHub's "Use this template", or a plain clone) as the starting point of a new desktop
  (and mobile) application, already wired with a Tauri + Vue stack, a generic CRUD-like "List"
  page, a Settings section, an About page, local development tooling, a documentation site and a
  release pipeline. Its own backlog ([TODO.md](./TODO.md)) is the work still needed to deliver that
  starting point — it is not where a project created from the template tracks its own features.
- **Tech stack** (2026-12-05): [Tauri](https://github.com/tauri-apps/tauri) 2.x (Rust backend,
  system webview) instead of Electron; Vue 3 (Composition API) + TypeScript for the frontend,
  bundled with Vite; `pnpm` as the package manager (pinned by `packageManager` in `package.json`,
  as in the inspiration projects); Rust's stable toolchain, `rustfmt` and `clippy` for the backend.
- **Toolchain and naming** (2026-12-05): Node 24 or later and Rust 1.100.1. The Rust library is
  named `app_lib`, and the window title is taken from `productName` at startup (`index.html`'s title
  from `app.identity.json` at build), so a rename needs no code change.
- **Packaging** (2026-12-05): Linux, Windows, macOS and Android, all first priority. iOS (for Apple
  App Store distribution) is tracked as a documented roadmap idea (`docs/en/contributing/
  roadmap.md`, written by Story DCS) rather than a Story yet: it needs an Apple developer account
  and its own signing/distribution setup, which this template can't assume; it would follow the
  same shape as Android (Story AND) once a concrete project needs it.
- **Android minimum version** (2026-12-05): the `minSdk` is Tauri's own documented minimum Android
  API level at the time the Android project is initialized (Story AND), for the widest reach. A
  project built from this template can raise it.
- **Template identity** (2026-12-05): the app's display name, package/binary name and identifier
  are defined in exactly **one** place (a small identity module/config read by every other file
  that needs them — package.json, `tauri.conf.json`, the docs site, the README) so that turning
  this template into a real project is a one-file (plus icons) change. That file is
  `app.identity.json`; `template/scripts/sync-identity.mjs` copies its values (the license
  included) into `package.json`, `tauri.conf.json` and `Cargo.toml`, and its `--check` mode fails
  when they differ.
- **Template updates** (2026-12-05): repositories created from the template get its updates through a
  vendored `template/` folder, which a script replaces with a tagged version and they don't edit.
  The update itself is not built yet (Story TUP); the folder holds the tooling: `scripts/`,
  `tools/icon-generator/`, the composite actions in `actions/`, the make targets in `template.mk`
  (included by the root `Makefile`) and `template.json`, the template's repository and release tag.
  `app.identity.json` and `resources/` stay the repository's. The template also owns
  `.github/workflows/template-*.yml`, reusable workflows that the repository's own workflows call;
  the release-please configuration is generated from a template base and the repository's
  additions. For the documentation, the template owns only the TypeScript and VitePress
  configuration, with the `defineConfig` argument extracted so a repository can customize it; the
  pages belong to the repository, and link to the template's published documentation for tooling
  and releases.
- **Template pages** (2026-12-05): a repository created from the template can add its own pages and
  settings sections, and hide or replace any of the template's.
- **Local data format** (2026-12-05): application settings, presets and custom themes are stored as
  **plain JSON files** in the app's data directory (via Tauri's filesystem/path APIs), not a
  database: the template has no inherent data model worth a schema, and JSON keeps the Android
  build free of a native database dependency. A project built from this template that needs a
  database replaces this layer; the import/export format (Story IEX) stays JSON either way.
- **License** (2026-12-05): MIT, the most permissive common choice for a public template others
  build on. `LICENSE.md` names the template's author as copyright holder; a project generated from
  the template updates it.
- **Documentation language** (2026-12-05): English only, under `docs/en/` (as in both inspiration
  projects) — a multi-language docs structure is a later improvement, not a template requirement.
- **Agent model/effort naming** (2026-12-05): TODO.md's `Agent` line uses capability tiers (small/
  fast, capable, most-capable model; low/medium/high effort) rather than a specific vendor's model
  names, so the convention stays usable whichever coding agent a project ends up using.

## 2. Multi-environment identification

- **Three flavors** (2026-12-05), after Grepo: `dev` (`make run-dev`), `local` (`make build-*`
  locally, and the CI's pull request builds) and `release` (built by the release workflow, what end
  users get). Each has its own window title suffix and
  app icon (`release` has none; `dev` and `local` are visually distinct colors), so a developer
  never confuses a dev/local build with a release, and the data directory is still shared between
  all three. The documentation site mirrors it: its own title and favicon depend on how it was
  built (`docs:dev`, local `docs:build`, CI `docs:build`).

- **Flavor mechanics** (2026-12-05): `pnpm tauri:dev` and `pnpm tauri:build:local` add a config
  overlay; `pnpm tauri:build` and a bare `pnpm tauri dev` use the release identity, so developers use
  `make run-dev`. The binary name is the same in every flavor. The documentation site takes the local
  flavor from `APP_BUILD=local`.
- **Documentation placeholders** (2026-12-05): documentation pages take the app name, package name
  and repository from `app.identity.json` through build-time placeholders. The repository is
  `cimourdain/app-template`.
- **Log levels** (2026-12-05): the default level is `verbose` in dev, `debug` in a local build and
  `info` in a release. The `LOG_LEVEL` environment variable overrides it at startup (Story LLM).
- **Code documentation and logging** (2026-12-05): every code file and function has a docstring, and
  code logs each step it performs; the rules are in [AGENTS.md](./AGENTS.md), "Code Best Practices".

- **Icon generation** (2026-12-05): the flavor icons are generated by `template/tools/icon-generator/`, a
  standalone Rust crate (own `Cargo.lock`, no Cargo workspace, name independent of the app's), from
  `resources/app-icons.toml`: one text shared by the flavors ("🚀" by default) and each flavor's
  values; the background color tells them apart: release `#ca9ee6` (light purple, Frappé mauve),
  local `#a6d189` (green), dev `#ef9f76` (peach). `make icons` regenerates the SVGs and the
  `src-tauri/icons-<flavor>/` files.
- **Icon rendering libraries** (2026-12-05): `resvg`/`usvg` 0.50 (text feature only, no system
  fonts), `skrifa` 0.49, `unicode-segmentation`, `clap` 4.6, `toml` 1.x — all build on Rust
  1.100.1. The utility picks the font per grapheme cluster and draws each font run as its own text
  element, because `usvg`'s own fallback breaks on multi-codepoint emojis.
- **Icon fonts are not carried by the repository** (2026-12-05): Noto Sans Regular/Bold and Noto
  Color Emoji COLRv1 (SIL OFL 1.1, about 5.9 MB) are downloaded by `template/scripts/fetch-icon-fonts.mjs`
  from pinned addresses, checked by SHA-256 and cached in a gitignored folder. Same icons on every
  machine; the first `make icons` or `make tests` needs the network. System fonts were rejected, as
  the icons would differ between machines. Known limitation: `usvg` ignores COLRv1 Porter-Duff
  composite modes, so Noto's flags show a grey shading box.
- **Icon output format** (2026-12-05): the committed sources stay `resources/app-icon*.svg`, now
  generated as flattened SVG (text and emojis turned into paths and gradients, no font needed):
  `tauri icon` takes them directly and the documentation favicon keeps inlining them. PNG output
  (`.png` extension, `--size`) exists for other uses.
- **Icon style syntax** (2026-12-05): CSS declarations per layer; image `color`,
  `border-radius`; text background `color`, `border-radius`, `padding`; text `color`,
  `font-weight` (bold by default), `padding` (12.5% by default). The text has no font size: it is
  scaled so that its ink bounds fit the tile minus its padding, and centered on them. Unknown,
  duplicate or invalid declarations fail without writing a file.

- **Icon generation details** (2026-12-05): the utility repairs two losses of `usvg`'s SVG writer
  (duplicate ids, the radial gradient's `fr`) and measures the text's outlines with their clip paths.
  `template/scripts/sort-icns.mjs` sorts the `icon.icns` entries, which `tauri icon` writes in a random order,
  so that regenerating leaves no diff. `tauri icon`'s temporary output stays in the crate's
  gitignored `target/` folder.

## 3. Release and distribution

- **Pull request checks** (2026-12-05): the CI never rewrites files, so it lints with
  `make lint-check` (`make lint` keeps fixing for developers), and it builds the documentation in
  the lint job. Its unpacked builds are `local` flavor, so an artifact is never mistaken for a
  release. Until Story AND wires Android in, its build job is a stub that succeeds and says it
  built nothing.
- **release-please** manages the version and `CHANGELOG.md`, as in both inspiration projects.
  Its GitHub release body is extended with a line linking to the published documentation
  (GitHub Pages) once the release is published, since release-please itself has no notion of that
  link (Story REL).
- **Release packages** (2026-12-05): Linux (AppImage, deb, rpm) and Windows (NSIS and MSI
  installers) for x86_64 only, and one universal macOS disk image for Apple Silicon and Intel.
  Nothing is code signed. Linux packages are built on Ubuntu 24.04, pinned, since they need a glibc
  at least as recent as the build system's. Release builds use no cache, trading build time for
  packages that nothing written by another run can alter. Until Story AND wires Android in, its
  release job is a stub that succeeds and says it attached nothing.
- **Documentation publishing** (2026-12-05): GitHub Pages gets the documentation on every push to
  `main` (`docs.yml`), so it doesn't wait for a release; it can be ahead of the latest one. The README links to the published site, with addresses `sync-identity` writes. The base path comes from `app.identity.json`'s
  `repository` and applies only with `DOCS_PAGES=true`, apart from the flavor, so local builds stay
  at `/`. Custom domains are not handled.
- **First release** (2026-12-05): 1.0.0 was published unsigned, without update files; signing is set
  up for a later release.
- **Release recovery** (2026-12-05): release-please reports a release only in the run that creates
  it, so a re-run of its job takes the release from the `v*` tag on the pushed commit.
- **Desktop auto-update** uses `tauri-plugin-updater` with a static JSON update manifest published
  as a release asset (not an update server), signed with a keypair generated by `tauri signer
  generate`; the private key lives only in the CI secret store. Android has no equivalent
  self-update (Google Play — or a sideloaded APK's own update check — handles it instead); the
  About page hides the install-update action on Android and only offers "See the release".
- **Update signing setup** (2026-12-05): the owner of the repository generates the keypair; the
  template commits the placeholder `REPLACE_WITH_TAURI_UPDATER_PUBLIC_KEY`. Only the release
  workflow creates update bundles (`src-tauri/tauri.updater.conf.json`), and only when the private
  key secret exists and the public key is not the placeholder; otherwise the release succeeds
  without them, so that local builds, pull requests and new projects need no key. The manifest lists
  each package type, so an installation updates with the kind of package it came from; the
  `{os}-{arch}` fallback is the AppImage on Linux and the NSIS installer on Windows.

## 4. Data protection

- **One storage gatekeeper** (2026-12-05): every persisted JSON "slot" the app writes (settings,
  presets, custom themes, background task schedules/history, logs — there is no SQL database in
  this template, see section 1 "Local data format": "database" in a feature request maps to these
  JSON files) goes through a single Rust-side `AppStorage` module (Story CPP), so encryption is
  applied in exactly one place rather than re-implemented per feature.
- **Configuration path relocation** (2026-12-05) follows animonitor's "Data folder" feature: pick
  a new folder, restart to copy the data there, verify the copy, keep the old folder until an
  explicit separate deletion; a folder already holding this app's data is never overwritten.
- **Optional password, no recovery** (2026-12-05): a user may set a password that encrypts every
  `AppStorage` slot at rest (a password-based KDF deriving a key, an authenticated cipher; the
  exact algorithms are Story CPP-03's technical detail, not a product decision) and that the app
  then prompts for on every start. The key is held in memory only for the running session, never
  written to disk. **There is deliberately no recovery mechanism**: losing the password makes the
  encrypted data permanently unrecoverable, which the Settings UI warns about before the password
  is set, not only after. Exported files (Story IEX) are deliberately excluded from this
  encryption, since exporting is explicitly meant to produce a plain, portable, shareable file.

## 5. Themes

- **Included themes** (2026-12-05): twelve, with Catppuccin Frappé as the default: Catppuccin Frappé,
  Latte, Macchiato and Mocha; Nord Snow Storm, Frost and Aurora; Gruvbox Material dark and light;
  Tokyo Night, Tokyo Night Storm and Tokyo Night Light. Snow Storm is a light theme; Frost and
  Aurora are dark themes on Nord's Polar Night backgrounds, accented with the colors of the Nord
  group they are named after.
