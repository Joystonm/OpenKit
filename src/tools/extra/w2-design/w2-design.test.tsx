import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ICONS } from '@/components/icons'
import { CATEGORY_BY_ID } from '@/data/categories'
import {
  CARD_SHADOWS,
  CURATED_PAIRINGS,
  DEVICE_PRESETS,
  DICHROMACY_LMS_MATRICES,
  ICON_SHAPES,
  MACHADO_LINEAR_RGB_MATRICES,
  SYSTEM_FONTS,
  buildCardSpec,
  buildClamp,
  buildIconGridSpec,
  buildSpacingScale,
  buildTypeScale,
  clampNumber,
  clampValueAt,
  colourDistance,
  computeClearspace,
  contrastRatio,
  findFont,
  iconCentroidOffset,
  iconOpticalOffset,
  linearToSrgb,
  lmsToRgb,
  pairingsForUseCase,
  parseHexColor,
  relativeLuminance,
  rgbToHex,
  rgbToLms,
  scorePairing,
  simulateDichromacy,
  simulateHexColor,
  simulatePixelBuffer,
  spacingScaleCss,
  srgbToLinear,
  typeScaleCss,
  typeStepName,
  typeStepRole,
} from './lib'
import { w2DesignTools } from './index'

describe('spacing scale', () => {
  it('multiplies the base unit in a linear ramp', () => {
    const steps = buildSpacingScale(8, 4, 'linear')
    expect(steps.map((step) => step.px)).toEqual([8, 16, 24, 32])
    expect(steps.map((step) => step.rem)).toEqual([0.5, 1, 1.5, 2])
    expect(steps[0].multiple).toBe(1)
    expect(steps[3].multiple).toBe(4)
  })

  it('multiplies by a ratio in a geometric ramp', () => {
    const steps = buildSpacingScale(8, 3, 'geometric', 2)
    expect(steps.map((step) => step.px)).toEqual([8, 16, 32])
  })

  it('turns 1rem into 16px steps', () => {
    const steps = buildSpacingScale(16, 2, 'linear')
    expect(steps[0].px).toBe(16)
    expect(steps[0].rem).toBe(1)
    expect(steps[1].rem).toBe(2)
  })

  it('writes the scale as CSS custom properties', () => {
    const css = spacingScaleCss(buildSpacingScale(8, 2, 'linear'))
    expect(css).toContain('--space-1: 0.5rem; /* 8px */')
    expect(css).toContain('--space-2: 1rem; /* 16px */')
  })
})

describe('type scale', () => {
  it('grows the sizes by the ratio at each step', () => {
    const steps = buildTypeScale(16, 1.25, 2, 6)
    const base = steps.find((step) => step.offset === 0)
    expect(base?.sizePx).toBe(16)
    expect(base?.role).toBe('body')
    expect(steps.find((step) => step.offset === 1)?.sizePx).toBe(20)
    expect(steps.find((step) => step.offset === 2)?.sizePx).toBe(25)
  })

  it('names the largest step h1 and the smallest heading h6', () => {
    const steps = buildTypeScale(16, 1.25, 0, 6)
    expect(steps[steps.length - 1].role).toBe('h1')
    expect(steps.find((step) => step.role === 'h6')?.offset).toBe(1)
    expect(typeStepName(2)).toBe('xl')
    expect(typeStepName(-1)).toBe('sm')
    expect(typeStepRole(0, 6)).toBe('body')
  })

  it('emits custom properties and heading rules', () => {
    const css = typeScaleCss(buildTypeScale(16, 1.25, 0, 3))
    expect(css).toContain('--text-base: 1rem; /* 16px */')
    expect(css).toContain('h1 {')
  })
})

describe('contrast ratios', () => {
  it('gives 21:1 for black on white and 1:1 for a colour on itself', () => {
    const black = parseHexColor('#000000')
    const white = parseHexColor('#FFFFFF')
    expect(black).not.toBeNull()
    expect(white).not.toBeNull()
    expect(contrastRatio(black!, white!)).toBe(21)
    expect(contrastRatio(white!, white!)).toBe(1)
  })

  it('computes the relative luminance of mid grey', () => {
    expect(relativeLuminance({ r: 128, g: 128, b: 128 })).toBeCloseTo(0.2159, 3)
  })

  it('rates #777777 on white below the 4.5:1 threshold', () => {
    const grey = parseHexColor('#777777')
    const white = parseHexColor('#FFFFFF')
    expect(contrastRatio(grey!, white!)).toBe(4.48)
    expect(contrastRatio(grey!, white!)).toBeLessThan(4.5)
  })
})

