/**
 * Tests for the marching-squares tracer and the median-cut quantiser.
 *
 * The tracer is checked against shapes whose area is known exactly — a square
 * of ink on a grid has a level set with a known area, and a ring has two
 * contours. The quantiser is checked against a picture with known flat
 * colours.
 */
import { describe, expect, it } from 'vitest'
import {
  buildLuminanceField,
  buildMaskField,
  contoursToSvg,
  quantizePixels,
  rgbToHex,
  shoelace,
  simplifyContours,
  smoothContours,
  traceContours,
  type Field,
} from './vectorize'

/** Build a field from a predicate over grid coordinates. */
function field(width: number, height: number, ink: (x: number, y: number) => boolean): Field {
  const values = new Float32Array(width * height)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      values[y * width + x] = ink(x, y) ? 255 : 0
    }
  }
  return { width, height, values }
}

describe('traceContours', () => {
  it('finds the outline of a solid block of ink', () => {
    const solid = field(10, 10, (x, y) => x >= 3 && x <= 6 && y >= 3 && y <= 6)
    const contours = traceContours(solid, { threshold: 128 })

    expect(contours).toHaveLength(1)
    expect(contours[0].closed).toBe(true)
    // The block spans four cells, so the level set encloses 4 × 4 cells. The
    // corners come out slightly chamfered — the level set cuts the corner
    // cell diagonally, which is what marching squares does.
    expect(contours[0].area).toBeGreaterThan(16 * 0.95)
    expect(contours[0].area).toBeLessThan(16)
  })

  it('finds both the outer and the inner edge of a ring', () => {
    const ring = field(
      12,
      12,
      (x, y) =>
        x >= 2 && x <= 8 && y >= 2 && y <= 8 && !(x >= 4 && x <= 6 && y >= 4 && y <= 6),
    )
    const contours = traceContours(ring, { threshold: 128 })

    expect(contours).toHaveLength(2)
    expect(contours.every((contour) => contour.closed)).toBe(true)

    const areas = contours.map((contour) => contour.area).sort((a, b) => b - a)
    // The outer edge encloses 7 × 7 cells and the hole 3 × 3, minus the
    // small chamfers the corner cells produce.
    expect(areas[0]).toBeGreaterThan(49 * 0.95)
    expect(areas[0]).toBeLessThan(49)
    expect(areas[1]).toBeGreaterThan(9 * 0.9)
    expect(areas[1]).toBeLessThan(9)
  })

  it('finds nothing in a blank field', () => {
    const blank = field(8, 8, () => false)
    expect(traceContours(blank, { threshold: 128 })).toHaveLength(0)
  })

  it('finds nothing when everything is ink', () => {
    const full = field(8, 8, () => true)
    expect(traceContours(full, { threshold: 128 })).toHaveLength(0)
  })

  it('drops contours smaller than the minimum area', () => {
    const small = field(10, 10, (x, y) => x === 4 && y === 4)
    // A single ink point traces a small diamond of half a cell.
    expect(traceContours(small, { threshold: 128, minArea: 0.1 })).toHaveLength(1)
    expect(traceContours(small, { threshold: 128, minArea: 5 })).toHaveLength(0)
  })

  it('moves the level set when the threshold moves', () => {
    // A vertical ramp: the crossing point slides as the threshold changes.
    const ramp: Field = { width: 10, height: 10, values: new Float32Array(100) }
    for (let y = 0; y < 10; y += 1) {
      for (let x = 0; x < 10; x += 1) ramp.values[y * 10 + x] = x * 25
    }

    const low = traceContours(ramp, { threshold: 100 })
    const high = traceContours(ramp, { threshold: 200 })

    expect(low.length).toBeGreaterThan(0)
    expect(high.length).toBeGreaterThan(0)

    // The higher threshold is crossed further to the right.
    const averageX = (contours: typeof low) =>
      contours.reduce(
        (sum, contour) =>
          sum + contour.points.reduce((n, point) => n + point.x, 0) / contour.points.length,
        0,
      ) / Math.max(1, contours.length)

    expect(averageX(high)).toBeGreaterThan(averageX(low))
  })
})

