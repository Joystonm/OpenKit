import { describe, expect, it } from 'vitest'

import { base64Url, sha256, sha256Base64Url, sha256Hex, toHex, utf8Bytes } from './sha256'

describe('SHA-256', () => {
  it('matches the published test vectors', () => {
    expect(sha256Hex('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    )
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    )
    expect(sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    )
  })

  it('handles a message that spans several blocks', () => {
    const message = 'a'.repeat(1000)
    expect(sha256Hex(message)).toHaveLength(64)
    expect(sha256Hex(message)).not.toBe(sha256Hex('a'.repeat(999)))
  })

  it('returns raw bytes', () => {
    expect(sha256(utf8Bytes('abc'))).toHaveLength(32)
  })

  it('encodes base64url without padding', () => {
    expect(base64Url(new Uint8Array([251, 255, 190]))).toBe('-_--')
    expect(base64Url(new Uint8Array([1]))).toBe('AQ')
  })

  it('hashes into base64url text', () => {
    expect(sha256Base64Url('abc')).toBe('ungWv48Bz-pBQUDeXa4iI7ADYaOWF3qctBD_YfIAFa0')
  })

  it('hex-encodes bytes', () => {
    expect(toHex(new Uint8Array([0, 15, 255]))).toBe('000fff')
  })
})
