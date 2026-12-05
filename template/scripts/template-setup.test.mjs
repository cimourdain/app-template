/**
 * Tests of template-setup.mjs, on temporary copies of a small project holding the real scripts and
 * starting versions: what it renames, writes and resets, what it keeps, and that a refusal or a
 * failure changes nothing. In the template's repository, they also check the starting versions
 * against the template's own pages. Run with `pnpm test:scripts`.
 *
 * Content: the temporary copy, the setup cases, the refusals and the checks of the starting
 * versions. Exports nothing.
 */
import assert from 'node:assert/strict'
import { cpSync, existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { checkChecksums, CHECKSUMS_FILE, isTemplateRepository } from './template-checksums.mjs'
import {
  commit,
  git,
  IDENTITY,
  read,
  removeTemporaryDirectories,
  runScript,
  scriptSource,
  temporaryDirectory,
  write
} from './template-fixtures.mjs'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))
const STARTER = fileURLToPath(new URL('../starter', import.meta.url))
const SCRIPTS = ['template-setup.mjs', 'template-checksums.mjs', 'sync-identity.mjs']
const TEMPLATE_IDENTITY = {
  ...IDENTITY,
  name: 'Gorfou',
  packageName: 'gorfou',
  appFolder: 'app',
  repository: 'acme/template'
}
const OWN_IDENTITY = { ...IDENTITY, appFolder: 'app' }

afterEach(removeTemporaryDirectories)

/**
 * Serializes a value as the project's JSON files.
 *
 * @param {unknown} value - the value.
 * @returns {string} its text.
 * @example
 * json({ a: 1 }) // '{\n  "a": 1\n}\n'
 */
const json = (value) => `${JSON.stringify(value, null, 2)}\n`

/**
 * Makes a committed copy of the template, then edits its identity without committing, as a user
 * does before running the setup.
 *
 * @param {object} [options] - what differs from the usual copy.
 * @param {object | null} [options.identity] - the edited identity; null leaves the template's.
 * @param {Record<string, string>} [options.files] - files committed over the copy's.
 * @returns {string} the copy's path.
 * @throws {Error} when a file, git or sync-identity fails.
 * @example
 * copy({ identity: { ...OWN_IDENTITY, packageName: 'docs' } })
 */
function copy({ identity = OWN_IDENTITY, files = {} } = {}) {
  const root = temporaryDirectory()
  git(root, 'init', '--quiet')
  cpSync(STARTER, join(root, 'template/starter'), { recursive: true })
  write(root, {
    ...Object.fromEntries(SCRIPTS.map((name) => [`template/scripts/${name}`, scriptSource(name)])),
    'template/template.json': json({ repository: 'acme/template', version: 'v1.2.0' }),
    'template/config/release-please.base.json': '{ "packages": { ".": {} } }\n',
    '.gitignore': 'node_modules/\n',
    'app.identity.json': json(TEMPLATE_IDENTITY),
    'package.json': '{\n  "name": "x",\n  "version": "3.4.5",\n  "dependencies": {}\n}\n',
    'CHANGELOG.md': '# Changelog\n\n## 3.4.5\n',
    '.release/release-please-manifest.json': '{\n  ".": "3.4.5"\n}\n',
    '.release/release-please.app.json': json({
      packages: {
        '.': { 'extra-files': [{ type: 'json', path: 'template/template.json' }] }
      }
    }),
    'README.md': '# 🐧 Gorfou\n',
    'AGENTS.md': '# Template agents\n',
    'TODO.md': '# Template backlog\n',
    'DECISIONS.md': '# Template decisions\n',
    'docs/en/index.md': '# Template\n',
    'Cargo.toml':
      '[workspace.package]\nlicense = "x"\n\n[workspace.dependencies]\n' +
      'tauri-plugin-application = { path = "app/backend" }\n',
    'app/backend/tauri.app.conf.json':
      '{ "plugins": { "updater": { "pubkey": "KEY" } }, "bundle": {} }\n',
    'app/backend/tauri.dev.conf.json': '{ "bundle": {} }\n',
    'app/backend/tauri.local.conf.json': '{ "bundle": {} }\n',
    'app/frontend/package.json': '{ "name": "@application/frontend" }\n',
    'app/backend/Cargo.toml': '[package]\nname = "tauri-plugin-application"\n',
    ...files
  })
  const sync = runScript(root, 'sync-identity.mjs')
  if (sync.status !== 0) throw new Error(sync.output)
  commit(root, 'chore: copy the template')
  if (identity) write(root, { 'app.identity.json': json(identity) })
  return root
}

