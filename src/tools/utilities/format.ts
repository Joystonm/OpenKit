/**
 * Shared number formatting helpers.
 *
 * These live in the utilities folder but are imported by the converters and
 * date-time tools as well — keeping a single implementation means every tool
 * rounds and renders numbers the same way.
 */

/**
 * Render a number without floating-point noise.
 *
 * `0.1 + 0.2` becomes `0.3` rather than `0.30000000000000004`, while genuine
 * precision is preserved up to `maxSignificantDigits`.
 */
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

/** Same as `formatNumber` but with thousands separators, for display only. */
export function formatGrouped(value: number, maxSignificantDigits = 12): string {
  if (!Number.isFinite(value)) return formatNumber(value)
  if (value === 0) return '0'
  return value.toLocaleString('en-US', {
    maximumSignificantDigits: maxSignificantDigits,
    useGrouping: true,
  })
}

/** Round to a fixed number of decimal places (half away from zero). */
export function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return value
  const factor = 10 ** decimals
  return Math.round((value + Number.EPSILON * Math.sign(value)) * factor) / factor
}

/** Keep a number inside an inclusive range. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

/** Parse user input into a finite number, or `null` when it is not a number. */
export function parseNumber(value: string): number | null {
  const trimmed = value.trim()
  if (trimmed === '') return null
  const parsed = Number(trimmed)
  return Number.isFinite(parsed) ? parsed : null
}

/** Split a long number into readable chunks (used by the loan schedule). */
export function formatCurrency(value: number, currency = '$'): string {
  const sign = value < 0 ? '-' : ''
  return `${sign}${currency}${formatGrouped(Math.abs(value), 12)}`
}
