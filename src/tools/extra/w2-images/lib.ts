/**
 * Pure maths helpers for the wave-two image tools.
 *
 * Nothing in this file reads from the network or touches a canvas, so every
 * algorithm here can be unit tested without a browser.
 */

/* -------------------------------------------------------------------------- */
/*                                  Colours                                   */
/* -------------------------------------------------------------------------- */

/** An 8-bit RGB colour. */
export interface Rgb {
  r: number
  g: number
  b: number
}

/** Clamp a number into an inclusive range. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

/** Rec. 709 relative luminance of a pixel, 0–255. */
export function luminance(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Two-digit hex for a single 0–255 channel. */
export function hexPair(value: number): string {
  return clamp(Math.round(value), 0, 255).toString(16).padStart(2, '0')
}

/** Convert an RGB triple into a `#rrggbb` string. */
export function rgbToHex(r: number, g: number, b: number): string {
  return `#${hexPair(r)}${hexPair(g)}${hexPair(b)}`
}

/** Parse `#rgb`, `#rrggbb` or `rgb(r, g, b)` into an RGB triple. */
export function hexToRgb(value: string): Rgb {
  const text = value.trim().toLowerCase()
  const rgbMatch = text.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/)
  if (rgbMatch) {
    return {
      r: clamp(Number(rgbMatch[1]), 0, 255),
      g: clamp(Number(rgbMatch[2]), 0, 255),
      b: clamp(Number(rgbMatch[3]), 0, 255),
    }
  }
  const hex = text.replace(/^#/, '')
  const full = hex.length === 3 ? hex.replace(/./g, (char) => char + char) : hex
  if (!/^[0-9a-f]{6}$/.test(full)) return { r: 0, g: 0, b: 0 }
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  }
}

/* -------------------------------------------------------------------------- */
/*                                Tone changes                                */
/* -------------------------------------------------------------------------- */

/**
 * The classic sepia transform matrix.
 *
 * Each entry holds the three coefficients that produce one output channel
 * from the red, green and blue channels of the source pixel.
 */
export const SEPIA_MATRIX = {
  r: [0.393, 0.769, 0.189],
  g: [0.349, 0.686, 0.168],
  b: [0.272, 0.534, 0.131],
} as const

/** Apply the sepia matrix to a pixel, blended by `amount` (0–1). */
export function sepiaPixel(pixel: Rgb, amount: number): Rgb {
  const t = clamp(amount, 0, 1)
  const sr = pixel.r * SEPIA_MATRIX.r[0] + pixel.g * SEPIA_MATRIX.r[1] + pixel.b * SEPIA_MATRIX.r[2]
  const sg = pixel.r * SEPIA_MATRIX.g[0] + pixel.g * SEPIA_MATRIX.g[1] + pixel.b * SEPIA_MATRIX.g[2]
  const sb = pixel.r * SEPIA_MATRIX.b[0] + pixel.g * SEPIA_MATRIX.b[1] + pixel.b * SEPIA_MATRIX.b[2]
  return {
    r: clamp(Math.round(pixel.r + (sr - pixel.r) * t), 0, 255),
    g: clamp(Math.round(pixel.g + (sg - pixel.g) * t), 0, 255),
    b: clamp(Math.round(pixel.b + (sb - pixel.b) * t), 0, 255),
  }
}

/** Invert a single 0–255 channel. */
export function invertValue(value: number): number {
  return 255 - clamp(Math.round(value), 0, 255)
}

/**
 * Apply CSS-style brightness and contrast to one channel.
 *
 * Both amounts are percentages: -100 … 100. Brightness scales the value while
 * contrast pivots it around mid grey, exactly like the CSS filter functions.
 */
export function applyBrightnessContrast(
  value: number,
  brightness: number,
  contrast: number,
): number {
  const bFactor = Math.max(0, 1 + brightness / 100)
  const cFactor = Math.max(0, (100 + contrast) / 100)
  const out = ((value / 255) * bFactor - 0.5) * cFactor + 0.5
  return clamp(Math.round(out * 255), 0, 255)
}