describe('colour vision deficiency simulation', () => {
  it('keeps white and neutral greys neutral', () => {
    const white = simulateDichromacy({ r: 255, g: 255, b: 255 }, 'protanopia')
    expect(white.r).toBeGreaterThanOrEqual(250)
    expect(white.g).toBeGreaterThanOrEqual(250)
    expect(white.b).toBeGreaterThanOrEqual(250)

    const grey = simulateDichromacy({ r: 128, g: 128, b: 128 }, 'deuteranopia')
    expect(Math.abs(grey.r - grey.g)).toBeLessThanOrEqual(1)
    expect(Math.abs(grey.g - grey.b)).toBeLessThanOrEqual(1)
  })

  it('makes red very dark for protanopia', () => {
    const result = simulateDichromacy({ r: 255, g: 0, b: 0 }, 'protanopia')
    expect(result.r).toBeLessThan(140)
    expect(result.r).toBeGreaterThan(80)
    expect(result.b).toBeLessThan(10)
    expect(colourDistance({ r: 255, g: 0, b: 0 }, result)).toBeGreaterThan(100)
  })

  it('shifts red towards yellow for deuteranopia', () => {
    const result = simulateDichromacy({ r: 255, g: 0, b: 0 }, 'deuteranopia')
    expect(result.r).toBeGreaterThan(result.g)
    expect(result.g).toBeGreaterThan(100)
    expect(result.b).toBeLessThan(10)
  })

  it('shifts blue towards teal for tritanopia', () => {
    const result = simulateDichromacy({ r: 0, g: 0, b: 255 }, 'tritanopia')
    expect(result.r).toBeLessThan(60)
    expect(result.b).toBeGreaterThan(120)
    expect(result.g).toBeGreaterThan(60)
  })

  it('preserves the row sums of the physiological matrices', () => {
    for (const mode of ['protanopia', 'deuteranopia', 'tritanopia'] as const) {
      const matrix = MACHADO_LINEAR_RGB_MATRICES[mode]
      for (const row of matrix) {
        expect(row[0] + row[1] + row[2]).toBeCloseTo(1, 3)
      }
    }
  })

  it('exposes the deficiency matrices in LMS space', () => {
    const lms = DICHROMACY_LMS_MATRICES.protanopia
    expect(lms).toHaveLength(3)
    expect(lms[0]).toHaveLength(3)
    expect(lms.every((row) => row.every((value) => Number.isFinite(value)))).toBe(true)
  })

  it('matches applying the physiological matrix directly in linear RGB', () => {
    const matrix = MACHADO_LINEAR_RGB_MATRICES.deuteranopia
    const source = { r: 200, g: 120, b: 40 }
    const linear = [srgbToLinear(source.r), srgbToLinear(source.g), srgbToLinear(source.b)]
    const transformed = matrix.map(
      (row) => row[0] * linear[0] + row[1] * linear[1] + row[2] * linear[2],
    )
    const expected = {
      r: clampNumber(Math.round(linearToSrgb(transformed[0])), 0, 255),
      g: clampNumber(Math.round(linearToSrgb(transformed[1])), 0, 255),
      b: clampNumber(Math.round(linearToSrgb(transformed[2])), 0, 255),
    }
    expect(simulateDichromacy(source, 'deuteranopia')).toEqual(expected)
  })

  it('simulates a hex colour and rejects broken input', () => {
    expect(simulateHexColor('#ff0000', 'protanopia')).toBe('#6d5f00')
    expect(simulateHexColor('not a colour', 'protanopia')).toBeNull()
  })

  it('transforms a whole pixel buffer and keeps alpha', () => {
    const source = new Uint8ClampedArray([255, 0, 0, 128, 0, 0, 255, 255])
    const result = simulatePixelBuffer(source, 'protanopia')
    expect(result[3]).toBe(128)
    expect(result[7]).toBe(255)
    expect(result[0]).toBeLessThan(140)
    expect(result[4]).toBeLessThan(60)
  })

  it('round-trips a colour through LMS', () => {
    const original = { r: 120, g: 200, b: 40 }
    const round = lmsToRgb(rgbToLms(original))
    expect(Math.abs(round.r - original.r)).toBeLessThanOrEqual(1)
    expect(Math.abs(round.g - original.g)).toBeLessThanOrEqual(1)
    expect(Math.abs(round.b - original.b)).toBeLessThanOrEqual(1)
  })

  it('formats a colour as hex', () => {
    expect(rgbToHex({ r: 255, g: 0, b: 0 })).toBe('#ff0000')
    expect(rgbToHex({ r: 18, g: 52, b: 86 })).toBe('#123456')
  })
})

