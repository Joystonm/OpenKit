/**
 * Pure conversion helpers for the wave-two converter tools.
 *
 * Every factor in this file is written out explicitly and is documented, so
 * the numbers can be checked by hand and unit-tested without a DOM.
 *
 * Nothing here touches the network: all results are computed from the values
 * the user types in.
 */

/* ------------------------------------------------------------------ */
/* Numeric helpers                                                     */
/* ------------------------------------------------------------------ */

/** Round to a fixed number of decimals (half away from zero). */
export function roundTo(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) return value
  const factor = 10 ** decimals
  return Math.round((value + Number.EPSILON * Math.sign(value)) * factor) / factor
}

/** Parse a user-entered string into a number, or `null` when it is not one. */
export function parseNumeric(value: string): number | null {
  const trimmed = value.trim().replace(/,/g, '')
  if (trimmed === '') return null
  const parsed = Number(trimmed)
  return Number.isFinite(parsed) ? parsed : null
}

/** Render a number without floating-point noise. */
export function formatNumber(value: number, maxSignificantDigits = 12): string {
  if (typeof value !== 'number' || Number.isNaN(value)) return '—'
  if (!Number.isFinite(value)) return value > 0 ? '∞' : '−∞'
  if (value === 0) return '0'

  const abs = Math.abs(value)
  if (abs >= 1e15 || abs < 1e-9) {
    return value.toExponential(6).replace(/\.?0+e/, 'e')
  }

  const rounded = Number(value.toPrecision(maxSignificantDigits))
  let text = String(rounded)
  if (text.includes('e')) {
    text = rounded.toFixed(20).replace(/0+$/, '').replace(/\.$/, '')
  }
  return text
}

/** Render a number with thousands separators and a fixed number of decimals. */
export function formatFixed(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '—'
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

/** A duration in seconds as a short human string, e.g. `1 h 4 m 9 s`. */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds)) return '—'
  if (seconds < 0) return '—'
  if (seconds < 1) return `${Math.round(seconds * 1000)} ms`

  const total = Math.round(seconds)
  const days = Math.floor(total / 86400)
  const hours = Math.floor((total % 86400) / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const rest = total % 60

  const parts: string[] = []
  if (days > 0) parts.push(`${days} d`)
  if (hours > 0) parts.push(`${hours} h`)
  if (minutes > 0) parts.push(`${minutes} min`)
  if (rest > 0 || parts.length === 0) parts.push(`${rest} s`)
  return parts.join(' ')
}

/* ------------------------------------------------------------------ */
/* Cooking volumes                                                     */
/* ------------------------------------------------------------------ */

export interface VolumeUnit {
  id: string
  label: string
  symbol: string
  /** How many millilitres one unit holds. */
  millilitres: number
  system: 'metric' | 'us' | 'uk'
}

/**
 * Cooking volumes.
 *
 * The US measures come from the exact definition of the US gallon as 231
 * cubic inches with 1 inch = 2.54 cm, so 1 US fluid ounce is exactly
 * 29.5735295625 ml. The UK measures come from the 1979 imperial gallon of
 * exactly 4.54609 litres.
 */
export const COOKING_VOLUME_UNITS: VolumeUnit[] = [
  { id: 'ml', label: 'Millilitre', symbol: 'ml', millilitres: 1, system: 'metric' },
  { id: 'l', label: 'Litre', symbol: 'l', millilitres: 1000, system: 'metric' },
  { id: 'tsp', label: 'Teaspoon (US)', symbol: 'tsp', millilitres: 4.92892159375, system: 'us' },
  { id: 'tbsp', label: 'Tablespoon (US)', symbol: 'tbsp', millilitres: 14.78676478125, system: 'us' },
  { id: 'cup', label: 'Cup (US)', symbol: 'cup', millilitres: 236.5882365, system: 'us' },
  { id: 'floz', label: 'Fluid ounce (US)', symbol: 'fl oz', millilitres: 29.5735295625, system: 'us' },
  { id: 'pint', label: 'Pint (US)', symbol: 'pt', millilitres: 473.176473, system: 'us' },
  { id: 'quart', label: 'Quart (US)', symbol: 'qt', millilitres: 946.352946, system: 'us' },
  { id: 'tsp_uk', label: 'Teaspoon (UK)', symbol: 'tsp (UK)', millilitres: 5, system: 'uk' },
  { id: 'tbsp_uk', label: 'Tablespoon (UK)', symbol: 'tbsp (UK)', millilitres: 15, system: 'uk' },
  { id: 'cup_uk', label: 'Cup (UK)', symbol: 'cup (UK)', millilitres: 284.130625, system: 'uk' },
  { id: 'floz_uk', label: 'Fluid ounce (UK)', symbol: 'fl oz (UK)', millilitres: 28.4130625, system: 'uk' },
  { id: 'pint_uk', label: 'Pint (UK)', symbol: 'pt (UK)', millilitres: 568.26125, system: 'uk' },
  { id: 'quart_uk', label: 'Quart (UK)', symbol: 'qt (UK)', millilitres: 1136.5225, system: 'uk' },
]

