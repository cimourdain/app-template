/**
 * Propagates app.identity.json into the files that must repeat it, and generates
 * .release/release-please-config.json. The identity may name the application folder ("appFolder",
 * the package name by default): the path of its backend crate in the root Cargo.toml, and its Tauri
 * configuration files (`backend/tauri.app.conf.json`, `backend/tauri.<flavor>.conf.json`), which
 * name its icons, follow it.
 *
 *   node template/scripts/sync-identity.mjs           patch the out-of-sync fields
 *   node template/scripts/sync-identity.mjs --check   list them and fail, writing nothing
 *   --root <dir>                             work on another project directory
 *
 * Dependency-free on purpose: it must run before `pnpm install`.
 * Only the managed values are rewritten; the rest of each file is kept byte for byte.
 * The release-please configuration is the exception: release-please cannot extend a base, so the
 * whole file is generated from template/config/release-please.base.json, the identity's package
 * name and the optional .release/release-please.app.json, each merged over the previous ones.
 * The release manifest, CHANGELOG.md and the app's version are never written.
 * Exit codes: 0 in sync, 1 out of sync (--check), 2 error.
 * Run as a command; template-setup.mjs also imports it. Exports `docsSite` and `validateIdentity`.
 */

import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const IDENTITY_FILE = 'app.identity.json'
const RELEASE_BASE_FILE = 'template/config/release-please.base.json'
// The repository's own release-please settings, optional.
const RELEASE_APP_FILE = '.release/release-please.app.json'
// The crate of the application folder's backend, a path dependency of the template's Tauri project
// through the root Cargo.toml's [workspace.dependencies].
const APP_CRATE = 'tauri-plugin-application'
// The icon files of each flavor that the Tauri configuration bundles, in the application folder's
// resources/icons-<flavor>/ (template.mk's ICON_FILES), and the path of the repository's root from
// the template's Tauri project, against which Tauri resolves them.
const ICON_FILES = ['32x32.png', '128x128.png', '128x128@2x.png', 'icon.icns', 'icon.ico']
const HOST_TO_ROOT = '../../..'
// Folders the application folder can't be: the project's own, those that git ignores or that a tool
// fills, and the names Windows can't give a folder.
const RESERVED_FOLDERS =
  /^(template|src|src-tauri|docs|resources|public|dist|build|target|coverage|logs|con|prn|aux|nul|com\d|lpt\d)$/

// Same suffixes as template/frontend/src/appFlavor.ts, repeated here because this script cannot
// import TypeScript. The tests compare the overlays with that module.
const FLAVOR_SUFFIXES = { dev: ' - DEV', local: ' - Local Build' }

/**
 * Lists the icons a flavor bundles, as the template's Tauri project finds them.
 *
 * @param {string} folder - the application folder.
 * @param {string} flavor - the build flavor.
 * @returns {string[]} the icon paths, relative to template/backend/host/.
 * @example
 * bundleIcons('app', 'dev')[0] // '../../../app/resources/icons-dev/32x32.png'
 */
const bundleIcons = (folder, flavor) =>
  ICON_FILES.map((file) => `${HOST_TO_ROOT}/${folder}/resources/icons-${flavor}/${file}`)

// The `--config` overlays of the application's Tauri configuration; the release flavor has none.
const OVERLAY_TARGETS = Object.entries(FLAVOR_SUFFIXES).map(([flavor, suffix]) => ({
  file: (id) => `${id.appFolder}/backend/tauri.${flavor}.conf.json`,
  patch: patchTauriConf,
  fields: (id) => ({ productName: `${id.name}${suffix}`, icons: bundleIcons(id.appFolder, flavor) })
}))

/**
 * The address the desktop app reads the update manifest from: the asset of the latest release.
 *
 * @param {string} repository - the GitHub repository, as org/repo.
 * @returns {string} the address of latest.json.
 * @example
 * updaterEndpoint('acme/app') // 'https://github.com/acme/app/releases/latest/download/latest.json'
 */
const updaterEndpoint = (repository) =>
  `https://github.com/${repository}/releases/latest/download/latest.json`

