/**
 * File header inspection.
 *
 * Reads the leading bytes of a file and identifies the format from its
 * magic number, plus renders a classic hex dump of the same bytes.
 *
 * Everything is local: the bytes come from the browser's File API and are
 * never sent anywhere.
 */

/** One signature rule: bytes at a given offset that identify a format. */
export interface MagicSignature {
  /** Stable id, also used as the extension hint. */
  id: string
  /** Human label for the format. */
  label: string
  /** The MIME type of the format. */
  mime: string
  /** The offset the signature starts at. */
  offset: number
  /** The expected bytes, as a lowercase hex string. */
  hex: string
  /** Optional note about the format. */
  note: string
}

/**
 * The magic-number table.
 *
 * Ordered so that more specific signatures win: RIFF containers (WAV, AVI,
 * WebP) are checked before the generic RIFF header, and the ZIP variants
 * are listed before the generic PK signature.
 */
export const MAGIC_SIGNATURES: MagicSignature[] = [
  {
    id: 'png',
    label: 'PNG image',
    mime: 'image/png',
    offset: 0,
    hex: '89504e470d0a1a0a',
    note: 'Portable Network Graphics image.',
  },
  {
    id: 'jpg',
    label: 'JPEG image',
    mime: 'image/jpeg',
    offset: 0,
    hex: 'ffd8ff',
    note: 'JPEG image, starting with the SOI marker.',
  },
  {
    id: 'gif',
    label: 'GIF image',
    mime: 'image/gif',
    offset: 0,
    hex: '47494638',
    note: 'GIF image, either 87a or 89a.',
  },
  {
    id: 'bmp',
    label: 'BMP image',
    mime: 'image/bmp',
    offset: 0,
    hex: '424d',
    note: 'Windows bitmap image.',
  },
  {
    id: 'webp',
    label: 'WebP image',
    mime: 'image/webp',
    offset: 0,
    hex: '52494646',
    note: 'RIFF container holding a WebP image.',
  },
  {
    id: 'tiff',
    label: 'TIFF image',
    mime: 'image/tiff',
    offset: 0,
    hex: '49492a00',
    note: 'TIFF image in little-endian byte order.',
  },
  {
    id: 'ico',
    label: 'Windows icon',
    mime: 'image/x-icon',
    offset: 0,
    hex: '00000100',
    note: 'Windows icon or cursor file.',
  },
  {
    id: 'pdf',
    label: 'PDF document',
    mime: 'application/pdf',
    offset: 0,
    hex: '25504446',
    note: 'Portable Document Format document.',
  },
  {
    id: 'zip',
    label: 'ZIP archive',
    mime: 'application/zip',
    offset: 0,
    hex: '504b0304',
    note: 'ZIP archive (also used by docx, xlsx, pptx and apk).',
  },
  {
    id: 'gzip',
    label: 'Gzip archive',
    mime: 'application/gzip',
    offset: 0,
    hex: '1f8b',
    note: 'Gzip-compressed file.',
  },
  {
    id: 'bzip2',
    label: 'Bzip2 archive',
    mime: 'application/x-bzip2',
    offset: 0,
    hex: '425a68',
    note: 'Bzip2-compressed file.',
  },
  {
    id: 'xz',
    label: 'XZ archive',
    mime: 'application/x-xz',
    offset: 0,
    hex: 'fd377a585a00',
    note: 'XZ-compressed file.',
  },
  {
    id: '7z',
    label: '7-Zip archive',
    mime: 'application/x-7z-compressed',
    offset: 0,
    hex: '377abcaf271c',
    note: '7-Zip archive.',
  },
  {
    id: 'rar',
    label: 'RAR archive',
    mime: 'application/vnd.rar',
    offset: 0,
    hex: '526172211a07',
    note: 'RAR archive.',
  },
  {
    id: 'exe',
    label: 'Windows executable',
    mime: 'application/vnd.microsoft.portable-executable',
    offset: 0,
    hex: '4d5a',
    note: 'Windows PE executable or DLL.',
  },
  {
    id: 'elf',
    label: 'ELF binary',
    mime: 'application/x-executable',
    offset: 0,
    hex: '7f454c46',
    note: 'Linux/Unix executable or shared object.',
  },
  {
    id: 'macho',
    label: 'Mach-O binary',
    mime: 'application/x-mach-binary',
    offset: 0,
    hex: 'feedface',
    note: 'macOS executable or object file.',
  },
  {
    id: 'macho64',
    label: 'Mach-O 64-bit binary',
    mime: 'application/x-mach-binary',
    offset: 0,
    hex: 'feedfacf',
    note: '64-bit macOS executable or object file.',
  },
  {
    id: 'class',
    label: 'Java class file',
    mime: 'application/java-vm',
    offset: 0,
    hex: 'cafebabe',
    note: 'Compiled Java class file.',
  },
  {
    id: 'wasm',
    label: 'WebAssembly module',
    mime: 'application/wasm',
    offset: 0,
    hex: '0061736d',
    note: 'WebAssembly binary module.',
  },
  {
    id: 'ogg',
    label: 'Ogg container',
    mime: 'application/ogg',
    offset: 0,
    hex: '4f676753',
    note: 'Ogg container, usually holding Vorbis or Theora.',
  },
  {
    id: 'flac',
    label: 'FLAC audio',
    mime: 'audio/flac',
    offset: 0,
    hex: '664c6143',
    note: 'FLAC lossless audio.',
  },
  {
    id: 'mp3',
    label: 'MP3 audio',
    mime: 'audio/mpeg',
    offset: 0,
    hex: '494433',
    note: 'MP3 file with an ID3 tag.',
  },
  {
    id: 'midi',
    label: 'MIDI file',
    mime: 'audio/midi',
    offset: 0,
    hex: '4d546864',
    note: 'Standard MIDI file.',
  },
  {
    id: 'rtf',
    label: 'RTF document',
    mime: 'application/rtf',
    offset: 0,
    hex: '7b727466',
    note: 'Rich Text Format document.',
  },
  {
    id: 'sqlite',
    label: 'SQLite database',
    mime: 'application/vnd.sqlite3',
    offset: 0,
    hex: '53514c69746520666f726d6174203300',
    note: 'SQLite 3 database file.',
  },
  {
    id: 'psd',
    label: 'Photoshop document',
    mime: 'image/vnd.adobe.photoshop',
    offset: 0,
    hex: '38425053',
    note: 'Adobe Photoshop layered document.',
  },
  {
    id: 'ttf',
    label: 'TrueType font',
    mime: 'font/ttf',
    offset: 0,
    hex: '0001000000',
    note: 'TrueType font file.',
  },
  {
    id: 'otf',
    label: 'OpenType font',
    mime: 'font/otf',
    offset: 0,
    hex: '4f54544f',
    note: 'OpenType font file.',
  },
  {
    id: 'woff',
    label: 'WOFF font',
    mime: 'font/woff',
    offset: 0,
    hex: '774f4646',
    note: 'Web Open Font Format.',
  },
  {
    id: 'woff2',
    label: 'WOFF2 font',
    mime: 'font/woff2',
    offset: 0,
    hex: '774f4632',
    note: 'Web Open Font Format 2.',
  },
  {
    id: 'ftyp',
    label: 'ISO base media file',
    mime: 'video/mp4',
    offset: 4,
    hex: '66747970',
    note: 'MP4/HEIF family — an ISO base media container.',
  },
  {
    id: 'asf',
    label: 'ASF container',
    mime: 'video/x-ms-asf',
    offset: 0,
    hex: '3026b2758e66cf11',
    note: 'Windows Media (ASF) container.',
  },
  {
    id: 'matroska',
    label: 'Matroska container',
    mime: 'video/x-matroska',
    offset: 0,
    hex: '1a45dfa3',
    note: 'Matroska or WebM container.',
  },
  {
    id: 'avi',
    label: 'AVI video',
    mime: 'video/x-msvideo',
    offset: 8,
    hex: '41564920',
    note: 'RIFF container holding AVI video.',
  },
  {
    id: 'wav',
    label: 'WAV audio',
    mime: 'audio/wav',
    offset: 8,
    hex: '57415645',
    note: 'RIFF container holding WAVE audio.',
  },
  {
    id: 'ico-raw',
    label: 'Windows icon',
    mime: 'image/x-icon',
    offset: 0,
    hex: '00000200',
    note: 'Windows icon or cursor file.',
  },
]

