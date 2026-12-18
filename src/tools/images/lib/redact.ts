/**
 * Pixel operations behind the image redactor.
 *
 * The functions here work on a plain RGBA buffer so they can be tested
 * without a canvas: given some pixels and a list of rectangles, they work out
 * what the redacted picture looks like.
 */

/** A rectangle in image pixels. */
export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/** How a redacted region is covered. */
export type RedactMode = 'solid' | 'blur' | 'pixelate'

/** The options a redaction needs. */
export interface RedactOptions {
  mode: RedactMode
  /** The colour used by the solid mode. */
  colour?: [number, number, number]
  /** The blur radius in pixels. */
  blurRadius?: number
  /** The block size in pixels used by the pixelate mode. */
  blockSize?: number
}

/** Clamp a rectangle to the picture and drop it if it has no area. */
export function clampRect(rect: Rect, imageWidth: number, imageHeight: number): Rect | null {
  const x0 = Math.max(0, Math.round(rect.x))
  const y0 = Math.max(0, Math.round(rect.y))
  const x1 = Math.min(imageWidth, Math.round(rect.x + rect.width))
  const y1 = Math.min(imageHeight, Math.round(rect.y + rect.height))

  if (x1 <= x0 || y1 <= y0) return null
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }
}

/** Fill a rectangle with a solid colour. */
export function fillRect(
  data: Uint8ClampedArray,
  imageWidth: number,
  rect: Rect,
  colour: [number, number, number],
): void {
  const [red, green, blue] = colour
  for (let y = rect.y; y < rect.y + rect.height; y += 1) {
    for (let x = rect.x; x < rect.x + rect.width; x += 1) {
      const offset = (y * imageWidth + x) * 4
      data[offset] = red
      data[offset + 1] = green
      data[offset + 2] = blue
      data[offset + 3] = 255
    }
  }
}

/**
 * Blur a rectangle with a box blur.
 *
 * The blur only reaches as far as the rectangle, so a face next to a redacted
 * area is not smeared into it.
 */
export function blurRect(
  data: Uint8ClampedArray,
  imageWidth: number,
  rect: Rect,
  radius: number,
): void {
  const size = Math.max(1, Math.round(radius))
  const original = data.slice()

  for (let y = rect.y; y < rect.y + rect.height; y += 1) {
    for (let x = rect.x; x < rect.x + rect.width; x += 1) {
      let red = 0
      let green = 0
      let blue = 0
      let count = 0

      for (let dy = -size; dy <= size; dy += 1) {
        for (let dx = -size; dx <= size; dx += 1) {
          const sx = x + dx
          const sy = y + dy
          if (sx < rect.x || sx >= rect.x + rect.width) continue
          if (sy < rect.y || sy >= rect.y + rect.height) continue
          const offset = (sy * imageWidth + sx) * 4
          red += original[offset]
          green += original[offset + 1]
          blue += original[offset + 2]
          count += 1
        }
      }

      if (count === 0) continue
      const offset = (y * imageWidth + x) * 4
      data[offset] = Math.round(red / count)
      data[offset + 1] = Math.round(green / count)
      data[offset + 2] = Math.round(blue / count)
      data[offset + 3] = 255
    }
  }
}

/** Pixelate a rectangle by averaging blocks of pixels. */
export function pixelateRect(
  data: Uint8ClampedArray,
  imageWidth: number,
  rect: Rect,
  blockSize: number,
): void {
  const size = Math.max(2, Math.round(blockSize))

  for (let by = rect.y; by < rect.y + rect.height; by += size) {
    for (let bx = rect.x; bx < rect.x + rect.width; bx += size) {
      const endX = Math.min(rect.x + rect.width, bx + size)
      const endY = Math.min(rect.y + rect.height, by + size)

      let red = 0
      let green = 0
      let blue = 0
      let count = 0
      for (let y = by; y < endY; y += 1) {
        for (let x = bx; x < endX; x += 1) {
          const offset = (y * imageWidth + x) * 4
          red += data[offset]
          green += data[offset + 1]
          blue += data[offset + 2]
          count += 1
        }
      }
      if (count === 0) continue

      const average = [
        Math.round(red / count),
        Math.round(green / count),
        Math.round(blue / count),
      ]

      for (let y = by; y < endY; y += 1) {
        for (let x = bx; x < endX; x += 1) {
          const offset = (y * imageWidth + x) * 4
          data[offset] = average[0]
          data[offset + 1] = average[1]
          data[offset + 2] = average[2]
          data[offset + 3] = 255
        }
      }
    }
  }
}

/**
 * Apply every redaction to a pixel buffer.
 *
 * The rectangles are applied in the order they were drawn, so a later
 * rectangle covers an earlier one.
 */
export function applyRedactions(
  data: Uint8ClampedArray,
  imageWidth: number,
  imageHeight: number,
  rects: Rect[],
  options: RedactOptions,
): Rect[] {
  const applied: Rect[] = []

  for (const raw of rects) {
    const rect = clampRect(raw, imageWidth, imageHeight)
    if (!rect) continue
    applied.push(rect)

    if (options.mode === 'solid') {
      fillRect(data, imageWidth, rect, options.colour ?? [0, 0, 0])
    } else if (options.mode === 'blur') {
      blurRect(data, imageWidth, rect, options.blurRadius ?? 12)
    } else {
      pixelateRect(data, imageWidth, rect, options.blockSize ?? 16)
    }
  }

  return applied
}
