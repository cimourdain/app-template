/**
 * Tests of updater-signing.mjs, run on temporary configurations, and of the updater setup of the
 * template's Tauri project and the repository's application folder: only the release overlay
 * creates update bundles, and only desktop is granted the updater. No signing key is involved. Run with `pnpm test:scripts`. Exports nothing.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { afterEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const SCRIPT = fileURLToPath(new URL('./updater-signing.mjs', import.meta.url))
const PLACEHOLDER = 'REPLACE_WITH_TAURI_UPDATER_PUBLIC_KEY'

const directories = []
afterEach(() => {
  for (const dir of directories.splice(0)) rmSync(dir, { recursive: true, force: true })
})

/**
 * Runs the script on a temporary configuration.
 *
 * @param {string} config - the content of the application folder's tauri.app.conf.json.
 * @param {string} hasKey - the value of HAS_SIGNING_KEY.
 * @returns {{status: number, stdout: string, stderr: string, output: string}} the run's result,
 * with what it appended to GITHUB_OUTPUT.
 * @throws {Error} when the temporary files cannot be written or read.
 * @example
 * run(withKey('some-key'), 'true').output // 'enabled=true\n'
 */
function run(config, hasKey) {
  const root = mkdtempSync(join(tmpdir(), 'updater-signing-'))
  directories.push(root)
  writeProject(root, config)
  const outputFile = join(root, 'output')
  writeFileSync(outputFile, '')
  const result = spawnSync(process.execPath, [SCRIPT, '--root', root], {
    encoding: 'utf8',
    env: { ...process.env, HAS_SIGNING_KEY: hasKey, GITHUB_OUTPUT: outputFile }
  })
  return { ...result, output: readFileSync(outputFile, 'utf8') }
}

/**
 * Writes the files the script reads in a project: the identity, naming the application folder
 * "my-folder", and that folder's Tauri configuration.
 *
 * @param {string} root - the project directory.
 * @param {string} config - the content of the folder's tauri.app.conf.json.
 * @returns {void}
 * @throws {Error} when a file cannot be written.
 * @example
 * writeProject(root, withKey('k'))
 */
function writeProject(root, config) {
  writeFileSync(join(root, 'app.identity.json'), '{ "packageName": "x", "appFolder": "my-folder" }')
  mkdirSync(join(root, 'my-folder/backend'), { recursive: true })
  writeFileSync(join(root, 'my-folder/backend/tauri.app.conf.json'), config)
}

/**
 * Builds a configuration with the given public key.
 *
 * @param {string} pubkey - the key.
 * @returns {string} the configuration's text.
 * @example
 * withKey('k') // '{"plugins":{"updater":{"pubkey":"k"}}}'
 */
const withKey = (pubkey) => JSON.stringify({ plugins: { updater: { pubkey } } })

/**
 * Reads a JSON file of the repository.
 *
 * @param {string} file - its path from the repository root.
 * @returns {any} the parsed content.
 * @throws {Error} when it cannot be read or parsed.
 * @example
 * repositoryJson('package.json').name
 */
const repositoryJson = (file) =>
  JSON.parse(readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'))

// "not-the-placeholder" stands for a configured public key: the script never decodes it.
for (const [label, pubkey, hasKey, enabled, level] of [
  ['both the key and the secret', 'not-the-placeholder', 'true', true, 'notice'],
  ['the placeholder and a secret', PLACEHOLDER, 'true', false, 'notice'],
  ['the placeholder and no secret', PLACEHOLDER, 'false', false, 'notice'],
  ['an empty key and a secret', ' ', 'true', false, 'notice'],
  ['a key but no secret', 'not-the-placeholder', 'false', false, 'warning'],
  ['a key and an unset variable', 'not-the-placeholder', '', false, 'warning']
]) {
  test(`${enabled ? 'signs' : 'does not sign'} with ${label}`, () => {
    const result = run(withKey(pubkey), hasKey)
    assert.equal(result.status, 0, result.stderr)
    assert.equal(result.output, `enabled=${enabled}\n`)
    assert.match(result.stdout, new RegExp(`^::${level} title=Desktop updates::`, 'm'))
  })
}

test('fails without an updater public key in the configuration', () => {
  const result = run('{}', 'true')
  assert.equal(result.status, 2)
  assert.match(result.stderr, /my-folder\/backend\/tauri\.app\.conf\.json has no plugins\.updater\.pubkey/)
  assert.equal(result.output, '')
})

test('reads the project holding template/scripts/ without --root', () => {
  const root = mkdtempSync(join(tmpdir(), 'updater-signing-'))
  directories.push(root)
  writeProject(root, withKey('not-the-placeholder'))
  mkdirSync(join(root, 'template/scripts'), { recursive: true })
  const copy = join(root, 'template/scripts/updater-signing.mjs')
  copyFileSync(SCRIPT, copy)
  // Run from the system's temporary folder: the working directory plays no part.
  const result = spawnSync(process.execPath, [copy], {
    cwd: tmpdir(),
    encoding: 'utf8',
    env: { ...process.env, HAS_SIGNING_KEY: 'true', GITHUB_OUTPUT: '' }
  })
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /signed updates/)
})

// The application folder's Tauri configuration files, from the repository's root.
const identity = repositoryJson('app.identity.json')
const APP_BACKEND = `${identity.appFolder ?? identity.packageName}/backend`

test('only the release overlay creates update bundles', () => {
  assert.equal(
    repositoryJson('template/backend/host/tauri.updater.conf.json').bundle.createUpdaterArtifacts,
    true
  )
  for (const file of [
    'template/backend/host/tauri.conf.json',
    `${APP_BACKEND}/tauri.app.conf.json`,
    `${APP_BACKEND}/tauri.dev.conf.json`,
    `${APP_BACKEND}/tauri.local.conf.json`
  ]) {
    assert.equal(repositoryJson(file).bundle.createUpdaterArtifacts, undefined, file)
  }
})

test('grants the updater to desktop platforms only', () => {
  const desktop = repositoryJson('template/backend/host/capabilities/template-desktop.json')
  assert.deepEqual(desktop.platforms, ['linux', 'macOS', 'windows'])
  assert.ok(desktop.permissions.includes('updater:default'))
  const everywhere = repositoryJson('template/backend/host/capabilities/template.json')
  assert.ok(!everywhere.permissions.some((permission) => `${permission}`.startsWith('updater:')))
})