export interface HeaderMatch {
  /** The signature that matched. */
  signature: MagicSignature
  /** The hex string actually found at the offset. */
  foundHex: string
  /** True when the offset is not zero (a container tag). */
  atOffset: boolean
}

/**
 * Find the first magic signature that matches the given bytes.
 *
 * Returns `null` when nothing is recognised — the UI then says so rather
 * than guessing.
 */
export function matchSignature(bytes: Uint8Array): HeaderMatch | null {
  const hex = toHex(bytes)

  for (const signature of MAGIC_SIGNATURES) {
    const start = signature.offset * 2
    if (start + signature.hex.length > hex.length) continue
    if (hex.slice(start, start + signature.hex.length) === signature.hex) {
      return {
        signature,
        foundHex: signature.hex,
        atOffset: signature.offset !== 0,
      }
    }
  }

  return null
}

export interface TextHeuristics {
  /** True when the bytes look like readable UTF-8 text. */
  isText: boolean
  /** The decoded preview, when the bytes are text. */
  preview: string
  /** Why the bytes were judged to be text. */
  reason: string
}

/**
 * Check whether the bytes look like UTF-8 text and return a preview.
 */
export function detectText(bytes: Uint8Array): TextHeuristics {
  const slice = bytes.subarray(0, 512)
  if (slice.length === 0) {
    return { isText: false, preview: '', reason: 'The file is empty.' }
  }

  let printable = 0
  for (const byte of slice) {
    if (byte === 9 || byte === 10 || byte === 13 || (byte >= 32 && byte <= 126)) printable += 1
  }
  const ratio = printable / slice.length

  const decoded = new TextDecoder('utf-8', { fatal: false }).decode(slice)
  const controlChars = (decoded.match(/[ --]/g) ?? []).length

  if (ratio > 0.9 && controlChars === 0) {
    return {
      isText: true,
      preview: decoded.slice(0, 200),
      reason: 'Most bytes are printable characters, so the file is probably text.',
    }
  }

  return {
    isText: false,
    preview: decoded.slice(0, 120),
    reason: `Only ${Math.round(ratio * 100)} % of the first bytes are printable.`,
  }
}

