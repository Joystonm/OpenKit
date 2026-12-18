/**
 * A self-contained GIF89a encoder and decoder.
 *
 * The encoder implements the real GIF LZW compression scheme (clear / end-of
 * information codes, growing code size, dictionary reset when full) so the
 * files it produces are readable by any GIF decoder. The decoder parses the
 * block structure, runs LZW decompression and composites the frames onto the
 * logical screen (including transparency and disposal handling).
 */

import { quantize } from './quantize'

export interface GifFrameInput {
  /** Frame width in pixels (all frames share the logical screen size). */
  width: number
  /** Frame height in pixels. */
  height: number
  /** RGBA pixel data, `width * height * 4` bytes. */
  rgba: Uint8ClampedArray<ArrayBuffer>
  /** Display time for this frame in milliseconds. */
  delayMs: number
}

export interface GifFrame {
  /** Full logical-screen RGBA pixels for this frame. */
  rgba: Uint8ClampedArray<ArrayBuffer>
  /** Display time in milliseconds. */
  delayMs: number
  /** Disposal method requested by the graphic control extension. */
  disposal: number
  /** Index of this frame within the animation. */
  index: number
}

export interface DecodedGif {
  width: number
  height: number
  loopCount: number
  frames: GifFrame[]
}

/* -------------------------------------------------------------------------- */
/*                              LZW compression                               */
/* -------------------------------------------------------------------------- */

/**
 * GIF variable-width LZW compression.
 *
 * Codes are written least-significant bit first. The code width grows once the
 * next free code no longer fits in the current width, and the dictionary is
 * reset with a clear code when it fills up.
 */
function lzwEncode(indices: Uint8Array, minCodeSize: number): number[] {
  const clearCode = 1 << minCodeSize
  const eoiCode = clearCode + 1
  let codeSize = minCodeSize + 1
  let nextCode = eoiCode + 1

  const dictionary = new Map<number, number>()
  const out: number[] = []
  let bitBuffer = 0
  let bitCount = 0

  const emit = (code: number) => {
    bitBuffer |= code << bitCount
    bitCount += codeSize
    while (bitCount >= 8) {
      out.push(bitBuffer & 0xff)
      bitBuffer >>= 8
      bitCount -= 8
    }
  }

  emit(clearCode)

  if (indices.length === 0) {
    emit(eoiCode)
    while (bitCount > 0) {
      out.push(bitBuffer & 0xff)
      bitBuffer >>= 8
      bitCount -= 8
    }
    return out
  }

  let prefix = indices[0]

  for (let i = 1; i < indices.length; i += 1) {
    const symbol = indices[i]
    const key = prefix * 256 + symbol
    const existing = dictionary.get(key)
    if (existing !== undefined) {
      prefix = existing
      continue
    }

    emit(prefix)

    if (nextCode >= 1 << codeSize && codeSize < 12) codeSize += 1

    if (nextCode < 4096) {
      dictionary.set(key, nextCode)
      nextCode += 1
    } else {
      // Dictionary is full: reset it and start over.
      emit(clearCode)
      dictionary.clear()
      nextCode = eoiCode + 1
      codeSize = minCodeSize + 1
    }

    prefix = symbol
  }

  emit(prefix)
  emit(eoiCode)

  while (bitCount > 0) {
    out.push(bitBuffer & 0xff)
    bitBuffer >>= 8
    bitCount -= 8
  }

  return out
}

/* -------------------------------------------------------------------------- */
/*                                GIF encoding                                */
/* -------------------------------------------------------------------------- */

function pushUint16(target: number[], value: number): void {
  target.push(value & 0xff, (value >> 8) & 0xff)
}

/** Number of bits needed to address `count` palette entries (minimum 1). */
function paletteBits(count: number): number {
  let bits = 1
  while (1 << bits < count) bits += 1
  return bits
}

