import { describe, expect, it } from 'vitest'
import {
  applyBrightnessContrast,
  bayerMatrix,
  bayerThreshold,
  BLEND_MODES,
  BLEND_MODE_NOTES,
  floydSteinbergDither,
  hexToRgb,
  invertValue,
  luminance,
  maskAlpha,
  medianCutPalette,
  nearestPaletteIndex,
  orderedDither,
  paletteToHexList,
  quantiseToPalette,
  rgbToHex,
  sepiaPixel,
  vignetteFactor,
} from './lib'
import { w2ImagesTools } from './index'

/** Build an RGBA buffer from a list of pixels. */
function rgba(pixels: Array<[number, number, number, number]>): Uint8ClampedArray {
  const buffer = new Uint8ClampedArray(pixels.length * 4)
  pixels.forEach(([r, g, b, a], index) => {
    buffer[index * 4] = r
    buffer[index * 4 + 1] = g
    buffer[index * 4 + 2] = b
    buffer[index * 4 + 3] = a
  })
  return buffer
}

describe('ordered dithering', () => {
  it('uses every level of the Bayer matrix exactly once', () => {
    const matrix = bayerMatrix(4)
    expect(matrix).toHaveLength(16)
    expect(new Set(matrix).size).toBe(16)
    expect(bayerThreshold(0, 0, 4)).toBeCloseTo(0.5 / 16)
    expect(bayerThreshold(1, 0, 4)).toBeCloseTo(8.5 / 16)
  })

  it('keeps every threshold between zero and one', () => {
    const thresholds = Array.from({ length: 16 }, (_, index) =>
      bayerThreshold(index % 4, Math.floor(index / 4), 4),
    )
    expect(thresholds.every((value) => value > 0 && value < 1)).toBe(true)
  })

  it('turns pixels into pure black and pure white', () => {
    const white = rgba([
      [255, 255, 255, 255],
      [255, 255, 255, 255],
      [255, 255, 255, 255],
      [255, 255, 255, 255],
    ])
    const ditheredWhite = orderedDither(white, 2, 2, 2)
    expect([...ditheredWhite]).toEqual(new Array(16).fill(255))

    const grey = rgba([
      [128, 128, 128, 255],
      [128, 128, 128, 255],
      [128, 128, 128, 255],
      [128, 128, 128, 255],
    ])
    const ditheredGrey = orderedDither(grey, 2, 2, 2)
    const values = [...ditheredGrey].filter((_, index) => index % 4 === 0)
    expect(new Set(values)).toEqual(new Set([0, 255]))
  })
})

describe('Floyd–Steinberg dithering', () => {
  it('keeps a white picture white', () => {
    const white = rgba([
      [255, 255, 255, 255],
      [255, 255, 255, 255],
      [255, 255, 255, 255],
      [255, 255, 255, 255],
    ])
    const out = floydSteinbergDither(white, 2, 2)
    expect([...out]).toEqual(new Array(16).fill(255))
  })

  it('spreads the rounding error over the pixels that follow', () => {
    const grey = rgba(Array.from({ length: 16 }, () => [128, 128, 128, 255]))
    const out = floydSteinbergDither(grey, 4, 4)
    const values = [...out].filter((_, index) => index % 4 === 0)
    expect(new Set(values)).toEqual(new Set([0, 255]))
  })
})

describe('median cut quantisation', () => {
  const threeColours = rgba([
    [255, 0, 0, 255],
    [255, 0, 0, 255],
    [0, 255, 0, 255],
    [0, 255, 0, 255],
    [0, 0, 255, 255],
  ])

  it('builds a palette of the requested size', () => {
    const palette = medianCutPalette(threeColours, 3)
    expect(palette).toHaveLength(3)
    expect(paletteToHexList(palette).sort()).toEqual(['#0000ff', '#00ff00', '#ff0000'])
  })

  it('never returns more colours than asked for', () => {
    expect(medianCutPalette(threeColours, 2)).toHaveLength(2)
    expect(medianCutPalette(threeColours, 1)).toHaveLength(1)
  })

  it('finds the closest palette colour for a pixel', () => {
    const palette = medianCutPalette(threeColours, 3)
    const redIndex = palette.findIndex((colour) => colour.r === 255 && colour.g === 0)
    expect(nearestPaletteIndex(255, 0, 0, palette)).toBe(redIndex)
    expect(nearestPaletteIndex(0, 0, 250, palette)).not.toBe(redIndex)
  })

  it('snaps every pixel onto the palette', () => {
    const palette = medianCutPalette(threeColours, 3)
    const out = quantiseToPalette(threeColours, palette)
    const first = { r: out[0], g: out[1], b: out[2] }
    expect(
      palette.some(
        (colour) => colour.r === first.r && colour.g === first.g && colour.b === first.b,
      ),
    ).toBe(true)
  })
})