/** Convert a cooking volume between any two of the units above. */
export function convertVolume(value: number, fromId: string, toId: string): number {
  const from = COOKING_VOLUME_UNITS.find((unit) => unit.id === fromId)
  const to = COOKING_VOLUME_UNITS.find((unit) => unit.id === toId)
  if (!from || !to) return Number.NaN
  return (value * from.millilitres) / to.millilitres
}

/** The same volume expressed in every unit, for the reference table. */
export function volumeInAllUnits(value: number, fromId: string): { unit: VolumeUnit; value: number }[] {
  return COOKING_VOLUME_UNITS.map((unit) => ({
    unit,
    value: convertVolume(value, fromId, unit.id),
  }))
}

/* ------------------------------------------------------------------ */
/* Data rates                                                          */
/* ------------------------------------------------------------------ */

export interface RateUnit {
  id: string
  label: string
  symbol: string
  /** How many bits per second one unit represents. */
  bitsPerSecond: number
  kind: 'bits' | 'bytes'
}

/**
 * Data transfer rates.
 *
 * Decimal units use powers of 1000 (k = 1000, M = 10^6, G = 10^9) as the
 * network industry does; binary units use powers of 1024 (Ki = 1024,
 * Mi = 1024^2, Gi = 1024^3).
 */
export const DATA_RATE_UNITS: RateUnit[] = [
  { id: 'bps', label: 'Bit per second', symbol: 'bit/s', bitsPerSecond: 1, kind: 'bits' },
  { id: 'kbps', label: 'Kilobit per second', symbol: 'kbit/s', bitsPerSecond: 1e3, kind: 'bits' },
  { id: 'kibps', label: 'Kibibit per second', symbol: 'Kibit/s', bitsPerSecond: 1024, kind: 'bits' },
  { id: 'mbps', label: 'Megabit per second', symbol: 'Mbit/s', bitsPerSecond: 1e6, kind: 'bits' },
  { id: 'mibps', label: 'Mebibit per second', symbol: 'Mibit/s', bitsPerSecond: 1024 ** 2, kind: 'bits' },
  { id: 'gbps', label: 'Gigabit per second', symbol: 'Gbit/s', bitsPerSecond: 1e9, kind: 'bits' },
  { id: 'gibps', label: 'Gibibit per second', symbol: 'Gibit/s', bitsPerSecond: 1024 ** 3, kind: 'bits' },
  { id: 'tbps', label: 'Terabit per second', symbol: 'Tbit/s', bitsPerSecond: 1e12, kind: 'bits' },
  { id: 'Bps', label: 'Byte per second', symbol: 'B/s', bitsPerSecond: 8, kind: 'bytes' },
  { id: 'KBps', label: 'Kilobyte per second', symbol: 'kB/s', bitsPerSecond: 8e3, kind: 'bytes' },
  { id: 'KiBps', label: 'Kibibyte per second', symbol: 'KiB/s', bitsPerSecond: 8 * 1024, kind: 'bytes' },
  { id: 'MBps', label: 'Megabyte per second', symbol: 'MB/s', bitsPerSecond: 8e6, kind: 'bytes' },
  { id: 'MiBps', label: 'Mebibyte per second', symbol: 'MiB/s', bitsPerSecond: 8 * 1024 ** 2, kind: 'bytes' },
  { id: 'GBps', label: 'Gigabyte per second', symbol: 'GB/s', bitsPerSecond: 8e9, kind: 'bytes' },
  { id: 'GiBps', label: 'Gibibyte per second', symbol: 'GiB/s', bitsPerSecond: 8 * 1024 ** 3, kind: 'bytes' },
]

