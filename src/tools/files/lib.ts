/**
 * Shared helpers for the Files tools.
 *
 * Everything here is pure and browser-local: hashing, format/MIME detection,
 * filename maths and small formatting utilities. No network, no uploads.
 */

/* ------------------------------------------------------------------ */
/* Byte helpers                                                        */
/* ------------------------------------------------------------------ */

/** Lower-case hex for a byte array. */
export function toHex(bytes: Uint8Array): string {
  let out = ''
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0')
  }
  return out
}

/** Parse a hex string (ignoring any non-hex characters) into bytes. */
export function fromHex(hex: string): Uint8Array {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '')
  const length = Math.floor(clean.length / 2)
  const out = new Uint8Array(length)
  for (let i = 0; i < length; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  }
  return out
}

/** Group-separated number, e.g. `1 048 576`. */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '—'
  const rounded = Math.round(value * 100) / 100
  return rounded.toLocaleString('en-US', { maximumFractionDigits: 2 })
}

/* ------------------------------------------------------------------ */
/* MD5                                                                 */
/* ------------------------------------------------------------------ */

const MD5_SHIFTS = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9,
  14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15,
  21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
]

const MD5_SINE = (() => {
  const table = new Uint32Array(64)
  for (let i = 0; i < 64; i += 1) {
    table[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296)
  }
  return table
})()

/**
 * A compact, correct MD5 implementation (RFC 1321).
 *
 * WebCrypto has no MD5, so the hash generator falls back to this.
 */
export function md5(input: Uint8Array): Uint8Array {
  const originalLength = input.length
  const paddedLength = (((originalLength + 8) >> 6) + 1) * 64
  const message = new Uint8Array(paddedLength)
  message.set(input)
  message[originalLength] = 0x80

  const bitLength = originalLength * 8
  const low = bitLength >>> 0
  const high = Math.floor(bitLength / 4294967296) >>> 0
  const lenOffset = paddedLength - 8
  message[lenOffset] = low & 0xff
  message[lenOffset + 1] = (low >>> 8) & 0xff
  message[lenOffset + 2] = (low >>> 16) & 0xff
  message[lenOffset + 3] = (low >>> 24) & 0xff
  message[lenOffset + 4] = high & 0xff
  message[lenOffset + 5] = (high >>> 8) & 0xff
  message[lenOffset + 6] = (high >>> 16) & 0xff
  message[lenOffset + 7] = (high >>> 24) & 0xff

  let a0 = 0x67452301
  let b0 = 0xefcdab89
  let c0 = 0x98badcfe
  let d0 = 0x10325476

  const words = new Uint32Array(16)

  for (let chunk = 0; chunk < paddedLength; chunk += 64) {
    for (let i = 0; i < 16; i += 1) {
      const j = chunk + i * 4
      words[i] = message[j] | (message[j + 1] << 8) | (message[j + 2] << 16) | (message[j + 3] << 24)
    }

    let a = a0
    let b = b0
    let c = c0
    let d = d0

    for (let i = 0; i < 64; i += 1) {
      let f: number
      let g: number
      if (i < 16) {
        f = (b & c) | (~b & d)
        g = i
      } else if (i < 32) {
        f = (d & b) | (~d & c)
        g = (5 * i + 1) % 16
      } else if (i < 48) {
        f = b ^ c ^ d
        g = (3 * i + 5) % 16
      } else {
        f = c ^ (b | ~d)
        g = (7 * i) % 16
      }

      f = (f + a + MD5_SINE[i] + words[g]) >>> 0
      a = d
      d = c
      c = b
      const shift = MD5_SHIFTS[i]
      b = (b + ((f << shift) | (f >>> (32 - shift)))) >>> 0
    }

    a0 = (a0 + a) >>> 0
    b0 = (b0 + b) >>> 0
    c0 = (c0 + c) >>> 0
    d0 = (d0 + d) >>> 0
  }

  const out = new Uint8Array(16)
  const parts = [a0, b0, c0, d0]
  for (let i = 0; i < 4; i += 1) {
    out[i * 4] = parts[i] & 0xff
    out[i * 4 + 1] = (parts[i] >>> 8) & 0xff
    out[i * 4 + 2] = (parts[i] >>> 16) & 0xff
    out[i * 4 + 3] = (parts[i] >>> 24) & 0xff
  }
  return out
}

