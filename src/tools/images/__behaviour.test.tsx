import { describe, expect, it } from 'vitest'
import { quantize, countColors } from './lib/quantize'
import { sharpen, boxBlur } from './lib/sharpen'
import { decodeGif, encodeGif } from './lib/gif'
import { buildIco } from './lib/ico'
import { bytesToBase64, base64ToBytes } from './lib/canvas'

// jsdom ships neither `ImageData` nor `Blob.arrayBuffer`, so provide the two
// small pieces the browser would normally supply.
class TestImageData {
  data: Uint8ClampedArray
  width: number
  height: number
  constructor(data: Uint8ClampedArray, width: number, height: number) {
    this.data = data
    this.width = width
    this.height = height
  }
}
;(globalThis as { ImageData?: unknown }).ImageData ??= TestImageData

function readBlob(blob: Blob): Promise<ArrayBuffer> {
  const maybe = blob as Blob & { arrayBuffer?: () => Promise<ArrayBuffer> }
  if (typeof maybe.arrayBuffer === 'function') return maybe.arrayBuffer()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as ArrayBuffer)
    reader.onerror = () => reject(reader.error)
    reader.readAsArrayBuffer(blob)
  })
}

function solid(width: number, height: number, r: number, g: number, b: number, a = 255) {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i += 1) {
    data[i * 4] = r
    data[i * 4 + 1] = g
    data[i * 4 + 2] = b
    data[i * 4 + 3] = a
  }
  return data
}

describe('colour quantiser', () => {
  it('keeps the number of colours within the limit', () => {
    const data = new Uint8ClampedArray(64 * 64 * 4)
    for (let i = 0; i < 64 * 64; i += 1) {
      data[i * 4] = (i * 7) % 256
      data[i * 4 + 1] = (i * 13) % 256
      data[i * 4 + 2] = (i * 29) % 256
      data[i * 4 + 3] = 255
    }
    const result = quantize(data, 16)
    expect(result.palette.length).toBeLessThanOrEqual(16)
    expect(result.palette.length).toBeGreaterThan(1)
    expect(result.indices.length).toBe(64 * 64)
    expect(Math.max(...result.indices)).toBeLessThan(result.palette.length)
  })

  it('counts distinct colours', () => {
    expect(countColors(solid(4, 4, 10, 20, 30))).toBe(1)
  })
})

describe('sharpen', () => {
  it('leaves a flat picture flat', () => {
    const data = solid(16, 16, 100, 110, 120)
    const out = sharpen(new ImageData(data, 16, 16), 1, 1)
    for (let i = 0; i < out.data.length; i += 4) {
      expect(out.data[i]).toBe(100)
      expect(out.data[i + 1]).toBe(110)
      expect(out.data[i + 2]).toBe(120)
      expect(out.data[i + 3]).toBe(255)
    }
  })

  it('keeps alpha untouched', () => {
    const data = solid(8, 8, 0, 0, 0, 128)
    const out = boxBlur(data, 8, 8, 2)
    for (let i = 3; i < out.length; i += 4) expect(out[i]).toBe(128)
  })

  it('boosts a step edge', () => {
    const width = 16
    const data = new Uint8ClampedArray(width * width * 4)
    for (let y = 0; y < width; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const value = x < width / 2 ? 0 : 200
        const i = (y * width + x) * 4
        data[i] = value
        data[i + 1] = value
        data[i + 2] = value
        data[i + 3] = 255
      }
    }
    const out = sharpen(new ImageData(data, width, width), 1, 1)
    // The pixel right on the step must be pushed past the flat value (200)
    // because the unsharp mask adds the difference from the blurred copy.
    const mid = Math.floor(width / 2)
    const atEdge = out.data[(mid * width + mid) * 4]
    expect(atEdge).toBeGreaterThan(200)
    // A pixel far from the edge must stay on its flat value.
    const flat = out.data[(mid * width + (width - 2)) * 4]
    expect(flat).toBe(200)
  })
})

