/**
 * A small median-cut colour quantiser.
 *
 * Used by the GIF tools and by the PNG "reduce colours" path so that images
 * can be re-encoded with a smaller palette. Pure TypeScript, no dependencies.
 */

interface HistogramEntry {
  r: number
  g: number
  b: number
  count: number
}

export interface QuantizeResult {
  /** Palette entries as `[r, g, b]` triples. */
  palette: number[][]
  /** One palette index per input pixel. */
  indices: Uint8Array
}

const MAX_SAMPLE_PIXELS = 120_000

/** Build a colour histogram from RGBA pixel data. */
function buildHistogram(pixels: Uint8ClampedArray): HistogramEntry[] {
  const pixelCount = Math.floor(pixels.length / 4)
  const stride = pixelCount > MAX_SAMPLE_PIXELS ? Math.ceil(pixelCount / MAX_SAMPLE_PIXELS) : 1
  const histogram = new Map<number, HistogramEntry>()

  for (let i = 0; i < pixelCount; i += stride) {
    const p = i * 4
    if (pixels[p + 3] < 128) continue // ignore transparent pixels
    const r = pixels[p]
    const g = pixels[p + 1]
    const b = pixels[p + 2]
    const key = (r << 16) | (g << 8) | b
    const existing = histogram.get(key)
    if (existing) existing.count += 1
    else histogram.set(key, { r, g, b, count: 1 })
  }

  return [...histogram.values()]
}

/** Score used to decide which box to split next (pixels × longest channel range). */
function boxScore(entries: HistogramEntry[], start: number, end: number): number {
  let minR = 255
  let maxR = 0
  let minG = 255
  let maxG = 0
  let minB = 255
  let maxB = 0
  let count = 0
  for (let i = start; i < end; i += 1) {
    const e = entries[i]
    if (e.r < minR) minR = e.r
    if (e.r > maxR) maxR = e.r
    if (e.g < minG) minG = e.g
    if (e.g > maxG) maxG = e.g
    if (e.b < minB) minB = e.b
    if (e.b > maxB) maxB = e.b
    count += e.count
  }
  const range = Math.max(maxR - minR, maxG - minG, maxB - minB)
  return count * (range + 1)
}

/** Split a box of histogram entries into two along its longest channel. */
function splitBox(entries: HistogramEntry[], start: number, end: number): [number, number] {
  const slice = entries.slice(start, end)
  let minR = 255
  let maxR = 0
  let minG = 255
  let maxG = 0
  let minB = 255
  let maxB = 0
  for (const e of slice) {
    if (e.r < minR) minR = e.r
    if (e.r > maxR) maxR = e.r
    if (e.g < minG) minG = e.g
    if (e.g > maxG) maxG = e.g
    if (e.b < minB) minB = e.b
    if (e.b > maxB) maxB = e.b
  }
  const ranges = [maxR - minR, maxG - minG, maxB - minB]
  let channel = 0
  if (ranges[1] > ranges[channel]) channel = 1
  if (ranges[2] > ranges[channel]) channel = 2
  const key = channel === 0 ? 'r' : channel === 1 ? 'g' : 'b'
  slice.sort((a, b) => a[key] - b[key] || a.count - b.count)

  let total = 0
  for (const e of slice) total += e.count
  let acc = 0
  let split = Math.floor(slice.length / 2)
  for (let i = 0; i < slice.length; i += 1) {
    acc += slice[i].count
    if (acc * 2 >= total) {
      split = i + 1
      break
    }
  }
  if (split <= 0 || split >= slice.length) split = Math.floor(slice.length / 2)

  for (let i = 0; i < slice.length; i += 1) entries[start + i] = slice[i]
  return [start + split, end]
}

/** Median-cut quantisation down to `maxColors` palette entries. */
function medianCut(entries: HistogramEntry[], maxColors: number): number[][] {
  if (entries.length === 0) return [[0, 0, 0]]
  const boxes: Array<[number, number]> = [[0, entries.length]]

  while (boxes.length < maxColors) {
    let bestIndex = -1
    let bestScore = -1
    for (let i = 0; i < boxes.length; i += 1) {
      const [start, end] = boxes[i]
      if (end - start < 2) continue
      const score = boxScore(entries, start, end)
      if (score > bestScore) {
        bestScore = score
        bestIndex = i
      }
    }
    if (bestIndex === -1) break
    const [start, end] = boxes[bestIndex]
    const [splitAt] = splitBox(entries, start, end)
    boxes.splice(bestIndex, 1, [start, splitAt], [splitAt, end])
  }

  return boxes.map(([start, end]) => {
    let r = 0
    let g = 0
    let b = 0
    let n = 0
    for (let i = start; i < end; i += 1) {
      const e = entries[i]
      r += e.r * e.count
      g += e.g * e.count
      b += e.b * e.count
      n += e.count
    }
    if (n === 0) return [0, 0, 0]
    return [Math.round(r / n), Math.round(g / n), Math.round(b / n)]
  })
}

/** Find the palette index closest to the given colour. */
function nearestIndex(
  palette: number[][],
  r: number,
  g: number,
  b: number,
  cache: Map<number, number>,
): number {
  const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)
  const cached = cache.get(key)
  if (cached !== undefined) return cached
  let best = 0
  let bestDistance = Infinity
  for (let i = 0; i < palette.length; i += 1) {
    const p = palette[i]
    const dr = r - p[0]
    const dg = g - p[1]
    const db = b - p[2]
    const distance = dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114
    if (distance < bestDistance) {
      bestDistance = distance
      best = i
    }
  }
  cache.set(key, best)
  return best
}

/**
 * Quantise RGBA pixel data to at most `maxColors` colours.
 *
 * Fully transparent pixels are mapped to palette index 0 and the caller is
 * expected to treat index 0 as transparent when it builds a GIF.
 */
export function quantize(pixels: Uint8ClampedArray, maxColors: number): QuantizeResult {
  const safeMax = Math.max(2, Math.min(256, Math.floor(maxColors)))
  const histogram = buildHistogram(pixels)
  const palette = medianCut(histogram, safeMax)

  const pixelCount = Math.floor(pixels.length / 4)
  const indices = new Uint8Array(pixelCount)
  const cache = new Map<number, number>()

  for (let i = 0; i < pixelCount; i += 1) {
    const p = i * 4
    if (pixels[p + 3] < 128) {
      indices[i] = 0
      continue
    }
    indices[i] = nearestIndex(palette, pixels[p], pixels[p + 1], pixels[p + 2], cache)
  }

  return { palette, indices }
}

/** Number of distinct opaque colours in RGBA pixel data. */
export function countColors(pixels: Uint8ClampedArray): number {
  return buildHistogram(pixels).length
}
