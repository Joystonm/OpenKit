/**
 * Embedded image handling for PDFs.
 *
 * A PDF stores images as XObject streams. This module finds those streams,
 * decodes the common filter chains (Flate, LZW, ASCII85, ASCIIHex, RunLength)
 * and image encodings (raw samples, DCTDecode/JPEG, JPXDecode/JPEG 2000), and
 * turns them into pixels so they can be re-encoded — for grayscale conversion,
 * JPEG re-compression, or export to PNG.
 */

import {
  PDFArray,
  PDFBool,
  PDFContext,
  PDFDict,
  PDFName,
  PDFNumber,
  PDFObject,
  PDFPage,
  PDFRawStream,
  PDFRef,
  PDFStream,
  decodePDFRawStream,
} from 'pdf-lib'

/** A single image XObject found on a page. */
export interface PdfImage {
  ref: PDFRef
  dict: PDFDict
  stream: PDFRawStream
  width: number
  height: number
  bitsPerComponent: number
  colorSpace: PDFObject | undefined
  decode: number[] | undefined
  smaskRef: PDFRef | undefined
  filters: string[]
}

export interface DecodedImage {
  width: number
  height: number
  /** RGBA pixels, 4 bytes per pixel. */
  pixels: Uint8ClampedArray
}

export interface ImageFailure {
  reason: string
}

/** `PDFName.asString()` keeps the leading slash; normalise to the bare name. */
function stripSlash(name: string): string {
  return name.startsWith('/') ? name.slice(1) : name
}

function getFilterNames(dict: PDFDict): string[] {
  const filter = dict.lookup(PDFName.of('Filter'))
  if (filter instanceof PDFName) return [stripSlash(filter.asString())]
  if (filter instanceof PDFArray) {
    const names: string[] = []
    for (let i = 0; i < filter.size(); i++) {
      const entry = filter.lookupMaybe(i, PDFName)
      if (entry) names.push(stripSlash(entry.asString()))
    }
    return names
  }
  return []
}

/** Decode the first `count` filters of a stream. */
function decodeChain(
  context: PDFContext,
  dict: PDFDict,
  raw: Uint8Array,
  filters: string[],
  count: number,
): Uint8Array {
  if (count <= 0) return raw
  const clone = PDFDict.fromMapWithContext(dict.asMap(), context)
  const filterArray = PDFArray.withContext(context)
  for (let i = 0; i < count; i++) filterArray.push(PDFName.of(filters[i]))
  clone.set(PDFName.of('Filter'), filterArray)
  const parms = dict.lookupMaybe(PDFName.of('DecodeParms'), PDFArray)
  if (parms) {
    const parmArray = PDFArray.withContext(context)
    for (let i = 0; i < count; i++) parmArray.push(parms.get(i))
    clone.set(PDFName.of('DecodeParms'), parmArray)
  }
  const decoder = decodePDFRawStream(PDFRawStream.of(clone, raw))
  return decoder.decode()
}

/** Undo PNG / TIFF predictors applied before Flate compression. */
export function undoPredictor(
  data: Uint8Array,
  colors: number,
  bitsPerComponent: number,
  columns: number,
  predictor: number,
): Uint8Array {
  if (predictor < 2) return data

  const bytesPerPixel = Math.max(1, Math.ceil((colors * bitsPerComponent) / 8))
  const rowLength = Math.ceil((columns * colors * bitsPerComponent) / 8)
  const rows = Math.floor(data.length / (rowLength + 1))
  const output = new Uint8Array(rows * rowLength)

  const paeth = (a: number, b: number, c: number): number => {
    const p = a + b - c
    const pa = Math.abs(p - a)
    const pb = Math.abs(p - b)
    const pc = Math.abs(p - c)
    if (pa <= pb && pa <= pc) return a
    if (pb <= pc) return b
    return c
  }

  for (let row = 0; row < rows; row++) {
    const filterType = data[row * (rowLength + 1)]
    const rowStart = row * (rowLength + 1) + 1
    const outStart = row * rowLength
    for (let i = 0; i < rowLength; i++) {
      const raw = data[rowStart + i] ?? 0
      const left = i >= bytesPerPixel ? output[outStart + i - bytesPerPixel] : 0
      const up = row > 0 ? output[outStart - rowLength + i] : 0
      const upLeft = row > 0 && i >= bytesPerPixel ? output[outStart - rowLength + i - bytesPerPixel] : 0
      let value: number
      switch (filterType) {
        case 0:
          value = raw
          break
        case 1:
          value = raw + left
          break
        case 2:
          value = raw + up
          break
        case 3:
          value = raw + ((left + up) >> 1)
          break
        case 4:
          value = raw + paeth(left, up, upLeft)
          break
        default:
          value = raw
      }
      output[outStart + i] = value & 0xff
    }
  }
  return output
}

