# Starting a new project

This walkthrough takes a repository from its setup to its first release.

## 1. Set up the repository

Install the [prerequisites](../contributing/local-usage.md#prerequisites), then follow
[Creating a repository](./new-repository.md): edit `app.identity.json` and run
`make template-setup`. It commits nothing and prints what is left to do, which the next steps cover.

If `identifier` still starts with `com.example.`, set your own in `app.identity.json` before
releasing, then run:

```sh
node gorfou/scripts/sync-identity.mjs
```

## 2. Install and run

From the repository root:

```sh
make install
make typecheck
make run-dev
```

`make install` also updates the application folder's path in `pnpm-lock.yaml`. `make run-dev` opens
the application in [development](../contributing/local-usage.md#running-the-app-in-development);
stop it with Ctrl+C.

## 3. Make it yours

- **Icons.** Edit `resources/app-icons.toml` in the application folder, then run `make icons`
  ([application icons](../contributing/local-usage.md#application-icons)).
- **License.** Name your own copyright holder in `LICENSE.md`.
- **Update signing.** To publish updates to installed desktop apps,
  [set up your own key](../contributing/dev-workflow.md#desktop-auto-update-signing). The setup
  says whether the Tauri configuration already holds one.

## 4. Check and commit

```sh
make tests && make lint-check && make build-docs
git status
git diff
git add -A
git commit -m "chore: set up my-app"
```

Replace `my-app` with your package name. Commit the lock files and `gorfou/checksums.json` too.

## 5. Set up GitHub

Push the repository, then, once, in its settings:

- [let GitHub Actions create pull requests](../contributing/dev-workflow.md#allowing-the-release-pull-request-once),
  for the release pull request;
- [set the source of Pages to GitHub Actions](../contributing/dev-workflow.md#enabling-github-pages-once),
  for the documentation site.

## 6. Build your application

Your code goes in the application folder: [Customizing](./customizing.md) says where, and
[Ownership](./ownership.md) which files not to edit. Fill the starting `README.md`, `TODO.md`,
`DECISIONS.md` and `docs/en/` as you go.

Merging into `main` with
[conventional commit messages](../contributing/dev-workflow.md#commit-messages) opens the release
pull request: merging it [releases](../contributing/dev-workflow.md#releases) the application. Later
versions of the template come with [Updating from the template](./updating.md).
