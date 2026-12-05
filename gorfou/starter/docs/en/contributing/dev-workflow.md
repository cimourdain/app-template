# Development workflow

The workflows and releases are the template's. The sections below link to its documentation and add
what to know about this project.

## Commit messages

Follow [Conventional Commits](https://www.conventionalcommits.org/), which release-please reads to
version the app and write `CHANGELOG.md`. See
[Commit messages]({{TEMPLATE_DOCS}}contributing/dev-workflow.html#commit-messages).

## Pull request checks

See [Pull request checks]({{TEMPLATE_DOCS}}contributing/dev-workflow.html#pull-request-checks). The
project [adds its own jobs]({{TEMPLATE_DOCS}}gorfou/workflows.html#adding-jobs) to
`.github/workflows/ci.yml`, below the call of the template's.

## Releases

Merging release-please's pull request releases the app. Never edit the version, `CHANGELOG.md` or the
release manifest by hand. See [Releases]({{TEMPLATE_DOCS}}contributing/dev-workflow.html#releases).

Once, in the GitHub repository's settings: let GitHub Actions create pull requests (Settings →
Actions → General), and set the source of Pages to **GitHub Actions** (Settings → Pages).

## Release configuration

The project's release settings go in the optional `.release/release-please.app.json`. See
[Release configuration]({{TEMPLATE_DOCS}}gorfou/workflows.html#release-configuration).

## Desktop auto-update signing

Installed desktop apps update only when releases are signed with the key matching the public key of
`{{APP_FOLDER}}/backend/tauri.app.conf.json`. Use a key of your own: see
[Desktop auto-update signing]({{TEMPLATE_DOCS}}contributing/dev-workflow.html#desktop-auto-update-signing).

## Template updates

The workflows are updated with the rest of the template: see
[Updating from the template](./template.md#updating-from-the-template).

## Documentation site

The documentation is published on each push to `main`. See
[Documentation site]({{TEMPLATE_DOCS}}contributing/dev-workflow.html#documentation-site).