/** Colour space description used when unpacking raw samples. */
interface ColorSpaceInfo {
  components: number
  kind: 'gray' | 'rgb' | 'cmyk' | 'indexed'
  base?: 'gray' | 'rgb' | 'cmyk'
  /** Number of colour components in each palette entry (indexed spaces only). */
  entrySize?: number
  palette?: Uint8Array
}

function readColorSpace(
  context: PDFContext,
  colorSpace: PDFObject | undefined,
): ColorSpaceInfo | null {
  if (!colorSpace) return { components: 1, kind: 'gray' }

  if (colorSpace instanceof PDFName) {
    const name = stripSlash(colorSpace.asString())
    if (name === 'DeviceGray' || name === 'CalGray' || name === 'G') {
      return { components: 1, kind: 'gray' }
    }
    if (name === 'DeviceRGB' || name === 'CalRGB' || name === 'RGB') {
      return { components: 3, kind: 'rgb' }
    }
    if (name === 'DeviceCMYK' || name === 'CMYK') {
      return { components: 4, kind: 'cmyk' }
    }
    return null
  }

  if (colorSpace instanceof PDFArray) {
    const family = colorSpace.lookupMaybe(0, PDFName)
    if (!family) return null
    const name = stripSlash(family.asString())
    if (name === 'ICCBased') {
      const stream = colorSpace.lookupMaybe(1, PDFStream)
      const count = stream?.dict.lookupMaybe(PDFName.of('N'), PDFNumber)?.asNumber() ?? 3
      if (count === 1) return { components: 1, kind: 'gray' }
      if (count === 3) return { components: 3, kind: 'rgb' }
      if (count === 4) return { components: 4, kind: 'cmyk' }
      return null
    }
    if (name === 'Indexed' || name === 'I') {
      const base = colorSpace.lookup(1)
      const baseInfo = readColorSpace(context, base)
      if (!baseInfo) return null
      // Nested indexed spaces are not allowed in PDF, so give up on them.
      if (baseInfo.kind === 'indexed') return null
      const hival = colorSpace.lookupMaybe(2, PDFNumber)?.asNumber() ?? 0
      const lookup = colorSpace.get(3)
      let palette: Uint8Array | undefined
      if (lookup instanceof PDFStream) {
        const raw = lookup.getContents()
        palette = decodeChain(context, lookup.dict, raw, getFilterNames(lookup.dict), getFilterNames(lookup.dict).length)
      } else if (lookup instanceof PDFObject && 'asBytes' in lookup) {
        palette = (lookup as unknown as { asBytes(): Uint8Array }).asBytes()
      }
      if (!palette) return null
      const entrySize = baseInfo.components
      const needed = (hival + 1) * entrySize
      if (palette.length < needed) return null
      return { components: 1, kind: 'indexed', base: baseInfo.kind, entrySize, palette }
    }
    if (name === 'DeviceN') {
      return null
    }
    return null
  }

  return null
}

