# App Template – Backlog

This document maintains a prioritized backlog of tasks to perform, as Stories of small, ordered
tasks. Its conventions are in section 0; the questions still to settle before some tasks are
closed are in section 1. Decisions already taken are recorded in [DECISIONS.md](./DECISIONS.md).

This repository is a **template**: section 2 is the backlog that takes it from an empty
repository to a working Tauri + Vue application with its List/Settings/About pages, its local
tooling, its documentation site and its release pipeline. A project generated from this template
keeps using the same conventions for its own, unrelated backlog, once this one is delivered.

This document is split in three parts:

0. **Conventions** — how Stories and tasks are defined and executed.
1. **Questions and decisions to review** — questions to answer (or explicitly defer) before/while
   building the tasks.
2. **Backlog** — the prioritized Stories and tasks, as Stories made of small, ordered tasks (see
   the conventions of section 0).

---

## 0 - Conventions

Tasks whose acceptance criteria have been verified are deleted from this file — it only tracks
remaining work; the features they delivered are described in
[docs/en/guide/features.md](./docs/en/guide/features.md). Each decision that answers a question
here is moved to [DECISIONS.md](./DECISIONS.md).

### 0.1 Definitions conventions

#### 0.1.1 Story definition conventions

A Story groups the small, ordered tasks that deliver one feature or change. It lives in a priority
subsection of the Backlog (§2).

**Required attributes:**

- **Title:** `Story <STORY_ID> - <NAME>`. `<STORY_ID>` is made of the initials of `<NAME>`, in
  uppercase (e.g. `Template Identity` gives `TID`).
- **Introduction:** its purpose, scope, the facts to keep in mind and the design decisions already
  taken. A `Refinement` task upserts it.
- **Tasks:** an ordered list of tasks (see 0.1.2). The order is the definition order, and a task's
  `Pre-requisites` line gives its dependencies. A Story may start with `Refinement` tasks that
  define and analyse its requirements and build its `Action` tasks, keeping them as atomic as
  possible (one small, independently verifiable change per task).

Template of a Story:

```markdown
#### Story <STORY_ID> - <NAME>

<Introduction: purpose, scope, facts to keep in mind, design decisions.>

##### <STORY_ID>-00 - Refinement - <TASK_NAME>

<A `Refinement` task, optional: see 0.1.2.>

##### <STORY_ID>-01 - Action - <TASK_NAME>

<An `Action` task, following the template of 0.1.2.>
```

#### 0.1.2 Task definition conventions

A Story's task is titled `<STORY_ID>-<TASK-ID> - <TASK_TYPE> - <TASK_NAME>`. `<TASK-ID>` is a
two-digit number and `<TASK_TYPE>` is `Refinement` or `Action`.

**Task types:**

- A `Refinement` task defines and analyses the Story's requirements. It upserts the Story's
  introduction with its purpose, and builds the Story's `Action` tasks, keeping them as atomic as
  possible (one small, independently verifiable change per task), each with its `Agent` line and,
  when it applies, its `Persisted data impact` line.
- An `Action` task follows the template below.

**Agent level:** every task (`Refinement` and `Action`) has an `Agent` line: `<tier> / <effort> —
<why>`. Pick the **cheapest** pair that can do the task reliably, to keep its token consumption
minimal; a `Refinement` task sets it on each `Action` task it builds. The tiers are capability
tiers, not a specific vendor's model name, so the convention stays usable whichever coding agent a
project ends up using. Rule of thumb:

    | Task                                                                                                      | Agent                           |
    | --------------------------------------------------------------------------------------------------------- | -------------------------------- |
    | Mechanical change: rename, wording, one-file fix, doc update following a known change                     | `small/fast model, low effort`   |
    | Usual feature or bug fix on a few files, with its tests and docs                                          | `capable model, medium effort`   |
    | Large but well-specified work: many files, long docs rewritten to match the code                          | `capable model, high effort`     |
    | Analysis and task writing (`Refinement`), cross-cutting refactor, a subtle UI/UX rule                      | `most-capable model, medium effort` |
    | Only when a cheaper level failed or the design is open: deep investigation, hard debugging                | `most-capable model, high effort` |

    A higher effort/tier than these is never set by default.

**Persisted data impact:** a task whose change touches what the app persists (a new settings file,
a new field of a JSON file already written, the exported/imported format) states it in a
`Persisted data impact` line of its template: the change, and whether it needs a migration for
files written by an earlier task (the template has no installed base yet, so early tasks rarely
need one; Story IEX's export format does, once released). A task without such a change omits the
line.

Template of an `Action` task:

```markdown
##### <STORY_ID>-<TASK-ID> - Action - <TASK_NAME>

- **Type:** Bug fix | Feature | Precision (refines an existing task).
- **Agent:** <tier> / <effort> — <why this level is enough, see the agent level rule>.
- **Pre-requisites:** <The tasks it depends on, or none.>
- **Persisted data impact:** <Optional — the change to what the app persists; omitted when there is none.>
- **Context:** <Current behavior/situation and why it's a problem or what's missing.>
- **Functional description:** <Expected behavior from the user's point of view: what they should see/do/get, including edge cases and the states involved — not how to build it.>
- **Functional requirements:**
  - <Requirement 1 — one observable, verifiable expectation.>
  - <Requirement 2 — …>
- **Technical details:** <Optional — how to build it: files, data, constraints.>
- **Acceptance criteria:** <Optional — how to verify it is done.>
- **Out of scope:** <Optional — anything explicitly excluded, to avoid over-scoping the task.>
```

#### 0.1.3 Question definition conventions

A question records a point the agent can't settle alone. It is written in section 1.1 and waits
there for the user's answer.

**When a question is created**, when the agent requires user input in one of these contexts:

- A confirmation or question to address following a `Refinement` task (a design point the
  refinement leaves open).
- A confirmation or question to address when the agent requires user input to continue a task's
  execution.

**Required attributes:**

- **Title:** `Q<NN> - <QUESTION_NAME>`, `<NN>` being a two-digit number, unique in the file.
- **Context:** why the question arises, with the task (or Story) it blocks or refines.
- **Examples:** concrete cases showing what each option changes for the user or the code.
- **Options:** two or more distinct options, each with its consequences; the **recommended
  option** is explicitly marked `(Recommended)`.
- **Response:** a placeholder the user fills in.

Template of a question:

```markdown
##### Q<NN> - <QUESTION_NAME>

- **Context:** <Why the question arises, and the task or Story it blocks or refines.>
- **Examples:** <Concrete cases illustrating the options.>
- **Options:**
  1. **<Option A> (Recommended)** — <what it means and its consequences.>
  2. **<Option B>** — <what it means and its consequences.>
- **Response:** _To be answered by the user._
```

**Upon the user's response**, the agent:

1. Completes [DECISIONS.md](./DECISIONS.md) with the decision (and its date), and removes the
   question from section 1.1.
2. Impacts the backlog: updates the Stories and tasks the response changes (their introduction,
   requirements, `Agent` and `Persisted data impact` lines, pre-requisites), and unblocks the
   tasks that waited for it.

### 0.2 Execution conventions

#### 0.2.1 Story execution conventions

When the user asks to perform, implement or execute a Story, execute all of its tasks as follows:

- Execute the tasks in their definition order (a `Refinement` task first, then the `Action` tasks
  it built or completed), respecting their `Pre-requisites`.
- Execute the pre-requisite tasks too, even when they belong to other Stories.
- Use subagents to comply with each task's `Agent` tier and effort level.
- When possible, parallelize the execution of tasks: only tasks with no dependency between them
  and no file in common may run at the same time.
- After the execution of the last task of a Story, run the Per-Change Checklist of
  [AGENTS.md](./AGENTS.md) once for the whole Story, then prepare one commit message for it.

#### 0.2.2 Task execution conventions

A task is executed when the user explicitly asks for it, or as a step of a Story execution (0.2.1).

- **Scope:** when asked to perform "the requested task(s) from TODO.md", to "continue the
  TODO.md", or similar open-ended phrasing, perform only the first not-yet-done task found in §2,
  in document order. Perform more than one task only when explicitly asked to do so.
- **Agent:** perform a task with the tier and effort level its `Agent` line gives, never a
  costlier one; if the task turns out harder than its level, stop and say so instead of raising it
  silently.
- **Post-execution actions:** the Per-Change Checklist of [AGENTS.md](./AGENTS.md).
- **Commit message:** when the execution was triggered by an explicit user request for this task,
  prepare a commit message once the post-execution actions are done. A task executed as a step of
  a Story execution doesn't: the Story's last task does it for the whole Story.

---

## 1. Questions and decisions to review

Decisions already taken (including the foundational ones made while writing this backlog — stack,
packaging, template identity, licensing, multi-environment flavors, update signing) are in
[DECISIONS.md](./DECISIONS.md).

### 1.1 Questions to answer before building

No open question.

---

## 2. Backlog

Prioritized Stories and tasks.

Tasks are ordered to minimize upfront complexity: identity and scaffolding → local tooling and CI
→ documentation site → application shell → the List page's features, from its data model to its
presets → Settings → About → Android. Each task is intentionally small.

The generic entity the List page manages is named **Element** throughout (its attributes are an
open bag, not a fixed domain model): a project built from this template renames/replaces it with
its own domain entity once the List page's machinery (search, filter, sort, view, multi-selection,
presets) is in place.

### 2.1 - Priority 1 — Identity, scaffolding, tooling and pipeline

#### Story PSC - Project Scaffolding

Initializes the actual Tauri + Vue + TypeScript project: nothing in `src/` or `src-tauri/` exists
yet before this Story.

##### PSC-01 - Action - Initialize the Tauri + Vue + TypeScript project

- **Type:** Feature.
- **Agent:** capable model / medium effort — scaffolding via `create-tauri-app`'s `vue-ts`
  template, then adjusted to this repository's conventions.
- **Pre-requisites:** none.
- **Context:** this is the first application code of the repository. `package.json`,
  `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml` already exist in a minimal form, holding
  the fields generated from `app.identity.json`.
- **Functional description:** `pnpm install && pnpm tauri dev` opens a window showing the
  default scaffolded page; nothing is styled or feature-complete yet.
- **Functional requirements:**
  - `src-tauri/` is a Cargo project with `tauri` as a dependency, `src/lib.rs` holding the mobile
    entry point and `src/main.rs` the desktop one, per Tauri's documented project structure.
  - `src/` is the Vue 3 + TypeScript frontend, bundled with Vite.
  - `pnpm` is the package manager, pinned by `packageManager` in `package.json`; Node's minimum
    version is pinned by `engines.node`.
  - The scaffold is merged into the existing files, never written over them;
    `pnpm lint:identity` still passes afterwards.
  - The Rust library has a name that doesn't depend on the app's (e.g. `app_lib`), so that a
    rename still only touches `app.identity.json`.
- **Out of scope:** any page content beyond the scaffolded default (Stories NAV/HOM onward).

##### PSC-02 - Action - Configure linting for the frontend

- **Type:** Feature.
- **Agent:** small/fast model / low effort — configuration files, same shape as the inspiration
  projects'.
- **Pre-requisites:** PSC-01.
- **Context:** no lint rules exist yet.
- **Functional description:** `pnpm lint` (and later `make lint`) fixes and reports style issues
  on every `.ts`/`.vue` file.