/**
 * How much light survives at a given distance from the centre of a vignette.
 *
 * `distance` and `radius` share the same unit, `strength` is 0–1. The falloff
 * is quadratic, so the corners of a picture darken gently.
 */
export function vignetteFactor(distance: number, radius: number, strength: number): number {
  if (radius <= 0) return 1
  const t = clamp(distance / radius, 0, 1)
  return 1 - clamp(strength, 0, 1) * t * t
}

/**
 * The alpha a mask pixel contributes, 0–1.
 *
 * `luma` is the luminance of the mask pixel (0–255), `opacity` is 0–1 and
 * `invert` swaps black and white before the mask is used.
 */
export function maskAlpha(luma: number, opacity: number, invert: boolean): number {
  const base = invert ? 1 - luma / 255 : luma / 255
  return clamp(base * clamp(opacity, 0, 1), 0, 1)
}

/* -------------------------------------------------------------------------- */
/*                             Ordered dithering                              */
/* -------------------------------------------------------------------------- */

/** The 2×2 Bayer threshold matrix, row by row. */
export const BAYER_MATRIX_2 = [0, 2, 3, 1]

/** The 4×4 Bayer threshold matrix, row by row. */
export const BAYER_MATRIX_4 = [
  0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5,
]

/** The 8×8 Bayer threshold matrix, row by row. */
export const BAYER_MATRIX_8 = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6,
  38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17,
  57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21,
]

/** The threshold matrix of the requested size, row by row. */
export function bayerMatrix(size: 2 | 4 | 8): number[] {
  if (size === 2) return BAYER_MATRIX_2
  if (size === 4) return BAYER_MATRIX_4
  return BAYER_MATRIX_8
}

/** The normalised dither threshold (0–1) for one pixel. */
export function bayerThreshold(x: number, y: number, size: 2 | 4 | 8): number {
  const matrix = bayerMatrix(size)
  const index = (y % size) * size + (x % size)
  return (matrix[index] + 0.5) / (size * size)
}

/**
 * Convert RGBA pixels to 1-bit black and white with an ordered (Bayer)
 * matrix. Every output pixel is pure black or pure white.
 */
export function orderedDither(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  size: 2 | 4 | 8,
  invert = false,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(pixels.length)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4
      const grey = luminance(pixels[index], pixels[index + 1], pixels[index + 2]) / 255
      const threshold = bayerThreshold(x, y, size)
      const white = invert ? grey < threshold : grey > threshold
      const value = white ? 255 : 0
      out[index] = value
      out[index + 1] = value
      out[index + 2] = value
      out[index + 3] = 255
    }
  }
  return out
}

/**
 * Convert RGBA pixels to 1-bit black and white with Floyd–Steinberg error
 * diffusion. The scan direction alternates on every row, which avoids the
 * diagonal worm artefacts a single-direction pass leaves behind.
 */
export function floydSteinbergDither(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  invert = false,
): Uint8ClampedArray {
  const count = width * height
  const grey = new Float32Array(count)
  for (let i = 0; i < count; i += 1) {
    const p = i * 4
    grey[i] = luminance(pixels[p], pixels[p + 1], pixels[p + 2])
  }

  const out = new Uint8ClampedArray(pixels.length)

  for (let y = 0; y < height; y += 1) {
    const leftToRight = y % 2 === 0
    for (let step = 0; step < width; step += 1) {
      const x = leftToRight ? step : width - 1 - step
      const index = y * width + x
      const value = grey[index]
      const white = invert ? value < 128 : value >= 128
      const quantised = white ? 255 : 0
      const error = value - quantised

      const spread = (tx: number, ty: number, share: number) => {
        if (tx < 0 || tx >= width || ty < 0 || ty >= height) return
        grey[ty * width + tx] += (error * share) / 16
      }

      if (leftToRight) {
        spread(x + 1, y, 7)
        spread(x - 1, y + 1, 3)
        spread(x, y + 1, 5)
        spread(x + 1, y + 1, 1)
      } else {
        spread(x - 1, y, 7)
        spread(x + 1, y + 1, 3)
        spread(x, y + 1, 5)
        spread(x - 1, y + 1, 1)
      }

      const p = index * 4
      out[p] = quantised
      out[p + 1] = quantised
      out[p + 2] = quantised
      out[p + 3] = 255
    }
  }

  return out
}

