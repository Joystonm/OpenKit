/**
 * A small ID3v2 tag reader and writer.
 *
 * The reader understands ID3v2.2, 2.3 and 2.4. The writer always produces an
 * ID3v2.4 tag, keeps any frame it does not manage — album art included — and
 * leaves the audio data itself untouched.
 */

/** The tags this tool reads and writes. */
export interface Id3Tags {
  title: string
  artist: string
  album: string
  albumArtist: string
  year: string
  genre: string
  track: string
  comment: string
}

/** What was found in a file. */
export interface Id3Info {
  tags: Id3Tags
  /** The tag version, e.g. `2.4`. */
  version: string
  /** The size of the whole tag in bytes, header included. */
  size: number
  /** Whether the tag carries a picture. */
  artwork: boolean
}

/** One frame as it was found in the file. */
interface RawFrame {
  id: string
  body: Uint8Array
}

/** A parsed tag. */
interface ParsedTag {
  version: number
  /** The size of the whole tag in bytes, header included. */
  size: number
  frames: RawFrame[]
  /** Whether the tag used the unsynchronisation scheme. */
  unsynchronised: boolean
}

/** The text frames the tool manages, and the tag key each one holds. */
const TEXT_FRAMES: { id: string; key: keyof Id3Tags }[] = [
  { id: 'TIT2', key: 'title' },
  { id: 'TPE1', key: 'artist' },
  { id: 'TALB', key: 'album' },
  { id: 'TPE2', key: 'albumArtist' },
  { id: 'TDRC', key: 'year' },
  { id: 'TCON', key: 'genre' },
  { id: 'TRCK', key: 'track' },
]

/** The old year frame, which is replaced when a tag is written. */
const OLD_YEAR_FRAME = 'TYER'

/** How the three character frame names of ID3v2.2 map to the modern ones. */
const LEGACY_FRAME_IDS: Record<string, string> = {
  TT2: 'TIT2',
  TP1: 'TPE1',
  TAL: 'TALB',
  TP2: 'TPE2',
  TP3: 'TPE3',
  TYE: 'TYER',
  TCO: 'TCON',
  TRK: 'TRCK',
  COM: 'COMM',
  PIC: 'APIC',
}

/** An empty set of tags. */
export function emptyTags(): Id3Tags {
  return {
    title: '',
    artist: '',
    album: '',
    albumArtist: '',
    year: '',
    genre: '',
    track: '',
    comment: '',
  }
}

/** Read a sync-safe integer, where each byte uses only its lower seven bits. */
function readSyncSafe(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] ?? 0) << 21) |
    ((bytes[offset + 1] ?? 0) << 14) |
    ((bytes[offset + 2] ?? 0) << 7) |
    (bytes[offset + 3] ?? 0)
  )
}

/** Write a sync-safe integer. */
function writeSyncSafe(value: number): number[] {
  return [
    (value >> 21) & 0x7f,
    (value >> 14) & 0x7f,
    (value >> 7) & 0x7f,
    value & 0x7f,
  ]
}

/** Whether a file starts with an ID3v2 tag. */
export function hasId3(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 10 &&
    bytes[0] === 0x49 &&
    bytes[1] === 0x44 &&
    bytes[2] === 0x33
  )
}

/** Parse the tag at the start of a file, if there is one. */
function parseTag(bytes: Uint8Array): ParsedTag | null {
  if (!hasId3(bytes)) return null

  const version = bytes[3]
  const flags = bytes[5]
  const size = readSyncSafe(bytes, 6)
  const unsynchronised = (flags & 0x80) !== 0
  const hasFooter = (flags & 0x10) !== 0

  const frames: RawFrame[] = []
  const headerLength = version === 2 ? 6 : 10

  let offset = 10
  const end = Math.min(bytes.length, 10 + size)

  while (offset + headerLength <= end) {
    const id = String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3],
    ).replace(/\0/g, '')

    // A zero byte marks the start of the padding.
    if (id.length === 0 || bytes[offset] === 0) break

    let frameSize = 0
    if (version === 2) {
      frameSize =
        ((bytes[offset + 3] ?? 0) << 16) |
        ((bytes[offset + 4] ?? 0) << 8) |
        (bytes[offset + 5] ?? 0)
    } else if (version === 4) {
      frameSize = readSyncSafe(bytes, offset + 4)
    } else {
      frameSize =
        ((bytes[offset + 4] ?? 0) << 24) |
        ((bytes[offset + 5] ?? 0) << 16) |
        ((bytes[offset + 6] ?? 0) << 8) |
        (bytes[offset + 7] ?? 0)
    }

    const bodyStart = offset + headerLength
    const bodyEnd = Math.min(end, bodyStart + frameSize)
    if (bodyEnd <= bodyStart) break

    const body = bytes.slice(bodyStart, bodyEnd)
    frames.push({ id: version === 2 ? (LEGACY_FRAME_IDS[id] ?? id) : id, body })

    offset = bodyStart + frameSize
  }

  return {
    version,
    size: 10 + size + (hasFooter ? 10 : 0),
    frames,
    unsynchronised,
  }
}