- **Functional requirements:**
  - ESLint (flat config) with the Vue 3 recommended rules and a TypeScript preset, Prettier's rule
    switch-offs applied last so the two tools never fight.
  - `vue-tsc` is wired as the type-check script, separate from ESLint.
- **Technical details:** mirror `eslint.config.mjs` and `.prettierrc.yaml`/`.prettierignore` of
  the inspiration projects, replacing their Electron-toolkit preset with a plain
  `@typescript-eslint` one (no Electron APIs here).

##### PSC-03 - Action - Configure linting for the Rust backend

- **Type:** Feature.
- **Agent:** small/fast model / low effort — standard `rustfmt`/`clippy` configuration.
- **Pre-requisites:** PSC-01.
- **Context:** `src-tauri/` has no formatting/lint configuration yet.
- **Functional description:** a contributor (or CI) runs one command to format and one to lint
  the Rust code, both failing the build on a violation in CI.
- **Functional requirements:**
  - `rustfmt.toml` pins the formatting style; `cargo fmt --check` is part of `make lint`.
  - `cargo clippy -- -D warnings` (denying warnings) is part of `make lint`.
  - `rust-toolchain.toml` pins the Rust stable version the whole project builds with.

##### PSC-04 - Action - Add the test runners and a smoke test on each side

- **Type:** Feature.
- **Agent:** small/fast model / low effort — wiring, not application logic.
- **Pre-requisites:** PSC-01.
- **Context:** no automated test can run yet.
- **Functional description:** `pnpm test` (frontend) and `cargo test` (backend) both succeed on
  a freshly scaffolded project.
- **Functional requirements:**
  - `scripts/*.test.mjs` use `node:test` (`pnpm test:identity`): Vitest excludes them.
  - Vitest is configured for the frontend (`happy-dom` environment), with one smoke test (e.g. the
    root component mounts without throwing).
  - One Rust unit test exists in `src-tauri/` (e.g. on a trivial helper) so `cargo test` has
    something to run and CI catches a broken test setup immediately.

##### PSC-05 - Action - Add the repository's base files

- **Type:** Feature.
- **Agent:** small/fast model / low effort — boilerplate text files.
- **Pre-requisites:** none.
- **Context:** `.gitignore`, a license and a README are still missing.
- **Functional description:** a visitor landing on the repository's root sees what it is, how to
  use it as a template, and under which license, without opening any other file.
- **Functional requirements:**
  - `.gitignore` excludes `node_modules/`, `target/`, `dist/`, build outputs and OS/editor cruft.
  - `LICENSE.md` is the MIT license (per [DECISIONS.md](./DECISIONS.md)), naming the template's
    author as copyright holder.
  - `README.md` opens with the app's name and description (read from `app.identity.json`, not
    retyped), the "Using this template" section (already written), and placeholders for the
    Quickstart/Documentation links completed once Story DCS exists.

#### Story MEI - Multi-Environment Identification

Tells apart a development run (`make run-dev`), a local build (`make build-*`) and a release (what
CI publishes), by the window title and the app icon — the same idea as the inspiration projects,
adapted to Tauri's own mechanism: `tauri dev`/`tauri build` accept a `-c/--config` flag merging an
extra JSON file onto `tauri.conf.json`, explicitly documented by Tauri as fit for "different build
flavors", so no runtime icon-swapping hack is needed. See
[DECISIONS.md](./DECISIONS.md) section 2.

##### MEI-01 - Action - Define the flavor type and the three icon sets

- **Type:** Feature.
- **Agent:** capable model / medium effort — icon generation plus a small shared module.
- **Pre-requisites:** PSC-01.
- **Context:** the project has only one (release) icon so far.
- **Functional description:** three visually distinct icon sets exist (release: the app's own
  icon; local: a visibly different accent color; dev: another one again), and a typed `AppFlavor`
  (`'release' | 'local' | 'dev'`) with its display-name-suffix and icon-folder-name helpers exists
  for the frontend and the build configs to share.
- **Functional requirements:**
  - `resources/app-icon.svg` (release), `app-icon-local.svg` and `app-icon-dev.svg` exist, each
    rendered through `tauri icon` into its own `src-tauri/icons-<flavor>/` set.
  - A small TypeScript module exposes `appDisplayName(flavor)` (`"App Template"`, `"App Template -
    Local Build"`, `"App Template - DEV"`) and `appIconFolder(flavor)`, reading the base name from
    `app.identity.json` rather than repeating it.
- **Technical details:** release's suffix is empty, mirroring the inspiration projects'
  `AppFlavor`/`SUFFIXES` pattern.

##### MEI-02 - Action - Add the per-flavor Tauri config overlays

- **Type:** Feature.
- **Agent:** capable model / medium effort — `tauri.conf.json` overlay files and script wiring.
- **Pre-requisites:** MEI-01.
- **Context:** `tauri dev`/`tauri build` currently always use the plain, release identity.
- **Functional description:** running the app in dev or as a local build shows the suffixed title
  and the matching icon; a release build shows neither.
