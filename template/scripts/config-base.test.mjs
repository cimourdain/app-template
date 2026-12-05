/**
 * Tests of the split of the ESLint, TypeScript, Vite and commitlint configurations between
 * template/config/ and a repository's root files, on a temporary project holding the root files as
 * the template ships them, so that a repository's own settings don't change the results: each
 * tool resolves the template's settings through the root file, with paths relative to the project,
 * and a repository's value replaces or completes the template's one.
 * Run with `pnpm test:scripts`.
 *
 * Content: the temporary project, one loader for each tool, and its cases. Exports nothing.
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  copyFileSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import process from 'node:process'
import { afterEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { ESLint } from 'eslint'
import ts from 'typescript'
import { loadConfigFromFile } from 'vite'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))
// The application folder, which a repository created from the template names after its application.
const identity = JSON.parse(readFileSync(join(ROOT, 'app.identity.json'), 'utf8'))
const APP_FOLDER = identity.appFolder ?? identity.packageName

// The root files as the template ships them, with no setting of a repository's own.
const ROOT_FILES = {
  'eslint.config.mjs': `import template from './template/config/eslint.mjs'
export default [...template]
`,
  'commitlint.config.cjs': `module.exports = { extends: ['./template/config/commitlint.cjs'] }
`,
  'tsconfig.json': '{ "extends": "./template/config/tsconfig.app.json" }\n',
  'tsconfig.node.json': '{ "extends": "./template/config/tsconfig.node.json" }\n',
  'docs/tsconfig.json': '{ "extends": "../template/config/tsconfig.docs.json" }\n',
  'vite.config.ts': `import { defineConfig, mergeConfig } from 'vite'
import { templateViteConfig } from './template/config/vite.ts'
export default defineConfig(() => mergeConfig(templateViteConfig(), {}))
`
}
// What the template's files import from the repository.
const FILES = ['app.identity.json', 'package.json']

const directories = []
afterEach(() => {
  for (const dir of directories.splice(0)) rmSync(dir, { recursive: true, force: true })
})

/**
 * Makes a temporary project of the configuration files, sharing the installed packages.
 *
 * @param {Record<string, string>} [files] - files to write over the copies, by relative path.
 * @returns {string} the project's folder.
 * @throws {Error} when the temporary files cannot be written.
 * @example
 * project({ 'eslint.config.mjs': 'export default []' })
 */
function project(files = {}) {
  // The real path, as the tools report it (macOS's temporary folder is behind a link).
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'config-base-')))
  directories.push(root)
  console.debug(`[config-base] Creating a temporary project in ${root}`)
  for (const file of FILES) {
    mkdirSync(dirname(join(root, file)), { recursive: true })
    copyFileSync(join(ROOT, file), join(root, file))
  }
  cpSync(join(ROOT, 'template/config'), join(root, 'template/config'), { recursive: true })
  // A junction needs no particular right on Windows; other systems ignore the type.
  symlinkSync(join(ROOT, 'node_modules'), join(root, 'node_modules'), 'junction')
  for (const [file, content] of Object.entries({ ...ROOT_FILES, ...files })) {
    mkdirSync(dirname(join(root, file)), { recursive: true })
    writeFileSync(join(root, file), content)
  }
  return root
}

/**
 * Runs a package's command line in a project.
 *
 * @param {string} root - the project's folder.
 * @param {string} script - the command's file, inside node_modules.
 * @param {...string} args - its arguments.
 * @returns {object} the JSON it prints.
 * @throws {Error} when the command fails or prints no JSON.
 * @example
 * jsonOf(root, 'typescript/bin/tsc', '--showConfig')
 */
function jsonOf(root, script, ...args) {
  console.debug(`[config-base] Running ${script} ${args.join(' ')}`)
  const output = execFileSync(process.execPath, [join(root, 'node_modules', script), ...args], {
    cwd: root,
    encoding: 'utf8'
  })
  return JSON.parse(output)
}

