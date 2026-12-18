/**
 * Container parsing for the wave-two media tools.
 *
 * These functions read the bytes of an audio file and pull out the metadata
 * the container itself holds: RIFF/WAVE chunks, ID3v2 tags and MP4/M4A atoms.
 * Everything is pure byte reading — no network, no decoding.
 */

/* -------------------------------------------------------------------------- */
/*                                 WAV / RIFF                                 */
/* -------------------------------------------------------------------------- */

/** One chunk of a RIFF file. */
export interface RiffChunk {
  /** The four-character chunk id, e.g. `fmt ` or `data`. */
  id: string
  /** Byte offset of the chunk header. */
  offset: number
  /** Size of the chunk payload in bytes, as declared in the header. */
  size: number
  /** Byte offset of the chunk payload. */
  dataOffset: number
}

/** The audio format described by a WAV file's `fmt ` chunk. */
export interface WavFormat {
  /** Format tag: 1 is integer PCM, 3 is IEEE float, 0xFFFE is extensible. */
  formatTag: number
  /** Number of channels. */
  channels: number
  /** Samples per second. */
  sampleRate: number
  /** Average bytes per second. */
  byteRate: number
  /** Bytes per sample frame. */
  blockAlign: number
  /** Bits per sample. */
  bitsPerSample: number
  /** Length of the audio in seconds. */
  durationSeconds: number
  /** Size of the `data` chunk payload in bytes. */
  dataSize: number
  /** Every chunk in the file, in file order. */
  chunks: RiffChunk[]
}

/**
 * List the chunks of a RIFF/WAVE file.
 *
 * Returns an empty list when the bytes are not a RIFF file at all.
 */
export function parseRiffChunks(bytes: Uint8Array): RiffChunk[] {
  const chunks: RiffChunk[] = []
  if (bytes.length < 12) return chunks
  if (readTag(bytes, 0) !== 'RIFF' || readTag(bytes, 8) !== 'WAVE') return chunks

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let offset = 12
  while (offset + 8 <= bytes.length) {
    const id = readTag(bytes, offset)
    const size = view.getUint32(offset + 4, true)
    const dataOffset = offset + 8
    chunks.push({ id, offset, size, dataOffset })
    // Chunks are word-aligned, so an odd size is followed by a pad byte.
    offset = dataOffset + size + (size % 2)
    if (size > bytes.length) break
  }
  return chunks
}

/**
 * Read the format information out of a WAV file.
 *
 * Returns `null` when the bytes are not a RIFF/WAVE file or when the `fmt `
 * chunk is missing.
 */
export function parseWavFormat(bytes: Uint8Array): WavFormat | null {
  const chunks = parseRiffChunks(bytes)
  if (chunks.length === 0) return null
  const fmt = chunks.find((chunk) => chunk.id === 'fmt ')
  if (!fmt || fmt.dataOffset + 16 > bytes.length) return null

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const formatTag = view.getUint16(fmt.dataOffset, true)
  const channels = view.getUint16(fmt.dataOffset + 2, true)
  const sampleRate = view.getUint32(fmt.dataOffset + 4, true)
  const byteRate = view.getUint32(fmt.dataOffset + 8, true)
  const blockAlign = view.getUint16(fmt.dataOffset + 12, true)
  const bitsPerSample = view.getUint16(fmt.dataOffset + 14, true)

  const data = chunks.find((chunk) => chunk.id === 'data')
  const dataSize = data
    ? Math.min(data.size, Math.max(0, bytes.length - data.dataOffset))
    : 0
  const durationSeconds = byteRate > 0 ? dataSize / byteRate : 0

  return {
    formatTag,
    channels,
    sampleRate,
    byteRate,
    blockAlign,
    bitsPerSample,
    durationSeconds,
    dataSize,
    chunks,
  }
}

/**
 * Read the text chunks of a WAV file's `LIST`/`INFO` list.
 *
 * The `INFO` list holds the older RIFF tags: `INAM` (title), `IART`
 * (artist), `IPRD` (album), `ICRD` (year) and `IGNR` (genre).
 */