/** Convert a data rate between any two of the units above. */
export function convertRate(value: number, fromId: string, toId: string): number {
  const from = DATA_RATE_UNITS.find((unit) => unit.id === fromId)
  const to = DATA_RATE_UNITS.find((unit) => unit.id === toId)
  if (!from || !to) return Number.NaN
  return (value * from.bitsPerSecond) / to.bitsPerSecond
}

/** The same rate expressed in every unit, for the reference table. */
export function rateInAllUnits(value: number, fromId: string): { unit: RateUnit; value: number }[] {
  return DATA_RATE_UNITS.map((unit) => ({
    unit,
    value: convertRate(value, fromId, unit.id),
  }))
}

/* ------------------------------------------------------------------ */
/* File sizes and transfer times                                        */
/* ------------------------------------------------------------------ */

export interface FileSizeUnit {
  id: string
  label: string
  symbol: string
  bytes: number
}

export const FILE_SIZE_UNITS: FileSizeUnit[] = [
  { id: 'b', label: 'Byte', symbol: 'B', bytes: 1 },
  { id: 'kb', label: 'Kilobyte', symbol: 'kB', bytes: 1e3 },
  { id: 'mb', label: 'Megabyte', symbol: 'MB', bytes: 1e6 },
  { id: 'gb', label: 'Gigabyte', symbol: 'GB', bytes: 1e9 },
  { id: 'tb', label: 'Terabyte', symbol: 'TB', bytes: 1e12 },
  { id: 'kib', label: 'Kibibyte', symbol: 'KiB', bytes: 1024 },
  { id: 'mib', label: 'Mebibyte', symbol: 'MiB', bytes: 1024 ** 2 },
  { id: 'gib', label: 'Gibibyte', symbol: 'GiB', bytes: 1024 ** 3 },
]

/** Convert a file size into bytes. */
export function fileSizeInBytes(value: number, unitId: string): number {
  const unit = FILE_SIZE_UNITS.find((entry) => entry.id === unitId)
  if (!unit) return Number.NaN
  return value * unit.bytes
}

/**
 * Seconds needed to move `bytes` over a link of `bitsPerSecond`.
 *
 * `overheadPercent` models protocol overhead (headers, acknowledgements and
 * retransmissions) as a share of the nominal rate, and `latencySeconds`
 * models the one-off cost of opening the connection.
 */
export function transferSeconds(
  bytes: number,
  bitsPerSecond: number,
  overheadPercent = 0,
  latencySeconds = 0,
): number {
  if (!Number.isFinite(bytes) || bytes < 0) return Number.NaN
  if (!Number.isFinite(bitsPerSecond) || bitsPerSecond <= 0) return Number.POSITIVE_INFINITY
  const overhead = Math.min(99.9, Math.max(0, overheadPercent)) / 100
  const effectiveBitsPerSecond = bitsPerSecond * (1 - overhead)
  if (effectiveBitsPerSecond <= 0) return Number.POSITIVE_INFINITY
  const dataSeconds = (bytes * 8) / effectiveBitsPerSecond
  return dataSeconds + Math.max(0, latencySeconds)
}

/* ------------------------------------------------------------------ */
/* Oven temperatures                                                   */
/* ------------------------------------------------------------------ */

export const OVEN_FAN_OFFSET_C = 20

export interface GasMark {
  mark: number
  celsius: number
  fahrenheit: number
}

/** Conventional (non-fan) temperatures for each UK gas mark. */
export const GAS_MARKS: GasMark[] = [
  { mark: 1, celsius: 140, fahrenheit: 275 },
  { mark: 2, celsius: 150, fahrenheit: 300 },
  { mark: 3, celsius: 170, fahrenheit: 325 },
  { mark: 4, celsius: 180, fahrenheit: 350 },
  { mark: 5, celsius: 190, fahrenheit: 375 },
  { mark: 6, celsius: 200, fahrenheit: 400 },
  { mark: 7, celsius: 220, fahrenheit: 425 },
  { mark: 8, celsius: 230, fahrenheit: 450 },
  { mark: 9, celsius: 240, fahrenheit: 475 },
  { mark: 10, celsius: 260, fahrenheit: 500 },
]

export type OvenUnitId = 'celsius' | 'fahrenheit' | 'gas' | 'fan_celsius' | 'fan_fahrenheit'

export interface OvenUnit {
  id: OvenUnitId
  label: string
  symbol: string
  hint: string
}