/** Convert raw samples into RGBA pixels. */
function samplesToPixels(
  samples: Uint8Array,
  width: number,
  height: number,
  info: ColorSpaceInfo,
  bitsPerComponent: number,
  decode: number[] | undefined,
): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(width * height * 4)
  const pixelCount = width * height

  const scale = bitsPerComponent >= 8 ? 1 : 255 / ((1 << bitsPerComponent) - 1)

  const invert = (component: number): boolean => {
    if (!decode) return false
    const pair = decode.slice(component * 2, component * 2 + 2)
    return pair.length === 2 && pair[0] > pair[1]
  }

  const readSample = (index: number): number => {
    if (bitsPerComponent === 8) return samples[index] ?? 0
    if (bitsPerComponent === 16) return (samples[index * 2] ?? 0) & 0xff
    const perByte = 8 / bitsPerComponent
    const byte = samples[Math.floor(index / perByte)] ?? 0
    const shift = 8 - bitsPerComponent * ((index % perByte) + 1)
    const mask = (1 << bitsPerComponent) - 1
    return (byte >> shift) & mask
  }

  const components = info.components

  for (let pixel = 0; pixel < pixelCount; pixel++) {
    const out = pixel * 4
    if (info.kind === 'indexed') {
      const index = readSample(pixel)
      const palette = info.palette ?? new Uint8Array(0)
      const entrySize = info.entrySize ?? (info.base === 'cmyk' ? 4 : info.base === 'rgb' ? 3 : 1)
      const offset = index * entrySize
      if (info.base === 'rgb') {
        pixels[out] = palette[offset] ?? 0
        pixels[out + 1] = palette[offset + 1] ?? 0
        pixels[out + 2] = palette[offset + 2] ?? 0
      } else if (info.base === 'cmyk') {
        pixels[out] = palette[offset] ?? 0
        pixels[out + 1] = palette[offset + 1] ?? 0
        pixels[out + 2] = palette[offset + 2] ?? 0
      } else {
        const gray = palette[offset] ?? 0
        pixels[out] = gray
        pixels[out + 1] = gray
        pixels[out + 2] = gray
      }
      pixels[out + 3] = 255
      continue
    }

    const base = pixel * components
    let r = 0
    let g = 0
    let b = 0
    if (info.kind === 'gray') {
      r = g = b = readSample(base)
    } else if (info.kind === 'rgb') {
      r = readSample(base)
      g = readSample(base + 1)
      b = readSample(base + 2)
    } else if (info.kind === 'cmyk') {
      const c = readSample(base)
      const m = readSample(base + 1)
      const y = readSample(base + 1 * 2)
      const k = readSample(base + 3)
      r = 255 * (1 - Math.min(1, c / 255 + k / 255))
      g = 255 * (1 - Math.min(1, m / 255 + k / 255))
      b = 255 * (1 - Math.min(1, y / 255 + k / 255))
    }

    if (bitsPerComponent < 8) {
      r *= scale
      g *= scale
      b *= scale
    }
    if (invert(0)) r = 255 - r
    if (invert(1)) g = 255 - g
    if (invert(2)) b = 255 - b

    pixels[out] = r
    pixels[out + 1] = g
    pixels[out + 2] = b
    pixels[out + 3] = 255
  }

  return pixels
}

/** All image XObjects referenced by a page. */
export function collectPageImages(context: PDFContext, page: PDFPage): PdfImage[] {
  const images: PdfImage[] = []
  const resources = page.node.getInheritableAttribute(PDFName.of('Resources'))
  if (!(resources instanceof PDFDict)) return images
  const xObjects = resources.lookupMaybe(PDFName.of('XObject'), PDFDict)
  if (!xObjects) return images

  const seen = new Set<string>()

  const walk = (dict: PDFDict, depth: number) => {
    if (depth > 3) return
    for (const [name, value] of dict.entries()) {
      const resolved = context.lookup(value)
      if (!(resolved instanceof PDFStream)) continue
      const subtype = resolved.dict.lookupMaybe(PDFName.of('Subtype'), PDFName)
      if (subtype && stripSlash(subtype.asString()) === 'Image') {
        const key = `${stripSlash(name.asString())}:${resolved.dict.context.getObjectRef(resolved)?.toString() ?? ''}`
        if (!seen.has(key)) {
          seen.add(key)
          images.push(buildImage(context, resolved))
        }
        continue
      }
      if (subtype && stripSlash(subtype.asString()) === 'Form') {
        const formResources = resolved.dict.lookupMaybe(PDFName.of('Resources'), PDFDict)
        if (formResources) walk(formResources, depth + 1)
      }
    }
  }

  walk(xObjects, 0)
  return images
}

function buildImage(context: PDFContext, stream: PDFStream): PdfImage {
  const dict = stream.dict
  const width = dict.lookupMaybe(PDFName.of('Width'), PDFNumber)?.asNumber() ?? 0
  const height = dict.lookupMaybe(PDFName.of('Height'), PDFNumber)?.asNumber() ?? 0
  const bits = dict.lookupMaybe(PDFName.of('BitsPerComponent'), PDFNumber)?.asNumber() ?? 8
  const colorSpace = dict.lookup(PDFName.of('ColorSpace'))
  const decodeArray = dict.lookupMaybe(PDFName.of('Decode'), PDFArray)
  const decode = decodeArray
    ? Array.from({ length: decodeArray.size() }, (_, i) => decodeArray.lookupMaybe(i, PDFNumber)?.asNumber() ?? 0)
    : undefined
  const smask = dict.lookup(PDFName.of('SMask'))
  const smaskRef = smask instanceof PDFRef ? smask : undefined

  return {
    ref: (context.getObjectRef(stream) ?? PDFRef.of(0, 0)) as PDFRef,
    dict,
    stream: stream as PDFRawStream,
    width,
    height,
    bitsPerComponent: bits,
    colorSpace,
    decode,
    smaskRef,
    filters: getFilterNames(dict),
  }
}

