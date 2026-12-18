/**
 * A real JPEG EXIF reader.
 *
 * Parses the APP1 "Exif\0\0" segment of a JPEG file and walks the TIFF IFD
 * structure so we can show genuine camera metadata (Make, Model, exposure,
 * GPS …). Nothing is inferred: a field only appears when it was actually
 * present in the file.
 */

export interface ExifField {
  /** Machine-readable key, e.g. `Make`. */
  key: string
  /** Human label shown in the UI. */
  label: string
  /** Formatted value. */
  value: string
}

export interface ExifResult {
  /** True when the file is a JPEG carrying an EXIF APP1 segment. */
  hasExif: boolean
  /** Fields that were found, in display order. */
  fields: ExifField[]
  /** Orientation value 1-8 when present. */
  orientation: number | null
  /** Pixel dimensions taken from the JPEG SOF marker. */
  pixelWidth: number | null
  pixelHeight: number | null
  /** True when the JPEG contains an APP1 segment with the Exif header. */
  hasExifSegment: boolean
  /** Reason the EXIF block could not be read (if any). */
  note: string | null
}

/** Size in bytes of each TIFF field type. */
const TYPE_SIZE: Record<number, number> = {
  1: 1, // BYTE
  2: 1, // ASCII
  3: 2, // SHORT
  4: 4, // LONG
  5: 8, // RATIONAL
  6: 1, // SBYTE
  7: 1, // UNDEFINED
  8: 2, // SSHORT
  9: 4, // SLONG
  10: 8, // SRATIONAL
  11: 4, // FLOAT
  12: 8, // DOUBLE
}

const ORIENTATION_TEXT: Record<number, string> = {
  1: 'Normal',
  2: 'Mirror horizontal',
  3: 'Rotate 180°',
  4: 'Mirror vertical',
  5: 'Mirror horizontal + rotate 270°',
  6: 'Rotate 90° CW',
  7: 'Mirror horizontal + rotate 90°',
  8: 'Rotate 270° CW',
}

interface IfdEntry {
  tag: number
  type: number
  count: number
  /** Raw bytes of the value (inline or from the value offset). */
  value: Uint8Array
  /**
   * Offset of the value relative to the start of the TIFF header.
   *
   * `value.byteOffset` is an offset into the underlying buffer, which is *not*
   * the same thing: the TIFF header does not start at byte zero of the file.
   * Everything read through `reader.view` must use this relative offset.
   */
  dataOffset: number
}

/** Read the JPEG segment table: SOF dimensions and the EXIF APP1 payload. */
function scanJpeg(bytes: Uint8Array): {
  width: number | null
  height: number | null
  exif: Uint8Array | null
  hasExifSegment: boolean
} {
  let width: number | null = null
  let height: number | null = null
  let exif: Uint8Array | null = null
  let hasExifSegment = false

  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return { width, height, exif, hasExifSegment }
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let offset = 2

  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1
      continue
    }
    const marker = bytes[offset + 1]
    // Standalone markers (SOI, TEM, RSTn) have no length field.
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2
      continue
    }
    if (marker === 0xd9) break
    if (offset + 4 > bytes.length) break

    const length = view.getUint16(offset + 2)
    if (length < 2) break
    const payloadStart = offset + 4
    const payloadLength = length - 2

    // SOF0..SOF15 (skipping DHT/JPG/DAC) carry the frame dimensions.
    if (
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc
    ) {
      if (payloadLength >= 5) {
        height = view.getUint16(payloadStart + 1)
        width = view.getUint16(payloadStart + 3)
      }
    }

    if (marker === 0xe1 && payloadLength >= 6) {
      const header = String.fromCharCode(
        bytes[payloadStart],
        bytes[payloadStart + 1],
        bytes[payloadStart + 2],
        bytes[payloadStart + 3],
      )
      if (header === 'Exif') {
        hasExifSegment = true
        exif = bytes.subarray(payloadStart + 6, payloadStart + payloadLength)
      }
    }

    offset = payloadStart + payloadLength
  }

  return { width, height, exif, hasExifSegment }
}

interface TiffReader {
  view: DataView
  little: boolean
  base: number
}

function readU16(reader: TiffReader, offset: number): number {
  return reader.little ? reader.view.getUint16(offset, true) : reader.view.getUint16(offset, false)
}

function readU32(reader: TiffReader, offset: number): number {
  return reader.little ? reader.view.getUint32(offset, true) : reader.view.getUint32(offset, false)
}

function readS32(reader: TiffReader, offset: number): number {
  return reader.little ? reader.view.getInt32(offset, true) : reader.view.getInt32(offset, false)
}

function readS16(reader: TiffReader, offset: number): number {
  return reader.little ? reader.view.getInt16(offset, true) : reader.view.getInt16(offset, false)
}

