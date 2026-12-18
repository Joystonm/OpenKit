/**
 * Colour maths shared by every design tool.
 *
 * Everything in this file is pure — no DOM, no network — so the picker, the
 * converter, the palette generator and the contrast checker all agree on the
 * same numbers.
 *
 * Conventions:
 *   RGB channels are 0–255.
 *   HSL / HSV / HWB saturation + lightness are 0–1 (hue is 0–360).
 *   CMYK components are 0–1.
 */

export interface RGB {
  r: number
  g: number
  b: number
}

export interface RGBA extends RGB {
  a: number
}

export interface HSL {
  h: number
  s: number
  l: number
}

export interface HSV {
  h: number
  s: number
  v: number
}

export interface HWB {
  h: number
  w: number
  b: number
}

export interface CMYK {
  c: number
  m: number
  y: number
  k: number
}

export type BlendMode = 'normal' | 'multiply' | 'screen' | 'overlay' | 'darken' | 'lighten'

export const BLEND_MODES: { value: BlendMode; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'multiply', label: 'Multiply' },
  { value: 'screen', label: 'Screen' },
  { value: 'overlay', label: 'Overlay' },
  { value: 'darken', label: 'Darken' },
  { value: 'lighten', label: 'Lighten' },
]

export function clamp(n: number, min = 0, max = 1): number {
  if (!Number.isFinite(n)) return min
  return n < min ? min : n > max ? max : n
}

export function round(n: number, places = 0): number {
  const factor = 10 ** places
  return Math.round(n * factor) / factor
}

/* ------------------------------------------------------------------ *
 * Conversion
 * ------------------------------------------------------------------ */

export function rgbToHsl({ r, g, b }: RGB): HSL {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  let h = 0
  let s = 0

  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0)
    else if (max === gn) h = (bn - rn) / d + 2
    else h = (rn - gn) / d + 4
    h *= 60
  }

  return { h: round(((h % 360) + 360) % 360, 2), s: round(s, 4), l: round(l, 4) }
}

export function hslToRgb({ h, s, l }: HSL): RGB {
  const hue = ((h % 360) + 360) % 360
  const sat = clamp(s)
  const lum = clamp(l)

  if (sat === 0) {
    const v = Math.round(lum * 255)
    return { r: v, g: v, b: v }
  }

  const q = lum < 0.5 ? lum * (1 + sat) : lum + sat - lum * sat
  const p = 2 * lum - q
  const channel = (t: number): number => {
    let tt = t
    if (tt < 0) tt += 1
    if (tt > 1) tt -= 1
    if (tt < 1 / 6) return p + (q - p) * 6 * tt
    if (tt < 1 / 2) return q
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6
    return p
  }

  const hn = hue / 360
  return {
    r: Math.round(channel(hn + 1 / 3) * 255),
    g: Math.round(channel(hn) * 255),
    b: Math.round(channel(hn - 1 / 3) * 255),
  }
}

export function rgbToHsv({ r, g, b }: RGB): HSV {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const d = max - min
  let h = 0

  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60
    else if (max === gn) h = ((bn - rn) / d + 2) * 60
    else h = ((rn - gn) / d + 4) * 60
  }

  return {
    h: round(((h % 360) + 360) % 360, 2),
    s: round(max === 0 ? 0 : d / max, 4),
    v: round(max, 4),
  }
}

export function hsvToRgb({ h, s, v }: HSV): RGB {
  const hue = ((h % 360) + 360) % 360
  const sat = clamp(s)
  const val = clamp(v)

  const i = Math.floor(hue / 60) % 6
  const f = hue / 60 - Math.floor(hue / 60)
  const p = val * (1 - sat)
  const q = val * (1 - f * sat)
  const t = val * (1 - (1 - f) * sat)

  let r = val
  let g = val
  let b = val
  if (i === 0) {
    r = val
    g = t
    b = p
  } else if (i === 1) {
    r = q
    g = val
    b = p
  } else if (i === 2) {
    r = p
    g = val
    b = t
  } else if (i === 3) {
    r = p
    g = q
    b = val
  } else if (i === 4) {
    r = t
    g = p
    b = val
  } else {
    r = val
    g = p
    b = q
  }

  return { r: Math.round(r * 255), g: Math.round(g * 255), b: Math.round(b * 255) }
}

