import { describe, expect, it } from 'vitest'
import { fromPem, toPem, wrapBase64 } from './pem'

describe('wrapBase64', () => {
  it('splits long text into 64-character lines', () => {
    const text = 'a'.repeat(150)
    const lines = wrapBase64(text).split('\n')

    expect(lines).toHaveLength(3)
    expect(lines[0]).toHaveLength(64)
    expect(lines[1]).toHaveLength(64)
    expect(lines[2]).toHaveLength(22)
  })

  it('leaves short text on one line', () => {
    expect(wrapBase64('abcd')).toBe('abcd')
  })
})

describe('toPem', () => {
  it('wraps the bytes in a labelled block', () => {
    const pem = toPem('PUBLIC KEY', new Uint8Array([1, 2, 3]))

    expect(pem.startsWith('-----BEGIN PUBLIC KEY-----\n')).toBe(true)
    expect(pem.endsWith('-----END PUBLIC KEY-----\n')).toBe(true)
    expect(pem).toContain('AQID')
  })
})

describe('fromPem', () => {
  it('reads back the bytes it was given', () => {
    const original = new Uint8Array([0, 1, 2, 250, 255])
    const parsed = fromPem(toPem('PRIVATE KEY', original))

    expect(parsed).not.toBeNull()
    expect(parsed?.label).toBe('PRIVATE KEY')
    expect(Array.from(parsed!.der)).toEqual(Array.from(original))
  })

  it('ignores surrounding text', () => {
    const pem = toPem('PUBLIC KEY', new Uint8Array([9, 9]))
    const parsed = fromPem(`Here is the key:\n${pem}\nHope it helps.`)

    expect(parsed?.label).toBe('PUBLIC KEY')
  })

  it('returns null for text that is not a PEM block', () => {
    expect(fromPem('just some text')).toBeNull()
    expect(fromPem('-----BEGIN PUBLIC KEY-----\n-----END PUBLIC KEY-----')).toBeNull()
  })

  it('returns null when the body is not valid base64', () => {
    expect(fromPem('-----BEGIN PUBLIC KEY-----\n!!!!\n-----END PUBLIC KEY-----')).toBeNull()
  })
})