/** Build a per-frame palette plus the palette index for every pixel. */
function buildFramePalette(rgba: Uint8ClampedArray, maxColors = 256): {
  palette: number[][]
  indices: Uint8Array
  hasTransparency: boolean
} {
  const pixelCount = Math.floor(rgba.length / 4)
  let transparent = false
  for (let i = 0; i < pixelCount; i += 1) {
    if (rgba[i * 4 + 3] < 128) {
      transparent = true
      break
    }
  }

  const limit = transparent
    ? Math.min(255, Math.max(2, maxColors - 1))
    : Math.min(256, Math.max(2, maxColors))
  const result = quantize(rgba, limit)

  if (!transparent) {
    return { palette: result.palette, indices: result.indices, hasTransparency: false }
  }

  // Reserve palette slot 0 for "transparent" and shift the real colours up.
  const shifted = new Uint8Array(pixelCount)
  for (let i = 0; i < pixelCount; i += 1) {
    shifted[i] = rgba[i * 4 + 3] < 128 ? 0 : Math.min(255, result.indices[i] + 1)
  }
  return {
    palette: [[0, 0, 0], ...result.palette.slice(0, limit)],
    indices: shifted,
    hasTransparency: true,
  }
}

/**
 * Encode a sequence of equally sized frames into an animated GIF89a.
 *
 * Each frame gets its own local colour table so colours are not quantised
 * against the whole animation.
 */
export function encodeGif(
  frames: GifFrameInput[],
  loopCount = 0,
  maxColors = 256,
): Uint8Array<ArrayBuffer> {
  if (!frames.length) throw new Error('An animated GIF needs at least one frame.')

  const width = Math.max(1, frames[0].width)
  const height = Math.max(1, frames[0].height)

  const out: number[] = []
  const text = (s: string) => {
    for (let i = 0; i < s.length; i += 1) out.push(s.charCodeAt(i))
  }

  text('GIF89a')

  // Logical screen descriptor. A global colour table is included so the file
  // is well formed even though every frame carries its own local table.
  const firstPalette = buildFramePalette(frames[0].rgba, maxColors).palette
  const gctBits = Math.max(0, paletteBits(firstPalette.length) - 1)
  const gctSize = 1 << (gctBits + 1)

  pushUint16(out, width)
  pushUint16(out, height)
  out.push(0x80 | (0x70 & (gctBits << 4)) | gctBits)
  out.push(0)
  out.push(0)

  for (let i = 0; i < gctSize; i += 1) {
    const color = firstPalette[i]
    if (color) {
      out.push(color[0], color[1], color[2])
    } else {
      out.push(0, 0, 0)
    }
  }

  // Netscape looping extension.
  out.push(0x21, 0xff, 0x0b)
  text('NETSCAPE2.0')
  out.push(0x03, 0x01)
  pushUint16(out, loopCount)
  out.push(0x00)

  frames.forEach((frame) => {
    const { palette, indices, hasTransparency } = buildFramePalette(frame.rgba, maxColors)
    const lctBits = Math.max(0, paletteBits(palette.length) - 1)
    const lctSize = 1 << (lctBits + 1)
    const minCodeSize = Math.max(2, paletteBits(palette.length))

    // Graphic control extension: delay, disposal "do not dispose", transparency.
    out.push(0x21, 0xf9, 0x04)
    out.push((1 << 2) | (hasTransparency ? 1 : 0))
    pushUint16(out, Math.max(0, Math.round(frame.delayMs / 10)))
    out.push(0)
    out.push(0x00)

    // Image descriptor covering the whole logical screen.
    out.push(0x2c)
    pushUint16(out, 0)
    pushUint16(out, 0)
    pushUint16(out, width)
    pushUint16(out, height)
    out.push(0x80 | lctBits)

    for (let i = 0; i < lctSize; i += 1) {
      const color = palette[i]
      if (color) {
        out.push(color[0], color[1], color[2])
      } else {
        out.push(0, 0, 0)
      }
    }

    out.push(minCodeSize)
    const compressed = lzwEncode(indices, minCodeSize)
    for (let i = 0; i < compressed.length; i += 255) {
      const chunk = compressed.slice(i, i + 255)
      out.push(chunk.length)
      for (const byte of chunk) out.push(byte)
    }
    out.push(0x00)
  })

  out.push(0x3b)
  return Uint8Array.from(out)
}

/* -------------------------------------------------------------------------- */
/*                                GIF decoding                                */
/* -------------------------------------------------------------------------- */

