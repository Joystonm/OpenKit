/**
 * Trace a bitmap into vector contours with the marching-squares algorithm.
 *
 * The pipeline is the one a vectoriser uses: build a scalar field from the
 * picture, find the level set at a threshold, chain the little line segments
 * the cells produce into polylines, then simplify and smooth those polylines
 * so the result is a handful of tidy paths instead of thousands of points.
 *
 * For a colour trace the picture is reduced to a palette with a median-cut
 * quantiser and each palette colour gets its own binary mask, which is traced
 * in exactly the same way.
 *
 * Everything here is plain arithmetic on typed arrays — no canvas, no DOM.
 */

/** A point in grid coordinates. */
export type Point = { x: number; y: number }

/** One traced contour. Closed contours are filled; open ones are stroked. */
export interface Contour {
  points: Point[]
  closed: boolean
  /** Absolute area in grid cells, computed with the shoelace formula. */
  area: number
}

/** A set of contours that share one fill colour. */
export interface ContourGroup {
  fill: string
  contours: Contour[]
}

/** Options for {@link traceContours}. */
export interface TraceOptions {
  /** The level to trace. Values above it count as "ink". */
  threshold: number
  /** Discard contours smaller than this many grid cells. */
  minArea?: number
}

/* -------------------------------------------------------------------------- */
/*                              Field construction                             */
/* -------------------------------------------------------------------------- */

/** A scalar field sampled on a regular grid. */
export interface Field {
  width: number
  height: number
  values: Float32Array
}

/**
 * Build a luminance field from RGBA pixels.
 *
 * The picture is resampled to at most `maxDimension` pixels on its longest
 * side, so the trace cost does not depend on the resolution of the original.
 * Alpha is used as a luminance mask where the picture has transparency, so a
 * cut-out logo traces as its shape rather than as a rectangle.
 */
export function buildLuminanceField(
  pixels: Uint8ClampedArray,
  sourceWidth: number,
  sourceHeight: number,
  maxDimension: number,
): Field {
  const { width, height, values } = buildField(
    pixels,
    sourceWidth,
    sourceHeight,
    maxDimension,
    4,
    (red, green, blue, alpha) => (0.299 * red + 0.587 * green + 0.114 * blue) * alpha,
  )
  return { width, height, values }
}

/**
 * Build a binary field that is 1 where a sampled cell belongs to the given
 * palette index and 0 everywhere else.
 */
export function buildMaskField(
  indices: Uint8Array,
  sourceWidth: number,
  sourceHeight: number,
  maxDimension: number,
  target: number,
): Field {
  const { width, height, values } = buildField(
    indices,
    sourceWidth,
    sourceHeight,
    maxDimension,
    1,
    (index) => (index === target ? 1 : 0),
  )
  return { width, height, values }
}

/** Resample a source buffer onto a grid and evaluate a per-pixel function. */
function buildField(
  source: Uint8ClampedArray | Uint8Array,
  sourceWidth: number,
  sourceHeight: number,
  maxDimension: number,
  stride: number,
  evaluate: (r: number, g: number, b: number, a: number) => number,
): { width: number; height: number; values: Float32Array } {
  const longest = Math.max(sourceWidth, sourceHeight)
  const scale = longest > maxDimension ? maxDimension / longest : 1
  const width = Math.max(2, Math.round(sourceWidth * scale))
  const height = Math.max(2, Math.round(sourceHeight * scale))

  const values = new Float32Array(width * height)

  for (let y = 0; y < height; y += 1) {
    // Sample the middle of each target row so thin lines are not missed.
    const sy = Math.min(sourceHeight - 1, Math.floor((y + 0.5) * (sourceHeight / height)))
    for (let x = 0; x < width; x += 1) {
      const sx = Math.min(sourceWidth - 1, Math.floor((x + 0.5) * (sourceWidth / width)))
      const offset = (sy * sourceWidth + sx) * stride

      values[y * width + x] = evaluate(
        source[offset],
        source[offset + 1] ?? 0,
        source[offset + 2] ?? 0,
        source[offset + 3] ?? 0,
      )
    }
  }

  return { width, height, values }
}

