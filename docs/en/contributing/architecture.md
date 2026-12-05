# Application architecture

The app is a [Tauri](https://tauri.app/) 2 application. This page describes what the code does
today. Anything marked **planned** does not exist yet: it is described in the backlog,
[TODO.md](https://github.com/%REPOSITORY%/blob/main/TODO.md), and the reasons behind it
in [DECISIONS.md](https://github.com/%REPOSITORY%/blob/main/DECISIONS.md).

## Frontend and backend

| Side     | Code                                  | Runs as                         | Role                                 |
| -------- | ------------------------------------- | ------------------------------- | ------------------------------------ |
| Frontend | `template/frontend/`, `app/frontend/` | Web page in the system webview  | Vue 3 (Composition API), TypeScript  |
| Backend  | `template/backend/`, `app/backend/`   | Native Rust process, with Tauri | Creates the window, answers commands |

`app/` is the [application folder](#application-folder): what is specific to this application.
The template's frontend package and its Tauri project (`template/backend/host/`) start the
application from that folder; the
[README of `template/backend/host/`](https://github.com/%REPOSITORY%/blob/main/template/backend/host/README.md)
explains its files. [Using the template](./template.md#ownership) sums up which files are the
template's and which are the repository's.

The two sides don't share memory. The frontend asks the backend for something through Tauri's
inter-process communication (IPC).

- **Frontend.** `template/frontend/index.html` loads `template/frontend/src/main.ts`, which starts
  the template's frontend package (`@template/frontend`, in `template/frontend/`) with the
  application folder's pages and settings sections (`@application/frontend`, in `app/frontend/`):
  see the [frontend extension point](#frontend-pages-and-settings-sections). Today the only page is
  `home`, which the application fills with its starter screen. Vite, whose root is
  `template/frontend/`, bundles it into the root's `dist/`; in development, Tauri loads it from
  Vite's server on port 1420.
- **Backend.** `template/backend/host/src/main.rs` only calls `run()` of the library `app_lib`
  (`template/backend/host/src/lib.rs`). `run()` registers the opener plugin, the template's plugin
  (`template/backend/plugin/`), the application's plugin (`app/backend/`) and, on desktop, the
  updater plugin, then creates the window with the product name of the running config as its title.
  See the [backend extension point](#backend-plugins).
- **Permissions.** `template/backend/host/capabilities/template.json` grants the main window
  `core:default`, `opener:default` and `template:default` (every command of the template's plugin);
  `template-desktop.json` adds `updater:default` on Linux, macOS and Windows. The application's
  `app/backend/capabilities/default.json` grants `application:default` (every command of the
  application's plugin). See [Capabilities](#capabilities). No content security policy is set (`csp`
  is `null` in `template/backend/host/tauri.conf.json`).
- **Updates.** Desktop builds include `tauri-plugin-updater`, with its JavaScript bindings
  `@tauri-apps/plugin-updater`. No code calls it yet (**planned**, Story ABT). Its public key and
  the update manifest's address are under `plugins.updater` in `app/backend/tauri.app.conf.json`;
  see [Desktop auto-update signing](./dev-workflow.md#desktop-auto-update-signing).
- **Identity.** The app's names, identifier, description, author, license and repository are defined
  in `app.identity.json`. `template/scripts/sync-identity.mjs` copies the values that the package
  and Tauri files must repeat (`package.json`, the root `Cargo.toml` and the application folder's
  `backend/tauri.*.conf.json`), points the README's documentation links at the repository's GitHub
  Pages site, writes the application folder's path into the root `Cargo.toml` and its icons' paths
  into the Tauri files, and generates the
  [release configuration](./dev-workflow.md#release-configuration). `template/frontend/src/appFlavor.ts`
  adds the build flavor's suffix to the display name (see
  [Build flavors](./local-usage.md#build-flavors)).
- **Window title.** The optional `emoji` field of `app.identity.json` goes before the display name
  in the window title only: the product, package, binary and file names never hold it, and
  `sync-identity` writes it into no file. `template/backend/host/build.rs` passes it to the Rust
  code, which titles the window when it creates it; `appWindowTitle()` of
  `template/frontend/src/appFlavor.ts` gives the same title in TypeScript. Without the field, the
  title is the display name alone. It is a string without spaces. For instance, with this in
  `app.identity.json`:

  ```json
  {
    "name": "Reading List",
    "emoji": "📚"
  }
  ```

  (the other fields unchanged), `make run-dev` titles the window `📚 Reading List - DEV`, and a
  release build `📚 Reading List`. No other command is needed. In TypeScript, for instance in a
  file of `app/frontend/src/`:

  ```ts
  import { appWindowTitle } from '@template/frontend/appFlavor'

  appWindowTitle('dev') // '📚 Reading List - DEV'
  ```

- **Icons.** `template/tools/icon-generator/` is a command-line crate of its own, with its own
  `Cargo.lock`, outside the repository's Cargo workspace and not part of the app's build. It draws
  the three flavors' SVGs from `app/resources/app-icons.toml`, and `make icons` then writes the
  `app/resources/icons-<flavor>/` files with `tauri icon`. Its modules: `config` (the values file),
  `style` (the CSS parser), `text` (the layout and fitting), `fonts` (the downloaded fonts), `draw`
  (the drawing and encoding), `logger`, and `main.rs` (the arguments). See
  [Application icons](./local-usage.md#application-icons).

## Template folder

`template/` holds the tooling and the code that belong to the template rather than to the
application, the application's start included. A repository created from the template doesn't
edit it: a [template update](./template.md#updating-from-the-template) replaces it. The
[application folder](#application-folder) and the root files belong to the repository: they extend
the template's code through the [extension points](#extension-points). The template
also owns the `.github/workflows/template-*.yml` [workflow files](./dev-workflow.md#workflow-files),
which the repository's own workflows call.

| Path                             | Holds                                                                                                                                                                                             |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `template/template.json`         | The template's GitHub repository (`repository`) and tag (`version`)                                                                                                                               |
| `template/UPGRADE_NOTES.md`      | What a repository must change by hand when it takes a newer template version                                                                                                                      |
| `template/starter/`              | The files a [new repository](./template.md#creating-a-repository) starts with, at the paths they take from the root                                                                               |
| `template/checksums.json`        | The checksums of the template's files, only in a repository created from the template                                                                                                             |
| `template/template.mk`           | The [make targets](./local-usage.md#make-targets)                                                                                                                                                 |
| `template/config/`               | The base [configuration](#configuration) of ESLint, TypeScript, Vite and commitlint, and of [releases](./dev-workflow.md#release-configuration)                                                   |
| `template/vitepress/`            | The base [configuration](#configuration) of the documentation site, its helpers, tests                                                                                                            |
| `template/scripts/`              | The Node scripts of the build, lint and release, with the script and base tests                                                                                                                   |
| `template/tools/icon-generator/` | The [icon generator](./local-usage.md#application-icons)                                                                                                                                          |
| `template/actions/`              | The composite actions of the [workflows](./dev-workflow.md)                                                                                                                                       |
| `template/frontend/`             | The [frontend package](#frontend-pages-and-settings-sections) `@template/frontend`: `index.html`, the entry point `src/main.ts`, the application's start, the template's pages, the build flavors |
| `template/backend/host/`         | The [Tauri project](#tauri-project) that builds the application (crate `app-host`): its start, base configuration and the template's capabilities                                                 |
| `template/backend/plugin/`       | The [Tauri plugin](#backend-plugins) `tauri-plugin-template`: the template's commands and their permissions                                                                                       |
| `template/.gitignore`            | What the template's builds and tools write inside `template/`, ignored whatever the repository's `.gitignore` says                                                                                |

The scripts and make targets work on the project that holds `template/`: its `app.identity.json`,
application folder, `Cargo.toml` and other files stay at the root, and belong to the repository. The
root `Makefile` only includes `template/template.mk`, followed by the repository's own targets.

### Setup of a new repository

`make template-setup` (see [Creating a repository](./template.md#creating-a-repository))
runs `template/scripts/template-setup.mjs`, dependency-free like the other scripts. It prepares every
file before the first change, and undoes its changes if a step fails. It removes the template's 🐧
from the identity's `emoji`. The files of
`template/starter/` are copied to the same paths, their `{{NAME}}` placeholders filled from the
identity and `template/template.json`; the documentation's `%APP_NAME%`-like placeholders are kept
for the site's build. A starting version is changed there: README links to the template's
documentation are not allowed in it, since the identity sync points the README's documentation
links at the project's site.

### Template update

`make template-update` (see [Updating from the template](./template.md#updating-from-the-template))
is made of
three dependency-free scripts of `template/scripts/`:

- `template-checksums.mjs` defines what the template owns, and records and checks the checksums.
- `template-update.mjs`, of the version the repository holds, checks the working tree, reads the
  version's files as git objects from a temporary repository (nothing is checked out or run),
  replaces the files, and undoes the changes if a later step fails.
- `template-post-update.mjs`, of the received version, run in a new process: upgrade notes,
  generated files, checksums.

The command line `template-post-update.mjs --root <dir> --from <old> --to <new>` is the contract
between two template versions: keep it, as the scripts of an older version call it. A version must
also keep the files the update requires: `template/template.json`, `template/template.mk` and the
two update scripts. A new generation step goes in `template-post-update.mjs`. The make targets call
the template's scripts directly, since an update doesn't write the repository's `package.json`.

### Configuration

A tool reads its configuration at a fixed place. The file there is the repository's: a short one that
takes the template's base and holds the repository's own settings. Change these files, never the
base.

| Repository file              | Template base                        | How the repository's settings apply                                              |
| ---------------------------- | ------------------------------------ | -------------------------------------------------------------------------------- |
| `eslint.config.mjs`          | `template/config/eslint.mjs`         | Entries added after the base's replace its rules, and add rules or ignored paths |
| `commitlint.config.cjs`      | `template/config/commitlint.cjs`     | A rule replaces the base's rule of the same name                                 |
| `tsconfig.json`              | `template/config/tsconfig.app.json`  | `compilerOptions` entries replace the base's; `include` replaces the whole list  |
| `tsconfig.node.json`         | `template/config/tsconfig.node.json` | As `tsconfig.json`                                                               |
| `docs/tsconfig.json`         | `template/config/tsconfig.docs.json` | As `tsconfig.json`                                                               |
| `vite.config.ts`             | `template/config/vite.ts`            | Vite's `mergeConfig`: a value replaces the base's, a list is appended to it      |
| `docs/.vitepress/config.mts` | `template/vitepress/config.ts`       | `mergeSiteConfig`: a value replaces the base's, a list is appended to it         |

- **Replacing a list.** The merges of Vite and of the site only append to lists. To replace or remove
  an entry of the base, assign the property on the merged object before returning it.
- **Paths.** The `include` of a tsconfig base is relative to the repository's file (`${configDir}`)
  or, for the template's own sources, to the base. The paths of the ESLint and Vite bases are
  relative to the repository's root. Packages are the ones of the repository's `package.json`, which
  must keep those the bases use.
- **Documentation site.** The base sets the title, favicon, base path, source folder (`en`) and
  Markdown settings. The menus and sidebars name the pages of `docs/en/`, so they are in
  `docs/.vitepress/config.mts`. `mergeSiteConfig` is VitePress's `mergeConfig`, except that a
  repository's `markdown.config` runs after the base's instead of replacing it.
- **Tests.** `template/scripts/config-base.test.mjs` and `template/vitepress/config.test.ts` check
  that the bases apply and that a repository's value replaces or completes them. The tests in
  `docs/.vitepress/` are the repository's, about its own pages and settings.

The frontend's bases also cover the application folder: `tsconfig.app.json` checks
`*/frontend/src/`, and `vite.ts` runs the tests of the folder that `app.identity.json` names.

The site's base imports `appDisplayName()` from the template's `template/frontend/src/appFlavor.ts`.
The frontend tsconfig base also checks the template's frontend package (`template/frontend/src/`).

#### Examples of configuration

Each example is the repository's file with something added; keep the docstring your file starts
with. Run `make typecheck`, `make tests` and `make lint-check` after changing one.

**`eslint.config.mjs`**: leave out a folder and add a rule. `make lint` also fixes the template's
files, so limit a rule that rewrites code to your own folders.

```js
import template from './template/config/eslint.mjs'

export default [
  ...template,
  // A path of your own to leave out.
  { ignores: ['generated'] },
  // A rule for your own folder only.
  {
    files: ['app/**/*.{ts,vue}'],
    rules: { 'no-console': ['error', { allow: ['error', 'warn', 'info', 'debug'] }] }
  }
]
```

Here and below, `app/` is the [application folder](#application-folder): write yours.

**`commitlint.config.cjs`**: shorten the commit headers.

```js
module.exports = {
  extends: ['./template/config/commitlint.cjs'],
  rules: {
    // Replaces the base's limit of 100 characters.
    'header-max-length': [2, 'always', 72]
  }
}
```

Try a message with `echo "feat: add a page" | pnpm exec commitlint`, which prints nothing when it
passes.

**`tsconfig.json`**: add a compiler option and a `shared/` folder. A stricter option also applies to
the template's sources, which the frontend imports: if they don't pass it, the type check fails.

```jsonc
{
  "extends": "./template/config/tsconfig.app.json",
  "compilerOptions": { "noImplicitReturns": true },
  // The whole list: the template's four paths, then yours.
  "include": [
    "*/frontend/src/**/*.ts",
    "*/frontend/src/**/*.vue",
    "template/frontend/src/**/*.ts",
    "template/frontend/src/**/*.vue",
    "shared/**/*.ts"
  ]
}
```

**`tsconfig.node.json`**: also check the scripts of a `tools/` folder.

```jsonc
{
  "extends": "./template/config/tsconfig.node.json",
  // The whole list: the template's three paths, then yours.
  "include": ["vite.config.ts", "app.identity.json", "template/config/vite.ts", "tools/**/*.ts"]
}
```

**`docs/tsconfig.json`**: add a compiler option to the documentation site's type check.

```json
{
  "extends": "../template/config/tsconfig.docs.json",
  "compilerOptions": { "noImplicitReturns": true }
}
```

**`vite.config.ts`**: write source maps, run the tests of `shared/`, and replace the paths the dev
server doesn't watch.

```ts
import { defineConfig, mergeConfig } from 'vite'
import { templateViteConfig } from './template/config/vite.ts'

export default defineConfig(() => {
  const config = mergeConfig(templateViteConfig(), {
    // A value is added or replaces the template's.
    build: { sourcemap: true },
    // A list is appended to the template's: these tests run too.
    test: { include: ['shared/**/*.test.ts'] }
  })
  // To replace a list instead, assign it on the merged object.
  config.server.watch.ignored = ['**/backend/**', '**/target/**', '**/generated/**']
  return config
})
```

**`docs/.vitepress/config.mts`**: add a search box, line numbers in code blocks and a Support menu.
Add these settings to the object passed to `mergeSiteConfig`:

```ts
// A setting the template doesn't have is added; one it has is replaced.
lang: 'en-GB',
markdown: { lineNumbers: true },
```

Then add `search` to its `themeConfig`, the menu at the end of `nav` and its pages at the end of
`sidebar`:

```ts
// In themeConfig:
search: { provider: 'local' },
// Last in themeConfig.nav:
{ text: 'Support', link: '/support/', activeMatch: '/support/' }
// Last in themeConfig.sidebar:
'/support/': [
  { text: 'Support', base: '/support/', items: [{ text: 'Getting help', link: 'index' }] }
]
```

Write the page, `docs/en/support/index.md`:

````markdown
# Getting help

Open an issue and give the output of:

```sh
make help
git log -1 --oneline
```
````

`make run-build-docs` then shows:

![A documentation page with a search box, a Support menu and its sidebar, and numbered code lines](../guide/images/configuration-site.png)

The repository's tests in `docs/.vitepress/config.test.ts` expect a sidebar for each menu, in the
same order, and every page of a sidebar to exist. They also expect the template's `head`: if you add
an entry to it, change that expectation.

## Application folder

What makes the application its own is in one folder at the root, which a template update never
writes. The optional `appFolder` field of `app.identity.json` names it, the `packageName` by
default: here it is `app`. The name is a kebab-case folder name that no other folder of the project
takes (not `src`, `docs`, `build` and the like), which `sync-identity` checks.

| Path                                   | Holds                                                                                                                          |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `app/frontend/`                        | The package `@application/frontend`, which `template/frontend/src/main.ts` imports                                             |
| `app/frontend/src/`                    | `index.ts` (its exports), `customization.ts`, `commands.ts`, `pages/` and `assets/`                                            |
| `app/backend/`                         | The Tauri plugin `tauri-plugin-application`: the application's commands and its Rust dependencies                              |
| `app/backend/permissions`              | Their permissions: `default.toml` (`application:default`) and the generated ones                                               |
| `app/backend/capabilities/`            | The application's [capabilities](#capabilities), which grant `application:default` to the main window                          |
| `app/backend/tauri.app.conf.json`      | The application's [Tauri configuration](#tauri-configuration): names, identifier, icons, updater                               |
| `app/backend/tauri.<flavor>.conf.json` | What the `dev` and `local` flavors change: product name, icons and their own settings                                          |
| `app/resources/`                       | `app-icons.toml`, the flavors' SVGs, and the `icons-<flavor>/` files [`make icons`](./local-usage.md#application-icons) writes |

Today it holds the starter screen (`pages/StarterPage.vue`, with the Vite, Vue and Tauri logos and a
greeting form), the customization that shows it as the `home` page, and the `greet` command the
form calls. The template ships none of them: its `home` page is empty.

**Planned:** the menu structure, the background tasks and the "Gruvbox Light" theme (Story AC), the
List page's data definition and mock data (Story LST) and the About page's information (Story ABT).
Frontend declarations go in `app/frontend/`, Rust code in `app/backend/`, and a file both sides read
in a folder of its own next to them.

The names `@application/frontend` and `tauri-plugin-application` don't follow the folder's, so
renaming it changes no code:

- The root `Cargo.toml` names the folder (the path of its backend crate), and its own Tauri files
  name its icons: `sync-identity` writes both from `app.identity.json`, and its `--check`, run by the
  lint, fails when they differ.
- The template's Tauri project (`build.rs`), the Tauri script (`template/scripts/tauri.mjs`), the
  release scripts, the site's favicon and the make targets read the name from `app.identity.json`.
- `pnpm-workspace.yaml` (`*/frontend`) and `template/config/tsconfig.app.json` match it by pattern.
- Vite's configuration (the unit tests) reads the name from `app.identity.json`.
- `pnpm-lock.yaml` records the folder's path: run `make install` after renaming it.

## Extension points

The template's code runs the application, and the repository's code adds to it, without either
editing the other's files. Each side has one extension point, used by the application folder.

### Frontend: pages and settings sections

`template/frontend/` is a package of the pnpm workspace (`pnpm-workspace.yaml`), named
`@template/frontend`, which the root `package.json` depends on (`workspace:*`), as it does on
`@application/frontend`. Their TypeScript sources are used as they are: Vite and Vitest compile
them with the repository's.

| Module                   | Holds                                                                                   |
| ------------------------ | --------------------------------------------------------------------------------------- |
| `src/entries.ts`         | The page and settings section types, the customization types and `resolveEntries`       |
| `src/templateEntries.ts` | The template's own lists, `templatePages` and `templateSettingsSections`                |
| `src/app.ts`             | `createTemplateApp` (creates the Vue application) and `startApp` (also mounts it)       |
| `src/appEntries.ts`      | `useAppEntries()`, which gives a component the resolved lists                           |
| `src/TemplateShell.vue`  | The root component: until the navigation exists (Story NAV), the first page of the list |
| `src/pages/HomePage.vue` | The template's `home` page, empty: the application gives it its content                 |
| `src/appFlavor.ts`       | The build flavors, its own entry (`@template/frontend/appFlavor`), free of the DOM      |

The application is built from two lists, its **pages** and its **settings sections**. Each entry
has a stable identifier (`id`: lowercase letters, digits and dashes, starting with a letter), a
`title` and the `component` it shows. The template's lists are in `templateEntries.ts`: today one
page, `home`, which is empty, and no settings section yet.

`template/frontend/src/main.ts` calls `startApp(customization)`, where `app/frontend/src/customization.ts` holds the
application's changes to each list. Here it replaces the component of `home` with the starter
screen; a customization can also add and hide entries, as the
[examples](#examples-of-customization) show.

- **`add`**: the repository's entries, shown after the template's, in their order.
- **`hide`**: the identifiers of template entries not to show.
- **`replace`**: by template identifier, the fields that replace the entry's; it keeps its
  identifier and its place.
- **Mistakes fail at start**, with an `AppEntryError` that says what to fix: an identifier to hide
  or replace that the template doesn't have (the message lists the template's), an identifier both
  hidden and replaced, an added identifier already used (a template one points to `replace`), or an
  invalid identifier.

A component reads the resolved lists with `useAppEntries()`: the navigation (Story NAV) and the
Settings sub-navigation (Story SET) build their routes and entries from them, so that an added,
hidden or replaced entry needs no change to them. The tests are `template/frontend/src/*.test.ts`
(each case, for both lists) and `app/frontend/src/customization.test.ts`, which checks that the
application's customization applies.

#### Examples of customization

Each example below gives a whole `app/frontend/src/customization.ts` (`app` being the
[application folder](#application-folder)) and the components it imports, to copy into your
application folder; run `make run-dev` to see it. Until the navigation exists (Story NAV), the window
shows only the **first** page of the list, so what a page example changes on screen depends on its
place. The names and figures in the examples are made up.

`app/frontend/src/customization.test.ts` expects the starter screen as the home page: once you
replace or hide it, change those tests to expect your own pages.

##### Replace a page

The entry keeps its identifier, `home`, and its place; the fields you give replace its own.

```vue
<!-- app/frontend/src/pages/WelcomePage.vue -->
<script setup lang="ts">
/** The application's home page: a welcome message. Exports the component as the default. */
console.debug('[application] Showing the welcome page')
</script>

<template>
  <main>
    <h1>Welcome to Acme Notes</h1>
    <p>You have 3 notes waiting for review.</p>
  </main>
</template>
```

```ts
// app/frontend/src/customization.ts
/** The application's changes to the template's lists. Exports `customization`. */
import type { AppCustomization } from '@template/frontend'
import WelcomePage from './pages/WelcomePage.vue'

/** Replaces the template's home page. */
export const customization: AppCustomization = {
  pages: {
    replace: { home: { title: 'Welcome', component: WelcomePage } }
  }
}
```

![The window showing the heading "Welcome to Acme Notes" and a line about three notes](../guide/images/customization-replace-page.png)

##### Add a page and hide one

An added page comes after the template's, in the order of `add`. Here `home` is hidden too, so the
added page is the first one, which the window shows.

```vue
<!-- app/frontend/src/pages/ReportsPage.vue -->
<script setup lang="ts">
/** A page listing made-up monthly reports. Exports the component as the default. */
console.debug('[application] Showing the reports page')
</script>

<template>
  <main>
    <h1>Reports</h1>
    <ul>
      <li>September: 12 notes</li>
      <li>October: 18 notes</li>
      <li>November: 9 notes</li>
    </ul>
  </main>
</template>
```

```ts
// app/frontend/src/customization.ts
/** The application's changes to the template's lists. Exports `customization`. */
import type { AppCustomization } from '@template/frontend'
import ReportsPage from './pages/ReportsPage.vue'

/** Adds the reports page and hides the template's home page. */
export const customization: AppCustomization = {
  pages: {
    add: [{ id: 'reports', title: 'Reports', component: ReportsPage }],
    hide: ['home']
  }
}
```

![The window showing the "Reports" heading and three months with their number of notes](../guide/images/customization-add-hide-page.png)

With `add` alone, the list is `home` then `reports`, and the window still shows `home`, the
template's empty page. With `hide` alone, no page is left and the window is empty.

##### Add a settings section

The template has no settings page yet (Story SET), so adding a section changes nothing on screen by
itself. A component reads the sections with `useAppEntries()`; here a page of the application shows
them, in place of the home page.

```vue
<!-- app/frontend/src/pages/AccountSection.vue -->
<script setup lang="ts">
/** A settings section showing a made-up account. Exports the component as the default. */
console.debug('[application] Showing the account section')
</script>

<template>
  <p>Signed in as Ada Example (ada@example.com).</p>
</template>
```

```vue
<!-- app/frontend/src/pages/PreferencesPage.vue -->
<script setup lang="ts">
/** A page showing every settings section under its title. Exports the component as the default. */
import { useAppEntries } from '@template/frontend'

const { settingsSections } = useAppEntries()
console.debug(`[application] Showing ${settingsSections.length} settings section(s)`)
</script>

<template>
  <main>
    <h1>Preferences</h1>
    <section v-for="section in settingsSections" :key="section.id">
      <h2>{{ section.title }}</h2>
      <component :is="section.component" />
    </section>
  </main>
</template>
```

```ts
// app/frontend/src/customization.ts
/** The application's changes to the template's lists. Exports `customization`. */
import type { AppCustomization } from '@template/frontend'
import AccountSection from './pages/AccountSection.vue'
import PreferencesPage from './pages/PreferencesPage.vue'

/** Adds a settings section, and shows the sections in place of the home page. */
export const customization: AppCustomization = {
  pages: {
    replace: { home: { title: 'Preferences', component: PreferencesPage } }
  },
  settingsSections: {
    add: [{ id: 'account', title: 'Account', component: AccountSection }]
  }
}
```

![The window showing the "Preferences" heading, then the "Account" section with a made-up account](../guide/images/customization-add-settings-section.png)

##### Hide or replace a settings section

`settingsSections.hide` and `settingsSections.replace` take the identifiers of the **template's**
sections, in the same form as for pages. The template has no settings section yet, so today there is
none to hide or replace, and naming one stops the application. For instance,
`settingsSections: { hide: ['account'] }` fails with:

```text
AppEntryError: Unknown settings section "account" in "hide": the template's settings section identifiers are none.
```

To remove or change a section of your own, edit its entry in `add`.

### Backend: plugins

The template's backend code and the application's are two Tauri plugin crates, which the
[Tauri project](#tauri-project) depends on: the template's by path, the application's through the
root `Cargo.toml`. All three are members of the repository's Cargo workspace, with one `Cargo.lock`
and one `target/` folder at the root.

| Crate                      | Folder                     | Plugin name   | Commands today |
| -------------------------- | -------------------------- | ------------- | -------------- |
| `tauri-plugin-template`    | `template/backend/plugin/` | `template`    | None           |
| `tauri-plugin-application` | `app/backend/`             | `application` | `greet`        |

(`app` is not used as a plugin name: it is Tauri's own.) Each holds:

- **Its commands**, in `src/commands.rs` (none yet for the template), registered by `init()` in
  `src/lib.rs`.
- **Its permissions.** `build.rs` lists the commands, and generates an `allow-<command>` and a
  `deny-<command>` permission for each in `permissions/autogenerated/`, with the schema in
  `permissions/schemas/` (both committed). `permissions/default.toml` defines `<plugin>:default`,
  which allows every command of the plugin, so that a capability granting it needs no change when
  a command is added.

Each one is wired in two places:

1. `template/backend/host/src/lib.rs` registers it, `.plugin(tauri_plugin_application::init())`, in
   `register()`.
2. A capability grants its default permission to the main window: `template:default` in
   `template/backend/host/capabilities/template.json`, `application:default` in
   `app/backend/capabilities/default.json`.

The frontend calls a plugin command as `plugin:<plugin>|<command>`, which the frontend package of
the same side wraps. Without the permission, Tauri refuses the call
(`application.greet not allowed`).

Third-party plugins, such as the opener and the updater, are direct dependencies of the Tauri
project: Tauri's build reads the permissions of its direct dependencies only. Since that project is
the template's, an application can't add one that the frontend calls (see
[Customizing](./template.md#customizing)).

#### Backend dependencies

The application's Rust dependencies are in `app/backend/Cargo.toml`, the template's in its crates.
Adding one changes `Cargo.lock`, at the root, and nothing in `template/`:

```toml
# app/backend/Cargo.toml
[dependencies]
tauri = { version = "2", features = [] }
log = "0.4"
chrono = "0.4"
```

`make typecheck` then updates `Cargo.lock`; commit both.

### Tauri project

`template/backend/host/` is the Tauri project the CLI builds: the crate `app-host`, whose binary the
CLI renames after the package name (`mainBinaryName`). It holds no application value, so that an
application changes nothing in it:

- **Configuration.** Its `tauri.conf.json` has the window, the version (`package.json`'s), the
  frontend build and the bundle, but no name nor identifier. The application folder's
  `backend/tauri.app.conf.json` and, for the `dev` and `local` flavors, `backend/tauri.<flavor>.conf.json`
  are merged over it (see [Tauri configuration](#tauri-configuration)).
- **Capabilities.** Its `capabilities/` are the template's, and `build.rs` adds the application
  folder's `backend/capabilities/` (see [Capabilities](#capabilities)).
- **Workspace.** The root `Cargo.toml` is the repository's Cargo workspace: its members (the
  template's crates, the application's as a path dependency, and the repository's own), the path of
  the application's crate (`[workspace.dependencies]`), the description, authors and license the
  bundles show (`[workspace.package]`) and the release profile. `Cargo.lock` and `target/` are next
  to it.
- **Build output.** Tauri's build writes the capabilities' schemas in `template/backend/host/gen/`,
  which `template/.gitignore` ignores. Everything else goes to the root's `target/`.

#### Tauri configuration

`template/scripts/tauri.mjs` runs the Tauri CLI with the application folder's files as `--config`,
which it merges over `tauri.conf.json` in that order. The make targets, the `package.json` scripts
and the workflows use it. For instance, `make build-system-unpacked` runs:

```sh
node template/scripts/tauri.mjs build --flavor local --no-bundle
# runs: tauri build --config app/backend/tauri.app.conf.json
#                   --config app/backend/tauri.local.conf.json --no-bundle
```

`--flavor` is `release` (the default: `tauri.app.conf.json` alone), `local` or `dev`; the other
arguments go to the CLI, after the application's files, so that a later `--config` wins, as the
release workflow's `--config template/backend/host/tauri.updater.conf.json` does. A bare
`pnpm tauri build` fails on the missing identifier rather than build an application without its
identity. Cargo run on its own (`cargo check`, `cargo test`, an editor's Rust server) gets
`tauri.app.conf.json` from `build.rs`.

`sync-identity` writes the product name, the binary name, the identifier, the update manifest's
address and the icons' paths of these files (paths relative to `template/backend/host/`). Any other
Tauri setting is the application's to add, for instance a larger window:

```json
{
  "app": {
    "windows": [{ "label": "main", "create": false, "width": 1024, "height": 768 }]
  }
}
```

added to `app/backend/tauri.app.conf.json`. A list replaces the base's as a whole (JSON merge
patch), so the window keeps `"label": "main"` and `"create": false`, which `run()` relies on.

A setting of one flavor goes in its overlay, `app/backend/tauri.<flavor>.conf.json`, next to what
the file already holds. For instance, a wider window in development only, added to
`tauri.dev.conf.json`:

```json
{
  "app": {
    "windows": [{ "label": "main", "create": false, "width": 1600, "height": 900 }]
  }
}
```

An overlay must not set `identifier` nor `mainBinaryName`: all flavors share them, and the
identifier names the data directory. A test of the template checks it.

#### Capabilities

A capability grants permissions to windows. The template's are in
`template/backend/host/capabilities/` (`template.json`, `template-desktop.json`), the application's
in `app/backend/capabilities/`; `build.rs` gives Tauri both. To let the main window call a new
command of the application, its `allow-<command>` goes in `application:default`
([how](#tauri-commands)); a capability of its own suits a new window or platform, for instance:

```json
{
  "$schema": "../../../template/backend/host/gen/schemas/desktop-schema.json",
  "identifier": "application-settings-window",
  "description": "The application's permissions in its settings window",
  "windows": ["settings"],
  "permissions": ["core:default", "application:default"]
}
```

saved as `app/backend/capabilities/settings-window.json`. Identifiers must differ from the
template's (`template`, `template-desktop`): the build fails on a duplicate.

## Tauri commands

A command is a Rust function the frontend can call by name. The template's commands are in its
plugin, the application's in the plugin of the application folder (see [above](#backend-plugins)),
so that the Tauri project doesn't change when one is added. To add one to the application, as the
[example](#example-a-reading-time-command) below does:

1. **Declare it** in `app/backend/src/` (in `commands.rs` or a module of its own): a function with
   the `#[tauri::command]` attribute.
2. **Register it** in `tauri::generate_handler![...]` of `init()` in `app/backend/src/lib.rs`. A
   command that is not registered can't be called.
3. **Allow it:** add its name to `COMMANDS` in `app/backend/build.rs`, and its `allow-<command>`
   permission to `app/backend/permissions/default.toml`.
4. **Give an example call** in `IPC_EXAMPLES` of `app/backend/src/lib.rs`, if it can be called
   without side effects: the tests of `template/backend/host/` send it through Tauri's IPC.
5. **Call it** from the frontend with `invoke` from `@tauri-apps/api/core`, giving
   `plugin:application|<command>` and an object holding its arguments by name, in a typed wrapper of
   `app/frontend/src/commands.ts`. `invoke` returns a promise of the result.

The only command today is the application's `greet`:

```rust
#[tauri::command]
pub fn greet(name: &str) -> String
```

```ts
invoke<string>('plugin:application|greet', { name })
```

Frontend tests run without the Tauri bridge, so they mock `invoke` (see
`app/frontend/src/pages/StarterPage.test.ts`). The Rust tests of `template/backend/host/src/lib.rs` go through
Tauri's IPC on its mock runtime, with the real configuration and capabilities: they send each of
`IPC_EXAMPLES`, checking that the main window gets the reply and that a window no capability names
is refused.

**Planned:** commands of the template's plugin that read and write the List page's elements, with
typed wrappers on the frontend (Story LST). They will work through a storage interface of the
template, over the database the application folder chooses and the data structure it declares.

### Example: a reading time command

This example applies the five steps above, then calls the command from a page. It adds
`reading_time`, which says how many minutes a text takes to read, and shows the two things `greet`
doesn't: a command that can fail, and an argument of two words (`words_per_minute` in Rust is
`wordsPerMinute` in the arguments the frontend gives).

**1. Declare it**, at the end of `app/backend/src/commands.rs`, before `mod tests`:

```rust
/// Estimates how long a text takes to read.
///
/// The frontend calls it as `plugin:application|reading_time`. The text is the user's content: it
/// is not logged.
///
/// # Arguments
///
/// * `text` - the text to read.
/// * `words_per_minute` - the reader's speed.
///
/// # Returns
///
/// The number of minutes, rounded up: 0 for a text without words.
///
/// # Errors
///
/// A message for the user when `words_per_minute` is 0.
///
/// # Examples
///
/// ```
/// use tauri_plugin_application::commands::reading_time;
///
/// assert_eq!(reading_time("one two three", 2), Ok(2));
/// assert!(reading_time("one", 0).is_err());
/// ```
#[tauri::command]
pub fn reading_time(text: &str, words_per_minute: usize) -> Result<usize, String> {
    if words_per_minute == 0 {
        log::warn!("Refusing a reading speed of 0 words per minute");
        return Err("the reading speed must be above 0".to_string());
    }
    log::debug!("Estimating a reading time");
    Ok(text.split_whitespace().count().div_ceil(words_per_minute))
}
```

Also name it in the file's docstring: ``Exports [`greet`] and [`reading_time`].``

**2. Register it** in `init()` of `app/backend/src/lib.rs`:

```rust
        .invoke_handler(tauri::generate_handler![
            commands::greet,
            commands::reading_time
        ])
```

**3. Allow it.** In `app/backend/build.rs`:

```rust
const COMMANDS: &[&str] = &["greet", "reading_time"];
```

In `app/backend/permissions/default.toml`, where the permission's name has dashes in place of the
command's underscores (also update the `description`, which names the commands):

```toml
[default]
description = "Allows every command of the application: greet and reading_time."
permissions = ["allow-greet", "allow-reading-time"]
```

The next build, such as `make typecheck`, generates
`app/backend/permissions/autogenerated/commands/reading_time.toml` and updates
`autogenerated/reference.md` and `schemas/schema.json` next to it: commit them. No capability
changes, since `application:default` now includes the command.

**4. Give an example call**, as a second element of `IPC_EXAMPLES` in `app/backend/src/lib.rs`:

```rust
pub const IPC_EXAMPLES: &[IpcExample] = &[
    IpcExample {
        command: "greet",
        args: r#"{ "name": "Ada" }"#,
        reply: r#""Hello, Ada! You've been greeted from Rust!""#,
    },
    IpcExample {
        command: "reading_time",
        args: r#"{ "text": "one two three", "wordsPerMinute": 2 }"#,
        reply: "2",
    },
];
```

**5. Call it.** Add the wrapper at the end of `app/frontend/src/commands.ts`, and name it in the
file's docstring (``Exports `greet` and `readingTime`.``):

```ts
/**
 * Asks the backend how long a text takes to read. The text is the user's content: it is not
 * logged.
 *
 * @param text - the text to read.
 * @param wordsPerMinute - the reader's speed, a whole number above 0.
 * @returns the number of minutes, rounded up.
 * @throws when the speed is refused, the command fails or its permission is not granted.
 * @example
 * await readingTime('one two three', 2) // 2
 */
export async function readingTime(text: string, wordsPerMinute: number): Promise<number> {
  console.debug('[application] Calling the reading_time command')
  return invoke<number>('plugin:application|reading_time', { text, wordsPerMinute })
}
```

Then call the wrapper from a page. An `Err` of the command rejects the promise with its value:

```vue
<!-- app/frontend/src/pages/ReadingTimePage.vue -->
<script setup lang="ts">
/**
 * A page estimating the reading time of a typed text with the application's `reading_time`
 * command. Exports the component as the default.
 */
import { ref } from 'vue'
import { readingTime } from '../commands'

const text = ref('')
const speed = ref(200)
const result = ref('')

/**
 * Sends the text and the speed to the backend, and shows the reading time or the error.
 *
 * @returns a promise settled once the reply is shown.
 * @example
 * await estimate()
 */
async function estimate(): Promise<void> {
  console.info('[application] The user asked for a reading time')
  try {
    const minutes = await readingTime(text.value, speed.value)
    console.debug('[application] Showing the reading time')
    result.value = `Reading time: ${minutes} min.`
  } catch (error) {
    console.error('[application] The reading_time command failed:', error)
    result.value = `The estimate failed: ${String(error)}`
  }
}
</script>

<template>
  <main>
    <h1>Reading time</h1>
    <form @submit.prevent="estimate">
      <p><textarea v-model="text" aria-label="Text" rows="6" cols="60"></textarea></p>
      <label>Words per minute <input v-model.number="speed" type="number" min="0" /></label>
      <button type="submit">Estimate</button>
    </form>
    <p>{{ result }}</p>
  </main>
</template>
```

To see it, show the page in place of the home page, as in
[Replace a page](#replace-a-page) (which also says what to change in the customization's tests),
then run `make run-dev`:

```ts
// app/frontend/src/customization.ts
/** The application's changes to the template's lists. Exports `customization`. */
import type { AppCustomization } from '@template/frontend'
import ReadingTimePage from './pages/ReadingTimePage.vue'

/** Shows the reading time page in place of the template's home page. */
export const customization: AppCustomization = {
  pages: {
    replace: { home: { title: 'Reading time', component: ReadingTimePage } }
  }
}
```

A speed of 0 shows `The estimate failed: the reading speed must be above 0` instead.

![The window showing the "Reading time" page: a made-up note about a garden club, 200 words per minute and the result "Reading time: 1 min."](../guide/images/command-reading-time.png)

## Persisted data

**Today the app's own code persists nothing:** no settings file, no database.

The following is **planned**:

- Settings, presets and custom themes are plain JSON files in the app's data directory, not a
  database. All build flavors share that directory, since they share the identifier.

  | Data                                      | File                                   | Story |
  | ----------------------------------------- | -------------------------------------- | ----- |
  | List presets                              | `presets.json`                         | LPR   |
  | Active theme                              | `theme.json` or a general settings key | THM   |
  | Custom themes                             | `custom-themes.json`                   | THM   |
  | Password marker (never the password)      | for example `security.json`            | CPP   |
  | Background task schedules and run history | not named yet                          | BGT   |
  | Logs                                      | not named yet                          | LOG   |
  | Sync settings and state of the last sync  | not named yet                          | SYN   |

- The application's own data is in the database its application folder chooses: JSON files, SQLite,
  PostgreSQL or another, through the template's storage components (Story LST).
- Items that will be synchronized (Story SYN) have a stable identifier, a modification date and a
  record of their deletion.
- A single Rust module, `AppStorage`, will be the only way to read and write the persisted data
  (Story CPP). Once a user sets an optional password, it will encrypt that data at rest. There will
  be no password recovery. The password marker file stays unencrypted. Exported files are plain
  JSON, unless the user protects one with a password of its own (Story IEX).
- The user will be able to move the data directory to another folder (Story CPP).

## Code patterns

### Tooling

`make lint` and `make typecheck` run these checks (see [Make targets](./local-usage.md#make-targets)).

**TypeScript and Vue** (`template/config/eslint.mjs`, see [Configuration](#configuration)):

- ESLint covers the JavaScript, TypeScript and Vue files, with the recommended rules of
  typescript-eslint and the Vue 3 recommended rules of `eslint-plugin-vue`. It skips `node_modules`,
  `dist`, `target`, `template/backend/host/gen` and the documentation cache.
- No explicit `any`, no unused variables or expressions, no `{}` type, no `require()` imports, no
  `@ts-ignore`. TypeScript files use `const` or `let`, never `var`.
- Component names have several words (`App` is the exception). A `v-for` has a `key` and is not put
  on the same element as a `v-if`. A component never changes its props, and a computed property has
  no side effect.
- The Vue style rules, such as the order of blocks and attributes, typed props with defaults,
  declared emits and no `v-html`, are warnings: fix them too, although they don't fail the lint.
- `make lint` runs ESLint with `--fix`, so it rewrites files. The CI runs `make lint-check`, which
  fails instead.
- The source tsconfig (`tsconfig.json`) and the documentation one (`docs/tsconfig.json`) are strict
  and reject unused locals and parameters. The latter also checks `template/vitepress/`.

**Formatting** (`.prettierrc.yaml`): single quotes, no semicolons, lines of 100 characters at most,
no trailing commas. ESLint leaves formatting to Prettier, and no `make` target runs Prettier: run
`pnpm exec prettier --write <files>` on what you change. Some files from the initial Tauri scaffold
don't follow this style yet.

**Rust** (`rustfmt.toml`, `rust-toolchain.toml`):

- The toolchain is pinned to Rust 1.100.1, with `rustfmt` and `clippy`.
- These rules apply to the crates of the repository's Cargo workspace: the Tauri project
  (`template/backend/host/`), the template's and the application's plugins
  (`template/backend/plugin/`, `app/backend/`), and to the icon generator's
  (`template/tools/icon-generator/`), a command-line tool of its own, with its own `Cargo.lock`,
  that is not part of the app.
- `rustfmt` formats for edition 2021, with lines of 100 characters at most and Unix line endings.
  `make lint` fails on unformatted code.
- Clippy runs on every target, tests included, with its default lints. Every warning is an error.

**Markdown** (`.markdownlint-cli2.jsonc`): markdownlint's default rules, except those on line length,
a first-line heading and the two table rules MD055 and MD056. `CHANGELOG.md` and generated folders
are skipped.

### Rules for all code

These rules come from
[AGENTS.md](https://github.com/%REPOSITORY%/blob/main/AGENTS.md) and apply to people and
coding agents alike. Parts of the initial scaffold don't meet them yet.

- **Best practices.** Rust follows the API guidelines, handles errors with `Result`, uses no
  `unwrap` or `expect` on failures that can happen at runtime, and is Clippy clean. TypeScript is
  strictly typed, uses no `any`, handles errors and is ESLint clean.
- **File docstrings.** Every code file, tests and scripts included, starts with its purpose, content
  and exports: `//!` in Rust, a `/** ... */` block in TypeScript and JavaScript, the same block at
  the top of `<script>` in a Vue component.
- **Function docstrings.** Every function documents its purpose, arguments, return value, errors and
  at least one example: `///` in Rust, TSDoc with `@param`, `@returns` and `@example` in TypeScript.
- **Logs.** Every step the code performs is logged at a fitting level (`error`, `warn`, `info` for
  what the user did or the app achieved, `debug` and `verbose` for the detail). Never log a
  password, a secret or the content of the user's data. The application's logger is **planned**
  (Story LLM).
- **Identity.** Read the app's names and identifier from `app.identity.json` or what is generated
  from it. Never type them a second time.
- **Colors.** Components read colors from theme variables only. The variables are **planned** (see
  [Theme tokens](#theme-tokens)).
- **Tests.** Every change is tested: Vitest for the frontend (`app/**/*.test.ts`,
  `template/frontend/**/*.test.ts`) and the documentation
  (`docs/.vitepress/**/*.test.ts`, `template/vitepress/**/*.test.ts`), `cargo test` for the backend
  (the workspace: `template/backend/`, `app/backend/`), and Node's test runner for the scripts, make
  targets and configuration bases (`template/scripts/*.test.mjs`).

## Theme tokens

**Planned, not yet available.** There are no theme variables today: the starter screen writes its
colors directly in `app/frontend/src/pages/StarterPage.vue`. A first set of CSS custom properties
comes with the application layout (Story NAV), and Story THM completes it and lists every token here. The default theme will be
Catppuccin Frappé.
