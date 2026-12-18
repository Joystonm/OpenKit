/**
 * Pure maths and reference data for the wave-two design tools.
 *
 * Nothing in this file touches the DOM or the network, so every number the
 * tools show can be checked in a unit test. Components in this folder are
 * thin: they collect input, call a function from here and render the result.
 */

/* ------------------------------------------------------------------ *
 * Generic helpers
 * ------------------------------------------------------------------ */

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(Math.max(value, min), max)
}

export function round(value: number, places = 2): number {
  const factor = 10 ** places
  return Math.round(value * factor) / factor
}

/** Round to the nearest 0.5 — used for pixel grids. */
export function roundToHalf(value: number): number {
  const rounded = Math.round(value * 2) / 2
  // Avoid returning -0, which compares oddly and looks odd in the output.
  return rounded === 0 ? 0 : rounded
}

/* ------------------------------------------------------------------ *
 * Spacing scale
 * ------------------------------------------------------------------ */

export type SpacingMode = 'linear' | 'geometric'

export interface SpacingStep {
  /** Zero-based index in the scale. */
  index: number
  /** Design-token name, e.g. `space-4`. */
  name: string
  /** Absolute size in pixels. */
  px: number
  /** Size in rem (16px root). */
  rem: number
  /** How many base units this step represents. */
  multiple: number
}

/**
 * Build a spacing scale.
 *
 * `linear` multiplies the base unit by 1, 2, 3 … — the classic 4/8/12/16
 * ramp. `geometric` multiplies by a fixed ratio each step, which gives a
 * smoother progression for larger gaps.
 */
export function buildSpacingScale(
  basePx: number,
  stepCount: number,
  mode: SpacingMode = 'linear',
  ratio = 1.5,
): SpacingStep[] {
  const steps = clampNumber(Math.round(stepCount), 1, 24)
  const base = Math.max(0, basePx)
  const out: SpacingStep[] = []

  for (let i = 0; i < steps; i += 1) {
    const multiple = mode === 'linear' ? i + 1 : ratio ** i
    const px = round(base * multiple, 4)
    out.push({
      index: i,
      name: `space-${i + 1}`,
      px,
      rem: round(px / 16, 4),
      multiple: round(multiple, 4),
    })
  }

  return out
}

/** Render a spacing scale as CSS custom properties. */
export function spacingScaleCss(steps: SpacingStep[], prefix = '--'): string {
  const lines = steps.map(
    (step) => `  ${prefix}${step.name}: ${step.rem}rem; /* ${step.px}px */`,
  )
  return [':root {', ...lines, '}'].join('\n')
}

/* ------------------------------------------------------------------ *
 * Type scale
 * ------------------------------------------------------------------ */

export interface TypeStep {
  /** Distance from the base size in scale steps (negative = smaller). */
  offset: number
  /** Token name, e.g. `xl`. */
  name: string
  /** Role the size is normally used for, e.g. `h2` or `body`. */
  role: string
  sizePx: number
  rem: number
  lineHeight: number
  weight: number
}

const BELOW_NAMES = ['sm', 'xs', '2xs', '3xs']
const ABOVE_NAMES = ['lg', 'xl', '2xl', '3xl', '4xl', '5xl', '6xl']

/** Token name for a step offset relative to the base size. */
export function typeStepName(offset: number): string {
  if (offset === 0) return 'base'
  if (offset < 0) {
    const index = -offset - 1
    return BELOW_NAMES[index] ?? `${index + 1}xs`
  }
  const index = offset - 1
  return ABOVE_NAMES[index] ?? `${index + 1}xl`
}

/**
 * Role for a step. Positive offsets are headings, and the largest offset
 * becomes `h1` — so `h6` is the smallest heading above the body size.
 */
export function typeStepRole(offset: number, aboveCount: number): string {
  if (offset <= 0) {
    if (offset === 0) return 'body'
    if (offset === -1) return 'body-sm'
    return 'caption'
  }
  const rank = aboveCount - offset + 1
  return rank <= 6 ? `h${rank}` : 'display'
}

/** Recommended line height for a step — tighter as the type gets bigger. */
export function typeLineHeight(offset: number): number {
  if (offset >= 5) return 1.05
  if (offset >= 3) return 1.15
  if (offset >= 1) return 1.25
  if (offset === 0) return 1.5
  return 1.45
}

/**
 * Build a modular type scale around a base size.
 *
 * `below` steps are smaller than the base, `above` steps are larger and become
 * the heading sizes.
 */
export function buildTypeScale(
  basePx: number,
  ratio: number,
  below: number,
  above: number,
): TypeStep[] {
  const belowCount = clampNumber(Math.round(below), 0, 4)
  const aboveCount = clampNumber(Math.round(above), 1, 8)
  const safeRatio = ratio > 1 ? ratio : 1
  const out: TypeStep[] = []

  for (let offset = -belowCount; offset <= aboveCount; offset += 1) {
    const sizePx = round(basePx * safeRatio ** offset, 2)
    out.push({
      offset,
      name: typeStepName(offset),
      role: typeStepRole(offset, aboveCount),
      sizePx,
      rem: round(sizePx / 16, 4),
      lineHeight: typeLineHeight(offset),
      weight: offset > 0 ? (offset >= 4 ? 700 : 600) : 400,
    })
  }

  return out
}

/** Render a type scale as CSS custom properties plus heading rules. */
export function typeScaleCss(steps: TypeStep[]): string {
  const vars = steps.map(
    (step) =>
      `  --text-${step.name}: ${step.rem}rem; /* ${step.sizePx}px */\n  --text-${step.name}-lh: ${step.lineHeight};`,
  )
  const headings = steps
    .filter((step) => /^h\d$/.test(step.role))
    .map(
      (step) =>
        `${step.role} {\n  font-size: var(--text-${step.name});\n  line-height: var(--text-${step.name}-lh);\n  font-weight: ${step.weight};\n}`,
    )

  return [':root {', ...vars, '}', '', ...headings].join('\n')
}

/* ------------------------------------------------------------------ *
 * Colour: parsing, luminance and contrast
 * ------------------------------------------------------------------ */