/**
 * The address of the documentation site on GitHub Pages, as template/vitepress/siteBase.ts serves it.
 *
 * @param {string} repository - the GitHub repository, as org/repo.
 * @returns {string} the site's address, ending with a slash.
 * @example
 * docsSite('acme/app') // 'https://acme.github.io/app/'
 */
export const docsSite = (repository) => {
  const [owner, repo] = repository.split('/')
  const isOwnerSite = repo.toLowerCase() === `${owner}.github.io`.toLowerCase()
  return `https://${owner}.github.io/${isOwnerSite ? '' : `${repo}/`}`
}

// The site's own part of a link to the documentation: what precedes a page of one of its two
// sections, or the end of a link to its home. Other github.io links are left alone.
const DOCS_LINK =
  /https:\/\/[A-Za-z0-9-]+\.github\.io\/(?:[A-Za-z0-9._-]+\/)??(?=(?:guide|contributing)\/|[)>])/g

/**
 * Points the Markdown links to the documentation site at its current address.
 *
 * @param {string} text - the Markdown document.
 * @param {{docsSite: string}} fields - the site's address.
 * @returns {{text: string, changed: string[]}} the new document and whether a link differed.
 * @example
 * patchDocsLinks('<https://old.github.io/x/>', { docsSite: 'https://a.github.io/b/' }).changed
 * // ['documentation links']
 */
function patchDocsLinks(text, fields) {
  const patched = text.replace(DOCS_LINK, () => fields.docsSite)
  return { text: patched, changed: patched === text ? [] : ['documentation links'] }
}

const TARGETS = [
  {
    file: 'README.md',
    patch: patchDocsLinks,
    fields: (id) => ({ docsSite: docsSite(id.repository) })
  },
  {
    file: 'package.json',
    patch: patchJson,
    fields: (id) => ({
      name: id.packageName,
      description: id.description,
      author: id.author,
      license: id.license
    })
  },
  {
    file: '.release/release-please-config.json',
    generated: true,
    patch: patchGenerated,
    fields: (id, root) => releaseConfig(root, id)
  },
  {
    file: (id) => `${id.appFolder}/backend/tauri.app.conf.json`,
    patch: patchTauriConf,
    fields: (id) => ({
      productName: id.name,
      mainBinaryName: id.packageName,
      identifier: id.identifier,
      updaterEndpoints: [updaterEndpoint(id.repository)],
      icons: bundleIcons(id.appFolder, 'release')
    })
  },
  {
    file: 'Cargo.toml',
    patch: patchCargoManifest,
    fields: (id) => ({
      appFolder: id.appFolder,
      description: id.description,
      authors: [id.author],
      license: id.license
    })
  },
  ...OVERLAY_TARGETS
]

// --- Identity -------------------------------------------------------------

