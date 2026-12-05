/**
 * Tests of sync-identity.mjs, run on temporary copies of small project files, plus a check that
 * the repository itself is in sync. Run with `pnpm test:scripts`. Exports nothing.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const SCRIPT = fileURLToPath(new URL('./sync-identity.mjs', import.meta.url))

const IDENTITY = {
  name: 'New Name',
  packageName: 'new-name',
  identifier: 'org.acme.new-name',
  description: 'A new description.',
  author: 'Ada Example',
  license: 'Apache-2.0',
  repository: 'acme/new-name'
}

const PACKAGE_JSON = `{
  "name": "old-name",
  "version": "1.2.3",
  "keywords": ["name", "author"],
  "author": { "name": "Old" },
  "description": "Old",
  "license": "MIT",
  "dependencies": { "name": "1.0.0" }
}
`

const TAURI_CONF = `{
  "productName": "Old",
  "version": "0.1.0",
  "identifier": "com.old.app",
  "app": { "windows": [{ "title": "{ \\"identifier\\": 1 }", "width": 800 }] },
  "plugins": { "updater": { "pubkey": "KEY", "endpoints": ["https://old.example/latest.json"] } },
  "bundle": { "targets": ["deb", "rpm"] }
}
`

/**
 * Builds a flavor overlay fixture.
 *
 * @param {string} flavor - the flavor's name.
 * @returns {string} the overlay's text.
 * @example
 * overlay('dev')
 */
const overlay = (flavor) => `{
  "productName": "Old",
  "bundle": { "icon": ["icons-${flavor}/32x32.png"] }
}
`
const DEV_CONF = overlay('dev')
const LOCAL_CONF = overlay('local')

// Only the packages["."] object is managed; the schema, the other members and the other
// packages stay as they are.
const RELEASE_CONFIG = `{
  "$schema": "https://example.com/schema.json",
  "packages": {
    ".": {
      "release-type": "node",
      "package-name": "old-name",
      "changelog-sections": [{ "type": "feat", "section": "package-name" }]
    },
    "crates/other": { "package-name": "other" }
  }
}
`

const README = `# App
[Guide](https://old.github.io/old-name/guide/usage/installation.html#linux),
[workflow](https://old.github.io/contributing/dev-workflow.html), <https://old.github.io/old-name/>
[other project](https://tool.github.io/docs/intro.html)
`

const FILES = [
  'README.md',
  'package.json',
  'src-tauri/tauri.conf.json',
  'src-tauri/Cargo.toml',
  'src-tauri/tauri.dev.conf.json',
  'src-tauri/tauri.local.conf.json',
  '.release/release-please-config.json'
]

const CARGO_TOML = `# name = "comment"
[lib]
name = "app_lib"

[package] # the package
name = "old-name" # keep this comment
version = "0.1.0"
metadata_text = """
[dependencies]
name = "inside a string"
"""
description = 'Old'
authors = [
  "Old [one]", # first
  "Old two",
]
license = "MIT"

[dependencies]
serde = { version = "1", features = ["derive"] }

[[bin]]
name = "old-name"
`

const directories = []
afterEach(() => {
  for (const dir of directories.splice(0)) rmSync(dir, { recursive: true, force: true })
})

/**
 * Writes the fixtures in a temporary project.
 *
 * @param {object} [files] - the contents replacing the default fixtures.
 * @returns {{read: Function, write: Function, run: Function, snapshot: Function}} helpers to
 * read and write its files, run the script on it and read every managed file.
 * @throws {Error} when the temporary files cannot be written.
 * @example
 * project({ pkg: '{}' }).run('--check').status // 1
 */
function project(files = {}) {
  const {
    identity = IDENTITY,
    readme = README,
    pkg = PACKAGE_JSON,
    tauri = TAURI_CONF,
    cargo = CARGO_TOML,
    dev = DEV_CONF,
    local = LOCAL_CONF,
    release = RELEASE_CONFIG
  } = files
  const root = mkdtempSync(join(tmpdir(), 'sync-identity-'))
  directories.push(root)
  mkdirSync(join(root, 'src-tauri'))
  const write = (file, content) => writeFileSync(join(root, file), content)
  write('app.identity.json', typeof identity === 'string' ? identity : JSON.stringify(identity))
  write('README.md', readme)
  write('package.json', pkg)
  write('src-tauri/tauri.conf.json', tauri)
  write('src-tauri/Cargo.toml', cargo)
  write('src-tauri/tauri.dev.conf.json', dev)
  write('src-tauri/tauri.local.conf.json', local)
  mkdirSync(join(root, '.release'))
  write('.release/release-please-config.json', release)
  const read = (file) => readFileSync(join(root, file), 'utf8')
  return {
    read,
    write,
    run: (...args) =>
      spawnSync(process.execPath, [SCRIPT, '--root', root, ...args], { encoding: 'utf8' }),
    snapshot: () => FILES.map(read)
  }
}