/** Lower-case hex string for a byte array. */
export function toHex(bytes: Uint8Array): string {
  let out = ''
  for (const byte of bytes) out += byte.toString(16).padStart(2, '0')
  return out
}

/**
 * Render a hex dump of the given bytes.
 *
 * Format follows the classic `xxd` layout:
 *
 * ```
 * 00000000  89 50 4e 47 0d 0a 1a 0a  00 00 00 0d 49 48 44 52  |.PNG........|
 * ```
 */
export function hexDump(bytes: Uint8Array, bytesPerLine = 16): string {
  const lines: string[] = []

  for (let offset = 0; offset < bytes.length; offset += bytesPerLine) {
    const slice = bytes.subarray(offset, offset + bytesPerLine)
    const hex = Array.from(slice, (byte) => byte.toString(16).padStart(2, '0'))
    const left = hex.slice(0, 8).join(' ').padEnd(23, ' ')
    const right = hex.slice(8).join(' ').padEnd(23, ' ')
    const ascii = Array.from(slice, (byte) =>
      byte >= 32 && byte <= 126 ? String.fromCharCode(byte) : '.',
    ).join('')

    lines.push(`${offset.toString(16).padStart(8, '0')}  ${left}  ${right}  |${ascii}|`)
  }

  return lines.join('\n')
}

/** A readable summary of the header, suitable for the result panel. */
export interface HeaderSummary {
  /** The detected format, when one was recognised. */
  detection: HeaderMatch | null
  /** Text heuristics for the bytes. */
  text: TextHeuristics
  /** Number of bytes that were read. */
  byteCount: number
  /** The hex dump of the bytes. */
  dump: string
  /** The first bytes as a hex string. */
  headHex: string
}

/**
 * Inspect a byte array and produce everything the header inspector shows.
 */
export function inspectHeader(bytes: Uint8Array, bytesPerLine = 16): HeaderSummary {
  return {
    detection: matchSignature(bytes),
    text: detectText(bytes),
    byteCount: bytes.length,
    dump: hexDump(bytes, bytesPerLine),
    headHex: toHex(bytes.subarray(0, 16)),
  }
}
