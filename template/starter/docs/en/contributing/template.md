# Using the template

%APP_NAME% was set up from the template
[{{TEMPLATE_REPOSITORY}}](https://github.com/{{TEMPLATE_REPOSITORY}}), whose page
[Using the template]({{TEMPLATE_DOCS}}contributing/template.html) is the full reference. This page
sums up what to know in this project.

## Ownership

- **The template's:** `template/` and the `.github/workflows/template-*.yml` workflows. Don't edit
  them nor add files to them: an update replaces them, and `make lint` fails on a difference.
- **This project's:** everything else. `{{APP_FOLDER}}/` holds what is specific to the application,
  which no update writes. The template's `template/frontend/` and `template/backend/host/` start it
  (see the
  [README of `template/backend/host/`](https://github.com/%REPOSITORY%/blob/main/template/backend/host/README.md)).
- **Written for you:** the identity's values, the release configuration, the icons, the version and
  the changelog.

See [Ownership]({{TEMPLATE_DOCS}}contributing/template.html#ownership).

## Customizing

- Pages and settings sections: `{{APP_FOLDER}}/frontend/src/customization.ts`.
- Backend code, commands and Rust dependencies: `{{APP_FOLDER}}/backend/`.
- Permissions: `{{APP_FOLDER}}/backend/capabilities/`. Tauri settings:
  `{{APP_FOLDER}}/backend/tauri.app.conf.json`.
- Names, identifier and repository: `app.identity.json`, then
  `node template/scripts/sync-identity.mjs`. Its optional `emoji` goes before the name in the
  window title.
- Icons: `{{APP_FOLDER}}/resources/app-icons.toml`, then `make icons`.
- Make targets, workflow jobs and release settings: the root `Makefile`, the workflows that are not
  `template-*.yml` and `.release/release-please.app.json`.

See [Customizing]({{TEMPLATE_DOCS}}contributing/template.html#customizing).

## Updating from the template

Commit your work, then, from the repository root:

```sh
make template-update VERSION=vX.Y.Z
```

Nothing is committed: do what the printed upgrade notes ask, run `make install`, `make typecheck`,
`make tests` and `make lint-check`, review, then commit. The version this project holds is in
`template/template.json`. See
[Updating from the template]({{TEMPLATE_DOCS}}contributing/template.html#updating-from-the-template).

## Upgrade notes

`template/UPGRADE_NOTES.md` says what to change by hand when you take a newer version. The
[latest one](https://github.com/{{TEMPLATE_REPOSITORY}}/blob/main/template/UPGRADE_NOTES.md) is in
the template's repository. See
[Upgrade notes]({{TEMPLATE_DOCS}}contributing/template.html#upgrade-notes).