export const OVEN_UNITS: OvenUnit[] = [
  { id: 'celsius', label: 'Celsius (conventional)', symbol: '°C', hint: 'Conventional oven' },
  { id: 'fahrenheit', label: 'Fahrenheit (conventional)', symbol: '°F', hint: 'Conventional oven' },
  { id: 'gas', label: 'Gas mark', symbol: 'mark', hint: 'UK gas ovens' },
  { id: 'fan_celsius', label: 'Celsius (fan oven)', symbol: '°C fan', hint: '20 °C below conventional' },
  { id: 'fan_fahrenheit', label: 'Fahrenheit (fan oven)', symbol: '°F fan', hint: '36 °F below conventional' },
]

/** Celsius → Fahrenheit. */
export function celsiusToFahrenheit(celsius: number): number {
  return (celsius * 9) / 5 + 32
}

/** Fahrenheit → Celsius. */
export function fahrenheitToCelsius(fahrenheit: number): number {
  return ((fahrenheit - 32) * 5) / 9
}

/** The conventional gas mark closest to a temperature, or `null` if out of range. */
export function gasMarkForCelsius(celsius: number): number | null {
  let best: GasMark | null = null
  for (const entry of GAS_MARKS) {
    if (best === null || Math.abs(entry.celsius - celsius) < Math.abs(best.celsius - celsius)) {
      best = entry
    }
  }
  if (!best) return null
  // Only claim a match inside half of a gas-mark step.
  return Math.abs(best.celsius - celsius) <= 15 ? best.mark : null
}

/** The conventional temperature for a gas mark, or `null` when the mark is unknown. */
export function gasMarkTemperature(mark: number): { celsius: number; fahrenheit: number } | null {
  const entry = GAS_MARKS.find((item) => item.mark === mark)
  if (!entry) return null
  return { celsius: entry.celsius, fahrenheit: entry.fahrenheit }
}

/**
 * Convert between oven temperatures.
 *
 * Fan-oven temperatures are the conventional temperature minus 20 °C
 * (36 °F), the usual rule of thumb for ovens with a fan.
 */
export function convertOven(value: number, fromId: string, toId: string): number {
  const from = ovenUnitId(fromId)
  const to = ovenUnitId(toId)
  if (!from || !to) return Number.NaN

  let celsius = Number.NaN
  switch (from) {
    case 'celsius':
      celsius = value
      break
    case 'fahrenheit':
      celsius = fahrenheitToCelsius(value)
      break
    case 'gas': {
      const mark = gasMarkTemperature(value)
      celsius = mark ? mark.celsius : Number.NaN
      break
    }
    case 'fan_celsius':
      celsius = value + OVEN_FAN_OFFSET_C
      break
    case 'fan_fahrenheit':
      celsius = fahrenheitToCelsius(value) + OVEN_FAN_OFFSET_C
      break
  }

  switch (to) {
    case 'celsius':
      return celsius
    case 'fahrenheit':
      return celsiusToFahrenheit(celsius)
    case 'gas':
      return gasMarkForCelsius(celsius) ?? Number.NaN
    case 'fan_celsius':
      return celsius - OVEN_FAN_OFFSET_C
    case 'fan_fahrenheit':
      return celsiusToFahrenheit(celsius - OVEN_FAN_OFFSET_C)
  }
}

/** Narrow a unit id to a known oven unit, or `null` when it is unknown. */
function ovenUnitId(id: string): OvenUnitId | null {
  return OVEN_UNITS.some((unit) => unit.id === id) ? (id as OvenUnitId) : null
}

export interface OvenReferenceRow {
  name: string
  celsius: number
  fahrenheit: number
  gasMark: number
  fanCelsius: number
}

/** The oven temperatures cooks actually look up. */
export const OVEN_REFERENCE: OvenReferenceRow[] = [
  { name: 'Very low / slow', celsius: 150, fahrenheit: 300, gasMark: 2, fanCelsius: 130 },
  { name: 'Low', celsius: 160, fahrenheit: 325, gasMark: 3, fanCelsius: 140 },
  { name: 'Moderate', celsius: 180, fahrenheit: 350, gasMark: 4, fanCelsius: 160 },
  { name: 'Moderately hot', celsius: 190, fahrenheit: 375, gasMark: 5, fanCelsius: 170 },
  { name: 'Hot', celsius: 200, fahrenheit: 400, gasMark: 6, fanCelsius: 180 },
  { name: 'Very hot', celsius: 220, fahrenheit: 425, gasMark: 7, fanCelsius: 200 },
  { name: 'Extremely hot', celsius: 230, fahrenheit: 450, gasMark: 8, fanCelsius: 210 },
  { name: 'Roasting', celsius: 240, fahrenheit: 475, gasMark: 9, fanCelsius: 220 },
]

