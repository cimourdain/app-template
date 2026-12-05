# 🐧 Gorfou

Gorfou is a starting point for desktop and mobile applications built with Tauri and Vue.

This repository is a **template**: a project generated from it starts from this code and then
renames it to its own identity. To do that, follow [Using this template](#using-this-template).

The template owns `template/` and the `.github/workflows/template-*.yml` workflows, which updates
replace; everything else is yours. See
[Using the template](https://cimourdain.github.io/gorfou/contributing/template.html) for what
you may edit and where your code goes.

## Using this template

The app's name, package name, identifier, description, author and repository are all defined in
one file, `app.identity.json`. The other files that repeat them are generated from it.

Create your repository with GitHub's **Use this template** (or from a copy committed to git), then,
from its root:

1. **Edit `app.identity.json`.** Set each field:
   - `name`: the display name shown to users, e.g. "My App".
   - `emoji`: optional, shown before the name in the window title only, e.g. "🦊". The setup
     removes the template's 🐧: set your own, or leave the field out to title the window with the
     name alone.
   - `packageName`: the package name, in kebab-case, e.g. "my-app". The folder holding the
     application's own code is renamed after it.
   - `identifier`: the reverse-DNS identifier, e.g. `com.example.my-app`.
   - `description`: a short description of the app.
   - `author`: the author's name.
   - `license`: the license identifier, e.g. `MIT`.
   - `repository`: the GitHub repository as `org/repo`. It is written into the address the desktop
     app looks for updates at, and the documentation site reads it for its release links and
     install scripts, so set it to your own repository.

   Leave `appFolder` as it is: the next step handles it.

2. **Run the setup:** `make template-setup`. It needs Node, pnpm on your `PATH` and git, but no
   install step. It renames the application folder, replaces the template's README, backlog,
   decisions, agent rules and contributing pages with starting versions, resets the changelog and
   the version, and records the checksums of the template's files. See
   [Creating a repository](https://cimourdain.github.io/gorfou/contributing/template.html#creating-a-repository)
   for what it changes and when it refuses.
3. **Do the next steps it prints:** install, icons, license holder, update signing key, GitHub
   settings, checks, then commit.

### Updating from the template

To receive a later version of the template, commit your work, then run
`make template-update VERSION=vX.Y.Z`. It replaces the template's files, prints what you must change
by hand and leaves the result for you to review and commit. See
[Updating from the template](https://cimourdain.github.io/gorfou/contributing/template.html#updating-from-the-template).

## Quickstart

Install the [latest release](https://cimourdain.github.io/gorfou/guide/usage/installation.html), or run the app from its source code:
install the
[prerequisites](https://cimourdain.github.io/gorfou/contributing/local-usage.html#prerequisites), then, from the repository
root:

```sh
make install
make run-dev
```

The app currently shows only a starter screen: its pages are not built yet. See the
[Quickstart guide](https://cimourdain.github.io/gorfou/guide/usage/quickstart.html) for what to expect.

## Documentation

The documentation is published at <https://cimourdain.github.io/gorfou/>, from the `main` branch:

- [Installation](https://cimourdain.github.io/gorfou/guide/usage/installation.html)
- [Quickstart](https://cimourdain.github.io/gorfou/guide/usage/quickstart.html)
- [Features](https://cimourdain.github.io/gorfou/guide/features.html)
- [Using the template](https://cimourdain.github.io/gorfou/contributing/template.html)
- [Local usage](https://cimourdain.github.io/gorfou/contributing/local-usage.html)
- [Architecture](https://cimourdain.github.io/gorfou/contributing/architecture.html)
- [Development workflow](https://cimourdain.github.io/gorfou/contributing/dev-workflow.html)
- [Roadmap](https://cimourdain.github.io/gorfou/contributing/roadmap.html)

Its sources are in [docs/en/](./docs/en/); `make docs-dev` browses them locally.

## License

This project is licensed under the MIT License. See [LICENSE.md](./LICENSE.md) for the full text.