/** GIF LZW decompression: returns one palette index per pixel. */
function lzwDecode(data: Uint8Array, minCodeSize: number): Uint8Array<ArrayBuffer> {
  const clearCode = 1 << minCodeSize
  const eoiCode = clearCode + 1
  let codeSize = minCodeSize + 1
  let nextCode = eoiCode + 1

  const prefix = new Int32Array(4096)
  const suffix = new Uint8Array(4096)
  for (let i = 0; i < clearCode; i += 1) suffix[i] = i

  const output: number[] = []
  const stack: number[] = []

  let bitBuffer = 0
  let bitCount = 0
  let position = 0
  let oldCode = -1
  let firstChar = 0

  const readCode = (): number => {
    while (bitCount < codeSize) {
      if (position >= data.length) return eoiCode
      bitBuffer |= data[position] << bitCount
      position += 1
      bitCount += 8
    }
    const code = bitBuffer & ((1 << codeSize) - 1)
    bitBuffer >>>= codeSize
    bitCount -= codeSize
    return code
  }

  for (;;) {
    const code = readCode()
    if (code === eoiCode) break
    if (code === clearCode) {
      codeSize = minCodeSize + 1
      nextCode = eoiCode + 1
      oldCode = -1
      firstChar = 0
      continue
    }

    if (oldCode === -1) {
      if (code >= clearCode) break
      output.push(code)
      oldCode = code
      firstChar = code
      continue
    }

    // `inCode` keeps the code that was read; the KwKwK case expands the
    // previous code instead, but the previous code must stay available for
    // the dictionary entry we are about to create.
    const inCode = code
    let expandCode = code
    stack.length = 0

    if (code >= nextCode) {
      if (code !== nextCode) break
      stack.push(firstChar)
      expandCode = oldCode
    }

    let current = expandCode
    let guard = 0
    while (current >= clearCode) {
      if (guard > 4096) break
      guard += 1
      stack.push(suffix[current])
      current = prefix[current]
    }
    if (current >= clearCode) break
    firstChar = current
    stack.push(current)

    for (let i = stack.length - 1; i >= 0; i -= 1) output.push(stack[i])

    if (nextCode < 4096) {
      prefix[nextCode] = oldCode
      suffix[nextCode] = firstChar
      nextCode += 1
      if (nextCode === 1 << codeSize && codeSize < 12) codeSize += 1
    }

    oldCode = inCode
  }

  return Uint8Array.from(output)
}

/** Read the sub-block chain that follows a GIF block. */
function readSubBlocks(
  bytes: Uint8Array,
  start: number,
): { data: Uint8Array<ArrayBuffer>; next: number } {
  const chunks: number[] = []
  let offset = start
  for (;;) {
    if (offset >= bytes.length) break
    const size = bytes[offset]
    offset += 1
    if (size === 0) break
    if (offset + size > bytes.length) break
    for (let i = 0; i < size; i += 1) chunks.push(bytes[offset + i])
    offset += size
  }
  return { data: Uint8Array.from(chunks), next: offset }
}

/** Rows of an interlaced GIF image, in display order. */
function interlacedRows(height: number): number[] {
  const rows: number[] = []
  for (let y = 0; y < height; y += 8) rows.push(y)
  for (let y = 4; y < height; y += 8) rows.push(y)
  for (let y = 2; y < height; y += 4) rows.push(y)
  for (let y = 1; y < height; y += 2) rows.push(y)
  return rows
}

