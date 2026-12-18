/**
 * ZIP helpers.
 *
 * Two things live here:
 *
 *  1. A pure reader for the ZIP central directory, written from the format
 *     spec (PKWARE APPNOTE 6.3.x). It reports the real compressed and
 *     uncompressed size of every entry without inflating anything.
 *  2. Small helpers that sit on top of JSZip for building and reading
 *     archives.
 *
 * The central-directory reader exists because JSZip's public API only
 * exposes the *uncompressed* size, and only after the entry has been
 * decompressed. Reading the directory directly gives exact figures for
 * every entry, including ones the user has not extracted yet.
 */

/** One entry as recorded in the ZIP central directory. */
export interface ZipEntryInfo {
  /** Path of the entry inside the archive, using `/` separators. */
  name: string
  /** Size of the entry once compressed. */
  compressedSize: number
  /** Size of the entry after decompression. */
  uncompressedSize: number
  /** Compression method: 0 = stored, 8 = deflate. */
  method: number
  /** CRC-32 checksum of the uncompressed data. */
  crc32: number
  /** Last-modified timestamp, when the archive records one. */
  modifiedAt: Date | null
  /** True for directory entries. */
  isDirectory: boolean
  /** True when the entry is stored with a password. */
  encrypted: boolean
}

export interface ZipDirectoryInfo {
  /** Every entry, in central-directory order. */
  entries: ZipEntryInfo[]
  /** Total size of all uncompressed entries. */
  totalUncompressed: number
  /** Total size of all compressed entries. */
  totalCompressed: number
  /** Number of file entries (directories excluded). */
  fileCount: number
  /** Number of directory entries. */
  directoryCount: number
}

const EOCD_SIGNATURE = 0x06054b50
const CENTRAL_SIGNATURE = 0x02014b50
const ZIP64_EOCD_LOCATOR_SIGNATURE = 0x07064b50
const ZIP64_EOCD_SIGNATURE = 0x06064b50

function readUint16(view: DataView, offset: number): number {
  return view.getUint16(offset, true)
}

function readUint32(view: DataView, offset: number): number {
  return view.getUint32(offset, true)
}

/** Convert a DOS date/time pair into a JavaScript date. */
function dosDateToDate(time: number, date: number): Date | null {
  if (date === 0 && time === 0) return null

  const year = 1980 + ((date >> 9) & 0x7f)
  const month = ((date >> 5) & 0x0f) - 1
  const day = date & 0x1f
  const hours = (time >> 11) & 0x1f
  const minutes = (time >> 5) & 0x3f
  const seconds = (time & 0x1f) * 2

  if (month < 0 || month > 11 || day === 0) return null
  return new Date(year, month, day, hours, minutes, seconds)
}

/**
 * Locate the End Of Central Directory record.
 *
 * The record sits at the very end of the file, after an optional comment of
 * up to 65535 bytes, so the search window is the last 66 KiB.
 */
function findEocd(view: DataView, length: number): number {
  const min = Math.max(0, length - 0xffff - 22)
  for (let offset = length - 22; offset >= min; offset -= 1) {
    if (readUint32(view, offset) === EOCD_SIGNATURE) return offset
  }
  return -1
}

/**
 * Read the ZIP central directory.
 *
 * Returns `null` when the bytes are not a ZIP archive or the directory is
 * damaged — the caller shows a clear message instead of guessing.
 */
