# Development workflow

This page follows a change from a pull request to a published release that installed desktop apps
can update to:

1. Open a pull request with [conventional commit messages](#commit-messages). The
   [pull request checks](#pull-request-checks) run on it.
2. Merge it into `main`. The [documentation site](#documentation-site) is published, and the
   [release workflow](#releases) opens or updates the release pull request.
3. Merge the release pull request. The workflow creates the release, then builds and attaches
   the packages.

The [workflows](#workflow-files) are in `.github/workflows/`, and the local actions they share in
`template/actions/`. Creating a repository from the template and updating it from the template are
in [Using the template](./template.md).

Two repository settings must be changed by hand, since no file of the
repository can set them:
[let GitHub Actions create pull requests](#allowing-the-release-pull-request-once) and
[enable GitHub Pages](#enabling-github-pages-once). For desktop updates,
[set up a signing key](#desktop-auto-update-signing) too.

## Workflow files

Each workflow is a pair of files. The jobs are in a
[reusable workflow](https://docs.github.com/en/actions/how-tos/reuse-automations/reuse-workflows)
of the template, which a template update replaces: don't edit it in a repository created from the
template. A short file of the repository holds the triggers, the permissions and the call.

| Repository file            | Template file                       | Check names                         |
| -------------------------- | ----------------------------------- | ----------------------------------- |
| `ci.yml`                   | `template-ci.yml`                   | `ci / lint`, `ci / build-linux`...  |
| `conventional-commits.yml` | `template-conventional-commits.yml` | `conventional-commits / commitlint` |
| `release.yml`              | `template-release.yml`              | `release / release-please`...       |
| `docs.yml`                 | `template-docs.yml`                 | `docs / build-docs`...              |

Use these check names in branch protection rules.

### Adding jobs

Add the repository's jobs to its own files, next to the call:

- **Permissions.** These files grant nothing by default: give each job what it needs, such as
  `contents: read` to check out.
- **Order.** `needs:` with the calling job's name (`ci`, `release`, `docs`) waits for all the
  template's jobs.
- **Release pull requests.** The template's jobs skip them; a job of your own needs the same `if` as
  theirs to skip them too.
- **Outputs.** Only the release call has some: see [`release.yml`](#releaseyml-using-the-outputs).

### Calling the template's workflows

What each call takes and gives. No reusable workflow of the template declares an input, so a call
has no `with:`.

| Template workflow                   | Called on                        | Permissions the calling job grants                         | Secrets                                                                          | Outputs                       |
| ----------------------------------- | -------------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------- | ----------------------------- |
| `template-ci.yml`                   | `pull_request`, `push` to `main` | `contents: read`                                           | None                                                                             | None                          |
| `template-conventional-commits.yml` | `pull_request` only              | `contents: read`                                           | None                                                                             | None                          |
| `template-release.yml`              | `push` to `main`                 | `contents: write`, `issues: write`, `pull-requests: write` | `TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, both optional | `release_created`, `tag_name` |
| `template-docs.yml`                 | `push` to `main`, or run by hand | `contents: read`, `pages: write`, `id-token: write`        | None                                                                             | None                          |

The examples below are whole repository files (without their comments), each with a job of your own
after the call. Keep your file's comments, and copy only the job you want. They were checked against
the template's workflow files, but not run on GitHub.

#### `ci.yml`: a check of your own

`needs: ci` runs the job after the template's. It runs the `check-seed` target of
[Adding your own targets](./local-usage.md#adding-your-own-targets), so add that target and its
script first. The `setup-build` action installs Node, pnpm and the dependencies; its `rust: 'false'`
input leaves Rust out.

```yaml
name: CI

on:
  pull_request:
  push:
    branches: [main]

permissions: {}

concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  ci:
    uses: ./.github/workflows/template-ci.yml
    permissions:
      contents: read

  check-seed:
    needs: ci
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@v7
        with:
          persist-credentials: false
      - uses: ./template/actions/setup-build
        with:
          rust: 'false'
      - run: make check-seed
```

#### `release.yml`: using the outputs

`release_created` is `true` when this run created a release, and `tag_name` is that release's tag.
`attach-license` uses both: after all the template's jobs, it checks out the tag and attaches
`LICENSE.md` to the release with the template's `upload-release-assets` action, whose inputs are
`tag` and `files` (one pattern per line, each of which must match a file).

```yaml
name: Release

on:
  push:
    branches: [main]

permissions: {}

jobs:
  release:
    uses: ./.github/workflows/template-release.yml
    permissions:
      contents: write
      issues: write
      pull-requests: write
    secrets:
      TAURI_SIGNING_PRIVATE_KEY: ${{ secrets.TAURI_SIGNING_PRIVATE_KEY }}
      TAURI_SIGNING_PRIVATE_KEY_PASSWORD: ${{ secrets.TAURI_SIGNING_PRIVATE_KEY_PASSWORD }}

  attach-license:
    needs: release
    if: >-
      ${{ !cancelled() && needs.release.result == 'success'
      && needs.release.outputs.release_created == 'true' }}
    runs-on: ubuntu-latest
    permissions:
      contents: write
    steps:
      - uses: actions/checkout@v7
        with:
          ref: refs/tags/${{ needs.release.outputs.tag_name }}
          persist-credentials: false
      - uses: ./template/actions/upload-release-assets
        with:
          tag: ${{ needs.release.outputs.tag_name }}
          files: LICENSE.md
```

#### `docs.yml`: after the site is published

```yaml
name: Documentation

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions: {}

concurrency:
  group: pages
  cancel-in-progress: false

jobs:
  docs:
    uses: ./.github/workflows/template-docs.yml
    permissions:
      contents: read
      pages: write
      id-token: write

  announce-docs:
    needs: docs
    runs-on: ubuntu-latest
    permissions: {}
    steps:
      - run: echo "The documentation of $GITHUB_SHA is published"
```

#### `conventional-commits.yml`: check the pull request's title too

The template checks the commits, not the title, which a squash merge may use as its message. This
job runs on the same events as the call, so editing only the title doesn't run it again.

```yaml
name: Conventional Commits

on:
  pull_request:
    types: [opened, synchronize, reopened]

permissions: {}

jobs:
  conventional-commits:
    uses: ./.github/workflows/template-conventional-commits.yml
    permissions:
      contents: read

  title:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@v7
        with:
          persist-credentials: false
      - uses: ./template/actions/setup-build
        with:
          rust: 'false'
      - env:
          TITLE: ${{ github.event.pull_request.title }}
        run: echo "$TITLE" | pnpm exec commitlint
```

### What the call must keep

- **Permissions.** What the calling job grants is the most the template's jobs can get; each of them
  asks only for its own part. When one asks for more than is granted, GitHub rejects the whole run.
- **Secrets.** `release.yml` passes the two [signing secrets](#desktop-auto-update-signing) by name,
  so the template's jobs receive no other secret of the repository.
- **Concurrency.** Don't give a caller the group of a job it calls (`release-please`): GitHub would
  cancel the run as a deadlock.

`make tests` checks the permissions, the secrets and the concurrency groups
(`template/scripts/workflows.test.mjs`). It reads the files without a YAML parser, so write the
callers' `jobs`, `permissions`, `secrets` and `concurrency` as indented blocks, not between braces.

## Commit messages

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/), with the rules
of `@commitlint/config-conventional`. They are in `template/config/commitlint.cjs`, which
`commitlint.config.cjs` extends with the repository's own rules (see
[Configuration](./architecture.md#configuration)):

```text
<type>(<optional scope>): <description>
```

[release-please](https://github.com/googleapis/release-please) reads them to choose the next version
and to write the changelog, from the sections of the [release configuration](#release-configuration).
The template's are:

| Type       | Changelog section |
| ---------- | ----------------- |
| `feat`     | Features          |
| `fix`      | Bug Fixes         |
| `perf`     | Performance       |
| `revert`   | Reverts           |
| `refactor` | Refactoring       |
| `docs`     | Documentation     |
| `test`     | Tests             |
| `build`    | Build             |
| `ci`       | CI                |
| `chore`    | Not shown         |
| `style`    | Not shown         |

A `!` after the type (`feat!: ...`), or a `BREAKING CHANGE:` footer, marks a breaking change. By
release-please's default rules, a breaking change raises the major version, `feat` the minor one,
and other releases the patch one.

The `Conventional Commits` workflow (`conventional-commits.yml`, calling
`template-conventional-commits.yml`) checks every commit of a pull request when it is opened,
reopened or receives new commits. It does not check the pull request's title, nor what is pushed to
`main`. release-please reads the commits of `main`: if you squash merge, make sure the resulting
commit message follows the convention.

To check a message before committing, from the repository root, after `make install`:

```sh
echo "fix: keep the window size" | pnpm exec commitlint
```

## Pull request checks

The `CI` workflow (`ci.yml`, calling `template-ci.yml`) publishes nothing.

| Job             | Pull request | Push to `main` | What it does                                                               |
| --------------- | ------------ | -------------- | -------------------------------------------------------------------------- |
| `lint`          | Yes          | Yes            | `make lint-check`, then `pnpm docs:build`, which fails on a dead link      |
| `typecheck`     | Yes          | Yes            | `make typecheck`                                                           |
| `test`          | Yes          | Yes            | `make tests`                                                               |
| `build-linux`   | Yes          | No             | Unpacked build, `local` flavor, on Ubuntu                                  |
| `build-windows` | Yes          | No             | Unpacked build, `local` flavor, on Windows                                 |
| `build-macos`   | Yes          | No             | Unpacked build, `local` flavor, on macOS                                   |
| `build-android` | Yes          | No             | A stub: it builds and checks nothing, and succeeds with a notice saying so |

- Each desktop build job keeps its binary as a workflow artifact for 7 days.
- A newer commit on the same pull request, or on `main`, cancels the run still in progress.
- Both this workflow and the commit check skip all their jobs on a pull request whose branch name
  starts with `release-please` (a fork's branch of that name is checked). Don't give your own branches such a name.
- The `template/actions/setup-build` action installs the toolchains, from the versions the project
  files pin.

## Releases

The `Release` workflow (`release.yml`, calling `template-release.yml`) runs on every push to `main`.
It does not wait for the `CI` workflow of that push.

### Allowing the release pull request, once

Open Settings → Actions → General and, under "Workflow permissions", enable **Allow GitHub Actions
to create and approve pull requests**. Without it, the `release-please` job cannot open the release
pull request and fails. An organization can lock this setting: change it there first.

### Release configuration

release-please reads `.release/release-please-config.json` and cannot extend a base file, so that
file is generated and committed. Don't edit it. It is built from, each one winning over the ones
above it:

| Source                                     | Owner      | Holds                                                  |
| ------------------------------------------ | ---------- | ------------------------------------------------------ |
| `template/config/release-please.base.json` | Template   | The release type, tag format and changelog sections    |
| `app.identity.json`                        | Repository | `packageName`, as `packages["."]["package-name"]`      |
| `.release/release-please.app.json`         | Repository | Optional: the repository's own release-please settings |

`node template/scripts/sync-identity.mjs` writes it. With `--check`, which `make lint` and
`make lint-check` run, it fails when the file is out of date.

`release-please.app.json` has the shape of a release-please configuration, with only what it adds or
changes. How it merges:

- Objects merge key by key, at any depth, `packages` and `packages["."]` included.
- Any other value replaces the one below. An array is replaced as a whole: to add one changelog
  section, list them all.
- A key cannot be removed, only given another value.
- To change a setting the base holds, set it under `packages["."]` too: release-please prefers a
  package's setting over the same one at the top level.

For instance, to also update the version written in a file of your own:

```json
{
  "packages": {
    ".": {
      "extra-files": [{ "type": "json", "path": "my-file.json", "jsonpath": "$.version" }]
    }
  }
}
```

The template repository uses this to update `version` in `template/template.json` at each of its
releases. According to release-please's
[JSON updater](https://github.com/googleapis/release-please/blob/main/src/updaters/generic-json.ts),
only the `X.Y.Z` part of the string at `jsonpath` is replaced, so the tag keeps its `v`. The
[setup of a new repository](./template.md#what-the-setup-changes) removes that entry.

Another example: name the changelog's sections, list the `chore` commits there, and have a breaking
change raise the minor version, not the major one, before 1.0.0 (release-please's
`bump-minor-pre-major`). `.release/release-please.app.json` then holds:

```json
{
  "packages": {
    ".": {
      "bump-minor-pre-major": true,
      "changelog-sections": [
        { "type": "feat", "section": "New", "hidden": false },
        { "type": "fix", "section": "Fixed", "hidden": false },
        { "type": "chore", "section": "Maintenance", "hidden": false }
      ]
    }
  }
}
```

If your file already has settings, such as `extra-files`, add these next to them. Then generate the
configuration, check it, and commit both files:

```sh
node template/scripts/sync-identity.mjs
node template/scripts/sync-identity.mjs --check
git diff .release/
```

In `.release/release-please-config.json`, `packages["."]` now holds `bump-minor-pre-major`, and its
`changelog-sections` are these three only, as a list is replaced as a whole.

Neither the sync script nor this configuration writes the release manifest, `CHANGELOG.md` or the
app's version: only release-please does, in its release pull request.

### The release pull request

On a push to `main` with changes to release, release-please opens a release pull request, or updates
the open one. It holds the new version in `package.json` and
`.release/release-please-manifest.json`, and the new entries of `CHANGELOG.md`. Never edit those by
hand. In the template repository, it also holds the new tag in `template/template.json`.

- **First version.** The manifest starts at `0.0.0`. The first release's version is the one the
  first release pull request proposes.
- **The app's version** is `package.json`'s: `template/backend/host/tauri.conf.json` reads it from
  there. The crates' `Cargo.toml` are not bumped, so their version does not tell which release you
  have.
- **Its checks.** The workflow opens the pull request with the default `GITHUB_TOKEN`. According to
  [GitHub's documentation](https://docs.github.com/en/actions/concepts/security/github_token), the
  workflows it would trigger don't start by themselves: they wait for someone with write access to
  approve them. Their jobs are skipped for this branch anyway. If your branch protection requires
  those checks, approve the runs before merging.

### What merging it does

In the template's repository, first [name the upgrade notes](./template.md#naming-the-upgrade-notes)
after the version.

Merging the release pull request is what releases. release-please tags the version (`v` followed by
the version number) and creates the GitHub release. The release is public at once, before any
package is attached. The other jobs then run, only when a release was created:

| Job                       | What it does                                                                                                          |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `release-please`          | After creating the release, appends the documentation site's address to its notes                                     |
| `updater-signing`         | Runs `template/scripts/updater-signing.mjs` to decide whether the builds sign [updates](#desktop-auto-update-signing) |
| `build-linux`             | Attaches the AppImage, deb and rpm packages (x86_64), built on Ubuntu 24.04                                           |
| `build-windows`           | Attaches the NSIS and MSI installers (x86_64)                                                                         |
| `build-macos`             | Attaches a universal disk image (Apple Silicon and Intel)                                                             |
| `publish-update-manifest` | Signed releases only, after the three desktop builds: attaches `latest.json`                                          |
| `build-android`           | A stub: it attaches nothing, and succeeds with a notice saying so                                                     |

The builds check out the release's tag, use the `release` [flavor](./local-usage.md#build-flavors)
and no cache.

The documentation link is `https://<owner>.github.io/<repo>/`, or `https://<owner>.github.io/` for a
repository named `<owner>.github.io`. The site is not tied to the release: see
[Documentation site](#documentation-site).

The `describe-release` job of `release.yml` then says, at the top of the release notes, that the
attached packages are builds of the template's example application. It runs only in the template's
own repository: in a repository created from the template it leaves the notes as they are, and you
can remove it.

### When a release job fails

- **Use "Re-run failed jobs".** It keeps what the `release-please` job reported, so the failed jobs,
  and those waiting for them, run for the same release. A file already attached is replaced.
- **"Re-run all jobs"** also finds the release by its tag, but builds every package again.
- **A re-run changes no code.** It uses the same workflow file and builds the same tag. It helps
  after a passing failure or a corrected repository setting. A fix to the code or to the workflow
  needs a new release.
- **If the `release-please` job itself fails after creating the release** (for instance while adding
  the documentation link), re-run it with "Re-run failed jobs". On a re-run, it first looks for a
  `v*` tag on the pushed commit: when there is one, it skips release-please and builds that release.

### Limitations

- **No code signing.** No package is signed for Windows or macOS, which warn about it or block it:
  see [Installation](../guide/usage/installation.md). Update signing, below, is a separate thing.
- **No Android package.** Both Android jobs are stubs until the Android project exists (Story AND in
  the backlog).

## Desktop auto-update signing

An installed desktop app updates itself with Tauri's
[updater plugin](https://v2.tauri.app/plugin/updater/). It installs an update only when its
signature matches the public key the app was built with. Android has no such update. No screen of
the app checks for updates yet (Story ABT in the backlog).

**The template ships without a key**: the application folder's `backend/tauri.app.conf.json`
(`app/backend/tauri.app.conf.json` here) holds the placeholder
`REPLACE_WITH_TAURI_UPDATER_PUBLIC_KEY`. Until the setup below is done, releases go on, but they
carry no update signature and no `latest.json`.

`template/scripts/updater-signing.mjs` enables signing only when the public key is not the
placeholder (nor empty) and the `TAURI_SIGNING_PRIVATE_KEY` secret exists. Otherwise it says what is
missing, in a notice while there is no public key, and in a warning when there is one but no secret.
It never receives the private key.

### Setting it up, once

Run these from the repository root, on your own computer, after `make install`.

1. **Generate the keypair.** Choose a password when asked.

   ```sh
   pnpm tauri signer generate -w ~/.tauri/%PACKAGE_NAME%.key
   ```

   It writes the private key to `~/.tauri/%PACKAGE_NAME%.key` and the public key to
   `~/.tauri/%PACKAGE_NAME%.key.pub`.

2. **Commit the public key.** In `app/backend/tauri.app.conf.json`, replace the value of
   `plugins` → `updater` → `pubkey` with the whole content of the `.pub` file (one line). Give the
   text itself, not the file's path.

3. **Store the private key and its password as repository secrets**, with the
   [GitHub CLI](https://cli.github.com/), or under Settings → Secrets and variables → Actions.

   ```sh
   gh secret set TAURI_SIGNING_PRIVATE_KEY < ~/.tauri/%PACKAGE_NAME%.key
   gh secret set TAURI_SIGNING_PRIVATE_KEY_PASSWORD
   ```

   The second command asks for the password. If the key has none, skip it. The release workflow
   reads repository (or organization) secrets, which `release.yml` passes to the template's jobs: they
   name no GitHub environment.

4. **Back up the private key and the password** outside the repository. Never commit the private
   key. Installed apps accept only updates signed with the key matching their public key: if it is
   lost, they can no longer update, and users have to install a new version by hand.

The release workflow does not check that the two keys belong together, and Tauri only warns in the
build log when they don't. After the first signed release, check that log for the warning.

### What a release publishes

When the secret exists and the public key is not the placeholder, the release workflow builds with
`template/backend/host/tauri.updater.conf.json`, which sets `bundle.createUpdaterArtifacts`. Local builds and
pull request builds never use that file, so they need no key.

| System  | Update bundle                       | Attached with it |
| ------- | ----------------------------------- | ---------------- |
| Linux   | The AppImage, deb and rpm packages  | One `.sig` each  |
| Windows | The NSIS and MSI installers         | One `.sig` each  |
| macOS   | The universal app, as `.app.tar.gz` | Its `.sig`       |

Once the three desktop builds have succeeded, the workflow downloads the release's `.sig` files and
runs `template/scripts/updater-manifest.mjs`, then attaches the `latest.json` it writes. The
manifest holds the version (from `package.json`), the release's notes and date and, for each system,
processor and package type, the address of the bundle and its signature. The AppImage (Linux) and
the NSIS installer (Windows) are also the choice when the package type has no entry of its own. The
macOS bundle is listed for both Apple Silicon and Intel. The script fails, and writes nothing, when
a bundle or a signature is missing.

The app reads
`https://github.com/%REPOSITORY%/releases/latest/download/latest.json`, an address
`template/scripts/sync-identity.mjs` writes from `app.identity.json`. Therefore:

- The repository's releases must be public: the app sends no credentials.
- From the moment a release is created until `latest.json` is attached, and for a release made
  without signing, update checks fail since the latest release has no manifest.
- A failed desktop build leaves the release without `latest.json`. Use
  ["Re-run failed jobs"](#when-a-release-job-fails).
- If you add the key or the secret after a release was built without signing, neither "Re-run failed
  jobs" nor "Re-run all jobs" signs it: the next release is signed.

## Documentation site

On every push to `main`, the `Documentation` workflow (`docs.yml`, calling `template-docs.yml`)
builds the documentation in the release [flavor](./local-usage.md#build-flavors) and deploys it to GitHub Pages, at
the repository's Pages address. The site therefore describes `main`,
which can be ahead of the latest release. To publish again without a push, run the workflow by hand
(Actions → Documentation → Run workflow, on `main`).

### Enabling GitHub Pages, once

This is a repository setting, which no file of the repository can set. Open Settings → Pages and,
under "Build and deployment", set **Source** to **GitHub Actions**. Without it, the `deploy-docs`
job fails. A private repository needs a GitHub plan that includes Pages.

### Base path

GitHub Pages serves the site at `https://<owner>.github.io/<repo>/`, or at the root of the domain
for a repository named `<owner>.github.io`. The base path comes from `repository` in
`app.identity.json`, and applies only to a build made with `DOCS_PAGES=true`, as the documentation
workflow does. `make docs-dev`, `make build-docs` and `make run-build-docs` serve the site at `/`. A custom
domain is not handled: it would serve the site at its root, while the build expects `/<repo>/`.

To check the published form locally, give the variable to both commands, then open the address the
preview prints, followed by the base path:

```sh
DOCS_PAGES=true pnpm docs:build
DOCS_PAGES=true pnpm docs:preview
```
