// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { PDFDocument, PDFName, PDFNumber } from 'pdf-lib'
import { deflateSync } from 'node:zlib'
import {
  collectPageImages,
  decodeImage,
  deflate,
  isImageMask,
  replaceImageObject,
  toGrayscaleSamples,
} from './lib/images'

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (let i = 0; i < bytes.length; i += 1) {
    crc ^= bytes[i]
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = new TextEncoder().encode(type)
  const body = new Uint8Array(typeBytes.length + data.length)
  body.set(typeBytes, 0)
  body.set(data, typeBytes.length)
  const crc = crc32(body)
  const out = new Uint8Array(4 + body.length + 4)
  new DataView(out.buffer).setUint32(0, data.length)
  out.set(body, 4)
  new DataView(out.buffer).setUint32(4 + body.length, crc)
  return out
}

function makePng(pixels: [number, number, number][]): Uint8Array {
  const width = pixels.length
  const height = 1
  const ihdr = new Uint8Array(13)
  const view = new DataView(ihdr.buffer)
  view.setUint32(0, width)
  view.setUint32(4, height)
  ihdr[8] = 8
  ihdr[9] = 2
  const raw = new Uint8Array(height * (1 + width * 3))
  for (let i = 0; i < pixels.length; i += 1) {
    raw[1 + i * 3] = pixels[i][0]
    raw[1 + i * 3 + 1] = pixels[i][1]
    raw[1 + i * 3 + 2] = pixels[i][2]
  }
  const idat = new Uint8Array(deflateSync(Buffer.from(raw)))
  const parts = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', new Uint8Array(0)),
  ]
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

const PIXELS: [number, number, number][] = [
  [255, 0, 0],
  [0, 255, 0],
  [0, 0, 255],
  [255, 255, 255],
]

describe('grayscale image pipeline', () => {
  it('turns an embedded RGB image into a gray one', async () => {
    const png = makePng(PIXELS)
    const doc = await PDFDocument.create()
    const image = await doc.embedPng(png)
    const page = doc.addPage([300, 400])
    page.drawImage(image, { x: 10, y: 10, width: 100, height: 100 })
    const bytes = await doc.save()

    const loaded = await PDFDocument.load(bytes)
    const images = collectPageImages(loaded.context, loaded.getPage(0))
    expect(images).toHaveLength(1)
    expect(isImageMask(images[0])).toBe(false)

    const decoded = await decodeImage(loaded.context, images[0])
    if ('reason' in decoded) throw new Error(decoded.reason)
    expect(decoded.width).toBe(4)
    expect(decoded.height).toBe(1)
    expect(decoded.pixels[0]).toBe(255)
    expect(decoded.pixels[1]).toBe(0)
    expect(decoded.pixels[2]).toBe(0)

    const gray = toGrayscaleSamples(decoded.pixels)
    expect(Array.from(gray)).toEqual([76, 150, 29, 255])

    const compressed = await deflate(gray)
    expect(compressed).not.toBeNull()

    replaceImageObject(loaded.context, images[0], {
      contents: compressed as Uint8Array,
      colorSpace: PDFName.of('DeviceGray'),
      bitsPerComponent: 8,
      filter: 'FlateDecode',
    })

    const out = await loaded.save()
    const reloaded = await PDFDocument.load(out)
    const again = collectPageImages(reloaded.context, reloaded.getPage(0))
    expect(again).toHaveLength(1)

    const colorSpace = again[0].dict.lookup(PDFName.of('ColorSpace'))
    expect(colorSpace).toBeInstanceOf(PDFName)
    expect((colorSpace as PDFName).asString()).toBe('/DeviceGray')
    expect(again[0].dict.lookupMaybe(PDFName.of('BitsPerComponent'), PDFNumber)?.asNumber()).toBe(8)

    const grayPixels = await decodeImage(reloaded.context, again[0])
    if ('reason' in grayPixels) throw new Error(grayPixels.reason)
    expect(Array.from(grayPixels.pixels.filter((_, index) => index % 4 === 0))).toEqual([
      76, 150, 29, 255,
    ])
  })

  it('keeps the page intact after the image was replaced', async () => {
    const png = makePng(PIXELS)
    const doc = await PDFDocument.create()
    const image = await doc.embedPng(png)
    const page = doc.addPage([300, 400])
    page.drawImage(image, { x: 10, y: 10, width: 100, height: 100 })
    const bytes = await doc.save()

    const loaded = await PDFDocument.load(bytes)
    const images = collectPageImages(loaded.context, loaded.getPage(0))
    const decoded = await decodeImage(loaded.context, images[0])
    if ('reason' in decoded) throw new Error(decoded.reason)
    const compressed = await deflate(toGrayscaleSamples(decoded.pixels))
    replaceImageObject(loaded.context, images[0], {
      contents: compressed as Uint8Array,
      colorSpace: PDFName.of('DeviceGray'),
      bitsPerComponent: 8,
      filter: 'FlateDecode',
    })

    const out = await loaded.save()
    const reloaded = await PDFDocument.load(out)
    expect(reloaded.getPageCount()).toBe(1)
    expect(reloaded.getPage(0).getWidth()).toBe(300)
  })
})