/**
 * Asserts that a run of the script succeeded.
 *
 * @param {{status: number, stderr: string}} result - the run's result.
 * @returns {void}
 * @throws {AssertionError} when the exit code is not 0, with the error output.
 * @example
 * assertOk(project().run())
 */
function assertOk(result) {
  assert.equal(result.status, 0, result.stderr)
}

test('writes the managed fields and preserves everything else', () => {
  const p = project()
  assertOk(p.run())
  assert.equal(
    p.read('package.json'),
    PACKAGE_JSON.replace('"old-name"', '"new-name"')
      .replace('{ "name": "Old" }', '"Ada Example"')
      .replace('"description": "Old"', '"description": "A new description."')
      .replace('"MIT"', '"Apache-2.0"')
  )
  assert.equal(
    p.read('src-tauri/tauri.conf.json'),
    TAURI_CONF.replace('"productName": "Old"', '"productName": "New Name"')
      .replace('"0.1.0"', '"../package.json"')
      .replace('com.old.app', 'org.acme.new-name')
      .replace(
        'https://old.example/latest.json',
        'https://github.com/acme/new-name/releases/latest/download/latest.json'
      )
  )
  assert.equal(
    p.read('src-tauri/Cargo.toml'),
    CARGO_TOML.replace('"old-name" # keep', '"new-name" # keep')
      .replace("'Old'", '"A new description."')
      .replace(/authors = \[[\s\S]*?\n\]/, 'authors = ["Ada Example"]')
      .replace('license = "MIT"', 'license = "Apache-2.0"')
  )
  assert.equal(
    p.read('src-tauri/tauri.dev.conf.json'),
    DEV_CONF.replace('"Old"', '"New Name - DEV"')
  )
  assert.equal(
    p.read('src-tauri/tauri.local.conf.json'),
    LOCAL_CONF.replace('"Old"', '"New Name - Local Build"')
  )
})

test("points the README's documentation links at the repository's site", () => {
  const p = project()
  assertOk(p.run())
  assert.equal(
    p.read('README.md'),
    README.replace('old.github.io/old-name/guide', 'acme.github.io/new-name/guide')
      .replace('old.github.io/contributing', 'acme.github.io/new-name/contributing')
      .replace('<https://old.github.io/old-name/>', '<https://acme.github.io/new-name/>')
  )
  assertOk(p.run('--check'))
})

