# Updating from the template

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

## Example: updating a project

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

## What an update does

1. It downloads the tag from the GitHub repository named in `gorfou/template.json`.
   `TEMPLATE_SOURCE=<address or path>` takes another git repository, such as a local clone or a fork.
2. It replaces `gorfou/` and `.github/workflows/template-*.yml` with the version's, deleting the
   files the version no longer has, and lists what it added, changed and removed. It writes nothing
   else itself, and never deletes a file outside these. Ignored files of `gorfou/`, such as build
   output and `node_modules`, stay. The
   [application folder](../contributing/architecture.md#application-folder) is never written.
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

## When an update refuses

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
