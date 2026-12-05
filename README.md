# App Template

A starting point for desktop and mobile applications built with Tauri and Vue.

This repository is a **template**: a project generated from it starts from this code and then
renames it to its own identity. To do that, follow [Using this template](#using-this-template).

## Using this template

The app's name, package name, identifier, description, author and repository are all defined in
one file, `app.identity.json`. The other files that repeat them are generated from it.

1. **Edit `app.identity.json`.** Set each field:
   - `name`: the display name shown to users, e.g. "My App".
   - `packageName`: the package name, in kebab-case, e.g. "my-app".
   - `identifier`: the reverse-DNS identifier, e.g. `com.example.my-app`.
   - `description`: a short description of the app.
   - `author`: the author's name.
   - `license`: the license identifier, e.g. `MIT`.
   - `repository`: the GitHub repository as `org/repo`. The sync script writes it into the address
     the desktop app looks for updates at, and the documentation site reads it for its release links
     and install scripts, so set it to your own repository.
2. **Run the sync script:** `node scripts/sync-identity.mjs`. It needs only Node, no install step.
   It writes the values into `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`,
   the flavor overlays `src-tauri/tauri.dev.conf.json` and `src-tauri/tauri.local.conf.json`, and the
   release-please package name in `.release/release-please-config.json`. The update address goes
   into `src-tauri/tauri.conf.json` too.
   To check without writing anything, run `node scripts/sync-identity.mjs --check`. It exits with an
   error if any generated field is out of sync. The documentation needs no sync: its pages write
   `%APP_NAME%`, `%PACKAGE_NAME%` and `%REPOSITORY%`, which are replaced when the site is built.
3. **Replace the icons.** The icon sources are in `resources/`: `app-icon.svg` (release),
   `app-icon-local.svg` (local) and `app-icon-dev.svg` (dev). Render each one into its flavor's
   icon folder with `pnpm tauri icon <svg> -o src-tauri/icons-<flavor>`, for example
   `pnpm tauri icon resources/app-icon.svg -o src-tauri/icons-release`. The command writes more
   files than the five the configs use (`32x32.png`, `128x128.png`, `128x128@2x.png`, `icon.icns`
   and `icon.ico`), so keep only those five.
4. **Update the Rust lock file:** run `cargo check` in `src-tauri/`, so `Cargo.lock` takes the new
   package name.
5. **Use your own update signing key.** Set `plugins.updater.pubkey` in
   `src-tauri/tauri.conf.json` to your public key, or back to
   `REPLACE_WITH_TAURI_UPDATER_PUBLIC_KEY` if you don't publish updates yet. See
   [Desktop auto-update signing](./docs/en/contributing/dev-workflow.md#desktop-auto-update-signing).
6. **Commit** your changes.

## Quickstart

No release has been published yet, so run the app from its source code. Install the
[prerequisites](./docs/en/contributing/local-usage.md#prerequisites), then, from the repository
root:

```sh
make install
make run-dev
```

The app currently shows only a starter screen: its pages are not built yet. See the
[Quickstart guide](./docs/en/guide/usage/quickstart.md) for what to expect, and the
[Installation guide](./docs/en/guide/usage/installation.md) for how releases are meant to be
installed.

## Documentation

The documentation site is not published yet. Read its pages here, or run `make docs-dev` to browse
it locally (on GitHub, placeholders such as `%APP_NAME%` show unreplaced):

- [Installation](./docs/en/guide/usage/installation.md)
- [Quickstart](./docs/en/guide/usage/quickstart.md)
- [Features](./docs/en/guide/features.md)
- [Local usage](./docs/en/contributing/local-usage.md)
- [Architecture](./docs/en/contributing/architecture.md)
- [Development workflow](./docs/en/contributing/dev-workflow.md)
- [Roadmap](./docs/en/contributing/roadmap.md)

## License

This project is licensed under the MIT License. See [LICENSE.md](./LICENSE.md) for the full text.
