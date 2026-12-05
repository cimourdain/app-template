# Application architecture

The app is a [Tauri](https://tauri.app/) 2 application. This page describes what the code does
today. Anything marked **planned** does not exist yet: it is described in the backlog,
[TODO.md](https://github.com/%REPOSITORY%/blob/main/TODO.md), and the reasons behind it
in [DECISIONS.md](https://github.com/%REPOSITORY%/blob/main/DECISIONS.md).

## Frontend and backend

| Side     | Code         | Runs as                         | Role                                 |
| -------- | ------------ | ------------------------------- | ------------------------------------ |
| Frontend | `src/`       | Web page in the system webview  | Vue 3 (Composition API), TypeScript  |
| Backend  | `src-tauri/` | Native Rust process, with Tauri | Creates the window, answers commands |

The two sides don't share memory. The frontend asks the backend for something through Tauri's
inter-process communication (IPC).

- **Frontend.** `index.html` loads `src/main.ts`, which mounts `src/App.vue`, today the only screen.
  Vite bundles it into `dist/`; in development, Tauri loads it from Vite's server on port 1420.
- **Backend.** `src-tauri/src/main.rs` only calls `run()` of the library `app_lib`
  (`src-tauri/src/lib.rs`). `run()` registers the opener plugin, the commands and, on desktop, the
  updater plugin, then creates the window with the product name of the running config as its title.
- **Permissions.** `src-tauri/capabilities/default.json` grants the main window `core:default` and
  `opener:default`; `capabilities/desktop.json` adds `updater:default` on Linux, macOS and Windows.
  No content security policy is set (`csp` is `null` in
  `src-tauri/tauri.conf.json`).
- **Updates.** Desktop builds include `tauri-plugin-updater`, with its JavaScript bindings
  `@tauri-apps/plugin-updater`. No code calls it yet (**planned**, Story ABT). Its public key and
  the update manifest's address are under `plugins.updater` in `src-tauri/tauri.conf.json`; see
  [Desktop auto-update signing](./dev-workflow.md#desktop-auto-update-signing).
- **Identity.** The app's names, identifier, description, author, license and repository are defined
  in `app.identity.json`. `template/scripts/sync-identity.mjs` copies the values that the package
  and Tauri files must repeat, and points the README's documentation links at the repository's
  GitHub Pages site. `src/shared/appFlavor.ts` adds the build flavor's suffix to the display name
  (see [Build flavors](./local-usage.md#build-flavors)).
- **Icons.** `template/tools/icon-generator/` is a command-line crate of its own, with its own
  `Cargo.lock`, outside the app's Cargo workspace and not part of the app's build. It draws the
  three flavors' SVGs from `resources/app-icons.toml`, and `make icons` then writes the
  `src-tauri/icons-<flavor>/` files with `tauri icon`. Its modules: `config` (the values file),
  `style` (the CSS parser), `text` (the layout and fitting), `fonts` (the downloaded fonts), `draw`
  (the drawing and encoding), `logger`, and `main.rs` (the arguments). See
  [Application icons](./local-usage.md#application-icons).

## Template folder

`template/` holds the tooling that belongs to the template rather than to the application. A
repository created from the template doesn't edit it: the template update, **planned** (Story TUP),
replaces it.

| Path                             | Holds                                                               |
| -------------------------------- | ------------------------------------------------------------------- |
| `template/template.json`         | The template's GitHub repository (`repository`) and tag (`version`) |
| `template/template.mk`           | The [make targets](./local-usage.md#make-targets)                   |
| `template/scripts/`              | The Node scripts of the build, lint and release, with their tests   |
| `template/tools/icon-generator/` | The [icon generator](./local-usage.md#application-icons)            |
| `template/actions/`              | The composite actions of the [workflows](./dev-workflow.md)         |

The scripts and make targets work on the project that holds `template/`: its `app.identity.json`,
`resources/`, `src-tauri/` and other files stay at the root, and belong to the repository. The root
`Makefile` only includes `template/template.mk`, followed by the repository's own targets.

## Tauri commands

A command is a Rust function the frontend can call by name.

1. **Declare it** in `src-tauri/src/lib.rs`: a function with the `#[tauri::command]` attribute.
2. **Register it** in the same file, in `tauri::generate_handler![...]`, passed to
   `invoke_handler`. A command that is not registered can't be called.
3. **Call it** from the frontend with `invoke` from `@tauri-apps/api/core`, giving the command's name
   and an object holding its arguments by name. `invoke` returns a promise of the result.

The only command today is `greet`, the starting screen's example:

```rust
#[tauri::command]
fn greet(name: &str) -> String
```

```ts
greetMsg.value = await invoke('greet', { name: name.value })
```

Frontend tests run without the Tauri bridge, so they mock `invoke` (see `src/App.test.ts`).

**Planned:** a `list_elements` command returning the List page's elements, with a typed wrapper on
the frontend (Story LST). It will be the extension point a project generated from the template
replaces with its own logic.

## Persisted data

**Today the app's own code persists nothing:** no settings file, no database.

The following is **planned**:

- Settings, presets and custom themes are plain JSON files in the app's data directory, not a
  database. All build flavors share that directory, since they share the identifier.

  | Data                                      | File                                   | Story |
  | ----------------------------------------- | -------------------------------------- | ----- |
  | List presets                              | `presets.json`                         | LPR   |
  | Active theme                              | `theme.json` or a general settings key | THM   |
  | Custom themes                             | `custom-themes.json`                   | THM   |
  | Password marker (never the password)      | for example `security.json`            | CPP   |
  | Background task schedules and run history | not named yet                          | BGT   |
  | Logs                                      | not named yet                          | LOG   |

- A single Rust module, `AppStorage`, will be the only way to read and write the persisted data
  (Story CPP). Once a user sets an optional password, it will encrypt that data at rest. There will
  be no password recovery. The password marker file stays unencrypted, and exported files are plain
  JSON.
- The user will be able to move the data directory to another folder (Story CPP).

## Code patterns

### Tooling

`make lint` and `make typecheck` run these checks (see [Make targets](./local-usage.md#make-targets)).

**TypeScript and Vue** (`eslint.config.mjs`):

- ESLint covers the JavaScript, TypeScript and Vue files, with the recommended rules of
  typescript-eslint and the Vue 3 recommended rules of `eslint-plugin-vue`. It skips `src-tauri/`,
  `node_modules`, `dist` and the documentation cache.
- No explicit `any`, no unused variables or expressions, no `{}` type, no `require()` imports, no
  `@ts-ignore`. TypeScript files use `const` or `let`, never `var`.
- Component names have several words (`App` is the exception). A `v-for` has a `key` and is not put
  on the same element as a `v-if`. A component never changes its props, and a computed property has
  no side effect.
- The Vue style rules, such as the order of blocks and attributes, typed props with defaults,
  declared emits and no `v-html`, are warnings: fix them too, although they don't fail the lint.
- `make lint` runs ESLint with `--fix`, so it rewrites files. The CI runs `make lint-check`, which
  fails instead.
- The source tsconfig (`tsconfig.json`) and the documentation one (`docs/tsconfig.json`) are strict
  and reject unused locals and parameters.

**Formatting** (`.prettierrc.yaml`): single quotes, no semicolons, lines of 100 characters at most,
no trailing commas. ESLint leaves formatting to Prettier, and no `make` target runs Prettier: run
`pnpm exec prettier --write <files>` on what you change. Some files from the initial Tauri scaffold
don't follow this style yet.

**Rust** (`rustfmt.toml`, `rust-toolchain.toml`):

- The toolchain is pinned to Rust 1.100.1, with `rustfmt` and `clippy`.
- These rules apply to the app's crate (`src-tauri/`) and to the icon generator's
  (`template/tools/icon-generator/`), a command-line tool of its own, with its own `Cargo.lock`,
  that is not part of the app.
- `rustfmt` formats for edition 2021, with lines of 100 characters at most and Unix line endings.
  `make lint` fails on unformatted code.
- Clippy runs on every target, tests included, with its default lints. Every warning is an error.

**Markdown** (`.markdownlint-cli2.jsonc`): markdownlint's default rules, except those on line length,
a first-line heading and the two table rules MD055 and MD056. `CHANGELOG.md` and generated folders
are skipped.

### Rules for all code

These rules come from
[AGENTS.md](https://github.com/%REPOSITORY%/blob/main/AGENTS.md) and apply to people and
coding agents alike. Parts of the initial scaffold don't meet them yet.

- **Best practices.** Rust follows the API guidelines, handles errors with `Result`, uses no
  `unwrap` or `expect` on failures that can happen at runtime, and is Clippy clean. TypeScript is
  strictly typed, uses no `any`, handles errors and is ESLint clean.
- **File docstrings.** Every code file, tests and scripts included, starts with its purpose, content
  and exports: `//!` in Rust, a `/** ... */` block in TypeScript and JavaScript, the same block at
  the top of `<script>` in a Vue component.
- **Function docstrings.** Every function documents its purpose, arguments, return value, errors and
  at least one example: `///` in Rust, TSDoc with `@param`, `@returns` and `@example` in TypeScript.
- **Logs.** Every step the code performs is logged at a fitting level (`error`, `warn`, `info` for
  what the user did or the app achieved, `debug` and `verbose` for the detail). Never log a
  password, a secret or the content of the user's data. The application's logger is **planned**
  (Story LLM).
- **Identity.** Read the app's names and identifier from `app.identity.json` or what is generated
  from it. Never type them a second time.
- **Colors.** Components read colors from theme variables only. The variables are **planned** (see
  [Theme tokens](#theme-tokens)).
- **Tests.** Every change is tested: Vitest for the frontend (`src/**/*.test.ts`), `cargo test` for
  the backend, and Node's test runner for the scripts and make targets
  (`template/scripts/*.test.mjs`).

## Theme tokens

**Planned, not yet available.** There are no theme variables today: the starting screen writes its
colors directly in `src/App.vue`. A first set of CSS custom properties comes with the application
layout (Story NAV), and Story THM completes it and lists every token here. The default theme will be
Catppuccin Frappé.