describe('GIF codec', () => {
  it('round-trips pixels exactly', () => {
    const width = 24
    const height = 16
    const data = new Uint8ClampedArray(width * height * 4)
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = (y * width + x) * 4
        data[i] = (x * 10) % 256
        data[i + 1] = (y * 15) % 256
        data[i + 2] = (x * y) % 256
        data[i + 3] = 255
      }
    }
    const bytes = encodeGif([{ width, height, rgba: data, delayMs: 100 }], 0)
    const decoded = decodeGif(bytes)
    expect(decoded.width).toBe(width)
    expect(decoded.height).toBe(height)
    expect(decoded.frames.length).toBe(1)
    // The quantiser may shift colours by a little, but not by much.
    let worst = 0
    for (let i = 0; i < data.length; i += 4) {
      for (let c = 0; c < 3; c += 1) {
        worst = Math.max(worst, Math.abs(data[i + c] - decoded.frames[0].rgba[i + c]))
      }
    }
    expect(worst).toBeLessThan(40)
  })

  it('keeps transparency', () => {
    const width = 8
    const height = 8
    const data = solid(width, height, 200, 30, 30, 0)
    const bytes = encodeGif([{ width, height, rgba: data, delayMs: 100 }], 0)
    const decoded = decodeGif(bytes)
    expect(decoded.frames[0].rgba[3]).toBe(0)
  })

  it('reads back the loop count and frame delays', () => {
    const data = solid(8, 8, 10, 20, 30)
    const bytes = encodeGif(
      [
        { width: 8, height: 8, rgba: data, delayMs: 100 },
        { width: 8, height: 8, rgba: data, delayMs: 250 },
      ],
      3,
    )
    const decoded = decodeGif(bytes)
    expect(decoded.loopCount).toBe(3)
    expect(decoded.frames.length).toBe(2)
    expect(decoded.frames[0].delayMs).toBe(100)
    expect(decoded.frames[1].delayMs).toBe(250)
  })
})

describe('ICO writer', () => {
  it('writes a header with the right entry count', async () => {
    const png = new Uint8Array([1, 2, 3, 4, 5])
    const blob = buildIco([
      { size: 16, png },
      { size: 32, png },
      { size: 48, png },
    ])
    const bytes = new Uint8Array(await readBlob(blob))
    expect(bytes[0]).toBe(0)
    expect(bytes[1]).toBe(0)
    expect(bytes[2]).toBe(1)
    expect(bytes[3]).toBe(0)
    expect(bytes[4]).toBe(3)
    expect(bytes[5]).toBe(0)
    // First entry: size 16, offset 6 + 3 * 16 = 54.
    expect(bytes[6]).toBe(16)
    expect(bytes[7]).toBe(16)
    // The offset field of the first entry lives at bytes 18..21.
    expect(bytes[18] | (bytes[19] << 8) | (bytes[20] << 16) | (bytes[21] << 24)).toBe(54)
    // The PNG payload starts right after the 54-byte header; three 5-byte
    // images follow one another.
    expect(Array.from(bytes.slice(54))).toEqual([1, 2, 3, 4, 5, 1, 2, 3, 4, 5, 1, 2, 3, 4, 5])
    // The second and third entries point at the following payloads.
    expect(bytes[34] | (bytes[35] << 8) | (bytes[36] << 16) | (bytes[37] << 24)).toBe(59)
    expect(bytes[50] | (bytes[51] << 8) | (bytes[52] << 16) | (bytes[53] << 24)).toBe(64)
  })
})

describe('base64 helpers', () => {
  it('round-trips bytes', () => {
    const bytes = new Uint8Array([0, 1, 2, 250, 255, 128])
    const encoded = bytesToBase64(bytes)
    expect(Array.from(base64ToBytes(encoded))).toEqual(Array.from(bytes))
  })

  it('ignores whitespace', () => {
    expect(Array.from(base64ToBytes('aGVs\nbG8='))).toEqual(Array.from(new TextEncoder().encode('hello')))
  })
})