test('ESLint applies the template rules, its ignored paths relative to the project', async () => {
  const eslint = new ESLint({ cwd: project() })
  const config = await eslint.calculateConfigForFile('src/App.vue')
  assert.equal(config.rules['@typescript-eslint/no-explicit-any'][0], 2)
  assert.equal(config.rules['vue/no-v-html'][0], 1)
  assert.equal(await eslint.isPathIgnored('template/backend/host/gen/a.js'), true)
  assert.equal(await eslint.isPathIgnored('target/debug/a.js'), true)
  assert.equal(await eslint.isPathIgnored('docs/.vitepress/cache/deps.js'), true)
  assert.equal(await eslint.isPathIgnored('template/config/eslint.mjs'), false)
})

test("a repository's ESLint entry replaces a template rule and completes the ignores", async () => {
  const root = project({
    'eslint.config.mjs': `import template from './template/config/eslint.mjs'
export default [...template, { ignores: ['generated'] }, { rules: { 'vue/no-v-html': 'off' } }]
`
  })
  const eslint = new ESLint({ cwd: root })
  const config = await eslint.calculateConfigForFile('src/App.vue')
  assert.equal(config.rules['vue/no-v-html'][0], 0)
  assert.equal(config.rules['@typescript-eslint/no-explicit-any'][0], 2)
  assert.equal(await eslint.isPathIgnored('generated/a.js'), true)
  assert.equal(await eslint.isPathIgnored('template/backend/host/gen/a.js'), true)
  assert.equal(await eslint.isPathIgnored('target/debug/a.js'), true)
})

/**
 * Reads a project's TypeScript configuration, as the compiler does.
 *
 * @param {string} root - the project's folder.
 * @param {string} file - the configuration file, relative to the project.
 * @returns {{options: object, files: string[]}} the compiler options, and the sorted files to
 * check, relative to the project.
 * @throws {Error} when the configuration cannot be read.
 * @example
 * typescriptConfig(root, 'tsconfig.json').files // ['template/frontend/src/main.ts']
 */
function typescriptConfig(root, file) {
  console.debug(`[config-base] Reading ${file}`)
  const parsed = ts.getParsedCommandLineOfConfigFile(join(root, file), undefined, {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
      throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'))
    }
  })
  const files = parsed.fileNames.map((name) => relative(root, name).replaceAll('\\', '/')).sort()
  return { options: parsed.options, files }
}

test("TypeScript takes the template's settings, with paths relative to the project", () => {
  const root = project({
    'template/frontend/src/main.ts': 'export {}\n',
    'docs/.vitepress/config.mts': 'export {}\n',
    'template/vitepress/config.ts': 'export {}\n'
  })

  const app = typescriptConfig(root, 'tsconfig.json')
  assert.equal(app.options.strict, true)
  assert.deepEqual(app.files, ['template/frontend/src/main.ts'])
  assert.deepEqual(typescriptConfig(root, 'tsconfig.node.json').files, [
    'app.identity.json',
    'template/config/vite.ts',
    'vite.config.ts'
  ])
  assert.deepEqual(typescriptConfig(root, 'docs/tsconfig.json').files, [
    'docs/.vitepress/config.mts',
    'template/vitepress/config.ts'
  ])
})

test("TypeScript checks the application folder's frontend, whatever the folder is named", () => {
  const root = project({
    'template/frontend/src/main.ts': 'export {}\n',
    'my-app/frontend/src/index.ts': 'export {}\n',
    'my-app/frontend/src/pages/Page.vue': '<template><main /></template>\n'
  })
  // The compiler's API lists no .vue file by itself: vue-tsc adds that extension.
  assert.deepEqual(typescriptConfig(root, 'tsconfig.json').files, [
    'my-app/frontend/src/index.ts',
    'template/frontend/src/main.ts'
  ])
})