const FORMATS = {
  name: {
    // The characters Tauri refuses in `productName`.
    pattern: /^[^/\\:*?"<>|]+$/,
    expected: 'a display name without any of / \\ : * ? " < > |'
  },
  packageName: {
    pattern: /^(?=.{1,64}$)[a-z][a-z0-9]*(-[a-z0-9]+)*$/,
    expected: 'kebab-case starting with a letter, 64 characters at most (e.g. "my-app")'
  },
  identifier: {
    pattern: /^[A-Za-z][A-Za-z0-9-]*(\.[A-Za-z][A-Za-z0-9-]*)+$/,
    expected: 'reverse-DNS (e.g. "com.example.my-app")'
  },
  description: {},
  author: {},
  license: {},
  repository: {
    pattern: /^[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9._-]+$/,
    expected: 'org/repo (e.g. "your-org/my-app")'
  }
}

/**
 * Checks the fields of an identity, the application folder it names included.
 *
 * @param {Record<string, unknown>} identity - the content of app.identity.json.
 * @returns {Record<string, string>} the identity, "appFolder" filled with the package name when it
 * has none.
 * @throws {Error} listing every missing or invalid field.
 * @example
 * validateIdentity({ ...identity, appFolder: undefined }).appFolder // identity.packageName
 */
export function validateIdentity(identity) {
  const problems = []
  for (const [key, { pattern, expected }] of Object.entries(FORMATS)) {
    const value = identity[key]
    if (value === undefined) problems.push(`"${key}" is missing`)
    else if (typeof value !== 'string' || value.trim() === '')
      problems.push(`"${key}" must be a non-empty string`)
    else if (/[\p{Cc}\p{Cs}]/u.test(value))
      problems.push(`"${key}" must not contain control characters or line breaks`)
    else if (pattern && !pattern.test(value))
      problems.push(`"${key}" must be ${expected}, got ${JSON.stringify(value)}`)
  }
  // Optional, and in no generated file: the window title alone shows it.
  const { emoji } = identity
  if (emoji !== undefined && (typeof emoji !== 'string' || !/^[^\p{Cc}\p{Cs}\s]+$/u.test(emoji))) {
    problems.push(`"emoji" must be a non-empty string without spaces, or left out`)
  }
  const folderProblem = problems.length === 0 && appFolderProblem(identity)
  if (folderProblem) problems.push(folderProblem)
  if (problems.length > 0) {
    throw new Error(`invalid ${IDENTITY_FILE}:\n  - ${problems.join('\n  - ')}`)
  }
  return { ...identity, appFolder: identity.appFolder ?? identity.packageName }
}

/**
 * Reads and validates app.identity.json.
 *
 * @param {string} root - the project directory.
 * @returns {Record<string, string>} the identity, "appFolder" filled with the package name when the
 * file has none.
 * @throws {Error} when the file cannot be read, is not a JSON object or has an invalid field.
 * @example
 * readIdentity('/path/to/project').repository // 'acme/app'
 */
function readIdentity(root) {
  return validateIdentity(parseJsonObject(read(root, IDENTITY_FILE), IDENTITY_FILE))
}

/**
 * Tells why the application folder of an identity can't be used: it must be a plain kebab-case
 * folder name that no other folder of the project takes.
 *
 * @param {Record<string, unknown>} identity - the identity, its other fields valid.
 * @returns {string | undefined} the problem; undefined when the folder is fine.
 * @example
 * appFolderProblem({ packageName: 'app', appFolder: 'docs' }) // '"appFolder" must not be ...'
 */
function appFolderProblem({ appFolder, packageName }) {
  const folder = appFolder ?? packageName
  const given = appFolder === undefined ? ' (the package name, by default)' : ''
  if (typeof folder !== 'string' || !FORMATS.packageName.pattern.test(folder)) {
    return `"appFolder" must be a folder name in kebab-case, got ${JSON.stringify(folder)}`
  }
  if (RESERVED_FOLDERS.test(folder)) {
    return `"appFolder" must not be ${JSON.stringify(folder)}${given}, a name already taken or reserved`
  }
  return undefined
}

// --- Shared helpers -------------------------------------------------------

/**
 * Reads a file of the project.
 *
 * @param {string} root - the project directory.
 * @param {string} file - the path relative to it.
 * @returns {string} the file's text.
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
 * Parses a JSON document that must hold an object, ignoring a byte order mark.
 *
 * @param {string} text - the document.
 * @param {string} file - its name, for the error messages.
 * @returns {object} the parsed object.
 * @throws {Error} when the text is not JSON or does not hold an object.
 * @example
 * parseJsonObject('{"a": 1}', 'x.json') // { a: 1 }
 */
function parseJsonObject(text, file) {
  let data
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch (error) {
    throw new Error(`${file} is not valid JSON: ${error.message}`)
  }
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`${file} must hold a JSON object`)
  }
  return data
}

/**
 * Replaces spans of a text.
 *
 * @param {string} text - the original text.
 * @param {{start: number, end: number, text: string}[]} edits - non-overlapping replacements.
 * @returns {string} the edited text.
 * @example
 * applyEdits('abc', [{ start: 1, end: 2, text: 'X' }]) // 'aXc'
 */
function applyEdits(text, edits) {
  // Last position first, so that earlier offsets stay valid.
  return [...edits]
    .sort((a, b) => b.start - a.start)
    .reduce((out, e) => out.slice(0, e.start) + e.text + out.slice(e.end), text)
}

