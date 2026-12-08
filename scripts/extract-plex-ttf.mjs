import {mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname, join, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {inflateSync} from 'node:zlib'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

export const PLEX_WOFF_FILES = [
  {key: 'sans-400', rel: 'node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff', out: 'ibm-plex-sans-400.ttf'},
  {key: 'sans-500', rel: 'node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-500-normal.woff', out: 'ibm-plex-sans-500.ttf'},
  {key: 'sans-600', rel: 'node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff', out: 'ibm-plex-sans-600.ttf'},
  {key: 'mono-400', rel: 'node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff', out: 'ibm-plex-mono-400.ttf'},
  {key: 'mono-500', rel: 'node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff', out: 'ibm-plex-mono-500.ttf'}
]

export function woffToTtfBuffer(woffBuffer) {
  if (woffBuffer.subarray(0, 4).toString('ascii') !== 'wOFF') {
    throw new Error('Expected WOFF 1.0 signature')
  }
  const flavor = woffBuffer.readUInt32BE(4)
  const numTables = woffBuffer.readUInt16BE(12)
  const tables = []
  for (let i = 0; i < numTables; i++) {
    const off = 44 + i * 20
    const tag = woffBuffer.subarray(off, off + 4)
    const offset = woffBuffer.readUInt32BE(off + 4)
    const compLen = woffBuffer.readUInt32BE(off + 8)
    const origLen = woffBuffer.readUInt32BE(off + 12)
    const checksum = woffBuffer.readUInt32BE(off + 16)
    const raw = woffBuffer.subarray(offset, offset + compLen)
    const data = compLen < origLen ? inflateSync(raw) : raw
    if (data.length !== origLen) {
      throw new Error(`Decompressed table length mismatch for ${tag.toString('ascii')}`)
    }
    tables.push({tag, checksum, data})
  }
  const headerSize = 12 + numTables * 16
  const maxPow2 = 1 << Math.floor(Math.log2(numTables))
  const searchRange = maxPow2 * 16
  const entrySelector = Math.floor(Math.log2(numTables))
  const rangeShift = numTables * 16 - searchRange
  const hdr = Buffer.alloc(headerSize)
  hdr.writeUInt32BE(flavor, 0)
  hdr.writeUInt16BE(numTables, 4)
  hdr.writeUInt16BE(searchRange, 6)
  hdr.writeUInt16BE(entrySelector, 8)
  hdr.writeUInt16BE(rangeShift, 10)
  let dataOffset = headerSize
  const chunks = []
  tables.forEach((table, index) => {
    const rec = 12 + index * 16
    table.tag.copy(hdr, rec)
    hdr.writeUInt32BE(table.checksum, rec + 4)
    hdr.writeUInt32BE(dataOffset, rec + 8)
    hdr.writeUInt32BE(table.data.length, rec + 12)
    const pad = (4 - (table.data.length % 4)) % 4
    chunks.push(table.data)
    if (pad) chunks.push(Buffer.alloc(pad))
    dataOffset += table.data.length + pad
  })
  return Buffer.concat([hdr, ...chunks])
}

export function extractPlexTtfs(outDir = join(tmpdir(), 'freyja-plex-ttf')) {
  mkdirSync(outDir, {recursive: true})
  const results = []
  for (const entry of PLEX_WOFF_FILES) {
    const woff = readFileSync(resolve(root, entry.rel))
    const ttf = woffToTtfBuffer(woff)
    const flavorHex = ttf.subarray(0, 4).toString('hex')
    const numTables = ttf.readUInt16BE(4)
    if (flavorHex !== '00010000' || numTables < 10) {
      throw new Error(`${entry.out}: invalid TrueType output`)
    }
    const path = join(outDir, entry.out)
    writeFileSync(path, ttf)
    results.push({key: entry.key, path, bytes: ttf.length, tables: numTables})
  }
  return results
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const checkOnly = process.argv.includes('--check')
  const outDir = join(tmpdir(), 'freyja-plex-ttf')
  const files = extractPlexTtfs(outDir)
  for (const file of files) {
    console.log(`${file.key}: ${file.path} (${file.bytes} bytes, ${file.tables} tables)`)
  }
  if (checkOnly && files.length !== PLEX_WOFF_FILES.length) {
    process.exit(1)
  }
}