/**
 * Decode an image into RGBA pixels.
 *
 * Returns either the pixels or a human readable reason why the image could
 * not be decoded.
 */
export async function decodeImage(
  context: PDFContext,
  image: PdfImage,
): Promise<DecodedImage | ImageFailure> {
  const filters = image.filters
  const raw = image.stream.getContents()

  const jpegIndex = filters.indexOf('DCTDecode')
  const jpxIndex = filters.indexOf('JPXDecode')

  if (jpxIndex >= 0) {
    return { reason: 'JPEG 2000 (JPXDecode) images are not supported.' }
  }

  let samples: Uint8Array | null = null

  if (jpegIndex >= 0) {
    const prefix = decodeChain(context, image.dict, raw, filters, jpegIndex)
    const pixels = await decodeJpegToPixels(prefix, image.width, image.height)
    if ('reason' in pixels) return pixels
    return { width: image.width, height: image.height, pixels: pixels.pixels }
  }

  try {
    samples = decodeChain(context, image.dict, raw, filters, filters.length)
  } catch {
    return { reason: `Unsupported image filter (${filters.join(', ') || 'none'}).` }
  }

  const info = readColorSpace(context, image.colorSpace)
  if (!info) {
    return { reason: 'Unsupported colour space for this image.' }
  }

  const parmsArray = image.dict.lookupMaybe(PDFName.of('DecodeParms'), PDFArray)
  const parmsDict = image.dict.lookupMaybe(PDFName.of('DecodeParms'), PDFDict)
  const firstParm = parmsArray?.lookupMaybe(0, PDFDict) ?? parmsDict
  const predictor = firstParm?.lookupMaybe(PDFName.of('Predictor'), PDFNumber)?.asNumber() ?? 1
  const colors = info.kind === 'indexed' ? 1 : info.components
  if (predictor >= 2) {
    samples = undoPredictor(samples, colors, image.bitsPerComponent, image.width, predictor)
  }

  const pixels = samplesToPixels(
    samples,
    image.width,
    image.height,
    info,
    image.bitsPerComponent,
    image.decode,
  )
  return { width: image.width, height: image.height, pixels }
}

/** Decode JPEG bytes into RGBA pixels using the browser's image decoder. */
export async function decodeJpegToPixels(
  bytes: Uint8Array,
  width: number,
  height: number,
): Promise<DecodedImage | ImageFailure> {
  if (typeof document === 'undefined') {
    return { reason: 'Image decoding requires a browser canvas.' }
  }
  const blob = new Blob([bytes.slice()], { type: 'image/jpeg' })
  const url = URL.createObjectURL(blob)
  try {
    const image = await loadImageElement(url)
    const canvas = document.createElement('canvas')
    canvas.width = width || image.naturalWidth
    canvas.height = height || image.naturalHeight
    const context = canvas.getContext('2d')
    if (!context) return { reason: 'Could not create a canvas context.' }
    context.drawImage(image, 0, 0)
    const data = context.getImageData(0, 0, canvas.width, canvas.height)
    return { width: canvas.width, height: canvas.height, pixels: data.data }
  } catch {
    return { reason: 'Could not decode the embedded JPEG image.' }
  } finally {
    URL.revokeObjectURL(url)
  }
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('decode failed'))
    image.src = src
  })
}

/** Encode RGBA pixels as a JPEG using the browser's canvas encoder. */
export async function encodeJpeg(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  quality: number,
): Promise<Uint8Array | null> {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) return null
  context.putImageData(new ImageData(new Uint8ClampedArray(pixels), width, height), 0, 0)
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), 'image/jpeg', quality)
  })
  if (!blob) return null
  return new Uint8Array(await blob.arrayBuffer())
}

