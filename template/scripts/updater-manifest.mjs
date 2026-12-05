/**
 * Writes latest.json, the static update manifest tauri-plugin-updater reads, for a GitHub release.
 *
 *   node template/scripts/updater-manifest.mjs --release release.json --signatures <dir> \
 *     --output latest.json
 *   --root <dir>   project whose package.json gives the version (default: this repository)
 *
 * --release is the output of `gh release view <tag> --json assets,body,publishedAt`, so that the
 * addresses are the ones GitHub serves (it renames files, spaces included). --signatures holds the
 * release's *.sig files, as `gh release download <tag> --pattern '*.sig'` saves them.
 *
 * The manifest has one entry per package type, "{os}-{arch}-{installer}", so that an installed app
 * updates with the same kind of package, plus the "{os}-{arch}" fallback the plugin tries next:
 * the AppImage on Linux, the NSIS installer on Windows. The universal macOS bundle serves both
 * processors. A missing package or signature fails the script rather than publishing a manifest
 * that leaves some installations without updates.
 *
 * Dependency-free on purpose: it runs in the release workflow without any install.
 * Exit codes: 0 written, 2 error (nothing written). Exports nothing: it is run, not imported.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

// The release's update bundles (template-release.yml's builds) and the manifest keys each one serves.
const BUNDLES = [
  {
    label: 'Linux AppImage',
    pattern: /_amd64\.AppImage$/,
    keys: ['linux-x86_64', 'linux-x86_64-appimage']
  },
  { label: 'Linux deb', pattern: /_amd64\.deb$/, keys: ['linux-x86_64-deb'] },
  { label: 'Linux rpm', pattern: /\.x86_64\.rpm$/, keys: ['linux-x86_64-rpm'] },
  {
    label: 'Windows NSIS installer',
    pattern: /_x64-setup\.exe$/,
    keys: ['windows-x86_64', 'windows-x86_64-nsis']
  },
  { label: 'Windows MSI installer', pattern: /_x64_[^_]+\.msi$/, keys: ['windows-x86_64-msi'] },
  {
    label: 'macOS universal app bundle',
    pattern: /\.app\.tar\.gz$/,
    keys: ['darwin-aarch64', 'darwin-aarch64-app', 'darwin-x86_64', 'darwin-x86_64-app']
  }
]

/**
 * Reads the command line.
 *
 * @param {string[]} args - the arguments after the script's name.
 * @returns {{root: string, release: string, signatures: string, output: string}} the options.
 * @throws {Error} on an unknown or incomplete argument, or a missing required one.
 * @example
 * parseArgs(['--release', 'r.json', '--signatures', 'sigs', '--output', 'latest.json'])
 */
function parseArgs(args) {
  // The project holds this script in template/scripts/.
  const options = { root: resolve(dirname(fileURLToPath(import.meta.url)), '../..') }
  const names = ['root', 'release', 'signatures', 'output']
  for (let i = 0; i < args.length; i += 2) {
    const name = names.find((known) => `--${known}` === args[i])
    if (!name || !args[i + 1]) throw new Error(`unknown or incomplete argument: ${args[i]}`)
    options[name] = resolve(args[i + 1])
  }
  const missing = names.filter((name) => !options[name])
  if (missing.length > 0) throw new Error(`missing argument: --${missing.join(', --')}`)
  return options
}

/**
 * Reads a JSON file.
 *
 * @param {string} file - its path.
 * @returns {any} the parsed content.
 * @throws {Error} when it cannot be read or is not JSON.
 * @example
 * readJson('package.json').version
 */
function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch (error) {
    throw new Error(`cannot read ${file}: ${error.message}`)
  }
}

/**
 * Finds one bundle among the release's assets and reads its signature.
 *
 * @param {{label: string, pattern: RegExp}} bundle - which bundle.
 * @param {{name: string, url: string}[]} assets - the release's files.
 * @param {string} signatures - the directory of the *.sig files.
 * @returns {{signature: string, url: string}} the manifest entry.
 * @throws {Error} when the bundle is not exactly once on the release, has no HTTPS address or has
 * no readable, non-empty signature.
 * @example
 * platformEntry(BUNDLES[0], release.assets, 'signatures').url
 */
function platformEntry({ label, pattern }, assets, signatures) {
  const matches = assets.filter(({ name }) => pattern.test(name))
  if (matches.length !== 1) {
    const found = matches.map(({ name }) => name).join(', ') || 'none'
    throw new Error(`expected one ${label} on the release, found: ${found}`)
  }
  const [{ name, url }] = matches
  if (!url?.startsWith('https://')) throw new Error(`${name} has no HTTPS address`)
  let signature
  try {
    signature = readFileSync(join(signatures, `${name}.sig`), 'utf8').trim()
  } catch (error) {
    throw new Error(`no signature for ${name}: ${error.message}`)
  }
  if (!signature) throw new Error(`the signature of ${name} is empty`)
  return { signature, url }
}

/**
 * Builds the manifest and writes it.
 *
 * @param {string[]} args - the command line arguments.
 * @returns {void}
 * @throws {Error} on a bad argument, an unreadable input or a missing bundle or signature.
 * @example
 * main(['--release', 'r.json', '--signatures', 'sigs', '--output', 'latest.json'])
 */
function main(args) {
  const { root, release, signatures, output } = parseArgs(args)
  const { version } = readJson(join(root, 'package.json'))
  if (!version) throw new Error('package.json has no version')
  const { assets, body, publishedAt } = readJson(release)
  if (!Array.isArray(assets)) throw new Error(`${release} has no "assets" list`)
  console.log(`Building the manifest of version ${version} from ${assets.length} release files.`)

  const platforms = {}
  for (const bundle of BUNDLES) {
    const entry = platformEntry(bundle, assets, signatures)
    for (const key of bundle.keys) platforms[key] = entry
    console.log(`Added the ${bundle.label} for ${bundle.keys.join(', ')}.`)
  }
  const manifest = {
    version,
    notes: body || undefined,
    pub_date: publishedAt || undefined,
    platforms
  }
  writeFileSync(output, `${JSON.stringify(manifest, null, 2)}\n`)
  console.log(`Wrote ${output}.`)
}

try {
  main(process.argv.slice(2))
} catch (error) {
  console.error(`updater-manifest: ${error.message}`)
  process.exitCode = 2
}
