/**
 * Tests of sync-identity.mjs, run on temporary copies of small project files (the application
 * folder's Tauri configuration, the root Cargo.toml and the others), plus a check that the
 * repository itself is in sync. Run with `pnpm test:scripts`. Exports nothing.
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
  "identifier": "com.old.app",
  "app": { "windows": [{ "title": "{ \\"identifier\\": 1 }", "width": 800 }] },
  "plugins": { "updater": { "pubkey": "KEY", "endpoints": ["https://old.example/latest.json"] } },
  "bundle": { "targets": ["deb", "rpm"], "icon": ["icons-release/32x32.png"] }
}
`

/**
 * Lists the icons a flavor bundles, as sync-identity writes them.
 *
 * @param {string} folder - the application folder.
 * @param {string} flavor - the flavor's name.
 * @returns {string[]} the paths, relative to template/backend/host/.
 * @example
 * icons('app', 'dev')[0] // '../../../app/resources/icons-dev/32x32.png'
 */
const icons = (folder, flavor) =>
  ['32x32.png', '128x128.png', '128x128@2x.png', 'icon.icns', 'icon.ico'].map(
    (file) => `../../../${folder}/resources/icons-${flavor}/${file}`
  )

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

// The template's release-please base, and an outdated generated configuration.
const RELEASE_BASE = `{
  "$schema": "https://example.com/schema.json",
  "packages": {
    ".": {
      "release-type": "node",
      "include-component-in-tag": false,
      "changelog-sections": [{ "type": "feat", "section": "Features" }]
    }
  }
}
`
const RELEASE_CONFIG = '{ "packages": { ".": { "package-name": "old-name" } } }\n'
const RELEASE_FILE = '.release/release-please-config.json'

const README = `# App
[Guide](https://old.github.io/old-name/guide/usage/installation.html#linux),
[workflow](https://old.github.io/contributing/dev-workflow.html), <https://old.github.io/old-name/>
[other project](https://tool.github.io/docs/intro.html)
`

// The application folder of IDENTITY, which names none: its package name.
const FOLDER = 'new-name'
const APP_CONF = `${FOLDER}/backend/tauri.app.conf.json`
const DEV_FILE = `${FOLDER}/backend/tauri.dev.conf.json`
const LOCAL_FILE = `${FOLDER}/backend/tauri.local.conf.json`

const FILES = [
  'README.md',
  'package.json',
  APP_CONF,
  'Cargo.toml',
  DEV_FILE,
  LOCAL_FILE,
  '.release/release-please-config.json'
]

const CARGO_TOML = `# license = "comment"
[workspace]
members = ["template/backend/*"]

[workspace.package] # the package
version = "0.1.0" # keep this comment
metadata_text = """
[workspace.dependencies]
license = "inside a string"
"""
description = 'Old'
authors = [
  "Old [one]", # first
  "Old two",
]
license = "MIT"

[workspace.dependencies]
serde = { version = "1", features = ["derive"] }

[profile.release]
lto = true
`

const directories = []
afterEach(() => {
  for (const dir of directories.splice(0)) rmSync(dir, { recursive: true, force: true })
})

