# Configuration

A tool reads its configuration at a fixed place. The file there is the repository's: a short one that
takes the template's base and holds the repository's own settings. Change these files, never the
base.

| Repository file              | Template base                      | How the repository's settings apply                                              |
| ---------------------------- | ---------------------------------- | -------------------------------------------------------------------------------- |
| `eslint.config.mjs`          | `gorfou/config/eslint.mjs`         | Entries added after the base's replace its rules, and add rules or ignored paths |
| `commitlint.config.cjs`      | `gorfou/config/commitlint.cjs`     | A rule replaces the base's rule of the same name                                 |
| `tsconfig.json`              | `gorfou/config/tsconfig.app.json`  | `compilerOptions` entries replace the base's; `include` replaces the whole list  |
| `tsconfig.node.json`         | `gorfou/config/tsconfig.node.json` | As `tsconfig.json`                                                               |
| `docs/tsconfig.json`         | `gorfou/config/tsconfig.docs.json` | As `tsconfig.json`                                                               |
| `vite.config.ts`             | `gorfou/config/vite.ts`            | Vite's `mergeConfig`: a value replaces the base's, a list is appended to it      |
| `docs/.vitepress/config.mts` | `gorfou/vitepress/config.ts`       | `mergeSiteConfig`: a value replaces the base's, a list is appended to it         |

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

## Examples of configuration

Each example is the repository's file with something added; keep the docstring your file starts
with. Run `make typecheck`, `make tests` and `make lint-check` after changing one.

**`eslint.config.mjs`**: leave out a folder and add a rule. `make lint` also fixes the template's
files, so limit a rule that rewrites code to your own folders.

```js
import template from './gorfou/config/eslint.mjs'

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

Here and below, `app/` is the [application folder](../contributing/architecture.md#application-folder): write yours.

**`commitlint.config.cjs`**: shorten the commit headers.

```js
module.exports = {
  extends: ['./gorfou/config/commitlint.cjs'],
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
  "extends": "./gorfou/config/tsconfig.app.json",
  "compilerOptions": { "noImplicitReturns": true },
  // The whole list: the template's four paths, then yours.
  "include": [
    "*/frontend/src/**/*.ts",
    "*/frontend/src/**/*.vue",
    "gorfou/frontend/src/**/*.ts",
    "gorfou/frontend/src/**/*.vue",
    "shared/**/*.ts"
  ]
}
```

**`tsconfig.node.json`**: also check the scripts of a `tools/` folder.

```jsonc
{
  "extends": "./gorfou/config/tsconfig.node.json",
  // The whole list: the template's three paths, then yours.
  "include": ["vite.config.ts", "app.identity.json", "gorfou/config/vite.ts", "tools/**/*.ts"]
}
```

**`docs/tsconfig.json`**: add a compiler option to the documentation site's type check.

```json
{
  "extends": "../gorfou/config/tsconfig.docs.json",
  "compilerOptions": { "noImplicitReturns": true }
}
```

**`vite.config.ts`**: write source maps, run the tests of `shared/`, and replace the paths the dev
server doesn't watch.

```ts
import { defineConfig, mergeConfig } from 'vite'
import { templateViteConfig } from './gorfou/config/vite.ts'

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

![A documentation page with a search box, a Support menu and its sidebar, and numbered code lines](./images/configuration-site.png)

The repository's tests in `docs/.vitepress/config.test.ts` expect a sidebar for each menu, in the
same order, and every page of a sidebar to exist. They also expect the template's `head`: if you add
an entry to it, change that expectation.