/**
 * Compares two JSON-like values by their serialization.
 *
 * @param {unknown} a - first value.
 * @param {unknown} b - second value.
 * @returns {boolean} whether they serialize the same.
 * @example
 * same(['a'], ['a']) // true
 */
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
/**
 * Tells which line ending a text uses.
 *
 * @param {string} text - the text.
 * @returns {string} CRLF when the text holds one, else LF.
 * @example
 * eolOf('a\r\nb') // '\r\n'
 */
const eolOf = (text) => (text.includes('\r\n') ? '\r\n' : '\n')

// --- JSON -----------------------------------------------------------------

/**
 * Finds the spans of the top-level values of a JSON object already known to be valid.
 *
 * @param {string} text - the document.
 * @param {string} file - its name, for the error messages.
 * @returns {Map<string, {start: number, end: number}>} the span of each member's value.
 * @throws {Error} when a member is defined twice.
 * @example
 * jsonMembers('{"a": 1}', 'x.json').get('a') // { start: 6, end: 7 }
 */
function jsonMembers(text, file) {
  const token = /"(?:[^"\\]|\\.)*"|[{}[\]:,]|[^\s{}[\]:,"\uFEFF]+/g
  const members = new Map()
  let depth = 0
  let key = null
  let value = null
  let afterColon = false
  for (const match of text.matchAll(token)) {
    const [word] = match
    const start = match.index
    const end = start + word.length
    if (depth === 1 && (word === ',' || word === '}')) {
      if (key !== null) {
        if (members.has(key)) throw new Error(`${file} defines "${key}" twice`)
        members.set(key, value)
      }
      key = value = null
      afterColon = false
    } else if (depth === 1 && word === ':') {
      afterColon = true
    } else if (depth === 1 && !afterColon) {
      key = JSON.parse(word)
    } else if (depth >= 1) {
      value = { start: value?.start ?? start, end }
    }
    if (word === '{' || word === '[') depth += 1
    if (word === '}' || word === ']') depth -= 1
  }
  return members
}

/**
 * Sets top-level fields of a JSON object, adding the missing ones.
 *
 * @param {string} text - the document.
 * @param {object} fields - the values to set, by name.
 * @param {string} file - the document's name, for the error messages.
 * @returns {{text: string, changed: string[]}} the new document and the fields that differed.
 * @throws {Error} when the document is not a JSON object or defines a member twice.
 * @example
 * patchJson('{"a": 1}', { a: 2 }, 'x.json') // { text: '{"a": 2}', changed: ['a'] }
 */
function patchJson(text, fields, file) {
  const data = parseJsonObject(text, file)
  const members = jsonMembers(text, file)
  const changed = []
  const edits = []
  const missing = []
  for (const [key, value] of Object.entries(fields)) {
    if (same(data[key], value)) continue
    changed.push(key)
    const span = members.get(key)
    if (span) edits.push({ ...span, text: JSON.stringify(value) })
    else missing.push(`${JSON.stringify(key)}: ${JSON.stringify(value)}`)
  }
  if (missing.length > 0) {
    const eol = eolOf(text)
    const indent = /\n([ \t]+)"/.exec(text)?.[1] ?? '  '
    const last = [...members.values()].at(-1)
    const lines = missing.map((line) => `${eol}${indent}${line}`).join(',')
    if (last) {
      // The last member may itself be replaced: appending at its end stays after it.
      edits.push({ start: last.end, end: last.end, text: `,${lines}` })
    } else {
      const open = text.indexOf('{')
      const close = text.lastIndexOf('}')
      edits.push({ start: open + 1, end: close, text: `${lines}${eol}` })
    }
  }
  return { text: applyEdits(text, edits), changed }
}

/**
 * Like patchJson, for an object nested under `path` (e.g. ["packages", "."]); the other members
 * of each enclosing object are kept as they are.
 *
 * @param {string} text - the document.
 * @param {string[]} path - the names of the enclosing objects, outermost first.
 * @param {object} fields - the values to set in the innermost one.
 * @param {string} file - the document's name, for the error messages.
 * @returns {{text: string, changed: string[]}} the new document and the fields that differed.
 * @throws {Error} when an object of the path is missing.
 * @example
 * patchJsonAt('{"a": {"b": 1}}', ['a'], { b: 2 }, 'x.json').changed // ['["a"].b']
 */