/**
 * Writes the fixtures in a temporary project.
 *
 * @param {object} [files] - the contents replacing the default fixtures.
 * @returns {{root: string, read: Function, write: Function, run: Function, snapshot: Function}}
 * its folder, and helpers to read and write its files, run the script on it and read every managed
 * file.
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
  // The fixtures of the application folder go in the folder the identity names, when it is valid.
  const named = typeof identity === 'object' && (identity.appFolder ?? identity.packageName)
  const folder = typeof named === 'string' && /^[a-z][a-z0-9-]*$/.test(named) ? named : FOLDER
  mkdirSync(join(root, folder, 'backend'), { recursive: true })
  const write = (file, content) => writeFileSync(join(root, file), content)
  write('app.identity.json', typeof identity === 'string' ? identity : JSON.stringify(identity))
  write('README.md', readme)
  write('package.json', pkg)
  write(`${folder}/backend/tauri.app.conf.json`, tauri)
  write('Cargo.toml', cargo)
  write(`${folder}/backend/tauri.dev.conf.json`, dev)
  write(`${folder}/backend/tauri.local.conf.json`, local)
  mkdirSync(join(root, 'template/config'), { recursive: true })
  write('template/config/release-please.base.json', RELEASE_BASE)
  mkdirSync(join(root, '.release'))
  if (release !== null) write(RELEASE_FILE, release)
  const read = (file) => readFileSync(join(root, file), 'utf8')
  return {
    root,
    read,
    write,
    run: (...args) =>
      spawnSync(process.execPath, [SCRIPT, '--root', root, ...args], { encoding: 'utf8' }),
    snapshot: () => FILES.map((file) => read(file.replace(FOLDER, folder)))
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
    p.read(APP_CONF),
    TAURI_CONF.replace('"productName": "Old"', '"productName": "New Name"')
      .replace('com.old.app', 'org.acme.new-name')
      .replace(
        'https://old.example/latest.json',
        'https://github.com/acme/new-name/releases/latest/download/latest.json'
      )
      .replace('["icons-release/32x32.png"]', JSON.stringify(icons(FOLDER, 'release')))
      .replace('] }\n}', '] },\n  "mainBinaryName": "new-name"\n}')
  )
  assert.equal(
    p.read('Cargo.toml'),
    CARGO_TOML.replace("'Old'", '"A new description."')
      .replace(/authors = \[[\s\S]*?\n\]/, 'authors = ["Ada Example"]')
      .replace('license = "MIT"', 'license = "Apache-2.0"')
  )
  assert.equal(
    p.read(DEV_FILE),
    DEV_CONF.replace('"Old"', '"New Name - DEV"').replace(
      '["icons-dev/32x32.png"]',
      JSON.stringify(icons(FOLDER, 'dev'))
    )
  )
  assert.equal(
    p.read(LOCAL_FILE),
    LOCAL_CONF.replace('"Old"', '"New Name - Local Build"').replace(
      '["icons-local/32x32.png"]',
      JSON.stringify(icons(FOLDER, 'local'))
    )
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

test('generates the release-please config from the base and the identity', () => {
  const p = project()
  assertOk(p.run())
  const base = JSON.parse(RELEASE_BASE)
  base.packages['.']['package-name'] = 'new-name'
  assert.equal(p.read(RELEASE_FILE), `${JSON.stringify(base, null, 2)}\n`)
})

test("merges the repository's release-please settings over the base and the identity", () => {
  const p = project()
  p.write(
    '.release/release-please.app.json',
    JSON.stringify({
      'bootstrap-sha': 'abc',
      packages: {
        '.': {
          'package-name': 'chosen',
          'include-component-in-tag': true,
          'changelog-sections': [{ type: 'fix', section: 'Fixes' }],
          'extra-files': ['a.txt']
        },
        'crates/other': { 'release-type': 'rust' }
      }
    })
  )
  assertOk(p.run())
  assert.deepEqual(JSON.parse(p.read(RELEASE_FILE)), {
    $schema: 'https://example.com/schema.json',
    packages: {
      '.': {
        'release-type': 'node',
        'include-component-in-tag': true,
        'changelog-sections': [{ type: 'fix', section: 'Fixes' }],
        'package-name': 'chosen',
        'extra-files': ['a.txt']
      },
      'crates/other': { 'release-type': 'rust' }
    },
    'bootstrap-sha': 'abc'
  })
  assertOk(p.run('--check'))
})

for (const [label, file, content] of [
  ['the base changed', 'template/config/release-please.base.json', '{"packages":{".":{}}}'],
  ['the additions changed', '.release/release-please.app.json', '{"bootstrap-sha":"a"}'],
  ['edited by hand', RELEASE_FILE, '{}\n']
]) {
  test(`--check fails on a release-please config out of date: ${label}`, () => {
    const p = project()
    assertOk(p.run())
    p.write(file, content)
    const before = p.read(RELEASE_FILE)
    const result = p.run('--check')
    assert.equal(result.status, 1)
    assert.deepEqual(result.stderr.match(/^ {2}- .*$/gm), [
      `  - ${RELEASE_FILE}: generated content`
    ])
    assert.equal(p.read(RELEASE_FILE), before)
  })
}

test('creates a missing release-please config, which --check reports', () => {
  const p = project({ release: null })
  const result = p.run('--check')
  assert.equal(result.status, 1)
  assert.match(result.stderr, /release-please-config\.json: generated content/)
  assertOk(p.run())
  assert.equal(JSON.parse(p.read(RELEASE_FILE)).packages['.']['package-name'], 'new-name')
})

test('never writes the release manifest, the changelog or the version', () => {
  const p = project()
  const manifest = '{ ".": "1.2.3" }\n'
  p.write('.release/release-please-manifest.json', manifest)
  p.write('CHANGELOG.md', '# Changelog\n')
  assertOk(p.run())
  assert.equal(p.read('.release/release-please-manifest.json'), manifest)
  assert.equal(p.read('CHANGELOG.md'), '# Changelog\n')
  assert.equal(JSON.parse(p.read('package.json')).version, '1.2.3')
})

for (const [label, content, message] of [
  ['invalid JSON', '{', /release-please\.app\.json is not valid JSON/],
  ['an array', '[]', /release-please\.app\.json must hold a JSON object/],
  ['no packages["."] left', '{"packages":{".":null}}', /has no packages\["\."\] object/]
]) {
  test(`fails and writes nothing on release-please additions with ${label}`, () => {
    const p = project()
    p.write('.release/release-please.app.json', content)
    const before = p.snapshot()
    const result = p.run()
    assert.equal(result.status, 2)
    assert.match(result.stderr, message)
    assert.deepEqual(p.snapshot(), before)
  })
}

// A manifest depending on the application folder's backend, at the path of another folder.
const APP_CARGO_TOML = `${CARGO_TOML}
[workspace.dependencies.other]
path = "app/backend"

[workspace.dependencies]
tauri-plugin-application = { path = "app/backend", features = [] } # the app's
`

/**
 * Reads the path a manifest gives the application folder's backend.
 *
 * @param {string} cargo - the manifest.
 * @returns {string | undefined} the path.
 * @example
 * appPath('tauri-plugin-application = { path = "app/backend" }') // 'app/backend'
 */