/* -------------------------------------------------------------------------- */
/*                              Colour quantisation                            */
/* -------------------------------------------------------------------------- */

/** An RGB triple. */
export type Rgb = [number, number, number]

/** The result of reducing a picture to a palette. */
export interface Quantised {
  /** The palette, one entry per colour. */
  palette: Rgb[]
  /** One palette index per pixel; 255 marks a fully transparent pixel. */
  indices: Uint8Array
}

/** The index used for pixels that carry no colour at all. */
export const TRANSPARENT_INDEX = 255

/**
 * Reduce a picture to a palette with a median-cut quantiser.
 *
 * The colour cube is split repeatedly along its longest axis at the median,
 * which keeps the dominant colours and gives every palette entry a roughly
 * equal share of the picture — the behaviour a vectoriser needs so that a
 * brand colour survives.
 */
export function quantizePixels(pixels: Uint8ClampedArray, count: number): Quantised {
  const target = Math.max(2, Math.min(32, Math.round(count)))
  const pixelCount = pixels.length / 4

  // Collect the opaque colours, sampling at most 24,000 of them.
  const stride = Math.max(1, Math.floor(pixelCount / 24000))
  const samples: number[][] = []
  for (let i = 0; i < pixelCount; i += stride) {
    const offset = i * 4
    if (pixels[offset + 3] < 8) continue
    samples.push([pixels[offset], pixels[offset + 1], pixels[offset + 2]])
  }

  if (samples.length === 0) {
    return { palette: [[0, 0, 0]], indices: new Uint8Array(pixelCount).fill(TRANSPARENT_INDEX) }
  }

  // Each box holds the indices of the samples it covers.
  let boxes: number[][] = [samples.map((_, index) => index)]

  // Colours closer together than this are the same colour as far as the
  // trace is concerned, so a box this narrow is never split.
  const MIN_RANGE = 8

  while (boxes.length < target) {
    // Split the box with the widest colour range.
    let widest = -1
    let widestRange = -1
    for (let i = 0; i < boxes.length; i += 1) {
      const box = boxes[i]
      if (box.length < 2) continue
      const range = longestAxisRange(box, samples)
      if (range.axisRange > widestRange) {
        widestRange = range.axisRange
        widest = i
      }
    }
    if (widest === -1 || widestRange < MIN_RANGE) break

    const box = boxes[widest]
    const range = longestAxisRange(box, samples)
    const sorted = box.slice().sort((a, b) => samples[a][range.axis] - samples[b][range.axis])
    const middle = Math.floor(sorted.length / 2)
    boxes = boxes.filter((_, index) => index !== widest)
    boxes.push(sorted.slice(0, middle))
    boxes.push(sorted.slice(middle))
  }

  const palette: Rgb[] = boxes.map((box) => {
    let red = 0
    let green = 0
    let blue = 0
    for (const index of box) {
      red += samples[index][0]
      green += samples[index][1]
      blue += samples[index][2]
    }
    const size = Math.max(1, box.length)
    return [
      Math.round(red / size),
      Math.round(green / size),
      Math.round(blue / size),
    ] as Rgb
  })

  const indices = new Uint8Array(pixelCount)
  for (let i = 0; i < pixelCount; i += 1) {
    const offset = i * 4
    if (pixels[offset + 3] < 8) {
      indices[i] = TRANSPARENT_INDEX
      continue
    }
    let best = 0
    let bestDistance = Infinity
    for (let p = 0; p < palette.length; p += 1) {
      const dr = pixels[offset] - palette[p][0]
      const dg = pixels[offset + 1] - palette[p][1]
      const db = pixels[offset + 2] - palette[p][2]
      const distance = dr * dr + dg * dg + db * db
      if (distance < bestDistance) {
        bestDistance = distance
        best = p
      }
    }
    indices[i] = best
  }

  return { palette, indices }
}