- **Functional requirements:**
  - `src-tauri/tauri.dev.conf.json` and `src-tauri/tauri.local.conf.json` each override
    `productName` (with the flavor's suffix) and the bundle/window icon path to the flavor's icon
    set.
  - The `dev`/`run-dev` and local-build `package.json` scripts pass `--config
    src-tauri/tauri.<flavor>.conf.json` to the Tauri CLI; the release build scripts (what CI uses)
    pass neither, so they get the plain config.
- **Acceptance criteria:** `pnpm tauri dev` shows the DEV-suffixed title/icon; a plain `pnpm tauri
  build` (no flavor) shows the release ones.

##### MEI-03 - Action - Carry the same flavor distinction to the documentation site

- **Type:** Feature.
- **Agent:** capable model / medium effort — mirrors MEI-01/02's module for VitePress.
- **Pre-requisites:** MEI-01, DCS-01.
- **Context:** the documentation site (Story DCS) has one favicon/title once it exists; it should
  be told apart the same way the app is.
- **Functional description:** `docs:dev` shows the dev icon/title, a local `docs:build` the local
  one (set by an env var the Makefile exports, mirroring the inspiration projects' `GREPO_BUILD`),
  and the CI's `docs:build` (no env var) the release one.
- **Functional requirements:**
  - `docs/.vitepress/config.mts` inlines the right flavor's SVG as the favicon (a data URI, no
    `base`-relative path needed) and sets the page title from the same `appDisplayName` helper.

##### MEI-04 - Action - Document the three flavors

- **Type:** Feature.
- **Agent:** small/fast model / low effort — documentation only, following MEI-01..03.
- **Pre-requisites:** MEI-02, MEI-03, MDW-03.
- **Context:** a contributor needs to know why their dev window looks different from a packaged
  build, and that it's expected.
- **Functional description:** `docs/en/contributing/local-usage.md` explains the three flavors,
  their icons and titles, and that they share the same data directory.

#### Story MDW - Makefile and Developer Workflow

##### MDW-01 - Action - Write the Makefile

- **Type:** Feature.
- **Agent:** capable model / medium effort — many small targets, each thin, following the
  inspiration projects' Makefile shape.
- **Pre-requisites:** PSC-02, PSC-03, PSC-04.
- **Context:** there is no single entry point for local commands yet; a contributor would have to
  know the exact `pnpm`/`cargo` invocations.
- **Functional description:** `make <target>` runs every local development, test, lint, build and
  docs command, using the pinned Node/Rust versions without the contributor having to switch
  manually first.
- **Functional requirements:**
  - Targets: `install`, `tests` (`pnpm test` + `pnpm test:identity` + `cargo test`), `lint` (ESLint, `cargo fmt --check`,
    `cargo clippy`, the identity sync check (`pnpm lint:identity`), the Markdown lint of Story CIC),
    `typecheck` (`vue-tsc` + `cargo check`), `run-dev` (`tauri dev`, the `dev` flavor config),
    `docs-dev`, `build-system-unpacked` (an unpacked local build, the `local` flavor config),
    `build-linux`, `build-win`, `build-mac`, `build-android` (Story AND), `build-docs`,
    `run-build-docs`.
  - Each target reads the Node major version from `package.json`'s `engines.node` and the Rust
    version from `rust-toolchain.toml`, the same way the inspiration projects read Node's from
    `package.json` — never a hardcoded version repeated in the Makefile.
  - `build-win`/`run-build-win` and `build-mac`/`run-build-mac` refuse with a clear message when
    run on the wrong OS (Windows/macOS builds need their native toolchains), mirroring the
    inspiration projects.

##### MDW-02 - Action - Pin the Node and Rust versions

- **Type:** Feature.
- **Agent:** small/fast model / low effort — two small pin files.
- **Pre-requisites:** PSC-01.
- **Context:** nothing pins a specific toolchain version yet, so a contributor's result could
  depend on whatever they happen to have installed.
- **Functional description:** every local command and every CI job use the exact same Node and
  Rust versions.
- **Functional requirements:**
  - `package.json`'s `engines.node` and `packageManager` (pnpm) are set.
  - `rust-toolchain.toml` pins the Rust channel/version.

##### MDW-03 - Action - Write the local usage documentation

- **Type:** Feature.
- **Agent:** small/fast model / low effort — a documentation page listing MDW-01's targets.
- **Pre-requisites:** MDW-01, MDW-02.
- **Context:** `docs/en/contributing/local-usage.md` doesn't exist yet.
- **Functional description:** a new contributor installs the prerequisites and runs every
  command from one page, without guessing a `pnpm`/`cargo` invocation.
- **Functional requirements:**
  - Lists the prerequisites (Node + pnpm, Rust + the platform's Tauri system dependencies, per
    [Tauri's prerequisites guide](https://v2.tauri.app/start/prerequisites/)) and a table of every
    Make target with the command it runs and what it does, mirroring the inspiration projects'
    `local-usage.md`.

#### Story DCS - Documentation Site Scaffolding

Builds the VitePress documentation site under `docs/en/`, with the two top-level menus the
request specifies: **Usage** (Installation, Quickstart, one page per feature) and **Contributing**
(Local, Workflow, Application architecture, Roadmap).

##### DCS-01 - Action - Initialize the VitePress site

- **Type:** Feature.
- **Agent:** capable model / medium effort — VitePress scaffolding plus the nav/sidebar structure.
- **Pre-requisites:** PSC-02.
- **Context:** `docs/` doesn't exist yet.
- **Functional description:** `pnpm docs:dev` serves a documentation site locally with the two
  menus (Usage, Contributing) and a sidebar per menu, even if most pages are still stubs.
- **Functional requirements:**
  - `docs:dev`, `docs:build`, `docs:preview` scripts exist, served from/building `docs/en/`.
  - The nav has **Usage** (`/guide/`) and **Contributing** (`/contributing/`); the Usage sidebar
    has Installation, Quickstart and a Features group (one entry per feature page, populated as
    each feature Story closes); the Contributing sidebar has Introduction, Local usage, Workflow,
    Architecture, Roadmap.
  - Heading anchors are generated the same way GitHub does (so a page's links to its own headings
    work on both), as in the inspiration projects.
  - A dead internal link fails `pnpm docs:build`.

##### DCS-02 - Action - Write the Installation and Quickstart pages

- **Type:** Feature.
- **Agent:** capable model / medium effort — per-OS install scripts, following the inspiration
  projects' pattern.
- **Pre-requisites:** DCS-01.
- **Context:** there is nothing built to install yet (no release exists before Story REL), so this
  task writes the page's structure and scripts against the release assets Story REL will produce,
  not against an existing release.
- **Functional description:** a user picks their OS (Linux, Windows, macOS, Android) and gets a
  copy-pasteable way to install the latest release, plus a two-minute Quickstart of the app's main
  pages.
- **Functional requirements:**
  - One Installation subsection per OS, each with its prerequisites and a script (`curl`-based on
    Linux/macOS, a PowerShell one-liner on Windows) that finds the latest GitHub release and
    installs/places the right artifact, mirroring grepo's installation scripts; Android links to
    downloading the APK/AAB asset (and, once relevant, the Play Store listing).
  - Quickstart walks through opening the app for the first time, the Home, List and Settings
    pages, and where to find the About page.
- **Out of scope:** the exact script contents are finalized once Story REL's artifact names are
  final; this task may use placeholders for the artifact name pattern, precision tasks fill them in.

##### DCS-03 - Action - Write the Contributing: Introduction, Architecture and Roadmap pages

- **Type:** Feature.
- **Agent:** capable model / medium effort — foundational docs several other tasks will extend.
- **Pre-requisites:** DCS-01, PSC-02, PSC-03.
- **Context:** the architecture isn't documented anywhere yet, and the public roadmap has no page.
- **Functional description:** a contributor reads one page to understand the frontend/backend
  split and the code style rules, and the public documentation links out to the project's backlog
  instead of duplicating it.
- **Functional requirements:**
  - `docs/en/contributing/index.md`: a short orientation page linking to the other four.
  - `docs/en/contributing/architecture.md`: the Vue frontend / Tauri Rust backend process
    boundary, the Tauri command contract (how the frontend calls into Rust, where commands are
    declared), what the app persists and where (Story settings-storage decisions), a "Code
    patterns" section (the ESLint/Prettier/rustfmt/clippy rules of PSC-02/03 restated as prose
    rules, not just config), and a "Theme tokens" section (filled in by Story THM).
  - `docs/en/contributing/roadmap.md`: a short page stating that the day-to-day backlog is
    [TODO.md](../../../TODO.md) on GitHub (linked), plus an "Ideas not yet planned" section for
    anything explicitly out of the current backlog, mirroring the inspiration projects'
    `roadmap.md` semantics for that part — including, from the start, **iOS packaging for Apple
    App Store distribution**, parallel to Android (Story AND) but not yet a Story (per
    [DECISIONS.md](./DECISIONS.md) section 1).

##### DCS-04 - Action - Add the per-feature guide page stubs

- **Type:** Feature.
- **Agent:** small/fast model / low effort — mechanical stub creation, one per feature.
- **Pre-requisites:** DCS-01.
- **Context:** the Usage → Features group needs one page per feature, most of them empty until
  their Story closes.
- **Functional description:** the sidebar already lists every planned feature page; each stub
  says "not yet available" until its Story fills it in, so the navigation structure never needs
  to change again as features land.
- **Functional requirements:**
  - One stub page per feature area: Home, List (search/filters/sort/view/multi-select/presets),
    Settings (General — including its configuration path and password sections, Story CPP —,
    Presets, Themes, Import/Export, Notifications, Background Tasks — with its per-task subpage
    covered on the same stub —, Logs), About.
  - Each feature Story (NAV/HOM onward) replaces its stub's content and screenshot as part of its
    own last task, per the Per-Change Checklist (AGENTS.md).

#### Story CIC - Continuous Integration and Conventional Commits

##### CIC-01 - Action - Add the Conventional Commits convention and its CI check

- **Type:** Feature.
- **Agent:** small/fast model / low effort — configuration + one workflow file, copied almost
  as-is from the inspiration projects.
- **Pre-requisites:** PSC-01.
- **Context:** nothing enforces a commit message convention yet, and release-please (Story REL)
  needs one to compute version bumps.
- **Functional description:** a pull request with a commit that doesn't follow Conventional
  Commits is rejected by a CI check, with the reason.
- **Functional requirements:**
  - `commitlint.config.cjs` extends `@commitlint/config-conventional`.
  - `.github/workflows/conventional-commits.yml` runs `commitlint` on every pull request's
    commits, skipping branches named `release-please*`.

##### CIC-02 - Action - Add the Markdown lint

- **Type:** Feature.
- **Agent:** small/fast model / low effort — configuration only.
- **Pre-requisites:** PSC-01.
- **Context:** Markdown files (this one included) have no lint yet.
- **Functional description:** `pnpm lint:md` (part of `make lint`) reports Markdown style issues
  across the repository.
- **Functional requirements:**
  - `markdownlint-cli2` configured to ignore `node_modules/`, build outputs, the VitePress cache
    and `CHANGELOG.md` (release-please generated, never hand-edited).
  - Long lines/wide tables are allowed in documentation prose (as in the inspiration projects),
    since `TODO.md` and the guide pages intentionally keep paragraphs/table rows on one line.

##### CIC-03 - Action - Add the shared CI setup actions

- **Type:** Feature.
- **Agent:** capable model / medium effort — two composite actions, one straightforward, one
  needing the Android SDK/NDK toolchain researched and pinned.
- **Pre-requisites:** MDW-02.
- **Context:** every CI job needs the same Node/pnpm/Rust setup; the Android jobs additionally
  need the Android SDK/NDK and a Java runtime.
- **Functional description:** every workflow's job starts from the same, single source of truth
  for "set up this runner", so a toolchain bump is a one-file change.
- **Functional requirements:**
  - `.github/actions/setup-build/action.yml`: installs the pinned Node (from `engines.node`), the
    pinned pnpm (from `packageManager`), the pinned Rust (from `rust-toolchain.toml`), and the
    dependencies (`pnpm install --frozen-lockfile`), with Rust build caching.
  - `.github/actions/setup-android/action.yml`: additionally installs the Android SDK/NDK, a Java
    runtime and the `cargo` Android targets (`aarch64-linux-android`, etc.) `tauri android build`
    needs.

##### CIC-04 - Action - Write the CI workflow

- **Type:** Feature.
- **Agent:** capable model / high effort — several parallel jobs across 4 platforms, each with
  platform-specific quirks to get right.
- **Pre-requisites:** CIC-03, MDW-01.
- **Context:** `.github/workflows/ci.yml` doesn't exist yet; nothing currently blocks a broken
  pull request from merging.
- **Functional description:** every pull request is checked (lint, type check, tests, and an
  unpacked build for Linux, Windows, macOS and Android, kept as a short-lived workflow artifact,
  never published); a push to `main` only runs lint/type check/tests (packaging happens after a
  release-please merge, Story REL); a release-please branch's pull request runs nothing (it only
  bumps the version and the changelog).
- **Functional requirements:**
  - Jobs: `lint`, `typecheck`, `test` (every pull request and push to `main`, skipped on a
    `release-please*` branch); `build-linux`, `build-windows`, `build-macos`, `build-android`
    (pull requests only), each uploading its build as a workflow artifact (short retention, e.g. 7
    days).
  - Jobs run in parallel; a concurrency group cancels a superseded run on the same ref.

#### Story REL - Release Process

##### REL-01 - Action - Add the release-please configuration

- **Type:** Feature.
- **Agent:** small/fast model / low effort — configuration files, copied from the inspiration
  projects' shape.
- **Pre-requisites:** CIC-01.
- **Context:** nothing manages the version/changelog yet.
- **Functional description:** every push to `main` keeps a release pull request up to date with
  the version bump and changelog entries the Conventional Commits since the last release call for.
- **Functional requirements:**
  - `.release/release-please-config.json`: `release-type: node`, `package-name` read from the
    identity (`app.identity.json`), the same emoji-prefixed changelog sections as the inspiration projects
    (Features, Bug Fixes, Performance, Reverts, Refactoring, Documentation, Tests, Build, CI shown;
    Chores, Style hidden).
  - `.release/release-please-manifest.json` starts at `0.0.0`.
  - The repository's Settings → Actions → General → Workflow permissions allows GitHub Actions to
    create pull requests (documented in Story REL-05's workflow page, since it can't be set from
    code).

##### REL-02 - Action - Write the release workflow

- **Type:** Feature.
- **Agent:** capable model / high effort — one job per platform, each building and uploading
  release assets, plus the gating logic.
- **Pre-requisites:** REL-01, CIC-03, MDW-01.
- **Context:** merging the release pull request only tags and creates the GitHub release so far;
  nothing attaches packages to it.
- **Functional description:** once the release pull request is merged, the Linux, Windows, macOS
  and Android packages are built from the release's tag and attached to the GitHub release
  automatically, without a maintainer building and uploading them by hand.
- **Functional requirements:**
  - `.github/workflows/release.yml`: a `release-please` job (using `googleapis/release-please-
    action`), then `build-linux`, `build-windows`, `build-macos`, `build-android` jobs gated on
    `release_created`, each checking out the release's tag, building with the release (no flavor)
    config, and uploading its artifacts (AppImage/.deb/.rpm, the Windows installer, the macOS disk
    image, the Android APK/AAB) to that release with `gh release upload`.
  - These jobs run only here, never in `ci.yml`, which only builds unpacked/unpublished artifacts.

##### REL-03 - Action - Set up signed desktop auto-updates

- **Type:** Feature.
- **Agent:** capable model / medium effort — following `tauri-plugin-updater`'s documented setup.
- **Pre-requisites:** REL-02.
- **Context:** nothing lets an installed desktop app check for or install an update yet (needed by
  Story ABT).
- **Functional description:** a release publishes everything an installed desktop app needs to
  discover and install the next release itself.
- **Functional requirements:**
  - `tauri-plugin-updater` is added to `src-tauri/` (desktop targets only) and its JS bindings to
    the frontend.
  - A signing keypair is generated once (`tauri signer generate`); the public key is committed to
    `tauri.conf.json`'s updater plugin config, the private key is stored only as a repository/
    environment secret, never committed.
  - `bundle.createUpdaterArtifacts` is enabled so each desktop build produces its signed update
    bundle and signature alongside the normal package; the release workflow uploads them too and
    publishes (or updates) the static update-manifest JSON the plugin reads, pointing at this
    release's assets.
- **Out of scope:** Android, which has no equivalent in this plugin; Story ABT handles that
  platform difference in its own UI.

##### REL-04 - Action - Link the published documentation from the release notes

- **Type:** Feature.
- **Agent:** small/fast model / low effort — one extra step appending a line via `gh release edit`.
- **Pre-requisites:** REL-02, DCS-01.
- **Context:** release-please's own release notes have no notion of the documentation site; the
  request explicitly asks for that link to appear in the release message.
- **Functional description:** opening a GitHub release's page shows, in addition to the usual
  changelog, a link to the version of the documentation published for it.
- **Functional requirements:**
  - After release-please creates the release, a step appends a line such as "📖 Documentation:
    `https://<org>.github.io/<repo>/`" to its notes via `gh release edit <tag> --notes-file -`
    (reading the current body, appending the line, writing it back), without disturbing the
    changelog text release-please wrote.

##### REL-05 - Action - Write the development workflow documentation

- **Type:** Feature.
- **Agent:** capable model / medium effort — ties CIC and REL together into one page.
- **Pre-requisites:** CIC-01, CIC-04, REL-01, REL-02, REL-03, REL-04.
- **Context:** `docs/en/contributing/workflow.md` doesn't exist yet.
- **Functional description:** a contributor reads one page to understand the whole path from
  opening a pull request to a published, documented, auto-updatable release.
- **Functional requirements:**
  - Documents the commit convention and its CI check, the CI workflow's jobs and when each runs,
    the release-please flow (release PR → merge → tag → packages attached → documentation link
    added), and the desktop auto-update signing, mirroring the inspiration projects'
    `dev-workflow.md` structure.

### 2.2 - Priority 2 — Application shell

#### Story NAV - Application Shell and Navigation

##### NAV-01 - Action - Add the application's routes

- **Type:** Feature.
- **Agent:** capable model / medium effort — routing setup, no page content yet.
- **Pre-requisites:** PSC-01.
- **Context:** the scaffolded app has no routing yet.
- **Functional description:** the four top-level destinations exist as navigable, empty-content
  routes: Home (`/`), List (`/list`), Settings (`/settings`, itself redirecting to its General
  sub-page), About (`/about`).
- **Functional requirements:**
  - Vue Router is added with these routes; each renders a placeholder until its own Story fills
    it in.

##### NAV-02 - Action - Build the sidebar

- **Type:** Feature.
- **Agent:** capable model / medium effort — a navigation component read by several later
  Stories (LPR, SPM).
- **Pre-requisites:** NAV-01, MEI-01.
- **Context:** there is no persistent navigation chrome yet.
- **Functional description:** a sidebar, always visible, lists Home, List, Settings and About; a
  "Presets" group under List is reserved (empty for now; Story LPR/SPM populate it); the window's
  title bar shows the current flavor's name (Story MEI).
- **Functional requirements:**
  - The active route is highlighted in the sidebar.
  - The sidebar exposes a typed slot/prop the List presets (Story LPR) and their sidebar ordering/
    visibility (Story SPM) plug into, without NAV needing to know about presets' internals.

##### NAV-03 - Action - Add the application layout and theming shell

- **Type:** Feature.
- **Agent:** capable model / medium effort — the CSS variable scaffold every later page/theme
  Story builds on.
- **Pre-requisites:** NAV-02.
- **Context:** there is no shared layout (sidebar + page content) nor a place to plug theme
  tokens into yet.
- **Functional description:** every page renders inside the same shell (sidebar + content area),
  and every color used anywhere reads from a CSS custom property, not a literal value, so Story
  THM can retheme the whole app by swapping one set of variables.
- **Functional requirements:**
  - A root layout component wraps the router view with the sidebar.
  - A first, minimal token set (background, text, accent, border colors) is defined once (e.g. a
    `:root` block) and used by the shell/sidebar; Story THM extends it, never replaces the
    mechanism.
  - The token values are those of the default theme, Catppuccin Frappé (see
    [DECISIONS.md](./DECISIONS.md) section 5).

#### Story HOM - Home Page

##### HOM-01 - Action - Add the empty Home page

- **Type:** Feature.
- **Agent:** small/fast model / low effort — a single, intentionally empty page.
- **Pre-requisites:** NAV-03.
- **Context:** the request specifies Home as an empty page; this task closes that requirement and
  its documentation/screenshot obligation.
- **Functional description:** opening the app (or clicking Home) shows the application shell with
  an empty content area — no placeholder text implying unfinished work, just the intended empty
  state.
- **Functional requirements:**
  - The Home route renders inside the shell with no content beyond it.
- **Technical details:** replace DCS-04's "Home" stub with a short page stating it's intentionally
  minimal, with its screenshot.

### 2.3 - Priority 3 — The List page

#### Story LST - List Page Core, Data Model and Search

##### LST-00 - Refinement - Define the Element model and its Tauri command contract

- **Type:** Feature.
- **Agent:** most-capable model / medium effort — this shapes every later List Story; getting the
  extension point right matters more than any single task.
- **Pre-requisites:** NAV-03.
- **Context:** the List page needs a generic entity to operate on; since this is a template, it
  ships a documented extension point rather than a concrete domain.
- **Functional description/requirements this Refinement settles, building LST-01..04:**
  - `Element`: `{ id: string, title: string, attributes: Record<string, string | number | boolean
    | string[]> }` — an open attribute bag, so filters/sort/view (Stories LFT/LSR/LVM) can operate
    on whichever attributes a concrete project's elements happen to have.
  - A Tauri command `list_elements() -> Vec<Element>` is the single extension point a project
    built from this template replaces with its own backend/domain logic; the template ships a
    Rust-side mock implementation returning a small, clearly-fake dataset (so the UI has something
    to show and screenshot), documented as "replace me" in both the Rust doc comment and
    `architecture.md`.
  - Builds tasks LST-01 (the command + mock data), LST-02 (the page skeleton), LST-03 (the search
    input), LST-04 (routing + docs stub), each an `Action` task below.

##### LST-01 - Action - Implement the `list_elements` command and its frontend wrapper

- **Type:** Feature.
- **Agent:** capable model / medium effort — a Tauri command plus a typed TS wrapper.
- **Pre-requisites:** LST-00.
- **Context:** no Tauri command exists yet.
- **Functional description:** the frontend can fetch the list of elements from the Rust backend
  through one typed function call.
- **Functional requirements:**
  - The Rust command returns a fixed, documented-as-mock list of `Element`s (e.g. a dozen
    entries with varied attributes, enough to exercise filters/sort/view later).
  - A frontend wrapper (e.g. `src/api/elements.ts`) calls it via `invoke` and exposes a typed
    `listElements(): Promise<Element[]>`.
  - A Rust unit test and a frontend unit test both cover this command/wrapper.

##### LST-02 - Action - Build the List page skeleton

- **Type:** Feature.
- **Agent:** capable model / medium effort — the base page every later List Story extends.
- **Pre-requisites:** LST-01.
- **Context:** the List route is still an empty placeholder (Story NAV).
- **Functional description:** the List page shows every element as a simple row (title plus its
  attributes), with no styling polish, filters, sort or selection yet — the foundation the other
  List Stories build on.
- **Functional requirements:**
  - On load, the page calls `listElements()` and renders one row per element.
  - A loading state and an empty state (no element returned) are both handled.

##### LST-03 - Action - Add the search input

- **Type:** Feature.
- **Agent:** capable model / medium effort — one engine function plus the input wiring.
- **Pre-requisites:** LST-02.
- **Context:** there is no way to narrow the list yet.
- **Functional description:** typing in the search field narrows the shown elements to those
  whose title matches, live as the user types.
- **Functional requirements:**
  - The search field filters on the element's `title`, case-insensitively, as a **regular
    expression** (as in the inspiration projects): `^foo-.*-(web|bff)$`, `pay|pricing`.
  - An invalid regular expression is flagged under the field and filters nothing (shows every
    element), rather than throwing.

##### LST-04 - Action - Reserve the List page's shareable state and its docs stub

- **Type:** Feature.
- **Agent:** small/fast model / low effort — a URL query-param contract plus a documentation stub.
- **Pre-requisites:** LST-03.
- **Context:** the later List Stories (LVM, LSR, LFT, LMA, LPR) each add their own piece of page
  state; without an agreed shape up front, each would invent its own convention.
- **Functional description:** the List page's full state (search, filters, sort, view mode,
  visible attributes) is expressed as one reactive object and reflected in the URL's query string,
  so later Stories only add their own key to it.