export function parseRiffInfo(bytes: Uint8Array): Record<string, string> {
  const result: Record<string, string> = {}
  for (const chunk of parseRiffChunks(bytes)) {
    if (chunk.id !== 'LIST') continue
    if (chunk.dataOffset + 4 > bytes.length) continue
    if (readTag(bytes, chunk.dataOffset) !== 'INFO') continue

    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    let offset = chunk.dataOffset + 4
    const end = Math.min(chunk.dataOffset + chunk.size, bytes.length)
    while (offset + 8 <= end) {
      const id = readTag(bytes, offset)
      const size = view.getUint32(offset + 4, true)
      const dataOffset = offset + 8
      if (dataOffset + size > bytes.length) break
      const value = decodeText(bytes.subarray(dataOffset, dataOffset + size)).trim()
      if (id.trim() && value) result[id.trim()] = value
      offset = dataOffset + size + (size % 2)
    }
  }
  return result
}

/* -------------------------------------------------------------------------- */
/*                                   ID3v2                                    */
/* -------------------------------------------------------------------------- */

/** The standard ID3v2 text fields this tool understands. */
export interface Id3Tags {
  title?: string
  artist?: string
  album?: string
  year?: string
  genre?: string
  comment?: string
  track?: string
}

/** Maps ID3v2 frame ids onto the fields above. */
const ID3_FRAME_MAP: Record<string, keyof Id3Tags> = {
  TIT2: 'title',
  TPE1: 'artist',
  TALB: 'album',
  TYER: 'year',
  TDRC: 'year',
  TCON: 'genre',
  COMM: 'comment',
  TRCK: 'track',
}

/**
 * Read an ID3v2 tag from the start of a file.
 *
 * Returns an empty object when there is no ID3v2 header. Both ID3v2.3 and
 * ID3v2.4 frame sizes are understood; ID3v2.2 three-letter frame ids are
 * mapped onto their modern equivalents.
 */
export function parseId3v2(bytes: Uint8Array): Id3Tags {
  const tags: Id3Tags = {}
  if (bytes.length < 10) return tags
  if (!hasTag(bytes, 0, 'ID3')) return tags

  const majorVersion = bytes[3]
  const flags = bytes[5]
  // The tag size is stored as four 7-bit "syncsafe" bytes.
  const tagSize =
    (bytes[6] & 0x7f) * 0x200000 +
    (bytes[7] & 0x7f) * 0x4000 +
    (bytes[8] & 0x7f) * 0x80 +
    (bytes[9] & 0x7f)

  let offset = 10
  // A global unsynchronisation flag means every 0xFF 0x00 pair in the tag
  // has to be undone before the frames make sense.
  const unsynchronised = (flags & 0x80) !== 0
  const hasFooter = (flags & 0x10) !== 0
  const end = Math.min(bytes.length, 10 + tagSize + (hasFooter ? 10 : 0))

  const idLength = majorVersion <= 2 ? 3 : 4
  const headerLength = majorVersion <= 2 ? 6 : 10

  while (offset + headerLength <= end) {
    const id = readTag(bytes, offset).slice(0, idLength)
    if (!/^[A-Z0-9]+$/.test(id)) break

    let size: number
    if (majorVersion <= 2) {
      size = (bytes[offset + 3] << 16) | (bytes[offset + 4] << 8) | bytes[offset + 5]
    } else if (majorVersion === 3) {
      size = readUint32(bytes, offset + 4)
    } else {
      size =
        (bytes[offset + 4] & 0x7f) * 0x200000 +
        (bytes[offset + 5] & 0x7f) * 0x4000 +
        (bytes[offset + 6] & 0x7f) * 0x80 +
        (bytes[offset + 7] & 0x7f)
    }
    if (size <= 0) break

    const dataOffset = offset + headerLength
    if (dataOffset + size > bytes.length) break

    const raw = bytes.subarray(dataOffset, dataOffset + size)
    const payload = unsynchronised ? removeUnsynchronisation(raw) : raw
    const field = ID3_FRAME_MAP[id]
    if (field && !tags[field]) {
      const value = decodeId3Text(payload)
      if (value) tags[field] = value
    }

    offset = dataOffset + size
  }

  return tags
}

/**
 * Read an ID3v1 tag from the last 128 bytes of a file.
 *
 * ID3v1 is a fixed-size trailer, so it is easy to find — but it only holds
 * a handful of fields and everything is limited to 30 characters.
 */
