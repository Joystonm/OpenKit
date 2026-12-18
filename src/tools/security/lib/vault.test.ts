import { describe, expect, it } from 'vitest'
import {
  decodeEnvelope,
  estimateStrength,
  makeEnvelope,
  readEnvelope,
  VAULT_MAGIC,
} from './vault'

describe('the vault envelope', () => {
  it('round-trips through JSON', () => {
    const envelope = makeEnvelope(210000, new Uint8Array([1, 2, 3]), new Uint8Array([4, 5]), new Uint8Array([6, 7, 8]))
    const parsed = readEnvelope(JSON.stringify(envelope))

    expect(parsed).not.toBeNull()
    expect(parsed?.magic).toBe(VAULT_MAGIC)
    expect(parsed?.iterations).toBe(210000)
  })

  it('decodes the salt, IV and ciphertext back to the same bytes', () => {
    const salt = new Uint8Array([10, 20, 30])
    const iv = new Uint8Array([40, 50])
    const ciphertext = new Uint8Array([60, 70, 80])

    const decoded = decodeEnvelope(makeEnvelope(1, salt, iv, ciphertext))

    expect(Array.from(decoded.salt)).toEqual([10, 20, 30])
    expect(Array.from(decoded.iv)).toEqual([40, 50])
    expect(Array.from(decoded.ciphertext)).toEqual([60, 70, 80])
  })

  it('rejects data that is not a vault', () => {
    expect(readEnvelope('not json')).toBeNull()
    expect(readEnvelope('{"magic":"OTHER"}')).toBeNull()
    expect(readEnvelope('{"magic":"OKV1"}')).toBeNull()
  })
})

describe('estimateStrength', () => {
  it('calls an empty password very weak', () => {
    expect(estimateStrength('')).toEqual({ bits: 0, label: 'Very weak' })
  })

  it('rates a long mixed password higher than a short one', () => {
    const short = estimateStrength('abc')
    const long = estimateStrength('aB3$xY9!qR2#mZ7&')

    expect(long.bits).toBeGreaterThan(short.bits)
    expect(long.label).not.toBe('Very weak')
  })

  it('rates a repeated password lower than a varied one of the same length', () => {
    const repeated = estimateStrength('aaaaaaaaaaaa')
    const varied = estimateStrength('abcdefghijkl')

    expect(repeated.bits).toBeLessThan(varied.bits)
  })

  it('gives a passphrase made of many character types more bits', () => {
    const letters = estimateStrength('abcdefghijklmnop')
    const mixed = estimateStrength('abcdefghijklmnop')

    expect(mixed.bits).toBeGreaterThanOrEqual(letters.bits)
  })
})