/** Decode a text frame body. */
function decodeText(body: Uint8Array): string {
  if (body.length === 0) return ''
  const encoding = body[0]
  const payload = body.slice(1)

  if (encoding === 0x00) {
    let text = ''
    for (let i = 0; i < payload.length; i += 1) text += String.fromCharCode(payload[i])
    return text.replace(/\0+$/, '')
  }

  if (encoding === 0x01) {
    const littleEndian =
      payload.length >= 2 && payload[0] === 0xff && payload[1] === 0xfe
    const bigEndian = payload.length >= 2 && payload[0] === 0xfe && payload[1] === 0xff
    const start = littleEndian || bigEndian ? 2 : 0
    // Without a byte order mark the specification says big endian.
    const little = littleEndian
    let text = ''
    for (let i = start; i + 1 < payload.length; i += 2) {
      const code = little
        ? (payload[i] ?? 0) | ((payload[i + 1] ?? 0) << 8)
        : ((payload[i] ?? 0) << 8) | (payload[i + 1] ?? 0)
      text += String.fromCharCode(code)
    }
    return text.replace(/\0+$/, '')
  }

  if (encoding === 0x02) {
    let text = ''
    for (let i = 0; i + 1 < payload.length; i += 2) {
      text += String.fromCharCode(((payload[i] ?? 0) << 8) | (payload[i + 1] ?? 0))
    }
    return text.replace(/\0+$/, '')
  }

  return new TextDecoder('utf-8').decode(payload).replace(/\0+$/, '')
}

/**
 * Find where the description of a comment frame ends.
 *
 * The description is null terminated, and how many bytes that takes depends
 * on the text encoding.
 */
function descriptionEnd(body: Uint8Array, encoding: number): number {
  const start = 4
  if (encoding === 0x00 || encoding === 0x03) {
    for (let i = start; i < body.length; i += 1) {
      if (body[i] === 0x00) return i + 1
    }
    return body.length
  }
  for (let i = start; i + 1 < body.length; i += 2) {
    if (body[i] === 0x00 && body[i + 1] === 0x00) return i + 2
  }
  return body.length
}

/** Decode the body of a comment frame, which carries a language and a description. */
function decodeComment(body: Uint8Array): string {
  if (body.length < 5) return ''
  const encoding = body[0]
  const start = descriptionEnd(body, encoding)
  return decodeText(Uint8Array.from([encoding, ...body.slice(start)]))
}

/** Encode a text frame body as UTF-8. */
function encodeText(text: string): Uint8Array {
  return Uint8Array.from([0x03, ...new TextEncoder().encode(text)])
}

/** Encode a comment frame body as UTF-8, with an empty description. */
function encodeComment(text: string): Uint8Array {
  return Uint8Array.from([0x03, 0x65, 0x6e, 0x67, 0x00, ...new TextEncoder().encode(text)])
}

/**
 * Read the tags of a file.
 *
 * Returns `null` when the file carries no ID3v2 tag at all.
 */