describe('buildLuminanceField', () => {
  it('keeps the requested maximum dimension', () => {
    const pixels = new Uint8ClampedArray(400 * 300 * 4).fill(255)
    const built = buildLuminanceField(pixels, 400, 300, 100)

    expect(Math.max(built.width, built.height)).toBe(100)
    expect(built.width).toBe(100)
    expect(built.height).toBe(75)
  })

  it('treats transparent pixels as blank', () => {
    const pixels = new Uint8ClampedArray(4)
    // Fully transparent black.
    const built = buildLuminanceField(pixels, 2, 2, 10)
    expect(built.values[0]).toBe(0)
  })
})

describe('buildMaskField', () => {
  it('marks only the pixels of the requested colour', () => {
    // Two pixels: index 0 and index 1.
    const indices = new Uint8Array([0, 1, 0, 1])
    const mask = buildMaskField(indices, 2, 2, 10, 1)

    expect(mask.width).toBe(2)
    expect(mask.height).toBe(2)
    expect(mask.values[0]).toBe(0)
    expect(mask.values[1]).toBe(1)
    expect(mask.values[2]).toBe(0)
    expect(mask.values[3]).toBe(1)
  })
})

describe('quantizePixels', () => {
  it('keeps flat colours apart', () => {
    const pixels = new Uint8ClampedArray([
      255, 0, 0, 255,
      0, 255, 0, 255,
      0, 0, 255, 255,
      255, 255, 255, 255,
    ])
    const result = quantizePixels(pixels, 4)

    expect(result.palette).toHaveLength(4)
    expect(result.indices).toHaveLength(4)
    expect(new Set(result.indices)).toHaveLength(4)
  })

  it('merges near-identical colours', () => {
    const pixels = new Uint8ClampedArray([
      250, 10, 10, 255,
      252, 12, 8, 255,
      248, 9, 11, 255,
    ])
    const result = quantizePixels(pixels, 4)

    expect(result.palette).toHaveLength(1)
    expect(new Set(result.indices).size).toBe(1)
  })

  it('marks transparent pixels as transparent', () => {
    const pixels = new Uint8ClampedArray([255, 0, 0, 0])
    const result = quantizePixels(pixels, 4)

    expect(result.indices[0]).toBe(255)
  })
})

describe('rgbToHex', () => {
  it('formats a colour as six hex digits', () => {
    expect(rgbToHex([255, 0, 0])).toBe('#ff0000')
    expect(rgbToHex([0, 128, 255])).toBe('#0080ff')
  })
})

describe('simplifyContours and smoothContours', () => {
  it('removes points that sit on a straight line', () => {
    const contour = {
      points: [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 2, y: 0 },
        { x: 3, y: 0 },
        { x: 4, y: 0 },
      ],
      closed: false,
      area: 0,
    }

    expect(simplifyContours([contour], 0.1)[0].points).toHaveLength(2)
  })

  it('keeps the shape area when smoothing a square', () => {
    const square = {
      points: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
        { x: 0, y: 10 },
      ],
      closed: true,
      area: 100,
    }

    const smoothed = smoothContours([square], 2)
    expect(smoothed[0].points.length).toBeGreaterThan(square.points.length)
    // Corner cutting shrinks a square slightly, but not by much.
    expect(Math.abs(shoelace(smoothed[0].points))).toBeLessThan(100)
    expect(Math.abs(shoelace(smoothed[0].points))).toBeGreaterThan(90)
  })
})

describe('contoursToSvg', () => {
  it('writes one filled path per group', () => {
    const square = {
      points: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
        { x: 0, y: 10 },
      ],
      closed: true,
      area: 100,
    }

    const svg = contoursToSvg([{ fill: '#ff0000', contours: [square] }], 20, 20)

    expect(svg).toContain('<svg')
    expect(svg).toContain('viewBox="0 0 20 20"')
    expect(svg).toContain('fill="#ff0000"')
    expect(svg).toContain('fill-rule="evenodd"')
    expect(svg.match(/<path/g)).toHaveLength(1)
  })

  it('strokes open contours instead of filling them', () => {
    const open = {
      points: [
        { x: 0, y: 0 },
        { x: 10, y: 5 },
      ],
      closed: false,
      area: 0,
    }

    const svg = contoursToSvg([{ fill: '#ff0000', contours: [open] }], 20, 20)
    expect(svg).toContain('stroke="#171717"')
    expect(svg).toContain('fill="none"')
  })
})
