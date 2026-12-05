# Agent Guidelines — App Template

Rules every AI coding agent must follow when making changes in this repository. See
[TODO.md](./TODO.md) for the backlog this template is built from, and
[DECISIONS.md](./DECISIONS.md) for the decisions already taken (stack, packaging, identity,
licensing). This repository is itself a **template**: a repository created from it receives
`gorfou/` by updates, and starts with its own version of this file,
[gorfou/starter/AGENTS.md](./gorfou/starter/AGENTS.md).

## Template Layout

Read [docs/en/contributing/template.md](./docs/en/contributing/template.md) before adding or moving
code. It says where code goes, and links to who owns which file.

- Code every application shares goes to the **template**: `gorfou/` (frontend in
  `gorfou/frontend/`, backend in `gorfou/backend/plugin/`, the application's start in
  `gorfou/frontend/src/main.ts` and `gorfou/backend/host/`, scripts, configuration bases) and
  the `.github/workflows/template-*.yml` workflows. It names no application and holds nothing an
  application changes or generates: it reads the identity and the application folder.
- What is specific to this application goes in the application folder, `app/`: its frontend,
  backend, Rust dependencies, Tauri configuration, capabilities and icons (`app/resources/`).
- A change a repository created from the template must follow by hand, such as a new dependency or
  permission in its own files, gets a note under "Unreleased" in
  [gorfou/UPGRADE_NOTES.md](./gorfou/UPGRADE_NOTES.md).
- A new repository starts with the files of `gorfou/starter/`: when a change affects one of them,
  or adds a contributing page, update its starting version too.

## Documentation Sections

A new page, example or screenshot goes to the section of `docs/en/` its reader uses:

- **Usage** (`guide/`, screenshots in `guide/images/`): installing and using the example application
  only, speaking to its user. Nothing about the template.
- **Gorfou** (`gorfou/`, screenshots in `gorfou/images/`): everything about building an application
  from the template, the examples of what it exposes included.
- **Contributing** (`contributing/`): working on the code.

A new repository gets its own starting versions of the Usage pages that describe the example
application (`gorfou/starter/docs/en/guide/`): keep them generic.

## Template Identity

Before writing a file, a path or a user-facing string, check
[DECISIONS.md](./DECISIONS.md) section 1 "Template identity": the app's display name, package
name and identifier are read from their single source module (`app.identity.json`,
see the [README](./README.md)) — never hardcoded a second time. A change to the template's own name only
ever touches that one source (plus the icon files it points to).

## Code Patterns

Read [docs/en/contributing/architecture.md](./docs/en/contributing/architecture.md) before
changing code: its "Code patterns" section holds the code style rules (Vue/TypeScript on the
frontend, Rust in the backend crates: `gorfou/backend/host/`, `gorfou/backend/plugin/` and
`app/backend/`), and the rest of the page the process boundaries and how they talk to each other
through Tauri commands.

## Code Best Practices

Follow the established best practices of Rust (the API guidelines, idiomatic error handling with
`Result`, no `unwrap`/`expect` on failures that can happen at runtime, `clippy` clean) and of
TypeScript (strict typing, no `any`, errors handled, ESLint clean). In addition, for every code
file you write or change, tests and scripts included:

- **File docstring:** the file starts with a docstring explaining its purpose, its content and what
  it exports (`//!` in Rust; a `/** ... */` block in TypeScript and JavaScript; the same block at
  the top of `<script>` in a Vue component).
- **Function docstrings:** every function has a docstring explaining its purpose, its arguments,
  what it returns (and the errors it can raise) and at least one example (`///` in Rust, TSDoc with
  `@param`, `@returns` and `@example` in TypeScript).
- **Logs:** every step the code performs is logged, with the level that fits it (`error`, `warn`,
  `info` for what the user did or the app achieved, `debug` and `verbose` for the detail of the
  steps), through the application's logger once Story LLM of [TODO.md](./TODO.md) provides it.
  Never log a password, a secret or the content of the user's data.

