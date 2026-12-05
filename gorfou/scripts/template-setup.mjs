/**
 * Turns a copy of the template into the repository's own project (`make template-setup`), once
 * app.identity.json has been edited.
 *
 *   node gorfou/scripts/template-setup.mjs
 *   --root <dir>                             work on another project directory
 *
 * It renames the application folder after the package name, removes the template's penguin from
 * the identity's "emoji" (another emoji is kept), writes the starting versions of
 * gorfou/starter/ over the template's own files (each at the same path from the root: README,
 * AGENTS, TODO, DECISIONS and documentation pages), resets CHANGELOG.md, the release manifest, the
 * app's version and the template's own release settings, removes the template's Gorfou
 * documentation (docs/en/gorfou/ and its entries of the site's configuration), runs sync-identity
 * and records the template files' checksums. Nothing is committed.
 *
 * It changes nothing when it refuses: outside a git working tree with a commit, in the template's
 * own repository, in a project already set up (it has gorfou/checksums.json), over uncommitted
 * changes other than app.identity.json, or on an invalid identity or an unexpected project layout.
 * Every file is prepared before the first change, and the changes are undone when a later step
 * fails.
 *
 * Dependency-free on purpose: it runs before `pnpm install`. It needs git.
 * Exit codes: 0 set up, 2 refused or failed.
 * Exports nothing: it is run, not imported.
 */
import { spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { docsSite, validateIdentity } from './sync-identity.mjs'
import {
  CHECKSUMS_FILE,
  git,
  isOwned,
  isTemplateRepository,
  readTemplate,
  splitNul,
  writeChecksums
} from './template-checksums.mjs'

const IDENTITY_FILE = 'app.identity.json'
const STARTER = 'gorfou/starter'
const CARGO_FILE = 'Cargo.toml'
const RELEASE_APP_FILE = '.release/release-please.app.json'
const MANIFEST_FILE = '.release/release-please-manifest.json'
// The documentation about the template, and what names it in the site's configuration.
const GORFOU_PAGES = 'docs/en/gorfou'
const SITE_CONFIG = 'docs/.vitepress/config.mts'
const GORFOU_ENTRIES =
  /^[ \t]*\/\/ gorfou-section:start\r?\n[\s\S]*?^[ \t]*\/\/ gorfou-section:end\r?\n/gm
const GORFOU_LINK = /['"`]\/gorfou\//
const PLACEHOLDER_PUBKEY = 'REPLACE_WITH_TAURI_UPDATER_PUBLIC_KEY'
const FIRST_VERSION = '0.0.0'
// The template's own "emoji", which a new repository doesn't keep.
const TEMPLATE_EMOJI = '🐧'
/**
 * Names the application folder's Tauri configuration file that holds the updater's settings.
 *
 * @param {string} folder - the application folder.
 * @returns {string} its path from the root.
 * @example
 * tauriFile('my-app') // 'my-app/backend/tauri.app.conf.json'
 */
const tauriFile = (folder) => `${folder}/backend/tauri.app.conf.json`

/**
 * Lists what sync-identity may rewrite: saved before it runs, to undo it.
 *
 * @param {string} folder - the application folder, renamed.
 * @returns {string[]} the paths from the root.
 * @example
 * syncedFiles('my-app').includes('Cargo.toml') // true
 */
const syncedFiles = (folder) => [
  'README.md',
  'package.json',
  '.release/release-please-config.json',
  tauriFile(folder),
  CARGO_FILE,
  `${folder}/backend/tauri.dev.conf.json`,
  `${folder}/backend/tauri.local.conf.json`
]

/**
 * Reads the command line.
 *
 * @param {string[]} args - the arguments after the script's name.
 * @returns {string} the project directory.
 * @throws {Error} on an unknown or incomplete argument.
 * @example
 * parseArgs(['--root', '/path/to/project']) // '/path/to/project'
 */
function parseArgs(args) {
  let root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
  for (let i = 0; i < args.length; i += 2) {
    if (args[i] !== '--root' || !args[i + 1]) {
      throw new Error(`unknown or incomplete argument: ${args[i]}`)
    }
    root = resolve(args[i + 1])
  }
  return root
}

/**
 * Reads a file of the project as text.
 *
 * @param {string} root - the project directory.
 * @param {string} file - its path from it.
 * @returns {string} its content.
 * @throws {Error} when it cannot be read.
 * @example
 * read('/path/to/project', 'package.json')
 */
function read(root, file) {
  try {
    return readFileSync(join(root, file), 'utf8')
  } catch (error) {
    throw new Error(`cannot read ${file}: ${error.message}`)
  }
}

/**
 * Reads a JSON file of the project.
 *
 * @param {string} root - the project directory.
 * @param {string} file - its path from it.
 * @returns {any} its content.
 * @throws {Error} when it cannot be read or is not JSON.
 * @example
 * readJson('/path/to/project', 'package.json').name
 */
function readJson(root, file) {
  try {
    return JSON.parse(read(root, file))
  } catch (error) {
    throw new Error(`cannot read ${file}: ${error.message}`)
  }
}

/**
 * Serializes a value as the project's JSON files are written.
 *
 * @param {unknown} value - the value.
 * @returns {string} its text, two spaces deep, with a final newline.
 * @example
 * toJson({ '.': '0.0.0' }) // '{\n  ".": "0.0.0"\n}\n'
 */
const toJson = (value) => `${JSON.stringify(value, null, 2)}\n`

/**
 * Refuses to go on unless the project can be set up: the root of a git working tree with a commit
 * (so that every change can be undone), not the template's own repository, and not set up yet.
 *
 * @param {string} root - the project directory.
 * @returns {void}
 * @throws {Error} saying why, and what to do.
 * @example
 * checkRepository('/path/to/project')
 */
function checkRepository(root) {
  console.debug('[template] Checking the repository')
  const save = 'commit the copy first (git init && git add --all && git commit), to be able to undo'
  let prefix
  try {
    prefix = git(root, ['rev-parse', '--show-prefix']).toString().trim()
  } catch {
    throw new Error(`${root} is not a git working tree: ${save}`)
  }
  if (prefix !== '') throw new Error(`${root} is not the root of its git repository: ${save}`)
  const head = git(root, ['rev-parse', '--verify', '--quiet', 'HEAD'], { statuses: [0, 1] })
  if (head.length === 0) throw new Error(`the repository has no commit: ${save}`)
  if (isTemplateRepository(root)) {
    throw new Error(
      `this is the template's own repository: ${IDENTITY_FILE} still names ` +
        `${readTemplate(root).repository}. In a copy of the template, set "repository" and the ` +
        'other fields to your own first.'
    )
  }
  if (existsSync(join(root, CHECKSUMS_FILE))) {
    throw new Error(
      `this project is already set up (${CHECKSUMS_FILE} exists): setting it up again would ` +
        'replace your files'
    )
  }
}

/**
 * Refuses to go on over uncommitted changes, app.identity.json's excepted: they would be lost, or
 * mixed with the setup's. An untracked file blocks only where the setup writes.
 *
 * @param {string} root - the project directory.
 * @param {string[]} written - the files the setup writes or deletes.
 * @returns {void}
 * @throws {Error} naming the files.
 * @example
 * checkClean('/path/to/project', ['README.md'])
 */
function checkClean(root, written) {
  console.debug('[template] Checking for uncommitted changes')
  const status = splitNul(
    git(root, ['status', '--porcelain=v1', '-z', '--untracked-files=all', '--no-renames'])
  )
  // Each entry is two status letters, a space and the path.
  const blocking = status.filter((entry) => {
    const path = entry.slice(3)
    if (path === IDENTITY_FILE) return false
    return !entry.startsWith('??') || isOwned(path) || written.includes(path)
  })
  if (blocking.length > 0) {
    throw new Error(
      `uncommitted changes (only ${IDENTITY_FILE} may have some): commit, stash or remove them ` +
        `first.\n  ${blocking.join('\n  ')}`
    )
  }
}

/**
 * Tells whether a folder is the application's: it holds its frontend package or its backend crate.
 *
 * @param {string} root - the project directory.
 * @param {string} folder - the folder's name.
 * @returns {boolean} whether it is.
 * @throws {Error} when one of those manifests cannot be read.
 * @example
 * isAppFolder('/path/to/project', 'app') // true
 */
function isAppFolder(root, folder) {
  const frontend = `${folder}/frontend/package.json`
  const backend = `${folder}/backend/Cargo.toml`
  return (
    (existsSync(join(root, frontend)) && read(root, frontend).includes('@application/frontend')) ||
    (existsSync(join(root, backend)) && read(root, backend).includes('tauri-plugin-application'))
  )
}

/**
 * Finds the application folder as it is now: the one the root Cargo.toml builds, else the one the
 * identity names, else the template's "app".
 *
 * @param {string} root - the project directory.
 * @param {Record<string, string>} identity - the content of app.identity.json.
 * @returns {string} the folder's name.
 * @throws {Error} when none of them is the application folder.
 * @example
 * findAppFolder('/path/to/project', identity) // 'app'
 */
function findAppFolder(root, identity) {
  const built = /^tauri-plugin-application = \{ path = "([a-z0-9-]+)\/backend"/m.exec(
    read(root, CARGO_FILE)
  )?.[1]
  const candidates = [built, identity.appFolder ?? identity.packageName, 'app']
  const found = candidates.find((folder) => folder && isAppFolder(root, folder))
  if (!found) {
    throw new Error(`cannot find the application folder: ${CARGO_FILE} and app/ have none`)
  }
  console.debug(`[template] The application folder is ${found}/`)
  return found
}

/**
 * Lists the files under a folder.
 *
 * @param {string} folder - the folder's path.
 * @param {string} [prefix] - what precedes each name.
 * @returns {string[]} the paths from the folder, with forward slashes, sorted.
 * @throws {Error} when a folder cannot be read.
 * @example
 * listFiles('/path/to/project/gorfou/starter') // ['AGENTS.md', ...]
 */
function listFiles(folder, prefix = '') {
  return readdirSync(folder, { withFileTypes: true })
    .flatMap((entry) => {
      const name = `${prefix}${entry.name}`
      return entry.isDirectory() ? listFiles(join(folder, entry.name), `${name}/`) : [name]
    })
    .sort()
}

/**
 * Fills the setup's placeholders, written {{NAME}}, in a single pass. The documentation's own
 * %APP_NAME% placeholders are left for the site's build.
 *
 * @param {string} text - the starting version of a file.
 * @param {Record<string, string>} values - the value of each placeholder, by name.
 * @param {string} file - the file's name, for the error message.
 * @returns {string} the text, the values inserted literally.
 * @throws {Error} on a placeholder with no value.
 * @example
 * fill('# {{APP_NAME}}', { APP_NAME: 'Mine' }, 'README.md') // '# Mine'
 */
function fill(text, values, file) {
  return text.replace(/\{\{([A-Z_]+)\}\}/g, (placeholder, name) => {
    if (!Object.hasOwn(values, name)) {
      throw new Error(`${STARTER}/${file} has an unknown placeholder ${placeholder}`)
    }
    return values[name]
  })
}

/**
 * Gives the repository's release settings without the template's own: the entry that records the
 * template's releases in gorfou/template.json.
 *
 * @param {string} root - the project directory.
 * @returns {Record<string, string | null>} the new content of the settings file, null to delete it
 * when nothing is left; empty when there is nothing to change.
 * @throws {Error} when the file is not JSON.
 * @example
 * releaseSettings('/path/to/project') // { '.release/release-please.app.json': null }
 */
function releaseSettings(root) {
  if (!existsSync(join(root, RELEASE_APP_FILE))) return {}
  const config = readJson(root, RELEASE_APP_FILE)
  const main = config?.packages?.['.']
  const files = main?.['extra-files']
  if (!Array.isArray(files)) return {}
  const kept = files.filter((file) => (file?.path ?? file) !== 'gorfou/template.json')
  if (kept.length === files.length) return {}
  if (kept.length > 0) main['extra-files'] = kept
  else delete main['extra-files']
  if (Object.keys(main).length === 0) delete config.packages['.']
  if (Object.keys(config.packages).length === 0) delete config.packages
  return { [RELEASE_APP_FILE]: Object.keys(config).length > 0 ? toJson(config) : null }
}

/**
 * Takes the template's own documentation out of the site: its pages and images, and the entries of
 * the site's configuration between the `gorfou-section` comments.
 *
 * @param {string} root - the project directory.
 * @returns {Record<string, string | null>} each file of the section, null to delete it, and the new
 * content of the configuration; empty when there is neither.
 * @throws {Error} when a file cannot be read, or the configuration still links to the section.
 * @example
 * gorfouSection('/path/to/project')['docs/en/gorfou/index.md'] // null
 */
function gorfouSection(root) {
  const files = {}
  if (existsSync(join(root, GORFOU_PAGES))) {
    for (const file of listFiles(join(root, GORFOU_PAGES))) files[`${GORFOU_PAGES}/${file}`] = null
  }
  console.debug(`[template] ${Object.keys(files).length} files in ${GORFOU_PAGES}/ to remove`)
  if (!existsSync(join(root, SITE_CONFIG))) return files
  const config = read(root, SITE_CONFIG)
  const kept = config.replace(GORFOU_ENTRIES, '')
  if (GORFOU_LINK.test(kept)) {
    throw new Error(
      `${SITE_CONFIG} links to /gorfou/ outside the "// gorfou-section:start" and ` +
        '"// gorfou-section:end" comments: put those entries between them, or remove them'
    )
  }
  if (kept !== config) files[SITE_CONFIG] = kept
  return files
}

/**
 * Prepares every change, writing nothing.
 *
 * @param {string} root - the project directory.
 * @returns {{identity: Record<string, string>, from: string, to: string,
 * files: Record<string, string | null>}} the identity, the application folder's current and new
 * names, and the new content of each file to write (null to delete it).
 * @throws {Error} on an invalid identity, a missing or unexpected file, or a folder in the way.
 * @example
 * plan('/path/to/project').to // 'my-app'
 */
function plan(root) {
  console.info('[template] Preparing the changes')
  const written = readJson(root, IDENTITY_FILE)
  // The folder is renamed after the package, whatever "appFolder" says: validate it as such.
  const identity = validateIdentity({ ...written, appFolder: undefined })
  const from = findAppFolder(root, written)
  const to = identity.packageName
  if (from !== to && existsSync(join(root, to))) {
    throw new Error(`${to}/ already exists: the application folder ${from}/ can't be renamed to it`)
  }

  const template = readTemplate(root)
  const values = {
    APP_NAME: identity.name,
    PACKAGE_NAME: identity.packageName,
    DESCRIPTION: identity.description,
    LICENSE: identity.license,
    REPOSITORY: identity.repository,
    APP_FOLDER: to,
    DOCS_SITE: docsSite(identity.repository),
    TEMPLATE_REPOSITORY: template.repository,
    TEMPLATE_VERSION: template.version,
    TEMPLATE_DOCS: docsSite(template.repository),
    DATE: new Date().toISOString().slice(0, 10)
  }
  const starters = listFiles(join(root, STARTER))
  if (starters.length === 0) throw new Error(`${STARTER}/ is empty`)
  const files = Object.fromEntries(
    starters.map((file) => [file, fill(read(root, `${STARTER}/${file}`), values, file)])
  )

  const pkg = read(root, 'package.json')
  const versioned = pkg.replace(/^( {2}"version": )"[^"\n]*"/m, `$1"${FIRST_VERSION}"`)
  if (JSON.parse(versioned).version !== FIRST_VERSION) {
    throw new Error('cannot find the "version" of package.json')
  }
  files['package.json'] = versioned
  files['CHANGELOG.md'] = '# Changelog\n'
  files[MANIFEST_FILE] = toJson({ '.': FIRST_VERSION })
  Object.assign(files, releaseSettings(root), gorfouSection(root))
  const own = { ...written }
  if (own.appFolder !== undefined) own.appFolder = to
  if (own.emoji === TEMPLATE_EMOJI) delete own.emoji
  if (toJson(own) !== toJson(written)) files[IDENTITY_FILE] = toJson(own)
  return { identity, from, to, files }
}

/**
 * Saves a file's content, to put it back later.
 *
 * @param {string} root - the project directory.
 * @param {string} file - its path from it.
 * @returns {() => void} what restores the file, or removes it when there was none.
 * @throws {Error} when the file cannot be read.
 * @example
 * const restore = save('/path/to/project', 'README.md')
 */
function save(root, file) {
  const path = join(root, file)
  const content = existsSync(path) ? readFileSync(path) : null
  return () => {
    if (content === null) rmSync(path, { force: true })
    else {
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, content)
    }
  }
}

/**
 * Removes a file, then the folders it leaves empty.
 *
 * @param {string} root - the project directory.
 * @param {string} file - its path from it.
 * @returns {void}
 * @throws {Error} when the file or a folder cannot be removed.
 * @example
 * remove('/path/to/project', 'docs/en/gorfou/images/a.png')
 */
function remove(root, file) {
  console.info(`[template] Removing ${file}`)
  rmSync(join(root, file), { force: true })
  for (let folder = dirname(file); folder !== '.'; folder = dirname(folder)) {
    const path = join(root, folder)
    if (!existsSync(path) || readdirSync(path).length > 0) return
    console.debug(`[template] Removing the empty folder ${folder}/`)
    rmdirSync(path)
  }
}

/**
 * Makes the prepared changes: the folder's rename, the files, sync-identity, then the checksums.
 * Everything is put back when a step fails.
 *
 * @param {string} root - the project directory.
 * @param {ReturnType<typeof plan>} changes - what plan prepared.
 * @returns {void}
 * @throws {Error} when a step fails, after undoing the previous ones.
 * @example
 * apply('/path/to/project', plan('/path/to/project'))
 */
function apply(root, { from, to, files }) {
  const undo = []
  try {
    // First: it is the step most likely to fail (a folder in use, on Windows).
    if (from !== to) {
      console.info(`[template] Renaming the application folder ${from}/ to ${to}/`)
      renameSync(join(root, from), join(root, to))
      undo.push(() => renameSync(join(root, to), join(root, from)))
    }
    const saved = new Set([...Object.keys(files), ...syncedFiles(to), CHECKSUMS_FILE])
    for (const file of saved) undo.push(save(root, file))
    for (const [file, content] of Object.entries(files)) {
      const path = join(root, file)
      if (content === null) remove(root, file)
      else {
        console.info(`[template] Writing ${file}`)
        mkdirSync(dirname(path), { recursive: true })
        writeFileSync(path, content)
      }
    }
    console.info('[template] Writing the identity into the files that repeat it')
    const sync = spawnSync(
      process.execPath,
      [join(root, 'gorfou/scripts/sync-identity.mjs'), '--root', root],
      { cwd: root, stdio: 'inherit' }
    )
    if (sync.status !== 0) throw new Error('sync-identity failed (see above)')
    writeChecksums(root)
  } catch (error) {
    console.error('[template] The setup failed: undoing its changes')
    for (const step of undo.reverse()) {
      try {
        step()
      } catch (failure) {
        console.error(`[template] Could not undo a change: ${failure.message}`)
      }
    }
    throw error
  }
}

/**
 * Tells what the update signing public key needs: the setup can't know whose key it is, so it never
 * changes it.
 *
 * @param {string} root - the project directory.
 * @param {string} folder - the application folder.
 * @returns {string} the next step about it.
 * @throws {Error} when the Tauri configuration cannot be read.
 * @example
 * signingStep('/path/to/project', 'my-app') // 'Update signing: no public key yet...'
 */
function signingStep(root, folder) {
  const file = tauriFile(folder)
  const pubkey = readJson(root, file)?.plugins?.updater?.pubkey
  return pubkey === PLACEHOLDER_PUBKEY || !pubkey
    ? 'Update signing: no public key yet, so releases publish no update. To publish updates,\n' +
        '     set up your own key (docs/en/contributing/dev-workflow.md).'
    : `Update signing: ${file} holds a public key. Unless you generated it for\n` +
        `     this application, replace it with yours or with ${PLACEHOLDER_PUBKEY}.`
}

/**
 * Lists what is left to do by hand.
 *
 * @param {string} root - the project directory, set up.
 * @param {Record<string, string>} identity - the application's identity.
 * @param {string} folder - the application folder, renamed.
 * @returns {string} the next steps.
 * @throws {Error} when the Tauri configuration cannot be read.
 * @example
 * console.info(nextSteps('/path/to/project', identity, 'my-app'))
 */
function nextSteps(root, identity, folder) {
  const steps = [
    'make install    (updates pnpm-lock.yaml, which records the application folder)',
    'make typecheck',
    `Icons: edit ${folder}/resources/app-icons.toml, then run make icons.`,
    'LICENSE.md: name your own copyright holder.',
    signingStep(root, folder),
    'make tests && make lint-check && make build-docs',
    'Review with git status and git diff, then commit everything, the lock files and\n' +
      `     ${CHECKSUMS_FILE} included, for instance: chore: set up ${identity.packageName}`,
    "On GitHub: allow Actions to create pull requests, and set Pages' source to\n" +
      '     GitHub Actions (docs/en/contributing/dev-workflow.md).'
  ]
  if (identity.identifier.startsWith('com.example.')) {
    steps.unshift(
      `The identifier ${identity.identifier} is an example: set your own in ${IDENTITY_FILE},\n` +
        '     then run node gorfou/scripts/sync-identity.mjs, before releasing.'
    )
  }
  return [
    '',
    'The project is set up. Nothing is committed. Next:',
    ...steps.map((step, index) => `  ${index + 1}. ${step}`)
  ].join('\n')
}

/**
 * Sets the project up.
 *
 * @param {string[]} args - the command line arguments.
 * @returns {void}
 * @throws {Error} when the setup is refused, nothing changed, or fails, its changes undone.
 * @example
 * main(['--root', '/path/to/project'])
 */
function main(args) {
  const root = parseArgs(args)
  checkRepository(root)
  const changes = plan(root)
  checkClean(root, Object.keys(changes.files))
  apply(root, changes)
  console.info(nextSteps(root, changes.identity, changes.to))
}

try {
  main(process.argv.slice(2))
} catch (error) {
  console.error(`template-setup: ${error.message}`)
  process.exitCode = 2
}