export function rgbToHwb({ r, g, b }: RGB): HWB {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const { h } = rgbToHsv({ r, g, b })
  const white = Math.min(rn, gn, bn)
  const black = 1 - Math.max(rn, gn, bn)
  return { h, w: round(white, 4), b: round(black, 4) }
}

export function hwbToRgb({ h, w, b }: HWB): RGB {
  const whiteness = clamp(w)
  const blackness = clamp(b)
  if (whiteness + blackness >= 1) {
    // Washed out to a flat grey.
    const grey = Math.round((whiteness / (whiteness + blackness)) * 255)
    return { r: grey, g: grey, b: grey }
  }
  // HWB is HSL with the whiteness pulled out: the pure hue colour has
  // max = 1 - B and min = W, so L = (max + min) / 2 and
  // S = (max - min) / (1 - |2L - 1|).
  const max = 1 - blackness
  const min = whiteness
  const l = (max + min) / 2
  const s = (max - min) / (1 - Math.abs(max + min - 1))
  return hslToRgb({ h, s, l })
}

export function rgbToCmyk({ r, g, b }: RGB): CMYK {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const k = 1 - Math.max(rn, gn, bn)
  if (k === 1) return { c: 0, m: 0, y: 0, k: 1 }
  return {
    c: round((1 - rn - k) / (1 - k), 4),
    m: round((1 - gn - k) / (1 - k), 4),
    y: round((1 - bn - k) / (1 - k), 4),
    k: round(k, 4),
  }
}

export function cmykToRgb({ c, m, y, k }: CMYK): RGB {
  const r = 255 * (1 - clamp(c)) * (1 - clamp(k))
  const g = 255 * (1 - clamp(m)) * (1 - clamp(k))
  const b = 255 * (1 - clamp(y)) * (1 - clamp(k))
  return { r: Math.round(r), g: Math.round(g), b: Math.round(b) }
}

/* ------------------------------------------------------------------ *
 * Formatting
 * ------------------------------------------------------------------ */

export function toHex({ r, g, b }: RGB): string {
  const part = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')
  return `#${part(r)}${part(g)}${part(b)}`.toUpperCase()
}

export function toHexWithAlpha({ r, g, b }: RGB, alpha: number): string {
  const part = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')
  const a = clamp(Math.round(alpha * 255), 0, 255).toString(16).padStart(2, '0')
  return `#${part(r)}${part(g)}${part(b)}${a}`.toUpperCase()
}

export function toRgbString({ r, g, b }: RGB): string {
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`
}

export function toRgbaString({ r, g, b }: RGB, alpha: number): string {
  const a = round(clamp(alpha), 3)
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${a})`
}

export function toHslString({ h, s, l }: HSL): string {
  return `hsl(${round(h, 1)}, ${round(s * 100, 1)}%, ${round(l * 100, 1)}%)`
}

export function toHslaString({ h, s, l }: HSL, alpha: number): string {
  return `hsla(${round(h, 1)}, ${round(s * 100, 1)}%, ${round(l * 100, 1)}%, ${round(clamp(alpha), 3)})`
}

export function toHsvString({ h, s, v }: HSV): string {
  return `hsv(${round(h, 1)}, ${round(s * 100, 1)}%, ${round(v * 100, 1)}%)`
}

export function toHwbString({ h, w, b }: HWB): string {
  return `hwb(${round(h, 1)}, ${round(w * 100, 1)}%, ${round(b * 100, 1)}%)`
}

export function toCmykString({ c, m, y, k }: CMYK): string {
  return `cmyk(${round(c * 100, 1)}%, ${round(m * 100, 1)}%, ${round(y * 100, 1)}%, ${round(k * 100, 1)}%)`
}

/* ------------------------------------------------------------------ *
 * CSS named colours
 * ------------------------------------------------------------------ */