/** The longest colour axis of a set of samples, and the range along it. */
function longestAxisRange(
  box: number[],
  samples: number[][],
): { axis: 0 | 1 | 2; axisRange: number } {
  let minR = Infinity
  let maxR = -Infinity
  let minG = Infinity
  let maxG = -Infinity
  let minB = Infinity
  let maxB = -Infinity

  for (const index of box) {
    const [r, g, b] = samples[index]
    if (r < minR) minR = r
    if (r > maxR) maxR = r
    if (g < minG) minG = g
    if (g > maxG) maxG = g
    if (b < minB) minB = b
    if (b > maxB) maxB = b
  }

  const rangeR = maxR - minR
  const rangeG = maxG - minG
  const rangeB = maxB - minB

  if (rangeG >= rangeR && rangeG >= rangeB) return { axis: 1, axisRange: rangeG }
  if (rangeB >= rangeR && rangeB >= rangeG) return { axis: 2, axisRange: rangeB }
  return { axis: 0, axisRange: rangeR }
}

/** Format a colour triple as a hex string. */
export function rgbToHex([red, green, blue]: Rgb): string {
  const part = (value: number) =>
    Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0')
  return `#${part(red)}${part(green)}${part(blue)}`
}

/* -------------------------------------------------------------------------- */
/*                               Marching squares                              */
/* -------------------------------------------------------------------------- */

/** Interpolate the crossing point on an edge between two corner values. */
function crossing(from: number, to: number, threshold: number): number {
  const difference = to - from
  if (difference === 0) return 0.5
  const t = (threshold - from) / difference
  return Math.min(1, Math.max(0, t))
}

/** A key that identifies a point exactly, used to chain segments. */
function pointKey(x: number, y: number): string {
  return `${x.toFixed(6)},${y.toFixed(6)}`
}

/**
 * Trace the level set of a field.
 *
 * Each cell of the grid contributes at most two line segments; the segments
 * are then chained by matching their endpoints, which is exact because two
 * neighbouring cells interpolate the same crossing point the same way.
 */
export function traceContours(field: Field, options: TraceOptions): Contour[] {
  const { width, height, values } = field
  const threshold = options.threshold
  const minArea = options.minArea ?? 0

  // The segment list, plus a map from a starting point to the segments that
  // begin there so the chain can be walked.
  const segs: { ax: number; ay: number; bx: number; by: number }[] = []
  const starts = new Map<string, number[]>()

  const addSegment = (ax: number, ay: number, bx: number, by: number) => {
    const index = segs.length
    segs.push({ ax, ay, bx, by })
    const key = pointKey(ax, ay)
    const list = starts.get(key)
    if (list) list.push(index)
    else starts.set(key, [index])
  }

  const valueAt = (x: number, y: number) => values[y * width + x]

  for (let y = 0; y < height - 1; y += 1) {
    for (let x = 0; x < width - 1; x += 1) {
      const a = valueAt(x, y)
      const b = valueAt(x + 1, y)
      const c = valueAt(x + 1, y + 1)
      const d = valueAt(x, y + 1)

      const index =
        (a > threshold ? 8 : 0) |
        (b > threshold ? 4 : 0) |
        (c > threshold ? 2 : 0) |
        (d > threshold ? 1 : 0)

      if (index === 0 || index === 15) continue

      // Interpolated crossing point on each of the four edges.
      const topX = x + crossing(a, b, threshold)
      const top = { x: topX, y }
      const rightY = y + crossing(b, c, threshold)
      const right = { x: x + 1, y: rightY }
      const bottomX = x + crossing(d, c, threshold)
      const bottom = { x: bottomX, y: y + 1 }
      const leftY = y + crossing(a, d, threshold)
      const left = { x, y: leftY }

      // The case table is oriented so that the "ink" side is always on the
      // right of the segment, which keeps the chains consistent: two cells
      // that share an edge always produce the same crossing point, and the
      // segments that meet there run in the same direction.
      switch (index) {
        case 1:
          addSegment(left.x, left.y, bottom.x, bottom.y)
          break
        case 2:
          addSegment(bottom.x, bottom.y, right.x, right.y)
          break
        case 3:
          addSegment(left.x, left.y, right.x, right.y)
          break
        case 4:
          addSegment(right.x, right.y, top.x, top.y)
          break
        case 5:
          // Saddle point: two separate segments, resolved consistently.
          addSegment(right.x, right.y, top.x, top.y)
          addSegment(left.x, left.y, bottom.x, bottom.y)
          break
        case 6:
          addSegment(bottom.x, bottom.y, top.x, top.y)
          break
        case 7:
          addSegment(left.x, left.y, top.x, top.y)
          break
        case 8:
          addSegment(top.x, top.y, left.x, left.y)
          break
        case 9:
          addSegment(top.x, top.y, bottom.x, bottom.y)
          break
        case 10:
          addSegment(top.x, top.y, left.x, left.y)
          addSegment(bottom.x, bottom.y, right.x, right.y)
          break
        case 11:
          addSegment(top.x, top.y, right.x, right.y)
          break
        case 12:
          addSegment(right.x, right.y, left.x, left.y)
          break
        case 13:
          addSegment(right.x, right.y, bottom.x, bottom.y)
          break
        case 14:
          addSegment(bottom.x, bottom.y, left.x, left.y)
          break
        default:
          break
      }
    }
  }

  // Chain the segments into polylines.
  const used = new Uint8Array(segs.length)
  const contours: Contour[] = []

  for (let start = 0; start < segs.length; start += 1) {
    if (used[start]) continue

    const points: Point[] = []
    let current = start
    let closed = false

    for (;;) {
      const segment = segs[current]
      used[current] = 1
      points.push({ x: segment.ax, y: segment.ay })

      const nextKey = pointKey(segment.bx, segment.by)
      const candidates = starts.get(nextKey)
      let next = -1
      if (candidates) {
        for (const candidate of candidates) {
          if (!used[candidate]) {
            next = candidate
            break
          }
        }
      }

      if (next === -1) {
        // The chain ends here. If it ends where it began it is a loop.
        const first = points[0]
        if (
          points.length > 2 &&
          Math.abs(segment.bx - first.x) < 1e-6 &&
          Math.abs(segment.by - first.y) < 1e-6
        ) {
          closed = true
        } else {
          points.push({ x: segment.bx, y: segment.by })
        }
        break
      }

      if (next === start) {
        closed = true
        break
      }

      current = next
    }

    if (points.length < 2) continue

    const area = Math.abs(shoelace(points))
    if (area < minArea) continue

    contours.push({ points, closed, area })
  }

  return contours
}

