# Ownership

| Files                              | Owner      | A template update                  |
| ---------------------------------- | ---------- | ---------------------------------- |
| `gorfou/`                          | Template   | Replaces it                        |
| `.github/workflows/template-*.yml` | Template   | Replaces them                      |
| Everything else                    | Repository | Only rewrites the generated values |

**Don't edit a template file** in a repository created from the template, and don't add one there:
an update replaces them, and the lint fails on a difference (see [Checksums](./updating.md#checksums)). A fix to
template code is made in the template, then received by an update. Don't name a workflow of your own
`template-*.yml` either: an update would delete it.

What is yours includes:

- the [application folder](../contributing/architecture.md#application-folder): what makes your application its
  own, its frontend, backend, Tauri configuration, capabilities and `resources/` (the icons). A
  template update never writes it. The template's Tauri project, `gorfou/backend/host/`, builds
  the application from it: its
  [README](https://github.com/%REPOSITORY%/blob/main/gorfou/backend/host/README.md) explains how.
- the root `Cargo.toml`, the Cargo workspace of the template's crates and of yours, and its
  `Cargo.lock`, which changes when you add a Rust dependency.
- `app.identity.json`, `docs/`, the README and the other files of the root.
- the [configuration files](../contributing/architecture.md#configuration) of the tools, the root `Makefile` and
  `package.json`, the callers of the template's [workflows](../contributing/dev-workflow.md#workflow-files) and
  your release settings.

Some of your files are written for you, so don't edit these by hand:

| What                                                                                                                                                      | Written by                                    |
| --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| The identity's values in `package.json`, the root `Cargo.toml`, the application folder's `backend/tauri.*.conf.json` and the README's documentation links | `node gorfou/scripts/sync-identity.mjs`       |
| `.release/release-please-config.json`                                                                                                                     | The same script                               |
| The application folder's `resources/icons-<flavor>/` and `resources/app-icon*.svg`                                                                        | `make icons`                                  |
| `gorfou/checksums.json`, which each repository records for itself                                                                                         | `make template-setup`, `make template-update` |
| The version, `CHANGELOG.md` and the release manifest                                                                                                      | release-please                                |
