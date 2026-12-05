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
2. **Run the sync script:** `node template/scripts/sync-identity.mjs`. It needs only Node, no install step.
   It writes the README's links to the documentation site, and the values into `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`,
   the flavor overlays `src-tauri/tauri.dev.conf.json` and `src-tauri/tauri.local.conf.json`, and the
   release-please package name in `.release/release-please-config.json`. The update address goes
   into `src-tauri/tauri.conf.json` too.
   To check without writing anything, run `node template/scripts/sync-identity.mjs --check`. It exits with an
   error if any generated field is out of sync. The documentation needs no sync: its pages write
   `%APP_NAME%`, `%PACKAGE_NAME%` and `%REPOSITORY%`, which are replaced when the site is built.
3. **Replace the icons.** Edit `resources/app-icons.toml` (the text and each flavor's colors, see
   [Application icons](https://cimourdain.github.io/app-template/contributing/local-usage.html#application-icons)), run `make icons`,
   and commit the regenerated files.
4. **Update the Rust lock file:** run `cargo check` in `src-tauri/`, so `Cargo.lock` takes the new
   package name.
5. **Use your own update signing key.** Set `plugins.updater.pubkey` in
   `src-tauri/tauri.conf.json` to your public key, or back to
   `REPLACE_WITH_TAURI_UPDATER_PUBLIC_KEY` if you don't publish updates yet. See
   [Desktop auto-update signing](https://cimourdain.github.io/app-template/contributing/dev-workflow.html#desktop-auto-update-signing).
6. **Enable GitHub Pages** to publish the documentation: Settings → Pages → Source →
   **GitHub Actions**. Until then, the `Documentation` workflow fails on each push to `main`.
7. **Commit** your changes.

## Quickstart

Install the [latest release](https://cimourdain.github.io/app-template/guide/usage/installation.html), or run the app from its source code:
install the
[prerequisites](https://cimourdain.github.io/app-template/contributing/local-usage.html#prerequisites), then, from the repository
root:

```sh
make install
make run-dev
```

The app currently shows only a starter screen: its pages are not built yet. See the
[Quickstart guide](https://cimourdain.github.io/app-template/guide/usage/quickstart.html) for what to expect.

## Documentation

The documentation is published at <https://cimourdain.github.io/app-template/>, from the `main` branch:

- [Installation](https://cimourdain.github.io/app-template/guide/usage/installation.html)
- [Quickstart](https://cimourdain.github.io/app-template/guide/usage/quickstart.html)
- [Features](https://cimourdain.github.io/app-template/guide/features.html)
- [Local usage](https://cimourdain.github.io/app-template/contributing/local-usage.html)
- [Architecture](https://cimourdain.github.io/app-template/contributing/architecture.html)
- [Development workflow](https://cimourdain.github.io/app-template/contributing/dev-workflow.html)
- [Roadmap](https://cimourdain.github.io/app-template/contributing/roadmap.html)

Its sources are in [docs/en/](./docs/en/); `make docs-dev` browses them locally.

## License

This project is licensed under the MIT License. See [LICENSE.md](./LICENSE.md) for the full text.
