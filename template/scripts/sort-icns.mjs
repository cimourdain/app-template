/**
 * Sorts the entries of a macOS .icns file by type, rewriting it in place.
 *
 *   node template/scripts/sort-icns.mjs <file.icns>
 *
 * `tauri icon` writes the same entries in a random order on every run, so `make icons` sorts them
 * for an unchanged icon to give an unchanged file. The order has no meaning in the format.
 *
 * Exit codes: 0 when sorted, 1 when the argument is wrong or the file cannot be read, understood
 * or written.
 * Exports sortIcns, for the tests.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

// A file, and each of its entries, starts with a 4 bytes type and a 4 bytes length, header
// included.
const HEADER = 8

/**
 * Reorders the entries of an .icns file by type.
 *
 * @param {Buffer} file - the whole file.
 * @returns {Buffer} the same header and entries, the entries sorted by type.
 * @throws {Error} when it is not an .icns file, an entry's length is wrong, or it has a table of
 * contents, which would have to be reordered too.
 * @example
 * sortIcns(readFileSync('icon.icns'))
 */
export function sortIcns(file) {
  if (file.length < HEADER || file.toString('latin1', 0, 4) !== 'icns') {
    throw new Error('not an .icns file')
  }
  if (file.readUInt32BE(4) !== file.length) throw new Error('wrong file length')
  const entries = []
  let offset = HEADER
  while (offset < file.length) {
    const length = offset + HEADER <= file.length ? file.readUInt32BE(offset + 4) : 0
    if (length < HEADER || offset + length > file.length) {
      throw new Error(`wrong entry length at byte ${offset}`)
    }
    const type = file.toString('latin1', offset, offset + 4)
    if (type === 'TOC ') throw new Error('a table of contents is not supported')
    entries.push({ type, bytes: file.subarray(offset, offset + length) })
    offset += length
  }
  entries.sort((a, b) => (a.type < b.type ? -1 : a.type > b.type ? 1 : 0))
  return Buffer.concat([file.subarray(0, HEADER), ...entries.map((entry) => entry.bytes)])
}

/**
 * Sorts the file named on the command line.
 *
 * @param {string[]} args - the command line arguments: the file.
 * @returns {void}
 * @throws {Error} on a wrong argument, or a file that cannot be read, understood or written.
 * @example
 * main(['icon.icns'])
 */
function main(args) {
  if (args.length !== 1) throw new Error('expected one argument, the .icns file')
  const [path] = args
  writeFileSync(path, sortIcns(readFileSync(path)))
  console.log(`Sorted the entries of ${path}.`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2))
  } catch (error) {
    console.error(`sort-icns: ${error.message}`)
    process.exitCode = 1
  }
}
