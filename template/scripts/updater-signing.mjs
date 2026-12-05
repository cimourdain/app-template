/**
 * Decides whether a release build signs desktop update bundles.
 *
 *   HAS_SIGNING_KEY=true node template/scripts/updater-signing.mjs
 *   --root <dir>   work on another project directory
 *
 * It signs only when both halves of the setup are there: HAS_SIGNING_KEY is "true" (the release
 * workflow sets it when the TAURI_SIGNING_PRIVATE_KEY secret exists; the key itself is never given
 * to this script) and plugins.updater.pubkey of src-tauri/tauri.conf.json is not the template's
 * placeholder. The answer is printed with a GitHub notice or warning and, when GITHUB_OUTPUT is
 * set, appended to it as "enabled=true" or "enabled=false".
 *
 * Dependency-free on purpose: it runs in the release workflow before any install.
 * Exit codes: 0 whatever the answer, 2 when the configuration cannot be read.
 * Exports nothing: it is run, not imported.
 */
import { appendFileSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const CONFIG_FILE = 'src-tauri/tauri.conf.json'

// What the template commits instead of a public key.
const PLACEHOLDER_PUBKEY = 'REPLACE_WITH_TAURI_UPDATER_PUBLIC_KEY'

const SETUP = 'See "Desktop auto-update signing" in docs/en/contributing/dev-workflow.md.'

/**
 * Reads the updater's public key from the Tauri configuration.
 *
 * @param {string} root - the project directory.
 * @returns {string} the configured key, trimmed.
 * @throws {Error} when the file cannot be read or parsed, or has no plugins.updater.pubkey.
 * @example
 * readPubkey('/path/to/project') // 'REPLACE_WITH_TAURI_UPDATER_PUBLIC_KEY'
 */
function readPubkey(root) {
  const config = JSON.parse(readFileSync(join(root, CONFIG_FILE), 'utf8'))
  const pubkey = config?.plugins?.updater?.pubkey
  if (typeof pubkey !== 'string') throw new Error(`${CONFIG_FILE} has no plugins.updater.pubkey`)
  return pubkey.trim()
}

/**
 * Decides whether to sign, and how to report it.
 *
 * @param {string} pubkey - the configured public key.
 * @param {boolean} hasKey - whether the private key secret exists.
 * @returns {{enabled: boolean, level: 'notice' | 'warning', message: string}} the decision.
 * @example
 * decide('REPLACE_WITH_TAURI_UPDATER_PUBLIC_KEY', true).enabled // false
 */
function decide(pubkey, hasKey) {
  const missing = []
  const configured = pubkey !== '' && pubkey !== PLACEHOLDER_PUBKEY
  if (!configured) missing.push(`${CONFIG_FILE} still holds the placeholder public key`)
  if (!hasKey) missing.push('the TAURI_SIGNING_PRIVATE_KEY secret is not set')
  if (missing.length === 0) {
    return { enabled: true, level: 'notice', message: 'This release publishes signed updates.' }
  }
  return {
    enabled: false,
    // A real public key means installed apps expect updates: losing them deserves a warning.
    level: configured ? 'warning' : 'notice',
    message:
      `Packages are built without update signatures and no latest.json is published: ` +
      `${missing.join(' and ')}. Installed apps cannot update to this release. ${SETUP}`
  }
}

/**
 * Reads the setup, reports the decision and writes the workflow output.
 *
 * @param {string[]} args - the command line arguments.
 * @returns {void}
 * @throws {Error} on a bad argument or an unreadable configuration.
 * @example
 * main(['--root', '/path/to/project'])
 */
function main(args) {
  // The project holds this script in template/scripts/.
  let root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
  if (args.length === 2 && args[0] === '--root') root = resolve(args[1])
  else if (args.length > 0) throw new Error(`unknown or incomplete argument: ${args[0]}`)

  console.log(`Reading the public key from ${CONFIG_FILE}.`)
  const { enabled, level, message } = decide(
    readPubkey(root),
    process.env.HAS_SIGNING_KEY === 'true'
  )
  console.log(`::${level} title=Desktop updates::${message}`)
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `enabled=${enabled}\n`)
    console.log(`Wrote the workflow output enabled=${enabled}.`)
  }
}

try {
  main(process.argv.slice(2))
} catch (error) {
  console.error(`updater-signing: ${error.message}`)
  process.exitCode = 2
}
