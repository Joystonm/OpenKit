/**
 * Colour adjustments for the video filter tool.
 *
 * The adjustments are the same set of knobs a CSS `filter` offers, which
 * means the browser's own compositor does the work — no frame is ever read
 * back into JavaScript, so a full resolution clip stays smooth.
 */

/** One set of adjustments. */
export interface FilterAdjustments {
  /** 0 is black, 1 leaves the picture alone, 2 makes it twice as bright. */
  brightness: number
  /** 0 is flat grey, 1 leaves the picture alone, 2 doubles the contrast. */
  contrast: number
  /** 0 removes all colour, 1 leaves it alone, 3 makes it vivid. */
  saturation: number
  /** How far to rotate the colours, in degrees. */
  hue: number
  /** How much of the picture to turn grey, from 0 to 1. */
  grayscale: number
  /** How much of the picture to turn sepia, from 0 to 1. */
  sepia: number
  /** How much of the picture to invert, from 0 to 1. */
  invert: number
  /** How much to blur the picture, in pixels. */
  blur: number
}

/** The adjustments that leave a picture exactly as it was. */
export const DEFAULT_ADJUSTMENTS: FilterAdjustments = {
  brightness: 1,
  contrast: 1,
  saturation: 1,
  hue: 0,
  grayscale: 0,
  sepia: 0,
  invert: 0,
  blur: 0,
}

/** A named set of adjustments. */
export interface FilterPreset {
  id: string
  name: string
  adjustments: FilterAdjustments
}

/** The presets offered by the tool. */
export const FILTER_PRESETS: FilterPreset[] = [
  {
    id: 'original',
    name: 'Original',
    adjustments: { ...DEFAULT_ADJUSTMENTS },
  },
  {
    id: 'vivid',
    name: 'Vivid',
    adjustments: { ...DEFAULT_ADJUSTMENTS, brightness: 1.05, contrast: 1.15, saturation: 1.4 },
  },
  {
    id: 'mono',
    name: 'Black and white',
    adjustments: { ...DEFAULT_ADJUSTMENTS, grayscale: 1, contrast: 1.1 },
  },
  {
    id: 'sepia',
    name: 'Sepia',
    adjustments: { ...DEFAULT_ADJUSTMENTS, sepia: 0.8, brightness: 1.05, contrast: 1.05 },
  },
  {
    id: 'cool',
    name: 'Cool',
    adjustments: { ...DEFAULT_ADJUSTMENTS, hue: -15, saturation: 1.15, brightness: 1.05 },
  },
  {
    id: 'warm',
    name: 'Warm',
    adjustments: { ...DEFAULT_ADJUSTMENTS, hue: 20, saturation: 1.15, brightness: 1.05 },
  },
  {
    id: 'dramatic',
    name: 'Dramatic',
    adjustments: { ...DEFAULT_ADJUSTMENTS, contrast: 1.35, brightness: 0.95, saturation: 1.1 },
  },
  {
    id: 'faded',
    name: 'Faded',
    adjustments: { ...DEFAULT_ADJUSTMENTS, contrast: 0.85, brightness: 1.1, saturation: 0.8 },
  },
  {
    id: 'noir',
    name: 'Noir',
    adjustments: { ...DEFAULT_ADJUSTMENTS, grayscale: 1, contrast: 1.4, brightness: 0.95 },
  },
]

/**
 * Turn a set of adjustments into a CSS filter string.
 *
 * The order matters: the colour changes come first and the blur comes last,
 * which is the order every browser expects.
 */
export function buildFilterString(adjustments: FilterAdjustments): string {
  const parts: string[] = []
  const push = (name: string, value: number, unit = '') => {
    parts.push(`${name}(${round(value)}${unit})`)
  }

  push('brightness', adjustments.brightness)
  push('contrast', adjustments.contrast)
  push('saturate', adjustments.saturation)
  push('hue-rotate', adjustments.hue, 'deg')
  if (adjustments.grayscale > 0) push('grayscale', adjustments.grayscale)
  if (adjustments.sepia > 0) push('sepia', adjustments.sepia)
  if (adjustments.invert > 0) push('invert', adjustments.invert)
  if (adjustments.blur > 0) push('blur', adjustments.blur, 'px')

  return parts.join(' ')
}

/** Round a number to three decimals, without the trailing zeroes. */
function round(value: number): number {
  return Math.round(value * 1000) / 1000
}

/** Whether two sets of adjustments are the same. */
export function sameAdjustments(a: FilterAdjustments, b: FilterAdjustments): boolean {
  return buildFilterString(a) === buildFilterString(b)
}
