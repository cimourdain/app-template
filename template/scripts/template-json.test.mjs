/**
 * Tests of template/template.json, which records the template's GitHub repository and the version
 * of it the project holds, and of how the template's own releases update it. Run with
 * `pnpm test:scripts`. Exports nothing.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

/**
 * Reads a JSON file of the project.
 *
 * @param {string} file - its path from the project's root.
 * @returns {object} its content.
 * @throws {Error} when it cannot be read or is not JSON.
 * @example
 * readJson('template/template.json').version // 'v1.0.0'
 */
const readJson = (file) =>
  JSON.parse(readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'))

const template = readJson('template/template.json')
// Only the template's own releases change the template's version.
const isTemplateRepository = readJson('app.identity.json').repository === template.repository

test("holds the template's repository and release tag, and nothing else", () => {
  assert.deepEqual(Object.keys(template), ['repository', 'version'])
  assert.match(template.repository, /^[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9._-]+$/)
  assert.match(template.version, /^v\d+\.\d+\.\d+$/)
})

// release-please's JSON updater replaces the X.Y.Z found in the string, so the "v" stays.
test(
  "is updated by the releases of the template's repository",
  { skip: !isTemplateRepository },
  () => {
    const config = readJson('.release/release-please-config.json')
    assert.deepEqual(config.packages['.']['extra-files'], [
      { type: 'json', path: 'template/template.json', jsonpath: '$.version' }
    ])
  }
)