/* ------------------------------------------------------------------ */
/* Angles                                                              */
/* ------------------------------------------------------------------ */

export interface AngleUnit {
  id: string
  label: string
  symbol: string
  /** How many degrees one unit spans. */
  degrees: number
}

export const ANGLE_UNITS: AngleUnit[] = [
  { id: 'deg', label: 'Degree', symbol: '°', degrees: 1 },
  { id: 'rad', label: 'Radian', symbol: 'rad', degrees: 180 / Math.PI },
  { id: 'grad', label: 'Gradian (gon)', symbol: 'gon', degrees: 0.9 },
  { id: 'turn', label: 'Turn', symbol: 'turn', degrees: 360 },
  { id: 'arcmin', label: 'Arcminute', symbol: '′', degrees: 1 / 60 },
  { id: 'arcsec', label: 'Arcsecond', symbol: '″', degrees: 1 / 3600 },
  { id: 'mrad', label: 'Milliradian', symbol: 'mrad', degrees: 180 / (1000 * Math.PI) },
]

/** Convert an angle between any two of the units above. */
export function convertAngle(value: number, fromId: string, toId: string): number {
  const from = ANGLE_UNITS.find((unit) => unit.id === fromId)
  const to = ANGLE_UNITS.find((unit) => unit.id === toId)
  if (!from || !to) return Number.NaN
  return (value * from.degrees) / to.degrees
}

/** Angles people look up, in every unit. */
export const ANGLE_REFERENCE: { label: string; degrees: number }[] = [
  { label: 'Right angle', degrees: 90 },
  { label: 'Straight angle', degrees: 180 },
  { label: 'Full turn', degrees: 360 },
  { label: 'One minute of arc', degrees: 1 / 60 },
  { label: 'One second of arc', degrees: 1 / 3600 },
  { label: 'Half turn', degrees: 180 },
]

/* ------------------------------------------------------------------ */
/* Fuel economy                                                        */
/* ------------------------------------------------------------------ */

/** The US gallon is exactly 231 cubic inches, which is 3.785411784 litres. */
export const US_GALLON_LITRES = 3.785411784
/** The imperial (UK) gallon is exactly 4.54609 litres. */
export const UK_GALLON_LITRES = 4.54609
/** One international mile is exactly 1.609344 kilometres. */
export const MILE_KM = 1.609344

export interface FuelUnit {
  id: string
  label: string
  symbol: string
  system: 'metric' | 'us' | 'uk'
}

export const FUEL_UNITS: FuelUnit[] = [
  { id: 'mpg_us', label: 'Miles per gallon (US)', symbol: 'mpg (US)', system: 'us' },
  { id: 'mpg_uk', label: 'Miles per gallon (UK)', symbol: 'mpg (UK)', system: 'uk' },
  { id: 'l_100km', label: 'Litres per 100 kilometres', symbol: 'L/100km', system: 'metric' },
  { id: 'km_l', label: 'Kilometres per litre', symbol: 'km/L', system: 'metric' },
]

/** Miles per US gallon → kilometres per litre. */
export function mpgUsToKmPerLitre(mpg: number): number {
  return (mpg * MILE_KM) / US_GALLON_LITRES
}

/** Miles per UK gallon → kilometres per litre. */
export function mpgUkToKmPerLitre(mpg: number): number {
  return (mpg * MILE_KM) / UK_GALLON_LITRES
}

/** Litres per 100 km → kilometres per litre. */
export function lPer100KmToKmPerLitre(litres: number): number {
  return 100 / litres
}

/** Kilometres per litre → litres per 100 km. */
export function kmPerLitreToLPer100Km(kmPerLitre: number): number {
  return 100 / kmPerLitre
}

/**
 * Convert a fuel-economy figure between the four units.
 *
 * The metric unit is kilometres per litre, which every other unit can be
 * expressed in.
 */
