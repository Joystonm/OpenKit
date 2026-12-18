import { describe, expect, it } from 'vitest'
import { describeField, nextFireTimes, parseCron } from './cron'
import { analyzeCidr, analyzeIp, addressInCidr } from './ip'
import { decodeEntities, encodeEntities } from './entities'
import { parseUserAgent } from './user-agent'
import { analyzeUrl, buildQuery, jsonToQuery, queryToJson, transformUrl } from './urlkit'

describe('cron', () => {
  it('parses a basic expression', () => {
    const result = parseCron('0 9 * * 1-5')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.spec.minute).toEqual([0])
    expect(result.spec.hour).toEqual([9])
    expect(result.spec.dayOfWeek).toEqual([1, 2, 3, 4, 5])
    expect(result.spec.dowRestricted).toBe(true)
  })

  it('parses steps and names', () => {
    const result = parseCron('*/15 * * jan-mar mon')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.spec.minute).toEqual([0, 15, 30, 45])
    expect(result.spec.month).toEqual([1, 2, 3])
    expect(result.spec.dayOfWeek).toEqual([1])
  })

  it('rejects a bad expression', () => {
    const result = parseCron('0 9 * *')
    expect(result.ok).toBe(false)
  })

  it('rejects an out-of-range field', () => {
    const result = parseCron('99 * * * *')
    expect(result.ok).toBe(false)
  })

  it('computes the next fire times', () => {
    const result = parseCron('0 12 * * *')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const times = nextFireTimes(result.spec, 3, new Date(2026, 0, 1, 13, 0, 0))
    expect(times).toHaveLength(3)
    expect(times[0].getDate()).toBe(2)
    expect(times[0].getHours()).toBe(12)
    expect(times[0].getMinutes()).toBe(0)
  })

  it('computes a rare schedule', () => {
    const result = parseCron('0 0 29 2 *')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const times = nextFireTimes(result.spec, 1, new Date(2026, 0, 1))
    expect(times[0].getFullYear()).toBe(2028)
    expect(times[0].getMonth()).toBe(1)
    expect(times[0].getDate()).toBe(29)
  })

  it('describes fields in plain english', () => {
    const result = parseCron('0 9 * * 1-5')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(describeField(0, '0', result.spec)).toContain('minute')
    expect(describeField(3, '*', result.spec)).toBe('Every month')
  })
})

describe('ip', () => {
  it('analyses a public ipv4 address', () => {
    const result = analyzeIp('8.8.8.8')
    expect(result.valid).toBe(true)
    expect(result.version).toBe(4)
    expect(result.decimal).toBe('134744072')
    expect(result.findings[0].label).toBe('Public')
  })

  it('rejects a bad ipv4 address', () => {
    expect(analyzeIp('999.1.1.1').valid).toBe(false)
    expect(analyzeIp('1.2.3').valid).toBe(false)
  })

  it('classifies private addresses', () => {
    expect(analyzeIp('192.168.0.1').findings[0].label).toBe('Private')
    expect(analyzeIp('127.0.0.1').findings[0].label).toBe('Loopback')
  })

  it('parses ipv6', () => {
    const result = analyzeIp('2001:db8::1')
    expect(result.valid).toBe(true)
    expect(result.version).toBe(6)
    expect(result.normalized).toBe('2001:db8::1')
    expect(result.expanded).toBe('2001:0db8:0000:0000:0000:0000:0000:0001')
  })

  it('parses a cidr block', () => {
    const result = analyzeCidr('192.168.1.0/24')
    expect(result.valid).toBe(true)
    expect(result.network).toBe('192.168.1.0')
    expect(result.broadcast).toBe('192.168.1.255')
    expect(result.totalAddresses).toBe('256')
    expect(result.usableHosts).toBe('254')
  })

  it('counts ipv6 cidr addresses exactly', () => {
    const result = analyzeCidr('2001:db8::/32')
    expect(result.totalAddresses).toBe((2n ** 96n).toString())
  })

  it('tests containment', () => {
    expect(addressInCidr('192.168.1.5', '192.168.1.0/24')).toBe(true)
    expect(addressInCidr('192.168.2.5', '192.168.1.0/24')).toBe(false)
  })
})

