/**
 * Downloads the fonts of the icon generator (template/tools/icon-generator), which the repository
 * doesn't carry, and checks their SHA-256 so that every machine draws the same icons.
 *
 * Content: the pinned files and the function fetching the missing or altered ones. Run directly
 * (`make icon-fonts`), it fills template/tools/icon-generator/.fonts, or the folder
 * `ICON_FONTS_DIR` names.
 * The fonts are under the SIL Open Font License 1.1.
 *
 * Exports: FONTS, defaultDirectory and fetchFonts. Dependency-free.
 */
import { createHash } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const NOTO_SANS =
  'https://raw.githubusercontent.com/notofonts/notofonts.github.io/noto-monthly-release-2026.12.01/fonts/NotoSans/unhinted/ttf'

/** The files the utility reads: Noto Sans v2.015 and Noto Color Emoji (Unicode 18). */
export const FONTS = [
  {
    file: 'NotoSans-Regular.ttf',
    url: `${NOTO_SANS}/NotoSans-Regular.ttf`,
    sha256: 'f3961a9cde016d41a4879aecda1474d3a36d6bf54fa0e4643de029cc2248b0e8'
  },
  {
    file: 'NotoSans-Bold.ttf',
    url: `${NOTO_SANS}/NotoSans-Bold.ttf`,
    sha256: '87cb2d84472a7d66da659ee47b6cdb9552326e8c128245231f191b6ac72529d9'
  },
  {
    file: 'Noto-COLRv1.ttf',
    url: 'https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/fonts/Noto-COLRv1.ttf',
    sha256: 'b8e25ea68db82f9e4d0aee921f4420be2be39887bd5c893a2ad98710531f9d0c'
  }
]

/**
 * Gives the folder the utility reads its fonts from.
 *
 * @param {Record<string, string | undefined>} env - the environment variables.
 * @returns {string} `ICON_FONTS_DIR` when set, else template/tools/icon-generator/.fonts.
 * @example
 * defaultDirectory({ ICON_FONTS_DIR: '/tmp/fonts' }) // '/tmp/fonts'
 */
export function defaultDirectory(env) {
  return (
    env.ICON_FONTS_DIR ||
    resolve(fileURLToPath(new URL('../tools/icon-generator/.fonts', import.meta.url)))
  )
}

/**
 * Computes a file content's checksum.
 *
 * @param {Uint8Array} bytes - the content.
 * @returns {string} its SHA-256 in hexadecimal.
 * @example
 * sha256(new Uint8Array()) // 'e3b0c442…'
 */
function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

/**
 * Downloads every font that is missing from a folder or doesn't match its checksum.
 *
 * @param {string} directory - where the fonts go, created if needed.
 * @param {object} [options] - replacements, for the tests.
 * @param {typeof FONTS} [options.fonts] - the files wanted.
 * @param {typeof fetch} [options.fetcher] - the download function.
 * @param {(message: string) => void} [options.log] - where the steps are reported.
 * @returns {Promise<string[]>} the names of the files downloaded.
 * @throws {Error} when a download fails or its checksum differs; nothing wrong is left in place.
 * @example
 * await fetchFonts('template/tools/icon-generator/.fonts') // [] once they are all there
 */
export async function fetchFonts(
  directory,
  { fonts = FONTS, fetcher = fetch, log = console.log } = {}
) {
  await mkdir(directory, { recursive: true })
  const downloaded = []
  for (const font of fonts) {
    const path = join(directory, font.file)
    const present = await readFile(path).catch((error) => {
      if (error.code === 'ENOENT') return null
      throw error
    })
    if (present && sha256(present) === font.sha256) {
      log(`${font.file}: already there`)
      continue
    }
    log(`${font.file}: downloading ${font.url}`)
    const response = await fetcher(font.url)
    if (!response.ok) throw new Error(`${font.file}: HTTP ${response.status} from ${font.url}`)
    const bytes = new Uint8Array(await response.arrayBuffer())
    const found = sha256(bytes)
    if (found !== font.sha256) {
      throw new Error(`${font.file}: checksum ${found} instead of ${font.sha256}`)
    }
    // Renamed once complete, so that an interrupted write never leaves a truncated font.
    await writeFile(`${path}.part`, bytes)
    await rename(`${path}.part`, path)
    log(`${font.file}: saved and verified`)
    downloaded.push(font.file)
  }
  return downloaded
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await fetchFonts(defaultDirectory(process.env))
  } catch (error) {
    console.error(`Cannot get the icon fonts: ${error.message}`)
    process.exitCode = 1
  }
}