export function convertFuel(value: number, fromId: string, toId: string): number {
  let kmPerLitre: number
  switch (fromId) {
    case 'mpg_us':
      kmPerLitre = mpgUsToKmPerLitre(value)
      break
    case 'mpg_uk':
      kmPerLitre = mpgUkToKmPerLitre(value)
      break
    case 'l_100km':
      kmPerLitre = lPer100KmToKmPerLitre(value)
      break
    case 'km_l':
      kmPerLitre = value
      break
    default:
      return Number.NaN
  }

  switch (toId) {
    case 'mpg_us':
      return (kmPerLitre * US_GALLON_LITRES) / MILE_KM
    case 'mpg_uk':
      return (kmPerLitre * UK_GALLON_LITRES) / MILE_KM
    case 'l_100km':
      return kmPerLitreToLPer100Km(kmPerLitre)
    case 'km_l':
      return kmPerLitre
    default:
      return Number.NaN
  }
}

/** Typical car figures, in every unit. */
export const FUEL_REFERENCE: { label: string; kmPerLitre: number }[] = [
  { label: 'Petrol hatchback', kmPerLitre: 12.5 },
  { label: 'Diesel hatchback', kmPerLitre: 16.7 },
  { label: 'Hybrid hatchback', kmPerLitre: 20 },
  { label: 'Small city car', kmPerLitre: 25 },
  { label: 'Large SUV', kmPerLitre: 8.3 },
  { label: 'Electric car (consumption)', kmPerLitre: 20 },
]

/* ------------------------------------------------------------------ */
/* Typography units                                                    */
/* ------------------------------------------------------------------ */

/** CSS defines 1 px as 1/96 inch. */
export const CSS_DPI = 96
/** PostScript points: 72 per inch. */
export const POINTS_PER_INCH = 72
/** One pica is 12 points. */
export const PICAS_PER_INCH = 6

export interface TypeUnit {
  id: string
  label: string
  symbol: string
  /** How many CSS pixels one unit spans, at a 16 px base font size. */
  pixels: number
  relative: boolean
}

export const TYPE_UNITS: TypeUnit[] = [
  { id: 'px', label: 'Pixel', symbol: 'px', pixels: 1, relative: false },
  { id: 'pt', label: 'Point', symbol: 'pt', pixels: CSS_DPI / POINTS_PER_INCH, relative: false },
  { id: 'pc', label: 'Pica', symbol: 'pc', pixels: CSS_DPI / PICAS_PER_INCH, relative: false },
  { id: 'in', label: 'Inch', symbol: 'in', pixels: CSS_DPI, relative: false },
  { id: 'cm', label: 'Centimetre', symbol: 'cm', pixels: CSS_DPI / 2.54, relative: false },
  { id: 'mm', label: 'Millimetre', symbol: 'mm', pixels: CSS_DPI / 25.4, relative: false },
  { id: 'em', label: 'Em (of the base font size)', symbol: 'em', pixels: 16, relative: true },
  { id: 'rem', label: 'Rem (of the root font size)', symbol: 'rem', pixels: 16, relative: true },
]

/**
 * Convert a typography length.
 *
 * `em` and `rem` are relative to the base font size, which the caller
 * supplies; every other unit is absolute.
 */
export function convertTypography(
  value: number,
  fromId: string,
  toId: string,
  baseFontPx = 16,
): number {
  const from = TYPE_UNITS.find((unit) => unit.id === fromId)
  const to = TYPE_UNITS.find((unit) => unit.id === toId)
  if (!from || !to) return Number.NaN
  const fromPixels = from.relative ? from.pixels * (baseFontPx / 16) : from.pixels
  const toPixels = to.relative ? to.pixels * (baseFontPx / 16) : to.pixels
  return (value * fromPixels) / toPixels
}

/* ------------------------------------------------------------------ */
/* Battery capacity                                                    */
/* ------------------------------------------------------------------ */

export type BatteryUnitId = 'wh' | 'mah' | 'ah'

export interface BatteryUnit {
  id: BatteryUnitId
  label: string
  symbol: string
}

export const BATTERY_UNITS: BatteryUnit[] = [
  { id: 'wh', label: 'Watt-hours', symbol: 'Wh' },
  { id: 'mah', label: 'Milliamp-hours', symbol: 'mAh' },
  { id: 'ah', label: 'Amp-hours', symbol: 'Ah' },
]

/**
 * Energy stored in a battery, in watt-hours.
 *
 * 1 Ah = 1000 mAh and 1 Wh = 1 Ah × 1 V, so amp-hour and milliamp-hour
 * figures need the nominal cell voltage to become an energy.
 */