export const CSS_NAMED_COLORS: Record<string, string> = {
  aliceblue: '#F0F8FF',
  antiquewhite: '#FAEBD7',
  aqua: '#00FFFF',
  aquamarine: '#7FFFD4',
  azure: '#F0FFFF',
  beige: '#F5F5DC',
  bisque: '#FFE4C4',
  black: '#000000',
  blanchedalmond: '#FFEBCD',
  blue: '#0000FF',
  blueviolet: '#8A2BE2',
  brown: '#A52A2A',
  burlywood: '#DEB887',
  cadetblue: '#5F9EA0',
  chartreuse: '#7FFF00',
  chocolate: '#D2691E',
  coral: '#FF7F50',
  cornflowerblue: '#6495ED',
  cornsilk: '#FFF8DC',
  crimson: '#DC143C',
  cyan: '#00FFFF',
  darkblue: '#00008B',
  darkcyan: '#008B8B',
  darkgoldenrod: '#B8860B',
  darkgray: '#A9A9A9',
  darkgreen: '#006400',
  darkgrey: '#A9A9A9',
  darkkhaki: '#BDB76B',
  darkmagenta: '#8B008B',
  darkolivegreen: '#556B2F',
  darkorange: '#FF8C00',
  darkorchid: '#9932CC',
  darkred: '#8B0000',
  darksalmon: '#E9967A',
  darkseagreen: '#8FBC8F',
  darkslateblue: '#483D8B',
  darkslategray: '#2F4F4F',
  darkslategrey: '#2F4F4F',
  darkturquoise: '#00CED1',
  darkviolet: '#9400D3',
  deeppink: '#FF1493',
  deepskyblue: '#00BFFF',
  dimgray: '#696969',
  dimgrey: '#696969',
  dodgerblue: '#1E90FF',
  firebrick: '#B22222',
  floralwhite: '#FFFAF0',
  forestgreen: '#228B22',
  fuchsia: '#FF00FF',
  gainsboro: '#DCDCDC',
  ghostwhite: '#F8F8FF',
  gold: '#FFD700',
  goldenrod: '#DAA520',
  gray: '#808080',
  green: '#008000',
  greenyellow: '#ADFF2F',
  grey: '#808080',
  honeydew: '#F0FFF0',
  hotpink: '#FF69B4',
  indianred: '#CD5C5C',
  indigo: '#4B0082',
  ivory: '#FFFFF0',
  khaki: '#F0E68C',
  lavender: '#E6E6FA',
  lavenderblush: '#FFF0F5',
  lawngreen: '#7CFC00',
  lemonchiffon: '#FFFACD',
  lightblue: '#ADD8E6',
  lightcoral: '#F08080',
  lightcyan: '#E0FFFF',
  lightgoldenrodyellow: '#FAFAD2',
  lightgray: '#D3D3D3',
  lightgreen: '#90EE90',
  lightgrey: '#D3D3D3',
  lightpink: '#FFB6C1',
  lightsalmon: '#FFA07A',
  lightseagreen: '#20B2AA',
  lightskyblue: '#87CEFA',
  lightslategray: '#778899',
  lightslategrey: '#778899',
  lightsteelblue: '#B0C4DE',
  lightyellow: '#FFFFE0',
  lime: '#00FF00',
  limegreen: '#32CD32',
  linen: '#FAF0E6',
  magenta: '#FF00FF',
  maroon: '#800000',
  mediumaquamarine: '#66CDAA',
  mediumblue: '#0000CD',
  mediumorchid: '#BA55D3',
  mediumpurple: '#9370DB',
  mediumseagreen: '#3CB371',
  mediumslateblue: '#7B68EE',
  mediumspringgreen: '#00FA9A',
  mediumturquoise: '#48D1CC',
  mediumvioletred: '#C71585',
  midnightblue: '#191970',
  mintcream: '#F5FFFA',
  mistyrose: '#FFE4E1',
  moccasin: '#FFE4B5',
  navajowhite: '#FFDEAD',
  navy: '#000080',
  oldlace: '#FDF5E6',
  olive: '#808000',
  olivedrab: '#6B8E23',
  orange: '#FFA500',
  orangered: '#FF4500',
  orchid: '#DA70D6',
  palegoldenrod: '#EEE8AA',
  palegreen: '#98FB98',
  paleturquoise: '#AFEEEE',
  palevioletred: '#DB7093',
  papayawhip: '#FFEFD5',
  peachpuff: '#FFDAB9',
  peru: '#CD853F',
  pink: '#FFC0CB',
  plum: '#DDA0DD',
  powderblue: '#B0E0E6',
  purple: '#800080',
  rebeccapurple: '#663399',
  red: '#FF0000',
  rosybrown: '#BC8F8F',
  royalblue: '#4169E1',
  saddlebrown: '#8B4513',
  salmon: '#FA8072',
  sandybrown: '#F4A460',
  seagreen: '#2E8B57',
  seashell: '#FFF5EE',
  sienna: '#A0522D',
  silver: '#C0C0C0',
  skyblue: '#87CEEB',
  slateblue: '#6A5ACD',
  slategray: '#708090',
  slategrey: '#708090',
  snow: '#FFFAFA',
  springgreen: '#00FF7F',
  steelblue: '#4682B4',
  tan: '#D2B48C',
  teal: '#008080',
  thistle: '#D8BFD8',
  tomato: '#FF6347',
  turquoise: '#40E0D0',
  violet: '#EE82EE',
  wheat: '#F5DEB3',
  white: '#FFFFFF',
  whitesmoke: '#F5F5F5',
  yellow: '#FFFF00',
  yellowgreen: '#9ACD32',
}