export function parseId3v1(bytes: Uint8Array): Id3Tags {
  const tags: Id3Tags = {}
  if (bytes.length < 128) return tags
  const start = bytes.length - 128
  if (!hasTag(bytes, start, 'TAG')) return tags

  const read = (from: number, length: number) =>
    decodeText(bytes.subarray(start + from, start + from + length)).trim()

  tags.title = read(3, 30) || undefined
  tags.artist = read(33, 30) || undefined
  tags.album = read(63, 30) || undefined
  tags.year = read(93, 4) || undefined
  const comment = read(97, 30)
  if (comment) tags.comment = comment
  const genreByte = bytes[start + 127]
  const genre = ID3V1_GENRES[genreByte]
  if (genre) tags.genre = genre
  return tags
}

/** The ID3v1 genre table. */
const ID3V1_GENRES = [
  'Blues', 'Classic Rock', 'Country', 'Dance', 'Disco', 'Funk', 'Grunge', 'Hip-Hop',
  'Jazz', 'Metal', 'New Age', 'Oldies', 'Other', 'Pop', 'R&B', 'Rap', 'Reggae', 'Rock',
  'Techno', 'Industrial', 'Alternative', 'Ska', 'Death Metal', 'Pranks', 'Soundtrack',
  'Euro-Techno', 'Ambient', 'Trip-Hop', 'Vocal', 'Jazz+Funk', 'Fusion', 'Trance',
  'Classical', 'Instrumental', 'Acid', 'House', 'Game', 'Sound Clip', 'Gospel', 'Noise',
  'AlternRock', 'Bass', 'Soul', 'Punk', 'Space', 'Meditative', 'Instrumental Pop',
  'Instrumental Rock', 'Ethnic', 'Gothic', 'Darkwave', 'Techno-Industrial', 'Electronic',
  'Pop-Folk', 'Eurodance', 'Dream', 'Southern Rock', 'Comedy', 'Cult', 'Gangsta',
  'Top 40', 'Christian Rap', 'Pop/Funk', 'Jungle', 'Native American', 'Cabaret',
  'New Wave', 'Psychadelic', 'Rave', 'Showtunes', 'Trailer', 'Lo-Fi', 'Tribal',
  'Acid Punk', 'Acid Jazz', 'Polka', 'Retro', 'Musical', 'Rock & Roll', 'Hard Rock',
]

/**
 * Decode the text payload of an ID3v2 frame.
 *
 * The first byte of the payload is the text encoding: 0 is ISO-8859-1,
 * 1 is UTF-16 with a byte-order mark, 2 is UTF-16BE and 3 is UTF-8.
 */
export function decodeId3Text(payload: Uint8Array): string {
  if (payload.length === 0) return ''
  const encoding = payload[0]
  const body = payload.subarray(1)
  let text: string
  switch (encoding) {
    case 0:
      text = decodeText(body)
      break
    case 1:
      text = decodeUtf16WithBom(body)
      break
    case 2:
      text = decodeUtf16(body, true)
      break
    case 3:
      text = new TextDecoder('utf-8').decode(body)
      break
    default:
      text = decodeText(body)
  }
  // ID3 separates multiple values with a null byte.
  const first = text.split('\u0000')[0] ?? ''
  return first.trim()
}

/**
 * Undo ID3v2 unsynchronisation: every `0xFF 0x00` becomes `0xFF` again.
 */
export function removeUnsynchronisation(payload: Uint8Array): Uint8Array {
  const out = new Uint8Array(payload.length)
  let length = 0
  for (let i = 0; i < payload.length; i += 1) {
    out[length] = payload[i]
    length += 1
    if (payload[i] === 0xff && payload[i + 1] === 0x00) i += 1
  }
  return out.subarray(0, length)
}

/* -------------------------------------------------------------------------- */
/*                                MP4 / M4A                                   */
/* -------------------------------------------------------------------------- */

/** One atom (box) of an MP4 file. */
export interface Mp4Atom {
  /** The four-character type, e.g. `moov` or `ilst`. */
  type: string
  /** Byte offset of the atom header. */
  offset: number
  /** Total size of the atom including its header. */
  size: number
  /** Byte offset of the atom payload. */
  dataOffset: number
  /** The atoms directly inside this one. */
  children: Mp4Atom[]
}

/** The atoms of an MP4 file that hold its metadata. */
export interface Mp4Metadata {
  /** The `ftyp` major brand, e.g. `M4A ` or `isom`. */
  brand?: string
  /** The duration in seconds, taken from the `mvhd` atom. */
  durationSeconds?: number
  /** The timescale of the `mvhd` atom. */
  timescale?: number
  /** Text metadata found in the `ilst` atom. */
  tags: Record<string, string>
  /** Every atom in the file, in file order. */
  atoms: Mp4Atom[]
}