/** The absolute area enclosed by a polygon, using the shoelace formula. */
export function shoelace(points: Point[]): number {
  let total = 0
  for (let i = 0; i < points.length; i += 1) {
    const current = points[i]
    const next = points[(i + 1) % points.length]
    total += current.x * next.y - next.x * current.y
  }
  return total / 2
}

/* -------------------------------------------------------------------------- */
/*                              Simplify and smooth                           */
/* -------------------------------------------------------------------------- */

/** Perpendicular distance from a point to the segment `a`–`b`. */
function perpendicularDistance(point: Point, a: Point, b: Point): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lengthSquared = dx * dx + dy * dy
  if (lengthSquared === 0) {
    return Math.hypot(point.x - a.x, point.y - a.y)
  }
  const t = Math.min(1, Math.max(0, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared))
  return Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy))
}

/** Ramer–Douglas–Peucker simplification of one polyline. */
function simplifyLine(points: Point[], epsilon: number): Point[] {
  if (points.length < 3 || epsilon <= 0) return points

  const keep = new Uint8Array(points.length)
  keep[0] = 1
  keep[points.length - 1] = 1

  const stack: [number, number][] = [[0, points.length - 1]]
  while (stack.length > 0) {
    const [from, to] = stack.pop() as [number, number]
    let furthest = -1
    let furthestDistance = 0
    for (let i = from + 1; i < to; i += 1) {
      const distance = perpendicularDistance(points[i], points[from], points[to])
      if (distance > furthestDistance) {
        furthestDistance = distance
        furthest = i
      }
    }
    if (furthest > 0 && furthestDistance > epsilon) {
      keep[furthest] = 1
      stack.push([from, furthest], [furthest, to])
    }
  }

  return points.filter((_, index) => keep[index] === 1)
}