export function readZipDirectory(bytes: Uint8Array): ZipDirectoryInfo | null {
  if (bytes.length < 22) return null

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const eocd = findEocd(view, bytes.length)
  if (eocd < 0) return null

  let entryCount = readUint16(view, eocd + 10)
  let directoryOffset = readUint32(view, eocd + 16)

  // ZIP64: the classic fields are saturated and the real values live in a
  // separate ZIP64 end-of-central-directory record.
  if (entryCount === 0xffff || directoryOffset === 0xffffffff) {
    const locator = eocd - 20
    if (locator >= 0 && readUint32(view, locator) === ZIP64_EOCD_LOCATOR_SIGNATURE) {
      const zip64Offset = Number(readUint32(view, locator + 8))
      if (
        zip64Offset >= 0 &&
        zip64Offset + 56 <= bytes.length &&
        readUint32(view, zip64Offset) === ZIP64_EOCD_SIGNATURE
      ) {
        entryCount = Number(readBigUint64(view, zip64Offset + 32))
        directoryOffset = Number(readBigUint64(view, zip64Offset + 48))
      }
    }
  }

  if (directoryOffset >= bytes.length) return null

  const decoder = new TextDecoder('utf-8')
  const entries: ZipEntryInfo[] = []
  let cursor = directoryOffset

  for (let index = 0; index < entryCount; index += 1) {
    if (cursor + 46 > bytes.length) break
    if (readUint32(view, cursor) !== CENTRAL_SIGNATURE) break

    const flags = readUint16(view, cursor + 8)
    const method = readUint16(view, cursor + 10)
    const modTime = readUint16(view, cursor + 12)
    const modDate = readUint16(view, cursor + 14)
    const crc32 = readUint32(view, cursor + 16)
    let compressedSize = readUint32(view, cursor + 20)
    let uncompressedSize = readUint32(view, cursor + 24)
    const nameLength = readUint16(view, cursor + 28)
    const extraLength = readUint16(view, cursor + 30)
    const commentLength = readUint16(view, cursor + 32)

    const nameStart = cursor + 46
    const nameBytes = bytes.subarray(nameStart, nameStart + nameLength)
    const name = decoder.decode(nameBytes)

    // ZIP64 extended information extra field (header id 0x0001) holds the
    // real sizes, but only for the fields that were saturated.
    if (compressedSize === 0xffffffff || uncompressedSize === 0xffffffff) {
      const extra = bytes.subarray(nameStart + nameLength, nameStart + nameLength + extraLength)
      const zip64 = readZip64Extra(extra)
      if (zip64) {
        if (uncompressedSize === 0xffffffff && zip64.uncompressedSize !== null) {
          uncompressedSize = zip64.uncompressedSize
        }
        if (compressedSize === 0xffffffff && zip64.compressedSize !== null) {
          compressedSize = zip64.compressedSize
        }
      }
    }

    entries.push({
      name,
      compressedSize,
      uncompressedSize,
      method,
      crc32,
      modifiedAt: dosDateToDate(modTime, modDate),
      isDirectory: name.endsWith('/'),
      encrypted: (flags & 0x0001) !== 0,
    })

    cursor = nameStart + nameLength + extraLength + commentLength
  }

  const fileEntries = entries.filter((entry) => !entry.isDirectory)

  return {
    entries,
    totalUncompressed: fileEntries.reduce((sum, entry) => sum + entry.uncompressedSize, 0),
    totalCompressed: fileEntries.reduce((sum, entry) => sum + entry.compressedSize, 0),
    fileCount: fileEntries.length,
    directoryCount: entries.length - fileEntries.length,
  }
}

function readBigUint64(view: DataView, offset: number): bigint {
  return view.getBigUint64(offset, true)
}

/** Sizes carried in the ZIP64 extended information extra field. */
interface Zip64Extra {
  uncompressedSize: number | null
  compressedSize: number | null
}

function readZip64Extra(extra: Uint8Array): Zip64Extra | null {
  const view = new DataView(extra.buffer, extra.byteOffset, extra.byteLength)
  let cursor = 0

  while (cursor + 4 <= extra.length) {
    const id = readUint16(view, cursor)
    const size = readUint16(view, cursor + 2)
    const dataStart = cursor + 4
    if (dataStart + size > extra.length) break

    if (id === 0x0001) {
      let offset = dataStart
      let uncompressedSize: number | null = null
      let compressedSize: number | null = null

      if (offset + 8 <= dataStart + size) {
        uncompressedSize = Number(readBigUint64(view, offset))
        offset += 8
      }
      if (offset + 8 <= dataStart + size) {
        compressedSize = Number(readBigUint64(view, offset))
      }

      return { uncompressedSize, compressedSize }
    }

    cursor = dataStart + size
  }

  return null
}

/** Human label for a ZIP compression method. */
export function compressionMethodName(method: number): string {
  switch (method) {
    case 0:
      return 'Stored'
    case 1:
      return 'Shrunk'
    case 6:
      return 'Implode'
    case 8:
      return 'Deflate'
    case 9:
      return 'Deflate64'
    case 12:
      return 'BZIP2'
    case 14:
      return 'LZMA'
    case 93:
      return 'Zstandard'
    case 95:
      return 'XZ'
    case 98:
      return 'PPMd'
    default:
      return `Method ${method}`
  }
}

/**
 * A file to add to a new archive.
 */
export interface ZipInputFile {
  /** Path inside the archive. */
  path: string
  /** The raw content. */
  data: Uint8Array
  /** Last-modified date, written into the archive. */
  date?: Date
}

/**
 * Build a ZIP archive in memory.
 *
 * Uses JSZip's DEFLATE implementation; the levels map onto the standard
 * zlib scale where 0 means "store only".
 */
export async function buildZip(
  files: ZipInputFile[],
  options: { level?: number; comment?: string } = {},
): Promise<Blob> {
  const JSZip = (await import('jszip')).default
  const zip = new JSZip()

  for (const file of files) {
    zip.file(file.path, file.data, {
      date: file.date,
      binary: true,
    })
  }

  return zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: options.level ?? 6 },
    comment: options.comment,
  })
}

/**
 * Build a ZIP archive and return its raw bytes.
 *
 * Used by the extractor to inspect an archive it has just written, and by
 * the tests, which need the bytes rather than a Blob.
 */
export async function buildZipBytes(
  files: ZipInputFile[],
  options: { level?: number; comment?: string } = {},
): Promise<Uint8Array> {
  const JSZip = (await import('jszip')).default
  const zip = new JSZip()

  for (const file of files) {
    zip.file(file.path, file.data, {
      date: file.date,
      binary: true,
    })
  }

  return zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: options.level ?? 6 },
    comment: options.comment,
  })
}