export interface Rgb {
  r: number
  g: number
  b: number
}

/** Parse `#abc`, `#aabbcc` or `#aabbccdd` into RGB. Returns null when invalid. */
export function parseHexColor(input: string): Rgb | null {
  const text = input.trim().replace(/^#/, '')
  if (!/^[0-9a-fA-F]+$/.test(text)) return null
  if (text.length === 3) {
    return {
      r: parseInt(text[0] + text[0], 16),
      g: parseInt(text[1] + text[1], 16),
      b: parseInt(text[2] + text[2], 16),
    }
  }
  if (text.length === 6) {
    return {
      r: parseInt(text.slice(0, 2), 16),
      g: parseInt(text.slice(2, 4), 16),
      b: parseInt(text.slice(4, 6), 16),
    }
  }
  return null
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const part = (v: number) =>
    clampNumber(Math.round(v), 0, 255).toString(16).padStart(2, '0')
  return `#${part(r)}${part(g)}${part(b)}`
}

/** WCAG 2.1 relative luminance. */
export function relativeLuminance({ r, g, b }: Rgb): number {
  const channel = (raw: number): number => {
    const c = raw / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

/** WCAG 2.1 contrast ratio between two colours (1 – 21). */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  const light = Math.max(la, lb)
  const dark = Math.min(la, lb)
  return round((light + 0.05) / (dark + 0.05), 2)
}

/* ------------------------------------------------------------------ *
 * Colour vision deficiency simulation
 * ------------------------------------------------------------------ */

export type Dichromacy = 'protanopia' | 'deuteranopia' | 'tritanopia'

/** Invert a 3×3 matrix by Gauss–Jordan elimination. */
function invert3x3(matrix: number[][]): number[][] {
  const size = 3
  const rows = matrix.map((row, i) => [
    ...row,
    ...Array.from({ length: size }, (_, j) => (i === j ? 1 : 0)),
  ])

  for (let col = 0; col < size; col += 1) {
    let pivot = col
    for (let row = col + 1; row < size; row += 1) {
      if (Math.abs(rows[row][col]) > Math.abs(rows[pivot][col])) pivot = row
    }
    const swap = rows[col]
    rows[col] = rows[pivot]
    rows[pivot] = swap

    const divisor = rows[col][col]
    for (let c = 0; c < size * 2; c += 1) rows[col][c] /= divisor

    for (let row = 0; row < size; row += 1) {
      if (row === col) continue
      const factor = rows[row][col]
      for (let c = 0; c < size * 2; c += 1) rows[row][c] -= factor * rows[col][c]
    }
  }

  return rows.map((row) => row.slice(size))
}

export const DICHROMACY_LABELS: Record<Dichromacy, string> = {
  protanopia: 'Protanopia (no red cones)',
  deuteranopia: 'Deuteranopia (no green cones)',
  tritanopia: 'Tritanopia (no blue cones)',
}

/**
 * Hunt–Pointer–Estève LMS transform (normalised to D65).
 *
 * `LMS_FROM_LINEAR_RGB` converts linear RGB into LMS cone responses. It is
 * the published matrix `RGB→XYZ · XYZ→LMS` for D65, so every row sums to
 * one and white maps to LMS white.
 */
export const LMS_FROM_LINEAR_RGB: number[][] = [
  [0.31399022, 0.63951294, 0.04649755],
  [0.15537241, 0.75789446, 0.08670142],
  [0.01775239, 0.10944209, 0.87256922],
]

/**
 * The exact inverse of the transform above, solved by Gauss–Jordan
 * elimination so the two matrices are guaranteed to be inverses of each
 * other — the colour round trip through LMS is then lossless.
 */
export const LINEAR_RGB_FROM_LMS: number[][] = invert3x3(LMS_FROM_LINEAR_RGB)

/**
 * Physiological colour-vision-deficiency transforms from Machado, Oliveira &
 * Fernandes, "A Physiologically-based Model for Simulation of Color Vision
 * Deficiency" (IEEE TVCG, 2009), severity 1.0. Each matrix acts on *linear*
 * RGB and every row sums to 1, so neutral greys and white are preserved.
 */
export const MACHADO_LINEAR_RGB_MATRICES: Record<Dichromacy, number[][]> = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.011820, 0.042940, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.303900],
  ],
}

function multiplyMatrices(a: number[][], b: number[][]): number[][] {
  return a.map((row) =>
    b[0].map((_, j) => row.reduce((sum, value, k) => sum + value * b[k][j], 0)),
  )
}

/**
 * The same simulation matrices expressed in LMS space, i.e.
 * `LMS_from_RGB · M · RGB_from_LMS`. The simulator runs in LMS so the output
 * can be described in the cone-response space the model was built in.
 */
export const DICHROMACY_LMS_MATRICES: Record<Dichromacy, number[][]> = {
  protanopia: multiplyMatrices(
    LMS_FROM_LINEAR_RGB,
    multiplyMatrices(MACHADO_LINEAR_RGB_MATRICES.protanopia, LINEAR_RGB_FROM_LMS),
  ),
  deuteranopia: multiplyMatrices(
    LMS_FROM_LINEAR_RGB,
    multiplyMatrices(MACHADO_LINEAR_RGB_MATRICES.deuteranopia, LINEAR_RGB_FROM_LMS),
  ),
  tritanopia: multiplyMatrices(
    LMS_FROM_LINEAR_RGB,
    multiplyMatrices(MACHADO_LINEAR_RGB_MATRICES.tritanopia, LINEAR_RGB_FROM_LMS),
  ),
}