export function batteryWattHours(value: number, unitId: BatteryUnitId, voltage: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(voltage) || voltage <= 0) return Number.NaN
  switch (unitId) {
    case 'wh':
      return value
    case 'mah':
      return (value * voltage) / 1000
    case 'ah':
      return value * voltage
  }
}

/** Milliamp-hours stored, from an energy in watt-hours. */
export function batteryMilliAmpHours(wattHours: number, voltage: number): number {
  if (!Number.isFinite(wattHours) || !Number.isFinite(voltage) || voltage <= 0) return Number.NaN
  return (wattHours * 1000) / voltage
}

/** Amp-hours stored, from an energy in watt-hours. */
export function batteryAmpHours(wattHours: number, voltage: number): number {
  return batteryMilliAmpHours(wattHours, voltage) / 1000
}

/** How long a battery lasts at a given power draw, in hours. */
export function batteryRuntimeHours(wattHours: number, watts: number): number {
  if (!Number.isFinite(wattHours) || !Number.isFinite(watts) || watts <= 0) return Number.NaN
  return wattHours / watts
}

/* ------------------------------------------------------------------ */
/* Paper sizes                                                         */
/* ------------------------------------------------------------------ */

export interface PaperSize {
  id: string
  label: string
  series: string
  /** The short side, in millimetres. */
  widthMm: number
  /** The long side, in millimetres. */
  heightMm: number
  note: string
}

/**
 * Standard paper sizes.
 *
 * The ISO A and B series are rounded to whole millimetres as they are
 * specified in ISO 216 / ISO 217; the North American sizes are exact
 * conversions of their inch dimensions.
 */
export const PAPER_SIZES: PaperSize[] = [
  { id: 'a0', label: 'A0', series: 'ISO A', widthMm: 841, heightMm: 1189, note: '841 × 1189 mm' },
  { id: 'a1', label: 'A1', series: 'ISO A', widthMm: 594, heightMm: 841, note: '594 × 841 mm' },
  { id: 'a2', label: 'A2', series: 'ISO A', widthMm: 420, heightMm: 594, note: '420 × 594 mm' },
  { id: 'a3', label: 'A3', series: 'ISO A', widthMm: 297, heightMm: 420, note: '297 × 420 mm' },
  { id: 'a4', label: 'A4', series: 'ISO A', widthMm: 210, heightMm: 297, note: '210 × 297 mm' },
  { id: 'a5', label: 'A5', series: 'ISO A', widthMm: 148, heightMm: 210, note: '148 × 210 mm' },
  { id: 'a6', label: 'A6', series: 'ISO A', widthMm: 105, heightMm: 148, note: '105 × 148 mm' },
  { id: 'b4', label: 'B4', series: 'ISO B', widthMm: 250, heightMm: 353, note: '250 × 353 mm' },
  { id: 'b5', label: 'B5', series: 'ISO B', widthMm: 176, heightMm: 250, note: '176 × 250 mm' },
  { id: 'letter', label: 'Letter', series: 'North America', widthMm: 215.9, heightMm: 279.4, note: '8.5 × 11 in' },
  { id: 'legal', label: 'Legal', series: 'North America', widthMm: 215.9, heightMm: 355.6, note: '8.5 × 14 in' },
  { id: 'tabloid', label: 'Tabloid', series: 'North America', widthMm: 279.4, heightMm: 431.8, note: '11 × 17 in' },
  { id: 'folio', label: 'Folio', series: 'North America', widthMm: 215.9, heightMm: 330.2, note: '8.5 × 13 in' },
]

/** Look up a paper size by id. */
export function findPaperSize(id: string): PaperSize | undefined {
  return PAPER_SIZES.find((size) => size.id === id)
}

/** The area of a sheet in square metres. */
export function paperAreaM2(size: PaperSize): number {
  return (size.widthMm / 1000) * (size.heightMm / 1000)
}

/** The area of a sheet in square centimetres. */
export function paperAreaCm2(size: PaperSize): number {
  return size.widthMm * size.heightMm
}

/** The longer side divided by the shorter side. */
export function paperAspectRatio(size: PaperSize): number {
  return Math.max(size.widthMm, size.heightMm) / Math.min(size.widthMm, size.heightMm)
}

/** Millimetres to inches. */
export function mmToInches(mm: number): number {
  return mm / 25.4
}

/** The weight in grams of one sheet of the given paper weight (gsm). */
export function paperWeightGrams(size: PaperSize, gsm: number): number {
  return paperAreaM2(size) * gsm
}