describe('clearspace planning', () => {
  it('derives the clearspace from the chosen unit', () => {
    const result = computeClearspace({
      logoHeightPx: 64,
      aspect: 2,
      unit: 'x-height',
      multiplier: 2,
      xHeightRatio: 0.5,
      minClearPx: 16,
      minXHeightPx: 9,
      dpi: 96,
    })
    expect(result.unitPx).toBe(32)
    expect(result.clearspacePx).toBe(64)
  })

  it('measures clearspace from the logo height when asked', () => {
    const result = computeClearspace({
      logoHeightPx: 64,
      aspect: 2,
      unit: 'logo-height',
      multiplier: 1,
      xHeightRatio: 0.5,
      minClearPx: 16,
      minXHeightPx: 9,
      dpi: 96,
    })
    expect(result.unitPx).toBe(64)
    expect(result.clearspacePx).toBe(64)
  })

  it('takes the minimum size from the tighter of the two constraints', () => {
    const result = computeClearspace({
      logoHeightPx: 64,
      aspect: 2,
      unit: 'x-height',
      multiplier: 2,
      xHeightRatio: 0.5,
      minClearPx: 16,
      minXHeightPx: 9,
      dpi: 96,
    })
    expect(result.minLogoHeightPx).toBe(18)
    expect(result.minLogoWidthPx).toBe(36)
    expect(result.bindingConstraint).toBe('x-height')
    expect(result.minLogoHeightMm).toBe(4.76)
  })
})

describe('icon grid', () => {
  it('leaves a centred shape alone', () => {
    const spec = buildIconGridSpec('square', 24)
    expect(spec.viewBox).toBe('0 0 24 24')
    expect(spec.offsetX).toBe(0)
    expect(spec.offsetY).toBe(0)
    expect(spec.keylineWidth).toBe(20)
    expect(spec.inset).toBe(2)
    expect(spec.strokeWidth).toBe(2)
  })

  it('nudges a triangle off the geometric centre', () => {
    expect(iconCentroidOffset('triangle-up')).toEqual({ x: 0, y: 1 / 6 })
    expect(iconOpticalOffset('triangle-up', 24)).toEqual({ x: 0, y: -4 })
    expect(iconOpticalOffset('triangle-right', 24)).toEqual({ x: 4, y: 0 })
    expect(iconOpticalOffset('square', 24)).toEqual({ x: 0, y: 0 })
  })

  it('scales the keyline with the grid', () => {
    expect(buildIconGridSpec('square', 16).keylineWidth).toBe(14)
    expect(buildIconGridSpec('square', 48).keylineWidth).toBe(40)
    expect(buildIconGridSpec('square', 48).strokeWidth).toBe(4)
  })

  it('describes every shape it offers', () => {
    expect(ICON_SHAPES.length).toBeGreaterThan(4)
    for (const shape of ICON_SHAPES) {
      expect(shape.label.length).toBeGreaterThan(0)
      expect(shape.note.length).toBeGreaterThan(0)
    }
  })
})

describe('card spec', () => {
  it('derives padding and gap from the density preset', () => {
    const spec = buildCardSpec({
      variant: 'regular',
      scale: 1,
      radius: 12,
      borderWidth: 2,
      borderColor: '#171717',
      background: '#FFFFFF',
      shadow: 'medium',
      shadowOffsetX: 0,
      shadowOffsetY: 8,
      shadowBlur: 24,
      shadowSpread: -4,
      shadowColor: 'rgba(16, 24, 40, 0.12)',
      gap: null,
      maxWidth: 360,
    })
    expect(spec.padding).toBe(16)
    expect(spec.gap).toBe(12)
    expect(spec.radius).toBe(12)
    expect(spec.css).toContain('padding: 16px;')
    expect(spec.css).toContain('gap: 12px;')
    expect(spec.css).toContain('border-radius: 12px;')
    expect(spec.shadow).toBe(CARD_SHADOWS.medium)
  })

  it('scales the density with the multiplier', () => {
    const spec = buildCardSpec({
      variant: 'compact',
      scale: 2,
      radius: 0,
      borderWidth: 0,
      borderColor: '#000000',
      background: '#FFFFFF',
      shadow: 'none',
      shadowOffsetX: 0,
      shadowOffsetY: 0,
      shadowBlur: 0,
      shadowSpread: 0,
      shadowColor: '#000000',
      gap: null,
      maxWidth: 360,
    })
    expect(spec.padding).toBe(24)
    expect(spec.gap).toBe(16)
    expect(spec.css).toContain('border: none;')
  })
})

