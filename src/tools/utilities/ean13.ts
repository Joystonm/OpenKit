/**
 * EAN-13 barcode encoding.
 *
 * A barcode is built from three parts:
 *  - the guard patterns (start `101`, centre `01010`, end `101`),
 *  - six left-hand digits encoded with the L or G alphabet,
 *  - six right-hand digits encoded with the R alphabet.
 *
 * The L alphabet always contains an odd number of dark modules, the R
 * alphabet is its bitwise complement, and the G alphabet is the R alphabet
 * reversed. Which of L or G is used for each left-hand digit is decided by
 * the parity table below, keyed on the first digit.
 */

const L_CODES = [
  '0001101',
  '0011001',
  '0010011',
  '0111101',
  '0100011',
  '0110001',
  '0101111',
  '0111011',
  '0110111',
  '0001011',
] as const

const R_CODES = [
  '1110010',
  '1100110',
  '1101100',
  '1000010',
  '1011100',
  '1001110',
  '1010000',
  '1000100',
  '1001000',
  '1110100',
] as const

const G_CODES = [
  '0100111',
  '0110011',
  '0011011',
  '0100001',
  '0011101',
  '0111001',
  '0000101',
  '0010001',
  '0001001',
  '0010111',
] as const

/** Parity pattern for each left-hand digit, keyed on the first digit. */
const PARITY = [
  'LLLLLL',
  'LLGLGG',
  'LLGGLG',
  'LLGGGL',
  'LGLLGG',
  'LGGLLG',
  'LGGGLL',
  'LGLGLG',
  'LGLGGL',
  'LGGLGL',
] as const

const START_GUARD = '101'
const CENTRE_GUARD = '01010'
const END_GUARD = '101'

/** Quiet zone in modules: 11 on the left, 7 on the right (as per the spec). */
export const LEFT_QUIET_ZONE = 11
export const RIGHT_QUIET_ZONE = 7

/** The EAN-13 check digit for the first twelve digits. */
export function ean13CheckDigit(digits: string): number {
  let sum = 0
  for (let i = 0; i < 12; i += 1) {
    const value = Number(digits[i])
    sum += i % 2 === 0 ? value : value * 3
  }
  return (10 - (sum % 10)) % 10
}

/** Validate that a 13-digit code ends in the correct check digit. */
export function isValidEan13(code: string): boolean {
  if (code.length !== 13) return false
  return ean13CheckDigit(code.slice(0, 12)) === Number(code[12])
}

/**
 * The full module string of an EAN-13 symbol.
 *
 * Returns `null` when the code is not 13 digits long.
 */
export function encodeEan13(code: string): string | null {
  if (!/^\d{13}$/.test(code)) return null
  const first = Number(code[0])
  const parity = PARITY[first]
  let modules = START_GUARD
  for (let i = 1; i <= 6; i += 1) {
    const digit = Number(code[i])
    modules += parity[i - 1] === 'L' ? L_CODES[digit] : G_CODES[digit]
  }
  modules += CENTRE_GUARD
  for (let i = 7; i <= 12; i += 1) {
    modules += R_CODES[Number(code[i])]
  }
  modules += END_GUARD
  return modules
}

/**
 * A self-check used by the tool: every L code must have an odd number of dark
 * modules, every R code must be the complement of its L code, and every G code
 * must be the reverse of its R code.
 */
export function encodingTablesAreConsistent(): boolean {
  for (let i = 0; i < 10; i += 1) {
    const l = L_CODES[i]
    const r = R_CODES[i]
    const g = G_CODES[i]
    if (l.length !== 7 || r.length !== 7 || g.length !== 7) return false
    const dark = l.split('').filter((c) => c === '1').length
    if (dark % 2 === 0) return false
    const complement = l
      .split('')
      .map((c) => (c === '1' ? '0' : '1'))
      .join('')
    if (complement !== r) return false
    if (r.split('').reverse().join('') !== g) return false
  }
  return true
}