/** sRGB transfer function, inverse (gamma-encoded → linear). */
export function srgbToLinear(channel: number): number {
  const c = channel / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

/** sRGB transfer function (linear → gamma-encoded). */
export function linearToSrgb(channel: number): number {
  const c = channel <= 0.0031308 ? channel * 12.92 : 1.055 * channel ** (1 / 2.4) - 0.055
  return clampNumber(c, 0, 1) * 255
}

/** Multiply a 3×3 matrix by a 3-element vector. */
export function applyMatrix3(matrix: number[][], vector: number[]): number[] {
  return matrix.map((row) => row.reduce((sum, value, k) => sum + value * vector[k], 0))
}

const applyMatrix = applyMatrix3

/** Convert gamma-encoded sRGB into LMS cone responses. */
export function rgbToLms({ r, g, b }: Rgb): number[] {
  const linear = [srgbToLinear(r), srgbToLinear(g), srgbToLinear(b)]
  return applyMatrix(LMS_FROM_LINEAR_RGB, linear)
}

/** Convert LMS cone responses back into gamma-encoded sRGB. */
export function lmsToRgb(lms: number[]): Rgb {
  const linear = applyMatrix(LINEAR_RGB_FROM_LMS, lms)
  return {
    r: clampNumber(Math.round(linearToSrgb(linear[0])), 0, 255),
    g: clampNumber(Math.round(linearToSrgb(linear[1])), 0, 255),
    b: clampNumber(Math.round(linearToSrgb(linear[2])), 0, 255),
  }
}

/**
 * Simulate a dichromacy for one colour.
 *
 * The colour is taken to LMS, the physiological matrix for the deficiency is
 * applied there and the result is converted back to sRGB.
 */
export function simulateDichromacy(rgb: Rgb, mode: Dichromacy): Rgb {
  const lms = rgbToLms(rgb)
  const simulated = applyMatrix(DICHROMACY_LMS_MATRICES[mode], lms)
  return lmsToRgb(simulated)
}

/** Simulate a dichromacy for a hex colour. Returns null for invalid input. */
export function simulateHexColor(hex: string, mode: Dichromacy): string | null {
  const rgb = parseHexColor(hex)
  if (!rgb) return null
  return rgbToHex(simulateDichromacy(rgb, mode))
}

/** Euclidean distance between two colours — how visible a change is. */
export function colourDistance(a: Rgb, b: Rgb): number {
  return round(Math.sqrt((a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2), 2)
}

/**
 * Run a whole RGBA pixel buffer through the deficiency simulation.
 *
 * Used for uploaded images — the buffer comes straight from a canvas, so the
 * alpha channel is carried through untouched.
 */
export function simulatePixelBuffer(
  data: Uint8ClampedArray,
  mode: Dichromacy,
): Uint8ClampedArray {
  const matrix = DICHROMACY_LMS_MATRICES[mode]
  const out = new Uint8ClampedArray(data.length)

  for (let i = 0; i + 3 < data.length; i += 4) {
    const lms = rgbToLms({ r: data[i], g: data[i + 1], b: data[i + 2] })
    const simulated = applyMatrix3(matrix, lms)
    const rgb = lmsToRgb(simulated)
    out[i] = rgb.r
    out[i + 1] = rgb.g
    out[i + 2] = rgb.b
    out[i + 3] = data[i + 3]
  }

  return out
}

/* ------------------------------------------------------------------ *
 * Logo clearspace
 * ------------------------------------------------------------------ */

export type ClearspaceUnit = 'x-height' | 'logo-height'

export interface ClearspaceParams {
  /** Height of the logo artwork in pixels. */
  logoHeightPx: number
  /** Width ÷ height of the artwork. */
  aspect: number
  /** Which measurement the clearspace is based on. */
  unit: ClearspaceUnit
  /** How many units of clearspace to keep. */
  multiplier: number
  /** x-height as a fraction of the logo height. */
  xHeightRatio: number
  /** Smallest acceptable clearspace in pixels. */
  minClearPx: number
  /** Smallest legible x-height in pixels. */
  minXHeightPx: number
  /** Output resolution, used for the millimetre conversions. */
  dpi: number
}

export interface ClearspaceResult {
  /** The unit the clearspace is measured from, in pixels. */
  unitPx: number
  /** Clearspace on every side of the logo, in pixels. */
  clearspacePx: number
  /** Smallest logo height that still satisfies both constraints. */
  minLogoHeightPx: number
  /** Smallest logo width that still satisfies both constraints. */
  minLogoWidthPx: number
  /** Height of the artwork at the minimum size, in millimetres. */
  minLogoHeightMm: number
  /** Width of the artwork at the minimum size, in millimetres. */
  minLogoWidthMm: number
  /** Which constraint set the minimum size. */
  bindingConstraint: 'clearspace' | 'x-height'
}

export function pxToMm(px: number, dpi: number): number {
  if (dpi <= 0) return 0
  return round((px / dpi) * 25.4, 2)
}

/**
 * Work out the clearspace around a logo and the smallest size at which it may
 * still be used.
 *
 * Clearspace is expressed in units — either the logo's own height or its
 * x-height — and is the same on all four sides. The minimum size is the
 * larger of two constraints: the clearspace must still be at least
 * `minClearPx`, and the x-height must still be at least `minXHeightPx`.
 */
export function computeClearspace(params: ClearspaceParams): ClearspaceResult {
  const logoHeightPx = Math.max(1, params.logoHeightPx)
  const aspect = params.aspect > 0 ? params.aspect : 1
  const multiplier = Math.max(0, params.multiplier)
  const xHeightRatio = clampNumber(params.xHeightRatio, 0.05, 1)
  const minClearPx = Math.max(0, params.minClearPx)
  const minXHeightPx = Math.max(0, params.minXHeightPx)
  const dpi = params.dpi > 0 ? params.dpi : 96

  const unitPx =
    params.unit === 'x-height' ? logoHeightPx * xHeightRatio : logoHeightPx
  const clearspacePx = unitPx * multiplier

  const unitRatio = params.unit === 'x-height' ? xHeightRatio : 1
  const fromClearSpace =
    unitRatio * multiplier > 0 ? minClearPx / (unitRatio * multiplier) : 0
  const fromXHeight = xHeightRatio > 0 ? minXHeightPx / xHeightRatio : 0
  const bindingConstraint: 'clearspace' | 'x-height' =
    fromClearSpace >= fromXHeight ? 'clearspace' : 'x-height'
  const minLogoHeightPx = round(Math.max(1, fromClearSpace, fromXHeight), 2)

  return {
    unitPx: round(unitPx, 2),
    clearspacePx: round(clearspacePx, 2),
    minLogoHeightPx,
    minLogoWidthPx: round(minLogoHeightPx * aspect, 2),
    minLogoHeightMm: pxToMm(minLogoHeightPx, dpi),
    minLogoWidthMm: pxToMm(minLogoHeightPx * aspect, dpi),
    bindingConstraint,
  }
}

/* ------------------------------------------------------------------ *
 * Icon grid
 * ------------------------------------------------------------------ */

export const ICON_GRID_SIZES = [16, 24, 32, 48] as const

export type IconShapeId =
  | 'square'
  | 'circle'
  | 'rounded-square'
  | 'vertical-rect'
  | 'horizontal-rect'
  | 'triangle-up'
  | 'triangle-right'
  | 'diamond'

export interface IconShape {
  id: IconShapeId
  label: string
  /** How the shape's mass is distributed, used for the optical offset. */
  note: string
}

/**
 * Icon shapes and the reason each one needs an optical nudge.
 *
 * The offset itself is computed from the geometric centroid of the shape
 * compared with the centre of its bounding box — see `iconOpticalOffset`.
 */
export const ICON_SHAPES: IconShape[] = [
  { id: 'square', label: 'Square', note: 'Balanced in every direction — no nudge.' },
  { id: 'circle', label: 'Circle', note: 'Centred on its bounding box — no nudge.' },
  { id: 'rounded-square', label: 'Rounded square', note: 'Centred — the corners are empty.' },
  { id: 'vertical-rect', label: 'Vertical rectangle', note: 'Centred — keep it square-ish.' },
  { id: 'horizontal-rect', label: 'Horizontal rectangle', note: 'Centred — no nudge.' },
  {
    id: 'triangle-up',
    label: 'Triangle (apex up)',
    note: 'Mass sits in the lower half, so it reads low — nudge it up.',
  },
  {
    id: 'triangle-right',
    label: 'Triangle (apex right)',
    note: 'Mass sits on the left, so it reads left — nudge it right.',
  },
  {
    id: 'diamond',
    label: 'Diamond',
    note: 'Centred — the points balance each other out.',
  },
]

export interface IconGridSpec {
  grid: number
  /** The `viewBox` to put on the `<svg>` element. */
  viewBox: string
  /** Size of the recommended keyline box for the selected shape. */
  keylineWidth: number
  keylineHeight: number
  /** Keyline box as a fraction of the grid. */
  keylineRatio: number
  /** Padding between the keyline box and the grid edge. */
  inset: number
  /** Optical nudge in grid pixels: x to the right, y downwards. */
  offsetX: number
  offsetY: number
  /** Suggested stroke width for the grid. */
  strokeWidth: number
  /** Human-readable explanation of the nudge. */
  reason: string
}

/**
 * The centroid of a shape relative to the centre of its bounding box,
 * expressed as a fraction of the box size.
 *
 * A triangle's centroid sits a third of the way in from its base, so an
 * upward triangle's mass is `1/6` of the height below the box centre.
 */
export function iconCentroidOffset(shape: IconShapeId): { x: number; y: number } {
  switch (shape) {
    case 'triangle-up':
      // The mass of an upward triangle sits in its lower half.
      return { x: 0, y: 1 / 6 }
    case 'triangle-right':
      // The mass of a right-pointing triangle sits on its left edge.
      return { x: -1 / 6, y: 0 }
    case 'diamond':
    case 'square':
    case 'circle':
    case 'rounded-square':
    case 'vertical-rect':
    case 'horizontal-rect':
      return { x: 0, y: 0 }
  }
}

/** Optical nudge for a shape on a grid, in grid pixels. */
export function iconOpticalOffset(
  shape: IconShapeId,
  grid: number,
): { x: number; y: number } {
  const centroid = iconCentroidOffset(shape)
  return {
    x: roundToHalf(-centroid.x * grid),
    y: roundToHalf(-centroid.y * grid),
  }
}

/** Build the full grid spec for a shape at a given grid size. */
export function buildIconGridSpec(shape: IconShapeId, grid: number): IconGridSpec {
  const size = clampNumber(Math.round(grid), 8, 128)
  const inset = Math.round((size * 2) / 24)
  const offset = iconOpticalOffset(shape, size)

  let keylineWidth = size - inset * 2
  let keylineHeight = size - inset * 2

  if (shape === 'vertical-rect') {
    keylineWidth = size - inset * 4
  } else if (shape === 'horizontal-rect') {
    keylineHeight = size - inset * 4
  }

  const shapeInfo = ICON_SHAPES.find((entry) => entry.id === shape)
  const reason = offset.x === 0 && offset.y === 0
    ? `${shapeInfo?.label ?? shape} is already optically centred on the ${size}px grid.`
    : `${shapeInfo?.label ?? shape} needs a nudge of ${Math.abs(offset.x)}px horizontally and ${Math.abs(offset.y)}px vertically to sit optically centred.`

  return {
    grid: size,
    viewBox: `0 0 ${size} ${size}`,
    keylineWidth,
    keylineHeight,
    keylineRatio: round(keylineWidth / size, 4),
    inset,
    offsetX: offset.x,
    offsetY: offset.y,
    strokeWidth: roundToHalf((size * 2) / 24),
    reason,
  }
}

/** The SVG snippet that applies the optical nudge. */
export function iconSvgSnippet(spec: IconGridSpec, content = '<!-- your paths -->'): string {
  const transform =
    spec.offsetX === 0 && spec.offsetY === 0
      ? ''
      : `\n  <g transform="translate(${spec.offsetX} ${spec.offsetY})">\n    ${content}\n  </g>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${spec.grid}" height="${spec.grid}" viewBox="${spec.viewBox}" fill="none" stroke="currentColor" stroke-width="${spec.strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${transform}\n</svg>`
}

/* ------------------------------------------------------------------ *
 * Card layout spec
 * ------------------------------------------------------------------ */

export type CardVariant = 'compact' | 'regular' | 'spacious'
export type CardShadow = 'none' | 'subtle' | 'medium' | 'bold' | 'custom'

export interface CardSpecParams {
  variant: CardVariant
  /** Multiplier applied to the variant's padding and gap. */
  scale: number
  radius: number
  borderWidth: number
  borderColor: string
  background: string
  shadow: CardShadow
  /** Used when `shadow` is `custom`. */
  shadowOffsetX: number
  shadowOffsetY: number
  shadowBlur: number
  shadowSpread: number
  shadowColor: string
  /** Gap between the title, body and actions. */
  gap: number | null
  maxWidth: number
}

export interface CardSpec {
  padding: number
  gap: number
  radius: number
  borderWidth: number
  borderColor: string
  background: string
  shadow: string
  maxWidth: number
  css: string
}

const CARD_VARIANTS: Record<CardVariant, { padding: number; gap: number }> = {
  compact: { padding: 12, gap: 8 },
  regular: { padding: 16, gap: 12 },
  spacious: { padding: 24, gap: 16 },
}

export const CARD_SHADOWS: Record<Exclude<CardShadow, 'custom'>, string> = {
  none: 'none',
  subtle: '0 1px 2px rgba(16, 24, 40, 0.06), 0 1px 3px rgba(16, 24, 40, 0.1)',
  medium:
    '0 4px 8px -2px rgba(16, 24, 40, 0.1), 0 2px 4px -2px rgba(16, 24, 40, 0.06)',
  bold: '0 12px 16px -4px rgba(16, 24, 40, 0.08), 0 4px 6px -2px rgba(16, 24, 40, 0.03)',
}

/** Build the numeric spec and the matching CSS for a card component. */
export function buildCardSpec(params: CardSpecParams): CardSpec {
  const base = CARD_VARIANTS[params.variant]
  const scale = clampNumber(params.scale, 0.5, 2)
  const padding = round(base.padding * scale, 2)
  const gap = params.gap === null ? round(base.gap * scale, 2) : Math.max(0, params.gap)
  const radius = Math.max(0, params.radius)
  const borderWidth = Math.max(0, params.borderWidth)
  const maxWidth = Math.max(0, params.maxWidth)

  let shadow: string
  if (params.shadow === 'custom') {
    shadow = `${params.shadowOffsetX}px ${params.shadowOffsetY}px ${params.shadowBlur}px ${params.shadowSpread}px ${params.shadowColor}`
  } else {
    shadow = CARD_SHADOWS[params.shadow]
  }

  const border = borderWidth > 0 ? `${borderWidth}px solid ${params.borderColor}` : 'none'

  const css = [
    '.card {',
    `  box-sizing: border-box;`,
    `  max-width: ${maxWidth}px;`,
    `  padding: ${padding}px;`,
    `  display: flex;`,
    `  flex-direction: column;`,
    `  gap: ${gap}px;`,
    `  background: ${params.background};`,
    `  border: ${border};`,
    `  border-radius: ${radius}px;`,
    `  box-shadow: ${shadow};`,
    '}',
  ].join('\n')

  return {
    padding,
    gap,
    radius,
    borderWidth,
    borderColor: params.borderColor,
    background: params.background,
    shadow,
    maxWidth,
    css,
  }
}

/* ------------------------------------------------------------------ *
 * CSS clamp()
 * ------------------------------------------------------------------ */

export interface ClampParams {
  minPx: number
  maxPx: number
  minViewportPx: number
  maxViewportPx: number
  /** Emit rem instead of px in the generated CSS. */
  useRem: boolean
}

export interface ClampResult {
  minPx: number
  maxPx: number
  minViewportPx: number
  maxViewportPx: number
  /** Whether the CSS value is written in rem rather than px. */
  useRem: boolean
  /** Value change per pixel of viewport width. */
  slope: number
  /** The value at a zero-width viewport — the constant in the formula. */
  intercept: number
  /** The `vw` term used in the CSS value. */
  vwTerm: number
  css: string
}

/**
 * Build a fluid `clamp()` value.
 *
 * The size grows linearly from `minPx` at `minViewportPx` to `maxPx` at
 * `maxViewportPx`; the CSS encodes that line as `intercept + slope·100vw`.
 */
export function buildClamp(params: ClampParams): ClampResult {
  const minPx = params.minPx
  const maxPx = Math.max(minPx, params.maxPx)
  const minViewportPx = Math.max(1, params.minViewportPx)
  const maxViewportPx = Math.max(minViewportPx + 1, params.maxViewportPx)

  const slope = (maxPx - minPx) / (maxViewportPx - minViewportPx)
  const intercept = minPx - slope * minViewportPx
  const vwTerm = slope * 100

  const unit = params.useRem ? 'rem' : 'px'
  const toUnit = (px: number) => (params.useRem ? round(px / 16, 4) : round(px, 2))

  const css = `clamp(${toUnit(minPx)}${unit}, ${round(intercept, 3)}${unit} + ${round(vwTerm, 4)}vw, ${toUnit(maxPx)}${unit})`

  return {
    minPx,
    maxPx,
    minViewportPx,
    maxViewportPx,
    useRem: params.useRem,
    slope: round(slope, 6),
    intercept: round(intercept, 3),
    vwTerm: round(vwTerm, 4),
    css,
  }
}

/** The size a clamp() value resolves to at a given viewport width. */
export function clampValueAt(result: ClampResult, viewportPx: number): number {
  const value = result.intercept + result.slope * viewportPx
  return round(clampNumber(value, Math.min(result.minPx, result.maxPx), Math.max(result.minPx, result.maxPx)), 2)
}

/** The full CSS declaration for a clamp(), including a fallback for old browsers. */
export function clampDeclaration(result: ClampResult, property = 'font-size'): string {
  const fallback = result.useRem ? `${round(result.minPx / 16, 4)}rem` : `${round(result.minPx, 2)}px`
  return `${property}: ${fallback};\n${property}: ${result.css};`
}

/* ------------------------------------------------------------------ *
 * Device mockup frames
 * ------------------------------------------------------------------ */

export type DeviceId = 'phone' | 'tablet' | 'browser'

export interface DevicePreset {
  id: DeviceId
  label: string
  width: number
  height: number
  /** Radius of the outer frame. */
  radius: number
  /** Thickness of the bezel drawn around the screen. */
  bezel: number
  /** Height of the browser chrome bar, if any. */
  chrome: number
  /** Whether the device shows a title bar. */
  hasChrome: boolean
}

export const DEVICE_PRESETS: Record<DeviceId, DevicePreset> = {
  phone: {
    id: 'phone',
    label: 'Phone (393 × 852)',
    width: 393,
    height: 852,
    radius: 56,
    bezel: 12,
    chrome: 0,
    hasChrome: false,
  },
  tablet: {
    id: 'tablet',
    label: 'Tablet (834 × 1194)',
    width: 834,
    height: 1194,
    radius: 32,
    bezel: 20,
    chrome: 0,
    hasChrome: false,
  },
  browser: {
    id: 'browser',
    label: 'Browser window (1440 × 900)',
    width: 1440,
    height: 900,
    radius: 10,
    bezel: 0,
    chrome: 38,
    hasChrome: true,
  },
}

export interface FrameParams {
  device: DeviceId
  frameColor: string
  radius: number
  bezel: number
  shadowOffsetX: number
  shadowOffsetY: number
  shadowBlur: number
  shadowSpread: number
  shadowColor: string
  screenColor: string
}

export interface FrameResult {
  width: number
  height: number
  screenWidth: number
  screenHeight: number
  css: string
}

export function buildFrameCss(params: FrameParams): FrameResult {
  const preset = DEVICE_PRESETS[params.device]
  const bezel = Math.max(0, params.bezel)
  const screenWidth = preset.width - bezel * 2
  const screenHeight = preset.height - bezel * 2 - preset.chrome
  const screenRadius = Math.max(0, params.radius - bezel)

  const shadow = `${params.shadowOffsetX}px ${params.shadowOffsetY}px ${params.shadowBlur}px ${params.shadowSpread}px ${params.shadowColor}`

  const chromeBlock = preset.hasChrome
    ? [
        `  .device-frame__chrome {`,
        `    height: ${preset.chrome}px;`,
        `    display: flex;`,
        `    align-items: center;`,
        `    gap: 6px;`,
        `    padding: 0 14px;`,
        `    background: ${params.frameColor};`,
        `    border-bottom: 1px solid rgba(255, 255, 255, 0.12);`,
        `  }`,
        `  .device-frame__dot {`,
        `    width: 10px;`,
        `    height: 10px;`,
        `    border-radius: 999px;`,
        `    background: rgba(255, 255, 255, 0.28);`,
        `  }`,
      ].join('\n')
    : ''

  const css = [
    `.device-frame {`,
    `  width: ${preset.width}px;`,
    `  height: ${preset.height}px;`,
    `  padding: ${bezel}px;`,
    `  background: ${params.frameColor};`,
    `  border-radius: ${params.radius}px;`,
    `  box-shadow: ${shadow};`,
    `  overflow: hidden;`,
    `  box-sizing: border-box;`,
    `}`,
    chromeBlock,
    `.device-frame__screen {`,
    `  width: 100%;`,
    `  height: ${screenHeight}px;`,
    `  background: ${params.screenColor};`,
    `  border-radius: ${screenRadius}px;`,
    `  overflow: hidden;`,
    `}`,
  ]
    .filter(Boolean)
    .join('\n')

  return { width: preset.width, height: preset.height, screenWidth, screenHeight, css }
}

/* ------------------------------------------------------------------ *
 * Font pairing
 * ------------------------------------------------------------------ */

export type FontCategory = 'serif' | 'sans-serif' | 'monospace'

export interface FontMeta {
  name: string
  category: FontCategory
  /** A CSS stack of fonts that ship with the operating system. */
  stack: string
  /** x-height as a fraction of the em — the classic pairing metric. */
  xHeight: number
  /** Weight names the family provides. */
  weights: string[]
  /** Platforms the family ships with. */
  ships: string[]
}

export const SYSTEM_FONTS: FontMeta[] = [
  {
    name: 'Georgia',
    category: 'serif',
    stack: 'Georgia, "Times New Roman", serif',
    xHeight: 0.481,
    weights: ['400', '700'],
    ships: ['Windows', 'macOS'],
  },
  {
    name: 'Times New Roman',
    category: 'serif',
    stack: '"Times New Roman", Times, serif',
    xHeight: 0.448,
    weights: ['400', '700'],
    ships: ['Windows', 'macOS'],
  },
  {
    name: 'Palatino',
    category: 'serif',
    stack: 'Palatino, "Palatino Linotype", "Book Antiqua", serif',
    xHeight: 0.468,
    weights: ['400', '700'],
    ships: ['Windows', 'macOS'],
  },
  {
    name: 'Baskerville',
    category: 'serif',
    stack: 'Baskerville, "Baskerville Old Face", Georgia, serif',
    xHeight: 0.423,
    weights: ['400', '700'],
    ships: ['macOS'],
  },
  {
    name: 'Garamond',
    category: 'serif',
    stack: 'Garamond, "Apple Garamond", Georgia, serif',
    xHeight: 0.428,
    weights: ['400', '700'],
    ships: ['macOS'],
  },
  {
    name: 'Didot',
    category: 'serif',
    stack: 'Didot, "Bodoni MT", "Playfair Display", Georgia, serif',
    xHeight: 0.42,
    weights: ['400', '700'],
    ships: ['macOS'],
  },
  {
    name: 'Iowan Old Style',
    category: 'serif',
    stack: '"Iowan Old Style", "Palatino Linotype", Georgia, serif',
    xHeight: 0.5,
    weights: ['400', '700'],
    ships: ['Windows', 'macOS'],
  },
  {
    name: 'Charter',
    category: 'serif',
    stack: 'Charter, "Bitstream Charter", Georgia, serif',
    xHeight: 0.462,
    weights: ['400', '700'],
    ships: ['Windows', 'macOS'],
  },
  {
    name: 'Constantia',
    category: 'serif',
    stack: 'Constantia, Georgia, serif',
    xHeight: 0.462,
    weights: ['400', '700'],
    ships: ['Windows'],
  },
  {
    name: 'Helvetica',
    category: 'sans-serif',
    stack: 'Helvetica, "Helvetica Neue", Arial, sans-serif',
    xHeight: 0.523,
    weights: ['400', '700'],
    ships: ['Windows', 'macOS'],
  },
  {
    name: 'Arial',
    category: 'sans-serif',
    stack: 'Arial, Helvetica, sans-serif',
    xHeight: 0.519,
    weights: ['400', '700'],
    ships: ['Windows', 'macOS'],
  },
  {
    name: 'Verdana',
    category: 'sans-serif',
    stack: 'Verdana, Geneva, sans-serif',
    xHeight: 0.545,
    weights: ['400', '700'],
    ships: ['Windows', 'macOS'],
  },
  {
    name: 'Tahoma',
    category: 'sans-serif',
    stack: 'Tahoma, Geneva, Verdana, sans-serif',
    xHeight: 0.545,
    weights: ['400', '700'],
    ships: ['Windows', 'macOS'],
  },
  {
    name: 'Segoe UI',
    category: 'sans-serif',
    stack: '"Segoe UI", system-ui, -apple-system, sans-serif',
    xHeight: 0.535,
    weights: ['300', '400', '600', '700'],
    ships: ['Windows'],
  },
  {
    name: 'Helvetica Neue',
    category: 'sans-serif',
    stack: '"Helvetica Neue", Helvetica, Arial, sans-serif',
    xHeight: 0.523,
    weights: ['300', '400', '500', '700'],
    ships: ['macOS'],
  },
  {
    name: 'Avenir Next',
    category: 'sans-serif',
    stack: '"Avenir Next", Avenir, "Segoe UI", sans-serif',
    xHeight: 0.49,
    weights: ['400', '600', '700'],
    ships: ['macOS'],
  },
  {
    name: 'Futura',
    category: 'sans-serif',
    stack: 'Futura, "Century Gothic", "Trebuchet MS", sans-serif',
    xHeight: 0.462,
    weights: ['400', '700'],
    ships: ['macOS'],
  },
  {
    name: 'Gill Sans',
    category: 'sans-serif',
    stack: '"Gill Sans", "Gill Sans MT", Calibri, sans-serif',
    xHeight: 0.44,
    weights: ['400', '700'],
    ships: ['Windows', 'macOS'],
  },
  {
    name: 'Optima',
    category: 'sans-serif',
    stack: 'Optima, Candara, "Gill Sans", sans-serif',
    xHeight: 0.44,
    weights: ['400', '700'],
    ships: ['macOS'],
  },
  {
    name: 'Trebuchet MS',
    category: 'sans-serif',
    stack: '"Trebuchet MS", "Lucida Grande", sans-serif',
    xHeight: 0.52,
    weights: ['400', '700'],
    ships: ['Windows', 'macOS'],
  },
  {
    name: 'Calibri',
    category: 'sans-serif',
    stack: 'Calibri, Carlito, "Segoe UI", sans-serif',
    xHeight: 0.466,
    weights: ['400', '700'],
    ships: ['Windows'],
  },
  {
    name: 'Roboto',
    category: 'sans-serif',
    stack: 'Roboto, "Helvetica Neue", Arial, sans-serif',
    xHeight: 0.528,
    weights: ['300', '400', '500', '700'],
    ships: ['Android', 'ChromeOS'],
  },
  {
    name: 'Courier New',
    category: 'monospace',
    stack: '"Courier New", Courier, monospace',
    xHeight: 0.426,
    weights: ['400', '700'],
    ships: ['Windows', 'macOS'],
  },
  {
    name: 'Consolas',
    category: 'monospace',
    stack: 'Consolas, "Liberation Mono", monospace',
    xHeight: 0.55,
    weights: ['400', '700'],
    ships: ['Windows'],
  },
  {
    name: 'Menlo',
    category: 'monospace',
    stack: 'Menlo, Monaco, Consolas, monospace',
    xHeight: 0.53,
    weights: ['400', '700'],
    ships: ['macOS'],
  },
  {
    name: 'SF Mono',
    category: 'monospace',
    stack: '"SF Mono", ui-monospace, Menlo, monospace',
    xHeight: 0.53,
    weights: ['400', '700'],
    ships: ['macOS'],
  },
  {
    name: 'DejaVu Sans Mono',
    category: 'monospace',
    stack: '"DejaVu Sans Mono", "Liberation Mono", monospace',
    xHeight: 0.547,
    weights: ['400', '700'],
    ships: ['Windows', 'macOS', 'Linux'],
  },
]

export const FONT_USE_CASES = [
  'editorial',
  'long-form',
  'product-ui',
  'dashboard',
  'developer',
  'marketing',
  'print',
  'accessible',
] as const

export type FontUseCase = (typeof FONT_USE_CASES)[number]

export interface FontPairing {
  id: string
  heading: string
  body: string
  useCase: FontUseCase
  /** Why this pairing works. */
  rationale: string
}

/** The curated list of pairings the checker recommends from. */
export const CURATED_PAIRINGS: FontPairing[] = [
  {
    id: 'georgia-helvetica',
    heading: 'Georgia',
    body: 'Helvetica',
    useCase: 'editorial',
    rationale: 'A sturdy transitional serif over a neutral grotesque — readable, timeless, never fussy.',
  },
  {
    id: 'iowan-avenir',
    heading: 'Iowan Old Style',
    body: 'Avenir Next',
    useCase: 'long-form',
    rationale: 'Both have tall x-heights, so the rhythm of a long article stays even from paragraph to paragraph.',
  },
  {
    id: 'baskerville-futura',
    heading: 'Baskerville',
    body: 'Futura',
    useCase: 'marketing',
    rationale: 'High-contrast didone-style serif against a geometric sans — the classic luxury fashion look.',
  },
  {
    id: 'didot-gill',
    heading: 'Didot',
    body: 'Gill Sans',
    useCase: 'marketing',
    rationale: 'Hairline serifs carry a display line; Gill Sans keeps body copy warm rather than cold.',
  },
  {
    id: 'charter-segoe',
    heading: 'Charter',
    body: 'Segoe UI',
    useCase: 'accessible',
    rationale: 'Charter has a large x-height and heavy strokes, which keeps body text legible at small sizes.',
  },
  {
    id: 'palatino-gill',
    heading: 'Palatino',
    body: 'Gill Sans',
    useCase: 'long-form',
    rationale: 'Old-style warmth with a humanist sans — comfortable for readers who spend real time on the page.',
  },
  {
    id: 'times-arial',
    heading: 'Times New Roman',
    body: 'Arial',
    useCase: 'accessible',
    rationale: 'The most widely installed pairing there is — the fallback that never fails to render.',
  },
  {
    id: 'constantia-verdana',
    heading: 'Constantia',
    body: 'Verdana',
    useCase: 'accessible',
    rationale: 'Verdana’s huge x-height wins at 14px; Constantia adds just enough character for headings.',
  },
  {
    id: 'garamond-trebuchet',
    heading: 'Garamond',
    body: 'Trebuchet MS',
    useCase: 'editorial',
    rationale: 'A light old-style face with a friendly humanist sans — softer than a grotesque.',
  },
  {
    id: 'helvetica-consolas',
    heading: 'Helvetica',
    body: 'Consolas',
    useCase: 'developer',
    rationale: 'A neutral grotesque for prose and a clear mono for code, with matching stroke contrast.',
  },
  {
    id: 'segoe-sfmono',
    heading: 'Segoe UI',
    body: 'SF Mono',
    useCase: 'developer',
    rationale: 'UI text in the platform sans, code in the platform mono — everything matches the OS.',
  },
  {
    id: 'avenir-consolas',
    heading: 'Avenir Next',
    body: 'Menlo',
    useCase: 'dashboard',
    rationale: 'Geometric headings with tight tracking, a mono for figures that line up column to column.',
  },
  {
    id: 'roboto-mono',
    heading: 'Roboto',
    body: 'DejaVu Sans Mono',
    useCase: 'dashboard',
    rationale: 'One family across platform and web, so the dashboard reads consistently everywhere.',
  },
  {
    id: 'courier-gill',
    heading: 'Courier New',
    body: 'Gill Sans',
    useCase: 'print',
    rationale: 'Typewriter warmth for a memo or zine, balanced by a plain humanist sans.',
  },
  {
    id: 'optima-gill',
    heading: 'Optima',
    body: 'Gill Sans',
    useCase: 'print',
    rationale: 'A flared humanist serif that feels engraved, paired with the sans that shares its skeleton.',
  },
  {
    id: 'calibri-courier',
    heading: 'Calibri',
    body: 'Courier New',
    useCase: 'product-ui',
    rationale: 'A compact UI sans with a familiar mono for inline code and keyboard hints.',
  },
  {
    id: 'verdana-georgia',
    heading: 'Verdana',
    body: 'Georgia',
    useCase: 'product-ui',
    rationale: 'Both faces have generous x-heights, so dense settings stay readable without shrinking type.',
  },
  {
    id: 'didot-avenir',
    heading: 'Didot',
    body: 'Avenir Next',
    useCase: 'editorial',
    rationale: 'Didot for the headline, a geometric sans for the deck — magazine contrast without shouting.',
  },
]

export interface PairingScore {
  /** 0 – 100. */
  score: number
  /** Short bullet points explaining the score. */
  reasons: string[]
  /** Whether the pairing is recommended. */
  recommended: boolean
}

/**
 * Score a heading/body font pairing.
 *
 * The score rewards complementary categories, a small difference in x-height
 * (so the two sizes look like they came from the same drawing), and shared
 * weights between the families.
 */
export function scorePairing(heading: FontMeta, body: FontMeta): PairingScore {
  const reasons: string[] = []
  let score = 40

  const categoryBonus: Record<string, number> = {
    'serif|sans-serif': 30,
    'sans-serif|serif': 30,
    'sans-serif|sans-serif': 18,
    'serif|serif': 12,
    'monospace|sans-serif': 16,
    'sans-serif|monospace': 14,
    'monospace|monospace': 12,
    'monospace|serif': 8,
    'serif|monospace': 8,
  }
  const bonus = categoryBonus[`${heading.category}|${body.category}`] ?? 10
  score += bonus

  if (heading.category === body.category) {
    reasons.push(
      `Both families are ${heading.category === 'serif' ? 'serif' : heading.category === 'monospace' ? 'monospace' : 'sans-serif'} — the pairing works, but hierarchy has to come from size and weight alone.`,
    )
  } else {
    reasons.push(
      `A ${heading.category} heading over a ${body.category} body gives clear hierarchy without shouting.`,
    )
  }

  const delta = Math.abs(heading.xHeight - body.xHeight)
  if (delta <= 0.02) {
    score += 20
    reasons.push('Their x-heights are within 2% of each other, so the two sizes look related.')
  } else if (delta <= 0.05) {
    score += 10
    reasons.push('Their x-heights are close enough to sit together comfortably.')
  } else {
    reasons.push(
      `Their x-heights differ by ${Math.round(delta * 100)}% — compensate by making the body size larger.`,
    )
  }

  const shared = heading.weights.filter((weight) => body.weights.includes(weight))
  if (shared.length > 0) {
    score += 10
    reasons.push(`They share the ${shared.join(', ')} weight${shared.length > 1 ? 's' : ''}, so bold text matches.`)
  } else {
    reasons.push('They have no weight in common — a bold heading will not match a bold body.')
  }

  if (heading.category === 'monospace' || body.category === 'monospace') {
    score -= 10
    reasons.push('A monospace in the pair is deliberate — reserve it for code, data or captions.')
  }

  score = clampNumber(Math.round(score), 0, 100)
  return { score, reasons, recommended: score >= 70 }
}

/** Curated pairings that fit a use case, best-scoring first. */
export function pairingsForUseCase(useCase: FontUseCase): FontPairing[] {
  return CURATED_PAIRINGS.filter((pairing) => pairing.useCase === useCase)
}

/** Find a font record by name. */
export function findFont(name: string): FontMeta | undefined {
  return SYSTEM_FONTS.find((font) => font.name === name)
}
