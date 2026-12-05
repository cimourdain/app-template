# Customizing

Add to the template from your own files:

| To                                               | Change                                                                                               |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| Add, hide or replace a page or settings section  | The application folder's `frontend/src/customization.ts` ([how](./pages.md))                         |
| Add backend code and commands                    | The application folder's `backend/` ([how](./backend.md#tauri-commands))                             |
| Add a Rust dependency to the backend             | The application folder's `backend/Cargo.toml` ([how](./backend.md#backend-dependencies))             |
| Grant a permission to a window                   | A file of the application folder's `backend/capabilities/` ([how](./backend.md#capabilities))        |
| Change a Tauri setting, such as the window       | The application folder's `backend/tauri.app.conf.json` ([how](./tauri.md#tauri-configuration))       |
| Change the names, identifier or repository       | `app.identity.json`, then `node gorfou/scripts/sync-identity.mjs`                                    |
| Change the icons                                 | The application folder's `resources/app-icons.toml`, then `make icons` ([how](./icons.md))           |
| Change the lint, type check, build or site rules | The tool's [configuration file](./configuration.md)                                                  |
| Add a make target                                | The root `Makefile` ([how](./make.md#adding-your-own-targets))                                       |
| Add a Rust crate of your own                     | `members` of the root `Cargo.toml`: the checks and tests then cover it                               |
| Add a workflow job                               | `ci.yml`, `release.yml` or `docs.yml` ([how](./workflows.md#adding-jobs)), or a workflow of your own |
| Change the release settings                      | `.release/release-please.app.json` ([how](./workflows.md#release-configuration))                     |
| Write documentation, change its menus            | `docs/en/` and `docs/.vitepress/config.mts`                                                          |

The template's pages and sections are changed by identifier, so that an update can change what they
show without touching your files. To change a template behaviour that none of these allows, ask for
it in the template rather than editing `gorfou/`.

**A third-party Tauri plugin** that the frontend calls can't be added from your files yet: Tauri's
build reads the permissions of the Tauri project's direct dependencies only, and that project
(`gorfou/backend/host/`) is the template's. The template brings the plugins it needs (today the
opener and the updater). A plugin used only from Rust can be a dependency of the application
folder's crate, which registers it, as long as no capability grants its permissions.
