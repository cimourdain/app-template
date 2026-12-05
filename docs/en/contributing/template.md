# The template

A repository created from this template receives its later versions, so each side stays in its own
files. [Ownership](../gorfou/ownership.md) says which files are whose,
[Customizing](../gorfou/customizing.md) what an application changes from its own files, and the rest
of the [Gorfou section](../gorfou/index.md) how it is created and updated. This page is about
working on the template's code.

## Where code goes

- Code every application shares goes to the template: `gorfou/` and the
  `.github/workflows/template-*.yml` workflows. It names no application: it reads the identity.
- What is specific to the example application goes in the application folder, `app/`.
- A change that a repository created from the template must follow by hand gets a note under
  "Unreleased" in
  [`gorfou/UPGRADE_NOTES.md`](https://github.com/%REPOSITORY%/blob/main/gorfou/UPGRADE_NOTES.md).
- A new repository starts with the files of `gorfou/starter/`
  ([setup](./architecture.md#setup-of-a-new-repository)): update them when a change affects one.

## Naming the upgrade notes

In the template's repository, write a note under `## Unreleased` in the change that needs it.
**Before merging the [release pull request](./dev-workflow.md#the-release-pull-request)**, rename
that heading to the version it proposes, through a pull request of its own (for instance
`chore: name the upgrade notes of v1.2.0`), and merge the release pull request once release-please
has updated it. release-please doesn't do this. If it is forgotten, an update still prints a
non-empty "Unreleased" section; rename it then to the version that released it.