/** Simplify every contour, dropping the ones that collapse to nothing. */
export function simplifyContours(contours: Contour[], epsilon: number): Contour[] {
  if (epsilon <= 0) return contours
  const out: Contour[] = []
  for (const contour of contours) {
    const points = simplifyLine(contour.points, epsilon)
    if (points.length < 2) continue
    out.push({ ...contour, points, area: Math.abs(shoelace(points)) })
  }
  return out
}

/** One round of Chaikin corner cutting. */
function chaikinOnce(points: Point[], closed: boolean): Point[] {
  const out: Point[] = []
  const count = points.length
  if (count < 3) return points

  if (!closed) out.push(points[0])
  const limit = closed ? count : count - 1
  for (let i = 0; i < limit; i += 1) {
    const current = points[i]
    const next = points[(i + 1) % count]
    out.push({
      x: 0.75 * current.x + 0.25 * next.x,
      y: 0.75 * current.y + 0.25 * next.y,
    })
    out.push({
      x: 0.25 * current.x + 0.75 * next.x,
      y: 0.25 * current.y + 0.75 * next.y,
    })
  }
  if (!closed) out.push(points[count - 1])
  return out
}

/** The centroid of a set of points. */
function centroid(points: Point[]): Point {
  let x = 0
  let y = 0
  for (const point of points) {
    x += point.x
    y += point.y
  }
  const count = Math.max(1, points.length)
  return { x: x / count, y: y / count }
}

/**
 * Smooth every contour with `iterations` rounds of Chaikin corner cutting.
 *
 * Corner cutting rounds the outline but also shrinks it, so each closed
 * contour is scaled back up about its centroid afterwards. The trace keeps
 * the size of the shape it came from while gaining the smooth outline.
 */
export function smoothContours(contours: Contour[], iterations: number): Contour[] {
  let current = contours
  for (let round = 0; round < iterations; round += 1) {
    current = current.map((contour) => {
      const points = chaikinOnce(contour.points, contour.closed)
      if (!contour.closed || contour.area <= 0) {
        return { ...contour, points }
      }

      const newArea = Math.abs(shoelace(points))
      if (newArea <= 0) return { ...contour, points }

      const scale = Math.sqrt(contour.area / newArea)
      const centre = centroid(points)
      const restored = points.map((point) => ({
        x: centre.x + (point.x - centre.x) * scale,
        y: centre.y + (point.y - centre.y) * scale,
      }))

      return { ...contour, points: restored }
    })
  }
  return current
}

/* -------------------------------------------------------------------------- */
/*                                    Output                                  */
/* -------------------------------------------------------------------------- */

/** Round a coordinate to two decimals so the SVG stays readable. */
function round(value: number): number {
  return Math.round(value * 100) / 100
}

/** Build the `d` attribute for one contour. */
export function contourPath(contour: Contour): string {
  if (contour.points.length === 0) return ''
  const [first, ...rest] = contour.points
  let d = `M${round(first.x)} ${round(first.y)}`
  for (const point of rest) d += `L${round(point.x)} ${round(point.y)}`
  if (contour.closed) d += 'Z'
  return d
}

/**
 * Render traced contours as an SVG document.
 *
 * Each group becomes one filled path using the even-odd rule, so a shape with
 * a hole in it comes out right without needing the holes wound the other way.
 * Open contours — the ones that run off the edge of the picture — are stroked.
 */
export function contoursToSvg(
  groups: ContourGroup[],
  width: number,
  height: number,
  options: { stroke?: string; strokeWidth?: number } = {},
): string {
  const stroke = options.stroke ?? '#171717'
  const strokeWidth = options.strokeWidth ?? 1

  const parts: string[] = []
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`,
  )

  for (const group of groups) {
    const closed = group.contours.filter((contour) => contour.closed)
    const open = group.contours.filter((contour) => !contour.closed)

    if (closed.length > 0) {
      const d = closed.map(contourPath).join(' ')
      parts.push(`<path d="${d}" fill="${group.fill}" fill-rule="evenodd" stroke="none"/>`)
    }

    if (open.length > 0) {
      const d = open.map(contourPath).join(' ')
      parts.push(
        `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linejoin="round" stroke-linecap="round"/>`,
      )
    }
  }

  parts.push('</svg>')
  return parts.join('\n')
}
