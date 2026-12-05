/**
 * Tests of the make targets' split between template/template.mk and a repository's root Makefile,
 * on a temporary project: `make help` lists both, and the repository can add and extend targets.
 * Run with `pnpm test:scripts`; skipped on Windows, where make can't be relied on.
 *
 * Content: the temporary project, and the listing and extension cases. Exports nothing.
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

// What the Makefiles are made of, and what they read when make loads them.
const FILES = [
  'Makefile',
  'template/template.mk',
  'package.json',
  'rust-toolchain.toml',
  'app.identity.json',
  'src-tauri/tauri.local.conf.json'
]

const directories = []
afterEach(() => {
  for (const dir of directories.splice(0)) rmSync(dir, { recursive: true, force: true })
})

/**
 * Copies the Makefiles into a temporary project.
 *
 * @param {string} [additions] - what the repository appends to its root Makefile.
 * @returns {(...targets: string[]) => {status: number, stdout: string, stderr: string}} runs make
 * in that project.
 * @throws {Error} when the temporary files cannot be written.
 * @example
 * project('seed: ## Fill\n')('help').stdout
 */
function project(additions = '') {
  const root = mkdtempSync(join(tmpdir(), 'makefile-'))
  directories.push(root)
  for (const file of FILES) {
    mkdirSync(dirname(join(root, file)), { recursive: true })
    copyFileSync(fileURLToPath(new URL(file, ROOT)), join(root, file))
  }
  writeFileSync(join(root, 'Makefile'), additions, { flag: 'a' })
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
