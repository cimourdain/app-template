/**
 * Tests of updater-manifest.mjs on a made-up release, named as GitHub renames Tauri's packages.
 * The signatures are plain text: the script copies them without reading them. Run with
 * `pnpm test:scripts`. Exports nothing.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { afterEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const SCRIPT = fileURLToPath(new URL('./updater-manifest.mjs', import.meta.url))
const BASE = 'https://github.com/acme/app/releases/download/v1.2.3/'

const APPIMAGE = 'My.App_1.2.3_amd64.AppImage'
const DEB = 'My.App_1.2.3_amd64.deb'
const RPM = 'My.App-1.2.3-1.x86_64.rpm'
const NSIS = 'My.App_1.2.3_x64-setup.exe'
const MSI = 'My.App_1.2.3_x64_en-US.msi'
const MACOS = 'My.App.app.tar.gz'
const BUNDLES = [APPIMAGE, DEB, RPM, NSIS, MSI, MACOS]

const directories = []
afterEach(() => {
  for (const dir of directories.splice(0)) rmSync(dir, { recursive: true, force: true })
})

/**
 * Runs the script on a temporary release.
 *
 * @param {object} [options] - what differs from a complete release.
 * @param {string[]} [options.files] - the bundles on the release.
 * @param {Record<string, string>} [options.signatures] - signature text by bundle name.
 * @param {object} [options.release] - fields replacing the release's.
 * @param {boolean} [options.installed] - runs a copy of the script from the project's
 * template/scripts/, without --root, instead of this repository's with --root.
 * @returns {{status: number, stdout: string, stderr: string, manifest: object | null}} the run's
 * result, with the manifest it wrote, if any.
 * @throws {Error} when the temporary files cannot be written or read.
 * @example
 * run().manifest.version // '1.2.3'
 */
function run({ files = BUNDLES, signatures, release = {}, installed = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'updater-manifest-'))
  directories.push(root)
  writeFileSync(join(root, 'package.json'), '{ "version": "1.2.3" }')
  mkdirSync(join(root, 'signatures'))
  const signed = signatures ?? Object.fromEntries(files.map((name) => [name, `sig of ${name}\n`]))
  for (const [name, text] of Object.entries(signed)) {
    writeFileSync(join(root, 'signatures', `${name}.sig`), text)
  }
  // The release also holds what is not an update bundle: the disk image and the .sig files.
  const names = [...files, ...files.map((name) => `${name}.sig`), 'My.App_1.2.3_universal.dmg']
  writeFileSync(
    join(root, 'release.json'),
    JSON.stringify({
      assets: names.map((name) => ({ name, url: `${BASE}${name}` })),
      body: 'Changes',
      publishedAt: '2026-01-02T03:04:05Z',
      ...release
    })
  )
  let script = SCRIPT
  const args = ['--release', join(root, 'release.json')]
  args.push('--signatures', join(root, 'signatures'), '--output', join(root, 'latest.json'))
  if (installed) {
    mkdirSync(join(root, 'template/scripts'), { recursive: true })
    script = join(root, 'template/scripts/updater-manifest.mjs')
    copyFileSync(SCRIPT, script)
  } else {
    args.push('--root', root)
  }
  const result = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' })
  const output = join(root, 'latest.json')
  const manifest = existsSync(output) ? JSON.parse(readFileSync(output, 'utf8')) : null
  return { ...result, manifest }
}

test('maps every platform and package type to its bundle and signature', () => {
  const result = run()
  assert.equal(result.status, 0, result.stderr)
  const entry = (name) => ({ signature: `sig of ${name}`, url: `${BASE}${name}` })
  assert.deepEqual(result.manifest, {
    version: '1.2.3',
    notes: 'Changes',
    pub_date: '2026-01-02T03:04:05Z',
    platforms: {
      'linux-x86_64': entry(APPIMAGE),
      'linux-x86_64-appimage': entry(APPIMAGE),
      'linux-x86_64-deb': entry(DEB),
      'linux-x86_64-rpm': entry(RPM),
      'windows-x86_64': entry(NSIS),
      'windows-x86_64-nsis': entry(NSIS),
      'windows-x86_64-msi': entry(MSI),
      'darwin-aarch64': entry(MACOS),
      'darwin-aarch64-app': entry(MACOS),
      'darwin-x86_64': entry(MACOS),
      'darwin-x86_64-app': entry(MACOS)
    }
  })
})

test('takes the version of the project holding template/scripts/ without --root', () => {
  const result = run({ installed: true })
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.manifest.version, '1.2.3')
})

test('leaves out empty notes and publication date', () => {
  const result = run({ release: { body: '', publishedAt: null } })
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(Object.keys(result.manifest), ['version', 'platforms'])
})

for (const [label, options, message] of [
  [
    'a missing bundle',
    { files: BUNDLES.filter((name) => name !== RPM) },
    /one Linux rpm on the release, found: none/
  ],
  [
    'two bundles of a kind',
    { files: [...BUNDLES, 'Other_1.2.3_amd64.deb'] },
    /one Linux deb on the release, found: My/
  ],
  ['a missing signature', { signatures: {} }, /no signature for My\.App_1\.2\.3_amd64\.AppImage/],
  [
    'an empty signature',
    { signatures: { [APPIMAGE]: '\n' } },
    /signature of My\.App_1\.2\.3_amd64\.AppImage is empty/
  ],
  [
    'an address that is not HTTPS',
    { release: { assets: [{ name: APPIMAGE, url: 'http://example.com/a' }] } },
    /has no HTTPS address/
  ],
  ['no asset list', { release: { assets: undefined } }, /has no "assets" list/]
]) {
  test(`fails and writes nothing on ${label}`, () => {
    const result = run(options)
    assert.equal(result.status, 2)
    assert.match(result.stderr, message)
    assert.equal(result.manifest, null)
  })
}

test('rejects a missing argument', () => {
  const result = spawnSync(process.execPath, [SCRIPT, '--output', 'x'], { encoding: 'utf8' })
  assert.equal(result.status, 2)
  assert.match(result.stderr, /missing argument: --release, --signatures/)
})