## Build and Test

Read [docs/en/contributing/local-usage.md](./docs/en/contributing/local-usage.md) before building
or testing. Use the Makefile targets (`make install`, `make tests`, `make lint`, `make typecheck`,
`make run-dev`): they select the right Node and Rust toolchains.

## Commit Messages

Read [docs/en/contributing/dev-workflow.md](./docs/en/contributing/dev-workflow.md) before
committing: it holds the Conventional Commits convention release-please reads, the CI, the release
process and the documentation site. Never edit the version, `CHANGELOG.md` or the release-please
manifest by hand.

## Time Limit

A task that runs for more than 15 minutes is aborted, whether you perform it yourself or through a
subagent. Note when it starts, and check the elapsed time rather than only waiting for it to end.

1. Stop it. Keep the work that is finished and consistent; don't discard it.
2. List what remains and split it into subtasks that can each be completed and verified in less than
   15 minutes.
3. Add the subtasks to the progress report, then perform them in order.

When what remains can't be split (a single long build or test run, or a change that leaves the
project broken until it is whole), let it finish and say why in the conversation.

## Progress Report

When performing a Story or several tasks of [TODO.md](./TODO.md), print an updated progress report
in the conversation after each task is done, without waiting to be asked. It is a table with one
row per task of the run, in execution order: the order, the task, its status as an emoji followed by
a word, and what remains when it is not simply done.

| Status | Meaning                  |
| ------ | ------------------------ |
| ✅     | Done                     |
| ⚠️     | Done, not fully verified |
| 🔄     | Running                  |
| ⏳     | Waiting                  |
| ❓     | Needs the user           |
| ❌     | Failed                   |

## Per-Change Checklist

Before considering any change complete:

1. The change is covered by tests (Vitest for the frontend, `cargo test` for the backend crates,
   Node's test runner for the scripts of `gorfou/scripts/`).
2. `make tests`, `make lint` and `make typecheck` all pass, `make build-system-unpacked` when the
   change could affect packaging, and `make build-docs` when the documentation changed (it fails
   on a dead link).
3. The documentation in `docs/en/` is updated to reflect the change. **Every component a task
   exposes for others to use** (a UI component, a page to build on, a function, a command, an
   interface, a configuration entry) gets a usage example there, one that works as written, and a
   screenshot for each example that changes what is on screen (made-up data; see 7). The examples
   of what the template exposes are in `docs/en/gorfou/`, their screenshots in
   `docs/en/gorfou/images/`.
4. A new or changed user-facing feature is reflected in
   [docs/en/guide/features.md](./docs/en/guide/features.md) and the [README](./README.md).
5. A change to the code architecture, the Tauri command contract or the files/settings the app
   persists updates
   [docs/en/contributing/architecture.md](./docs/en/contributing/architecture.md).
6. A change to the theme variables updates the "Theme tokens" section of
   [docs/en/contributing/architecture.md](./docs/en/contributing/architecture.md).
7. **A change to a page's UI or UX regenerates its screenshots** in `docs/en/guide/images/`
   (built with mock/placeholder data, never real user data or secrets), and the guide pages
   showing them stay accurate. A new page adds its first screenshot in the same change. This is a
   hard requirement, not a suggestion: a documentation page claiming to show a screen must show
   its current state.
8. A new page adds its preview for the themes gallery (a mock of that page with made-up data,
   listed where the other previews are — see Story THM), with its button's test updated.
9. A style change updates, where needed, the theme previews so they still look like the pages, and
   the theme tokens/variables they read from: components read colors from variables only, and no
   variable is left unused or shown by no preview.
10. A completed task (all its acceptance criteria verified) is deleted from
    [TODO.md](./TODO.md), per its execution conventions (section 0.2); its Story is deleted once it
    has no task left. A decision taken while executing a task is recorded in
    [DECISIONS.md](./DECISIONS.md) instead of staying only in the commit history.
