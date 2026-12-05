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
  "bundle": { "targets": ["deb", "rpm"] }
}
`

const overlay = (flavor) => `{
  "productName": "Old",
  "bundle": { "icon": ["icons-${flavor}/32x32.png"] }
}
`
const DEV_CONF = overlay('dev')
const LOCAL_CONF = overlay('local')

const FILES = [
  'package.json',
  'src-tauri/tauri.conf.json',
  'src-tauri/Cargo.toml',
  'src-tauri/tauri.dev.conf.json',
  'src-tauri/tauri.local.conf.json'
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

function project(files = {}) {
  const {
    identity = IDENTITY,
    pkg = PACKAGE_JSON,
    tauri = TAURI_CONF,
    cargo = CARGO_TOML,
    dev = DEV_CONF,
    local = LOCAL_CONF
  } = files
  const root = mkdtempSync(join(tmpdir(), 'sync-identity-'))
  directories.push(root)
  mkdirSync(join(root, 'src-tauri'))
  const write = (file, content) => writeFileSync(join(root, file), content)
  write('app.identity.json', typeof identity === 'string' ? identity : JSON.stringify(identity))
  write('package.json', pkg)
  write('src-tauri/tauri.conf.json', tauri)
  write('src-tauri/Cargo.toml', cargo)
  write('src-tauri/tauri.dev.conf.json', dev)
  write('src-tauri/tauri.local.conf.json', local)
  const read = (file) => readFileSync(join(root, file), 'utf8')
  return {
    read,
    write,
    run: (...args) =>
      spawnSync(process.execPath, [SCRIPT, '--root', root, ...args], { encoding: 'utf8' }),
    snapshot: () => FILES.map(read)
  }
}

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
    'src-tauri/Cargo.toml: name',
    'src-tauri/Cargo.toml: description',
    'src-tauri/Cargo.toml: authors',
    'src-tauri/Cargo.toml: license',
    'src-tauri/tauri.dev.conf.json: productName',
    'src-tauri/tauri.local.conf.json: productName'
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
    tauri: '{}\n',
    cargo: '[package]\nversion = "0.0.0" # v\n\n[dependencies]\n'
  })
  assertOk(p.run())
  assert.equal(JSON.parse(p.read('package.json')).private, true)
  assert.equal(JSON.parse(p.read('package.json')).name, 'new-name')
  assert.equal(JSON.parse(p.read('src-tauri/tauri.conf.json')).version, '../package.json')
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
    pkg: crlf(PACKAGE_JSON),
    tauri: crlf(TAURI_CONF),
    cargo: crlf(CARGO_TOML),
    dev: crlf(DEV_CONF),
    local: crlf(LOCAL_CONF)
  })
  assertOk(p.run())
  for (const text of p.snapshot()) assert.doesNotMatch(text, /(?<!\r)\n/)
  assertOk(p.run('--check'))
})

test('escapes special characters in JSON and TOML', () => {
  const description = 'Says "hi" in C:\\temp, $& $1 # [package] é 🚀'
  const author = "Zoë O'Brien \\ <the \"dev\">"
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