describe('colour helpers', () => {
  it('round trips hex colours', () => {
    expect(rgbToHex(255, 170, 0)).toBe('#ffaa00')
    expect(hexToRgb('#ffaa00')).toEqual({ r: 255, g: 170, b: 0 })
    expect(hexToRgb('#abc')).toEqual({ r: 170, g: 187, b: 204 })
  })

  it('measures the luminance of a pixel', () => {
    expect(luminance(255, 255, 255)).toBeCloseTo(255)
    expect(luminance(0, 0, 0)).toBe(0)
    expect(luminance(255, 0, 0)).toBeCloseTo(54.213)
  })
})

describe('tone changes', () => {
  it('tones a pixel towards sepia', () => {
    expect(sepiaPixel({ r: 0, g: 0, b: 0 }, 1)).toEqual({ r: 0, g: 0, b: 0 })
    expect(sepiaPixel({ r: 255, g: 0, b: 0 }, 1)).toEqual({ r: 100, g: 89, b: 69 })
    expect(sepiaPixel({ r: 255, g: 0, b: 0 }, 0)).toEqual({ r: 255, g: 0, b: 0 })
  })

  it('inverts a channel', () => {
    expect(invertValue(0)).toBe(255)
    expect(invertValue(255)).toBe(0)
    expect(invertValue(128)).toBe(127)
  })

  it('applies brightness and contrast around mid grey', () => {
    expect(applyBrightnessContrast(128, 0, 0)).toBe(128)
    expect(applyBrightnessContrast(128, 100, 0)).toBe(255)
    expect(applyBrightnessContrast(128, -100, 0)).toBe(0)
    expect(applyBrightnessContrast(128, 0, 100)).toBe(129)
    expect(applyBrightnessContrast(128, 0, -100)).toBe(128)
    expect(applyBrightnessContrast(200, 0, -100)).toBe(128)
  })
})

describe('vignette and mask maths', () => {
  it('darkens the corners more than the centre', () => {
    expect(vignetteFactor(0, 100, 0.5)).toBe(1)
    expect(vignetteFactor(50, 100, 1)).toBe(0.75)
    expect(vignetteFactor(100, 100, 0.5)).toBe(0.5)
    expect(vignetteFactor(200, 100, 1)).toBe(0)
  })

  it('turns a luminance mask into an alpha', () => {
    expect(maskAlpha(255, 1, false)).toBe(1)
    expect(maskAlpha(0, 1, false)).toBe(0)
    expect(maskAlpha(0, 1, true)).toBe(1)
    expect(maskAlpha(255, 0.5, false)).toBe(0.5)
  })
})

describe('blend modes', () => {
  it('lists every Canvas blend mode with a note', () => {
    expect(BLEND_MODES).toHaveLength(15)
    expect(BLEND_MODES).toContain('multiply')
    expect(BLEND_MODES).toContain('screen')
    expect(BLEND_MODES).toContain('overlay')
    expect(BLEND_MODES).toContain('luminosity')
    expect(BLEND_MODES.every((mode) => BLEND_MODE_NOTES[mode].length > 0)).toBe(true)
  })
})

describe('catalogue', () => {
  it('registers ten tools with unique img- slugs', () => {
    expect(w2ImagesTools).toHaveLength(10)
    const slugs = w2ImagesTools.map((tool) => tool.slug)
    expect(new Set(slugs).size).toBe(10)
    expect(slugs.every((slug) => slug.startsWith('img-'))).toBe(true)
  })

  it('gives every tool a description, keywords and aliases', () => {
    for (const tool of w2ImagesTools) {
      expect(tool.description.length).toBeLessThanOrEqual(160)
      expect(tool.keywords.length).toBeGreaterThanOrEqual(2)
      expect(tool.aliases.length).toBeGreaterThanOrEqual(2)
      expect(tool.categoryId).toBe('images')
    }
  })
})