const appPath = (cargo) => /^tauri-plugin-application = \{ path = "([^"]*)"/m.exec(cargo)?.[1]

for (const [label, identity, folder] of [
  ['"appFolder"', { ...IDENTITY, appFolder: 'my-folder' }, 'my-folder'],
  ['the package name by default', IDENTITY, 'new-name']
]) {
  test(`points the application crate's path at the folder named by ${label}`, () => {
    const cargo = APP_CARGO_TOML.replace(
      '[workspace.dependencies]\nserde',
      '[workspace.metadata]\nserde'
    )
    const p = project({ identity, cargo })
    const check = p.run('--check')
    assert.equal(check.status, 1)
    assert.match(
      check.stderr,
      /Cargo\.toml: \[workspace\.dependencies\] tauri-plugin-application\.path/
    )
    assertOk(p.run())
    const patched = p.read('Cargo.toml')
    assert.equal(appPath(patched), `${folder}/backend`)
    // Nothing else of the dependency's line, nor another dependency's path, is touched.
    assert.match(patched, /backend", features = \[\] \} # the app's\n/)
    assert.match(patched, /\[workspace\.dependencies\.other\]\npath = "app\/backend"\n/)
    // The folder's Tauri configuration, which it holds, bundles the icons of its resources/.
    const config = JSON.parse(p.read(`${folder}/backend/tauri.app.conf.json`))
    assert.deepEqual(config.bundle.icon, icons(folder, 'release'))
    assertOk(p.run('--check'))
  })
}

test('fails on an application folder that does not exist, as its files are missing', () => {
  const p = project({ identity: { ...IDENTITY, appFolder: 'gone' } })
  rmSync(join(p.root, 'gone'), { recursive: true })
  const result = p.run()
  assert.equal(result.status, 2)
  assert.match(result.stderr, /The application folder gone\/ does not exist/)
  assert.match(result.stderr, /cannot read gone\/backend\/tauri\.app\.conf\.json/)
})

for (const [label, identity, message] of [
  ['a path', { ...IDENTITY, appFolder: '../elsewhere' }, /"appFolder" must be a folder name/],
  ['capitals', { ...IDENTITY, appFolder: 'App' }, /"appFolder" must be a folder name/],
  ['not a string', { ...IDENTITY, appFolder: 3 }, /"appFolder" must be a folder name/],
  ...['template', 'src', 'src-tauri', 'docs', 'resources', 'dist', 'build', 'nul'].map(
    (appFolder) => [appFolder, { ...IDENTITY, appFolder }, /"appFolder" must not be/]
  ),
  [
    'a reserved package name by default',
    { ...IDENTITY, packageName: 'docs' },
    /"appFolder" must not be "docs" \(the package name, by default\)/
  ]
]) {
  test(`rejects an application folder that is ${label}`, () => {
    const p = project({ identity })
    const before = p.snapshot()
    const result = p.run()
    assert.equal(result.status, 2)
    assert.match(result.stderr, message)
    assert.deepEqual(p.snapshot(), before)
  })
}

test('--check reports an updater endpoint of another repository', () => {
  const p = project()
  assertOk(p.run())
  p.write(APP_CONF, p.read(APP_CONF).replace('acme/new-name', 'someone/else'))
  const result = p.run('--check')
  assert.equal(result.status, 1)
  assert.deepEqual(result.stderr.match(/^ {2}- .*$/gm), [
    `  - ${APP_CONF}: ["plugins"]["updater"].endpoints`
  ])
})

for (const [label, files, message] of [
  ['a plugins.updater object', { tauri: '{ "plugins": {}, "bundle": {} }' }, /no "updater" object/],
  ['a bundle object', { dev: '{ "productName": "Old" }' }, /no "bundle" object/]
]) {
  test(`fails and writes nothing without ${label}`, () => {
    const p = project(files)
    const before = p.snapshot()
    const result = p.run()
    assert.equal(result.status, 2)
    assert.match(result.stderr, message)
    assert.deepEqual(p.snapshot(), before)
  })
}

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
    `${APP_CONF}: productName`,
    `${APP_CONF}: mainBinaryName`,
    `${APP_CONF}: identifier`,
    `${APP_CONF}: ["plugins"]["updater"].endpoints`,
    `${APP_CONF}: ["bundle"].icon`,
    'Cargo.toml: description',
    'Cargo.toml: authors',
    'Cargo.toml: license',
    `${DEV_FILE}: productName`,
    `${DEV_FILE}: ["bundle"].icon`,
    `${LOCAL_FILE}: productName`,
    '.release/release-please-config.json: generated content'
  ]) {
    assert.ok(result.stderr.includes(field), `${field} not listed`)
  }
  assert.deepEqual(p.snapshot(), before)
})