/* -------------------------------------------------------------------------- */
/*                              Median cut palette                            */
/* -------------------------------------------------------------------------- */

/** One colour of a palette together with the number of pixels that used it. */
export interface PaletteColour extends Rgb {
  count: number
}

/** How many pixels are sampled when a picture is very large. */
const MAX_SAMPLE_PIXELS = 120_000

/** The longest channel range of a box of histogram entries. */
function channelRange(box: PaletteColour[]): { channel: 'r' | 'g' | 'b'; max: number } {
  let minR = 255
  let maxR = 0
  let minG = 255
  let maxG = 0
  let minB = 255
  let maxB = 0
  for (const colour of box) {
    if (colour.r < minR) minR = colour.r
    if (colour.r > maxR) maxR = colour.r
    if (colour.g < minG) minG = colour.g
    if (colour.g > maxG) maxG = colour.g
    if (colour.b < minB) minB = colour.b
    if (colour.b > maxB) maxB = colour.b
  }
  const r = maxR - minR
  const g = maxG - minG
  const b = maxB - minB
  if (r >= g && r >= b) return { channel: 'r', max: r }
  if (g >= b) return { channel: 'g', max: g }
  return { channel: 'b', max: b }
}

/**
 * Reduce a picture to at most `maxColors` colours with median-cut
 * quantisation.
 *
 * The colours of the picture are collected into a histogram, the widest box of
 * colours is repeatedly split in half along its longest channel, and each
 * surviving box contributes its average colour to the palette.
 */
export function medianCutPalette(
  pixels: Uint8ClampedArray,
  maxColors: number,
): PaletteColour[] {
  const limit = Math.max(1, Math.round(maxColors))
  const pixelCount = Math.floor(pixels.length / 4)
  const stride = pixelCount > MAX_SAMPLE_PIXELS ? Math.ceil(pixelCount / MAX_SAMPLE_PIXELS) : 1

  const histogram = new Map<number, PaletteColour>()
  for (let i = 0; i < pixelCount; i += stride) {
    const p = i * 4
    if (pixels[p + 3] < 128) continue // transparent pixels do not take part
    const r = pixels[p]
    const g = pixels[p + 1]
    const b = pixels[p + 2]
    const key = (r << 16) | (g << 8) | b
    const existing = histogram.get(key)
    if (existing) existing.count += 1
    else histogram.set(key, { r, g, b, count: 1 })
  }

  const entries = [...histogram.values()]
  if (entries.length === 0) return [{ r: 0, g: 0, b: 0, count: 0 }]

  let boxes: PaletteColour[][] = [entries]

  while (boxes.length < limit) {
    let bestIndex = -1
    let bestScore = -1
    let bestChannel: 'r' | 'g' | 'b' = 'r'

    for (let index = 0; index < boxes.length; index += 1) {
      const box = boxes[index]
      if (box.length < 2) continue
      const range = channelRange(box)
      let count = 0
      for (const colour of box) count += colour.count
      const score = range.max * count
      if (score > bestScore) {
        bestScore = score
        bestIndex = index
        bestChannel = range.channel
      }
    }

    if (bestIndex < 0) break

    const box = boxes[bestIndex]
    const sorted = [...box].sort((a, b) => a[bestChannel] - b[bestChannel])
    let total = 0
    for (const colour of sorted) total += colour.count
    let running = 0
    let cut = 0
    for (let i = 0; i < sorted.length - 1; i += 1) {
      running += sorted[i].count
      cut = i
      if (running >= total / 2) break
    }

    boxes.splice(bestIndex, 1, sorted.slice(0, cut + 1), sorted.slice(cut + 1))
  }

  return boxes
    .map((box) => {
      let r = 0
      let g = 0
      let b = 0
      let count = 0
      for (const colour of box) {
        r += colour.r * colour.count
        g += colour.g * colour.count
        b += colour.b * colour.count
        count += colour.count
      }
      if (count === 0) return { r: 0, g: 0, b: 0, count: 0 }
      return {
        r: Math.round(r / count),
        g: Math.round(g / count),
        b: Math.round(b / count),
        count,
      }
    })
    .sort((a, b) => b.count - a.count)
}

