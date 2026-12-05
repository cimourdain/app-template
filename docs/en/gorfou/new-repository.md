# Creating a repository

Once:

1. Create your repository with GitHub's **Use this template**, or from a copy committed to git.
2. Edit `app.identity.json`: the app's names, identifier, description, author, license and GitHub
   repository (see [the identity's fields](#the-identitys-fields)). Leave `appFolder` as it is: the
   setup handles it.
3. From the repository root, run:

   ```sh
   make template-setup
   ```

   It runs `gorfou/scripts/template-setup.mjs`, which needs only Node and git (the make target
   also checks that pnpm is on your `PATH`), no `make install`, and commits nothing.

4. Do the next steps it prints: [Starting a new project](./new-project.md) goes through them.

## The identity's fields

The app's name, package name, identifier, description, author and repository are all defined in
one file, `app.identity.json`. The other files that repeat them are generated from it.

| Field         | What to set                                                                                                                                                                                                               |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`        | The display name shown to users, e.g. "My App"                                                                                                                                                                            |
| `emoji`       | Optional, shown before the name in the window title only, e.g. "🦊". The setup removes the template's 🐧: set your own, or leave the field out to title the window with the name alone                                    |
| `packageName` | The package name, in kebab-case, e.g. "my-app". The folder holding the application's own code is renamed after it                                                                                                         |
| `identifier`  | The reverse-DNS identifier, e.g. `com.example.my-app`                                                                                                                                                                     |
| `description` | A short description of the app                                                                                                                                                                                            |
| `author`      | The author's name                                                                                                                                                                                                         |
| `license`     | The license identifier, e.g. `MIT`                                                                                                                                                                                        |
| `repository`  | The GitHub repository as `org/repo`. It is written into the address the desktop app looks for updates at, and the documentation site reads it for its release links and install scripts, so set it to your own repository |

## Example: setting up a project

Setting up a project named Reading List, from a local clone of the template in `../gorfou`:

```sh
git clone ../gorfou reading-list
cd reading-list
```

Edit `app.identity.json`, with your own values:

```json
{
  "name": "Reading List",
  "emoji": "📚",
  "packageName": "reading-list",
  "appFolder": "app",
  "identifier": "com.example.reading-list",
  "description": "Keep track of the books to read.",
  "author": "Jane Doe",
  "license": "MIT",
  "repository": "jane-doe/reading-list"
}
```

Then set the project up, install and commit:

```sh
make template-setup
make install
git add -A
git commit -m "chore: set up reading-list"
```

The setup renames `app/` to `reading-list/`, records `gorfou/checksums.json` and prints the next
steps. Running `make template-setup` again is [refused](#when-the-setup-refuses), with
`this project is already set up (gorfou/checksums.json exists)`.

## What the setup changes

- **Application folder.** It renames it after `packageName` (setting `appFolder` to it when the file
  has that field), and the identity sync writes the new path into the root `Cargo.toml` and the
  folder's icon paths into its `backend/tauri.*.conf.json`.
- **Starting versions.** Each file of `gorfou/starter/` replaces the one at the same path from the
  root: `README.md`, `AGENTS.md`, `TODO.md` (the backlog's conventions, with no Story nor question),
  `DECISIONS.md`, the documentation's index, the Usage introduction, features, quickstart and Home
  pages, and the contributing pages, which link to this documentation for the template, the tooling
  and the releases. The other pages stay.
- **Gorfou documentation.** This section is about the template, so your application's documentation
  has only Usage and Contributing: the setup removes `docs/en/gorfou/`, pages and images, and from
  `docs/.vitepress/config.mts` what is between the `// gorfou-section:start` and
  `// gorfou-section:end` comments, its menu and sidebar. Your pages link to this documentation, as
  published, and a [template update](./updating.md) brings none of it back.
- **Emoji.** It removes the `emoji` field of `app.identity.json` when it still is the template's
  🐧. Another emoji, shown before the name in the window title, is kept.
- **History.** `CHANGELOG.md` is emptied, and the release manifest and the app's version are set to
  `0.0.0`. The entry of `.release/release-please.app.json` that records the template's releases is
  removed, and the file when nothing else is in it.
- **Identity and checksums.** It runs `gorfou/scripts/sync-identity.mjs`, then records the
  [checksums](./updating.md#checksums) of the template's files.

It leaves `LICENSE.md`, the icons and the updater's public key for you: it can't tell whether the
key is yours. Among the next steps it prints, `make install` updates the application folder's path
in `pnpm-lock.yaml`: commit it, as the CI installs with a frozen lock file. `Cargo.lock` names no
folder and no application, so the setup leaves it unchanged.

## When the setup refuses

It changes nothing when:

- the project is not a git working tree with a commit;
- it is the template's own repository: `repository` in `app.identity.json` still names the one of
  `gorfou/template.json`;
- it is already set up: `gorfou/checksums.json` exists, so running it twice can't replace your
  files;
- anything but `app.identity.json` has an uncommitted change, or an untracked file is where it
  writes or deletes;
- `docs/.vitepress/config.mts` links to `/gorfou/` outside the `gorfou-section` comments: put those
  entries between them, or remove them;
- the identity is invalid, `packageName` can't name the folder (such as `docs`), or a folder of that
  name is in the way.

If a later step fails, it puts everything back, what it deleted included. If it is killed, or you change your mind before
committing, `git restore -- . ':(exclude)app.identity.json'` restores the tracked files, and
`git status` lists the untracked ones to remove: the renamed folder and `gorfou/checksums.json`.