describe('fluid clamp values', () => {
  it('computes the slope and intercept of the line', () => {
    const result = buildClamp({
      minPx: 16,
      maxPx: 48,
      minViewportPx: 320,
      maxViewportPx: 1280,
      useRem: false,
    })
    expect(result.slope).toBeCloseTo(0.033333, 5)
    expect(result.intercept).toBeCloseTo(5.333, 2)
    expect(result.vwTerm).toBeCloseTo(3.3333, 3)
    expect(result.css).toBe('clamp(16px, 5.333px + 3.3333vw, 48px)')
  })

  it('interpolates between the two ends of the range', () => {
    const result = buildClamp({
      minPx: 16,
      maxPx: 48,
      minViewportPx: 320,
      maxViewportPx: 1280,
      useRem: true,
    })
    expect(clampValueAt(result, 320)).toBe(16)
    expect(clampValueAt(result, 1280)).toBe(48)
    expect(clampValueAt(result, 800)).toBe(32)
  })

  it('holds the minimum outside the range', () => {
    const result = buildClamp({
      minPx: 16,
      maxPx: 48,
      minViewportPx: 320,
      maxViewportPx: 1280,
      useRem: true,
    })
    expect(clampValueAt(result, 200)).toBe(16)
    expect(clampValueAt(result, 2000)).toBe(48)
  })

  it('writes rem values when asked', () => {
    const result = buildClamp({
      minPx: 16,
      maxPx: 48,
      minViewportPx: 320,
      maxViewportPx: 1280,
      useRem: true,
    })
    expect(result.css).toContain('clamp(1rem')
    expect(result.css).toContain('3rem)')
  })
})

describe('font pairings', () => {
  it('scores a serif heading over a sans body highly', () => {
    const georgia = findFont('Georgia')
    const helvetica = findFont('Helvetica')
    expect(georgia).toBeDefined()
    const score = scorePairing(georgia!, helvetica!)
    expect(score.score).toBeGreaterThanOrEqual(70)
    expect(score.recommended).toBe(true)
    expect(score.reasons.length).toBeGreaterThan(2)
  })

  it('flags a monospace in the pair', () => {
    const optima = findFont('Optima')
    const consolas = findFont('Consolas')
    const score = scorePairing(optima!, consolas!)
    expect(score.reasons.join(' ')).toContain('monospace')
  })

  it('offers curated pairings for each use case', () => {
    for (const useCase of ['editorial', 'dashboard', 'developer'] as const) {
      const pairs = pairingsForUseCase(useCase)
      expect(pairs.length).toBeGreaterThan(0)
      for (const pair of pairs) {
        expect(findFont(pair.heading)).toBeDefined()
        expect(findFont(pair.body)).toBeDefined()
      }
    }
  })

  it('only lists system fonts', () => {
    for (const font of SYSTEM_FONTS) {
      expect(font.stack.length).toBeGreaterThan(0)
      expect(['serif', 'sans-serif', 'monospace']).toContain(font.category)
      expect(font.xHeight).toBeGreaterThan(0.3)
      expect(font.xHeight).toBeLessThan(0.7)
    }
    expect(CURATED_PAIRINGS.length).toBeGreaterThanOrEqual(10)
  })
})

describe('device frames', () => {
  it('sizes the screen from the device and the bezel', () => {
    const phone = DEVICE_PRESETS.phone
    expect(phone.width).toBe(393)
    expect(phone.height).toBe(852)
  })

  it('keeps the browser chrome bar out of the screen', () => {
    const browser = DEVICE_PRESETS.browser
    expect(browser.hasChrome).toBe(true)
    expect(browser.chrome).toBeGreaterThan(0)
  })
})

describe('the catalogue', () => {
  it('exposes exactly ten design tools with unique design- slugs', () => {
    expect(w2DesignTools).toHaveLength(10)
    const slugs = w2DesignTools.map((tool) => tool.slug)
    expect(new Set(slugs).size).toBe(10)
    for (const slug of slugs) expect(slug).toMatch(/^design-[a-z0-9-]+$/)
  })

  it('gives every tool the design category, keywords and aliases', () => {
    for (const tool of w2DesignTools) {
      expect(tool.categoryId).toBe('design')
      expect(tool.keywords.length).toBeGreaterThanOrEqual(2)
      expect(tool.aliases.length).toBeGreaterThanOrEqual(2)
      expect(tool.description.length).toBeLessThanOrEqual(160)
    }
  })

  it('marks at most two tools as popular and none as featured', () => {
    expect(w2DesignTools.filter((tool) => tool.popular).length).toBeLessThanOrEqual(2)
    expect(w2DesignTools.every((tool) => tool.featured === false)).toBe(true)
  })

  it('gives every tool a real category, icon and URL-safe slug', () => {
    for (const tool of w2DesignTools) {
      expect(CATEGORY_BY_ID[tool.categoryId], tool.id).toBeDefined()
      expect(ICONS[tool.icon], tool.id).toBeDefined()
      expect(tool.slug, tool.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      expect(tool.description.trim(), tool.id).not.toBe('')
    }
  })

  it('mounts every tool without throwing', async () => {
    for (const tool of w2DesignTools) {
      const { default: Component } = await tool.load()
      const { unmount } = render(<Component tool={tool} params={new URLSearchParams()} />)
      unmount()
    }
  })
})