/* ------------------------------------------------------------------ */
/* Hashing                                                             */
/* ------------------------------------------------------------------ */

export const HASH_ALGORITHMS = ['MD5', 'SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'] as const

export type HashAlgorithm = (typeof HASH_ALGORITHMS)[number]

export const HASH_LENGTHS: Record<HashAlgorithm, number> = {
  MD5: 32,
  'SHA-1': 40,
  'SHA-256': 64,
  'SHA-384': 96,
  'SHA-512': 128,
}

/** Hash an in-memory buffer. MD5 uses the local implementation, the rest WebCrypto. */
export async function hashBuffer(algorithm: HashAlgorithm, buffer: ArrayBuffer): Promise<string> {
  if (algorithm === 'MD5') {
    return toHex(md5(new Uint8Array(buffer)))
  }
  const subtle = globalThis.crypto?.subtle
  if (!subtle) {
    throw new Error(
      'WebCrypto is unavailable here. Open this page over HTTPS (or localhost) to compute SHA hashes.',
    )
  }
  const digest = await subtle.digest(algorithm, buffer)
  return toHex(new Uint8Array(digest))
}

/** Hash a `Blob`/`File` by streaming its bytes through the selected algorithm. */
export async function hashFile(algorithm: HashAlgorithm, file: File): Promise<string> {
  const buffer = await file.arrayBuffer()
  return hashBuffer(algorithm, buffer)
}

/* ------------------------------------------------------------------ */
/* Filenames                                                           */
/* ------------------------------------------------------------------ */

export interface SplitName {
  base: string
  ext: string
}

/** Split `report.final.pdf` into `report.final` + `pdf`. Dotfiles keep their dot. */
export function splitName(name: string): SplitName {
  const trimmed = name.trim()
  const dot = trimmed.lastIndexOf('.')
  if (dot > 0 && dot < trimmed.length - 1) {
    const ext = trimmed.slice(dot + 1)
    if (!/\s/.test(ext)) return { base: trimmed.slice(0, dot), ext }
  }
  return { base: trimmed, ext: '' }
}

/** Split a name into word tokens, honouring camelCase and separators. */
export function splitWords(name: string): string[] {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[\s\-_.]+/)
    .filter(Boolean)
}