- **Functional requirements:**
  - A single composable (e.g. `useListState()`) holds the state and (de)serializes it to/from the
    route's query string.
  - `docs/en/guide/usage/features/list.md` (DCS-04's stub) gains a short "Search" section with its
    screenshot; the rest of the page is filled in as LVM/LSR/LFT/LMA/LPR close.

#### Story LVM - List View Modes and Attributes

##### LVM-01 - Action - Add the Grid/List view toggle

- **Type:** Feature.
- **Agent:** capable model / medium effort — two layouts over the same data.
- **Pre-requisites:** LST-04.
- **Context:** elements are shown as plain rows only; there is no grid.
- **Functional description:** a toggle switches the same (filtered/sorted) elements between a
  **Grid** (cards) and a **List** (table-like rows) layout; the choice is part of the page's state
  (LST-04) so it round-trips through presets later.
- **Functional requirements:**
  - Grid shows one card per element (title + visible attributes, see LVM-02).
  - List shows one row per element in a table, one column per visible attribute.

##### LVM-02 - Action - Add the View menu's attribute visibility

- **Type:** Feature.
- **Agent:** capable model / medium effort — a menu over the Element's dynamic attribute set.
- **Pre-requisites:** LVM-01.
- **Context:** every attribute is always shown; there is no way to declutter the view.
- **Functional description:** a View menu lists every attribute key present on the loaded
  elements, each with a show/hide checkbox; the title is always shown. Both Grid cards and List
  rows honor the current selection.
- **Functional requirements:**
  - The menu is built dynamically from the union of attribute keys across the loaded elements (no
    hardcoded attribute name anywhere in this task's code), matching the generic `Element` model.
  - The visible-attributes set is part of the page's state (LST-04).
- **Technical details:** close out `list.md`'s "View" section with its screenshot.

#### Story LSR - List Sort

##### LSR-01 - Action - Implement the multi-attribute sort engine

- **Type:** Feature.
- **Agent:** capable model / medium effort — a pure, well-testable sorting function.
- **Pre-requisites:** LST-04.
- **Context:** elements are shown in whatever order the backend returned them; there is no
  explicit ordering yet.
- **Functional description:** the shown elements (after search/filters) are ordered by an ordered
  list of `{attribute, direction}` entries: the first entry decides, the next ones break its ties;
  by default, elements are sorted by `title` ascending.
- **Functional requirements:**
  - The sort is stable (equal-by-every-chosen-attribute elements keep their original relative
    order).
  - Numeric attributes sort numerically, string attributes case-insensitively, boolean attributes
    false-then-true (or the reverse, per direction).

##### LSR-02 - Action - Build the Sort menu

- **Type:** Feature.
- **Agent:** capable model / medium effort — a menu wired to LSR-01's engine.
- **Pre-requisites:** LSR-01.
- **Context:** there is no UI to change the sort order yet.
- **Functional description:** a Sort menu lists every attribute with a checkbox to use it in the
  order, a direction toggle (ascending/descending, worded per the attribute's type), and ↑/↓
  buttons to move a used attribute earlier or later in the tie-break order.
- **Functional requirements:**
  - The chosen order is part of the page's state (LST-04).
- **Technical details:** close out `list.md`'s "Sort" section with its screenshot.

#### Story LFT - List Filters

##### LFT-00 - Refinement - Design the generic filter model

- **Type:** Feature.
- **Agent:** most-capable model / medium effort — generalizing grepo's tri-state groups and
  animonitor's numeric ranges to an arbitrary attribute set needs a single, careful rule.
- **Pre-requisites:** LST-04.
- **Context:** neither inspiration project's filters are generic (they're hardcoded to Org/Tags or
  to specific anime attributes); this template needs the same UX over the open `Element.attributes`
  bag.
- **Functional description/requirements this Refinement settles, building LFT-01/02:**
  - One filter group per attribute key found across the loaded elements. A `string`/`string[]`/
    `boolean` attribute gets a **categorical** group: every distinct value seen, each a tri-state
    control (unset → include (green) → exclude (red) → unset); within a group, an element passes
    when it matches at least one **included** value and no **excluded** value (OR within a group).
    A `number` attribute gets a **range** group: an optional inclusive Min and Max.
  - Across groups, an element must pass every group that has any filter set (AND across groups);
    a group with nothing set never excludes anything.
  - Builds LFT-01 (the popover UI) and LFT-02 (the engine), each an `Action` task.

##### LFT-01 - Action - Build the Filter popover

- **Type:** Feature.
- **Agent:** capable model / high effort — a non-trivial, dynamically-built popover UI.
- **Pre-requisites:** LFT-00.
- **Context:** there is no filter UI yet.
- **Functional description:** a Filter button opens a popover with one section per attribute
  group (per LFT-00's rule); the button turns to an active/alert color while any filter is set.
- **Functional requirements:**
  - Categorical groups show every distinct value as a tri-state chip/checkbox; range groups show
    Min/Max number fields.
  - The current filter set is part of the page's state (LST-04).

##### LFT-02 - Action - Implement the filter engine

- **Type:** Feature.
- **Agent:** capable model / medium effort — a pure function applying LFT-00's rule.
- **Pre-requisites:** LFT-01.
- **Context:** the popover (LFT-01) can express a filter selection, but nothing applies it yet.
- **Functional description:** the shown elements are exactly those passing the search (LST-03)
  and every filter group with something set, applied before sort (LSR) and view (LVM).
- **Functional requirements:**
  - Implements LFT-00's AND-across-groups/OR-within-a-group/inclusive-range rule exactly.
- **Technical details:** close out `list.md`'s "Filters" section with its screenshot.

#### Story LMA - List Multi-Selection and Actions

##### LMA-01 - Action - Add selection (checkboxes, Select all)

- **Type:** Feature.
- **Agent:** capable model / medium effort — selection state shared across Grid/List.
- **Pre-requisites:** LVM-01.
- **Context:** elements can't be selected yet; actions need a selection to act on.
- **Functional description:** each element (card or row) has a checkbox; a "Select all" link
  selects every currently shown (filtered) element and reads "Unselect all" once any is selected; a
  List-view header checkbox mirrors it, showing a mixed state when only some are selected.
- **Functional requirements:**
  - Selection is kept only while the page's filters/sort/view don't change its underlying set in a
    way that drops an element from view (an element that becomes hidden by a filter leaves the
    selection, as in the inspiration projects); switching view mode or leaving the List page
    clears the selection.

##### LMA-02 - Action - Add the action menu and Run button

- **Type:** Feature.
- **Agent:** capable model / medium effort — a registry pattern plus one placeholder action.
- **Pre-requisites:** LMA-01.
- **Context:** a selection exists (LMA-01) but nothing can be done with it yet.
- **Functional description:** while at least one element is selected, the toolbar shows the
  selected count, an action menu and a **Run** button; running an action reports, under the
  toolbar, which elements it skipped or failed on (if any), mirroring the inspiration projects'
  per-element skip/failure report.
- **Functional requirements:**
  - A typed `ElementAction` registry (`{ key, label, run(elements): Promise<ActionResult> }`) is
    the extension point a project built from this template fills in with its own actions; the
    template ships exactly one example action (clearly documented as a placeholder to replace,
    e.g. logging the selected elements' titles to the console) so the menu/Run flow is
    demonstrable and testable.
- **Technical details:** close out `list.md`'s "Multi-selection and actions" section with its
  screenshot.

#### Story LPR - List Presets

##### LPR-00 - Refinement - Design what a preset captures and how its page behaves

- **Type:** Feature.
- **Agent:** most-capable model / medium effort — the isolation rule between the List page's own
  state and a preset's is easy to get subtly wrong.
- **Pre-requisites:** LST-04, LVM-02, LSR-02, LFT-02.
- **Context:** neither Story has defined yet what exactly a preset saves nor how visiting one
  must never leak into the List page's own, separately-remembered state.
- **Functional description/requirements this Refinement settles, building LPR-01..05:**
  - A preset captures the whole `useListState()` object (LST-04): search, filters, sort order,
    view mode and visible attributes.
  - The List page (`/list`) keeps **its own** state across visits (as long as the window stays
    open); a preset's own page (`/list/presets/:id`) opens with **the preset's** state instead,
    never touches the List page's own state, and changes made while visiting a preset aren't saved
    unless the user explicitly updates it (LPR-04).
  - Builds LPR-01 (save), LPR-02 (preset page + sidebar entry), LPR-03 (persistence), LPR-04
    (update/delete), LPR-05 (reset), each an `Action` task.

##### LPR-01 - Action - Add "Save preset"

- **Type:** Feature.
- **Agent:** capable model / medium effort — a form plus the save action.
- **Pre-requisites:** LPR-00.
- **Context:** there is no way to persist the current List page state yet.
- **Functional description:** a floppy-disk "Save preset" button, next to the Filter/Sort/View
  icons, names the current state and saves it as a preset.
- **Functional requirements:**
  - Saving under a name that already exists for an existing preset replaces it (same id).

##### LPR-02 - Action - Add the preset's own page and its sidebar entry

- **Type:** Feature.
- **Agent:** capable model / medium effort — a route + NAV-02's reserved sidebar slot.
- **Pre-requisites:** LPR-01.
- **Context:** saved presets (LPR-01) aren't reachable or visible anywhere yet.
- **Functional description:** every saved preset appears under List in the sidebar (per LPR-00's
  isolation rule) and opens its own page, titled after it, showing the elements under that
  preset's own search/filters/sort/view.
- **Functional requirements:**
  - Navigating away from a preset's page and back to "List" shows the List page's own state,
    unaffected by having visited the preset.

##### LPR-03 - Action - Persist presets to disk

- **Type:** Feature.
- **Agent:** capable model / medium effort — JSON file read/write through Tauri's fs/path APIs.
- **Persisted data impact:** adds a `presets.json` file in the app's data directory; no migration
  needed (first version).
- **Pre-requisites:** LPR-02.
- **Context:** presets only live in memory so far; they disappear on restart.
- **Functional description:** presets created, updated or deleted survive an app restart.
- **Functional requirements:**
  - Presets are written to a JSON file in the app's per-platform data directory (via Tauri's
    `path`/`fs` plugins), loaded on startup.

##### LPR-04 - Action - Add Update and Delete on a preset's page

- **Type:** Feature.
- **Agent:** capable model / medium effort — two actions, available only on a preset's own page.
- **Pre-requisites:** LPR-03.
- **Context:** a preset, once saved, can't be changed or removed yet.
- **Functional description:** on a preset's own page (never on the plain List page, per the
  request), the floppy-disk icon becomes **Update preset** (replaces its saved state with the
  current one) and a bin icon is **Delete preset** (after a confirmation dialog).
- **Functional requirements:**
  - Deleting a preset removes its sidebar entry and its own route stops resolving; no undo.

##### LPR-05 - Action - Add Reset on the List page

- **Type:** Feature.
- **Agent:** small/fast model / low effort — one button clearing the page's own state.
- **Pre-requisites:** LPR-02.
- **Context:** there is no quick way back to the defaults yet; the request specifically asks for
  reset to be on the List page, not on preset pages.
- **Functional description:** a broom icon, next to Save preset, on the **List page only**,
  clears the search, every filter, restores the default sort (by title, ascending) and the default
  view (mode + every attribute shown).
- **Functional requirements:**
  - The button is not offered on a preset's own page (presets are changed only via Update, LPR-04).
- **Technical details:** close out `list.md`'s "Presets" section with its screenshots (saving a
  preset, a preset's own page).

### 2.4 - Priority 4 — Settings and About

#### Story SET - Settings Shell and General Page

##### SET-01 - Action - Add the Settings sub-navigation

- **Type:** Feature.
- **Agent:** capable model / medium effort — nested routing, no page content beyond stubs.
- **Pre-requisites:** NAV-03.
- **Context:** `/settings` is a single empty placeholder route so far (Story NAV).
- **Functional description:** opening Settings shows its own sub-navigation (General, Presets,
  Themes, Import/Export, Notifications, Background Tasks, Logs), defaulting to General.
- **Functional requirements:**
  - Each sub-page is its own nested route (`/settings/general`, `/settings/presets`,
    `/settings/themes`, `/settings/import-export`, `/settings/notifications`,
    `/settings/background-tasks` — itself holding a further nested per-task route,
    `/settings/background-tasks/:key`, Story BGT —, `/settings/logs`), filled in by Stories SET
    (General), SPM, THM, IEX, CPP (General's configuration path/password section), NOT, BGT, LOG
    respectively.

##### SET-02 - Action - Add the empty General sub-page

- **Type:** Feature.
- **Agent:** small/fast model / low effort — intentionally empty, per the request.
- **Pre-requisites:** SET-01.
- **Context:** the request specifies General as empty for now.
- **Functional description:** `/settings/general` renders inside the Settings shell with no
  content beyond it, reserved for future settings.
- **Functional requirements:**
  - Replace DCS-04's "Settings" stub's General part with a short note and screenshot.

#### Story SPM - Settings: Presets Management

##### SPM-01 - Action - Build the Presets management page

- **Type:** Feature.
- **Agent:** capable model / medium effort — a list with reordering and inline-renaming controls.
- **Persisted data impact:** adds `showInSidebar` (boolean) and `sidebarName` (optional string) to
  each entry of `presets.json` (Story LPR-03); both default to "shown"/unset for presets saved
  before this task.
- **Pre-requisites:** LPR-03, SET-01.
- **Context:** `/settings/presets` is still an empty sub-page stub; List presets (Story LPR) exist
  but can't yet be reordered, hidden from the sidebar or given a distinct sidebar name.
- **Functional description:** Settings → Presets lists every saved preset in its current sidebar
  order, each with a "Show in sidebar" toggle, ↑/↓ reorder buttons and an optional sidebar-only
  display name (the preset's own name is unaffected).
- **Functional requirements:**
  - Toggling, reordering or renaming saves immediately; a page with no preset says so and links to
    the List page.
  - The first entry can't move further up, the last can't move further down.

##### SPM-02 - Action - Wire the sidebar to this ordering

- **Type:** Feature.
- **Agent:** capable model / medium effort — connects NAV-02's reserved slot to SPM-01's data.
- **Pre-requisites:** SPM-01.
- **Context:** the sidebar's Presets group (NAV-02) still shows presets in their raw storage
  order, unfiltered by visibility.
- **Functional description:** the sidebar's Presets group shows only the presets with "Show in
  sidebar" on, in the configured order, using each one's sidebar name when set (else its own
  name), live as Settings → Presets changes it.
- **Technical details:** close out the Presets guide page (DCS-04's stub) with its screenshot.

#### Story THM - Settings: Themes

##### THM-00 - Refinement - Design the theme token set and the preview mechanism

- **Type:** Feature.
- **Agent:** most-capable model / high effort — every page built so far needs its colors expressed
  as tokens, and the mock-preview mechanism is reused by every later page/story.
- **Pre-requisites:** NAV-03, HOM-01, LST-02, LVM-02, LFT-01, SET-01.
- **Context:** NAV-03 defined a minimal token set; by this point several pages exist and must all
  be re-expressed over one consistent token set before a gallery/custom themes can work.
- **Functional description/requirements this Refinement settles, building THM-01..05:**
  - A complete CSS variable set covers every color used anywhere in the shell, sidebar, Home,
    List (search/filter/sort/view controls, cards, rows) and Settings pages: backgrounds, text,
    borders, accent, hover/selected states, scrollbar.
  - The set must express every included theme ([DECISIONS.md](./DECISIONS.md) section 5), dark
    and light, with each theme declaring its color scheme; text stays readable on its background
    in all of them.
  - Each theme is previewed on a small set of **mock pages** (made-up data, not live app state) —
    one mock per top-level page area (Home, List, Settings) — reused both by the gallery (THM-02)
    and, per the Per-Change Checklist, by every new page a later Story adds.
  - Builds THM-01 (migrate existing pages to the token set), THM-02 (included themes + gallery),
    THM-03/04 (custom theme creation, Basic/Advanced), THM-05 (deletion + docs), each an `Action`
    task.

##### THM-01 - Action - Migrate every existing page to the token set

- **Type:** Refactor.
- **Agent:** capable model / high effort — touches every page built so far, mechanically but
  broadly.
- **Pre-requisites:** THM-00.
- **Context:** colors are still partly literal (NAV-03's minimal set) across the shell/List/
  Settings pages.
- **Functional description:** no visible change for a user; every color reads from THM-00's token
  set.
- **Functional requirements:**
  - No component defines a color literal outside the `:root` token block.

##### THM-02 - Action - Ship the included themes and the gallery

- **Type:** Feature.
- **Agent:** capable model / high effort — palettes plus the mock-preview gallery grid.
- **Pre-requisites:** THM-01.
- **Context:** `/settings/themes` is still an empty stub; only one (default) palette exists.
- **Functional description:** Settings → Themes shows a gallery, one tile per included theme, each
  previewed live on the mock pages (THM-00); clicking a tile applies it at once and it's
  remembered for the next start.
- **Functional requirements:**
  - The gallery ships these twelve themes, in this order:
    - Dark and light Catppuccin: Catppuccin Frappé (default), Catppuccin Latte (light),
      Catppuccin Macchiato, Catppuccin Mocha.
    - Nord: Nord Snow Storm (light), Nord Frost (dark), Nord Aurora (dark).
    - Gruvbox Material: Gruvbox Material dark, Gruvbox Material light.
    - Tokyo Night: Tokyo Night, Tokyo Night Storm, Tokyo Night Light.
  - Catppuccin Frappé is active when no choice has been saved, or the saved theme no longer exists.
  - Exactly one theme is active at a time; the choice is persisted (JSON, app data directory).
- **Technical details:** take the colors from each palette's official published values, and keep
  one definition per theme so adding a token is checked against all of them (e.g. a test that every
  theme defines every token).
- **Persisted data impact:** adds a `theme.json` (or a `selectedTheme` key of a general settings
  file) holding the active theme's id.

##### THM-03 - Action - Add custom theme creation, Basic mode

- **Type:** Feature.
- **Agent:** capable model / medium effort — a color-picker form over THM-00's token set.
- **Pre-requisites:** THM-02.
- **Context:** only the included themes (THM-02) exist; a user can't make their own yet.
- **Functional description:** "Create a theme" starts from the selected theme's values; Basic
  mode offers a color-scheme choice (light/dark, controlling how native form controls render) and
  one color picker per token, with the live preview (THM-00's mock pages) following every change.
- **Functional requirements:**
  - The new theme is named, created and applied; it's added to the gallery after the included
    themes.
- **Persisted data impact:** custom themes are appended to a `custom-themes.json` file (token
  values keyed by name).

##### THM-04 - Action - Add custom theme creation, Advanced mode

- **Type:** Feature.
- **Agent:** capable model / medium effort — a validated free-text token editor, sharing THM-03's
  form.
- **Pre-requisites:** THM-03.
- **Context:** Basic mode (THM-03) can't express anything beyond "one color per token" (no
  gradients/shadows a future token might need); Advanced mode is the escape hatch.
- **Functional description:** a mode switch on the same creation form offers the raw CSS variables
  as a text area, with a collapsible reference of the available variables; an invalid value is
  reported under the text area without discarding the rest of the edit.
- **Functional requirements:**
  - Switching between Basic and Advanced keeps whatever was already set, converting between the
    two representations.

##### THM-05 - Action - Add custom theme deletion and close out the docs

- **Type:** Feature.
- **Agent:** small/fast model / low effort — one action plus documentation.
- **Pre-requisites:** THM-04.
- **Context:** a custom theme, once created, can't be removed yet.
- **Functional description:** each custom theme has a Delete button; deleting the active one
  restores the default theme, Catppuccin Frappé.
- **Functional requirements:**
  - Included themes can't be deleted.
- **Technical details:** fill in `architecture.md`'s "Theme tokens" section (THM-00's full list)
  and close out the Themes guide page (DCS-04's stub) with its screenshots (gallery, creation
  form, the app in a couple of the included themes).

#### Story IEX - Settings: Import/Export

##### IEX-01 - Action - Add Export

- **Type:** Feature.
- **Agent:** capable model / medium effort — a file-save dialog plus a JSON serializer.
- **Pre-requisites:** LPR-03, THM-02, SET-01.
- **Context:** `/settings/import-export` is still an empty stub; presets and themes can't be moved
  between installs or backed up.
- **Functional description:** "Export settings…" asks where to save, then writes a JSON file
  (named `<package-name>-settings-<date>-<time>.json`, so repeated exports don't overwrite each
  other) holding the chosen parts.
- **Functional requirements:**
  - Two independent, both-on-by-default options: "Include presets" and "Include custom themes"
    (included themes are never exported, they ship with the app).
  - The file holds no secret (there is none to hold yet, but this rules it out for any later
    addition too).
- **Persisted data impact:** defines the export file's JSON schema (a versioned top-level
  `formatVersion` field, so a later task can evolve it without breaking older exports).

##### IEX-02 - Action - Add Import

- **Type:** Feature.
- **Agent:** capable model / high effort — validation plus the two-step (preview, then confirm)
  flow that avoids a silent destructive replace.
- **Pre-requisites:** IEX-01.
- **Context:** there is no way to read an exported file back in yet.
- **Functional description:** "Choose a file…" reads and validates an exported file, showing what
  it holds (its preset/theme counts); nothing changes until "Import and replace" is clicked, which
  replaces the current presets and/or themes (only the parts both present in the file and chosen)
  with the file's.
- **Functional requirements:**
  - A file with an invalid part, an unknown `formatVersion`, or that isn't an export of this app is
    refused whole, with the reason shown; nothing is changed.
  - The other Settings/List pages reflect the imported presets/themes immediately after a
    successful import.

##### IEX-03 - Action - Test the round trip and close out the docs

- **Type:** Feature.
- **Agent:** small/fast model / low effort — one test plus documentation.
- **Pre-requisites:** IEX-02.
- **Context:** export and import exist independently; nothing proves they agree with each other.
- **Functional description:** exporting, then importing the same file on a reset profile, yields
  the same presets and themes back.
- **Functional requirements:**
  - An automated test covers this round trip for both options on and both off.
- **Technical details:** close out the Import/Export guide page (DCS-04's stub) with its
  screenshot.

#### Story CPP - Settings General: Configuration Path and Password Protection

Extends the General sub-page (Story SET) with the two settings it was left empty for: where the
app's local data lives, with a safe way to move it, and an optional password that, once set,
encrypts everything the app persists. See [DECISIONS.md](./DECISIONS.md) section 4.

##### CPP-00 - Refinement - Design the storage module, the relocation flow and the encryption scheme

- **Type:** Feature.
- **Agent:** most-capable model / medium effort — a cross-cutting module every other
  persisted-data Story (LPR, THM, IEX, BGT, LOG) ends up going through; getting its contract and
  the no-recovery trade-off right matters more than any single task.
- **Pre-requisites:** SET-02, LPR-03, THM-02, THM-03.
- **Context:** every persisted file so far (presets, themes) is written directly through Tauri's
  fs/path APIs, each Story reinventing its own read/write; nothing lets a user relocate or
  encrypt their data.
- **Functional description/requirements this Refinement settles, building CPP-01..05:**
  - A single Rust-side `AppStorage` module becomes the only way any part of the app reads or
    writes a persisted JSON "slot" (presets, themes, general settings, background task
    schedules/history — Story BGT —, and the log files — Story LOG); it transparently encrypts
    on write and decrypts on read whenever a password is set, and is a plain passthrough
    otherwise, so no caller needs to know which mode it's in.
  - Relocating the configuration path follows animonitor's Data folder pattern: pick a new
    folder, then "Restart and move my data" restarts the app, which copies everything there,
    verifies the copy, and switches to it; the old folder is kept until an explicit, separate
    confirmation deletes it; a folder that already holds this app's data is never overwritten.
  - The password, once set, derives an encryption key (a password-based KDF; the exact algorithm
    is CPP-03's technical detail, not a product decision) kept in memory only for the running
    session, never written to disk; a small unencrypted marker file records that a password is
    set and holds what's needed to verify an attempt (not the password itself). Losing the
    password makes the encrypted data permanently unrecoverable — there is no backdoor, no
    recovery question, nothing: the warning (CPP-02) says exactly this.
  - Exported files (Story IEX) are deliberately left out of encryption: a user exports them to
    move or share data, so they stay plain, portable JSON, as already decided.
  - Builds CPP-01 (path display + relocation), CPP-02 (password definition + warning), CPP-03
    (the `AppStorage` module + marker file), CPP-04 (retrofit presets/themes onto it), CPP-05
    (the startup unlock prompt), each an `Action` task.

##### CPP-01 - Action - Show and relocate the configuration path

- **Type:** Feature.
- **Agent:** capable model / high effort — a multi-step, restart-crossing flow with real
  data-loss risk if done carelessly.
- **Pre-requisites:** CPP-00.
- **Context:** the app's data directory (already used by Story LPR's presets and Story THM's
  themes) is wherever Tauri's default path API points it to; nothing shows it or lets it move.
- **Functional description:** Settings → General shows the current configuration folder path;
  "Change folder…" picks an empty or new folder, then "Restart and move my data" restarts the
  app, which copies the whole folder there, checks the copy, and switches to it; the old folder
  stays until "Delete the old folder…" (after a confirmation).
- **Functional requirements:**
  - A folder already holding this app's own data is never overwritten: it's used as-is instead
    (the current data is left untouched), mirroring animonitor's rule.
  - A failed move keeps the data where it was and explains why; a move waits for any running
    background task (Story BGT) to finish first.

##### CPP-02 - Action - Add the optional password setting and its warning

- **Type:** Feature.
- **Agent:** capable model / medium effort — a form plus a prominent, unambiguous warning.
- **Pre-requisites:** CPP-00.
- **Context:** there is no password/encryption concept yet; this task only adds the setting and
  its warning, the encryption itself is CPP-03.
- **Functional description:** Settings → General offers "Set a password" (a password field plus
  its confirmation), next to a clearly visible warning: "This password cannot be recovered. If you
  forget it, your encrypted data is permanently lost." Changing or removing an already-set
  password requires entering the current one first.
- **Functional requirements:**
  - The warning is shown before the password is set, not only after, so the user commits to it
    knowingly.
  - A mismatched confirmation, or a current-password check that fails when changing/removing it,
    is rejected with a clear message; nothing is changed either way.

##### CPP-03 - Action - Implement the `AppStorage` module and the marker file

- **Type:** Feature.
- **Agent:** most-capable model / high effort — the encryption scheme itself (key derivation, the
  AEAD cipher, the marker/verification file) must be correct; a mistake here risks silent data
  loss.
- **Persisted data impact:** adds an unencrypted marker file (e.g. `security.json`) recording
  whether a password is set and the data needed to verify an attempt and derive the key (a salt
  and a verification token — never the password, never the derived key).
- **Pre-requisites:** CPP-02.
- **Context:** CPP-02 lets a user set a password; nothing reads/writes an encrypted file yet.
- **Functional description:** setting a password (CPP-02) re-encrypts every existing persisted
  slot with it; removing it decrypts them back to plain JSON; every slot read/write goes through
  this module from here on.
- **Functional requirements:**
  - A password-based key derivation function (e.g. Argon2id) with a per-installation random salt,
    and an authenticated encryption cipher (e.g. AES-256-GCM), are used — exact parameters chosen
    for a reputable, current Rust crate rather than a bespoke scheme.
  - A wrong password is detected from the marker file's verification token before attempting to
    decrypt any real data (so a wrong attempt fails fast, with a clear "wrong password" message,
    not raw decryption garbage).
- **Technical details:** update `architecture.md`'s "what the app persists" section with this
  module and the marker file.

##### CPP-04 - Action - Retrofit presets and themes onto `AppStorage`

- **Type:** Precision (refines an existing task).
- **Agent:** capable model / medium effort — mechanical once CPP-03 exists; no behavior change
  when no password is set.
- **Pre-requisites:** CPP-03, LPR-03, THM-02, THM-03.
- **Context:** presets (`presets.json`, Story LPR-03) and themes (Story THM-02/03) are still read
  and written directly via Tauri's fs/path APIs, bypassing `AppStorage`.
- **Functional description:** no visible change when no password is set; once one is set, presets
  and custom themes are encrypted at rest like every other slot.
- **Functional requirements:**
  - Every existing automated test of Stories LPR/THM still passes unchanged (behavior preserved).

##### CPP-05 - Action - Add the startup unlock prompt

- **Type:** Feature.
- **Agent:** capable model / medium effort — a blocking screen before the rest of the app renders.
- **Pre-requisites:** CPP-03.
- **Context:** a password can now be set (CPP-02/03), but the app doesn't yet ask for it when it
  starts.
- **Functional description:** if the marker file (CPP-03) says a password is set, the app shows a
  password prompt before any page renders; a correct entry unlocks the session (the derived key
  stays in memory only for as long as the app runs) and shows the app as normal; a wrong entry
  shows an error and allows retrying, with no limit that could lock the user out other than
  forgetting the password itself (which, per CPP-02's warning, is unrecoverable).
- **Functional requirements:**
  - No page, including Home, renders before a required unlock succeeds.
- **Technical details:** close out the General guide page (DCS-04's stub) with the configuration
  path/password sections and their screenshots.

#### Story NOT - Settings: Notifications

##### NOT-01 - Action - Add the Notifications page with a dummy trigger

- **Type:** Feature.
- **Agent:** capable model / medium effort — one page wired to `tauri-plugin-notification`'s
  documented permission flow.
- **Pre-requisites:** SET-01.
- **Context:** `/settings/notifications` is still an empty stub; the app has no notification
  capability yet.
- **Functional description:** Settings → Notifications has one "Send a test notification" button;
  it checks/requests the OS notification permission, then shows a native notification with
  placeholder text ("App Template — Test notification" / "This is a dummy notification."),
  reporting whether it was sent.
- **Functional requirements:**
  - If permission is denied, the button's area explains it instead of silently doing nothing.
  - The notification capability is declared in the app's Tauri capabilities file.
- **Technical details:** `tauri-plugin-notification`'s `isPermissionGranted()` /
  `requestPermission()` / `sendNotification()`. Note, where relevant (e.g. the local-usage docs),
  that Windows only shows notifications for an **installed** app, not a `dev`/local run, per the
  plugin's own documented limitation. Close out the Notifications guide page (DCS-04's stub) with
  its screenshot.
- **Out of scope:** any notification preference beyond this single test button (e.g. per-event
  toggles) — this page is a placeholder a concrete project extends with its own notification
  settings.

#### Story BGT - Settings: Background Tasks

Ships a generic background task runner — one task at a time, schedulable, with a history — and
two dummy tasks that demonstrate it, after the pattern of animonitor's Background Tasks page
(Running/Queued/Planned/History tabs, a configurable history retention with a purge button). A
concrete project replaces the two dummy tasks with its own, through the same registry.

##### BGT-00 - Refinement - Design the task model, the one-at-a-time runner and its persistence

- **Type:** Feature.
- **Agent:** most-capable model / medium effort — the run/queue/schedule/history data model is
  shared by every later task of this Story and by whichever real tasks a project adds later.
- **Pre-requisites:** CPP-03.
- **Context:** nothing executes, queues or schedules a background task yet.
- **Functional description/requirements this Refinement settles, building BGT-01..06:**
  - A `BackgroundTaskDefinition` registry entry: `{ key, label, description, run(options,
    onProgress) }`; the template ships exactly two, clearly documented as placeholders: a
    **Dummy quick task** (resolves after a couple of seconds, one or two progress steps) and a
    **Dummy long task** (several steps over roughly ten seconds, to exercise the progress UI).
  - A `TaskSchedule`: **Manual only** (the default), a **one-time** run at a chosen date/time, or
    **repeating** every N minutes/hours/days/weeks — the same shape as animonitor's
    `TaskFrequency`, without its app-start/app-close kinds (not requested here).
  - A `TaskRun`: queued → running → succeeded/failed, with a log of its progress steps; tasks run
    strictly **one at a time**; a run requested while one is active is queued, not started, and
    runs in request order; a schedule missed while the app was closed runs once at the next
    start.
  - History is kept for a configurable number of days (default 5, 1 to 365), purged automatically
    at startup and hourly, plus a "Purge now" button — mirroring animonitor's history retention.
  - Everything this Story persists (schedules, history) is written through `AppStorage`
    (Story CPP), encrypted at rest whenever a password is set.
  - Builds BGT-01 (registry + runner), BGT-02 (persistence), BGT-03 (the page shell + Queued/
    Planned/History tabs), BGT-04 (each task's own subpage with its three tabs), BGT-05 (live
    progress), BGT-06 (docs), each an `Action` task.

##### BGT-01 - Action - Add the task registry, the two dummy tasks and the one-at-a-time runner

- **Type:** Feature.
- **Agent:** capable model / medium effort — a Rust queue/runner plus the two placeholder tasks.
- **Pre-requisites:** BGT-00.
- **Context:** no task can be defined or run yet.
- **Functional description:** requesting either dummy task's run queues it if another is already
  running, else starts it immediately; only one ever runs at a time.
- **Functional requirements:**
  - A Tauri command lists the registered tasks (key, label, description) and another requests a
    run (with its options, none needed for the dummies).
  - Each dummy task's run reports a couple of human-readable progress steps as it goes (e.g.
    "Step 1 of 3…").

##### BGT-02 - Action - Persist schedules and run history

- **Type:** Feature.
- **Agent:** capable model / medium effort — persistence plus the purge job, following
  animonitor's `task-history.ts` pattern.
- **Persisted data impact:** adds the schedules and history slots (written through `AppStorage`,
  Story CPP); no migration needed (first version).
- **Pre-requisites:** BGT-01, CPP-03.
- **Context:** a run (BGT-01) and a schedule only live in memory so far; both disappear on
  restart.
- **Functional description:** a saved schedule and every run's history survive an app restart;
  History keeps entries for the configured number of days (default 5), purged at startup,
  hourly, and on demand ("Purge now").
- **Functional requirements:**
  - The retention setting (1–365 days) is itself persisted and editable from the History tab
    (BGT-03).

##### BGT-03 - Action - Build the Background Tasks page and its three cross-task tabs

- **Type:** Feature.
- **Agent:** capable model / medium effort — a list page plus three tabs aggregating across
  tasks.
- **Pre-requisites:** BGT-02.
- **Context:** `/settings/background-tasks` is still an empty stub.
- **Functional description:** the page lists the two available tasks (name, description, a link
  to its own subpage), then three tabs, each tagged with its count: **Queued** (the running task,
  if any, plus every one waiting behind it, in order), **Planned** (every saved schedule, across
  both tasks, each naming its task), **History** (every past run, across both tasks, newest
  first, with the retention setting and "Purge now").
- **Functional requirements:**
  - Each History entry shows its task, when it ran, whether it succeeded or failed, and its
    progress log.

##### BGT-04 - Action - Build each task's own subpage

- **Type:** Feature.
- **Agent:** capable model / medium effort — a nested route reusing BGT-03's tab components,
  filtered to one task.
- **Pre-requisites:** BGT-03.
- **Context:** a task can only be seen from the aggregated tabs so far, never on its own.
- **Functional description:** clicking a task from the list opens its own page
  (`/settings/background-tasks/:key`) with three tabs: **Task definition** (its name, description
  and a "Run now" button), **Plannification** (this task's own schedules: add, edit, remove a
  frequency), **History** (this task's own past runs only).
- **Functional requirements:**
  - "Run now" here behaves exactly like BGT-01's run request (queued if another task is active).

##### BGT-05 - Action - Show live progress

- **Type:** Feature.
- **Agent:** capable model / medium effort — Tauri events from the Rust runner to the frontend.
- **Pre-requisites:** BGT-01, BGT-03.
- **Context:** a running task's progress (BGT-01) isn't shown anywhere live yet; the UI only
  learns about it once it's finished, in History.
- **Functional description:** while a task runs, its entry in the Queued tab (and on its own
  subpage) shows its current progress step, updating without a page reload.
- **Functional requirements:**
  - The Rust runner emits a Tauri event per progress step; the frontend listens for it and
    updates only the running task's row/page.

##### BGT-06 - Action - Document and screenshot Background Tasks

- **Type:** Feature.
- **Agent:** small/fast model / low effort — documentation following BGT-01..05.
- **Pre-requisites:** BGT-04, BGT-05.
- **Context:** the Background Tasks guide page (DCS-04's stub) is still a stub.
- **Functional description:** the guide page explains the two dummy tasks are placeholders, the
  Queued/Planned/History tabs, a task's own subpage, and that a concrete project adds its own
  tasks through the same registry (BGT-00's design).
- **Functional requirements:**
  - Screenshots: the page's task list, the three tabs, and a task's own subpage.

#### Story LOG - Settings: Logs

##### LOG-00 - Refinement - Design the log storage and query model

- **Type:** Feature.
- **Agent:** most-capable model / medium effort — the storage/query shape (and its encryption) is
  shared by every later task of this Story and by whatever the backend ends up logging.
- **Pre-requisites:** CPP-03.
- **Context:** the backend has no structured logging yet; nothing can be searched, filtered or
  cleared.
- **Functional description/requirements this Refinement settles, building LOG-01..04:**
  - A `LogEntry`: `{ timestamp, level, target, message }`; the Rust backend's own logging (its
    commands, Story BGT's task runs included) writes through it, replacing any ad hoc
    `println!`/`eprintln!` use.
  - Log entries are written through `AppStorage` (Story CPP): encrypted at rest once a password
    is set, plain otherwise — "logs" is explicitly one of the things the password's warning
    (CPP-02) says are protected.
  - Two Tauri commands are the only access point: `search_logs(pattern, from, to)` and
    `clear_logs(mode)` (`mode` being "all" or "older than a given date/time"); the frontend never
    reads the log file(s) directly.
  - Builds LOG-01 (backend logging + commands), LOG-02 (search + range UI), LOG-03 (clear-logs
    UI), LOG-04 (docs), each an `Action` task.

##### LOG-01 - Action - Add structured backend logging and the query/clear commands

- **Type:** Feature.
- **Agent:** capable model / high effort — wires logging across the whole Rust backend, not just
  one page.
- **Pre-requisites:** LOG-00.
- **Context:** no log entry exists anywhere yet.
- **Functional description:** every backend log (including Story BGT's task progress/results) is
  recorded as a queryable `LogEntry`; `search_logs`/`clear_logs` (LOG-00) work against it.
- **Functional requirements:**
  - `search_logs` returns entries within the given datetime range whose message matches the given
    pattern (no pattern: every entry in range), newest first.

##### LOG-02 - Action - Build the search and datetime range UI

- **Type:** Feature.
- **Agent:** capable model / medium effort — mirrors LST-03's regex-search convention for
  consistency.
- **Pre-requisites:** LOG-01.
- **Context:** `/settings/logs` is still an empty stub.
- **Functional description:** a regex search input (same case-insensitive-regex,
  invalid-expression-shows-nothing-and-is-flagged convention as the List page's search, LST-03)
  and a datetime range (from/to), defaulting to the **last 10 minutes to now**, narrow the shown
  log entries; an empty result (no match in range) says so explicitly.
- **Functional requirements:**
  - Both range bounds are editable (so a user can widen or move the window); "now" for the default
    upper bound is computed when the page opens, not continuously updated while it's open.

##### LOG-03 - Action - Add the clear-logs action

- **Type:** Feature.
- **Agent:** capable model / medium effort — one destructive action with two modes.
- **Pre-requisites:** LOG-01.
- **Context:** logs accumulate forever so far; there is no way to remove them.
- **Functional description:** a "Clear logs…" button opens a dialog with two mutually exclusive
  choices — **Delete all logs** or **Delete logs older than** a chosen date/time — and a
  confirmation step (destructive, no undo).
- **Functional requirements:**
  - Clearing logs never blocks or fails ongoing logging (a log written during the operation isn't
    lost).

##### LOG-04 - Action - Document and screenshot Logs

- **Type:** Feature.
- **Agent:** small/fast model / low effort — documentation following LOG-01..03.
- **Pre-requisites:** LOG-02, LOG-03.
- **Context:** the Logs guide page (DCS-04's stub) is still a stub.
- **Functional description:** the guide page covers the search/range filters, their defaults, and
  the two clear-logs modes.
- **Functional requirements:**
  - Screenshot: the Logs page with a search and a narrowed range applied.

#### Story ABT - About Page

##### ABT-01 - Action - Build the About page shell

- **Type:** Feature.
- **Agent:** capable model / medium effort — reads identity via the built-in Tauri `app` API.
- **Pre-requisites:** NAV-03, DCS-01.
- **Context:** `/about` is still an empty placeholder (Story NAV).
- **Functional description:** the About page shows the current flavor's app name and icon, its
  version, a link to the GitHub repository and a link to the published documentation site.
- **Functional requirements:**
  - The name/version come from Tauri's `getName()`/`getVersion()` API (enabled by default), not
    retyped; the repository and documentation links come from `app.identity.json`.

##### ABT-02 - Refinement - Design the update check/install flow across platforms

- **Type:** Feature.
- **Agent:** most-capable model / medium effort — desktop can self-replace, Android (and a
  from-source build) can't; getting the per-platform UI branch right needs one clear rule.
- **Pre-requisites:** ABT-01, REL-03.
- **Context:** `tauri-plugin-updater` (Story REL-03) covers Linux/Windows/macOS only; Android has
  no equivalent self-update mechanism (Google Play, or a sideloaded APK's own check, handles it
  instead, per [DECISIONS.md](./DECISIONS.md) section 3).
  Determine whether `window` can actually self replace (an AppImage in a writable location, an
  installed Windows app, a macOS `.app` the user can write to) similarly to the inspiration
  projects' `canSelfInstall` check.
- **Functional description/requirements this Refinement settles, building ABT-03..06:**
  - On platforms `tauri-plugin-updater` supports and that can self-replace, the page offers
    **Update and restart**; on Android, or a desktop build that can't self-replace (e.g. run from
    source), it offers **See the release** (a link to the GitHub release page) instead.
  - Builds ABT-03 (auto-check), ABT-04 (manual check), ABT-05 (changelog display), ABT-06
    (install/see-release action), each an `Action` task.

##### ABT-03 - Action - Add the automatic update check

- **Type:** Feature.
- **Agent:** capable model / medium effort — a startup + periodic check against the signed
  manifest.
- **Pre-requisites:** ABT-02.
- **Context:** nothing checks for an update unless asked.
- **Functional description:** the app checks for an update when it starts, and again on a fixed
  interval while it stays open; while a newer release is known, an "Update" tag follows "About" in
  the sidebar and the About page shows that release without asking again.
- **Functional requirements:**
  - The check reads `tauri-plugin-updater`'s configured (signed) manifest; a failed check (e.g.
    offline) is silent at startup, shown only when the user asks explicitly (ABT-04).

##### ABT-04 - Action - Add the manual "Check for updates" button

- **Type:** Feature.
- **Agent:** small/fast model / low effort — one button reusing ABT-03's check.
- **Pre-requisites:** ABT-03.
- **Context:** the user can't force an immediate check yet.
- **Functional description:** a "Check for updates" button on the About page runs the same check
  as ABT-03 immediately, showing its result (up to date, a newer release found, or the failure
  reason) right there.

##### ABT-05 - Action - Show the changelog since the current version

- **Type:** Feature.
- **Agent:** capable model / medium effort — fetches and filters the GitHub Releases list.
- **Pre-requisites:** ABT-03.
- **Context:** the request specifically asks for the changelog **since the current version**, not
  only the latest release's notes.
- **Functional description:** once a newer release is known, the About page lists every release
  newer than the currently running version (each with its own notes/changelog section), not only
  the very latest one, so a user several versions behind sees everything that changed.
- **Functional requirements:**
  - Releases are fetched from the GitHub Releases API, filtered to those whose version is newer
    than the current one (semantic version comparison), newest first.

##### ABT-06 - Action - Add the install/see-release action

- **Type:** Feature.
- **Agent:** capable model / medium effort — the platform-branching action ABT-02 designed.
- **Pre-requisites:** ABT-02, ABT-05.
- **Context:** a newer release is known (ABT-03) and its changelog shown (ABT-05), but nothing
  lets the user act on it yet.
- **Functional description:** per ABT-02's rule, the page offers either **Update and restart**
  (downloads and installs the update via `tauri-plugin-updater`, then restarts the app, settings
  kept) or **See the release** (opens the GitHub release page in the system browser).
- **Technical details:** close out the About guide page (DCS-04's stub) with its screenshot.

### 2.5 - Priority 5 — Platform reach

#### Story AND - Android Platform Support

##### AND-00 - Refinement - Review the app for Android-specific gaps

- **Type:** Feature.
- **Agent:** most-capable model / medium effort — a focused audit across every Story above, not a
  rewrite.
- **Pre-requisites:** every Story of sections 2.2–2.4 (the application's pages must exist before
  auditing them for a phone-sized viewport and touch input).
- **Context:** every page/Story above was built and screenshotted for a desktop window; Android
  wasn't considered yet, beyond ABT-02's platform branch for updates.
- **Functional description/requirements this Refinement settles, building AND-01..05:**
  - Lists every desktop-only assumption found (window chrome, hover-only interactions, the
    update flow already handled by ABT-02, any desktop-only Tauri plugin used).
  - Builds AND-01 (project init), AND-02 (responsive pass), AND-03 (CI + release wiring), AND-04
    (docs), each an `Action` task.
- **Out of scope:** iOS — tracked as a documented roadmap idea
  (`docs/en/contributing/roadmap.md`, Story DCS-03), not a Story, per
  [DECISIONS.md](./DECISIONS.md) section 1.

##### AND-01 - Action - Initialize the Android project

- **Type:** Feature.
- **Agent:** capable model / medium effort — `tauri android init` plus icon generation.
- **Pre-requisites:** AND-00, MEI-01.
- **Context:** no Android project exists yet; `tauri android init` generates one from the existing
  `src-tauri/` configuration.
- **Functional description:** `make run-android`-equivalent (`tauri android dev`) opens the app on
  an emulator or a connected device, showing the same pages as desktop.
- **Functional requirements:**
  - `tauri icon` generates the Android icon set from the release icon (Story MEI); the Android
    `minSdk` is Tauri's documented minimum Android API level at the time this task is executed
    (check [Tauri's prerequisites](https://v2.tauri.app/start/prerequisites/);
    [DECISIONS.md](./DECISIONS.md) section 1).
  - A new Make target (`run-android`/`build-android`) is added, alongside the existing ones
    (Story MDW).

##### AND-02 - Action - Make the pages usable on a phone-sized viewport

- **Type:** Feature.
- **Agent:** capable model / high effort — a responsive pass across every existing page.
- **Pre-requisites:** AND-01.
- **Context:** every page was built and tested at a desktop window size only; the sidebar, the
  List page's toolbar and the Filter/Sort/View popovers likely don't fit a phone screen as built.
- **Functional description:** on a narrow viewport, the sidebar collapses into a reachable
  (e.g. bottom or hamburger) navigation, and the List page's controls (search, filter, sort, view,
  selection, presets) remain fully usable with touch input and no horizontal overflow.
- **Functional requirements:**
  - No functional requirement of any earlier Story is dropped on Android: every feature (search,
    filters, sort, view, multi-select/actions, presets, Settings, About) works there, laid out
    for the smaller screen.
- **Out of scope:** a dedicated phone-only redesign beyond what responsiveness requires; the
  desktop layout stays the default above the breakpoint this task defines.

##### AND-03 - Action - Wire Android into CI and the release workflow

- **Type:** Feature.
- **Agent:** capable model / medium effort — extends CIC-04/REL-02's existing matrix.
- **Pre-requisites:** AND-02, CIC-04, REL-02.
- **Context:** CIC-04 and REL-02 already reserved an Android job (using CIC-03's
  `setup-android` action); this task makes it build the real app instead of a stub.
- **Functional description:** every pull request's CI produces an installable debug APK as a
  workflow artifact; every release attaches a release APK/AAB to the GitHub release, the same way
  the other three platforms do.
- **Functional requirements:**
  - The release workflow's Android artifact is unsigned/debug-signed by default, clearly labeled
    as such in the release notes: real Play Store signing is a concrete project's own secret to
    add (per [DECISIONS.md](./DECISIONS.md)), not something this template can supply.

##### AND-04 - Action - Document Android

- **Type:** Feature.
- **Agent:** small/fast model / low effort — documentation, following AND-01..03.
- **Pre-requisites:** AND-03.
- **Context:** `local-usage.md` and the Installation guide page don't mention Android yet.
- **Functional description:** a contributor finds Android's prerequisites and commands in
  `local-usage.md`; a user finds how to install the APK/AAB in the Installation guide page
  (DCS-02), including that self-update doesn't apply there (About page shows "See the release").
