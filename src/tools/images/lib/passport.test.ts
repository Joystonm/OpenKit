/**
 * Tests for the passport photo arithmetic.
 *
 * These check the numbers a photo lab would check: the pixel size at a given
 * resolution, the crop that keeps the aspect ratio, and the tiling of a
 * print sheet.
 */
import { describe, expect, it } from 'vitest'
import {
  aspectForSpec,
  cropRect,
  layoutSheet,
  PASSPORT_SPECS,
  pixelsForSpec,
  SHEET_SIZES,
} from './passport'

describe('PASSPORT_SPECS', () => {
  it('has a unique id for every size', () => {
    const ids = PASSPORT_SPECS.map((spec) => spec.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('gives every size a positive size in millimetres', () => {
    for (const spec of PASSPORT_SPECS) {
      expect(spec.widthMm).toBeGreaterThan(0)
      expect(spec.heightMm).toBeGreaterThan(0)
    }
  })
})

describe('pixelsForSpec', () => {
  it('converts millimetres to pixels at 300 dpi', () => {
    const spec = PASSPORT_SPECS.find((entry) => entry.id === '35x45')!
    const size = pixelsForSpec(spec, 300)

    // 35 mm is 1.37795 inches, so 413 pixels at 300 dpi.
    expect(size.width).toBe(413)
    expect(size.height).toBe(531)
  })

  it('roughly doubles the pixel count when the resolution doubles', () => {
    const spec = PASSPORT_SPECS.find((entry) => entry.id === '35x45')!
    const low = pixelsForSpec(spec, 150)
    const high = pixelsForSpec(spec, 300)

    // Rounding to whole pixels means the double is not always exact.
    expect(Math.abs(high.width - low.width * 2)).toBeLessThanOrEqual(1)
    expect(Math.abs(high.height - low.height * 2)).toBeLessThanOrEqual(1)
  })

  it('keeps the square size square', () => {
    const spec = PASSPORT_SPECS.find((entry) => entry.id === '2x2in')!
    const size = pixelsForSpec(spec, 300)
    expect(size.width).toBe(size.height)
  })
})

describe('aspectForSpec', () => {
  it('is the width divided by the height', () => {
    const spec = PASSPORT_SPECS.find((entry) => entry.id === '35x45')!
    expect(aspectForSpec(spec)).toBeCloseTo(35 / 45, 6)
  })
})

describe('cropRect', () => {
  it('cuts the largest rectangle with the wanted aspect', () => {
    const crop = cropRect(1000, 1000, 1, 1, 0, 0)

    expect(crop.width / crop.height).toBeCloseTo(1, 6)
    expect(crop.width).toBeCloseTo(1000, 6)
  })

  it('fills the shorter side when the picture is wide', () => {
    const crop = cropRect(1000, 500, 1, 1, 0, 0)

    expect(crop.height).toBeCloseTo(500, 6)
    expect(crop.width).toBeCloseTo(500, 6)
    expect(crop.x).toBeCloseTo(250, 6)
  })

  it('keeps the crop inside the picture', () => {
    const crop = cropRect(800, 600, 0.78, 1.4, 0.5, -0.5)

    expect(crop.x).toBeGreaterThanOrEqual(0)
    expect(crop.y).toBeGreaterThanOrEqual(0)
    expect(crop.x + crop.width).toBeLessThanOrEqual(800)
    expect(crop.y + crop.height).toBeLessThanOrEqual(600)
  })

  it('makes the crop smaller when zoomed in', () => {
    const wide = cropRect(1000, 1000, 1, 1, 0, 0)
    const tight = cropRect(1000, 1000, 1, 2, 0, 0)

    expect(tight.width).toBeCloseTo(wide.width / 2, 6)
    expect(tight.height).toBeCloseTo(wide.height / 2, 6)
  })

  it('moves the crop to the right when the offset is positive', () => {
    const centred = cropRect(1000, 500, 0.5, 1, 0, 0)
    const right = cropRect(1000, 500, 0.5, 1, 0.5, 0)

    expect(right.x).toBeGreaterThan(centred.x)
  })
})

describe('layoutSheet', () => {
  it('fits as many photos as the sheet allows', () => {
    // A 4 × 6 inch sheet at 300 dpi is 1200 × 1800 pixels.
    const placements = layoutSheet(1200, 1800, 413, 531, 25)

    expect(placements.length).toBe(6)
    expect(placements.every((tile) => tile.width === 413 && tile.height === 531)).toBe(true)
  })

  it('places every photo inside the sheet', () => {
    const placements = layoutSheet(1200, 1800, 413, 531, 25)

    for (const tile of placements) {
      expect(tile.x).toBeGreaterThanOrEqual(0)
      expect(tile.y).toBeGreaterThanOrEqual(0)
      expect(tile.x + tile.width).toBeLessThanOrEqual(1200)
      expect(tile.y + tile.height).toBeLessThanOrEqual(1800)
    }
  })

  it('never overlaps two photos', () => {
    const placements = layoutSheet(1200, 1800, 413, 531, 25)

    for (let i = 0; i < placements.length; i += 1) {
      for (let j = i + 1; j < placements.length; j += 1) {
        const a = placements[i]
        const b = placements[j]
        const overlaps =
          a.x < b.x + b.width &&
          b.x < a.x + a.width &&
          a.y < b.y + b.height &&
          b.y < a.y + a.height
        expect(overlaps).toBe(false)
      }
    }
  })

  it('gives every photo a column and a row', () => {
    const placements = layoutSheet(1200, 1800, 413, 531, 25)
    const columns = new Set(placements.map((tile) => tile.column))
    const rows = new Set(placements.map((tile) => tile.row))

    expect(columns.size * rows.size).toBe(placements.length)
  })

  it('returns nothing for a photo with no size', () => {
    expect(layoutSheet(1200, 1800, 0, 531, 25)).toHaveLength(0)
  })
})

describe('SHEET_SIZES', () => {
  it('gives every sheet a unique id and a real size', () => {
    const ids = SHEET_SIZES.map((sheet) => sheet.id)
    expect(new Set(ids).size).toBe(ids.length)

    for (const sheet of SHEET_SIZES) {
      expect(sheet.widthIn).toBeGreaterThan(0)
      expect(sheet.heightIn).toBeGreaterThan(0)
    }
  })
})