/** Character sets that are illegal in Windows filenames. */
export const ILLEGAL_FILENAME_CHARS = /[\\/:*?"<>|]/g

/** Control characters (0x00–0x1F plus 0x7F) — illegal in filenames. */
export const CONTROL_CHARS = new RegExp(
  `[${String.fromCharCode(0)}-${String.fromCharCode(31)}${String.fromCharCode(127)}]`,
  'g',
)

const RESERVED_NAMES = new Set([
  'CON',
  'PRN',
  'AUX',
  'NUL',
  'COM1',
  'COM2',
  'COM3',
  'COM4',
  'COM5',
  'COM6',
  'COM7',
  'COM8',
  'COM9',
  'LPT1',
  'LPT2',
  'LPT3',
  'LPT4',
  'LPT5',
  'LPT6',
  'LPT7',
  'LPT8',
  'LPT9',
])

export type CaseStyle = 'keep' | 'kebab' | 'snake' | 'camel' | 'lower' | 'upper'

export const CASE_STYLES: { id: CaseStyle; label: string; hint: string }[] = [
  { id: 'keep', label: 'Keep as typed', hint: 'Only clean illegal characters' },
  { id: 'kebab', label: 'kebab-case', hint: 'my-file-name' },
  { id: 'snake', label: 'snake_case', hint: 'my_file_name' },
  { id: 'camel', label: 'camelCase', hint: 'myFileName' },
  { id: 'lower', label: 'lowercase', hint: 'my file name' },
  { id: 'upper', label: 'UPPERCASE', hint: 'MY FILE NAME' },
]

export type WordSeparator = 'space' | 'hyphen' | 'underscore' | 'dot'

export const SEPARATORS: { id: WordSeparator; label: string }[] = [
  { id: 'space', label: 'Space' },
  { id: 'hyphen', label: 'Hyphen -' },
  { id: 'underscore', label: 'Underscore _' },
  { id: 'dot', label: 'Dot .' },
]

export const SEPARATOR_CHARS: Record<WordSeparator, string> = {
  space: ' ',
  hyphen: '-',
  underscore: '_',
  dot: '.',
}

/** Apply a case style to a single word-free string (used for whole names). */
export function applyCaseStyle(name: string, style: CaseStyle, separator: WordSeparator): string {
  switch (style) {
    case 'keep':
      return name
    case 'lower':
      return name.toLowerCase().replace(/\s+/g, SEPARATOR_CHARS[separator])
    case 'upper':
      return name.toUpperCase().replace(/\s+/g, SEPARATOR_CHARS[separator])
    case 'kebab':
      return splitWords(name)
        .map((w) => w.toLowerCase())
        .join('-')
    case 'snake':
      return splitWords(name)
        .map((w) => w.toLowerCase())
        .join('_')
    case 'camel':
      return splitWords(name)
        .map((w, i) =>
          i === 0
            ? w.toLowerCase()
            : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(),
        )
        .join('')
    default:
      return name
  }
}

export interface CleanResult {
  /** The final filename. */
  name: string
  /** The name without its extension. */
  base: string
  /** The extension (no dot), lower-cased when the `lower` mode is used. */
  ext: string
  /** True when the base name had to be cut to the length cap. */
  truncated: boolean
  /** True when the extension was removed entirely. */
  extensionDropped: boolean
}

/**
 * Strip illegal characters and tidy a filename.
 *
 * `maxLength` caps the base name; the extension is preserved.
 */
export function cleanFilenameDetailed(
  raw: string,
  options: {
    caseStyle?: CaseStyle
    separator?: WordSeparator
    maxLength?: number
    replacement?: string
    extension?: 'keep' | 'lower' | 'drop'
    trimDots?: boolean
  } = {},
): CleanResult {
  const {
    caseStyle = 'keep',
    separator = 'space',
    maxLength = 100,
    replacement = '-',
    extension = 'keep',
    trimDots = true,
  } = options

  let working = raw.trim()
  if (!working) return { name: '', base: '', ext: '', truncated: false, extensionDropped: false }

  let { base, ext } = splitName(working)

  // Illegal characters (including control characters) become the replacement.
  base = base.replace(ILLEGAL_FILENAME_CHARS, replacement).replace(CONTROL_CHARS, replacement)
  ext = ext.replace(ILLEGAL_FILENAME_CHARS, replacement).replace(CONTROL_CHARS, replacement)

  // Collapse whitespace runs.
  base = base.replace(/\s+/g, ' ').trim()

  if (trimDots) {
    base = base.replace(/^[.\s]+/, '').replace(/[.\s]+$/, '')
  }

  if (caseStyle !== 'keep') {
    base = applyCaseStyle(base, caseStyle, separator)
  } else if (separator !== 'space') {
    base = base.replace(/\s+/g, SEPARATOR_CHARS[separator])
  }

  // Reserved Windows device names.
  if (RESERVED_NAMES.has(base.toUpperCase())) {
    base = `_${base}`
  }

  const truncated = base.length > maxLength
  if (truncated) {
    base = base.slice(0, maxLength).replace(/[.\s]+$/, '')
  }

  let suffix = ''
  let extensionDropped = false
  if (extension === 'keep' && ext) suffix = `.${ext}`
  else if (extension === 'lower' && ext) suffix = `.${ext.toLowerCase()}`
  else if (extension === 'drop' && ext) extensionDropped = true

  const result = `${base}${suffix}`
  return {
    name: result || 'file',
    base,
    ext: extension === 'lower' ? ext.toLowerCase() : ext,
    truncated,
    extensionDropped,
  }
}

/** Convenience wrapper around {@link cleanFilenameDetailed}. */
export function cleanFilename(
  raw: string,
  options: {
    caseStyle?: CaseStyle
    separator?: WordSeparator
    maxLength?: number
    replacement?: string
    extension?: 'keep' | 'lower' | 'drop'
    trimDots?: boolean
  } = {},
): string {
  return cleanFilenameDetailed(raw, options).name
}

/** Numbering styles used to break duplicate-name collisions. */
export const DUPLICATE_STYLES = [
  { id: 'paren', label: ' (2)', example: 'report (2).txt' },
  { id: 'hyphen', label: '-2', example: 'report-2.txt' },
  { id: 'underscore', label: '_2', example: 'report_2.txt' },
  { id: 'copy', label: '-copy', example: 'report-copy.txt' },
] as const

export type DuplicateStyle = (typeof DUPLICATE_STYLES)[number]['id']

/** Insert a duplicate marker before the extension. */
export function addDuplicateSuffix(name: string, index: number, style: DuplicateStyle): string {
  const { base, ext } = splitName(name)
  let marker: string
  let suffix = ''
  switch (style) {
    case 'paren':
      marker = ` (${index})`
      break
    case 'hyphen':
      marker = `-${index}`
      break
    case 'underscore':
      marker = `_${index}`
      break
    case 'copy':
      marker = '-copy'
      break
    default:
      marker = `-${index}`
  }
  if (ext) suffix = `.${ext}`
  return `${base}${marker}${suffix}`
}

/* ------------------------------------------------------------------ */
/* Format + MIME detection                                             */
/* ------------------------------------------------------------------ */

export interface FormatInfo {
  ext: string
  mime: string
  label: string
  category: string
}

/** A reference table of common extensions and their MIME types. */
export const MIME_TABLE: FormatInfo[] = [
  { ext: 'txt', mime: 'text/plain', label: 'Plain text', category: 'Text' },
  { ext: 'md', mime: 'text/markdown', label: 'Markdown', category: 'Text' },
  { ext: 'rtf', mime: 'application/rtf', label: 'Rich text', category: 'Text' },
  { ext: 'html', mime: 'text/html', label: 'HTML document', category: 'Text' },
  { ext: 'htm', mime: 'text/html', label: 'HTML document', category: 'Text' },
  { ext: 'css', mime: 'text/css', label: 'Stylesheet', category: 'Text' },
  { ext: 'csv', mime: 'text/csv', label: 'Comma-separated values', category: 'Text' },
  { ext: 'json', mime: 'application/json', label: 'JSON data', category: 'Data' },
  { ext: 'xml', mime: 'application/xml', label: 'XML document', category: 'Data' },
  { ext: 'yaml', mime: 'application/yaml', label: 'YAML document', category: 'Data' },
  { ext: 'yml', mime: 'application/yaml', label: 'YAML document', category: 'Data' },
  { ext: 'pdf', mime: 'application/pdf', label: 'PDF document', category: 'Document' },
  { ext: 'doc', mime: 'application/msword', label: 'Word document', category: 'Document' },
  { ext: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', label: 'Word document', category: 'Document' },
  { ext: 'xls', mime: 'application/vnd.ms-excel', label: 'Excel workbook', category: 'Document' },
  { ext: 'xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', label: 'Excel workbook', category: 'Document' },
  { ext: 'ppt', mime: 'application/vnd.ms-powerpoint', label: 'PowerPoint deck', category: 'Document' },
  { ext: 'pptx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', label: 'PowerPoint deck', category: 'Document' },
  { ext: 'odt', mime: 'application/vnd.oasis.opendocument.text', label: 'OpenDocument text', category: 'Document' },
  { ext: 'epub', mime: 'application/epub+zip', label: 'eBook', category: 'Document' },
  { ext: 'png', mime: 'image/png', label: 'PNG image', category: 'Image' },
  { ext: 'jpg', mime: 'image/jpeg', label: 'JPEG image', category: 'Image' },
  { ext: 'jpeg', mime: 'image/jpeg', label: 'JPEG image', category: 'Image' },
  { ext: 'gif', mime: 'image/gif', label: 'GIF image', category: 'Image' },
  { ext: 'webp', mime: 'image/webp', label: 'WebP image', category: 'Image' },
  { ext: 'svg', mime: 'image/svg+xml', label: 'SVG vector image', category: 'Image' },
  { ext: 'bmp', mime: 'image/bmp', label: 'Bitmap image', category: 'Image' },
  { ext: 'ico', mime: 'image/x-icon', label: 'Icon', category: 'Image' },
  { ext: 'tif', mime: 'image/tiff', label: 'TIFF image', category: 'Image' },
  { ext: 'tiff', mime: 'image/tiff', label: 'TIFF image', category: 'Image' },
  { ext: 'psd', mime: 'image/vnd.adobe.photoshop', label: 'Photoshop image', category: 'Image' },
  { ext: 'avif', mime: 'image/avif', label: 'AVIF image', category: 'Image' },
  { ext: 'heic', mime: 'image/heic', label: 'HEIC image', category: 'Image' },
  { ext: 'mp3', mime: 'audio/mpeg', label: 'MP3 audio', category: 'Audio' },
  { ext: 'wav', mime: 'audio/wav', label: 'WAV audio', category: 'Audio' },
  { ext: 'flac', mime: 'audio/flac', label: 'FLAC audio', category: 'Audio' },
  { ext: 'ogg', mime: 'audio/ogg', label: 'Ogg audio', category: 'Audio' },
  { ext: 'm4a', mime: 'audio/mp4', label: 'M4A audio', category: 'Audio' },
  { ext: 'aac', mime: 'audio/aac', label: 'AAC audio', category: 'Audio' },
  { ext: 'mid', mime: 'audio/midi', label: 'MIDI sequence', category: 'Audio' },
  { ext: 'mp4', mime: 'video/mp4', label: 'MP4 video', category: 'Video' },
  { ext: 'mkv', mime: 'video/x-matroska', label: 'Matroska video', category: 'Video' },
  { ext: 'webm', mime: 'video/webm', label: 'WebM video', category: 'Video' },
  { ext: 'avi', mime: 'video/x-msvideo', label: 'AVI video', category: 'Video' },
  { ext: 'mov', mime: 'video/quicktime', label: 'QuickTime video', category: 'Video' },
  { ext: 'wmv', mime: 'video/x-ms-wmv', label: 'Windows Media video', category: 'Video' },
  { ext: 'flv', mime: 'video/x-flv', label: 'Flash video', category: 'Video' },
  { ext: 'zip', mime: 'application/zip', label: 'ZIP archive', category: 'Archive' },
  { ext: 'tar', mime: 'application/x-tar', label: 'TAR archive', category: 'Archive' },
  { ext: 'gz', mime: 'application/gzip', label: 'Gzip archive', category: 'Archive' },
  { ext: 'bz2', mime: 'application/x-bzip2', label: 'Bzip2 archive', category: 'Archive' },
  { ext: 'xz', mime: 'application/x-xz', label: 'XZ archive', category: 'Archive' },
  { ext: '7z', mime: 'application/x-7z-compressed', label: '7-Zip archive', category: 'Archive' },
  { ext: 'rar', mime: 'application/vnd.rar', label: 'RAR archive', category: 'Archive' },
  { ext: 'ttf', mime: 'font/ttf', label: 'TrueType font', category: 'Font' },
  { ext: 'otf', mime: 'font/otf', label: 'OpenType font', category: 'Font' },
  { ext: 'woff', mime: 'font/woff', label: 'WOFF font', category: 'Font' },
  { ext: 'woff2', mime: 'font/woff2', label: 'WOFF2 font', category: 'Font' },
  { ext: 'exe', mime: 'application/vnd.microsoft.portable-executable', label: 'Windows executable', category: 'Executable' },
  { ext: 'dll', mime: 'application/vnd.microsoft.portable-executable', label: 'Windows library', category: 'Executable' },
  { ext: 'app', mime: 'application/x-apple-diskimage', label: 'macOS disk image', category: 'Executable' },
  { ext: 'deb', mime: 'application/vnd.debian.binary-package', label: 'Debian package', category: 'Executable' },
  { ext: 'apk', mime: 'application/vnd.android.package-archive', label: 'Android package', category: 'Executable' },
  { ext: 'iso', mime: 'application/x-iso9660-image', label: 'Disc image', category: 'Archive' },
  { ext: 'wasm', mime: 'application/wasm', label: 'WebAssembly module', category: 'Executable' },
  { ext: 'sql', mime: 'application/sql', label: 'SQL script', category: 'Data' },
  { ext: 'db', mime: 'application/vnd.sqlite3', label: 'SQLite database', category: 'Data' },
  { ext: 'sqlite', mime: 'application/vnd.sqlite3', label: 'SQLite database', category: 'Data' },
  { ext: 'ini', mime: 'text/plain', label: 'Configuration file', category: 'Text' },
  { ext: 'log', mime: 'text/plain', label: 'Log file', category: 'Text' },
  { ext: 'sh', mime: 'application/x-sh', label: 'Shell script', category: 'Code' },
  { ext: 'ts', mime: 'text/typescript', label: 'TypeScript source', category: 'Code' },
  { ext: 'js', mime: 'text/javascript', label: 'JavaScript source', category: 'Code' },
  { ext: 'py', mime: 'text/x-python', label: 'Python source', category: 'Code' },
]

const MIME_BY_EXT = new Map(MIME_TABLE.map((row) => [row.ext, row]))

/** Look up a MIME type by file extension (without the dot). */
export function lookupMime(ext: string): FormatInfo | null {
  const key = ext.replace(/^\./, '').toLowerCase()
  return MIME_BY_EXT.get(key) ?? null
}

interface MagicRule {
  label: string
  mime: string
  ext: string
  checks: { offset: number; hex: string }[]
}

/** Byte signatures used to identify a format from the file's own content. */
const MAGIC_RULES: MagicRule[] = [
  { label: 'PNG image', mime: 'image/png', ext: 'png', checks: [{ offset: 0, hex: '89504e470d0a1a0a' }] },
  { label: 'JPEG image', mime: 'image/jpeg', ext: 'jpg', checks: [{ offset: 0, hex: 'ffd8ff' }] },
  { label: 'GIF image', mime: 'image/gif', ext: 'gif', checks: [{ offset: 0, hex: '47494638' }] },
  { label: 'BMP image', mime: 'image/bmp', ext: 'bmp', checks: [{ offset: 0, hex: '424d' }] },
  { label: 'ICO image', mime: 'image/x-icon', ext: 'ico', checks: [{ offset: 0, hex: '00000100' }] },
  { label: 'TIFF image (little endian)', mime: 'image/tiff', ext: 'tif', checks: [{ offset: 0, hex: '49492a00' }] },
  { label: 'TIFF image (big endian)', mime: 'image/tiff', ext: 'tif', checks: [{ offset: 0, hex: '4d4d002a' }] },
  { label: 'Photoshop image', mime: 'image/vnd.adobe.photoshop', ext: 'psd', checks: [{ offset: 0, hex: '38425053' }] },
  { label: 'WebP image', mime: 'image/webp', ext: 'webp', checks: [{ offset: 0, hex: '52494646' }, { offset: 8, hex: '57454250' }] },
  { label: 'WAV audio', mime: 'audio/wav', ext: 'wav', checks: [{ offset: 0, hex: '52494646' }, { offset: 8, hex: '57415645' }] },
  { label: 'AVI video', mime: 'video/x-msvideo', ext: 'avi', checks: [{ offset: 0, hex: '52494646' }, { offset: 8, hex: '41564920' }] },
  { label: 'AIFF audio', mime: 'audio/aiff', ext: 'aiff', checks: [{ offset: 0, hex: '464f524d' }, { offset: 8, hex: '41494646' }] },
  { label: 'PDF document', mime: 'application/pdf', ext: 'pdf', checks: [{ offset: 0, hex: '25504446' }] },
  { label: 'ZIP archive', mime: 'application/zip', ext: 'zip', checks: [{ offset: 0, hex: '504b0304' }] },
  { label: 'ZIP archive (empty)', mime: 'application/zip', ext: 'zip', checks: [{ offset: 0, hex: '504b0506' }] },
  { label: 'ZIP archive (spanned)', mime: 'application/zip', ext: 'zip', checks: [{ offset: 0, hex: '504b0708' }] },
  { label: 'Gzip archive', mime: 'application/gzip', ext: 'gz', checks: [{ offset: 0, hex: '1f8b' }] },
  { label: 'Bzip2 archive', mime: 'application/x-bzip2', ext: 'bz2', checks: [{ offset: 0, hex: '425a68' }] },
  { label: 'XZ archive', mime: 'application/x-xz', ext: 'xz', checks: [{ offset: 0, hex: 'fd377a585a00' }] },
  { label: '7-Zip archive', mime: 'application/x-7z-compressed', ext: '7z', checks: [{ offset: 0, hex: '377abcaf271c' }] },
  { label: 'RAR archive', mime: 'application/vnd.rar', ext: 'rar', checks: [{ offset: 0, hex: '526172211a07' }] },
  { label: 'TAR archive', mime: 'application/x-tar', ext: 'tar', checks: [{ offset: 257, hex: '7573746172' }] },
  { label: 'Windows executable', mime: 'application/vnd.microsoft.portable-executable', ext: 'exe', checks: [{ offset: 0, hex: '4d5a' }] },
  { label: 'ELF executable', mime: 'application/x-executable', ext: 'elf', checks: [{ offset: 0, hex: '7f454c46' }] },
  { label: 'Mach-O binary', mime: 'application/x-mach-binary', ext: 'macho', checks: [{ offset: 0, hex: 'cefaedfe' }] },
  { label: 'Mach-O binary (64-bit)', mime: 'application/x-mach-binary', ext: 'macho', checks: [{ offset: 0, hex: 'cffaedfe' }] },
  { label: 'Java class file', mime: 'application/java-vm', ext: 'class', checks: [{ offset: 0, hex: 'cafebabe' }] },
  { label: 'WebAssembly module', mime: 'application/wasm', ext: 'wasm', checks: [{ offset: 0, hex: '0061736d' }] },
  { label: 'SQLite database', mime: 'application/vnd.sqlite3', ext: 'sqlite', checks: [{ offset: 0, hex: '53514c69746520666f726d61742033' }] },
  { label: 'OLE2 compound document', mime: 'application/x-ole-storage', ext: 'doc', checks: [{ offset: 0, hex: 'd0cf11e0a1b11ae1' }] },
  { label: 'MP3 audio (ID3)', mime: 'audio/mpeg', ext: 'mp3', checks: [{ offset: 0, hex: '494433' }] },
  { label: 'MP3 audio', mime: 'audio/mpeg', ext: 'mp3', checks: [{ offset: 0, hex: 'fffb' }] },
  { label: 'FLAC audio', mime: 'audio/flac', ext: 'flac', checks: [{ offset: 0, hex: '664c6143' }] },
  { label: 'Ogg media', mime: 'audio/ogg', ext: 'ogg', checks: [{ offset: 0, hex: '4f676753' }] },
  { label: 'MIDI sequence', mime: 'audio/midi', ext: 'mid', checks: [{ offset: 0, hex: '4d546864' }] },
  { label: 'MP4 video', mime: 'video/mp4', ext: 'mp4', checks: [{ offset: 4, hex: '66747970' }] },
  { label: 'QuickTime video', mime: 'video/quicktime', ext: 'mov', checks: [{ offset: 4, hex: '66747970717420' }] },
  { label: 'Matroska/WebM video', mime: 'video/x-matroska', ext: 'mkv', checks: [{ offset: 0, hex: '1a45dfa3' }] },
  { label: 'TrueType font', mime: 'font/ttf', ext: 'ttf', checks: [{ offset: 0, hex: '00010000' }] },
  { label: 'OpenType font', mime: 'font/otf', ext: 'otf', checks: [{ offset: 0, hex: '4f54544f' }] },
  { label: 'WOFF font', mime: 'font/woff', ext: 'woff', checks: [{ offset: 0, hex: '774f4646' }] },
  { label: 'WOFF2 font', mime: 'font/woff2', ext: 'woff2', checks: [{ offset: 0, hex: '774f4632' }] },
  { label: 'RTF document', mime: 'application/rtf', ext: 'rtf', checks: [{ offset: 0, hex: '7b727466' }] },
  { label: 'Microsoft Cabinet', mime: 'application/vnd.ms-cab-compressed', ext: 'cab', checks: [{ offset: 0, hex: '4d534346' }] },
]

export interface DetectionResult {
  label: string
  mime: string
  ext: string
  source: 'magic' | 'extension' | 'text' | 'unknown'
  confidence: 'certain' | 'likely' | 'unknown'
  note: string
}

/** Identify a format from the leading bytes of a file. */
export function detectFromBytes(bytes: Uint8Array): DetectionResult | null {
  const hex = toHex(bytes)
  const at = (offset: number, length: number) =>
    offset * 2 + length * 2 <= hex.length ? hex.slice(offset * 2, offset * 2 + length * 2) : ''

  for (const rule of MAGIC_RULES) {
    const matches = rule.checks.every((check) => at(check.offset, check.hex.length / 2) === check.hex)
    if (matches) {
      return {
        label: rule.label,
        mime: rule.mime,
        ext: rule.ext,
        source: 'magic',
        confidence: 'certain',
        note: `Matched the ${rule.label} signature at byte ${rule.checks[0].offset}.`,
      } as DetectionResult
    }
  }

  // Text-ish content: XML, HTML, JSON, plain text.
  const head = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, 512)).trim()
  if (head.startsWith('<?xml') && head.includes('<svg')) {
    return {
      label: 'SVG vector image',
      mime: 'image/svg+xml',
      ext: 'svg',
      source: 'magic',
      confidence: 'likely',
      note: 'XML markup containing an <svg> root element.',
    }
  }
  if (head.startsWith('<?xml')) {
    return {
      label: 'XML document',
      mime: 'application/xml',
      ext: 'xml',
      source: 'magic',
      confidence: 'likely',
      note: 'Starts with an XML declaration.',
    }
  }
  const lower = head.toLowerCase()
  if (lower.startsWith('<!doctype html') || lower.startsWith('<html')) {
    return {
      label: 'HTML document',
      mime: 'text/html',
      ext: 'html',
      source: 'magic',
      confidence: 'likely',
      note: 'Starts with an HTML doctype or root element.',
    }
  }
  if (head.startsWith('{') || head.startsWith('[')) {
    return {
      label: 'JSON data',
      mime: 'application/json',
      ext: 'json',
      source: 'magic',
      confidence: 'likely',
      note: 'Starts with a JSON object or array.',
    }
  }

  // Fall back to "plain text" when every byte is printable or whitespace.
  const limit = Math.min(bytes.length, 4096)
  let printable = 0
  for (let i = 0; i < limit; i += 1) {
    const b = bytes[i]
    if (b === 9 || b === 10 || b === 13 || (b >= 32 && b <= 126) || b >= 160) printable += 1
  }
  if (limit > 0 && printable / limit > 0.95) {
    return {
      label: 'Plain text',
      mime: 'text/plain',
      ext: 'txt',
      source: 'text',
      confidence: 'likely',
      note: 'Every sampled byte is printable, so this looks like a text file.',
    }
  }

  return null
}

/** Identify a format from a file extension alone. */
export function detectFromExtension(name: string): DetectionResult | null {
  const { ext } = splitName(name)
  if (!ext) return null
  const info = lookupMime(ext)
  if (!info) return null
  return {
    label: info.label,
    mime: info.mime,
    ext: info.ext,
    source: 'extension',
    confidence: 'likely',
    note: `Recognised the “.${info.ext}” extension.`,
  }
}

/* ------------------------------------------------------------------ */
/* Misc                                                                */
/* ------------------------------------------------------------------ */

/** A readable timestamp for a `File`'s last-modified date. */
export function formatTimestamp(date: Date): string {
  if (Number.isNaN(date.getTime())) return '—'
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`
}

/** `YYYY-MM-DD` for a date. */
export function isoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** `HH-MM-SS` for a date. */
export function clockTime(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`
}

/** Human readable size using the binary (1024) convention. */
export function formatSize(bytes: number): string {
  if (!Number.isFinite(bytes)) return '—'
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB', 'TB', 'PB']
  let value = bytes
  let index = -1
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024
    index += 1
  }
  return `${value.toFixed(value >= 100 ? 0 : value >= 10 ? 1 : 2)} ${units[index]}`
}