export const CSS_NAMED_COLOR_LIST = Object.entries(CSS_NAMED_COLORS).sort(([a], [b]) =>
  a.localeCompare(b),
)

export function lookupNamedColor(name: string): RGB | null {
  const hex = CSS_NAMED_COLORS[name.trim().toLowerCase()]
  if (!hex) return null
  return parseHex(hex)
}

export function nearestNamedColor(rgb: RGB): { name: string; hex: string; distance: number } {
  let best = { name: 'black', hex: '#000000', distance: Number.POSITIVE_INFINITY }
  for (const [name, hex] of CSS_NAMED_COLOR_LIST) {
    const parsed = parseHex(hex)
    if (!parsed) continue
    const distance = (parsed.r - rgb.r) ** 2 + (parsed.g - rgb.g) ** 2 + (parsed.b - rgb.b) ** 2
    if (distance < best.distance) best = { name, hex, distance }
  }
  return best
}

/* ------------------------------------------------------------------ *
 * Parsing
 * ------------------------------------------------------------------ */

export function parseHex(input: string): RGBA | null {
  let value = input.trim().replace(/^#/, '')
  if (value.length === 3 || value.length === 4) {
    value = value
      .split('')
      .map((c) => c + c)
      .join('')
  }
  if (value.length !== 6 && value.length !== 8) return null
  if (!/^[0-9a-fA-F]+$/.test(value)) return null
  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16),
    a: value.length === 8 ? parseInt(value.slice(6, 8), 16) / 255 : 1,
  }
}

function parseChannel(raw: string): number {
  const value = raw.trim()
  if (value.endsWith('%')) return (parseFloat(value) / 100) * 255
  return parseFloat(value)
}

function parseAlpha(raw: string | undefined): number {
  if (raw === undefined) return 1
  const value = raw.trim()
  if (value.endsWith('%')) return clamp(parseFloat(value) / 100)
  return clamp(parseFloat(value))
}

/**
 * Parse any CSS-ish colour string into RGBA.
 * Supports hex (3/4/6/8 digits), rgb(), rgba(), hsl(), hsla(), hsv(),
 * hwb() and the CSS named colours.
 */