function readIfd(reader: TiffReader, offset: number): IfdEntry[] {
  const entries: IfdEntry[] = []
  if (offset <= 0 || offset + 2 > reader.view.byteLength) return entries
  const count = readU16(reader, offset)
  if (count > 512) return entries

  for (let i = 0; i < count; i += 1) {
    const entryOffset = offset + 2 + i * 12
    if (entryOffset + 12 > reader.view.byteLength) break
    const tag = readU16(reader, entryOffset)
    const type = readU16(reader, entryOffset + 2)
    const valueCount = readU32(reader, entryOffset + 4)
    const size = TYPE_SIZE[type] ?? 0
    if (!size) continue
    const byteLength = size * valueCount
    let dataOffset = entryOffset + 8
    if (byteLength > 4) {
      dataOffset = reader.base + readU32(reader, entryOffset + 8)
    }
    if (dataOffset < 0 || dataOffset + byteLength > reader.view.byteLength) continue
    const value = new Uint8Array(reader.view.buffer, reader.view.byteOffset + dataOffset, byteLength)
    entries.push({ tag, type, count: valueCount, value, dataOffset })
  }
  return entries
}

function asciiValue(entry: IfdEntry): string {
  let text = ''
  for (let i = 0; i < entry.value.length; i += 1) {
    const code = entry.value[i]
    if (code === 0) break
    text += String.fromCharCode(code)
  }
  return text.trim()
}

function numberValues(entry: IfdEntry, reader: TiffReader): number[] {
  const out: number[] = []
  const step = TYPE_SIZE[entry.type] ?? 1
  for (let i = 0; i < entry.count; i += 1) {
    const o = i * step
    if (o + step > entry.value.length) break
    switch (entry.type) {
      case 3:
        out.push(readU16(reader, entry.dataOffset + o))
        break
      case 4:
        out.push(readU32(reader, entry.dataOffset + o))
        break
      case 8:
        out.push(readS16(reader, entry.dataOffset + o))
        break
      case 9:
        out.push(readS32(reader, entry.dataOffset + o))
        break
      case 5: {
        const numerator = readU32(reader, entry.dataOffset + o)
        const denominator = readU32(reader, entry.dataOffset + o + 4)
        out.push(denominator === 0 ? 0 : numerator / denominator)
        break
      }
      case 10: {
        const numerator = readS32(reader, entry.dataOffset + o)
        const denominator = readS32(reader, entry.dataOffset + o + 4)
        out.push(denominator === 0 ? 0 : numerator / denominator)
        break
      }
      default:
        out.push(entry.value[o])
    }
  }
  return out
}

function rationalText(entry: IfdEntry, reader: TiffReader, unit: string): string {
  const step = TYPE_SIZE[entry.type] ?? 8
  if (entry.value.length < step) return ''
  const numerator = readU32(reader, entry.dataOffset)
  const denominator = readU32(reader, entry.dataOffset + 4)
  if (denominator === 0) return ''
  if (numerator % denominator === 0) return `${numerator / denominator}${unit}`
  const rounded = Math.round((numerator / denominator) * 1000) / 1000
  return `${rounded}${unit}`
}

function gpsCoordinate(
  entry: IfdEntry,
  reader: TiffReader,
  ref: string,
): string | null {
  const values = numberValues(entry, reader)
  if (values.length < 3) return null
  const [deg, min, sec] = values
  const decimal = deg + min / 60 + sec / 3600
  const sign = ref === 'S' || ref === 'W' ? '-' : ''
  return `${sign}${decimal.toFixed(6)}° ${ref}`
}

