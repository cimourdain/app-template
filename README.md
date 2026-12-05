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
   - `repository`: the GitHub repository as `org/repo`. This field is only informative: the
     sync script does not copy it anywhere.
2. **Run the sync script:** `node scripts/sync-identity.mjs`. It needs only Node, no install step.
   It writes the values into `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`.
   To check without writing anything, run `node scripts/sync-identity.mjs --check`. It exits with an
   error if any generated field is out of sync.
3. **Replace the icons.** The icon sources are in `resources/`: `app-icon.svg` (release),
   `app-icon-local.svg` (local) and `app-icon-dev.svg` (dev). Render each one into its flavor's
   icon folder with `pnpm tauri icon <svg> -o src-tauri/icons-<flavor>`, for example
   `pnpm tauri icon resources/app-icon.svg -o src-tauri/icons-release`. The command writes more
   files than the five the configs use (`32x32.png`, `128x128.png`, `128x128@2x.png`, `icon.icns`
   and `icon.ico`), so keep only those five.
4. **Update the Rust lock file:** run `cargo check` in `src-tauri/`, so `Cargo.lock` takes the new
   package name.
5. **Commit** your changes.

## Quickstart

Quickstart instructions will be added here once the documentation is in place.

## Documentation

The documentation will be published here later; its links will be added once it exists.

## License

This project is licensed under the MIT License. See [LICENSE.md](./LICENSE.md) for the full text.