function patchJsonAt(text, path, fields, file) {
  if (path.length === 0) return patchJson(text, fields, file)
  const [head, ...rest] = path
  const span = jsonMembers(text, file).get(head)
  if (!span || text[span.start] !== '{') throw new Error(`${file} has no "${head}" object`)
  const inner = patchJsonAt(text.slice(span.start, span.end), rest, fields, file)
  // Names read like ["packages"]["."].package-name in the output of --check.
  const label = (field) => `[${JSON.stringify(head)}]${field.startsWith('[') ? field : `.${field}`}`
  return {
    text: text.slice(0, span.start) + inner.text + text.slice(span.end),
    changed: inner.changed.map(label)
  }
}

/**
 * Patches a Tauri configuration file of the application folder: its top-level identity fields and,
 * when given, the updater's endpoints and the bundled icons.
 *
 * @param {string} text - the document.
 * @param {object} fields - the top-level values, `updaterEndpoints` for plugins.updater and `icons`
 * for bundle.icon.
 * @param {string} file - the document's name, for the error messages.
 * @returns {{text: string, changed: string[]}} the new document and the fields that differed.
 * @throws {Error} when the document lacks the plugins.updater or bundle object to patch.
 * @example
 * patchTauriConf(text, { productName: 'App', updaterEndpoints: [url] }, 'tauri.app.conf.json')
 */
function patchTauriConf(text, { updaterEndpoints, icons, ...fields }, file) {
  let result = patchJson(text, fields, file)
  const nested = [
    [['plugins', 'updater'], updaterEndpoints && { endpoints: updaterEndpoints }],
    [['bundle'], icons && { icon: icons }]
  ]
  for (const [path, values] of nested) {
    if (!values) continue
    const patched = patchJsonAt(result.text, path, values, file)
    result = { text: patched.text, changed: [...result.changed, ...patched.changed] }
  }
  return result
}

// --- release-please -------------------------------------------------------

/**
 * Tells whether a JSON value is an object, not an array or null.
 *
 * @param {unknown} value - the value.
 * @returns {boolean} whether it is an object.
 * @example
 * isObject([]) // false
 */
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

/**
 * Merges a JSON value over another: two objects are merged member by member, at any depth;
 * anything else, arrays included, replaces the base's value.
 *
 * @param {unknown} base - the value merged over.
 * @param {unknown} over - the value that wins.
 * @returns {unknown} the merged value; neither argument is changed.
 * @example
 * merge({ a: { b: [1], c: 2 } }, { a: { b: [3] } }) // { a: { b: [3], c: 2 } }
 */
function merge(base, over) {
  if (!isObject(base) || !isObject(over)) return over
  const keys = new Set([...Object.keys(base), ...Object.keys(over)])
  return Object.fromEntries(
    [...keys].map((key) => {
      if (!Object.hasOwn(over, key)) return [key, base[key]]
      return [key, Object.hasOwn(base, key) ? merge(base[key], over[key]) : over[key]]
    })
  )
}

/**
 * Builds the release-please configuration: the template's base, then the identity's package name,
 * then the repository's additions, which win.
 *
 * @param {string} root - the project directory.
 * @param {Record<string, string>} identity - the app's identity.
 * @returns {object} the configuration.
 * @throws {Error} when the base cannot be read, either file is not a JSON object or the result has
 * no packages["."] object.
 * @example
 * releaseConfig('/path/to/project', { packageName: 'app' }).packages['.']['package-name'] // 'app'
 */
function releaseConfig(root, identity) {
  const base = parseJsonObject(read(root, RELEASE_BASE_FILE), RELEASE_BASE_FILE)
  const named = merge(base, { packages: { '.': { 'package-name': identity.packageName } } })
  const hasAdditions = existsSync(join(root, RELEASE_APP_FILE))
  console.log(
    `Generating the release-please configuration from ${RELEASE_BASE_FILE}` +
      (hasAdditions ? ` and ${RELEASE_APP_FILE}.` : `; no ${RELEASE_APP_FILE}.`)
  )
  const config = hasAdditions
    ? merge(named, parseJsonObject(read(root, RELEASE_APP_FILE), RELEASE_APP_FILE))
    : named
  if (!isObject(config.packages) || !isObject(config.packages['.'])) {
    throw new Error(`the release-please configuration has no packages["."] object`)
  }
  return config
}