test("a repository's TypeScript value replaces the template's one", () => {
  const root = project({
    'tsconfig.json': JSON.stringify({
      extends: './template/config/tsconfig.app.json',
      compilerOptions: { noUnusedLocals: false },
      include: ['app/**/*.ts']
    }),
    'app/mine.ts': 'export {}\n',
    'template/frontend/src/main.ts': 'export {}\n'
  })
  const config = typescriptConfig(root, 'tsconfig.json')
  assert.equal(config.options.noUnusedLocals, false)
  assert.equal(config.options.strict, true)
  assert.deepEqual(config.files, ['app/mine.ts'])
})

/**
 * Loads a project's Vite configuration, as Vite does.
 *
 * @param {string} root - the project's folder.
 * @returns {Promise<import('vite').UserConfig>} the configuration.
 * @throws {Error} when the configuration cannot be loaded.
 * @example
 * (await viteConfig(project())).server.port // 1420
 */
async function viteConfig(root) {
  console.debug('[config-base] Loading the Vite configuration')
  const env = { command: 'serve', mode: 'development' }
  const loaded = await loadConfigFromFile(env, join(root, 'vite.config.ts'), root, 'silent')
  return loaded.config
}

/**
 * Lists the names of a configuration's plugins.
 *
 * @param {import('vite').UserConfig} config - the configuration.
 * @returns {string[]} the names.
 * @example
 * pluginNames({ plugins: [[{ name: 'a' }]] }) // ['a']
 */
function pluginNames(config) {
  return config.plugins.flat().map((plugin) => plugin.name)
}

test("Vite takes the template's configuration", async () => {
  const root = project()
  const config = await viteConfig(root)
  assert.equal(config.server.port, 1420)
  assert.deepEqual(pluginNames(config), ['vite:vue', 'app-name'])
  // The page is the template's; the build and the .env files are the project's.
  assert.equal(config.root, join(root, 'template/frontend'))
  assert.equal(config.build.outDir, join(root, 'dist'))
  assert.equal(config.envDir, join(root, '/'))
  assert.equal(config.test.root, join(root, '/'))
})

test("Vitest runs the application folder's tests, named by the identity file", async () => {
  const included = (await viteConfig(project())).test.include
  assert.ok(included.includes(`${APP_FOLDER}/**/*.test.ts`))

  const renamed = { ...identity, appFolder: undefined, packageName: 'my-app' }
  const root = project({ 'app.identity.json': JSON.stringify(renamed) })
  assert.ok((await viteConfig(root)).test.include.includes('my-app/**/*.test.ts'))
})

test("a repository's Vite value replaces a template one, and its lists are appended", async () => {
  const root = project({
    'vite.config.ts': `import { defineConfig, mergeConfig } from 'vite'
import { templateViteConfig } from './template/config/vite.ts'
export default defineConfig(() =>
  mergeConfig(templateViteConfig(), {
    plugins: [{ name: 'mine' }],
    server: { port: 3000 },
    test: { include: ['tests/**/*.test.ts'] }
  })
)
`
  })
  const config = await viteConfig(root)
  assert.equal(config.server.port, 3000)
  assert.equal(config.server.strictPort, true)
  assert.deepEqual(pluginNames(config), ['vite:vue', 'app-name', 'mine'])
  assert.ok(config.test.include.includes('template/**/*.test.ts'))
  assert.ok(config.test.include.includes('tests/**/*.test.ts'))
})

test("commitlint takes the template's rules", () => {
  const config = jsonOf(project(), '@commitlint/cli/cli.js', '--print-config=json')
  assert.ok(config.rules['type-enum'][2].includes('feat'))
  assert.equal(config.rules['header-max-length'][2], 100)
})

test("a repository's commitlint rule replaces the template's one", () => {
  const root = project({
    'commitlint.config.cjs': `module.exports = {
  extends: ['./template/config/commitlint.cjs'],
  rules: { 'header-max-length': [2, 'always', 72] }
}
`
  })
  const config = jsonOf(root, '@commitlint/cli/cli.js', '--print-config=json')
  assert.equal(config.rules['header-max-length'][2], 72)
  assert.ok(config.rules['type-enum'][2].includes('feat'))
})