export function parseColor(input: string): RGBA | null {
  const text = input.trim()
  if (!text) return null

  if (text.startsWith('#')) return parseHex(text)

  const rgbMatch = text.match(
    /^rgba?\(\s*([^,\s/]+)\s*[,\s]\s*([^,\s/]+)\s*[,\s]\s*([^,\s/]+)\s*(?:[,/]\s*([^,\s/)]+)\s*)?\)$/i,
  )
  if (rgbMatch) {
    const r = parseChannel(rgbMatch[1])
    const g = parseChannel(rgbMatch[2])
    const b = parseChannel(rgbMatch[3])
    if ([r, g, b].some((v) => !Number.isFinite(v))) return null
    return {
      r: clamp(Math.round(r), 0, 255),
      g: clamp(Math.round(g), 0, 255),
      b: clamp(Math.round(b), 0, 255),
      a: parseAlpha(rgbMatch[4]),
    }
  }

  const hslMatch = text.match(
    /^hsla?\(\s*([-\d.]+)(?:deg|rad|turn)?\s*[,\s]\s*([\d.]+)%\s*[,\s]\s*([\d.]+)%\s*(?:[,/]\s*([^,\s/)]+)\s*)?\)$/i,
  )
  if (hslMatch) {
    const h = parseFloat(hslMatch[1])
    const s = parseFloat(hslMatch[2]) / 100
    const l = parseFloat(hslMatch[3]) / 100
    if (![h, s, l].every(Number.isFinite)) return null
    const rgb = hslToRgb({ h, s, l })
    return { ...rgb, a: parseAlpha(hslMatch[4]) }
  }

  const hsvMatch = text.match(
    /^hsva?\(\s*([-\d.]+)(?:deg)?\s*[,\s]\s*([\d.]+)%\s*[,\s]\s*([\d.]+)%\s*(?:[,/]\s*([^,\s/)]+)\s*)?\)$/i,
  )
  if (hsvMatch) {
    const h = parseFloat(hsvMatch[1])
    const s = parseFloat(hsvMatch[2]) / 100
    const v = parseFloat(hsvMatch[3]) / 100
    if (![h, s, v].every(Number.isFinite)) return null
    const rgb = hsvToRgb({ h, s, v })
    return { ...rgb, a: parseAlpha(hsvMatch[4]) }
  }

  const hwbMatch = text.match(
    /^hwb\(\s*([-\d.]+)(?:deg)?\s*[,\s]\s*([\d.]+)%\s*[,\s]\s*([\d.]+)%\s*(?:[,/]\s*([^,\s/)]+)\s*)?\)$/i,
  )
  if (hwbMatch) {
    const h = parseFloat(hwbMatch[1])
    const w = parseFloat(hwbMatch[2]) / 100
    const b = parseFloat(hwbMatch[3]) / 100
    if (![h, w, b].every(Number.isFinite)) return null
    const rgb = hwbToRgb({ h, w, b })
    return { ...rgb, a: parseAlpha(hwbMatch[4]) }
  }

  const cmykMatch = text.match(
    /^cmyk\(\s*([\d.]+)%\s*[,\s]\s*([\d.]+)%\s*[,\s]\s*([\d.]+)%\s*[,\s]\s*([\d.]+)%\s*\)$/i,
  )
  if (cmykMatch) {
    const values = cmykMatch.slice(1, 5).map((v) => parseFloat(v) / 100)
    if (!values.every(Number.isFinite)) return null
    const rgb = cmykToRgb({ c: values[0], m: values[1], y: values[2], k: values[3] })
    return { ...rgb, a: 1 }
  }

  const named = lookupNamedColor(text)
  if (named) return { ...named, a: 1 }

  return null
}

/* ------------------------------------------------------------------ *
 * Contrast
 * ------------------------------------------------------------------ */