/** Parse an animated GIF into composited RGBA frames. */
export function decodeGif(bytes: Uint8Array<ArrayBuffer>): DecodedGif {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const header = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5])
  if (header !== 'GIF89a' && header !== 'GIF87a') {
    throw new Error('This file is not a GIF image.')
  }

  const width = view.getUint16(6, true)
  const height = view.getUint16(8, true)
  const packed = bytes[10]
  let offset = 13

  let globalPalette: number[][] = []
  if (packed & 0x80) {
    const size = 3 * (1 << ((packed & 7) + 1))
    for (let i = 0; i < size; i += 3) {
      globalPalette.push([bytes[offset + i], bytes[offset + i + 1], bytes[offset + i + 2]])
    }
    offset += size
  }

  const screen = new Uint8ClampedArray(width * height * 4)
  const frames: GifFrame[] = []

  let pendingDelay = 0
  let pendingDisposal = 0
  let pendingTransparent = -1
  let previousDisposal = 0
  let loopCount = 0
  let restoreBuffer: Uint8ClampedArray | null = null
  let previousRect: { x: number; y: number; w: number; h: number } | null = null

  while (offset < bytes.length) {
    const marker = bytes[offset]

    if (marker === 0x3b) break

    if (marker === 0x21) {
      const label = bytes[offset + 1]
      offset += 2
      if (label === 0xf9) {
        // Graphic control extension: size byte, 4 payload bytes, terminator.
        const size = bytes[offset]
        const gcePacked = bytes[offset + 1]
        const delay = view.getUint16(offset + 2, true)
        const transparentIndex = bytes[offset + 4]
        offset += size + 2
        pendingDelay = delay * 10
        pendingDisposal = (gcePacked >> 2) & 7
        pendingTransparent = gcePacked & 1 ? transparentIndex : -1
      } else if (label === 0xff) {
        // Application extension (Netscape looping).
        const size = bytes[offset]
        const name = String.fromCharCode(
          ...Array.from(bytes.subarray(offset + 1, offset + 1 + size)),
        )
        offset += size + 1
        const block = readSubBlocks(bytes, offset)
        offset = block.next
        if (name.startsWith('NETSCAPE')) {
          const sub = block.data
          if (sub.length >= 3 && sub[0] === 1) {
            loopCount = sub[1] | (sub[2] << 8)
          }
        }
      } else {
        const block = readSubBlocks(bytes, offset)
        offset = block.next
      }
      continue
    }

    if (marker === 0x2c) {
      const left = view.getUint16(offset + 1, true)
      const top = view.getUint16(offset + 3, true)
      const frameWidth = view.getUint16(offset + 5, true)
      const frameHeight = view.getUint16(offset + 7, true)
      const imagePacked = bytes[offset + 9]
      offset += 10

      let palette = globalPalette
      if (imagePacked & 0x80) {
        const size = 3 * (1 << ((imagePacked & 7) + 1))
        palette = []
        for (let i = 0; i < size; i += 3) {
          palette.push([bytes[offset + i], bytes[offset + i + 1], bytes[offset + i + 2]])
        }
        offset += size
      }

      const interlaced = (imagePacked & 0x40) !== 0
      const minCodeSize = bytes[offset]
      offset += 1
      const block = readSubBlocks(bytes, offset)
      offset = block.next

      const indices = lzwDecode(block.data, minCodeSize)

      // Apply the previous frame's disposal before drawing this one.
      if (previousRect) {
        if (previousDisposal === 3 && restoreBuffer) {
          screen.set(restoreBuffer)
        } else if (previousDisposal === 2) {
          clearRect(screen, width, previousRect)
        }
      }

      if (pendingDisposal === 3) {
        restoreBuffer = screen.slice()
      }

      const rows = interlaced ? interlacedRows(frameHeight) : null
      const rowIndex = new Int32Array(frameHeight)
      if (rows) {
        for (let i = 0; i < rows.length; i += 1) rowIndex[rows[i]] = i
      }

      for (let y = 0; y < frameHeight; y += 1) {
        const sourceRow = rows ? rowIndex[y] : y
        for (let x = 0; x < frameWidth; x += 1) {
          const sourceIndex = sourceRow * frameWidth + x
          if (sourceIndex >= indices.length) break
          const paletteIndex = indices[sourceIndex]
          if (paletteIndex === pendingTransparent) continue
          const color = palette[paletteIndex]
          if (!color) continue
          const targetX = left + x
          const targetY = top + y
          if (targetX < 0 || targetY < 0 || targetX >= width || targetY >= height) continue
          const target = (targetY * width + targetX) * 4
          screen[target] = color[0]
          screen[target + 1] = color[1]
          screen[target + 2] = color[2]
          screen[target + 3] = 255
        }
      }

      frames.push({
        rgba: screen.slice(),
        delayMs: pendingDelay,
        disposal: pendingDisposal,
        index: frames.length,
      })

      previousRect = { x: left, y: top, w: frameWidth, h: frameHeight }
      previousDisposal = pendingDisposal
      pendingDelay = 0
      pendingDisposal = 0
      pendingTransparent = -1
      continue
    }

    // Unknown block: bail out rather than looping forever.
    break
  }

  if (!frames.length) throw new Error('This GIF contains no image frames.')

  return { width, height, loopCount, frames }
}

/** Disposal helper: clear a rectangle of the composited screen to transparent. */
function clearRect(
  buffer: Uint8ClampedArray,
  screenWidth: number,
  rect: { x: number; y: number; w: number; h: number },
): void {
  for (let y = rect.y; y < rect.y + rect.h; y += 1) {
    if (y < 0 || y >= buffer.length / 4 / screenWidth) continue
    for (let x = rect.x; x < rect.x + rect.w; x += 1) {
      if (x < 0 || x >= screenWidth) continue
      const index = (y * screenWidth + x) * 4
      buffer[index] = 0
      buffer[index + 1] = 0
      buffer[index + 2] = 0
      buffer[index + 3] = 0
    }
  }
}