/**
 * Describes everything in a working tree that differs from its commit.
 *
 * @param {string} root - the repository.
 * @returns {string} git's status and diff.
 * @throws {Error} when git fails.
 * @example
 * state(copy())
 */
const state = (root) =>
  git(root, 'status', '--porcelain', '--untracked-files=all') + git(root, 'diff')

test('renames the folder, resets the history files and records the checksums', () => {
  const root = copy()
  const result = runScript(root, 'template-setup.mjs')
  assert.equal(result.status, 0, result.output)

  assert.ok(!existsSync(join(root, 'app')))
  assert.ok(existsSync(join(root, 'my-app/frontend/package.json')))
  assert.ok(existsSync(join(root, 'my-app/backend/Cargo.toml')))
  assert.equal(JSON.parse(read(root, 'app.identity.json')).appFolder, 'my-app')
  assert.match(read(root, 'Cargo.toml'), /path = "my-app\/backend"/)
  // The renamed folder's Tauri configuration bundles the icons of its own resources/.
  assert.match(read(root, 'my-app/backend/tauri.dev.conf.json'), /my-app\/resources\/icons-dev\//)

  assert.equal(read(root, 'CHANGELOG.md'), '# Changelog\n')
  assert.deepEqual(JSON.parse(read(root, '.release/release-please-manifest.json')), {
    '.': '0.0.0'
  })
  assert.equal(JSON.parse(read(root, 'package.json')).version, '0.0.0')
  assert.equal(JSON.parse(read(root, 'package.json')).name, 'my-app')
  assert.equal(read(root, '.release/release-please.app.json'), null)
  assert.doesNotMatch(read(root, '.release/release-please-config.json'), /extra-files/)

  // The public key may be the user's own: it is reported, never changed.
  assert.match(read(root, 'my-app/backend/tauri.app.conf.json'), /"KEY"/)
  assert.match(result.output, /holds a public key/)
  assert.match(result.output, /make install/)

  assert.deepEqual(checkChecksums(root), { differing: [], missing: [], added: [] })
  assert.equal(runScript(root, 'sync-identity.mjs', '--check').status, 0)
})

test("removes the template's penguin from the identity, and keeps another emoji", () => {
  for (const [emoji, kept] of [
    ['🐧', undefined],
    ['🦊', '🦊'],
    [undefined, undefined]
  ]) {
    const root = copy({ identity: { ...OWN_IDENTITY, emoji } })
    const result = runScript(root, 'template-setup.mjs')
    assert.equal(result.status, 0, result.output)
    const identity = JSON.parse(read(root, 'app.identity.json'))
    assert.equal(identity.emoji, kept)
    assert.equal(Object.hasOwn(identity, 'emoji'), kept !== undefined)
    assert.doesNotMatch(read(root, 'my-app/backend/tauri.app.conf.json'), /🐧|🦊/u)
  }
})

test("writes the starting versions, with no placeholder of the setup's left", () => {
  const root = copy()
  assert.equal(runScript(root, 'template-setup.mjs').status, 0)
  const starters = readdirSync(STARTER, { recursive: true, withFileTypes: true }).filter((entry) =>
    entry.isFile()
  )
  assert.ok(starters.length >= 11)
  for (const entry of starters) {
    const file = join(entry.parentPath, entry.name).slice(STARTER.length + 1)
    const text = read(root, file)
    assert.ok(text, file)
    assert.doesNotMatch(text, /\{\{/, file)
    // A table aligned on a placeholder's width fails the Markdown lint once filled.
    assert.doesNotMatch(readFileSync(join(STARTER, file), 'utf8'), /^\|.*\{\{/m, file)
  }
  assert.match(read(root, 'README.md'), /^# My App\n/)
  // The penguin of the template's title is not carried over to a new repository.
  assert.doesNotMatch(read(root, 'README.md'), /🐧/)
  assert.match(read(root, 'README.md'), /https:\/\/acme\.github\.io\/my-app\/guide\//)
  assert.match(read(root, 'AGENTS.md'), /`my-app\/`/)
  assert.match(
    read(root, 'docs/en/contributing/dev-workflow.md'),
    /https:\/\/acme\.github\.io\/template\/contributing\/dev-workflow\.html/
  )
  // The site's own placeholders are filled when it is built.
  assert.match(read(root, 'docs/en/index.md'), /%APP_NAME%/)
  assert.match(read(root, 'TODO.md'), /No Story yet\./)
  assert.doesNotMatch(read(root, 'TODO.md'), /^#### Story [A-Z]+ /m)
})

test("does not carry the repository's own documentation index over", () => {
  // The name's explanation lives in the template's docs/en/index.md only: the setup writes the
  // starting index over it, so the section is replaced, not kept.
  const root = copy({
    files: { 'docs/en/index.md': '# Gorfou\n\n## About the name\n\nEudyptes\n' }
  })
  assert.equal(runScript(root, 'template-setup.mjs').status, 0)
  assert.doesNotMatch(read(root, 'docs/en/index.md'), /Eudyptes|About the name/)
  assert.match(read(root, 'docs/en/index.md'), /%APP_NAME%|My App/)
})

test("keeps the repository's own release settings", () => {
  const root = copy({
    files: {
      '.release/release-please.app.json': json({
        packages: {
          '.': {
            'extra-files': [{ path: 'template/template.json' }, { path: 'mine.json' }]
          }
        }
      })
    }
  })
  assert.equal(runScript(root, 'template-setup.mjs').status, 0)
  assert.deepEqual(JSON.parse(read(root, '.release/release-please.app.json')), {
    packages: { '.': { 'extra-files': [{ path: 'mine.json' }] } }
  })
})

test('leaves the folder in place when it is already named after the package', () => {
  const root = copy({ identity: { ...OWN_IDENTITY, packageName: 'app' } })
  const result = runScript(root, 'template-setup.mjs')
  assert.equal(result.status, 0, result.output)
  assert.ok(existsSync(join(root, 'app/backend/Cargo.toml')))
})

test('refuses to run twice, keeping the files written since', () => {
  const root = copy()
  assert.equal(runScript(root, 'template-setup.mjs').status, 0)
  write(root, { 'TODO.md': '# Mine\n' })
  commit(root, 'chore: set up')
  const result = runScript(root, 'template-setup.mjs')
  assert.equal(result.status, 2)
  assert.match(result.output, /already set up/)
  assert.equal(read(root, 'TODO.md'), '# Mine\n')
  assert.equal(state(root), '')
})

for (const [label, options, prepare, message] of [
  ["in the template's own repository", { identity: null }, {}, /template's own repository/],
  ['over an uncommitted change', {}, { 'README.md': '# Draft\n' }, /uncommitted changes/],
  [
    'over an untracked file it would overwrite',
    {},
    { 'docs/en/contributing/roadmap.md': 'Draft\n' },
    /uncommitted changes/
  ],
  [
    "over an untracked file among the template's",
    {},
    { 'template/mine.txt': 'Mine\n' },
    /uncommitted changes/
  ],
  [
    'a package name that is a reserved folder',
    { identity: { ...OWN_IDENTITY, packageName: 'docs' } },
    {},
    /"appFolder" must not be "docs"/
  ],
  ['an invalid identity', { identity: { ...OWN_IDENTITY, identifier: 'x' } }, {}, /"identifier"/],
  [
    'a folder in the way of the rename',
    { files: { 'my-app/notes.txt': 'Mine\n' } },
    {},
    /my-app\/ already exists/
  ]
]) {
  test(`refuses and changes nothing ${label}`, () => {
    const root = copy(options)
    write(root, prepare)
    const before = state(root)
    const result = runScript(root, 'template-setup.mjs')
    assert.equal(result.status, 2, result.output)
    assert.match(result.output, message)
    assert.equal(state(root), before)
    assert.ok(existsSync(join(root, 'app')))
  })
}

test('refuses outside a git working tree', () => {
  const root = temporaryDirectory()
  write(root, {
    ...Object.fromEntries(SCRIPTS.map((name) => [`template/scripts/${name}`, scriptSource(name)]))
  })
  const result = runScript(root, 'template-setup.mjs')
  assert.equal(result.status, 2)
  assert.match(result.output, /not a git working tree/)
})

test('undoes its changes when a later step fails', () => {
  // sync-identity finds no [workspace.package] section, once the folder is renamed and the files
  // written.
  const root = copy()
  write(root, {
    'Cargo.toml': '[workspace.dependencies]\ntauri-plugin-application = { path = "app/backend" }\n'
  })
  git(root, 'add', 'Cargo.toml')
  git(root, 'commit', '--quiet', '--message', 'chore: break the manifest')
  const before = state(root)
  const result = runScript(root, 'template-setup.mjs')
  assert.equal(result.status, 2, result.output)
  assert.match(result.output, /undoing/)
  assert.equal(state(root), before)
  assert.ok(existsSync(join(root, 'app/backend/Cargo.toml')))
  assert.ok(!existsSync(join(root, CHECKSUMS_FILE)))
})

const templateOnly = { skip: !isTemplateRepository(ROOT) }

/**
 * Reads a section of a Markdown document, from its second level heading to the next one.
 *
 * @param {string} file - the document's path from the project's root.
 * @param {string} title - the section's title.
 * @returns {string} the section.
 * @throws {Error} when the file cannot be read or has no such section.
 * @example
 * section('AGENTS.md', 'Progress Report')
 */
function section(file, title) {
  const found = readFileSync(join(ROOT, file), 'utf8')
    .split(/^(?=## )/m)
    .find((part) => part.startsWith(`## ${title}\n`))
  assert.ok(found, `${file} has no "${title}" section`)
  return found.trim()
}

test('the starting rules and conventions follow the template’s own', templateOnly, () => {
  assert.equal(
    section('template/starter/AGENTS.md', 'Progress Report'),
    section('AGENTS.md', 'Progress Report')
  )
  const headings = (file) =>
    readFileSync(join(ROOT, file), 'utf8')
      .split(/^## 1\./m)[0]
      .match(/^#{2,4} .*$/gm)
  assert.deepEqual(headings('template/starter/TODO.md'), headings('TODO.md'))
})

test('every contributing page of the template has a starting version', templateOnly, () => {
  // The site's configuration is kept by the setup: a page without one would stay as the template
  // wrote it, with links to sections the project's other pages don't have.
  const pages = (folder) => readdirSync(join(folder, 'docs/en/contributing')).sort()
  assert.deepEqual(pages(STARTER), pages(ROOT))
})

test("the starting pages link to headings of the template's documentation", templateOnly, () => {
  const links = readdirSync(STARTER, { recursive: true })
    .filter((file) => file.endsWith('.md'))
    .flatMap((file) => [
      ...readFileSync(join(STARTER, file), 'utf8').matchAll(
        /\{\{TEMPLATE_DOCS\}\}([a-z/-]+?)(\.html|\/)(?:#([a-z-]+))?\)/g
      )
    ])
  assert.ok(links.length > 10)
  for (const [link, page, end, anchor] of links) {
    const file = `docs/en/${page}${end === '/' ? '/index' : ''}.md`
    const anchors = readFileSync(join(ROOT, file), 'utf8')
      .match(/^#{1,4} .*$/gm)
      .map((heading) =>
        heading
          .replace(/^#+ /, '')
          .toLowerCase()
          .replace(/[^\p{Letter}\p{Number} _-]/gu, '')
          .replaceAll(' ', '-')
      )
    if (anchor) assert.ok(anchors.includes(anchor), link)
  }
})