test('--check reports only a field edited by hand', () => {
  const p = project()
  assertOk(p.run())
  p.write('Cargo.toml', p.read('Cargo.toml').replace('Ada Example', 'Eve'))
  const result = p.run('--check')
  assert.equal(result.status, 1)
  assert.deepEqual(result.stderr.match(/^ {2}- .*$/gm), ['  - Cargo.toml: authors'])
})

test('adds missing fields, inside [workspace.package] only', () => {
  const p = project({
    pkg: '{\n  "private": true\n}\n',
    tauri: '{ "plugins": { "updater": {} }, "bundle": {} }\n',
    cargo: '[workspace.package]\nversion = "0.0.0" # v\n\n[workspace.dependencies]\n'
  })
  assertOk(p.run())
  assert.equal(JSON.parse(p.read('package.json')).private, true)
  assert.equal(JSON.parse(p.read('package.json')).name, 'new-name')
  assert.equal(JSON.parse(p.read(APP_CONF)).mainBinaryName, 'new-name')
  assert.deepEqual(JSON.parse(p.read(APP_CONF)).plugins.updater, {
    endpoints: ['https://github.com/acme/new-name/releases/latest/download/latest.json']
  })
  assert.deepEqual(JSON.parse(p.read(APP_CONF)).bundle.icon, icons(FOLDER, 'release'))
  assert.match(
    p.read('Cargo.toml'),
    /^\[workspace\.package\]\nversion = "0\.0\.0" # v\ndescription = [\s\S]*license = "Apache-2\.0"\n\n\[workspace\.dependencies\]\n$/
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
  const description = 'Says "hi" in C:\\temp, $& $1 # [workspace.package] é 🚀'
  const author = 'Zoë O\'Brien \\ <the "dev">'
  const p = project({ identity: { ...IDENTITY, description, author } })
  assertOk(p.run())
  assert.equal(JSON.parse(p.read('package.json')).description, description)
  assert.equal(JSON.parse(p.read('package.json')).author, author)
  const cargo = p.read('Cargo.toml')
  assert.ok(cargo.includes(`description = ${JSON.stringify(description)}\n`))
  assert.ok(cargo.includes(`authors = [${JSON.stringify(author)}]\n`))
  assertOk(p.run('--check'))
})

test('accepts an emoji and writes it into no file', () => {
  const p = project({ identity: { ...IDENTITY, emoji: '🦊' } })
  assertOk(p.run())
  for (const text of [p.read('package.json'), p.read('Cargo.toml')]) assert.doesNotMatch(text, /🦊/u)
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
  ['a bad repository', { ...IDENTITY, repository: 'acme' }, /"repository" must be/],
  ['an empty emoji', { ...IDENTITY, emoji: '' }, /"emoji" must be/],
  ['an emoji that is not a string', { ...IDENTITY, emoji: 1 }, /"emoji" must be/],
  ['an emoji with a line break', { ...IDENTITY, emoji: '🐧\n' }, /"emoji" must be/]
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
  [
    'no [workspace.package] section',
    { cargo: '[workspace]\n' },
    /no \[workspace\.package\] section/
  ],
  [
    'a dotted key',
    { cargo: '[workspace.package]\nauthors.extra = true\n' },
    /dotted keys are not supported/
  ],
  [
    'a table value',
    { cargo: '[workspace.package]\nlicense = { file = "x" }\n' },
    /cannot patch \[workspace\.package\] "license"/
  ],
  [
    'a duplicate TOML key',
    { cargo: '[workspace.package]\nlicense = "a"\nlicense = "b"\n' },
    /twice/
  ],
  [
    'an unterminated string',
    { cargo: '[workspace.package]\nlicense = "a\n' },
    /unterminated string/
  ],
  ['a duplicate JSON key', { tauri: '{ "identifier": "a", "identifier": "b" }' }, /twice/],
  ['invalid JSON', { tauri: '{' }, /tauri\.app\.conf\.json is not valid JSON/],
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

// With the Vitest test comparing these overlays to template/frontend/src/appFlavor.ts, this fails
// when the suffixes of the script and of that module diverge.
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