describe('entities', () => {
  it('encodes the core characters', () => {
    expect(encodeEntities('<a href="x">Tom & Jerry</a>')).toBe(
      '&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&lt;/a&gt;',
    )
  })

  it('decodes named, decimal and hex entities', () => {
    const result = decodeEntities('caf&eacute; &#233; &#xE9; &amp;')
    expect(result.text).toBe('café é é &')
    expect(result.count).toBe(4)
  })

  it('reports unknown entities', () => {
    const result = decodeEntities('&notarealentity;')
    expect(result.unknown).toEqual(['notarealentity'])
  })

  it('can encode non-ascii numerically', () => {
    expect(encodeEntities('é', { nonAscii: 'numeric' })).toBe('&#233;')
    expect(encodeEntities('é', { nonAscii: 'named' })).toBe('&eacute;')
  })
})

describe('user agent', () => {
  it('parses Chrome on Windows', () => {
    const result = parseUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    )
    expect(result.browser).toBe('Chrome')
    expect(result.browserVersion).toBe('131.0.0.0')
    expect(result.os).toBe('Windows')
    expect(result.device).toBe('desktop')
  })

  it('detects a bot', () => {
    const result = parseUserAgent('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')
    expect(result.isBot).toBe(true)
  })

  it('detects Safari on iPhone', () => {
    const result = parseUserAgent(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1',
    )
    expect(result.browser).toBe('Safari')
    expect(result.os).toBe('iOS')
    expect(result.device).toBe('mobile')
  })
})

describe('url kit', () => {
  it('encodes and decodes', () => {
    expect(transformUrl('a b&c', 'encode', 'component').output).toBe('a%20b%26c')
    expect(transformUrl('a%20b%26c', 'decode', 'component').output).toBe('a b&c')
    expect(transformUrl('%ZZ', 'decode', 'component').error).toBeTruthy()
  })

  it('analyses a url', () => {
    const result = analyzeUrl('https://user:pass@example.com:8443/a/b?x=1&y=2#frag')
    expect(result.valid).toBe(true)
    expect(result.hostname).toBe('example.com')
    expect(result.port).toBe('8443')
    expect(result.pathSegments).toEqual(['a', 'b'])
    expect(result.params).toHaveLength(2)
    expect(result.fragment).toBe('frag')
    expect(result.username).toBe('user')
  })

  it('assumes a scheme when none is given', () => {
    const result = analyzeUrl('example.com/page')
    expect(result.assumedScheme).toBe(true)
    expect(result.hostname).toBe('example.com')
  })

  it('builds query strings', () => {
    expect(buildQuery([{ key: 'a b', value: 'c&d' }])).toBe('a%20b=c%26d')
    expect(buildQuery([{ key: 'b', value: '2' }, { key: 'a', value: '1' }], { sort: true })).toBe('a=1&b=2')
  })

  it('converts a query string to nested json', () => {
    const result = queryToJson('user[name]=Ada&user[role]=admin&tags[]=a&tags[]=b', {
      depth: 3,
      coerceTypes: false,
      bracketArrays: true,
    })
    expect(result).toEqual({
      user: { name: 'Ada', role: 'admin' },
      tags: ['a', 'b'],
    })
  })

  it('supports dotted keys', () => {
    const result = queryToJson('a.b.c=1', { depth: 3, coerceTypes: false, bracketArrays: false })
    expect(result).toEqual({ a: { b: { c: '1' } } })
  })

  it('coerces types when asked', () => {
    const result = queryToJson('n=12&b=true&z=null', {
      depth: 2,
      coerceTypes: true,
      bracketArrays: false,
    })
    expect(result).toEqual({ n: 12, b: true, z: null })
  })

  it('folds keys deeper than the depth limit', () => {
    const result = queryToJson('a.b.c=1', { depth: 2, coerceTypes: false, bracketArrays: false })
    expect(result).toEqual({ a: { 'b.c': '1' } })
  })

  it('converts json back into a query string', () => {
    expect(
      jsonToQuery({ user: { name: 'Ada' }, tags: ['a', 'b'] }, {
        depth: 3,
        coerceTypes: false,
        bracketArrays: true,
      }),
    ).toBe('user.name=Ada&tags[]=a&tags[]=b')
  })

  it('round-trips a flat object', () => {
    const query = 'a=1&b=2&c=3'
    const json = queryToJson(query, { depth: 3, coerceTypes: false, bracketArrays: false })
    expect(jsonToQuery(json, { depth: 3, coerceTypes: false, bracketArrays: false })).toBe(query)
  })
})