/** WCAG 2.1 relative luminance. */
export function relativeLuminance({ r, g, b }: RGB): number {
  const channel = (raw: number): number => {
    const c = raw / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

/** WCAG 2.1 contrast ratio between two colours (1 – 21). */
export function contrastRatio(a: RGB, b: RGB): number {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  const light = Math.max(la, lb)
  const dark = Math.min(la, lb)
  return round((light + 0.05) / (dark + 0.05), 2)
}

/** Pick black or white — whichever reads better on the given colour. */
export function readableForeground(rgb: RGB): RGB {
  return contrastRatio(rgb, { r: 0, g: 0, b: 0 }) >= contrastRatio(rgb, { r: 255, g: 255, b: 255 })
    ? { r: 0, g: 0, b: 0 }
    : { r: 255, g: 255, b: 255 }
}

/* ------------------------------------------------------------------ *
 * Blending
 * ------------------------------------------------------------------ */

function blendChannel(mode: BlendMode, base: number, blend: number): number {
  switch (mode) {
    case 'normal':
      return blend
    case 'multiply':
      return (base * blend) / 255
    case 'screen':
      return 255 - ((255 - base) * (255 - blend)) / 255
    case 'overlay':
      return base < 128
        ? (2 * base * blend) / 255
        : 255 - (2 * (255 - base) * (255 - blend)) / 255
    case 'darken':
      return Math.min(base, blend)
    case 'lighten':
      return Math.max(base, blend)
  }
}

/**
 * Mix two colours. `ratio` is how much of the second colour to apply
 * (0 = first colour only, 1 = second colour only).
 */
export function mixColors(a: RGB, b: RGB, ratio: number, mode: BlendMode = 'normal'): RGB {
  const t = clamp(ratio)
  const mix = (x: number, y: number) => clamp(Math.round(x + (y - x) * t), 0, 255)
  return {
    r: mix(a.r, blendChannel(mode, a.r, b.r)),
    g: mix(a.g, blendChannel(mode, a.g, b.g)),
    b: mix(a.b, blendChannel(mode, a.b, b.b)),
  }
}

/* ------------------------------------------------------------------ *
 * Harmony
 * ------------------------------------------------------------------ */

export type HarmonyType =
  | 'monochromatic'
  | 'analogous'
  | 'complementary'
  | 'triadic'
  | 'tetradic'
  | 'split-complementary'

export const HARMONY_TYPES: { value: HarmonyType; label: string }[] = [
  { value: 'monochromatic', label: 'Monochromatic' },
  { value: 'analogous', label: 'Analogous' },
  { value: 'complementary', label: 'Complementary' },
  { value: 'triadic', label: 'Triadic' },
  { value: 'tetradic', label: 'Tetradic (square)' },
  { value: 'split-complementary', label: 'Split complementary' },
]

/** Hue offsets (in degrees) for each harmony, relative to the base hue. */
export function harmonyHues(type: HarmonyType, count: number): number[] {
  const base = 0
  switch (type) {
    case 'monochromatic':
      return Array.from({ length: count }, () => base)
    case 'analogous': {
      const spread = 30
      const half = Math.floor(count / 2)
      return Array.from({ length: count }, (_, i) => base + (i - half) * spread)
    }
    case 'complementary': {
      const pair = [base, base + 180]
      return Array.from({ length: count }, (_, i) => pair[i % 2])
    }
    case 'triadic': {
      const trio = [base, base + 120, base + 240]
      return Array.from({ length: count }, (_, i) => trio[i % 3])
    }
    case 'tetradic': {
      const square = [base, base + 90, base + 180, base + 270]
      return Array.from({ length: count }, (_, i) => square[i % 4])
    }
    case 'split-complementary': {
      const trio = [base, base + 150, base + 210]
      return Array.from({ length: count }, (_, i) => trio[i % 3])
    }
  }
}

/**
 * Build a harmonious palette from a base colour.
 *
 * `variation` controls how far the lightness/saturation move across the
 * palette (0 = flat, 1 = strong ramp).
 */
export function buildPalette(
  base: RGB,
  type: HarmonyType,
  count: number,
  variation = 0.5,
): RGB[] {
  const hues = harmonyHues(type, count)
  const baseHsl = rgbToHsl(base)
  const total = Math.max(1, count)
  const out: RGB[] = []

  for (let i = 0; i < count; i += 1) {
    const t = count === 1 ? 0.5 : i / (total - 1)
    const offset = t - 0.5
    const h = ((baseHsl.h + hues[i]) % 360 + 360) % 360
    const l = clamp(baseHsl.l + offset * 0.5 * variation, 0.06, 0.94)
    const s = clamp(baseHsl.s * (1 - Math.abs(offset) * 0.6 * variation) + 0.02 * variation, 0, 1)
    out.push(hslToRgb({ h, s, l }))
  }

  return out
}

/* ------------------------------------------------------------------ *
 * Tints & shades
 * ------------------------------------------------------------------ */

/** Tailwind-style steps, lightest first. */
export const SHADE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const

/**
 * Build a 50 → 950 tint/shade scale around a base colour.
 *
 * `base` is treated as the 500 step; steps above it are tints (mixed with
 * white) and steps below it are shades (mixed with black).
 */
export function buildShadeScale(base: RGB): Record<string, RGB> {
  const scale: Record<string, RGB> = {}
  const baseHsl = rgbToHsl(base)

  for (const step of SHADE_STEPS) {
    if (step === 500) {
      scale[String(step)] = base
      continue
    }
    if (step < 500) {
      // Tint: blend towards white. 50 is the lightest, 400 close to base.
      const amount = (500 - step) / 450 // 50 → 1.0, 400 → 0.222
      const tint = { r: 255, g: 255, b: 255 }
      const rgb = mixColors(base, tint, Math.min(1, amount * 0.95))
      scale[String(step)] = rgb
    } else {
      // Shade: blend towards black, deepening as the step grows.
      const amount = (step - 500) / 450 // 600 → 0.222, 950 → 1.0
      const rgb = mixColors(base, { r: 0, g: 0, b: 0 }, Math.min(0.92, amount * 0.88))
      scale[String(step)] = rgb
    }
  }

  // Keep a touch of the base hue in the palest steps so they do not read grey.
  const lightest = scale['50']
  scale['50'] = hslToRgb({ h: baseHsl.h, s: Math.min(baseHsl.s, 0.45), l: rgbToHsl(lightest).l })

  return scale
}