/* ------------------------------------------------------------------ */
/* Tile calculator                                                     */
/* ------------------------------------------------------------------ */

export interface TileInput {
  /** Floor or wall length, in metres. */
  lengthM: number
  /** Floor or wall width, in metres. */
  widthM: number
  /** Tile length, in millimetres. */
  tileLengthMm: number
  /** Tile width, in millimetres. */
  tileWidthMm: number
  /** Grout joint width, in millimetres. */
  groutMm: number
  /** Extra allowance for cuts and breakages, in percent. */
  wastePercent: number
  /** How many tiles come in one box. */
  tilesPerBox: number
  /** Depth of the grout joint, in millimetres. */
  groutDepthMm: number
}

export interface TileResult {
  /** The area to be tiled, in square metres. */
  floorAreaM2: number
  /** The face area of a single tile, in square metres. */
  tileAreaM2: number
  /** Tile plus grout, in metres — the size the tiles actually occupy. */
  moduleLengthM: number
  moduleWidthM: number
  /** Tiles needed if the floor were simply divided by the tile face area. */
  tilesByArea: number
  /** Tiles needed when the grout joints are taken into account. */
  tilesByModule: number
  /** Whole tiles needed to cover the surface. */
  tilesNeeded: number
  /** Whole tiles needed once the waste allowance is added. */
  tilesWithWaste: number
  /** Boxes to buy. */
  boxesNeeded: number
  /** The area those tiles will cover, in square metres. */
  areaCoveredM2: number
  /** The extra area bought to cover cuts, in square metres. */
  spareAreaM2: number
  /** Grout needed for the joints, in litres. */
  groutLitres: number
}

/**
 * Work out how many tiles a surface needs.
 *
 * Two counts are produced: a simple one that divides the surface area by the
 * face of a tile, and a layout count that treats each tile plus its grout
 * joint as one module — the number a tiler actually lays out on the floor.
 */
export function calculateTiles(input: TileInput): TileResult {
  const floorAreaM2 = input.lengthM * input.widthM
  const tileLengthM = input.tileLengthMm / 1000
  const tileWidthM = input.tileWidthMm / 1000
  const groutM = input.groutMm / 1000
  const groutDepthM = input.groutDepthMm / 1000

  const tileAreaM2 = tileLengthM * tileWidthM
  const moduleLengthM = tileLengthM + groutM
  const moduleWidthM = tileWidthM + groutM
  const moduleAreaM2 = moduleLengthM * moduleWidthM

  const tilesByArea = tileAreaM2 > 0 ? floorAreaM2 / tileAreaM2 : Number.NaN
  const tilesByModule = moduleAreaM2 > 0 ? floorAreaM2 / moduleAreaM2 : Number.NaN

  const wasteFactor = 1 + Math.max(0, input.wastePercent) / 100
  const tilesNeeded = Number.isFinite(tilesByModule) ? Math.ceil(tilesByModule) : Number.NaN
  const tilesWithWaste = Number.isFinite(tilesByModule)
    ? Math.ceil(tilesByModule * wasteFactor)
    : Number.NaN

  const boxesNeeded =
    Number.isFinite(tilesWithWaste) && input.tilesPerBox > 0
      ? Math.ceil(tilesWithWaste / input.tilesPerBox)
      : Number.NaN

  const areaCoveredM2 = Number.isFinite(tilesWithWaste) ? tilesWithWaste * tileAreaM2 : Number.NaN
  const spareAreaM2 = Number.isFinite(areaCoveredM2) ? areaCoveredM2 - floorAreaM2 : Number.NaN

  // Joint volume: joints run in two directions, each one grout wide and
  // grout deep, spaced one module apart.
  const jointsAlongLength = moduleWidthM > 0 ? input.lengthM / moduleWidthM : 0
  const jointsAlongWidth = moduleLengthM > 0 ? input.widthM / moduleLengthM : 0
  const groutM3 = (jointsAlongLength + jointsAlongWidth) * groutM * groutDepthM

  return {
    floorAreaM2,
    tileAreaM2,
    moduleLengthM,
    moduleWidthM,
    tilesByArea,
    tilesByModule,
    tilesNeeded,
    tilesWithWaste,
    boxesNeeded,
    areaCoveredM2,
    spareAreaM2,
    groutLitres: groutM3 * 1000,
  }
}