/** Parse the EXIF payload (the bytes after the `Exif\0\0` header). */
function parseExifPayload(payload: Uint8Array): {
  fields: ExifField[]
  orientation: number | null
  note: string | null
} {
  const fields: ExifField[] = []
  let orientation: number | null = null
  let note: string | null = null

  if (payload.length < 8) {
    return { fields, orientation, note: 'The EXIF block is too short to read.' }
  }

  const byteOrder = String.fromCharCode(payload[0], payload[1])
  if (byteOrder !== 'II' && byteOrder !== 'MM') {
    return { fields, orientation, note: 'Unrecognised TIFF byte order.' }
  }
  const little = byteOrder === 'II'
  const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength)
  const reader: TiffReader = { view, little, base: 0 }

  if (readU16(reader, 2) !== 42) {
    return { fields, orientation, note: 'The EXIF header magic number is missing.' }
  }

  const ifd0Offset = readU32(reader, 4)
  if (ifd0Offset <= 0 || ifd0Offset + 2 > payload.length) {
    return { fields, orientation, note: 'The EXIF image directory offset is invalid.' }
  }

  const ifd0 = readIfd(reader, ifd0Offset)

  let exifIfd: IfdEntry[] = []
  let gpsIfd: IfdEntry[] = []

  for (const entry of ifd0) {
    if (entry.tag === 0x8769) {
      exifIfd = readIfd(reader, readU32(reader, entry.dataOffset))
    } else if (entry.tag === 0x8825) {
      gpsIfd = readIfd(reader, readU32(reader, entry.dataOffset))
    }
  }

  const byTag = (list: IfdEntry[], tag: number) => list.find((e) => e.tag === tag)

  const make = byTag(ifd0, 0x010f)
  if (make) {
    const value = asciiValue(make)
    if (value) fields.push({ key: 'Make', label: 'Camera make', value })
  }

  const model = byTag(ifd0, 0x0110)
  if (model) {
    const value = asciiValue(model)
    if (value) fields.push({ key: 'Model', label: 'Camera model', value })
  }

  const orientationEntry = byTag(ifd0, 0x0112)
  if (orientationEntry) {
    const values = numberValues(orientationEntry, reader)
    const raw = values[0]
    if (raw) {
      orientation = raw
      fields.push({
        key: 'Orientation',
        label: 'Orientation',
        value: `${raw} — ${ORIENTATION_TEXT[raw] ?? 'unknown'}`,
      })
    }
  }

  const dateTime = byTag(ifd0, 0x0132)
  if (dateTime) {
    const value = asciiValue(dateTime)
    if (value) fields.push({ key: 'DateTime', label: 'Date and time', value })
  }

  const software = byTag(ifd0, 0x0131)
  if (software) {
    const value = asciiValue(software)
    if (value) fields.push({ key: 'Software', label: 'Software', value })
  }

  const dateOriginal = byTag(exifIfd, 0x9003)
  if (dateOriginal) {
    const value = asciiValue(dateOriginal)
    if (value) fields.push({ key: 'DateTimeOriginal', label: 'Date taken', value })
  }

  const exposure = byTag(exifIfd, 0x829a)
  if (exposure) {
    const value = rationalText(exposure, reader, ' s')
    if (value) fields.push({ key: 'ExposureTime', label: 'Exposure time', value })
  }

  const fnumber = byTag(exifIfd, 0x829d)
  if (fnumber) {
    const value = rationalText(fnumber, reader, '')
    if (value) fields.push({ key: 'FNumber', label: 'Aperture', value: `f/${value}` })
  }

  const iso = byTag(exifIfd, 0x8827)
  if (iso) {
    const values = numberValues(iso, reader)
    if (values.length) {
      fields.push({
        key: 'ISOSpeedRatings',
        label: 'ISO speed',
        value: values.map((v) => String(v)).join(', '),
      })
    }
  }

  const focal = byTag(exifIfd, 0x920a)
  if (focal) {
    const value = rationalText(focal, reader, ' mm')
    if (value) fields.push({ key: 'FocalLength', label: 'Focal length', value })
  }

  const pixelX = byTag(exifIfd, 0xa002)
  const pixelY = byTag(exifIfd, 0xa003)
  if (pixelX && pixelY) {
    const x = numberValues(pixelX, reader)[0]
    const y = numberValues(pixelY, reader)[0]
    if (x && y) {
      fields.push({
        key: 'PixelXDimension',
        label: 'Stored pixels',
        value: `${x} × ${y}`,
      })
    }
  }

  const latRef = byTag(gpsIfd, 0x0001)
  const lat = byTag(gpsIfd, 0x0002)
  if (latRef && lat) {
    const value = gpsCoordinate(lat, reader, asciiValue(latRef))
    if (value) fields.push({ key: 'GPSLatitude', label: 'GPS latitude', value })
  }

  const lonRef = byTag(gpsIfd, 0x0003)
  const lon = byTag(gpsIfd, 0x0004)
  if (lonRef && lon) {
    const value = gpsCoordinate(lon, reader, asciiValue(lonRef))
    if (value) fields.push({ key: 'GPSLongitude', label: 'GPS longitude', value })
  }

  if (!fields.length && !note) {
    note = 'The EXIF block was found but contained no readable fields.'
  }

  return { fields, orientation, note }
}

/** Read the EXIF metadata of a JPEG file. */
export async function readExif(file: File): Promise<ExifResult> {
  const buffer = await file.arrayBuffer()
  const bytes = new Uint8Array(buffer)
  const { width, height, exif, hasExifSegment } = scanJpeg(bytes)

  const base: ExifResult = {
    hasExif: false,
    fields: [],
    orientation: null,
    pixelWidth: width,
    pixelHeight: height,
    hasExifSegment,
    note: null,
  }

  if (!hasExifSegment || !exif) {
    return {
      ...base,
      note:
        file.type === 'image/jpeg'
          ? 'This JPEG carries no EXIF metadata block.'
          : 'EXIF metadata only exists in JPEG files.',
    }
  }

  const parsed = parseExifPayload(exif)
  return {
    ...base,
    hasExif: parsed.fields.length > 0,
    fields: parsed.fields,
    orientation: parsed.orientation,
    note: parsed.note,
  }
}

/** Does this byte buffer contain a JPEG EXIF APP1 segment? */
export function containsExifSegment(bytes: Uint8Array): boolean {
  return scanJpeg(bytes).hasExifSegment
}