/**
 * Parse the atom tree of an MP4/M4A file.
 *
 * Only the container atoms are descended into, which keeps the tree small
 * enough to walk quickly even for a large file.
 */
export function parseMp4Atoms(bytes: Uint8Array): Mp4Atom[] {
  return parseAtomRange(bytes, 0, bytes.length)
}

/** The atom types whose payload is itself a list of atoms. */
const CONTAINER_ATOMS = new Set([
  'moov', 'trak', 'mdia', 'minf', 'stbl', 'udta', 'ilst', 'moof', 'traf',
])

function parseAtomRange(bytes: Uint8Array, start: number, end: number): Mp4Atom[] {
  const atoms: Mp4Atom[] = []
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let offset = start
  while (offset + 8 <= end) {
    let size = view.getUint32(offset)
    const type = readTag(bytes, offset + 4)
    let headerSize = 8
    if (size === 1) {
      // A 64-bit size follows the type.
      if (offset + 16 > end) break
      size = view.getUint32(offset + 8) * 0x100000000 + view.getUint32(offset + 12)
      headerSize = 16
    } else if (size === 0) {
      size = end - offset
    }
    if (size < headerSize || offset + size > end) break
    const dataOffset = offset + headerSize
    const atom: Mp4Atom = { type, offset, size, dataOffset, children: [] }
    if (CONTAINER_ATOMS.has(type)) {
      atom.children = parseAtomRange(bytes, dataOffset, offset + size)
    }
    atoms.push(atom)
    offset += size
  }
  return atoms
}

/**
 * Find the first descendant atom of a given type.
 */
export function findAtom(atoms: Mp4Atom[], type: string): Mp4Atom | null {
  for (const atom of atoms) {
    if (atom.type === type) return atom
    const found = findAtom(atom.children, type)
    if (found) return found
  }
  return null
}

/**
 * Read the metadata out of an MP4/M4A file.
 *
 * The `ilst` atom holds the iTunes-style text tags; `mvhd` holds the movie
 * header with the duration and timescale.
 */
export function parseMp4Metadata(bytes: Uint8Array): Mp4Metadata {
  const atoms = parseMp4Atoms(bytes)
  const metadata: Mp4Metadata = { tags: {}, atoms }

  const ftyp = atoms.find((atom) => atom.type === 'ftyp')
  if (ftyp && ftyp.dataOffset + 4 <= bytes.length) {
    metadata.brand = readTag(bytes, ftyp.dataOffset).trim()
  }

  const mvhd = findAtom(atoms, 'mvhd')
  if (mvhd && mvhd.dataOffset + 20 <= bytes.length) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    const version = bytes[mvhd.dataOffset]
    if (version === 1) {
      const timescale = view.getUint32(mvhd.dataOffset + 20)
      const duration = Number(view.getBigUint64(mvhd.dataOffset + 24))
      metadata.timescale = timescale
      metadata.durationSeconds = timescale > 0 ? duration / timescale : undefined
    } else {
      const timescale = view.getUint32(mvhd.dataOffset + 12)
      const duration = view.getUint32(mvhd.dataOffset + 16)
      metadata.timescale = timescale
      metadata.durationSeconds = timescale > 0 ? duration / timescale : undefined
    }
  }

  const ilst = findAtom(atoms, 'ilst')
  if (ilst) {
    for (const item of ilst.children) {
      const key = ilstItemKey(item.type)
      if (!key) continue
      const value = readIlstValue(bytes, item)
      if (value) metadata.tags[key] = value
    }
  }

  return metadata
}

/** Maps `ilst` item types onto readable field names. */
const ILST_KEYS: Record<string, string> = {
  '©nam': 'title',
  '©ART': 'artist',
  '©alb': 'album',
  '©day': 'year',
  '©gen': 'genre',
  '©cmt': 'comment',
  '©wrt': 'composer',
  aART: 'albumArtist',
  trkn: 'track',
}

/** The readable name of an `ilst` item, or `null` when it is not a text tag. */
export function ilstItemKey(type: string): string | null {
  return ILST_KEYS[type] ?? null
}

/**
 * Read the value of an `ilst` item.
 *
 * Each item holds a `data` atom whose payload is a length, a type flag and
 * the bytes of the value itself.
 */
