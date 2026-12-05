/**
 * Tests of fetch-icon-fonts.mjs, with a stand-in download: no network is used.
 *
 * Content: download, reuse, repair and rejection cases. Exports nothing.
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { defaultDirectory, fetchFonts } from './fetch-icon-fonts.mjs'

const fonts = [
  {
    file: 'a.ttf',
    url: 'https://example.invalid/a.ttf',
    sha256: createHash('sha256').update('font').digest('hex')
  }
]

/**
 * Builds the options of a run whose downloads all answer the same.
 *
 * @param {string} body - the content answered.
 * @param {number} [status] - the HTTP status answered.
 * @returns {object} the options of `fetchFonts`, silent.
 * @example
 * await fetchFonts(directory, answering('font'))
 */
function answering(body, status = 200) {
  return { fonts, fetcher: async () => new Response(body, { status }), log: () => {} }
}

/**
 * Creates an empty folder for one test.
 *
 * @returns {Promise<string>} its path.
 * @example
 * const directory = await folder()
 */
function folder() {
  return mkdtemp(join(tmpdir(), 'icon-fonts-'))
}

test('downloads a missing font once', async () => {
  const directory = await folder()
  assert.deepEqual(await fetchFonts(directory, answering('font')), ['a.ttf'])
  assert.equal(await readFile(join(directory, 'a.ttf'), 'utf8'), 'font')
  assert.deepEqual(await fetchFonts(directory, answering('', 500)), [])
})

test('replaces an altered font', async () => {
  const directory = await folder()
  await writeFile(join(directory, 'a.ttf'), 'altered')
  assert.deepEqual(await fetchFonts(directory, answering('font')), ['a.ttf'])
})

test('keeps nothing from a wrong or failed download', async () => {
  const directory = await folder()
  await assert.rejects(fetchFonts(directory, answering('other')), /checksum/)
  await assert.rejects(fetchFonts(directory, answering('', 404)), /HTTP 404/)
  assert.equal(existsSync(join(directory, 'a.ttf')), false)
})

test('takes the folder from ICON_FONTS_DIR', () => {
  assert.equal(defaultDirectory({ ICON_FONTS_DIR: '/x' }), '/x')
  assert.match(defaultDirectory({}), /template[\\/]tools[\\/]icon-generator[\\/]\.fonts$/)
})