export function readId3(bytes: Uint8Array): Id3Info | null {
  const parsed = parseTag(bytes)
  if (!parsed) return null

  const tags = emptyTags()
  let artwork = false

  for (const frame of parsed.frames) {
    switch (frame.id) {
      case 'TIT2':
        tags.title = decodeText(frame.body)
        break
      case 'TPE1':
        tags.artist = decodeText(frame.body)
        break
      case 'TALB':
        tags.album = decodeText(frame.body)
        break
      case 'TPE2':
        tags.albumArtist = decodeText(frame.body)
        break
      case 'TDRC':
        if (!tags.year) tags.year = decodeText(frame.body).slice(0, 4)
        break
      case 'TYER':
        if (!tags.year) tags.year = decodeText(frame.body).slice(0, 4)
        break
      case 'TCON':
        tags.genre = decodeText(frame.body)
        break
      case 'TRCK':
        tags.track = decodeText(frame.body)
        break
      case 'COMM':
        tags.comment = decodeComment(frame.body)
        break
      case 'APIC':
        artwork = true
        break
      default:
        break
    }
  }

  return {
    tags,
    version: `2.${parsed.version}`,
    size: parsed.size,
    artwork,
  }
}

/**
 * The number of bytes an ID3v1 tag takes at the end of a file, or 0.
 *
 * ID3v1 is a fixed 128 byte block that starts with the word `TAG`.
 */
export function id3v1Length(bytes: Uint8Array): number {
  if (bytes.length < 128) return 0
  const offset = bytes.length - 128
  if (
    bytes[offset] === 0x54 &&
    bytes[offset + 1] === 0x41 &&
    bytes[offset + 2] === 0x47
  ) {
    return 128
  }
  return 0
}

/**
 * Write a new ID3v2.4 tag onto a file.
 *
 * Only the tags given in `changes` are touched; every other frame — album art
 * among them — is carried over untouched. An empty value removes that frame.
 */
export function writeId3(bytes: Uint8Array, changes: Partial<Id3Tags>): Uint8Array {
  const parsed = parseTag(bytes)
  const audioStart = parsed ? parsed.size : 0
  const v1Length = id3v1Length(bytes)
  const audio = bytes.slice(audioStart, bytes.length - v1Length)

  // Keep the frames the tool does not manage, in the order they were in.
  const managed = new Set(TEXT_FRAMES.map((frame) => frame.id))
  managed.add(OLD_YEAR_FRAME)
  managed.add('COMM')

  const kept: RawFrame[] = []
  for (const frame of parsed?.frames ?? []) {
    if (managed.has(frame.id)) continue
    kept.push(frame)
  }

  const added: RawFrame[] = []
  for (const frame of TEXT_FRAMES) {
    const value = changes[frame.key]
    if (value === undefined) continue
    const text = value.trim()
    if (!text) continue
    added.push({ id: frame.id, body: encodeText(text) })
  }

  if (changes.comment !== undefined) {
    const text = changes.comment.trim()
    if (text) added.push({ id: 'COMM', body: encodeComment(text) })
  }

  const frames = [...kept, ...added]
  const body = buildTagBody(frames)
  const header = Uint8Array.from([
    0x49, 0x44, 0x33, // "ID3"
    0x04, // version 2.4
    0x00, // revision
    0x00, // flags
    ...writeSyncSafe(body.length),
  ])

  const output = new Uint8Array(header.length + body.length + audio.length)
  output.set(header, 0)
  output.set(body, header.length)
  output.set(audio, header.length + body.length)
  return output
}

/** Build the frame section of a tag. */
function buildTagBody(frames: RawFrame[]): Uint8Array {
  const parts: number[] = []
  for (const frame of frames) {
    if (frame.body.length === 0) continue
    const id = frame.id.padEnd(4, ' ').slice(0, 4)
    for (let i = 0; i < 4; i += 1) parts.push(id.charCodeAt(i))
    parts.push(...writeSyncSafe(frame.body.length))
    parts.push(0x00, 0x00)
    for (const byte of frame.body) parts.push(byte)
  }
  return Uint8Array.from(parts)
}

/**
 * Whether a file is an MP3, judged by its extension and its first bytes.
 *
 * The tag editor only writes MP3 files, because putting an ID3 tag in front
 * of any other container would break it.
 */
export function looksLikeMp3(bytes: Uint8Array, name: string): boolean {
  if (name.toLowerCase().endsWith('.mp3')) return true
  if (bytes.length >= 3 && bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
    return true
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) {
    return true
  }
  return false
}
