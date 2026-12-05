# Application architecture

The app is a [Tauri](https://tauri.app/) 2 application. The structure comes from the template, which
documents it in its [architecture page]({{TEMPLATE_DOCS}}contributing/architecture.html). This page
describes what is this project's own.

- `{{APP_FOLDER}}/` (project): what is specific to the application, its Tauri configuration,
  capabilities and icons included.
- `Cargo.toml`, `Cargo.lock` (project): the Cargo workspace of the template's crates and the
  application's.
- `gorfou/frontend/`, `gorfou/backend/host/` (template): they start the application. See the
  [README of `gorfou/backend/host/`](https://github.com/%REPOSITORY%/blob/main/gorfou/backend/host/README.md).
- `docs/` (project): this documentation.
- `gorfou/` (template): its tooling and shared code. Don't edit it.
- `.github/workflows/template-*.yml` (template): its workflows. Don't edit them.

[Using the template](./template.md) says how to customize and update the project.

## Application folder

`{{APP_FOLDER}}/frontend/` is the package `@application/frontend`: the pages and settings sections
the application adds, hides or replaces. `{{APP_FOLDER}}/backend/` is the Tauri plugin
`application`: its commands and their permissions. Today they hold the starter screen and its
`greet` command. See
[Application folder]({{TEMPLATE_DOCS}}contributing/architecture.html#application-folder),
[Extension points]({{TEMPLATE_DOCS}}contributing/architecture.html#extension-points) and
[Tauri commands]({{TEMPLATE_DOCS}}contributing/architecture.html#tauri-commands), where `app/` is the
template repository's name for this folder. For examples, see
[Pages and settings sections]({{TEMPLATE_DOCS}}gorfou/pages.html) and
[Backend commands]({{TEMPLATE_DOCS}}gorfou/backend.html).

## Persisted data

The application persists nothing of its own yet.

## Code patterns

The code follows the template's
[code patterns]({{TEMPLATE_DOCS}}contributing/architecture.html#code-patterns) and the rules of
[AGENTS.md](https://github.com/%REPOSITORY%/blob/main/AGENTS.md).

## Theme tokens

The application defines no theme variable of its own. See the template's
[theme tokens]({{TEMPLATE_DOCS}}contributing/architecture.html#theme-tokens).
