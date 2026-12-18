import { describe, expect, it } from 'vitest'

import { describeJwks } from './jwk'

/** The RFC 7638 example key set. */
const JWKS = {
  keys: [
    {
      kty: 'EC',
      crv: 'P-256',
      x: 'MKBCTNIcKUSDii11ySs3526iDZ8AiTo7Tu6KPAqv7D4',
      y: '4Etl6SRW2YiLUrN5vfvVHuhp7x8PxltmWWlbbM4IFyM',
      use: 'sig',
      kid: '1',
    },
  ],
}

/** The RSA key from RFC 7638 section 3.1, with its published thumbprint. */
const RFC7638_KEY = {
  kty: 'RSA',
  n: '0vx7agoebGcQSuuPiLJXZptN9nndrQmbXEps2aiAFbWhM78LhWx4cbbfAAtVT86zwu1RK7aPFFxuhDR1L6tSoc_BJECPebWKRXjBZCiFV4n3oknjhMstn64tZ_2W-5JsGY4Hc5n9yBXArwl93lqt7_RN5w6Cf0h4QyQ5v-65YGjQR0_FDW2QvzqY368QQMicAtaSqzs8KJZgnYb9c7d0zgdAZHzu6qMQvRL5hajrn1n91CbOpbISD08qNLyrdkt-bFTWhAI4vMQFh6WeZu0fM4lFd2NcRwr3XPksINHaQ-G_xBniIqbw0Ls1jF44-csFCur-kEgU8awapJzKnqDKgw',
  e: 'AQAB',
  alg: 'RS256',
  kid: '2011-04-29',
}

describe('JSON Web Keys', () => {
  it('reads a key set', () => {
    const result = describeJwks(JSON.stringify(JWKS))
    expect(result.error).toBeNull()
    expect(result.keys).toHaveLength(1)
    expect(result.keys[0].kty).toBe('EC')
    expect(result.keys[0].kid).toBe('1')
    expect(result.keys[0].use).toBe('sig')
  })

  it('reads a single bare key', () => {
    const result = describeJwks(JSON.stringify(JWKS.keys[0]))
    expect(result.error).toBeNull()
    expect(result.keys).toHaveLength(1)
  })

  it('computes the RFC 7638 thumbprint', () => {
    const result = describeJwks(JSON.stringify({ keys: [RFC7638_KEY] }))
    expect(result.keys[0].thumbprint).toBe('NzbLsXh8uDCcd-6MNwXF4W_7noWXFZAfHkxZsRGC9Xs')
  })

  it('reports the curve and coordinate sizes of an EC key', () => {
    const result = describeJwks(JSON.stringify(JWKS))
    expect(result.keys[0].crv).toBe('P-256')
    const labels = result.keys[0].details.map((entry) => entry.label)
    expect(labels).toContain('Curve')
    expect(result.keys[0].details.find((entry) => entry.label === 'X coordinate')?.value).toBe(
      '256 bits',
    )
  })

  it('reports the modulus size of an RSA key', () => {
    const result = describeJwks(
      JSON.stringify({
        keys: [{ kty: 'RSA', n: 'AQAB', e: 'AQAB', alg: 'RS256' }],
      }),
    )
    expect(result.keys[0].details.find((entry) => entry.label === 'Modulus (n)')?.value).toBe(
      '24 bits',
    )
    expect(result.keys[0].details.find((entry) => entry.label === 'Exponent (e)')?.value).toBe('65537')
  })

  it('never shows the value of a symmetric secret', () => {
    const result = describeJwks(
      JSON.stringify({ keys: [{ kty: 'oct', k: 'c2VjcmV0' }] }),
    )
    expect(result.keys[0].isSecret).toBe(true)
    expect(result.keys[0].details[0].value).toBe('6 bytes')
    expect(JSON.stringify(result.keys[0].details)).not.toContain('c2VjcmV0')
  })

  it('flags a key that carries private material', () => {
    const result = describeJwks(
      JSON.stringify({ keys: [{ kty: 'EC', crv: 'P-256', x: 'abc', y: 'def', d: 'secret' }] }),
    )
    expect(result.keys[0].isSecret).toBe(true)
    expect(result.keys[0].notes.join(' ')).toContain('private scalar')
  })

  it('reports invalid JSON', () => {
    expect(describeJwks('not json').error).toBeTruthy()
  })

  it('reports a document that is not an object', () => {
    expect(describeJwks('[1,2]').error).toBeTruthy()
  })

  it('reports an empty key set', () => {
    expect(describeJwks('{"keys":[]}').error).toContain('no keys')
  })
})