/** The index of the palette colour closest to an RGB triple. */
export function nearestPaletteIndex(
  r: number,
  g: number,
  b: number,
  palette: PaletteColour[],
): number {
  let best = 0
  let bestDistance = Infinity
  for (let i = 0; i < palette.length; i += 1) {
    const colour = palette[i]
    const dr = r - colour.r
    const dg = g - colour.g
    const db = b - colour.b
    const distance = dr * dr + dg * dg + db * db
    if (distance < bestDistance) {
      bestDistance = distance
      best = i
    }
  }
  return best
}

/** Snap every pixel of a picture to the nearest palette colour. */
export function quantiseToPalette(
  pixels: Uint8ClampedArray,
  palette: PaletteColour[],
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(pixels.length)
  const pixelCount = Math.floor(pixels.length / 4)
  for (let i = 0; i < pixelCount; i += 1) {
    const p = i * 4
    if (palette.length === 0) {
      out[p] = pixels[p]
      out[p + 1] = pixels[p + 1]
      out[p + 2] = pixels[p + 2]
      out[p + 3] = pixels[p + 3]
      continue
    }
    const index = nearestPaletteIndex(pixels[p], pixels[p + 1], pixels[p + 2], palette)
    const colour = palette[index]
    out[p] = colour.r
    out[p + 1] = colour.g
    out[p + 2] = colour.b
    out[p + 3] = pixels[p + 3]
  }
  return out
}

/** The palette as a list of hex codes, most used colour first. */
export function paletteToHexList(palette: PaletteColour[]): string[] {
  return palette.map((colour) => rgbToHex(colour.r, colour.g, colour.b))
}

/* -------------------------------------------------------------------------- */
/*                                Blend modes                                 */
/* -------------------------------------------------------------------------- */

/** Every Canvas 2D blend mode, in the order the browser draws them. */
export const BLEND_MODES = [
  'multiply',
  'screen',
  'overlay',
  'darken',
  'lighten',
  'color-dodge',
  'color-burn',
  'hard-light',
  'soft-light',
  'difference',
  'exclusion',
  'hue',
  'saturation',
  'color',
  'luminosity',
] as const

/** One of the Canvas blend modes. */
export type BlendMode = (typeof BLEND_MODES)[number]

/** A short explanation of what each blend mode does. */
export const BLEND_MODE_NOTES: Record<BlendMode, string> = {
  multiply: 'Keeps the darker of the two layers — deepens shadows.',
  screen: 'Keeps the lighter of the two layers — lifts highlights.',
  overlay: 'Multiplies or screens depending on the backdrop.',
  darken: 'Takes the darker channel of each pair of pixels.',
  lighten: 'Takes the lighter channel of each pair of pixels.',
  'color-dodge': 'Brightens the backdrop to reflect the source.',
  'color-burn': 'Darkens the backdrop to reflect the source.',
  'hard-light': 'A harsher version of overlay.',
  'soft-light': 'A gentler version of overlay.',
  difference: 'Subtracts the darker colour from the lighter one.',
  exclusion: 'Like difference, but with a lower contrast.',
  hue: 'Takes the hue of the source and the lightness of the backdrop.',
  saturation: 'Takes the saturation of the source and the hue of the backdrop.',
  color: 'Takes the hue and saturation of the source.',
  luminosity: 'Takes the luminosity of the source and the hue of the backdrop.',
}

/* -------------------------------------------------------------------------- */
/*                                  Drawing                                   */
/* -------------------------------------------------------------------------- */

/** Trace a rounded rectangle onto a canvas context. */
export function traceRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, Math.min(width, height) / 2))
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + width - r, y)
  ctx.quadraticCurveTo(x + width, y, x + width, y + r)
  ctx.lineTo(x + width, y + height - r)
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height)
  ctx.lineTo(x + r, y + height)
  ctx.quadraticCurveTo(x, y + height, x, y + height - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}
