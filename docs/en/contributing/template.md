# Using the template

A repository created from this template keeps receiving its later versions, without merge conflicts,
as long as each side stays in its own files. This page says which files are whose, how to
[create a repository](#creating-a-repository), [customize](#customizing) it and
[update](#updating-from-the-template) it, and where the [upgrade notes](#upgrade-notes) are.

## Ownership

| Files                              | Owner      | A template update                  |
| ---------------------------------- | ---------- | ---------------------------------- |
| `gorfou/`                          | Template   | Replaces it                        |
| `.github/workflows/template-*.yml` | Template   | Replaces them                      |
| Everything else                    | Repository | Only rewrites the generated values |

**Don't edit a template file** in a repository created from the template, and don't add one there:
an update replaces them, and the lint fails on a difference (see [Checksums](#checksums)). A fix to
template code is made in the template, then received by an update. Don't name a workflow of your own
`template-*.yml` either: an update would delete it.

What is yours includes:

- the [application folder](./architecture.md#application-folder): what makes your application its
  own, its frontend, backend, Tauri configuration, capabilities and `resources/` (the icons). A
  template update never writes it. The template's Tauri project, `gorfou/backend/host/`, builds
  the application from it: its
  [README](https://github.com/%REPOSITORY%/blob/main/gorfou/backend/host/README.md) explains how.
- the root `Cargo.toml`, the Cargo workspace of the template's crates and of yours, and its
  `Cargo.lock`, which changes when you add a Rust dependency.
- `app.identity.json`, `docs/`, the README and the other files of the root.
- the [configuration files](./architecture.md#configuration) of the tools, the root `Makefile` and
  `package.json`, the callers of the template's [workflows](./dev-workflow.md#workflow-files) and
  your release settings.

Some of your files are written for you, so don't edit these by hand:

| What                                                                                                                                                      | Written by                                    |
| --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| The identity's values in `package.json`, the root `Cargo.toml`, the application folder's `backend/tauri.*.conf.json` and the README's documentation links | `node gorfou/scripts/sync-identity.mjs`       |
| `.release/release-please-config.json`                                                                                                                     | The same script                               |
| The application folder's `resources/icons-<flavor>/` and `resources/app-icon*.svg`                                                                        | `make icons`                                  |
| `gorfou/checksums.json`, which each repository records for itself                                                                                         | `make template-setup`, `make template-update` |
| The version, `CHANGELOG.md` and the release manifest                                                                                                      | release-please                                |

## Creating a repository

Once:

1. Create your repository with GitHub's **Use this template**, or from a copy committed to git.
2. Edit `app.identity.json`: the app's names, identifier, description, author, license and GitHub
   repository (the fields are described in the
   [README](https://github.com/%REPOSITORY%#using-this-template)). Leave `appFolder` as it is: the
   setup handles it.
3. From the repository root, run:

   ```sh
   make template-setup
   ```

   It runs `gorfou/scripts/template-setup.mjs`, which needs only Node and git (the make target
   also checks that pnpm is on your `PATH`), no `make install`, and commits nothing.

4. Do the next steps it prints: install and type check, icons, license holder, update signing key,
   checks, commit, then the GitHub settings.

### Example: setting up a project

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

### What the setup changes

- **Application folder.** It renames it after `packageName` (setting `appFolder` to it when the file
  has that field), and the identity sync writes the new path into the root `Cargo.toml` and the
  folder's icon paths into its `backend/tauri.*.conf.json`.
- **Starting versions.** Each file of `gorfou/starter/` replaces the one at the same path from the
  root: `README.md`, `AGENTS.md`, `TODO.md` (the backlog's conventions, with no Story nor question),
  `DECISIONS.md`, the documentation's index, the quickstart and the contributing pages, which link to
  this documentation for the template, the tooling and the releases. The other pages stay, as does
  the site's configuration.
- **Emoji.** It removes the `emoji` field of `app.identity.json` when it still is the template's
  🐧. Another emoji, shown before the name in the window title, is kept.
- **History.** `CHANGELOG.md` is emptied, and the release manifest and the app's version are set to
  `0.0.0`. The entry of `.release/release-please.app.json` that records the template's releases is
  removed, and the file when nothing else is in it.
- **Identity and checksums.** It runs `gorfou/scripts/sync-identity.mjs`, then records the
  [checksums](#checksums) of the template's files.

It leaves `LICENSE.md`, the icons and the updater's public key for you: it can't tell whether the
key is yours. Among the next steps it prints, `make install` updates the application folder's path
in `pnpm-lock.yaml`: commit it, as the CI installs with a frozen lock file. `Cargo.lock` names no
folder and no application, so the setup leaves it unchanged.

### When the setup refuses

It changes nothing when:

- the project is not a git working tree with a commit;
- it is the template's own repository: `repository` in `app.identity.json` still names the one of
  `gorfou/template.json`;
- it is already set up: `gorfou/checksums.json` exists, so running it twice can't replace your
  files;
- anything but `app.identity.json` has an uncommitted change, or an untracked file is where it
  writes;
- the identity is invalid, `packageName` can't name the folder (such as `docs`), or a folder of that
  name is in the way.

If a later step fails, it puts everything back. If it is killed, or you change your mind before
committing, `git restore -- . ':(exclude)app.identity.json'` restores the tracked files, and
`git status` lists the untracked ones to remove: the renamed folder and `gorfou/checksums.json`.

## Customizing

Add to the template from your own files:

| To                                               | Change                                                                                                                   |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| Add, hide or replace a page or settings section  | The application folder's `frontend/src/customization.ts` ([how](./architecture.md#frontend-pages-and-settings-sections)) |
| Add backend code and commands                    | The application folder's `backend/` ([how](./architecture.md#tauri-commands))                                            |
| Add a Rust dependency to the backend             | The application folder's `backend/Cargo.toml` ([how](./architecture.md#backend-dependencies))                            |
| Grant a permission to a window                   | A file of the application folder's `backend/capabilities/` ([how](./architecture.md#capabilities))                       |
| Change a Tauri setting, such as the window       | The application folder's `backend/tauri.app.conf.json` ([how](./architecture.md#tauri-configuration))                    |
| Change the names, identifier or repository       | `app.identity.json`, then `node gorfou/scripts/sync-identity.mjs`                                                        |
| Change the icons                                 | The application folder's `resources/app-icons.toml`, then `make icons` ([how](./local-usage.md#application-icons))       |
| Change the lint, type check, build or site rules | The tool's [configuration file](./architecture.md#configuration)                                                         |
| Add a make target                                | The root `Makefile` ([how](./local-usage.md#make-targets))                                                               |
| Add a Rust crate of your own                     | `members` of the root `Cargo.toml`: the checks and tests then cover it                                                   |
| Add a workflow job                               | `ci.yml`, `release.yml` or `docs.yml` ([how](./dev-workflow.md#adding-jobs)), or a workflow of your own                  |
| Change the release settings                      | `.release/release-please.app.json` ([how](./dev-workflow.md#release-configuration))                                      |
| Write documentation, change its menus            | `docs/en/` and `docs/.vitepress/config.mts`                                                                              |

The template's pages and sections are changed by identifier, so that an update can change what they
show without touching your files. To change a template behaviour that none of these allows, ask for
it in the template rather than editing `gorfou/`.

**A third-party Tauri plugin** that the frontend calls can't be added from your files yet: Tauri's
build reads the permissions of the Tauri project's direct dependencies only, and that project
(`gorfou/backend/host/`) is the template's. The template brings the plugins it needs (today the
opener and the updater). A plugin used only from Rust can be a dependency of the application
folder's crate, which registers it, as long as no capability grants its permissions.

## Updating from the template

A repository created from the template receives a later version of it with, from its root:

```sh
make template-update VERSION=v1.2.0
```

`VERSION` is a release tag of the template, written `vX.Y.Z`. Run it on your own computer, after
committing your work: GitHub's default Actions token can't push workflow changes. It needs `git`,
Node, pnpm on your `PATH` and the network, and nothing installed by `make install`. In the
template's own repository, whose `app.identity.json` names the repository of
`gorfou/template.json`, it refuses to run.

The version your repository holds is `version` in `gorfou/template.json`, next to the template's
`repository`. It is independent of your app's version.

**Exception: from v1.1.0 to a version with `gorfou/`.** Up to v1.1.0 the template's folder was
`template/`, and the update command of v1.1.0 can't bring a version where it is `gorfou/`: it exits
with code 2 and changes nothing. A repository on v1.1.0 moves to such a version by hand, once, with
the steps of the
[upgrade notes](https://github.com/%REPOSITORY%/blob/main/gorfou/UPGRADE_NOTES.md). The command
described here works again from there.

### Example: updating a project

From the root of your repository, with your work committed, bring the version `v1.2.0`, then check
and commit what changed:

```sh
make template-update VERSION=v1.2.0
make install
make typecheck
make tests
make lint-check
git status
git add -A
git commit -m "chore(template): update to v1.2.0"
```

Use the tag of an existing release, later than yours. To try a template change before it is
released, commit it in a local clone of the template, tag it there with a version no release uses,
and give the clone's path:

```sh
git -C ../gorfou tag v9.9.9
make template-update VERSION=v9.9.9 TEMPLATE_SOURCE=../gorfou
```

The update warns that the tag records another version, then records `v9.9.9` in
`gorfou/template.json`. Don't push such a tag, and don't commit that update to your project:
discard it once you have tried it.

### What an update does

1. It downloads the tag from the GitHub repository named in `gorfou/template.json`.
   `TEMPLATE_SOURCE=<address or path>` takes another git repository, such as a local clone or a fork.
2. It replaces `gorfou/` and `.github/workflows/template-*.yml` with the version's, deleting the
   files the version no longer has, and lists what it added, changed and removed. It writes nothing
   else itself, and never deletes a file outside these. Ignored files of `gorfou/`, such as build
   output and `node_modules`, stay. The
   [application folder](./architecture.md#application-folder) is never written.
3. The received version then prints its [upgrade notes](#upgrade-notes) since the version you had,
   regenerates the generated files (`gorfou/scripts/sync-identity.mjs`) and records the checksums
   of its files.

Nothing is committed. Then:

1. Do what the upgrade notes ask. An update brings no change to your own files, such as a new
   dependency in `package.json` or a new permission in the application folder: the notes say which to make.
2. Run `make install`, as `pnpm-lock.yaml` may need refreshing, and `make typecheck`, which
   refreshes `Cargo.lock` if needed.
3. Run `make tests` and `make lint-check`.
4. Review with `git status` (new files are untracked) and `git diff`, then commit, for instance
   `chore(template): update to v1.2.0`.

### When an update refuses

It changes nothing when:

- the version is not written `vX.Y.Z`, or can't be downloaded;
- a tracked file has an uncommitted change, or a template folder holds an untracked file;
- a template file was edited, removed or added since the checksums were recorded;
- the version predates the update command (v1.0.0 does), or holds a link, a submodule or a path
  that could be written elsewhere;
- your `.gitignore` would ignore a file the version adds;
- a link, a file or a folder of yours is where it must write.

If a step fails after the files were replaced, it puts them back, and the tracked files the
generation changed. A file made outside the template's folders is kept and named. If the command is
killed, or the computer stops, restore with `git restore .`, then remove the untracked files of
`gorfou/` and `.github/workflows/template-*.yml` that `git status` lists.

### Checksums

`gorfou/checksums.json` holds the checksum of each template file. Commit it. `make lint` and
`make lint-check` fail when a template file differs from it, is missing or is not listed:
fix template code in the template, then receive the fix by an update. A project without this file,
as the template's own repository, is not checked. The [setup](#creating-a-repository) records it,
or else the first update, and until then can't detect committed edits, which it replaces.

- Ignored files are left out, and line endings are not compared, so a checkout with CRLF line
  endings passes.
- The files the app's build regenerates in `gorfou/backend/plugin/permissions/` (`autogenerated/`
  and `schemas/`) are not checked. What the build and the tools write elsewhere in `gorfou/`, such
  as `gorfou/backend/host/gen/`, is ignored by `gorfou/.gitignore`, so it is not checked either. With another Tauri version than the template's, a build may rewrite
  them: commit or restore them before an update, which replaces them.
- `make lint` runs `eslint . --fix`, which also covers `gorfou/`: a rule of your own that rewrites
  a template file makes the check fail. Limit such rules to your own folders.

## Upgrade notes

`gorfou/UPGRADE_NOTES.md` tells what a repository must change by hand: its own files and GitHub
settings. It has one `## vX.Y.Z` section per version, newest first, under `## Unreleased` for the
changes no release holds yet. An update prints the sections after your version, up to the one
received. After an update, the file is in your repository; the
[latest one](https://github.com/%REPOSITORY%/blob/main/gorfou/UPGRADE_NOTES.md) is on GitHub.

### Naming the upgrade notes

In the template's repository, write a note under `## Unreleased` in the change that needs it.
**Before merging the [release pull request](./dev-workflow.md#the-release-pull-request)**, rename
that heading to the version it proposes, through a pull request of its own (for instance
`chore: name the upgrade notes of v1.2.0`), and merge the release pull request once release-please
has updated it. release-please doesn't do this. If it is forgotten, an update still prints a
non-empty "Unreleased" section; rename it then to the version that released it.