test("links to the root of the domain for an owner's own site", () => {
  const p = project({ identity: { ...IDENTITY, repository: 'Acme/acme.github.io' } })
  assertOk(p.run())
  assert.match(p.read('README.md'), /\(https:\/\/Acme\.github\.io\/guide\//)
  assertOk(p.run('--check'))
})

test('patches only packages["."]["package-name"] in the release-please config', () => {
  const p = project()
  assertOk(p.run())
  assert.equal(
    p.read('.release/release-please-config.json'),
    RELEASE_CONFIG.replace('"package-name": "old-name"', '"package-name": "new-name"')
  )
  assert.equal(
    JSON.parse(p.read('.release/release-please-config.json')).packages['crates/other'][
      'package-name'
    ],
    'other'
  )
})

test('adds a missing package-name under packages["."] only', () => {
  const p = project({
    release: '{\n  "packages": {\n    ".": { "release-type": "node" },\n    "other": {}\n  }\n}\n'
  })
  assertOk(p.run())
  assert.deepEqual(JSON.parse(p.read('.release/release-please-config.json')), {
    packages: { '.': { 'release-type': 'node', 'package-name': 'new-name' }, other: {} }
  })
  assertOk(p.run('--check'))
})

test('fails and writes nothing when packages["."] is missing', () => {
  const p = project({ release: '{ "packages": { "crates/x": {} } }' })
  const before = p.snapshot()
  const result = p.run()
  assert.equal(result.status, 2)
  assert.match(result.stderr, /has no "packages" object|has no "\."/)
  assert.deepEqual(p.snapshot(), before)
})

test('--check reports an updater endpoint of another repository', () => {
  const p = project()
  assertOk(p.run())
  p.write(
    'src-tauri/tauri.conf.json',
    p.read('src-tauri/tauri.conf.json').replace('acme/new-name', 'someone/else')
  )
  const result = p.run('--check')
  assert.equal(result.status, 1)
  assert.deepEqual(result.stderr.match(/^ {2}- .*$/gm), [
    '  - src-tauri/tauri.conf.json: ["plugins"]["updater"].endpoints'
  ])
})

test('fails and writes nothing without a plugins.updater object', () => {
  const p = project({ tauri: '{ "plugins": {} }' })
  const before = p.snapshot()
  const result = p.run()
  assert.equal(result.status, 2)
  assert.match(result.stderr, /has no "updater" object/)
  assert.deepEqual(p.snapshot(), before)
})

test('is idempotent and passes --check once synced', () => {
  const p = project()
  assertOk(p.run())
  const first = p.snapshot()
  assert.match(p.run().stdout, /in sync/)
  assertOk(p.run('--check'))
  assert.deepEqual(p.snapshot(), first)
})

test('--check lists every out-of-sync field and writes nothing', () => {
  const p = project()
  const before = p.snapshot()
  const result = p.run('--check')
  assert.equal(result.status, 1)
  for (const field of [
    'package.json: name',
    'package.json: description',
    'package.json: author',
    'package.json: license',
    'src-tauri/tauri.conf.json: productName',
    'src-tauri/tauri.conf.json: identifier',
    'src-tauri/tauri.conf.json: version',
    'src-tauri/tauri.conf.json: ["plugins"]["updater"].endpoints',
    'src-tauri/Cargo.toml: name',
    'src-tauri/Cargo.toml: description',
    'src-tauri/Cargo.toml: authors',
    'src-tauri/Cargo.toml: license',
    'src-tauri/tauri.dev.conf.json: productName',
    'src-tauri/tauri.local.conf.json: productName',
    '.release/release-please-config.json: ["packages"]["."].package-name'
  ]) {
    assert.ok(result.stderr.includes(field), `${field} not listed`)
  }
  assert.deepEqual(p.snapshot(), before)
})

test('--check reports only a field edited by hand', () => {
  const p = project()
  assertOk(p.run())
  p.write('src-tauri/Cargo.toml', p.read('src-tauri/Cargo.toml').replace('Ada Example', 'Eve'))
  const result = p.run('--check')
  assert.equal(result.status, 1)
  assert.deepEqual(result.stderr.match(/^ {2}- .*$/gm), ['  - src-tauri/Cargo.toml: authors'])
})

test('adds missing fields, inside [package] only', () => {
  const p = project({
    pkg: '{\n  "private": true\n}\n',
    tauri: '{ "plugins": { "updater": {} } }\n',
    cargo: '[package]\nversion = "0.0.0" # v\n\n[dependencies]\n'
  })
  assertOk(p.run())
  assert.equal(JSON.parse(p.read('package.json')).private, true)
  assert.equal(JSON.parse(p.read('package.json')).name, 'new-name')
  assert.equal(JSON.parse(p.read('src-tauri/tauri.conf.json')).version, '../package.json')
  assert.deepEqual(JSON.parse(p.read('src-tauri/tauri.conf.json')).plugins.updater, {
    endpoints: ['https://github.com/acme/new-name/releases/latest/download/latest.json']
  })
  assert.match(
    p.read('src-tauri/Cargo.toml'),
    /^\[package\]\nversion = "0\.0\.0" # v\nname = "new-name"\n[\s\S]*license = "Apache-2\.0"\n\n\[dependencies\]\n$/
  )
  assertOk(p.run('--check'))
})

test('appends a missing field after a last member that is itself replaced', () => {
  const p = project({ pkg: '{ "name": "old" }' })
  assertOk(p.run())
  assert.equal(JSON.parse(p.read('package.json')).name, 'new-name')
  assert.equal(JSON.parse(p.read('package.json')).license, 'Apache-2.0')
  assertOk(p.run('--check'))
})

test('keeps CRLF line endings', () => {
  const crlf = (text) => text.replaceAll('\n', '\r\n')
  const p = project({
    readme: crlf(README),
    pkg: crlf(PACKAGE_JSON),
    tauri: crlf(TAURI_CONF),
    cargo: crlf(CARGO_TOML),
    dev: crlf(DEV_CONF),
    local: crlf(LOCAL_CONF),
    release: crlf(RELEASE_CONFIG)
  })
  assertOk(p.run())
  for (const text of p.snapshot()) assert.doesNotMatch(text, /(?<!\r)\n/)
  assertOk(p.run('--check'))
})

test('escapes special characters in JSON and TOML', () => {
  const description = 'Says "hi" in C:\\temp, $& $1 # [package] é 🚀'
  const author = 'Zoë O\'Brien \\ <the "dev">'
  const p = project({ identity: { ...IDENTITY, description, author } })
  assertOk(p.run())
  assert.equal(JSON.parse(p.read('package.json')).description, description)
  assert.equal(JSON.parse(p.read('package.json')).author, author)
  const cargo = p.read('src-tauri/Cargo.toml')
  assert.ok(cargo.includes(`description = ${JSON.stringify(description)}\n`))
  assert.ok(cargo.includes(`authors = [${JSON.stringify(author)}]\n`))
  assertOk(p.run('--check'))
})

for (const [label, identity, message] of [
  ['malformed JSON', '{', /not valid JSON/],
  ['a missing field', { ...IDENTITY, author: undefined }, /"author" is missing/],
  ['an empty field', { ...IDENTITY, license: ' ' }, /"license" must be a non-empty string/],
  ['a line break', { ...IDENTITY, description: 'a\nb' }, /"description" must not contain/],
  ['a bad name', { ...IDENTITY, name: 'a/b' }, /"name" must be/],
  ['a bad packageName', { ...IDENTITY, packageName: 'New Name' }, /"packageName" must be/],
  ['a bad identifier', { ...IDENTITY, identifier: 'nodots' }, /"identifier" must be/],
  ['a bad repository', { ...IDENTITY, repository: 'acme' }, /"repository" must be/]
]) {
  test(`rejects an identity with ${label}`, () => {
    const p = project({ identity })
    const before = p.snapshot()
    const result = p.run()
    assert.equal(result.status, 2)
    assert.match(result.stderr, message)
    assert.deepEqual(p.snapshot(), before)
  })
}

for (const [label, files, message] of [
  ['no [package] section', { cargo: '[workspace]\n' }, /no \[package\] section/],
  [
    'a dotted key',
    { cargo: '[package]\nauthors.workspace = true\n' },
    /dotted keys are not supported/
  ],
  [
    'an inherited value',
    { cargo: '[package]\nlicense = { workspace = true }\n' },
    /cannot patch \[package\] "license"/
  ],
  ['a duplicate TOML key', { cargo: '[package]\nname = "a"\nname = "b"\n' }, /twice/],
  ['an unterminated string', { cargo: '[package]\nname = "a\n' }, /unterminated string/],
  ['a duplicate JSON key', { tauri: '{ "identifier": "a", "identifier": "b" }' }, /twice/],
  ['invalid JSON', { tauri: '{' }, /tauri\.conf\.json is not valid JSON/],
  ['an invalid overlay', { local: '{' }, /tauri\.local\.conf\.json is not valid JSON/]
]) {
  test(`fails and writes nothing on ${label}`, () => {
    const p = project(files)
    const before = p.snapshot()
    const result = p.run()
    assert.equal(result.status, 2)
    assert.match(result.stderr, message)
    assert.deepEqual(p.snapshot(), before)
  })
}

// With the Vitest test comparing these overlays to src/shared/appFlavor.ts, this fails when the
// suffixes of the script and of that module diverge.
test('the repository is in sync, flavor overlays included', () => {
  const result = spawnSync(process.execPath, [SCRIPT, '--check'], { encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
})

test('rejects an unknown argument instead of writing', () => {
  const p = project()
  const before = p.snapshot()
  assert.equal(p.run('--chek').status, 2)
  assert.deepEqual(p.snapshot(), before)
})