export function readIlstValue(bytes: Uint8Array, item: Mp4Atom): string {
  for (const child of item.children) {
    if (child.type !== 'data') continue
    if (child.dataOffset + 8 > bytes.length) continue
    // The `data` payload is a version/flags word, a locale, then the value.
    const valueStart = child.dataOffset + 8
    const valueLength = Math.min(child.size - 8, bytes.length - valueStart)
    if (valueLength <= 0) continue
    const raw = bytes.subarray(valueStart, valueStart + valueLength)
    const text = decodeText(raw).replace(/\u0000/g, '').trim()
    if (text) return text
  }
  return ''
}

/* -------------------------------------------------------------------------- */
/*                                  Utilities                                 */
/* -------------------------------------------------------------------------- */

/** Read a four-character ASCII tag from a byte array. */
export function readTag(bytes: Uint8Array, offset: number): string {
  if (offset < 0 || offset + 4 > bytes.length) return ''
  return String.fromCharCode(
    bytes[offset],
    bytes[offset + 1],
    bytes[offset + 2],
    bytes[offset + 3],
  )
}

/**
 * Whether the bytes at an offset start with the given ASCII text.
 *
 * `readTag` always reads four characters, so three-character markers such
 * as `ID3` and `TAG` have to be compared with this instead.
 */
export function hasTag(bytes: Uint8Array, offset: number, tag: string): boolean {
  if (offset < 0 || offset + tag.length > bytes.length) return false
  for (let i = 0; i < tag.length; i += 1) {
    if (bytes[offset + i] !== tag.charCodeAt(i)) return false
  }
  return true
}

/** Read a big-endian unsigned 32-bit integer. */
export function readUint32(bytes: Uint8Array, offset: number): number {
  if (offset + 4 > bytes.length) return 0
  return (
    bytes[offset] * 0x1000000 +
    (bytes[offset + 1] << 16) +
    (bytes[offset + 2] << 8) +
    bytes[offset + 3]
  )
}

/** Decode bytes as Latin-1 text. */
export function decodeText(bytes: Uint8Array): string {
  let out = ''
  for (let i = 0; i < bytes.length; i += 1) out += String.fromCharCode(bytes[i])
  return out
}

/** Decode UTF-16 bytes, honouring a leading byte-order mark when present. */
export function decodeUtf16WithBom(bytes: Uint8Array): string {
  if (bytes.length >= 2) {
    if (bytes[0] === 0xff && bytes[1] === 0xfe) return decodeUtf16(bytes.subarray(2), false)
    if (bytes[0] === 0xfe && bytes[1] === 0xff) return decodeUtf16(bytes.subarray(2), true)
  }
  return decodeUtf16(bytes, false)
}

/** Decode UTF-16 bytes as UTF-16LE or UTF-16BE. */
export function decodeUtf16(bytes: Uint8Array, bigEndian: boolean): string {
  const usable = bytes.length - (bytes.length % 2)
  const units = new Uint16Array(usable / 2)
  for (let i = 0; i < units.length; i += 1) {
    const low = bytes[i * 2]
    const high = bytes[i * 2 + 1]
    units[i] = bigEndian ? (low << 8) | high : low | (high << 8)
  }
  // The code units are already in the right order, so a little-endian
  // decoder reads them back exactly as they were.
  return new TextDecoder('utf-16le').decode(units)
}

/**
 * Identify the container of an audio file from its first bytes.
 *
 * Returns `null` when the header is not recognised.
 */
export function sniffAudioContainer(bytes: Uint8Array): string | null {
  if (bytes.length < 4) return null
  if (readTag(bytes, 0) === 'RIFF') {
    return readTag(bytes, 8) === 'WAVE' ? 'WAV (RIFF/WAVE)' : 'RIFF'
  }
  if (readTag(bytes, 0) === 'FORM') {
    return readTag(bytes, 8) === 'AIFF' ? 'AIFF' : 'IFF'
  }
  if (hasTag(bytes, 0, 'ID3')) return 'MP3 (ID3v2)'
  if (readTag(bytes, 4) === 'ftyp') {
    const brand = readTag(bytes, 8).trim()
    return brand ? `MP4/M4A (${brand})` : 'MP4/M4A'
  }
  if (readTag(bytes, 0) === 'OggS') return 'Ogg (Vorbis/Opus)'
  if (readTag(bytes, 0) === 'fLaC') return 'FLAC'
  if (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) return 'MP3'
  return null
}
