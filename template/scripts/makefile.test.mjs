/**
 * Tests of the make targets' split between template/template.mk and a repository's root Makefile,
 * on a temporary project: `make help` lists both, and the repository can add and extend targets.
 * The project's root Makefile, identity and application folder are the tests' own, so that what a
 * repository adds to its files doesn't change the results; only its own Makefile is loaded as is.
 * Run with `pnpm test:scripts`; skipped on Windows, where make can't be relied on.
 *
 * Content: the temporary project, the listing and extension cases, the crates the Rust checks cover
 * (the Cargo workspace's) and the Tauri commands, which take the application folder's
 * configuration. Exports nothing.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import process from 'node:process'
import { afterEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const options = { skip: process.platform === 'win32' }
const ROOT = new URL('../../', import.meta.url)

// The project's own files, whatever the repository running these tests holds in them.
const IDENTITY = { name: 'My App', packageName: 'my-app', appFolder: 'app-code' }

// What the template's Makefile reads when make loads it, copied from the repository.
const FILES = ['template/template.mk', 'package.json', 'rust-toolchain.toml']

const directories = []
afterEach(() => {
  for (const dir of directories.splice(0)) rmSync(dir, { recursive: true, force: true })
})

/**
 * Makes a temporary project: the template's Makefile, a root Makefile including it, an identity and
 * an application folder with a backend.
 *
 * @param {string} [additions] - what the repository appends to its root Makefile.
 * @param {Record<string, string>} [files] - files to write over the copies, by relative path.
 * @returns {(...targets: string[]) => {status: number, stdout: string, stderr: string}} runs make
 * in that project.
 * @throws {Error} when the temporary files cannot be written.
 * @example
 * project('seed: ## Fill\n')('help').stdout
 */
function project(additions = '', files = {}) {
  const root = mkdtempSync(join(tmpdir(), 'makefile-'))
  directories.push(root)
  for (const file of FILES) {
    mkdirSync(dirname(join(root, file)), { recursive: true })
    copyFileSync(fileURLToPath(new URL(file, ROOT)), join(root, file))
  }
  const own = {
    Makefile: `include template/template.mk\n${additions}`,
    'app.identity.json': `${JSON.stringify(IDENTITY, null, 2)}\n`,
    'app-code/backend/tauri.local.conf.json': '{ "productName": "My App - Local Build" }\n',
    ...files
  }
  for (const [file, content] of Object.entries(own)) {
    mkdirSync(dirname(join(root, file)), { recursive: true })
    writeFileSync(join(root, file), content)
  }
  // These tests run under `make tests`: its flags must not reach the make they start.
  const env = { ...process.env }
  for (const name of ['MAKEFLAGS', 'MAKELEVEL', 'MFLAGS', 'MAKEFILES']) delete env[name]
  return (...targets) =>
    spawnSync('make', ['--no-print-directory', ...targets], { cwd: root, encoding: 'utf8', env })
}

/**
 * Reads the target names `make help` printed.
 *
 * @param {string} output - what it printed.
 * @returns {string[]} the names, in order.
 * @example
 * listed('  help                    List the targets\n') // ['help']
 */
const listed = (output) => [...output.matchAll(/^ {2}(\S+)/gm)].map((match) => match[1])

test("lists the template's targets, by default", options, () => {
  const result = project()()
  assert.equal(result.status, 0, result.stderr)
  const targets = listed(result.stdout)
  for (const target of ['help', 'install', 'icons', 'tests', 'lint-check', 'build-docs']) {
    assert.ok(targets.includes(target), `${target} not listed`)
  }
})

test("the repository's own Makefile includes the template's targets", options, () => {
  const env = { ...process.env }
  for (const name of ['MAKEFLAGS', 'MAKELEVEL', 'MFLAGS', 'MAKEFILES']) delete env[name]
  const result = spawnSync('make', ['--no-print-directory', 'help'], {
    cwd: fileURLToPath(ROOT),
    encoding: 'utf8',
    env
  })
  assert.equal(result.status, 0, result.stderr)
  for (const target of ['install', 'tests', 'template-setup', 'template-update']) {
    assert.ok(listed(result.stdout).includes(target), `${target} not listed`)
  }
})

test("lists and runs the repository's own targets", options, () => {
  const make = project('seed-data2: ## Fill the app\n\t@echo seeded\n')
  assert.ok(listed(make('help').stdout).includes('seed-data2'))
  assert.equal(make('seed-data2').stdout, 'seeded\n')
  // The default stays the list of targets, not the repository's first one.
  assert.ok(listed(make().stdout).includes('seed-data2'))
})

test('lets the repository extend a template target', options, () => {
  const make = project('help: extra\n\nextra:\n\t@echo extended\n')
  const result = make('help')
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /^extended\n/)
  assert.ok(listed(result.stdout).includes('install'))
})

test('checks and tests every crate of the Cargo workspace, from the root', options, () => {
  // A dry run prints the commands without running them.
  const result = project()('--dry-run', 'tests', 'lint-check', 'typecheck')
  assert.equal(result.status, 0, result.stderr)
  for (const command of ['test', 'clippy', 'check']) {
    assert.match(result.stdout, new RegExp(`cargo ${command} --workspace `), `cargo ${command}`)
  }
  assert.match(result.stdout, /cargo fmt --all --check/)
  assert.doesNotMatch(result.stdout, /--manifest-path (?!template\/tools\/icon-generator\/)/)
})

for (const [target, command] of [
  ['run-dev', 'dev --flavor dev'],
  ['build-system-unpacked', 'build --flavor local --no-bundle']
]) {
  test(`${target} runs the Tauri CLI with the application folder's configuration`, options, () => {
    const result = project()('--dry-run', target)
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, new RegExp(`node template/scripts/tauri\\.mjs ${command}`))
  })
}

test("the icons are the application folder's", options, () => {
  const result = project()('--dry-run', 'icons')
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /--config app-code\/resources\/app-icons\.toml/)
  assert.match(result.stdout, /tauri icon "app-code\/resources\/\$\{source#\*:\}"/)
  assert.match(result.stdout, /"app-code\/resources\/icons-\$flavor\/\$file"/)
})