/**
 * Replaces a generated JSON file as a whole, when its content is out of date. Line endings are not
 * compared, and the file's own are kept.
 *
 * @param {string} text - the current document, '' when there is none.
 * @param {object} data - the content it must hold.
 * @returns {{text: string, changed: string[]}} the new document and whether it differed.
 * @example
 * patchGenerated('', { a: 1 }).changed // ['generated content']
 */
function patchGenerated(text, data) {
  const expected = `${JSON.stringify(data, null, 2)}\n`
  if (text.replaceAll('\r\n', '\n') === expected) return { text, changed: [] }
  return { text: expected.replaceAll('\n', eolOf(text)), changed: ['generated content'] }
}

// --- TOML -----------------------------------------------------------------

// Strings (multi-line first), comments, punctuation, newlines, then bare words.
const TOML_TOKEN =
  /"""(?:\\[\s\S]|[^\\])*?"""(?!")|'''[\s\S]*?'''(?!')|"(?:[^"\\\n]|\\.)*"|'[^'\n]*'|#[^\n]*|[[\]{}=,.]|\n|[^\s[\]{}=,."'#]+|["']/g

/**
 * Splits a TOML document into logical lines, so values spanning several lines stay whole.
 *
 * @param {string} text - the document.
 * @param {string} file - its name, for the error messages.
 * @returns {{word: string, start: number, end: number}[][]} the tokens of each statement.
 * @throws {Error} on an unterminated string or unbalanced brackets.
 * @example
 * tomlStatements('a = 1\n', 'x.toml')[0].map((t) => t.word) // ['a', '=', '1']
 */
function tomlStatements(text, file) {
  const statements = []
  let current = []
  let depth = 0
  for (const match of text.matchAll(TOML_TOKEN)) {
    const [word] = match
    if (word === '"' || word === "'") throw new Error(`${file} has an unterminated string`)
    if (word.startsWith('#')) continue
    if (word === '\n') {
      if (depth === 0 && current.length > 0) {
        statements.push(current)
        current = []
      }
      continue
    }
    if (word === '[' || word === '{') depth += 1
    if (word === ']' || word === '}') depth -= 1
    current.push({ word, start: match.index, end: match.index + word.length })
  }
  if (depth !== 0) throw new Error(`${file} has unbalanced brackets`)
  if (current.length > 0) statements.push(current)
  return statements
}

const ESCAPES = { b: '\b', t: '\t', n: '\n', f: '\f', r: '\r', '"': '"', '\\': '\\' }

/**
 * Decodes a TOML string token.
 *
 * @param {string} word - the token.
 * @returns {string | undefined} its value, or undefined when the token is not a string.
 * @example
 * tomlString("'a'") // 'a'
 */
function tomlString(word) {
  const quote = ['"""', "'''", '"', "'"].find((q) => word.startsWith(q))
  if (!quote) return undefined
  let body = word.slice(quote.length, -quote.length)
  if (quote.length === 3) body = body.replace(/^\r?\n/, '')
  if (quote[0] === "'") return body
  return body.replace(
    /\\(?:u([0-9A-Fa-f]{4})|U([0-9A-Fa-f]{8})|[ \t]*\r?\n\s*|(.))/g,
    (_, short, long, char) => {
      const hex = short ?? long
      if (hex) return String.fromCodePoint(parseInt(hex, 16))
      return char === undefined ? '' : (ESCAPES[char] ?? `\\${char}`)
    }
  )
}

/**
 * Decodes a TOML value that is a string or an array of strings.
 *
 * @param {{word: string}[]} tokens - the value's tokens.
 * @returns {string | string[] | undefined} the value; undefined for anything else.
 * @example
 * tomlValue([{ word: '"a"' }]) // 'a'
 */
function tomlValue(tokens) {
  if (tokens.length === 1) return tomlString(tokens[0].word)
  if (tokens[0]?.word !== '[' || tokens.at(-1).word !== ']') return undefined
  const items = tokens.slice(1, -1).filter((t) => t.word !== ',')
  const values = items.map((t) => tomlString(t.word))
  return values.includes(undefined) ? undefined : values
}

/**
 * Writes a string or an array of strings as TOML. JSON string escapes are valid TOML basic string
 * escapes (control characters other than those are rejected when the identity is read).
 *
 * @param {string | string[]} value - the value.
 * @returns {string} its TOML form.
 * @example
 * toToml(['a']) // '["a"]'
 */
const toToml = (value) =>
  Array.isArray(value) ? `[${value.map(toToml).join(', ')}]` : JSON.stringify(value)

/**
 * Sets fields of the root Cargo.toml's [workspace.package] section, adding the missing ones.
 *
 * @param {string} text - the document.
 * @param {object} fields - the values to set, by key.
 * @param {string} file - the document's name, for the error messages.
 * @returns {{text: string, changed: string[]}} the new document and the keys that differed.
 * @throws {Error} when there is no [workspace.package] section or a managed key cannot be patched.
 * @example
 * patchCargoToml('[workspace.package]\nlicense = "a"\n', { license: 'b' }, 'Cargo.toml').changed
 * // ['license']
 */
function patchCargoToml(text, fields, file) {
  const found = new Map()
  let inPackage = false
  let sectionEnd = null
  for (const tokens of tomlStatements(text, file)) {
    if (tokens[0].word === '[') {
      const header = tokens.map((t) => t.word).join('')
      inPackage = /^\[workspace\.package\]$/.test(header)
      if (inPackage) sectionEnd = tokens.at(-1).end
      continue
    }
    if (!inPackage) continue
    sectionEnd = tokens.at(-1).end
    const key = tomlString(tokens[0].word) ?? tokens[0].word
    if (!Object.hasOwn(fields, key)) continue
    if (tokens[1]?.word !== '=') {
      throw new Error(
        `${file}: cannot patch [workspace.package] "${key}": dotted keys are not supported`
      )
    }
    if (found.has(key)) throw new Error(`${file}: [workspace.package] defines "${key}" twice`)
    const value = tokens.slice(2)
    // Anything else (inline table, boolean, number) is not ours to overwrite.
    if (!/^["'[]/.test(value[0]?.word ?? '')) {
      throw new Error(
        `${file}: cannot patch [workspace.package] "${key}": expected a string or an array, ` +
          'not a table or another type'
      )
    }
    found.set(key, { start: value[0].start, end: value.at(-1).end, value: tomlValue(value) })
  }
  if (sectionEnd === null) throw new Error(`${file} has no [workspace.package] section`)

  const changed = []
  const edits = []
  const missing = []
  for (const [key, value] of Object.entries(fields)) {
    const current = found.get(key)
    if (current && same(current.value, value)) continue
    changed.push(key)
    if (current) edits.push({ start: current.start, end: current.end, text: toToml(value) })
    else missing.push(`${key} = ${toToml(value)}`)
  }
  if (missing.length > 0) {
    // After the section's last line, keeping any comment that ends it.
    const newline = text.indexOf('\n', sectionEnd)
    const at = newline === -1 ? text.length : newline + 1
    const eol = eolOf(text)
    const lead = newline === -1 ? eol : ''
    edits.push({ start: at, end: at, text: `${lead}${missing.join(eol)}${eol}` })
  }
  return { text: applyEdits(text, edits), changed }
}

/**
 * Points the workspace's dependency on the application folder's backend crate at the folder. A
 * manifest without that dependency, or one that declares it without a path, is left as is.
 *
 * @param {string} text - the document.
 * @param {string} folder - the application folder.
 * @param {string} file - the document's name, for the error messages.
 * @returns {{text: string, changed: string[]}} the new document and whether the path differed.
 * @throws {Error} on an unterminated string or unbalanced brackets.
 * @example
 * patchAppDependency('[workspace.dependencies]\ntauri-plugin-application = { path = "a/backend" }\n',
 *   'b', 'Cargo.toml').changed // ['[workspace.dependencies] tauri-plugin-application.path']
 */
function patchAppDependency(text, folder, file) {
  const expected = `${folder}/backend`
  let inDependencies = false
  for (const tokens of tomlStatements(text, file)) {
    if (tokens[0].word === '[') {
      inDependencies = tokens.map((t) => t.word).join('') === '[workspace.dependencies]'
      continue
    }
    if (!inDependencies || (tomlString(tokens[0].word) ?? tokens[0].word) !== APP_CRATE) continue
    const key = tokens.findIndex((t, i) => t.word === 'path' && tokens[i + 1]?.word === '=')
    const value = key === -1 ? undefined : tokens[key + 2]
    if (!value || tomlString(value.word) === expected) break
    return {
      text: applyEdits(text, [{ start: value.start, end: value.end, text: toToml(expected) }]),
      changed: [`[workspace.dependencies] ${APP_CRATE}.path`]
    }
  }
  return { text, changed: [] }
}

/**
 * Patches the root Cargo.toml: its [workspace.package] fields and the path of the application
 * folder's crate.
 *
 * @param {string} text - the document.
 * @param {object} fields - the [workspace.package] values, and `appFolder` for the dependency.
 * @param {string} file - the document's name, for the error messages.
 * @returns {{text: string, changed: string[]}} the new document and what differed.
 * @throws {Error} as patchCargoToml does.
 * @example
 * patchCargoManifest(text, { appFolder: 'app', license: 'MIT' }, 'Cargo.toml').changed
 */
function patchCargoManifest(text, { appFolder, ...fields }, file) {
  const packaged = patchCargoToml(text, fields, file)
  const dependency = patchAppDependency(packaged.text, appFolder, file)
  return { text: dependency.text, changed: [...packaged.changed, ...dependency.changed] }
}

// --- Command line ---------------------------------------------------------

/**
 * Reads the command line.
 *
 * @param {string[]} args - the arguments after the script's name.
 * @returns {{check: boolean, root: string}} the options.
 * @throws {Error} on an unknown or incomplete argument.
 * @example
 * parseArgs(['--check']).check // true
 */
function parseArgs(args) {
  // The project holds this script in template/scripts/.
  const options = { check: false, root: resolve(dirname(fileURLToPath(import.meta.url)), '../..') }
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--check') options.check = true
    else if (args[i] === '--root' && args[i + 1]) options.root = resolve(args[(i += 1)])
    else throw new Error(`unknown or incomplete argument: ${args[i]}`)
  }
  return options
}

/**
 * Checks or updates every target file.
 *
 * @param {string[]} args - the command line arguments.
 * @returns {number} the exit code: 0 in sync or updated, 1 out of sync with --check.
 * @throws {Error} on a bad argument, identity, source or target file; nothing is then written.
 * @example
 * main(['--check']) // 0
 */
function main(args) {
  const { check, root } = parseArgs(args)
  const identity = readIdentity(root)
  console.log(`Read ${IDENTITY_FILE}; comparing ${TARGETS.length} files.`)
  if (!existsSync(join(root, identity.appFolder))) {
    console.warn(`The application folder ${identity.appFolder}/ does not exist.`)
  }
  // Every file is patched in memory first: an error in any of them writes nothing.
  const results = TARGETS.map(({ file: target, generated, patch, fields }) => {
    const file = typeof target === 'function' ? target(identity) : target
    // A generated file may not exist yet.
    const text = generated && !existsSync(join(root, file)) ? '' : read(root, file)
    return { file, ...patch(text, fields(identity, root), file) }
  }).filter((result) => result.changed.length > 0)

  if (results.length === 0) {
    console.log(`Identity in sync with ${IDENTITY_FILE}.`)
    return 0
  }
  const list = results.flatMap((r) => r.changed.map((field) => `  - ${r.file}: ${field}`))
  if (check) {
    console.error(`Out of sync with ${IDENTITY_FILE}:\n${list.join('\n')}`)
    console.error('Run "node template/scripts/sync-identity.mjs" to update these fields.')
    return 1
  }
  for (const { file, text } of results) {
    mkdirSync(dirname(join(root, file)), { recursive: true })
    writeFileSync(join(root, file), text)
  }
  console.log(`Updated from ${IDENTITY_FILE}:\n${list.join('\n')}`)
  return 0
}

// Run only as a command, not when imported.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2))
  } catch (error) {
    console.error(`sync-identity: ${error.message}`)
    process.exitCode = 2
  }
}
