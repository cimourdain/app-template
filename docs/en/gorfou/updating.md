# Updating from the template

This page takes the maintainer of an application from the Gorfou version they have to a later one.
In short, from the root of your repository, with your work committed:

```sh
make template-update VERSION=vX.Y.Z
```

`VERSION` is a release tag of the template, written `vX.Y.Z`. The command replaces the template's
files and commits nothing.

**Exception: from v1.1.0 to a version with `gorfou/`.** Up to v1.1.0 the template's folder was
`template/`, and the update command of v1.1.0 can't bring a version where it is `gorfou/`: it exits
with code 2 and changes nothing. A repository on v1.1.0 moves to such a version by hand, once, with
the steps of the
[upgrade notes](https://github.com/%REPOSITORY%/blob/main/gorfou/UPGRADE_NOTES.md). The command
described here works again from there.

## Versions

**Yours** is `version` in `gorfou/template.json`, next to the template's `repository` (on v1.1.0,
the file is `template/template.json`). It is independent of your application's version.

```sh
cat gorfou/template.json
```

**The available ones** are on the template's
[releases page](https://github.com/%REPOSITORY%/releases). Their tags can also be listed, the latest
last:

```sh
git ls-remote --tags --refs --sort=v:refname https://github.com/%REPOSITORY%.git
```

**What each release changes** is in two places:

- Its notes on the [releases page](https://github.com/%REPOSITORY%/releases) (and in the template's
  [changelog](https://github.com/%REPOSITORY%/blob/main/CHANGELOG.md)): the features, fixes and
  breaking changes. The packages attached to a release are the example application, which your
  repository doesn't need.
- The [upgrade notes](#upgrade-notes): what you must change by hand. Read those of every version
  after yours **before** updating, as some ask you to note something first.

An update doesn't bring the template's changelog into your repository: your `CHANGELOG.md` is your
application's.

### Several versions at once

Give the version you want, usually the latest: you don't need to go through those in between. The
update downloads that version only, and prints the upgrade notes of every version after yours, up to
that one. They are printed newest first: **follow them oldest first**, from the bottom up, as a later
note may change what an earlier one did. A note can ask for an exception, as the one for v1.1.0 does:
then follow it.

### Major versions

Versions are `major.minor.patch`. A new major version (`v1.x.x` to `v2.0.0`) holds a breaking
change: something that worked in your repository may stop working until you change it. Read its
release notes and upgrade notes before updating, and plan time for the work by hand.

A minor version (new features) or a patch version (fixes) may have upgrade notes too: read them
whatever the number.

An older version than yours is accepted, but the upgrade notes don't tell how to go back, and your
own changes may not work with it. To undo an update you just made, see
[Going back](#going-back).

## Upgrade, step by step

Work on your own computer: GitHub's default Actions token can't push workflow changes. The update
needs `git`, Node, pnpm on your `PATH` and the network, and nothing installed by `make install`. The
template's own repository, whose `app.identity.json` names the repository of
`gorfou/template.json`, can't be updated.

1. **Commit your work.** The update refuses to run over a change to a tracked file. A branch of its
   own keeps the upgrade apart until it is tested:

   ```sh
   git status
   git switch -c template-update
   ```

2. **Run the update**, with the release tag you want:

   ```sh
   make template-update VERSION=vX.Y.Z
   ```

3. **Apply the upgrade notes** that it prints, [oldest first](#several-versions-at-once). They are
   also in `gorfou/UPGRADE_NOTES.md`, now in your repository. An update brings no change to your own
   files, such as a new dependency in `package.json` or a new permission in the application folder:
   the notes say which to make.

4. **Refresh the dependencies and lock files.** `make install` refreshes `pnpm-lock.yaml`, and
   `make typecheck` refreshes `Cargo.lock` while it checks the types:

   ```sh
   make install
   make typecheck
   ```

5. **Test.** `make lint-check` also checks the template files'
   [checksums](#checksums):

   ```sh
   make tests
   make lint-check
   ```

   Then try your application (`make run-dev`). `make build-docs` and `make build-system-unpacked`
   check the documentation and the packaged application.

6. **Review** the changes. New files are untracked, so `git diff` doesn't show them:

   ```sh
   git status
   git diff
   ```

7. **Commit** everything together, `gorfou/checksums.json` and the lock files included:

   ```sh
   git add -A
   git commit -m "chore(template): update to vX.Y.Z"
   ```

## Example upgrade

A project, My App, goes from v2.0.0 to v2.1.0. The versions and the upgrade note are examples: use
yours. Its work is committed, and the update is run:

```sh
make template-update VERSION=v2.1.0
```

Output, without most of the `[template]` lines that detail each step:

```text
[template] Updating the template from v2.0.0 to v2.1.0
[template] No uncommitted change
[template] No template file was edited locally
[template] Downloading v2.1.0 from https://github.com/%REPOSITORY%.git
[template] Replaced the template's files:
  - changed: gorfou/UPGRADE_NOTES.md
  - changed: gorfou/template.json
  - changed: gorfou/template.mk

=== Upgrade notes from v2.0.0 to v2.1.0: check these by hand ===

## v2.1.0

### Ignore the `.cache/` folder

Add `.cache/` to your `.gitignore`.

=== End of the upgrade notes (gorfou/UPGRADE_NOTES.md) ===

Regenerating the files generated from the template.
Read app.identity.json; comparing 7 files.
Generating the release-please configuration from gorfou/config/release-please.base.json; no .release/release-please.app.json.
Identity in sync with app.identity.json.
[template] Recorded the checksums of 104 files in gorfou/checksums.json

The template is now v2.1.0. Nothing is committed. Next:
  1. make install    (pnpm-lock.yaml may need refreshing)
  2. make typecheck  (Cargo.lock may need refreshing)
  3. make tests && make lint-check
  4. Review with git status and git diff, then commit, for instance:
     chore(template): update to v2.1.0
```

The note is applied, then the project is refreshed, tested and reviewed:

```sh
echo '.cache/' >> .gitignore
make install
make typecheck
make tests
make lint-check
git status --short
```

Each `make` command succeeds, and `git status --short` lists the update and the note's change. Here
the lock files didn't change:

```text
 M .gitignore
 M gorfou/UPGRADE_NOTES.md
 M gorfou/checksums.json
 M gorfou/template.json
 M gorfou/template.mk
```

After reading `git diff`, it is committed:

```sh
git add -A
git commit -m "chore(template): update to v2.1.0"
```

## What an update replaces

| Files                              | What the update does                                     |
| ---------------------------------- | -------------------------------------------------------- |
| `gorfou/`                          | Replaces it with the version's                           |
| `.github/workflows/template-*.yml` | Replaces them with the version's                         |
| Generated values in your files     | Rewrites them from `app.identity.json`                   |
| Your application folder            | Never writes your code, resources or capabilities        |
| Everything else                    | Leaves it as it is: changing it is yours, with the notes |

1. It downloads the tag from the GitHub repository named in `gorfou/template.json`.
2. It adds, changes and deletes files in `gorfou/` and among the `template-*.yml` workflows, and
   lists them. It never deletes a file outside these, so a workflow of your own named
   `template-*.yml` is deleted. Ignored files of `gorfou/`, such as build output and
   `node_modules`, stay.
3. The received version then prints its upgrade notes, regenerates the generated files
   (`gorfou/scripts/sync-identity.mjs`) and records the checksums of its files.

The generated values are the only writes in your files, such as the identity's values in
`package.json`, `Cargo.toml` and the application folder's `backend/tauri.*.conf.json`, or
`.release/release-please-config.json`: see [Ownership](./ownership.md).

**Don't edit a template file** in your application, and don't add one: the update replaces whole
files without merging, so your change would be lost. That is why it refuses to run, and `make lint`
fails, when one was edited. Make the change in your own files (see
[Customizing](./customizing.md)), or in the template, then receive it by an update.

## When an update refuses or fails

The command ends with `template-update:` and the reason, and `make` reports `Error 2`.

### It refuses

Nothing was changed. Fix the cause, then run the command again.

| The message says                                                   | What to do                                                                                                                                                                                                             |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `no version given`, `invalid version`                              | Give the tag as `VERSION=vX.Y.Z`, with the `v`.                                                                                                                                                                        |
| `unknown or incomplete argument`                                   | When running the script itself, give a value to each of `--version`, `--source` and `--root`.                                                                                                                          |
| `cannot read gorfou/template.json`, `must hold "repository"`       | Restore the file with git: `repository` is `org/name`, `version` is `vX.Y.Z`.                                                                                                                                          |
| `cannot read app.identity.json`                                    | Fix its JSON, and commit.                                                                                                                                                                                              |
| `this is the template's own repository`                            | Only a repository created from the template is updated. In yours, set `repository` in `app.identity.json` to your own.                                                                                                 |
| `not a git repository`, `is not the root of its git repository`    | Run it in your repository, whose root holds `gorfou/`.                                                                                                                                                                 |
| `uncommitted changes`                                              | Commit, stash (`git stash -u`) or remove the listed files. Untracked files count only among the template's.                                                                                                            |
| `template files were edited locally`                               | [Undo the edits](#undoing-edits-of-template-files).                                                                                                                                                                    |
| `couldn't find remote ref`                                         | No such tag: check the [available versions](#versions).                                                                                                                                                                |
| Another `git ... fetch ... failed`, `cannot run git`               | Check that `git` is installed, the network, your access to the repository, and `repository` or `TEMPLATE_SOURCE`.                                                                                                      |
| `can't be brought by this command`                                 | The version has no update command (v1.0.0) or no `gorfou/` (v1.1.0 and older): take a later one.                                                                                                                       |
| `is not valid JSON`, `names no repository`, a line with `refused:` | The version itself is wrong (its `template.json`, an unsafe path, a link, a submodule, names differing only by case): take another and report it to the template. With `TEMPLATE_SOURCE`, check what you tagged there. |
| `git ignores files the update must add`                            | Change your ignore rules (`git check-ignore -v <file>` names the rule), and commit.                                                                                                                                    |
| `is a symbolic link`, `a submodule`, `is a file where a folder`    | Remove what is named, and commit.                                                                                                                                                                                      |
| `becomes a file, but its folder holds other files`                 | Move or delete the listed files, and commit if git tracked them.                                                                                                                                                       |

Before the command starts, `make` itself stops when the required Node or pnpm is missing: install
what the message names.

### It fails

When a step fails after the files were replaced, the update puts them back, as well as the tracked
files that the generation changed.

- `the finishing steps of vX.Y.Z failed (see above). Nothing was changed.` The cause is printed
  above it, after the upgrade notes: often a note to apply first, such as a new field of
  `app.identity.json`. Apply it, commit and run the update again.
- A `Left untracked` line names a file made outside the template's folders: delete it if the update
  made it.
- `The update was only partly undone.` Restore as described under [Going back](#going-back).
- The command was killed, or the computer stopped: restore the same way.

The update succeeded, but `make install`, `make typecheck`, `make tests` or `make lint-check` fails:
check that every upgrade note is applied, and fix your own code. Don't fix it in a template file. To
give up for now, go back.

### Going back

**Before committing the update**, this discards every uncommitted change, those you made for the
upgrade notes included:

```sh
git restore --staged --worktree .
git clean -n -- gorfou '.github/workflows/template-*.yml'
```

The second command lists the untracked files of the template's folders. Check the list, then delete
them with the same command with `-f` instead of `-n`. Delete the files you created yourself for the
notes, which `git status` lists.

**After committing it**, revert the commit (each of them, if you made several):

```sh
git revert <commit>
```

In both cases, run `make install` again.

### Undoing edits of template files

The message lists each file as `edited`, `added` or `missing`. Keep a copy of a change you still
need. The last commit of `gorfou/checksums.json`, your setup or last update, holds the template's
files as they were received:

```sh
git log -1 --format=%h -- gorfou/checksums.json
git restore --source=<commit> --staged --worktree -- <file>
```

Use the second command for each `edited` or `missing` file, and `git rm <file>` for each `added`
one (`rm` if it is untracked). Commit, then check:

```sh
node gorfou/scripts/template-checksums.mjs
```

## Trying an unreleased version

`TEMPLATE_SOURCE=<address or path>` takes the version from another git repository, such as a local
clone or a fork. To try a template change before it is released, commit it in a local clone of the
template, tag it there with a version no release uses, and give the clone's path:

```sh
git -C ../gorfou tag v9.9.9
make template-update VERSION=v9.9.9 TEMPLATE_SOURCE=../gorfou
```

The update warns that the tag records another version, then records `v9.9.9` in
`gorfou/template.json`. Don't push such a tag, and don't commit that update to your project:
[go back](#going-back) once you have tried it.

## Checksums

`gorfou/checksums.json` holds the checksum of each template file. Commit it. `make lint` and
`make lint-check` fail when a template file differs from it, is missing or is not listed:
fix template code in the template, then receive the fix by an update. A project without this file,
as the template's own repository, is not checked. The [setup](./new-repository.md) records it,
or else the first update, and until then can't detect committed edits, which it replaces.

- Ignored files are left out, and line endings are not compared, so a checkout with CRLF line
  endings passes.
- The files the app's build regenerates in `gorfou/backend/plugin/permissions/` (`autogenerated/`
  and `schemas/`) are not checked. What the build and the tools write elsewhere in `gorfou/`, such
  as `gorfou/backend/host/gen/`, is ignored by `gorfou/.gitignore`, so it is not checked either.
  With another Tauri version than the template's, a build may rewrite them: commit or restore them
  before an update, which replaces them.
- `make lint` runs `eslint . --fix`, which also covers `gorfou/`: a rule of your own that rewrites
  a template file makes the check fail. Limit such rules to your own folders.

## Upgrade notes

`gorfou/UPGRADE_NOTES.md` tells what a repository must change by hand: its own files and GitHub
settings. It has one `## vX.Y.Z` section per version, newest first, under `## Unreleased` for the
changes no release holds yet. An update prints the sections after your version, up to the one
received (and `Unreleased`, if it has any text). After an update, the file is in your repository; the
[latest one](https://github.com/%REPOSITORY%/blob/main/gorfou/UPGRADE_NOTES.md) is on GitHub.