/** Encode RGBA pixels as a PNG using the browser's canvas encoder. */
export async function encodePng(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
): Promise<Uint8Array | null> {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) return null
  context.putImageData(new ImageData(new Uint8ClampedArray(pixels), width, height), 0, 0)
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), 'image/png')
  })
  if (!blob) return null
  return new Uint8Array(await blob.arrayBuffer())
}

/** Convert RGBA pixels to 8 bit grayscale samples (one byte per pixel). */
export function toGrayscaleSamples(pixels: Uint8ClampedArray): Uint8Array {
  const count = Math.floor(pixels.length / 4)
  const gray = new Uint8Array(count)
  for (let i = 0; i < count; i++) {
    const r = pixels[i * 4]
    const g = pixels[i * 4 + 1]
    const b = pixels[i * 4 + 2]
    gray[i] = Math.round(0.299 * r + 0.587 * g + 0.114 * b)
  }
  return gray
}

/** Convert RGBA pixels to RGB samples (three bytes per pixel). */
export function toRgbSamples(pixels: Uint8ClampedArray): Uint8Array {
  const count = Math.floor(pixels.length / 4)
  const rgb = new Uint8Array(count * 3)
  for (let i = 0; i < count; i++) {
    rgb[i * 3] = pixels[i * 4]
    rgb[i * 3 + 1] = pixels[i * 4 + 1]
    rgb[i * 3 + 2] = pixels[i * 4 + 2]
  }
  return rgb
}

/* -------------------------------------------------------------------------- */
/* Replacing an image                                                         */
/* -------------------------------------------------------------------------- */

/** Keys that describe the pixel format and therefore cannot survive a change. */
const PIXEL_FORMAT_KEYS = [
  'Width',
  'Height',
  'ColorSpace',
  'BitsPerComponent',
  'Filter',
  'Decode',
  'DecodeParms',
  'Length',
  'ImageMask',
  'Mask',
  'Matte',
  'Alternate',
  'OPI',
]

export interface ImageReplacement {
  /** The new, already encoded stream bytes. */
  contents: Uint8Array
  width?: number
  height?: number
  colorSpace?: PDFObject
  bitsPerComponent?: number
  /** The single filter name applied to the new bytes, e.g. `DCTDecode`. */
  filter?: string
  /** Extra dictionary entries. */
  extra?: Record<string, PDFObject>
}

/**
 * Replace an image XObject with new bytes, keeping entries that still apply
 * (notably `/SMask`, the soft mask) and refreshing the pixel format entries.
 */
export function replaceImageObject(
  context: PDFContext,
  image: PdfImage,
  replacement: ImageReplacement,
): void {
  const dict = PDFDict.withContext(context)
  for (const [key, value] of image.dict.entries()) {
    const name = stripSlash(key.asString())
    if (PIXEL_FORMAT_KEYS.includes(name)) continue
    dict.set(key, value)
  }

  dict.set(PDFName.of('Type'), PDFName.of('XObject'))
  dict.set(PDFName.of('Subtype'), PDFName.of('Image'))
  dict.set(PDFName.of('Width'), PDFNumber.of(replacement.width ?? image.width))
  dict.set(PDFName.of('Height'), PDFNumber.of(replacement.height ?? image.height))
  dict.set(
    PDFName.of('ColorSpace'),
    replacement.colorSpace ?? PDFName.of('DeviceRGB'),
  )
  dict.set(
    PDFName.of('BitsPerComponent'),
    PDFNumber.of(replacement.bitsPerComponent ?? 8),
  )
  if (replacement.filter) dict.set(PDFName.of('Filter'), PDFName.of(replacement.filter))

  if (replacement.extra) {
    for (const [key, value] of Object.entries(replacement.extra)) {
      dict.set(PDFName.of(key), value)
    }
  }

  const stream = PDFRawStream.of(dict, replacement.contents)
  context.assign(image.ref, stream)
}

/** True when the image is a 1 bit stencil mask rather than a picture. */
export function isImageMask(image: PdfImage): boolean {
  const value = image.dict.lookupMaybe(PDFName.of('ImageMask'), PDFBool)
  return value?.asBoolean() === true
}

/**
 * Compress bytes with the zlib format that `/FlateDecode` expects.
 *
 * Returns null when the browser has no `CompressionStream`.
 */
export async function deflate(data: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null
  try {
    const stream = new Blob([data.slice()]).stream().pipeThrough(new CompressionStream('deflate'))
    const buffer = await new Response(stream).arrayBuffer()
    return new Uint8Array(buffer)
  } catch {
    return null
  }
}
